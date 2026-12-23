// AGROVELYX 2.4 — Importação do S4 (planilhas), entrada de NF-e (XML) e estoque de insumos.
// Toda operação fica restrita à organização/granja da sessão autenticada.
const ok=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
const fail=(m,s=400)=>ok({error:m},s);
const uuid=()=>crypto.randomUUID();
const clean=(v,n=200)=>v===null||v===undefined?'':String(v).trim().slice(0,n);
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').trim().toUpperCase().replace(/\s+/g,' ');
const digits=s=>String(s||'').replace(/\D/g,'');
const num=v=>{const n=typeof v==='number'?v:Number(String(v??'').replace(',','.'));return Number.isFinite(n)?n:NaN;};
const isoDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(String(s||''));
const round=(n,d=6)=>Math.round(n*10**d)/10**d;

function permissions(db,u){const cache=new Map();return async(module,action='write')=>{if(['OWNER','ADMIN'].includes(u.role))return true;const code=`${module}:${action}`;if(!cache.has(code)){const r=await db.prepare('SELECT up.allowed FROM user_permissions up JOIN access_permissions p ON p.id=up.permission_id WHERE up.user_id=? AND up.organization_id=? AND p.permission_code=?').bind(u.user_id,u.organization_id,code).first();cache.set(code,r?.allowed===1);}return cache.get(code);};}
const auditStmt=(db,u,module,entity,id,action)=>db.prepare('INSERT INTO audit_logs(id,organization_id,farm_id,user_id,action_type,module_name,entity_type,entity_id,occurred_at) VALUES(?,?,?,?,?,?,?,?,?)').bind(uuid(),u.organization_id,u.farm_id,u.user_id,action,module,entity,id,new Date().toISOString());
const insertRecord=(db,u,type,id,payload)=>db.prepare('INSERT INTO erp_records(id,organization_id,farm_id,record_type,payload_json,created_by,updated_by) VALUES(?,?,?,?,?,?,?)').bind(id,u.organization_id,u.farm_id,type,JSON.stringify(payload),u.user_id,u.user_id);
const updateRecord=(db,u,id,payload)=>db.prepare('UPDATE erp_records SET payload_json=?,updated_by=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND organization_id=? AND farm_id=?').bind(JSON.stringify(payload),u.user_id,id,u.organization_id,u.farm_id);
async function recordsOf(db,u,type){const rows=(await db.prepare('SELECT id,payload_json FROM erp_records WHERE organization_id=? AND farm_id=? AND record_type=?').bind(u.organization_id,u.farm_id,type).all()).results;const out=[];for(const r of rows){try{out.push({id:r.id,value:JSON.parse(r.payload_json)})}catch{}}return out;}

/* ------------------------------------------------------------------ */
/* Importação S4: upsert idempotente (reimportar não duplica)          */
/* ------------------------------------------------------------------ */
const IMPORT_TYPES={
 'Animais e lotes':v=>norm(v['Identificação interna']),
 'Inspeção de leitoas':v=>v._chave_importacao?norm(v._chave_importacao):'',
 'Lotes e movimentações':v=>v['Tipo de registro']==='Lote'?norm(v['Código do lote']):'',
 'Mapa de produção':v=>norm(v['Ano-Semana']),
 'Alertas S4':v=>norm(`${v['Relatório']}|${v['Data de exportação']}`),
 'Parâmetros de produção':v=>norm(v['Ano'])
};
// Dados lançados/movimentados no AGROVELYX têm prioridade sobre o S4.
const PROTECTED={'Animais e lotes':['Fase atual','Lote atual','Baia / localização','Situação','Sexo','Data de nascimento','Brinco'],'Lotes e movimentações':['Situação do lote','Destino / instalação']};
function validValue(type,value){if(!value||typeof value!=='object'||Array.isArray(value))return false;for(const [k,v] of Object.entries(value)){if(typeof k!=='string'||k.length>100)return false;if(v!==null&&typeof v==='object'){if(!(type==='Alertas S4'&&k==='Itens'&&Array.isArray(v)))return false;}}return JSON.stringify(value).length<=120000;}
async function importRecords(req,db,u,can){
 const b=await req.json();const type=clean(b.type,80);const keyOf=IMPORT_TYPES[type];
 if(!keyOf)return fail('Tipo de importação não suportado.');
 if(!await can(type))return fail(`Sem permissão de cadastro em ${type}.`,403);
 const items=b.items;if(!Array.isArray(items)||!items.length||items.length>40)return fail('Envie de 1 a 40 registros por lote de importação.');
 const existing=new Map();for(const r of await recordsOf(db,u,type)){const k=keyOf(r.value);if(k&&!existing.has(k))existing.set(k,r);}
 let animalsByCode=null;
 if(type==='Inspeção de leitoas'){animalsByCode=new Map();for(const a of await recordsOf(db,u,'Animais e lotes'))animalsByCode.set(norm(a.value['Identificação interna']),a);}
 const stmts=[],now=new Date().toISOString();let created=0,updated=0,unchanged=0;const saved=[];
 for(const raw of items){
  const value=raw&&raw.value;if(!validValue(type,value))return fail('Registro inválido na importação.');
  const key=keyOf(value);if(!key)return fail('Registro sem chave de identificação.');
  const incoming={};for(const [k,v] of Object.entries(value)){if(k==='_id')continue;incoming[k]=typeof v==='string'?v.trim().slice(0,500):v;}
  if(animalsByCode){const a=animalsByCode.get(norm(incoming['Identificação interna']));if(a){incoming['Animal ID']=a.id;incoming['Brinco']=incoming['Brinco']||a.value.Brinco||'';}}
  const found=existing.get(key);
  if(found){
   const merged={...found.value};const keep=new Set(PROTECTED[type]||[]);let changed=false;
   for(const [k,v] of Object.entries(incoming)){if(v===''||v===null||v===undefined)continue;if(keep.has(k)&&merged[k]!==undefined&&merged[k]!=='')continue;if(JSON.stringify(merged[k])!==JSON.stringify(v)){merged[k]=v;changed=true;}}
   if(!changed){unchanged++;saved.push(found.value);continue;}
   merged._id=found.id;merged._updated=now;stmts.push(updateRecord(db,u,found.id,merged));updated++;found.value=merged;saved.push(merged);
  }else{
   const id=uuid();const rec={...incoming,_id:id,_created:now,_updated:now};stmts.push(insertRecord(db,u,type,id,rec));existing.set(key,{id,value:rec});created++;saved.push(rec);
  }
 }
 if(stmts.length){stmts.push(auditStmt(db,u,type,'erp_records',saved[0]?._id||'importacao','IMPORT_S4'));await db.batch(stmts);}
 return ok({ok:true,created,updated,unchanged,records:saved});
}

