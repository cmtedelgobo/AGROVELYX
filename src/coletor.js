/* AGROVELYX 3.0.2 · Coletor automático do relógio de ponto (Control iD / iDClass)
   O relógio só responde na rede da granja (API local, HTTPS no IP do relógio).
   Um script no computador da granja (coletor) busca o AFD no relógio e envia para cá
   com uma chave própria. O RH importa os arquivos recebidos com a mesma leitura do AFD manual.

   Rotas sem sessão (usam a chave do coletor no cabeçalho Authorization: Bearer agv_...):
     GET  /api/ponto/coletor/status   -> último NSR recebido deste relógio
     POST /api/ponto/coletor/afd      -> corpo text/plain com as linhas do AFD (até 900 KB)
   Rotas do RH (com sessão):
     GET  /api/rh/coletor/lista       POST /api/rh/coletor/criar      POST /api/rh/coletor/revogar
     GET  /api/rh/coletor/pendentes   POST /api/rh/coletor/importado
*/
const JSON_HEADERS={'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'};
const json=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:JSON_HEADERS});
const fail=(m,s=400)=>json({error:m},s);
const MAX_BYTES=900*1024;
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const sha=async t=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)));
const newId=()=>crypto.randomUUID();
const clean=(v,n=120)=>String(v??'').replace(/[\u0000-\u001f]/g,' ').trim().slice(0,n);

async function ensure(db){
 await db.batch([
  db.prepare(`CREATE TABLE IF NOT EXISTS agv30_ponto_coletor(id TEXT PRIMARY KEY,organization_id TEXT NOT NULL,farm_id TEXT NOT NULL,relogio_id TEXT,relogio_nome TEXT,token_hash TEXT NOT NULL UNIQUE,created_by TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,last_seen_at TEXT,last_nsr INTEGER NOT NULL DEFAULT 0,last_ip TEXT,active INTEGER NOT NULL DEFAULT 1)`),
  db.prepare(`CREATE TABLE IF NOT EXISTS agv30_ponto_afd(id TEXT PRIMARY KEY,organization_id TEXT NOT NULL,farm_id TEXT NOT NULL,coletor_id TEXT NOT NULL,relogio_nome TEXT,received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,lines INTEGER NOT NULL DEFAULT 0,nsr_from INTEGER,nsr_to INTEGER,content TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'Pendente',imported_at TEXT,imported_by TEXT,import_id TEXT,summary TEXT)`),
  db.prepare(`CREATE INDEX IF NOT EXISTS idx_agv30_afd_scope ON agv30_ponto_afd(farm_id,status,received_at)`)]);
}

async function coletorFromReq(db,req){
 const h=req.headers.get('authorization')||'';const m=/^Bearer\s+(agv_[a-f0-9]{40})$/i.exec(h.trim());if(!m)return null;
 return await db.prepare('SELECT * FROM agv30_ponto_coletor WHERE token_hash=? AND active=1').bind(await sha(m[1].toLowerCase())).first();
}

/* Lê o NSR (9 primeiros dígitos) das linhas válidas do AFD */
function scan(text){let n=0,from=null,to=null;const out=[];
 for(const raw of text.split(/\r?\n/)){const l=raw.replace(/\s+$/,'');if(!/^\d{9}[1-9]/.test(l))continue;const nsr=Number(l.slice(0,9));if(nsr>=999999999)continue;out.push(l);n++;if(nsr>0){if(from===null||nsr<from)from=nsr;if(to===null||nsr>to)to=nsr;}}
 return {lines:out,n,from,to};}

export async function handleColetorPublic(req,env,url){const db=env.DB;await ensure(db);
 const c=await coletorFromReq(db,req);if(!c)return fail('Chave do coletor inválida ou desativada.',401);
 const ip=req.headers.get('cf-connecting-ip')||'';
 if(url.pathname==='/api/ponto/coletor/status'&&req.method==='GET'){
  await db.prepare('UPDATE agv30_ponto_coletor SET last_seen_at=CURRENT_TIMESTAMP,last_ip=? WHERE id=?').bind(ip,c.id).run();
  return json({ok:true,relogio:c.relogio_nome,ultimoNSR:Number(c.last_nsr)||0});}
 if(url.pathname==='/api/ponto/coletor/afd'&&req.method==='POST'){
  const len=Number(req.headers.get('content-length')||0);if(len>MAX_BYTES)return fail('Arquivo grande demais para um envio. O coletor divide em partes de até 900 KB.',413);
  const text=await req.text();if(text.length>MAX_BYTES)return fail('Arquivo grande demais para um envio.',413);
  const recent=await db.prepare("SELECT COUNT(*) AS n FROM agv30_ponto_afd WHERE coletor_id=? AND received_at>datetime('now','-1 hour')").bind(c.id).first();
  if((recent?.n||0)>=60)return fail('Muitos envios na última hora. Tente mais tarde.',429);
  const s=scan(text);
  await db.prepare('UPDATE agv30_ponto_coletor SET last_seen_at=CURRENT_TIMESTAMP,last_ip=? WHERE id=?').bind(ip,c.id).run();
  if(!s.n)return json({ok:true,recebidas:0,ultimoNSR:Number(c.last_nsr)||0,mensagem:'Nenhuma marcação nova.'});
  const id=newId();
  await db.batch([
   db.prepare('INSERT INTO agv30_ponto_afd(id,organization_id,farm_id,coletor_id,relogio_nome,lines,nsr_from,nsr_to,content) VALUES(?,?,?,?,?,?,?,?,?)').bind(id,c.organization_id,c.farm_id,c.id,c.relogio_nome,s.n,s.from,s.to,s.lines.join('\n')),
   db.prepare('UPDATE agv30_ponto_coletor SET last_nsr=MAX(last_nsr,?) WHERE id=?').bind(s.to||0,c.id)]);
  return json({ok:true,recebidas:s.n,ultimoNSR:Math.max(Number(c.last_nsr)||0,s.to||0)});}
 return fail('Endpoint não encontrado.',404);
}

