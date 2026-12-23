/* Stratéchne Suínos 3.3 — Comercial › Outras receitas › Confrontar notas
   Importa o resumo da balança (Excel, PDF ou foto) enviado pelo comprador (ex.: Frisia) e confronta, linha por linha,
   com as notas lançadas em Outras receitas: número da NF, data, placa e peso líquido.
   Verde = confere · Laranja = divergência (peso ou placa) ou nota sem ticket · Vermelho = falta de um dos lados.
   Relatório em PDF (impressão), Excel e CSV. Tudo é lido no navegador (pdf.js; OCR se o PDF for imagem). */
'use strict';
const CFR={rows:[],files:[],busy:false,tol:10,src:''};
const cfrN=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
const cfrNf=x=>String(x||'').split('/')[0].replace(/\D/g,'').replace(/^0+/,'');
const cfrKg=n=>n==null||n===''||!Number.isFinite(Number(n))?'—':Number(n).toLocaleString('pt-BR',{maximumFractionDigits:0})+' kg';
const cfrBR=d=>/^\d{4}-\d{2}-\d{2}/.test(String(d||''))?String(d).slice(0,10).split('-').reverse().join('/'):String(d||'');
const cfrISO=d=>{const m=String(d||'').match(/(\d{2})\/(\d{2})\/(\d{2,4})/);if(!m)return '';const y=m[3].length===2?'20'+m[3]:m[3];return `${y}-${m[2]}-${m[1]}`;};
function cfrNum(raw){let s=String(raw||'').replace(/[^\d.,]/g,'');if(!s)return null;
 if(s.includes('.')&&s.includes(','))s=s.replace(/\./g,'').replace(',','.');
 else if(s.includes(',')){const p=s.split(',');s=p[p.length-1].length===3?s.replace(/,/g,''):s.replace(',','.');}
 else if(s.includes('.')){const p=s.split('.');if(p[p.length-1].length===3)s=s.replace(/\./g,'');}
 const n=Number(s);return Number.isFinite(n)?n:null;}
function cfrPlate(s){const fixL=x=>x.replace(/0/g,'O').replace(/1/g,'I').replace(/5/g,'S').replace(/8/g,'B');const fixD=x=>x.replace(/O/g,'0').replace(/[IL]/g,'1').replace(/S/g,'5').replace(/B/g,'8');
 const m=cfrN(s).match(/\b([A-Z][A-Z0-9]{2})[ -]?([0-9OISB][A-Z0-9][0-9OISB]{2})\b/);if(!m)return '';const L=fixL(m[1]);if(!/^[A-Z]{3}$/.test(L)||/^(KG|NF|CEP)/.test(L))return '';const b=m[2];
 const p=L+fixD(b[0])+(/[A-Z]/.test(b[1])&&!/[OIL]/.test(b[1])?b[1]:fixD(b[1]))+fixD(b.slice(2));return /^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(p)?p:'';}
function cfrRecs(){return (typeof val==='function'?val('Outras receitas'):[]).filter(r=>r.Situação!=='Cancelado'&&r['Nota fiscal']);}
/* Lê as linhas do relatório. Uma linha de pesagem tem pelo menos uma data ou placa e um peso (ex.: 32.640).
   O número da NF é reconhecido por "NF 5081234" ou por bater com uma nota lançada no sistema. */