/* ------------------------------------------------------------------ */
/* NF-e: entrada por XML e direcionamento para o estoque correto       */
/* ------------------------------------------------------------------ */
const CATEGORIES={
 'Ingrediente de ração':{destination:'INGREDIENTE',area:'Fábrica de ração'},
 'Ração pronta':{destination:'INSUMO',area:'Ração pronta'},
 'Medicamento':{destination:'INSUMO',area:'Farmácia'},
 'Vacina':{destination:'INSUMO',area:'Farmácia'},
 'Material veterinário':{destination:'INSUMO',area:'Farmácia'},
 'Sêmen':{destination:'INSUMO',area:'Reprodução'},
 'Material de inseminação':{destination:'INSUMO',area:'Reprodução'},
 'Limpeza e desinfecção':{destination:'INSUMO',area:'Almoxarifado'},
 'EPI e uniformes':{destination:'INSUMO',area:'Almoxarifado'},
 'Peças e manutenção':{destination:'INSUMO',area:'Almoxarifado'},
 'Combustível e lubrificante':{destination:'INSUMO',area:'Almoxarifado'},
 'Outros insumos':{destination:'INSUMO',area:'Almoxarifado'},
 'Não estocar':{destination:'IGNORAR',area:''}
};
async function invoiceOf(db,u,id){return db.prepare('SELECT * FROM agv24_invoices WHERE id=? AND organization_id=? AND farm_id=?').bind(id,u.organization_id,u.farm_id).first();}
async function nfeStart(req,db,u,can){
 if(!await can('Entrada de NF-e (XML)'))return fail('Sem permissão para dar entrada em notas.',403);
 const b=await req.json(),h=b.header||{};const key=digits(h.accessKey);
 if(key.length!==44)return fail('Chave de acesso da NF-e inválida (precisa ter 44 dígitos).');
 const itemsCount=Math.trunc(num(h.itemsCount));if(!(itemsCount>0&&itemsCount<=990))return fail('Quantidade de itens inválida.');
 const old=await db.prepare('SELECT id,status,imported_at FROM agv24_invoices WHERE farm_id=? AND access_key=?').bind(u.farm_id,key).first();
 if(old&&old.status==='CONCLUIDA')return fail(`Esta NF-e já foi importada em ${String(old.imported_at).slice(0,10).split('-').reverse().join('/')}. Nada foi lançado de novo.`,409);
 if(old){const done=(await db.prepare('SELECT item_number FROM agv24_invoice_items WHERE invoice_id=?').bind(old.id).all()).results.map(r=>r.item_number);return ok({ok:true,invoiceId:old.id,resumed:true,doneItems:done});}
 const xml=typeof b.xml==='string'&&b.xml.length<=700000?b.xml:null;const id=uuid();
 const stmts=[db.prepare('INSERT INTO agv24_invoices(id,organization_id,farm_id,access_key,number,series,issue_date,supplier_name,supplier_doc,total_value,items_count,xml_text,imported_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(id,u.organization_id,u.farm_id,key,clean(h.number,20),clean(h.series,10),isoDate(h.issueDate)?h.issueDate:null,clean(h.supplierName,160),digits(h.supplierDoc),Math.max(0,num(h.totalValue)||0),itemsCount,xml,u.user_id)];
 // Fornecedor no cadastro comercial (por CNPJ/CPF), sem duplicar.
 const doc=digits(h.supplierDoc);if(doc){const sup=(await recordsOf(db,u,'Fornecedores')).find(r=>digits(r.value['CNPJ / CPF'])===doc);if(!sup){const sid=uuid();stmts.push(insertRecord(db,u,'Fornecedores',sid,{_id:sid,'Nome / razão social':clean(h.supplierName,160),'CNPJ / CPF':clean(h.supplierDocFormatted||h.supplierDoc,30),'Categoria':'Fornecedor de insumos (NF-e)','Observações':'Cadastrado automaticamente pela entrada de NF-e',_created:new Date().toISOString()}));}}
 await db.batch(stmts);return ok({ok:true,invoiceId:id,resumed:false,doneItems:[]},201);
}
async function nfeItems(req,db,u,can){
 if(!await can('Entrada de NF-e (XML)'))return fail('Sem permissão para dar entrada em notas.',403);
 const b=await req.json();const inv=await invoiceOf(db,u,clean(b.invoiceId,80));if(!inv)return fail('Nota não encontrada nesta granja.',404);if(inv.status!=='IMPORTANDO')return fail('Esta nota já foi concluída.',409);
 const items=b.items;if(!Array.isArray(items)||!items.length||items.length>8)return fail('Envie de 1 a 8 itens por etapa.');
 const done=new Set((await db.prepare('SELECT item_number FROM agv24_invoice_items WHERE invoice_id=?').bind(inv.id).all()).results.map(r=>r.item_number));
 const stmts=[],now=new Date().toISOString(),supplyCache=new Map();let processed=0;
 let fabSuppliers=null,fabIngredients=null,fabSupplierId=null,fabSupplierName=clean(inv.supplier_name,160)||'Fornecedor da NF-e';
 const ensureFabSupplier=async()=>{if(fabSupplierId)return fabSupplierId;fabSuppliers=fabSuppliers||await recordsOf(db,u,'Fornecedores da fábrica');const doc=digits(inv.supplier_doc);let s=fabSuppliers.find(r=>doc&&digits(r.value.CNPJ)===doc)||fabSuppliers.find(r=>norm(r.value.Nome)===norm(fabSupplierName));if(s){fabSupplierId=s.id;fabSupplierName=s.value.Nome||fabSupplierName;return fabSupplierId;}fabSupplierId=uuid();stmts.push(insertRecord(db,u,'Fornecedores da fábrica',fabSupplierId,{_id:fabSupplierId,Nome:fabSupplierName,CNPJ:inv.supplier_doc||'',Contato:'',Observações:'Cadastrado pela entrada de NF-e',_created:now}));fabSuppliers.push({id:fabSupplierId,value:{Nome:fabSupplierName,CNPJ:inv.supplier_doc}});return fabSupplierId;};
 for(const it of items){
  const n=Math.trunc(num(it.itemNumber));if(!(n>0))return fail('Número de item inválido.');if(done.has(n))continue;
  const category=clean(it.category,60);const cfg=CATEGORIES[category];if(!cfg)return fail(`Categoria inválida no item ${n}.`);
  const qty=num(it.quantity),factor=num(it.factor),total=Math.max(0,num(it.totalValue)||0);const desc=clean(it.description,200);if(!desc)return fail(`Item ${n} sem descrição.`);
  const target=clean(it.targetName,160)||desc;let baseUnit=clean(it.baseUnit,12)||clean(it.unit,12)||'UN';
  if(cfg.destination!=='IGNORAR'&&!(qty>0&&factor>0))return fail(`Item ${n}: quantidade e fator de conversão precisam ser maiores que zero.`);
  if(cfg.destination==='INGREDIENTE')baseUnit='kg';
  const baseQty=cfg.destination==='IGNORAR'?0:round(qty*factor,4);const expiry=isoDate(it.expiry)?it.expiry:null,batch=clean(it.batch,80);
  const itemId=uuid();
  stmts.push(db.prepare('INSERT INTO agv24_invoice_items(id,invoice_id,farm_id,item_number,product_code,description,ncm,cfop,unit,quantity,unit_value,total_value,category,destination,target_name,factor,base_qty,base_unit,batch,expiry) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(itemId,inv.id,u.farm_id,n,clean(it.productCode,60),desc,digits(it.ncm).slice(0,8),digits(it.cfop).slice(0,4),clean(it.unit,12),Number.isFinite(qty)?qty:0,Math.max(0,num(it.unitValue)||0),total,category,cfg.destination,target,Number.isFinite(factor)&&factor>0?factor:1,baseQty,baseUnit,batch,expiry));
  if(cfg.destination==='INSUMO'){
   const nname=norm(target),ck=nname+'|'+baseUnit.toUpperCase();let sid=supplyCache.get(ck);
   if(!sid){const row=await db.prepare('SELECT id FROM agv24_supply_items WHERE farm_id=? AND normalized_name=? AND upper(base_unit)=?').bind(u.farm_id,nname,baseUnit.toUpperCase()).first();if(row)sid=row.id;else{sid=uuid();stmts.push(db.prepare('INSERT INTO agv24_supply_items(id,organization_id,farm_id,name,normalized_name,category,stock_area,base_unit) VALUES(?,?,?,?,?,?,?,?)').bind(sid,u.organization_id,u.farm_id,target,nname,category,cfg.area,baseUnit));}supplyCache.set(ck,sid);}
   const lotId=uuid();const cost=baseQty>0?round(total/baseQty,6):0;
   stmts.push(db.prepare('INSERT INTO agv24_supply_lots(id,organization_id,farm_id,item_id,invoice_id,invoice_item_id,batch,expiry,received_qty,remaining_qty,unit_cost) VALUES(?,?,?,?,?,?,?,?,?,?,?)').bind(lotId,u.organization_id,u.farm_id,sid,inv.id,itemId,batch,expiry,baseQty,baseQty,cost));
   stmts.push(db.prepare('INSERT INTO agv24_supply_ledger(id,organization_id,farm_id,item_id,lot_id,source_type,source_id,delta,reason,destination,actor_user_id) VALUES(?,?,?,?,?,?,?,?,?,?,?)').bind(uuid(),u.organization_id,u.farm_id,sid,lotId,'NFE',itemId,baseQty,`NF-e ${inv.number||''} item ${n}`,cfg.area,u.user_id));
  }
  if(cfg.destination==='INGREDIENTE'){
   const supId=await ensureFabSupplier();fabIngredients=fabIngredients||await recordsOf(db,u,'Ingredientes por fornecedor');
   let ing=fabIngredients.find(r=>r.value['Fornecedor ID']===supId&&norm(r.value['Nome do ingrediente'])===norm(target));
   if(!ing){const iid=uuid();ing={id:iid,value:{_id:iid,'Nome do ingrediente':target,'Fornecedor ID':supId,Fornecedor:fabSupplierName,Unidade:'kg',_created:now}};stmts.push(insertRecord(db,u,'Ingredientes por fornecedor',iid,ing.value));fabIngredients.push(ing);}
   const purchaseId=uuid(),lotId=uuid(),unitCost=baseQty>0?round(total/baseQty,6):0;
   const purchase={_id:purchaseId,'Número da compra':`NF ${inv.number||''}/${n}`,'Fornecedor ID':supId,Fornecedor:fabSupplierName,'Ingrediente ID':ing.id,Ingrediente:target,'Quantidade (kg)':baseQty,'Preço unitário (R$/kg)':unitCost,'Data de compra':inv.issue_date||now.slice(0,10),'NF-e':inv.number||'','Chave NF-e':inv.access_key,'Situação':'Recebido','Recebido em':now,'Recebido por usuário':u.username,'Origem':'Entrada de NF-e (XML)','Gerado por':u.username,_created:now};
   stmts.push(insertRecord(db,u,'Compra de ingredientes',purchaseId,purchase));
   stmts.push(db.prepare("INSERT INTO agv23_purchase_states(farm_id,record_id,status,changed_by) VALUES(?,?,'RECEBIDO',?)").bind(u.farm_id,purchaseId,u.user_id));
   stmts.push(db.prepare('INSERT INTO agv23_ingredient_lots(id,organization_id,farm_id,purchase_id,ingredient_name,supplier_id,received_kg,remaining_kg,unit_cost) VALUES(?,?,?,?,?,?,?,?,?)').bind(lotId,u.organization_id,u.farm_id,purchaseId,norm(target),supId,baseQty,baseQty,unitCost));
   stmts.push(db.prepare('INSERT INTO agv23_stock_ledger(id,organization_id,farm_id,ingredient_name,ingredient_lot_id,source_type,source_id,delta_kg,actor_user_id) VALUES(?,?,?,?,?,?,?,?,?)').bind(uuid(),u.organization_id,u.farm_id,norm(target),lotId,'RECEBIMENTO',purchaseId,baseQty,u.user_id));
  }
  const code=clean(it.productCode,60),doc=digits(inv.supplier_doc);
  if(code&&doc)stmts.push(db.prepare(`INSERT INTO agv24_product_map(farm_id,supplier_doc,product_code,category,destination,target_name,factor,base_unit) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(farm_id,supplier_doc,product_code) DO UPDATE SET category=excluded.category,destination=excluded.destination,target_name=excluded.target_name,factor=excluded.factor,base_unit=excluded.base_unit,updated_at=CURRENT_TIMESTAMP`).bind(u.farm_id,doc,code,category,cfg.destination,target,Number.isFinite(factor)&&factor>0?factor:1,baseUnit));
  done.add(n);processed++;
 }
 if(stmts.length){stmts.push(auditStmt(db,u,'Entrada de NF-e (XML)','agv24_invoices',inv.id,'NFE_ITEMS'));await db.batch(stmts);}
 return ok({ok:true,processed});
}
async function nfeFinish(req,db,u,can){
 if(!await can('Entrada de NF-e (XML)'))return fail('Sem permissão.',403);
 const b=await req.json();const inv=await invoiceOf(db,u,clean(b.invoiceId,80));if(!inv)return fail('Nota não encontrada.',404);
 const c=await db.prepare('SELECT COUNT(*) n FROM agv24_invoice_items WHERE invoice_id=?').bind(inv.id).first();
 if((c?.n||0)<inv.items_count)return fail(`Faltam ${inv.items_count-(c?.n||0)} item(ns) desta nota. Importe novamente o mesmo XML para concluir.`,409);
 await db.batch([db.prepare("UPDATE agv24_invoices SET status='CONCLUIDA' WHERE id=? AND farm_id=?").bind(inv.id,u.farm_id),auditStmt(db,u,'Entrada de NF-e (XML)','agv24_invoices',inv.id,'NFE_DONE')]);
 return ok({ok:true});
}
async function nfeList(db,u,can){
 if(!await can('Entrada de NF-e (XML)','read')&&!await can('Entrada de NF-e (XML)'))return fail('Sem permissão.',403);
 const inv=(await db.prepare("SELECT i.id,i.access_key,i.number,i.series,i.issue_date,i.supplier_name,i.supplier_doc,i.total_value,i.items_count,i.status,i.imported_at,(SELECT COALESCE(SUM(CASE WHEN lower(it.base_unit)='kg' THEN it.base_qty WHEN upper(it.unit) IN ('KG','KGS') THEN it.quantity ELSE 0 END),0) FROM agv24_invoice_items it WHERE it.invoice_id=i.id) AS items_kg FROM agv24_invoices i WHERE i.organization_id=? AND i.farm_id=? ORDER BY i.imported_at DESC LIMIT 2000").bind(u.organization_id,u.farm_id).all()).results;
 // 3.0.3: pesagem (ticket da balança), transportador e placa de cada nota
 const pes=new Map();for(const r of await recordsOf(db,u,NFE_WEIGH))pes.set(r.value['Invoice ID'],r.value);
 for(const x of inv){const w=pes.get(x.id)||{};x.note_kg=Number(w['Peso da nota (kg)'])>0?Number(w['Peso da nota (kg)']):x.items_kg;x.ticket=w['Número do ticket']||'';x.scale_kg=w['Peso na balança (kg)']===''||w['Peso na balança (kg)']==null?null:Number(w['Peso na balança (kg)']);x.carrier=w.Transportador||'';x.freight_mode=w['Modalidade do frete']||'';x.service_date=w['Data do serviço']||'';x.freight=w['Valor do frete (R$)']==null||w['Valor do frete (R$)']===''?null:Number(w['Valor do frete (R$)']);x.plate=w.Placa||'';x.diff_kg=x.scale_kg!=null&&x.note_kg>0?round(x.scale_kg-x.note_kg,3):null;}
 return ok({invoices:inv});
}
/* 3.0.3: ticket da balança, peso recebido, transportador e placa de uma nota lançada (sem SQL: fica em erp_records) */
const NFE_WEIGH='Pesagens de NF-e';
async function nfeWeigh(req,db,u,can){
 if(!await can('Entrada de NF-e (XML)'))return fail('Sem permissão para alterar notas.',403);
 const b=await req.json();let inv=null;
 if(b.invoiceId)inv=await invoiceOf(db,u,clean(b.invoiceId,80));
 if(!inv&&b.accessKey)inv=await db.prepare('SELECT * FROM agv24_invoices WHERE farm_id=? AND organization_id=? AND access_key=?').bind(u.farm_id,u.organization_id,digits(b.accessKey)).first();
 if(!inv)return fail('Nota não encontrada nesta granja.',404);
 const id='pes-'+inv.id;const old=await db.prepare('SELECT payload_json FROM erp_records WHERE id=? AND farm_id=? AND organization_id=?').bind(id,u.farm_id,u.organization_id).first();
 let prev={};try{prev=old?JSON.parse(old.payload_json):{};}catch{}
 const has=k=>Object.prototype.hasOwnProperty.call(b,k);
 const scale=has('scaleKg')?(b.scaleKg===''||b.scaleKg==null?null:num(b.scaleKg)):prev['Peso na balança (kg)'];
 if(scale!=null&&scale!==''&&!(scale>0))return fail('Peso na balança inválido.');
 const noteKg=has('noteKg')&&num(b.noteKg)>0?num(b.noteKg):prev['Peso da nota (kg)']??null;
 const now=new Date().toISOString();
 const v={...prev,_id:id,'Invoice ID':inv.id,'Chave de acesso':inv.access_key,Nota:`${inv.number||''}${inv.series?'/'+inv.series:''}`,Fornecedor:inv.supplier_name||'',
  'Número do ticket':has('ticket')?clean(b.ticket,40):(prev['Número do ticket']||''),'Peso na balança (kg)':scale??null,'Peso da nota (kg)':noteKg,
  Transportador:has('carrier')?clean(b.carrier,120):(prev.Transportador||''),'Data do serviço':has('serviceDate')?(isoDate(b.serviceDate)?b.serviceDate:''):(prev['Data do serviço']||''),'Modalidade do frete':has('freightMode')?clean(b.freightMode,60):(prev['Modalidade do frete']||''),'Valor do frete (R$)':has('freight')?(b.freight===''||b.freight==null||!(num(b.freight)>=0)?null:round(num(b.freight),2)):(prev['Valor do frete (R$)']??null),Placa:has('plate')?clean(b.plate,10).toUpperCase():(prev.Placa||''),
  'Registrado por':u.username,_created:prev._created||now,_updated:now};
 const items=(await db.prepare("SELECT COALESCE(SUM(CASE WHEN lower(base_unit)='kg' THEN base_qty WHEN upper(unit) IN ('KG','KGS') THEN quantity ELSE 0 END),0) kg FROM agv24_invoice_items WHERE invoice_id=?").bind(inv.id).first())?.kg||0;
 const nk=Number(v['Peso da nota (kg)'])>0?Number(v['Peso da nota (kg)']):items;v['Diferença (kg)']=v['Peso na balança (kg)']!=null&&nk>0?round(Number(v['Peso na balança (kg)'])-nk,3):null;
 const json=JSON.stringify(v);
 await db.batch([old?db.prepare('UPDATE erp_records SET payload_json=?,updated_by=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND farm_id=? AND organization_id=?').bind(json,u.user_id,id,u.farm_id,u.organization_id):insertRecord(db,u,NFE_WEIGH,id,v),auditStmt(db,u,'Entrada de NF-e (XML)','agv24_invoices',inv.id,'NFE_TICKET')]);
 return ok({ok:true,weigh:v});
}
/* 3.0.3.1: excluir uma nota lançada (estoque, compras da fábrica, contas a pagar em aberto e pesagem).
   Só permite se nada dessa nota já saiu do estoque ou foi usado em ordem de produção. */
async function nfeDelete(req,db,u,can){
 if(!await can('Entrada de NF-e (XML)'))return fail('Sem permissão para excluir notas.',403);
 const b=await req.json();const inv=await invoiceOf(db,u,clean(b.invoiceId,80));if(!inv)return fail('Nota não encontrada nesta granja.',404);
 const F=u.farm_id,O=u.organization_id;
 const sl=(await db.prepare('SELECT id,received_qty,remaining_qty FROM agv24_supply_lots WHERE farm_id=? AND invoice_id=?').bind(F,inv.id).all()).results;
 if(sl.some(l=>Math.abs(l.received_qty-l.remaining_qty)>1e-6))return fail('Não dá para excluir: parte do estoque desta nota já teve saída. Faça um ajuste em vez de excluir.',409);
 const pur=(await db.prepare("SELECT id FROM erp_records WHERE organization_id=? AND farm_id=? AND record_type='Compra de ingredientes' AND json_extract(payload_json,'$.\"Chave NF-e\"')=?").bind(O,F,inv.access_key).all()).results.map(r=>r.id);
 const lots=pur.length?(await db.prepare(`SELECT id,received_kg,remaining_kg FROM agv23_ingredient_lots WHERE farm_id=? AND purchase_id IN (${pur.map(()=>'?').join(',')})`).bind(F,...pur).all()).results:[];
 if(lots.some(l=>Math.abs(l.received_kg-l.remaining_kg)>1e-6))return fail('Não dá para excluir: parte do ingrediente desta nota já foi usada em ordem de produção.',409);
 if(lots.length){const used=await db.prepare(`SELECT COUNT(*) n FROM agv23_production_ingredients WHERE ingredient_lot_id IN (${lots.map(()=>'?').join(',')})`).bind(...lots.map(l=>l.id)).first();if((used?.n||0)>0)return fail('Não dá para excluir: o ingrediente desta nota já entrou numa ordem de produção.',409);}
 const contas=(await db.prepare("SELECT id,json_extract(payload_json,'$.\"Situação\"') st FROM erp_records WHERE organization_id=? AND farm_id=? AND record_type='Contas a pagar' AND json_extract(payload_json,'$.\"Chave de acesso\"')=?").bind(O,F,inv.access_key).all()).results;
 const openC=contas.filter(c=>!c.st||c.st==='Em aberto').map(c=>c.id),kept=contas.length-openC.length;
 const st=[];const inList=(arr)=>arr.map(()=>'?').join(',');
 if(lots.length){st.push(db.prepare(`DELETE FROM agv23_stock_ledger WHERE farm_id=? AND ingredient_lot_id IN (${inList(lots)})`).bind(F,...lots.map(l=>l.id)));st.push(db.prepare(`DELETE FROM agv23_ingredient_lots WHERE farm_id=? AND id IN (${inList(lots)})`).bind(F,...lots.map(l=>l.id)));}
 if(pur.length){st.push(db.prepare(`DELETE FROM agv23_purchase_states WHERE farm_id=? AND record_id IN (${inList(pur)})`).bind(F,...pur));st.push(db.prepare(`DELETE FROM erp_records WHERE organization_id=? AND farm_id=? AND id IN (${inList(pur)})`).bind(O,F,...pur));}
 if(sl.length){st.push(db.prepare(`DELETE FROM agv24_supply_ledger WHERE farm_id=? AND lot_id IN (${inList(sl)})`).bind(F,...sl.map(l=>l.id)));st.push(db.prepare('DELETE FROM agv24_supply_lots WHERE farm_id=? AND invoice_id=?').bind(F,inv.id));}
 st.push(db.prepare('DELETE FROM agv24_invoice_items WHERE farm_id=? AND invoice_id=?').bind(F,inv.id));
 st.push(db.prepare('DELETE FROM agv24_invoices WHERE farm_id=? AND organization_id=? AND id=?').bind(F,O,inv.id));
 st.push(db.prepare('DELETE FROM erp_records WHERE organization_id=? AND farm_id=? AND id=?').bind(O,F,'pes-'+inv.id));
 if(openC.length)st.push(db.prepare(`DELETE FROM erp_records WHERE organization_id=? AND farm_id=? AND id IN (${inList(openC)})`).bind(O,F,...openC));
 st.push(auditStmt(db,u,'Entrada de NF-e (XML)','agv24_invoices',inv.id,'NFE_DELETE'));
 await db.batch(st);
 return ok({ok:true,purchases:pur,contas:openC,keptPaid:kept,number:inv.number});
}
/* 3.0.3.2: combinar fornecedores duplicados da fábrica e excluir fornecedor sem movimento */
const SUP='Fornecedores da fábrica',ING='Ingredientes por fornecedor';
async function supMerge(req,db,u,can){
 if(!await can(SUP))return fail('Sem permissão para alterar fornecedores.',403);
 const b=await req.json();const keepId=clean(b.keepId,100);const drops=[...new Set((Array.isArray(b.mergeIds)?b.mergeIds:[]).map(x=>clean(x,100)))].filter(x=>x&&x!==keepId);
 if(!keepId||!drops.length)return fail('Escolha o fornecedor que fica e pelo menos um para juntar nele.');
 const sups=await recordsOf(db,u,SUP);const keep=sups.find(r=>r.id===keepId);if(!keep)return fail('Fornecedor principal não encontrado.',404);
 const dropRecs=drops.map(id=>sups.find(r=>r.id===id));if(dropRecs.some(x=>!x))return fail('Fornecedor a juntar não encontrado.',404);
 const F=u.farm_id,O=u.organization_id,now=new Date().toISOString(),st=[];const kName=keep.value.Nome||keep.value['Nome / razão social']||'';
 const kv={...keep.value};for(const d of dropRecs)for(const [k,v] of Object.entries(d.value)){if(k.startsWith('_'))continue;if((kv[k]===undefined||kv[k]===''||kv[k]===null)&&v!==''&&v!=null)kv[k]=v;}
 kv._updated=now;kv['Combinado com']=[...(Array.isArray(kv['Combinado com'])?kv['Combinado com']:[]),...dropRecs.map(d=>d.value.Nome||d.id)];
 st.push(db.prepare('UPDATE erp_records SET payload_json=?,updated_by=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND farm_id=? AND organization_id=?').bind(JSON.stringify(kv),u.user_id,keepId,F,O));
 const ings=await recordsOf(db,u,ING);const keepIng=new Map(ings.filter(r=>r.value['Fornecedor ID']===keepId).map(r=>[norm(r.value['Nome do ingrediente']),r.id]));const remap=new Map();let movedIng=0;
 for(const r of ings.filter(r=>drops.includes(r.value['Fornecedor ID']))){const n=norm(r.value['Nome do ingrediente']);
  if(keepIng.has(n)){remap.set(r.id,keepIng.get(n));st.push(db.prepare('DELETE FROM erp_records WHERE id=? AND farm_id=? AND organization_id=?').bind(r.id,F,O));}
  else{keepIng.set(n,r.id);movedIng++;st.push(db.prepare('UPDATE erp_records SET payload_json=?,updated_by=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND farm_id=? AND organization_id=?').bind(JSON.stringify({...r.value,'Fornecedor ID':keepId,Fornecedor:kName,_updated:now}),u.user_id,r.id,F,O));}}
 const ph=drops.map(()=>'?').join(',');const rk=[...remap.keys()];
 const refs=(await db.prepare(`SELECT id,record_type,payload_json FROM erp_records WHERE organization_id=? AND farm_id=? AND record_type NOT IN (?,?) AND (json_extract(payload_json,'$."Fornecedor ID"') IN (${ph})${rk.length?` OR json_extract(payload_json,'$."Ingrediente ID"') IN (${rk.map(()=>'?').join(',')})`:''})`).bind(O,F,SUP,ING,...drops,...rk).all()).results;
 for(const r of refs){let v;try{v=JSON.parse(r.payload_json);}catch{continue;}if(drops.includes(v['Fornecedor ID'])){v['Fornecedor ID']=keepId;v.Fornecedor=kName;}if(remap.has(v['Ingrediente ID']))v['Ingrediente ID']=remap.get(v['Ingrediente ID']);v._updated=now;st.push(db.prepare('UPDATE erp_records SET payload_json=?,updated_by=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND farm_id=? AND organization_id=?').bind(JSON.stringify(v),u.user_id,r.id,F,O));}
 st.push(db.prepare(`UPDATE agv23_ingredient_lots SET supplier_id=? WHERE farm_id=? AND supplier_id IN (${ph})`).bind(keepId,F,...drops));
 st.push(db.prepare(`UPDATE agv23_production_ingredients SET supplier_id=? WHERE supplier_id IN (${ph}) AND order_id IN (SELECT id FROM agv23_production_orders WHERE farm_id=?)`).bind(keepId,...drops,F));
 st.push(db.prepare(`DELETE FROM erp_records WHERE organization_id=? AND farm_id=? AND record_type=? AND id IN (${ph})`).bind(O,F,SUP,...drops));
 st.push(auditStmt(db,u,SUP,'erp_records',keepId,'SUPPLIER_MERGE'));
 await db.batch(st);
 return ok({ok:true,keep:keepId,merged:drops.length,records:refs.length,ingredientsMoved:movedIng,ingredientsUnified:remap.size});
}
async function supDelete(req,db,u,can){
 if(!await can(SUP))return fail('Sem permissão para alterar fornecedores.',403);
 const b=await req.json();const id=clean(b.id,100);const F=u.farm_id,O=u.organization_id;
 const sup=await db.prepare('SELECT id FROM erp_records WHERE id=? AND farm_id=? AND organization_id=? AND record_type=?').bind(id,F,O,SUP).first();if(!sup)return fail('Fornecedor não encontrado.',404);
 const ingIds=(await db.prepare("SELECT id FROM erp_records WHERE organization_id=? AND farm_id=? AND record_type=? AND json_extract(payload_json,'$.\"Fornecedor ID\"')=?").bind(O,F,ING,id).all()).results.map(r=>r.id);
 const ids=[id,...ingIds];const ph=ids.map(()=>'?').join(',');
 const used=await db.prepare(`SELECT COUNT(*) n FROM erp_records WHERE organization_id=? AND farm_id=? AND id NOT IN (${ph}) AND (json_extract(payload_json,'$."Fornecedor ID"') IN (${ph}) OR json_extract(payload_json,'$."Ingrediente ID"') IN (${ph}))`).bind(O,F,...ids,...ids,...ids).first();
 const lots=await db.prepare('SELECT COUNT(*) n FROM agv23_ingredient_lots WHERE farm_id=? AND supplier_id=?').bind(F,id).first();
 const n=(used?.n||0)+(lots?.n||0);
 if(n>0)return fail(`Este fornecedor tem ${n} lançamento(s) (compras, notas, contratos ou lotes). Para não perder o histórico, use "Combinar" para juntar com o fornecedor certo, ou "Inativar".`,409);
 await db.batch([db.prepare(`DELETE FROM erp_records WHERE organization_id=? AND farm_id=? AND id IN (${ph})`).bind(O,F,...ids),auditStmt(db,u,SUP,'erp_records',id,'SUPPLIER_DELETE')]);
 return ok({ok:true,deleted:ids});
}
async function nfeDetail(db,u,url,can){
 if(!await can('Entrada de NF-e (XML)','read')&&!await can('Entrada de NF-e (XML)'))return fail('Sem permissão.',403);
 const inv=await invoiceOf(db,u,clean(url.searchParams.get('id'),80));if(!inv)return fail('Nota não encontrada.',404);
 const items=(await db.prepare('SELECT item_number,product_code,description,ncm,unit,quantity,unit_value,total_value,category,destination,target_name,factor,base_qty,base_unit,batch,expiry FROM agv24_invoice_items WHERE invoice_id=? ORDER BY item_number').bind(inv.id).all()).results;
 delete inv.xml_text;return ok({invoice:inv,items});
}
async function nfeMap(db,u,url){
 const doc=digits(url.searchParams.get('supplier'));if(!doc)return ok({map:[]});
 const rows=(await db.prepare('SELECT product_code,category,destination,target_name,factor,base_unit FROM agv24_product_map WHERE farm_id=? AND supplier_doc=?').bind(u.farm_id,doc).all()).results;
 const known=await db.prepare('SELECT COUNT(*) n FROM agv24_invoices WHERE farm_id=? AND access_key=? AND status=?').bind(u.farm_id,digits(url.searchParams.get('key')),'CONCLUIDA').first();
 return ok({map:rows,alreadyImported:(known?.n||0)>0});
}

/* ------------------------------------------------------------------ */
/* Estoque de insumos                                                   */
/* ------------------------------------------------------------------ */
async function stockView(db,u,can){
 if(!await can('Estoque de insumos','read')&&!await can('Estoque de insumos'))return fail('Sem permissão.',403);
 const items=(await db.prepare(`SELECT i.id,i.name,i.category,i.stock_area,i.base_unit,i.min_qty,COALESCE(SUM(l.remaining_qty),0) balance,COALESCE(SUM(l.remaining_qty*l.unit_cost),0) value,MIN(CASE WHEN l.remaining_qty>0 THEN l.expiry END) next_expiry,COUNT(CASE WHEN l.remaining_qty>0 THEN 1 END) open_lots FROM agv24_supply_items i LEFT JOIN agv24_supply_lots l ON l.item_id=i.id AND l.farm_id=i.farm_id WHERE i.organization_id=? AND i.farm_id=? GROUP BY i.id ORDER BY i.stock_area,i.name`).bind(u.organization_id,u.farm_id).all()).results;
 const lots=(await db.prepare(`SELECT l.id,l.item_id,l.batch,l.expiry,l.received_qty,l.remaining_qty,l.unit_cost,l.received_at,v.number invoice_number,v.supplier_name FROM agv24_supply_lots l LEFT JOIN agv24_invoices v ON v.id=l.invoice_id WHERE l.organization_id=? AND l.farm_id=? AND l.remaining_qty>0 ORDER BY l.expiry IS NULL,l.expiry,l.received_at`).bind(u.organization_id,u.farm_id).all()).results;
 const moves=(await db.prepare(`SELECT g.created_at,g.source_type,g.delta,g.reason,g.destination,i.name,i.base_unit,u.display_name actor FROM agv24_supply_ledger g JOIN agv24_supply_items i ON i.id=g.item_id LEFT JOIN app_users u ON u.id=g.actor_user_id WHERE g.organization_id=? AND g.farm_id=? ORDER BY g.created_at DESC LIMIT 150`).bind(u.organization_id,u.farm_id).all()).results;
 return ok({items,lots,moves});
}
async function stockOut(req,db,u,can){
 if(!await can('Estoque de insumos'))return fail('Sem permissão para movimentar o estoque.',403);
 const b=await req.json();const itemId=clean(b.itemId,80),qty=num(b.qty),reason=clean(b.reason,300),dest=clean(b.destination,160),date=clean(b.date,10);
 if(!itemId||!(qty>0)||!reason)return fail('Informe item, quantidade e motivo da saída.');if(date&&!isoDate(date))return fail('Data inválida.');
 const item=await db.prepare('SELECT id,name,base_unit FROM agv24_supply_items WHERE id=? AND organization_id=? AND farm_id=?').bind(itemId,u.organization_id,u.farm_id).first();if(!item)return fail('Item não encontrado nesta granja.',404);
 const lots=(await db.prepare('SELECT id,remaining_qty,expiry FROM agv24_supply_lots WHERE item_id=? AND farm_id=? AND remaining_qty>0 ORDER BY expiry IS NULL,expiry,received_at').bind(itemId,u.farm_id).all()).results;
 let left=qty;const stmts=[],src=uuid(),used=[];
 for(const l of lots){if(left<=1e-9)break;const take=Math.min(left,l.remaining_qty);left=round(left-take,6);used.push({lot:l.id,qty:take,expiry:l.expiry});
  stmts.push(db.prepare('UPDATE agv24_supply_lots SET remaining_qty=round(remaining_qty-?,6) WHERE id=? AND farm_id=? AND remaining_qty>=?-0.000001').bind(take,l.id,u.farm_id,take));
  stmts.push(db.prepare('INSERT INTO agv24_supply_ledger(id,organization_id,farm_id,item_id,lot_id,source_type,source_id,delta,reason,destination,actor_user_id) VALUES(?,?,?,?,?,?,?,?,?,?,?)').bind(uuid(),u.organization_id,u.farm_id,itemId,l.id,'SAIDA',src,-take,(date?date+' · ':'')+reason,dest,u.user_id));}
 if(left>1e-6)return fail(`Saldo insuficiente de ${item.name}. Faltam ${left.toLocaleString('pt-BR')} ${item.base_unit}.`,409);
 stmts.push(auditStmt(db,u,'Estoque de insumos','agv24_supply_items',itemId,'STOCK_OUT'));
 try{await db.batch(stmts);}catch(e){return fail('Saída não registrada: o saldo mudou durante a operação. Atualize a tela e tente de novo.',409);}
 return ok({ok:true,used});
}
async function stockMin(req,db,u,can){
 if(!await can('Estoque de insumos'))return fail('Sem permissão.',403);
 const b=await req.json(),min=num(b.minQty);if(!(min>=0))return fail('Estoque mínimo inválido.');
 const r=await db.prepare('UPDATE agv24_supply_items SET min_qty=? WHERE id=? AND organization_id=? AND farm_id=?').bind(min,clean(b.itemId,80),u.organization_id,u.farm_id).run();
 if(!r.meta?.changes)return fail('Item não encontrado.',404);return ok({ok:true});
}


/* 3.3 · Excluir uma receita (Outras receitas) e as contas a receber EM ABERTO geradas por ela.
   Conta já recebida não é apagada: a exclusão é recusada para não sumir com dinheiro que entrou. */
async function recDelete(req,db,u,can){
 if(!await can('Outras receitas'))return fail('Sem permissão para excluir receitas.',403);
 const b=await req.json();const id=clean(b.id,100);const F=u.farm_id,O=u.organization_id;
 const row=await db.prepare('SELECT id,payload_json FROM erp_records WHERE id=? AND farm_id=? AND organization_id=? AND record_type=?').bind(id,F,O,'Outras receitas').first();
 if(!row)return fail('Receita não encontrada nesta granja.',404);
 let v={};try{v=JSON.parse(row.payload_json)||{};}catch{}
 const key=String(v['Chave de acesso']||'').replace(/\D/g,'');
 const crs=(await db.prepare("SELECT id,payload_json FROM erp_records WHERE organization_id=? AND farm_id=? AND record_type='Contas a receber'").bind(O,F).all()).results
  .map(r=>{let x={};try{x=JSON.parse(r.payload_json)||{};}catch{}return {id:r.id,x};})
  .filter(r=>r.x['Origem ID']===id||(key.length===44&&String(r.x['Chave de acesso']||'').replace(/\D/g,'')===key));
 const paid=crs.filter(r=>/receb|pago|quitad|baixad/i.test(String(r.x.Situação||'')));
 if(paid.length)return fail(`Esta receita tem ${paid.length} conta(s) a receber já recebida(s). Para não perder o histórico do dinheiro que entrou, cancele a receita (Editar › Situação: Cancelado) em vez de excluir.`,409);
 const ids=[id,...crs.map(r=>r.id)];const ph=ids.map(()=>'?').join(',');
 await db.batch([db.prepare(`DELETE FROM erp_records WHERE organization_id=? AND farm_id=? AND id IN (${ph})`).bind(O,F,...ids),auditStmt(db,u,'Outras receitas','erp_records',id,'RECEITA_DELETE')]);
 return ok({ok:true,deleted:ids,receivables:crs.length});
}
export async function handleV24(req,db,u,url){
 const can=permissions(db,u),p=url.pathname,m=req.method;
 try{
  if(p==='/api/v24/import'&&m==='POST')return await importRecords(req,db,u,can);
  if(p==='/api/v24/nfe/start'&&m==='POST')return await nfeStart(req,db,u,can);
  if(p==='/api/v24/nfe/items'&&m==='POST')return await nfeItems(req,db,u,can);
  if(p==='/api/v24/nfe/finish'&&m==='POST')return await nfeFinish(req,db,u,can);
  if(p==='/api/v24/nfe/list'&&m==='GET')return await nfeList(db,u,can);
  if(p==='/api/v24/nfe/weigh'&&m==='POST')return await nfeWeigh(req,db,u,can);
  if(p==='/api/v24/nfe/delete'&&m==='POST')return await nfeDelete(req,db,u,can);
  if(p==='/api/v24/suppliers/merge'&&m==='POST')return await supMerge(req,db,u,can);
  if(p==='/api/v24/receita/delete'&&m==='POST')return await recDelete(req,db,u,can);
  if(p==='/api/v24/suppliers/delete'&&m==='POST')return await supDelete(req,db,u,can);
  if(p==='/api/v24/nfe/detail'&&m==='GET')return await nfeDetail(db,u,url,can);
  if(p==='/api/v24/nfe/map'&&m==='GET')return await nfeMap(db,u,url);
  if(p==='/api/v24/stock'&&m==='GET')return await stockView(db,u,can);
  if(p==='/api/v24/stock/out'&&m==='POST')return await stockOut(req,db,u,can);
  if(p==='/api/v24/stock/min'&&m==='POST')return await stockMin(req,db,u,can);
  return fail('Rota não encontrada.',404);
 }catch(e){console.error('AGV24',e?.message);const msg=String(e?.message||'');if(/no such table: agv24_/i.test(msg))return fail('Execute a migração 017 no D1 antes de usar a entrada de NF-e e o estoque de insumos.',503);if(/no such table: agv23_/i.test(msg))return fail('Execute a migração 016 no D1 (estoque da fábrica de ração).',503);if(/UNIQUE constraint/i.test(msg))return fail('Registro já lançado anteriormente (duplicidade bloqueada).',409);return fail('Operação não concluída. Confira os dados e tente de novo.',500);}
}