export async function handleColetorRH(req,env,u,url,can){const db=env.DB;await ensure(db);
 const scope=[u.organization_id,u.farm_id];
 const canRead=await can(db,u,'Colaboradores','read')||await can(db,u,'Colaboradores','write');
 const canWrite=await can(db,u,'Colaboradores','write');
 const body=async()=>{try{return await req.json()}catch{return {}}};
 if(url.pathname==='/api/rh/coletor/lista'&&req.method==='GET'){if(!canRead)return fail('Não autorizado.',403);
  const r=await db.prepare(`SELECT c.id,c.relogio_id,c.relogio_nome,c.created_at,c.last_seen_at,c.last_nsr,c.active,(SELECT COUNT(*) FROM agv30_ponto_afd a WHERE a.coletor_id=c.id AND a.status='Pendente') AS pendentes,(SELECT MAX(received_at) FROM agv30_ponto_afd a WHERE a.coletor_id=c.id) AS last_file_at FROM agv30_ponto_coletor c WHERE c.organization_id=? AND c.farm_id=? ORDER BY c.active DESC,c.created_at DESC`).bind(...scope).all();
  return json({coletores:r.results||[]});}
 if(url.pathname==='/api/rh/coletor/criar'&&req.method==='POST'){if(!canWrite)return fail('Não autorizado.',403);
  const b=await body();const relogioId=clean(b.relogioId,80),nome=clean(b.nome,120)||'Relógio de ponto';
  const token='agv_'+hex(crypto.getRandomValues(new Uint8Array(20)));const id=newId();
  /* uma chave ativa por relógio: a anterior é desativada */
  if(relogioId)await db.prepare('UPDATE agv30_ponto_coletor SET active=0 WHERE organization_id=? AND farm_id=? AND relogio_id=?').bind(...scope,relogioId).run();
  const prev=relogioId?await db.prepare('SELECT MAX(last_nsr) AS n FROM agv30_ponto_coletor WHERE organization_id=? AND farm_id=? AND relogio_id=?').bind(...scope,relogioId).first():null;
  await db.prepare('INSERT INTO agv30_ponto_coletor(id,organization_id,farm_id,relogio_id,relogio_nome,token_hash,created_by,last_nsr) VALUES(?,?,?,?,?,?,?,?)').bind(id,...scope,relogioId||null,nome,await sha(token),u.user_id,Number(prev?.n)||0).run();
  return json({ok:true,id,token,aviso:'Guarde a chave: ela só aparece agora.'});}
 if(url.pathname==='/api/rh/coletor/revogar'&&req.method==='POST'){if(!canWrite)return fail('Não autorizado.',403);
  const b=await body();await db.prepare('UPDATE agv30_ponto_coletor SET active=0 WHERE id=? AND organization_id=? AND farm_id=?').bind(clean(b.id,80),...scope).run();return json({ok:true});}
 if(url.pathname==='/api/rh/coletor/pendentes'&&req.method==='GET'){if(!canWrite)return json({arquivos:[]});
  const r=await db.prepare("SELECT id,relogio_nome,received_at,lines,nsr_from,nsr_to,content FROM agv30_ponto_afd WHERE organization_id=? AND farm_id=? AND status='Pendente' ORDER BY received_at LIMIT 20").bind(...scope).all();
  return json({arquivos:r.results||[]});}
 if(url.pathname==='/api/rh/coletor/importado'&&req.method==='POST'){if(!canWrite)return fail('Não autorizado.',403);
  const b=await body();const st=['Importado','Sem marcações novas','Erro'].includes(b.status)?b.status:'Importado';
  await db.prepare("UPDATE agv30_ponto_afd SET status=?,imported_at=CURRENT_TIMESTAMP,imported_by=?,import_id=?,summary=? WHERE id=? AND organization_id=? AND farm_id=? AND status='Pendente'").bind(st,u.user_id,clean(b.importId,80)||null,clean(b.resumo,500),clean(b.id,80),...scope).run();
  return json({ok:true});}
 return fail('Endpoint não encontrado.',404);
}