function cfrParse(text){const known=new Set(cfrRecs().map(r=>cfrNf(r['Nota fiscal'])).filter(Boolean));
 const lines=cfrN(text).split(/\n+/).map(l=>l.replace(/\s+/g,' ').trim()).filter(Boolean);const out=[];const seen=new Set();
 for(const l of lines){const date=(l.match(/\b\d{2}\/\d{2}\/\d{2,4}\b/)||[])[0]||'';const placa=cfrPlate(l);
  const wts=(l.match(/\b\d{1,3}(?:\.\d{3})+(?:,\d+)?\b|\b\d{1,3}(?:\.\d{3})*,\d{1,3}\b/g)||[]).map(cfrNum).filter(n=>n!=null&&n>=100&&n<=120000);
  if(!wts.length||(!date&&!placa))continue;
  let nf=((l.match(/\bN\.?\s?F\.?(?:-?E)?\s*[:.#-]?\s*(\d{3,9})\b/)||[])[1]||'').replace(/^0+/,'');
  const nums=(l.replace(/\b\d{2}\/\d{2}\/\d{2,4}\b/g,' ').replace(/\b\d{1,2}:\d{2}(:\d{2})?\b/g,' ').replace(/\b\d{1,3}(?:\.\d{3})+(?:,\d+)?\b/g,' ').match(/\b\d{3,12}\b/g)||[]);
  if(!nf){const k=nums.map(x=>x.replace(/^0+/,'')).find(x=>known.has(x));if(k)nf=k;}
  if(!nf){const c=nums.filter(x=>!/^0{2,}/.test(x)).map(x=>x.replace(/^0+/,'')).filter(x=>x.length>=3&&x.length<=9);if(c.length)nf=c[c.length-1];}
  const ticket=(l.match(/\b(?:TICKET|TKT|N[º°O])\s*[:.#-]?\s*(\d{4,12})\b/)||[])[1]||nums.find(x=>/^0{2,}\d{4,}$/.test(x))||'';
  /* peso líquido: o que for bruto − tara, senão o menor dos três, senão o último */
  let bruto=null,tara=null,liq=null;if(wts.length>=3){const s=[...wts].sort((a,b)=>b-a);outer:for(let i=0;i<wts.length;i++)for(let j=0;j<wts.length;j++)for(let k=j+1;k<wts.length;k++){if(i===j||i===k)continue;if(Math.abs(wts[i]-wts[j]-wts[k])<=1){bruto=wts[i];tara=wts[j];liq=wts[k];break outer;}}if(liq==null){bruto=s[0];liq=s[s.length-1];}}
  else if(wts.length===2){const [a,b]=wts;bruto=Math.max(a,b);liq=Math.min(a,b);}else liq=wts[0];
  if(liq!=null&&bruto!=null&&tara==null&&bruto>liq)tara=bruto-liq;
  const key=[nf,date,placa,liq].join('|');if(seen.has(key))continue;seen.add(key);
  out.push({nf,date:cfrISO(date),placa,bruto,tara,liq,ticket,line:l});}
 return out;}
async function cfrReadPdf(file){const lib=await nfpPdfLib();const doc=await lib.getDocument({data:await file.arrayBuffer()}).promise;let txt='';
 for(let p=1;p<=doc.numPages;p++){const pg=await doc.getPage(p);let t=await nfpTextOf(pg);
  if(t.replace(/\s/g,'').length<40&&typeof nfpOcr==='function'){const c=await nfpCanvasOfPage(pg);t=await nfpOcr(c,6);c.width=c.height=0;}
  txt+=t+'\n';}
 return txt;}
/* Excel/CSV: procura a linha de cabeçalho (NF, data, placa, bruto, tara, líquido, ticket); sem cabeçalho, lê como texto */
function cfrXDate(v){if(typeof v==='number'||/^\d{5}(\.\d+)?$/.test(String(v))){const n=Number(v);if(n>30000&&n<80000){const d=new Date(Math.round((n-25569)*86400000));return d.toISOString().slice(0,10);}}
 const s=String(v||'');if(/^\d{4}-\d{2}-\d{2}/.test(s))return s.slice(0,10);return cfrISO(s);}
function cfrFromRows(rows){rows=(rows||[]).map(r=>(r||[]).map(c=>c==null?'':c));const known=new Set(cfrRecs().map(r=>cfrNf(r['Nota fiscal'])).filter(Boolean));
 const T={nf:/^(N\.?\s?F\.?(-?E)?|NOTA(\s*FISCAL)?|NUM(ERO)?\s*(DA\s*)?(NF|NOTA)|DOC(UMENTO)?(\s*FISCAL)?)\b/,data:/DATA|EMISS|ENTRADA/,placa:/PLACA|VEIC/,bruto:/BRUTO/,tara:/TARA/,liq:/LIQ|NETO|PESO\s*(FINAL|BALANCA)?$/,ticket:/TICKET|TIQUETE|PESAGEM|ROMANEIO|BOLETIM/};
 let hi=-1,map={};for(let i=0;i<Math.min(rows.length,40);i++){const m={};rows[i].forEach((c,j)=>{const h=cfrN(c).trim();if(!h)return;for(const [k,re] of Object.entries(T))if(m[k]==null&&re.test(h)){m[k]=j;break;}});if(Object.keys(m).length>=3&&(m.liq!=null||m.bruto!=null)){hi=i;map=m;break;}}
 if(hi<0){const txt=rows.map(r=>r.map(c=>typeof c==='number'&&c>=100&&c<=120000&&Number.isInteger(c)?c.toLocaleString('pt-BR'):String(c)).join(' ')).join('\n');return cfrParse(txt);}
 const out=[];for(const r of rows.slice(hi+1)){const g=k=>map[k]!=null?r[map[k]]:'';const num=v=>typeof v==='number'?v:cfrNum(v);
  let bruto=num(g('bruto')),tara=num(g('tara')),liq=num(g('liq'));
  /* peso em toneladas (ex.: 32,64) vira kg */
  for(const k of ['bruto','tara','liq']){const v={bruto,tara,liq}[k];if(v!=null&&v>0&&v<200){if(k==='bruto')bruto=v*1000;if(k==='tara')tara=v*1000;if(k==='liq')liq=v*1000;}}
  if(liq==null&&bruto!=null&&tara!=null)liq=bruto-tara;if(tara==null&&bruto!=null&&liq!=null&&bruto>liq)tara=bruto-liq;
  let nf=String(g('nf')).replace(/\D/g,'').replace(/^0+/,'');if(!nf){const k=r.map(c=>String(c).replace(/\D/g,'').replace(/^0+/,'')).find(x=>known.has(x));if(k)nf=k;}
  if(!(liq>0)&&!nf)continue;out.push({nf,date:cfrXDate(g('data')),placa:cfrPlate(String(g('placa'))),bruto,tara,liq,ticket:String(g('ticket')||'').trim(),line:r.join(' | ')});}
 return out;}
/* Foto: OCR da imagem (resumo ou um ticket só) */
async function cfrReadPhoto(file){if(typeof tkoCanvas!=='function')throw Error('leitor de foto indisponível');const [c1,c2]=await tkoCanvas(file);let txt='';let rep=[];
 for(const [c,psm] of [[c1,6],[c2,6],[c1,4]]){txt+='\n'+await nfpOcr(c,psm);rep=cfrParse(txt);if(rep.length)break;}
 if(!rep.length){const o=tkoParse(txt);if(o.liquido!=null||o.nf)rep=[{nf:o.nf||'',date:'',placa:o.placa||'',bruto:o.bruto,tara:o.tara,liq:o.liquido,ticket:o.ticket||'',line:'foto'}];}
 c1.width=c1.height=c2.width=c2.height=0;return {txt,rep};}
/* confronta: cada linha do relatório × nota lançada; e as notas do período que não aparecem no relatório */
function cfrCompare(rep,hdr){const recs=cfrRecs();const used=new Set();const rows=[];const tol=Number(CFR.tol)||0;
 for(const x of rep){const r=x.nf?recs.find(z=>cfrNf(z['Nota fiscal'])===x.nf&&!used.has(z._id)):null;
  if(!r){rows.push({k:'falta-sis',x,r:null,msg:['Nota não encontrada no sistema']});continue;}used.add(r._id);
  const msg=[];const nk=Number(r['Peso da nota (kg)'])||null;const tk=Number(r['Peso na balança (kg)'])||null;
  const dNota=nk&&x.liq!=null?x.liq-nk:null;const dTk=tk&&x.liq!=null?x.liq-tk:null;
  const pl=cfrPlate(r['Placa no ticket']||r.Placa||'');
  if(tk==null)msg.push('Nota sem ticket no sistema');
  if(dTk!=null&&Math.abs(dTk)>tol)msg.push(`Peso da balança diferente do ticket lançado (${dTk>0?'+':''}${cfrKg(dTk)})`);
  if(x.placa&&pl&&x.placa!==pl)msg.push(`Placa diferente: relatório ${x.placa} × sistema ${pl}`);
  if(x.date&&r['Data da venda']&&x.date<r['Data da venda'])msg.push('Pesagem antes da data da nota');
  rows.push({k:msg.length?'div':'ok',x,r,nk,tk,dNota,dTk,msg});}
 const dates=rep.map(x=>x.date).filter(Boolean).sort();const from=dates[0]||'',to=dates[dates.length-1]||'';
 const buyer=/FRISIA/.test(hdr)?'FRISIA':'';
 if(from)for(const r of recs){if(used.has(r._id))continue;const d=r['Data da venda']||'';if(d<from||d>to)continue;if(buyer&&!cfrN(r['Cliente / comprador']).includes(buyer))continue;
  rows.push({k:'falta-rel',x:null,r,nk:Number(r['Peso da nota (kg)'])||null,tk:Number(r['Peso na balança (kg)'])||null,msg:['Nota lançada no sistema que não aparece no relatório']});}
 return rows;}
const CFR_LBL={ok:'Confere','div':'Divergência','falta-sis':'Falta no sistema','falta-rel':'Falta no relatório'};
const CFR_BG={ok:'#e6f6ec','div':'#fff0dc','falta-sis':'#fde8e7','falta-rel':'#fde8e7'};
const CFR_BAR={ok:'#2e9d5b','div':'#f29a1f','falta-sis':'#d92d20','falta-rel':'#d92d20'};
function cfrRowData(o){const x=o.x||{},r=o.r||{};return {status:CFR_LBL[o.k],nf:r['Nota fiscal']||x.nf||'',data:cfrBR(x.date||r['Data da venda']),cliente:r['Cliente / comprador']||'',
 placaRel:x.placa||'',placaSis:r['Placa no ticket']||r.Placa||'',ticketRel:x.ticket||'',ticketSis:r['Nº do ticket']||'',bruto:x.bruto??'',tara:x.tara??'',liq:x.liq??'',pesoNota:o.nk??'',pesoTicket:o.tk??'',
 difNota:o.dNota??'',difTicket:o.dTk??'',obs:(o.msg||[]).join(' · ')};}
const CFR_H=[['status','Status'],['nf','Nota fiscal'],['data','Data'],['cliente','Comprador'],['placaRel','Placa (relatório)'],['placaSis','Placa (sistema)'],['ticketRel','Ticket (relatório)'],['ticketSis','Ticket (sistema)'],['bruto','Bruto (kg)'],['tara','Tara (kg)'],['liq','Líquido relatório (kg)'],['pesoNota','Peso da nota (kg)'],['pesoTicket','Peso ticket sistema (kg)'],['difNota','Dif. × nota (kg)'],['difTicket','Dif. × ticket (kg)'],['obs','Observação']];
function cfrPage(){const R=CFR.rows;const c=k=>R.filter(o=>o.k===k).length;const tot=R.reduce((a,o)=>a+(Number(o.x?.liq)||0),0);
 const filt=CFR.filter||'all';const show=R.filter(o=>filt==='all'||(filt==='falta'?o.k.startsWith('falta'):o.k===filt));
 const chip=(k,lbl,n,bg,fg)=>`<button type="button" data-cfrf="${k}" style="border:1px solid ${fg}55;background:${bg};color:${fg};border-radius:999px;padding:7px 14px;cursor:pointer;${filt===k?'outline:2px solid '+fg:''}"><b>${n}</b> ${lbl}</button>`;
 content.innerHTML=shellHero('Confrontar notas','Importe o resumo das pesagens enviado pelo comprador (ex.: Frisia) em Excel, PDF ou foto. O sistema confronta, linha por linha, com as notas lançadas em Outras receitas.','Comercial')+`
 <section class="panel"><div class="panel-toolbar" style="flex-wrap:wrap;gap:8px"><h3 style="margin-right:auto">Relatório da balança do comprador</h3><a class="secondary-button" href="#" data-cfr="edit" style="text-decoration:none">← Editar notas</a></div>
 <div style="display:flex;gap:10px;flex-wrap:wrap;margin:0 0 10px"><button type="button" class="primary-button" data-cfr="pick" data-kind="excel">📊 1 · Importar Excel</button><button type="button" class="primary-button" data-cfr="pick" data-kind="pdf">📄 2 · Importar PDF</button><button type="button" class="primary-button" data-cfr="pick" data-kind="foto">📷 3 · Importar foto</button></div>
 <div id="cfr-drop" style="border:2px dashed #b9d3c4;border-radius:12px;padding:16px;text-align:center;background:#f7fbf8">Ou arraste aqui o arquivo que o comprador mandou (Excel, PDF ou foto) — pode ser mais de um.${CFR.src?`<br><small class="muted">Carregado: ${esc(CFR.src)}</small>`:''}</div>
 <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:10px"><label class="muted">Tolerância de peso <input type="number" min="0" step="1" value="${esc(CFR.tol)}" data-cfr-tol style="width:80px"> kg</label>${CFR.busy?'<span class="v24-badge">Lendo o PDF…</span>':''}</div></section>
 ${R.length?`<section class="panel"><div class="panel-toolbar" style="flex-wrap:wrap;gap:8px"><h3 style="margin-right:auto">Confronto · ${R.length} linha(s) · ${cfrKg(tot)} no relatório</h3><button type="button" class="secondary-button" data-cfr="pdf">🖨 PDF</button><button type="button" class="secondary-button" data-cfr="xlsx">Excel</button><button type="button" class="secondary-button" data-cfr="csv">CSV</button></div>
 <div style="display:flex;gap:6px;flex-wrap:wrap;margin:0 0 10px">${chip('all','linhas',R.length,'#fff','#33463b')}${chip('ok','conferem',c('ok'),'#e6f6ec','#1c6b43')}${chip('div','com divergência',c('div'),'#fff0dc','#9a5b00')}${chip('falta','faltando de um dos lados',c('falta-sis')+c('falta-rel'),'#fde8e7','#b42318')}</div>
 <div class="table-scroll"><table class="data-table agv-cards" style="min-width:0;font-size:13px"><thead><tr><th>Status</th><th>NF / data</th><th>Placa <small>(relatório / sistema)</small></th><th>Líquido no relatório</th><th>Peso da nota</th><th>Ticket no sistema</th><th>Observação</th></tr></thead><tbody>
 ${show.map(o=>{const d=cfrRowData(o);const dif=(v)=>v===''?'':`<small style="display:block;color:${v<0?'#b42318':v>0?'#1c6b43':'inherit'}">${v>0?'+':''}${cfrKg(v)}</small>`;
  return `<tr style="background:${CFR_BG[o.k]};box-shadow:inset 4px 0 ${CFR_BAR[o.k]}"><td><b style="color:${CFR_BAR[o.k]}">${esc(d.status)}</b></td><td><b>${esc(d.nf||'—')}</b><small style="display:block">${esc(d.data)} · ${esc(String(d.cliente).slice(0,28))}</small></td>
  <td>${esc(d.placaRel||'—')}<small style="display:block">${esc(d.placaSis||'—')}</small></td><td class="v25-nw"><b>${cfrKg(d.liq)}</b>${d.bruto!==''&&d.tara!==''?`<small style="display:block">${cfrKg(d.bruto)} − ${cfrKg(d.tara)}</small>`:''}</td>
  <td class="v25-nw">${cfrKg(d.pesoNota)}${dif(d.difNota)}</td><td class="v25-nw">${d.pesoTicket!==''?cfrKg(d.pesoTicket):'—'}${dif(d.difTicket)}${d.ticketSis?`<small style="display:block">nº ${esc(d.ticketSis)}</small>`:''}</td><td style="font-size:12px">${esc(d.obs||'—')}</td></tr>`;}).join('')||'<tr><td colspan="7" class="muted">Nada neste filtro.</td></tr>'}</tbody></table></div></section>`:''}`;
 const dz=document.getElementById('cfr-drop');if(dz){dz.ondragover=e=>{e.preventDefault();dz.style.background='#e6f3eb';};dz.ondragleave=()=>dz.style.background='#f7fbf8';dz.ondrop=e=>{e.preventDefault();cfrLoad([...e.dataTransfer.files]);};}}
async function cfrLoad(files,kind){const want={excel:/\.(xlsx|xls|csv|txt)$/i,pdf:/\.pdf$/i,foto:/\.(jpe?g|png|webp|bmp|gif|heic)$/i};
 const kindOf=f=>want.pdf.test(f.name)||/pdf$/i.test(f.type)?'pdf':want.excel.test(f.name)?'excel':want.foto.test(f.name)||/^image\//.test(f.type)?'foto':'';
 files=files.filter(f=>kindOf(f)&&(!kind||kindOf(f)===kind));if(!files.length)return notify(kind==='excel'?'Escolha a planilha (Excel .xlsx/.xls ou CSV).':kind==='pdf'?'Escolha o PDF do resumo de pesagens.':kind==='foto'?'Escolha a foto (JPG ou PNG).':'Arquivo não reconhecido: use Excel, PDF ou foto.',true);
 CFR.busy=true;cfrPage();let rep=[],txt='';try{for(const f of files){const k=kindOf(f);
   if(k==='pdf'){const t=await cfrReadPdf(f);txt+=t+'\n';rep.push(...cfrParse(t));}
   else if(k==='excel'){const rows=await v25ReadFile(f);txt+=rows.map(r=>r.join(' ')).join('\n')+'\n';rep.push(...cfrFromRows(rows));}
   else{const o=await cfrReadPhoto(f);txt+=o.txt+'\n';rep.push(...o.rep);}}
  CFR.text=txt;CFR.rep=rep;CFR.src=files.map(f=>f.name).join(', ');
  if(!rep.length){CFR.rows=[];notify('Não encontrei linhas de pesagem nesse arquivo (NF/data/placa + peso). Me envie um exemplo para ajustar a leitura.',true);}
  else{CFR.rows=cfrCompare(rep,cfrN(txt));const c=k=>CFR.rows.filter(o=>o.k===k).length;notify(`Confronto pronto: ${rep.length} pesagem(ns) lida(s) · ${c('ok')} conferem · ${c('div')} com divergência · ${c('falta-sis')+c('falta-rel')} faltando.`);}}
 catch(err){notify('Erro ao ler o arquivo: '+(err.message||err),true);}finally{CFR.busy=false;cfrPage();}}
function cfrTable(){return CFR.rows.map(o=>{const d=cfrRowData(o);return CFR_H.map(([k])=>d[k]);});}
function cfrCsv(){const q=v=>{const s=String(v??'');return /[;"\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};const num=v=>typeof v==='number'?String(v).replace('.',','):v;
 v25Download(new Blob(['\ufeff'+[CFR_H.map(h=>h[1]),...cfrTable()].map(r=>r.map(num).map(q).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}),'Confronto_notas.csv');}
function cfrXlsx(){const H=CFR_H.map(h=>h[1]);const body=cfrTable().map(r=>r.map(v=>({v,s:4})));
 const sheet=[...v26Head('Confronto de notas × relatório da balança',`${CFR.rows.length} linha(s) · ${CFR.src} · ${new Date().toLocaleString('pt-BR')}`),H.map(h=>({v:h,s:3})),...body];
 v25Download(v26Xlsx([{name:'Confronto',xml:v25Sheet(sheet,H.map(h=>Math.max(12,h.length+2)),{freeze:6,filter:`A6:${v25Col(H.length-1)}${sheet.length}`})}]),'Confronto_notas.xlsx');}
function cfrPdf(){const w=window.open('','_blank');if(!w)return notify('Libere as janelas (pop-up) para gerar o PDF.',true);const cols=[0,1,2,3,4,5,10,11,12,13,14,15];
 const c=k=>CFR.rows.filter(o=>o.k===k).length;const fmt=v=>typeof v==='number'?v.toLocaleString('pt-BR'):v;
 w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Confronto de notas</title><style>body{font:11px Arial,sans-serif;margin:16px;color:#1d2a23}h1{font-size:16px;margin:0 0 4px}p{margin:0 0 10px;color:#55665c}table{border-collapse:collapse;width:100%}th,td{border:1px solid #c9d6ce;padding:4px 5px;text-align:left;vertical-align:top}th{background:#eef5f0}td.n{text-align:right}.k{font-weight:bold}@page{size:landscape;margin:10mm}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style></head><body>
 <h1>Confronto de notas × relatório da balança do comprador</h1><p>Stratéchne Suínos · ${esc(CFR.src)} · ${new Date().toLocaleString('pt-BR')} · ${CFR.rows.length} linha(s): ${c('ok')} conferem · ${c('div')} com divergência · ${c('falta-sis')} faltam no sistema · ${c('falta-rel')} faltam no relatório · tolerância ${esc(CFR.tol)} kg</p>
 <table><thead><tr>${cols.map(i=>`<th>${esc(CFR_H[i][1])}</th>`).join('')}</tr></thead><tbody>${CFR.rows.map(o=>{const d=cfrRowData(o);return `<tr style="background:${CFR_BG[o.k]}">${cols.map(i=>{const k=CFR_H[i][0],v=d[k];return `<td class="${i>=6&&i<15?'n':''}${i===0?' k':''}" style="${i===0?'color:'+CFR_BAR[o.k]:''}${(k==='difNota'||k==='difTicket')&&Number(v)<0?';color:#b42318':''}">${esc(fmt(v))}</td>`;}).join('')}</tr>`;}).join('')}</tbody></table>
 <script>setTimeout(()=>print(),300)<\/script></body></html>`);w.document.close();}
document.addEventListener('click',e=>{const b=e.target.closest('[data-cfr],[data-cfrf]');if(!b||typeof page==='undefined'||page!=='Confrontar notas')return;e.preventDefault();
 if(b.dataset.cfrf){CFR.filter=b.dataset.cfrf;return cfrPage();}const a=b.dataset.cfr;
 if(a==='pick'){const k=b.dataset.kind;const i=document.createElement('input');i.type='file';i.accept=k==='excel'?'.xlsx,.xls,.csv':k==='pdf'?'application/pdf,.pdf':'image/*';i.multiple=true;i.onchange=()=>cfrLoad([...(i.files||[])],k);i.click();}
 else if(a==='edit')navigate('Comercial','Outras receitas');else if(a==='pdf')cfrPdf();else if(a==='xlsx')cfrXlsx();else if(a==='csv')cfrCsv();});
document.addEventListener('change',e=>{if(!e.target.matches?.('[data-cfr-tol]'))return;CFR.tol=Number(e.target.value)||0;if(CFR.rep){CFR.rows=cfrCompare(CFR.rep,cfrN(CFR.text||''));}cfrPage();});
/* menu: Outras receitas › Editar notas / Confrontar notas */
document.addEventListener('DOMContentLoaded',()=>{
 const com=MENU.find(g=>g[0]==='Comercial');if(com&&!com[2].includes('Confrontar notas')){const i=com[2].indexOf('Outras receitas');com[2].splice(i+1,0,'Confrontar notas');}
 const r0=renderRecords;renderRecords=function(){if(page==='Confrontar notas')return cfrPage();return r0.apply(this,arguments);};
 const d0=drawNav;drawNav=function(){d0.apply(this,arguments);try{const a=nav.querySelector('[data-p="Outras receitas"]'),b=nav.querySelector('[data-p="Confrontar notas"]');if(!a||!b)return;
  const head=document.createElement('button');head.type='button';head.dataset.g='Comercial';head.dataset.p='Outras receitas';head.textContent='Outras receitas';head.className=(page==='Outras receitas'||page==='Confrontar notas')&&group==='Comercial'?'active':'';
  a.before(head);a.textContent='↳ Editar notas';b.textContent='↳ Confrontar notas';for(const x of [a,b]){x.style.paddingLeft='34px';x.style.fontSize='12.5px';}
  a.classList.toggle('active',page==='Outras receitas'&&group==='Comercial');if(head.className)head.classList.remove('active');head.style.fontWeight='600';}catch(err){console.warn(err);}};
 if(typeof render==='function'&&typeof sessionUser!=='undefined'&&sessionUser)drawNav();
});
