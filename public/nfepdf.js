/* AGROVELYX 3.0.3 — Importar notas em PDF (centenas de uma vez)
   - Fábrica / Estoque › Entrada de NF-e: notas de COMPRA → estoque (opcional) + CONTAS A PAGAR.
   - Comercial › Outras receitas: notas de VENDA → Outras receitas + CONTAS A RECEBER.
   Leitura no próprio navegador: PDF com texto pelo pdf.js; PDF escaneado ou foto pelo OCR em português
   (tesseract.js), com a chave de acesso lida também no código de barras (zxing). Nada é gravado
   antes de conferir a tabela e clicar em "Lançar". A tabela sai em CSV e Excel (.xlsx).
   As notas em XML também passam a gerar contas a pagar / a receber (parcelas da própria nota). */
'use strict';

/* ============================ Bibliotecas ============================ */
const NFP_PDFJS='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
const NFP_PDFJS_WORKER='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
const NFP_TESS='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
const NFP_ZXING='https://cdn.jsdelivr.net/npm/zxing-wasm@1.2.15/dist/iife/reader/index.js';
const nfpLibs={};
function nfpLoad(src){return nfpLibs[src]??=new Promise((ok,ko)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>{delete nfpLibs[src];ko(Error('Sem internet para carregar o leitor de PDF.'));};document.head.appendChild(s);});}
async function nfpPdfLib(){await nfpLoad(NFP_PDFJS);pdfjsLib.GlobalWorkerOptions.workerSrc=NFP_PDFJS_WORKER;return pdfjsLib;}
const NFP_POOL={workers:[],free:[],waiting:[],size:0};
async function nfpOcrWorker(){await nfpLoad(NFP_TESS);
 if(NFP_POOL.free.length)return NFP_POOL.free.pop();
 if(NFP_POOL.size<NFP_OCR_PAR){NFP_POOL.size++;try{const w=await Tesseract.createWorker('por');NFP_POOL.workers.push(w);return w;}catch(e){NFP_POOL.size--;throw e;}}
 return new Promise(r=>NFP_POOL.waiting.push(r));}
function nfpOcrRelease(w){const next=NFP_POOL.waiting.shift();if(next)next(w);else NFP_POOL.free.push(w);}
const NFP_OCR_PAR=Math.max(1,Math.min(3,Math.floor((navigator.hardwareConcurrency||2)/2)));
async function nfpOcr(canvas,psm){const w=await nfpOcrWorker();try{await w.setParameters({tessedit_pageseg_mode:String(psm)});const r=await w.recognize(canvas);return r.data.text||'';}finally{nfpOcrRelease(w);}}
let nfpZx=null;
async function nfpBarcode(canvas){try{if(nfpZx===false)return '';if(!nfpZx){await nfpLoad(NFP_ZXING);nfpZx=window.ZXingWASM;}
  const W=canvas.width,H=canvas.height;const tries=[[0.45,0.04,0.55,0.16,1],[0.45,0.04,0.55,0.16,2],[0,0,1,0.35,1]];
  for(const [x,y,w,h,s] of tries){const c=document.createElement('canvas');c.width=Math.round(W*w*s);c.height=Math.round(H*h*s);const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingEnabled=true;g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(canvas,W*x,H*y,W*w,H*h,0,0,c.width,c.height);
   const r=await nfpZx.readBarcodesFromImageData(g.getImageData(0,0,c.width,c.height),{formats:['Code128'],tryHarder:true,maxNumberOfSymbols:2});c.width=c.height=0;
   const k=r.map(x=>nfpDig(x.text)).find(nfpKeyOk);if(k)return k;}
 }catch{nfpZx=false;}return '';}

/* ============================ Leitura de um arquivo ============================ */
async function nfpTextOf(pg){const tc=await pg.getTextContent();const rows=[];
 for(const it of tc.items){if(!it.str?.trim())continue;const y=Math.round(it.transform[5]);let r=rows.find(x=>Math.abs(x.y-y)<=3);if(!r){r={y,parts:[]};rows.push(r);}r.parts.push({x:it.transform[4],s:it.str});}
 rows.sort((a,b)=>b.y-a.y);return rows.map(r=>r.parts.sort((a,b)=>a.x-b.x).map(p=>p.s).join(' ').replace(/\s+/g,' ').trim()).join('\n');}
async function nfpCanvasOfPage(pg){const vp=pg.getViewport({scale:200/72});const c=document.createElement('canvas');c.width=Math.round(vp.width);c.height=Math.round(vp.height);const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);await pg.render({canvasContext:g,viewport:vp}).promise;return c;}
async function nfpCanvasOfImage(file){const bmp=await createImageBitmap(file);const k=Math.min(1,2400/Math.max(bmp.width,bmp.height))*Math.max(1,1600/Math.min(bmp.width,bmp.height));const c=document.createElement('canvas');c.width=Math.round(bmp.width*k);c.height=Math.round(bmp.height*k);const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(bmp,0,0,c.width,c.height);bmp.close?.();return c;}
function nfpScore(p){return (p.ok?10:0)+Object.values(p.checks).filter(v=>v===true).length*2-p.warns.length+(p.header.supplierName?1:0)+(p.header.destName?1:0);}
/* junta duas leituras: fica com a melhor e completa o que faltar com a outra */
function nfpMergeParse(a,b){const [x,y]=nfpScore(a)>=nfpScore(b)?[a,b]:[b,a];for(const k of ['accessKey','number','series','issueDate','supplierName','destName','destDoc','nature','carrier','plate','netWeight','freightMode'])if(!x.header[k]&&y.header[k])x.header[k]=y.header[k];
 if(x.header.totalValue==null&&y.header.totalValue!=null)x.header.totalValue=y.header.totalValue;if(!x.items.length&&y.items.length){x.items=y.items;x.header.itemsCount=y.items.length;}if(!x.dups.length&&y.dups.length)x.dups=y.dups;
 x.nameCandidates=[...new Set([...(x.nameCandidates||[]),...(y.nameCandidates||[])])];return x;}
async function nfpReadFile(row,onStep){const file=row.file;const isPdf=file.type==='application/pdf'||/\.pdf$/i.test(file.name);
 if(file.size>15*1024*1024)throw Error('arquivo maior que 15 MB');
 const ocrPages=async canvases=>{let bar='';for(const c of canvases){bar=bar||await nfpBarcode(c);if(bar)break;}
  onStep('lendo (OCR)');let text=(await Promise.all(canvases.map(c=>nfpOcr(c,4)))).join('\n');let p=nfpParse(text,{barcode:bar});row.ocr=true;
  if(!p.ok){onStep('conferindo (OCR 2ª leitura)');const t2=(await Promise.all(canvases.map(c=>nfpOcr(c,3)))).join('\n');p=nfpMergeParse(p,nfpParse(t2,{barcode:bar}));text+='\n'+t2;}
  canvases.forEach(c=>{c.width=c.height=0;});row.text=text;return p;};
 if(!isPdf){onStep('preparando a imagem');return ocrPages([await nfpCanvasOfImage(file)]);}
 const lib=await nfpPdfLib();const pdf=await lib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;
 try{const n=Math.min(pdf.numPages,4);onStep('lendo o texto do PDF');let text='';const pages=[];for(let i=1;i<=n;i++){const pg=await pdf.getPage(i);pages.push(pg);text+=(i>1?'\n':'')+await nfpTextOf(pg);}
  if(text.replace(/[^A-Za-z0-9]/g,'').length>=300){const p=nfpParse(text);row.text=text;row.ocr=false;if(p.ok||p.checks.key)return p;}
  onStep('renderizando a página');const cv=[];for(const pg of pages)cv.push(await nfpCanvasOfPage(pg));return await ocrPages(cv);
 }finally{pdf.destroy?.();}}

/* ============================ Estado ============================ */
const NFP={mode:'entrada',rows:[],running:false,stop:false,filter:'todas',opt:{estoque:true,contas:true,receitas:true},launching:false,seq:0};
const NFP_CFG={
 entrada:{title:'Importar notas de compra em PDF',party:'Fornecedor (emitente)',contas:'Contas a pagar',partyOf:h=>h.supplierName,docOf:h=>h.supplierDoc},
 saida:{title:'Importar notas de venda em PDF',party:'Comprador (destinatário)',contas:'Contas a receber',partyOf:h=>h.destName,docOf:h=>h.destDoc}};
const nfpMoneyBR=n=>n==null||!Number.isFinite(Number(n))?'—':Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const nfpBR=iso=>iso&&/^\d{4}-\d{2}-\d{2}/.test(iso)?iso.slice(0,10).split('-').reverse().join('/'):(iso||'—');
const nfpFmtQ=n=>n==null?'—':Number(n).toLocaleString('pt-BR',{maximumFractionDigits:4});
function nfpRecs(t){return (typeof data!=='undefined'&&data.records&&data.records[t])||[];}
function nfpFarmDoc(){const f=nfpRecs('Dados da granja')[0]||{};return nfpDig(f.CNPJ||f['CPF/CNPJ']||f['CNPJ / CPF']||'');}

/* nome do fornecedor/cliente: 1º o cadastro (pelo CPF/CNPJ), 2º a leitura que mais se repete no lote */
function nfpResolveNames(){const reg=new Map();const add=(doc,name)=>{doc=nfpDig(doc);if(doc&&name&&!reg.has(doc))reg.set(doc,String(name));};
 for(const r of nfpRecs('Fornecedores'))add(r['CNPJ / CPF'],r['Nome / razão social']);for(const r of nfpRecs('Fornecedores da fábrica'))add(r.CNPJ,r.Nome);for(const r of nfpRecs('Clientes'))add(r['CNPJ / CPF'],r['Nome / razão social']);
 const key=NFP.mode==='entrada'?'supplierName':'destName',docK=NFP.mode==='entrada'?'supplierDoc':'destDoc';
 const votes=new Map();for(const r of NFP.rows){const h=r.nf?.header;if(!h||!h[docK])continue;const sq=s=>nfpU(s).replace(/[^A-Z0-9]/g,'');const v=votes.get(h[docK])||new Map();
  const cands=NFP.mode==='entrada'?(r.nf.nameCandidates?.length?r.nf.nameCandidates.slice(0,2):[h.supplierName]):[h.destName];
  cands.filter(Boolean).forEach((c,i)=>{const k=sq(c);const x=v.get(k)||{n:0,forms:new Map()};x.n+=i?0.5:1;x.forms.set(c,(x.forms.get(c)||0)+1);v.set(k,x);});votes.set(h[docK],v);}
 for(const r of NFP.rows){const h=r.nf?.header;if(!h||r.nameEdited)continue;const doc=h[docK];if(!doc)continue;
  if(reg.has(doc)){h[key]=reg.get(doc);r.nameFrom='cadastro';continue;}
  const v=votes.get(doc);if(!v)continue;const top=[...v.values()].sort((a,b)=>b.n-a.n)[0];if(!top)continue;
  const form=[...top.forms.entries()].sort((a,b)=>b[0].split(' ').length-a[0].split(' ').length||b[1]-a[1])[0][0];if(form&&form!==h[key]){h[key]=form;r.nameFrom='lote';}}}

/* já lançada antes? */
function nfpExisting(row){const h=row.nf?.header;if(!h)return '';const key=h.accessKey;
 if(NFP.mode==='entrada'){if(key&&(NFP.invoiceKeys||new Set()).has(key))return 'estoque já lançado';if(key&&nfpRecs('Contas a pagar').some(r=>r['Chave de acesso']===key))return 'conta a pagar já existe';}
 else{if(key&&nfpRecs('Outras receitas').some(r=>r['Chave de acesso']===key))return 'receita já lançada';if(key&&nfpRecs('Contas a receber').some(r=>r['Chave de acesso']===key))return 'conta a receber já existe';}
 return '';}
function nfpDupInBatch(row){const k=row.nf?.header.accessKey;if(!k)return false;return NFP.rows.some(r=>r!==row&&r.seq<row.seq&&r.nf?.header.accessKey===k);}
function nfpStatusOf(r){if(r.state==='fila')return ['Na fila','v24-badge'];if(r.state==='lendo')return [r.step||'Lendo…','v24-badge'];if(r.state==='erro')return ['Erro','v24-badge v24-red'];
 if(r.state==='lancada')return ['Lançada','v24-badge v24-green'];if(r.state==='falhou')return ['Falhou','v24-badge v24-red'];
 if(r.dupBatch)return ['Repetida no lote','v24-badge v24-red'];if(r.existing)return ['Já lançada','v24-badge v24-red'];
 return r.nf.ok&&!r.forceReview?['Pronta','v24-badge v24-green']:['Revisar','v24-badge v24-amber'];}
function nfpKind(r){if(['fila','lendo'].includes(r.state))return 'fila';if(r.state==='erro'||r.state==='falhou')return 'erro';if(r.state==='lancada')return 'lancada';if(r.dupBatch||r.existing)return 'dup';return r.nf.ok&&!r.forceReview?'ok':'rev';}
function nfpRefreshFlags(){for(const r of NFP.rows){if(!r.nf)continue;r.dupBatch=nfpDupInBatch(r);r.existing=nfpExisting(r);if(r.on===undefined)r.on=!(r.dupBatch||r.existing);if(r.dupBatch||r.existing)r.on=false;}}

/* ============================ Tela ============================ */
function nfpOpen(mode){if(NFP.running&&NFP.mode!==mode)return notify('Termine a importação que está em andamento primeiro.',true);
 if(NFP.mode!==mode&&!NFP.running){NFP.rows=[];}NFP.mode=mode;nfpDraw();if(!NFP.rows.length)nfpPick();}
function nfpPick(){const i=document.createElement('input');i.type='file';i.multiple=true;i.accept='application/pdf,.pdf,image/*';i.onchange=()=>nfpAdd([...i.files]);i.click();}
function nfpAdd(files){const ok=files.filter(f=>/\.pdf$/i.test(f.name)||f.type==='application/pdf'||/^image\//.test(f.type));if(!ok.length)return notify('Escolha arquivos PDF (ou fotos) das notas.',true);
 const have=new Set(NFP.rows.map(r=>r.file.name+'|'+r.file.size));let n=0;for(const f of ok){if(have.has(f.name+'|'+f.size))continue;NFP.rows.push({seq:++NFP.seq,file:f,state:'fila'});n++;}
 if(!n)return notify('Esses arquivos já estão na lista.',true);nfpDraw();nfpRun();}
async function nfpRun(){if(NFP.running)return;NFP.running=true;NFP.stop=false;nfpBusy(true);
 if(NFP.mode==='entrada'&&!NFP.invoiceKeys){try{const r=await api('/api/v24/nfe/list');NFP.invoiceKeys=new Set((r.invoices||[]).filter(x=>x.status==='CONCLUIDA').map(x=>x.access_key));}catch{NFP.invoiceKeys=new Set();}}
 const PAR=Math.max(1,NFP_OCR_PAR);let lastDraw=0;
 const one=async()=>{for(;;){if(NFP.stop)return;const r=NFP.rows.find(x=>x.state==='fila');if(!r)return;r.state='lendo';r.step='Lendo…';nfpDrawRow(r);
  try{const p=await nfpReadFile(r,s=>{r.step=s;nfpDrawRow(r);});r.nf=p;r.state='lido';r.cat=undefined;nfpPrepare(r);}catch(e){r.state='erro';r.error=e.message||String(e);}
  nfpResolveNames();nfpRefreshFlags();const now=Date.now();if(now-lastDraw>1500){lastDraw=now;nfpDrawBody();}else nfpDrawRow(r);nfpDrawHead();}};
 try{await Promise.all(Array.from({length:PAR},one));}finally{NFP.running=false;nfpBusy(false);nfpResolveNames();nfpRefreshFlags();nfpDrawBody();nfpDrawHead();
  const k=NFP.rows.map(nfpKind);if(!NFP.stop)notify(`Leitura concluída: ${k.filter(x=>x==='ok').length} pronta(s), ${k.filter(x=>x==='rev').length} para revisar, ${k.filter(x=>x==='dup').length} já lançada(s)/repetida(s), ${k.filter(x=>x==='erro').length} com erro.`);}}
function nfpBusy(on){window.onbeforeunload=on?()=>'A leitura das notas ainda está em andamento.':null;}
/* categoria e conversão para o estoque (entrada) */
function nfpPrepare(r){if(NFP.mode!=='entrada'||!r.nf)return;for(const it of r.nf.items){if(typeof v24Classify==='function'){it.category=it.category||v24Classify(it);const g=v24GuessFactor(it,it.category);it.factor=it.factor??g.factor;it.baseUnit=it.baseUnit||g.base;it.factorOk=g.ok;it.targetName=it.targetName||(typeof v24SuggestName==='function'?v24SuggestName(it):it.description);}}}
function nfpDraw(){document.getElementById('nfp-modal')?.remove();const C=NFP_CFG[NFP.mode];
 document.body.insertAdjacentHTML('beforeend',`<div class="modal-overlay" id="nfp-modal"><section class="editor-modal nfp-modal" role="dialog" aria-modal="true" aria-label="${esc(C.title)}">
 <div class="modal-head"><h2>${esc(C.title)}</h2><button type="button" class="modal-close" data-nfp="close" aria-label="Fechar">×</button></div>
 <div class="nfp-top" id="nfp-head"></div>
 <div class="table-scroll nfp-scroll" id="nfp-drop"><table class="data-table nfp-table"><thead><tr><th><input type="checkbox" data-nfp="all" title="Marcar todas as prontas"></th><th>Situação</th><th>Nota</th><th>Emissão</th><th>${esc(C.party)}</th><th>Produto</th><th>Valor da nota</th><th>Vencimento(s)</th>${NFP.mode==='entrada'?'<th>Transportador / placa / frete</th><th>Ticket da balança</th><th>Estoque</th>':'<th>Transportador / placa / frete</th><th>Ticket da balança</th>'}<th></th></tr></thead><tbody id="nfp-body"></tbody></table></div>
 <div class="nfp-foot" id="nfp-foot"></div></section></div>`);
 const d=document.getElementById('nfp-drop');d.ondragover=e=>{e.preventDefault();d.classList.add('v24-over');};d.ondragleave=()=>d.classList.remove('v24-over');d.ondrop=e=>{e.preventDefault();d.classList.remove('v24-over');nfpAdd([...e.dataTransfer.files]);};
 nfpDrawHead();nfpDrawBody();}
function nfpDrawHead(){const el=document.getElementById('nfp-head');if(!el)return;const k=NFP.rows.map(nfpKind);const c=t=>k.filter(x=>x===t).length;const done=NFP.rows.length-c('fila');const pct=NFP.rows.length?Math.round(done/NFP.rows.length*100):0;
 const sel=NFP.rows.filter(r=>r.on&&r.nf&&nfpKind(r)!=='lancada');const tot=sel.reduce((a,r)=>a+(Number(r.nf.header.totalValue)||0),0);const C=NFP_CFG[NFP.mode];
 const F=[['todas','Todas',NFP.rows.length],['ok','Prontas',c('ok')],['rev','Revisar',c('rev')],['dup','Já lançadas / repetidas',c('dup')],['erro','Erro',c('erro')],['lancada','Lançadas',c('lancada')]];
 el.innerHTML=`<div class="nfp-progress"><div style="width:${pct}%"></div></div>
 <div class="nfp-row"><span><b>${done}</b> de <b>${NFP.rows.length}</b> lida(s)${NFP.running?` · lendo ${NFP_OCR_PAR} por vez — pode demorar alguns segundos por nota escaneada; deixe esta aba aberta`:''}</span>
 <span class="nfp-actions">${NFP.running?'<button type="button" class="secondary-button" data-nfp="stop">Parar leitura</button>':(c('fila')?'<button type="button" class="secondary-button" data-nfp="resume">Continuar leitura</button>':'')}<button type="button" class="secondary-button" data-nfp="more">+ Adicionar PDFs</button><button type="button" class="secondary-button" data-nfp="csv">Exportar CSV</button><button type="button" class="secondary-button" data-nfp="xlsx">Exportar Excel</button></span></div>
 <div class="nfp-filters">${F.map(([id,l,n])=>`<button type="button" class="${NFP.filter===id?'active':''}" data-nfp="filter" data-f="${id}">${esc(l)} <b>${n}</b></button>`).join('')}</div>`;
 const foot=document.getElementById('nfp-foot');if(foot)foot.innerHTML=`<div class="nfp-opts">${NFP.mode==='entrada'?`<label><input type="checkbox" data-nfp-opt="estoque" ${NFP.opt.estoque?'checked':''}> Dar entrada no estoque (fábrica, farmácia, almoxarifado)</label><label><input type="checkbox" data-nfp-opt="contas" ${NFP.opt.contas?'checked':''}> Gerar contas a pagar (pelas parcelas da nota)</label>`:`<label><input type="checkbox" data-nfp-opt="receitas" ${NFP.opt.receitas?'checked':''}> Lançar em Outras receitas</label><label><input type="checkbox" data-nfp-opt="contas" ${NFP.opt.contas?'checked':''}> Gerar contas a receber (pelas parcelas da nota)</label>`}</div>
 <div class="nfp-row"><span class="muted">${sel.length} nota(s) marcada(s) · ${nfpMoneyBR(tot)}. Notas sem parcela geram 1 conta com vencimento na data de emissão (confira).</span><span class="nfp-actions"><button type="button" class="secondary-button" data-nfp="close">Fechar</button><button type="button" class="primary-button" data-nfp="launch" ${NFP.running||NFP.launching||!sel.length?'disabled':''}>${NFP.launching?'Lançando…':`Lançar ${sel.length} nota(s) marcada(s)`}</button></span></div>`;}
function nfpVisible(r){return NFP.filter==='todas'||nfpKind(r)===NFP.filter;}
function nfpDrawBody(){const tb=document.getElementById('nfp-body');if(!tb)return;const rows=NFP.rows.filter(nfpVisible);tb.innerHTML=rows.map(nfpRowHtml).join('')||`<tr><td colspan="10" class="muted">${NFP.rows.length?'Nenhuma nota neste filtro.':'Arraste os PDFs aqui ou clique em “+ Adicionar PDFs”.'}</td></tr>`;}
function nfpDrawRow(r){const tr=document.querySelector(`#nfp-body tr[data-seq="${r.seq}"]`);if(!tr)return;if(!nfpVisible(r)){tr.remove();return;}tr.outerHTML=nfpRowHtml(r);}
function nfpRowHtml(r){const i=r.seq;const [st,cls]=nfpStatusOf(r);const C=NFP_CFG[NFP.mode];
 if(!r.nf)return `<tr data-seq="${i}"><td></td><td><span class="${cls}">${esc(st)}</span>${r.error?`<small class="nfp-warn">${esc(r.error)}</small>`:''}</td><td colspan="8"><b>${esc(r.file.name)}</b></td></tr>`;
 const h=r.nf.header,it=r.nf.items;const lock=r.state==='lancada';const dis=lock?'disabled':'';
 const warns=lock?[]:[...r.nf.warns];if(!lock&&r.existing)warns.unshift(r.existing);if(!lock&&r.dupBatch)warns.unshift('mesma chave de outra nota da lista');if(r.launchError)warns.unshift(r.launchError);
 const party=C.partyOf(h),doc=C.docOf(h);const farm=nfpFarmDoc();
 if(farm&&NFP.mode==='entrada'&&h.supplierDoc===farm)warns.push('o emitente é a própria granja: parece nota de venda');if(farm&&NFP.mode==='saida'&&h.supplierDoc&&h.supplierDoc!==farm)warns.push('o emitente não é a granja: parece nota de compra');
 const prod=it.length?it.slice(0,2).map(x=>`${esc(x.description)} <small>${nfpFmtQ(x.quantity)} ${esc(x.unit||'')}</small>`).join('<br>')+(it.length>2?`<small>+ ${it.length-2} item(ns)</small>`:''):'<span class="nfp-warn">não lido</span>';
 const dups=r.nf.dups.length?r.nf.dups.map((d,j)=>`<div class="nfp-dup"><input type="date" value="${esc(d.venc)}" data-nfp-f="venc" data-i="${i}" data-j="${j}" ${dis}><small>${esc(d.n)} · ${nfpMoneyBR(d.valor)}</small></div>`).join(''):`<small class="muted">sem parcela</small>`;
 let est='';if(NFP.mode==='entrada'){if(!it.length)est='—';else{const x=it[0];const cats=typeof V24_CATS!=='undefined'?V24_CATS:[x.category];est=`<select data-nfp-f="cat" data-i="${i}" ${dis}>${cats.map(c=>`<option ${c===x.category?'selected':''}>${esc(c)}</option>`).join('')}</select>${it.length>1?`<small>${it.length} itens · categoria do 1º</small>`:''}${x.category!=='Não estocar'?`<div class="nfp-conv ${x.factorOk?'':'v24-need'}">1 ${esc(x.unit||'un')} = <input type="number" step="any" min="0" value="${esc(x.factor)}" data-nfp-f="factor" data-i="${i}" ${dis}> ${esc(x.category==='Ingrediente de ração'?'kg':x.baseUnit||'')}</div>`:''}`;}}
 return `<tr data-seq="${i}" class="${lock?'v24-row-light':''}"><td><input type="checkbox" data-nfp-on="${i}" ${r.on?'checked':''} ${lock?'disabled':''}></td>
 <td><span class="${cls}">${esc(st)}</span>${r.ocr?'<small class="muted">escaneada · OCR</small>':''}${lock&&r.launchInfo?`<small class="nfp-done">${esc(r.launchInfo)}</small>`:''}${warns.length?`<small class="nfp-warn">${warns.map(esc).join('<br>')}</small>`:''}</td>
 <td class="v25-nw"><b>${esc(h.number||'—')}</b>${h.series?'/'+esc(h.series):''}<small class="muted" title="${esc(r.file.name)}">${esc(r.file.name.length>22?r.file.name.slice(0,20)+'…':r.file.name)}</small>${h.accessKey?`<small class="nfp-key" title="Chave de acesso">${esc(h.accessKey.replace(/(\d{4})/g,'$1 ').trim())}</small>`:`<input class="nfp-keyin" placeholder="chave (44 dígitos)" data-nfp-f="key" data-i="${i}" ${dis}>`}</td>
 <td><input type="date" value="${esc(h.issueDate)}" data-nfp-f="issueDate" data-i="${i}" ${dis}></td>
 <td><input value="${esc(party)}" data-nfp-f="party" data-i="${i}" ${dis}><small class="muted">${esc(nfpFmtDoc(doc)||'sem CPF/CNPJ')}${r.nameFrom==='cadastro'?' · do cadastro':''}</small></td>
 <td>${prod}</td>
 <td><input type="number" step="0.01" class="nfp-money" value="${h.totalValue??''}" data-nfp-f="total" data-i="${i}" ${dis}></td>
 <td>${dups}</td>${NFP.mode==='entrada'?`<td>${nfpTranspHtml(r,dis)}</td><td>${nfpScaleHtml(r,dis)}</td><td>${est}</td>`:`<td>${nfpTranspHtml(r,dis)}</td><td>${nfpScaleHtml(r,dis)}</td>`}
 <td><button type="button" class="table-action" data-nfp="view" data-i="${i}" title="Abrir o PDF">Ver PDF</button></td></tr>`;}

/* peso da nota (kg): peso líquido do bloco de transporte; se não tiver, soma dos itens em kg */
function nfpNoteKg(h,items){if(Number(h.netWeight)>0)return Number(h.netWeight);let kg=0;for(const it of items||[]){const u=nfpU(it.unit).replace(/[^A-Z]/g,'');if(/^(KG|KGS|KGM|QUILO)$/.test(u))kg+=Number(it.quantity)||0;else if(/^(TON|TN|T|TO|TONELADA)$/.test(u))kg+=(Number(it.quantity)||0)*1000;else if(it.category==='Ingrediente de ração'&&Number(it.factor)>0)kg+=(Number(it.quantity)||0)*Number(it.factor);}return kg>0?Math.round(kg*1000)/1000:null;}
const nfpKg=n=>n==null||!Number.isFinite(Number(n))?'—':Number(n).toLocaleString('pt-BR',{maximumFractionDigits:3})+' kg';
function nfpDiff(note,scale){if(!(Number(note)>0)||scale==null||scale===''||!Number.isFinite(Number(scale)))return null;const d=Math.round((Number(scale)-Number(note))*1000)/1000;return {kg:d,pct:Math.round(d/Number(note)*10000)/100};}
function nfpDiffHtml(d){if(!d)return '';const cls=d.kg<0?'nfp-neg':d.kg>0?'nfp-pos':'';return `<small class="${cls}">Diferença: <b>${d.kg>0?'+':''}${nfpKg(d.kg)}</b> (${d.pct>0?'+':''}${d.pct.toLocaleString('pt-BR')}%)</small>`;}
function nfpTranspHtml(r,dis){const h=r.nf.header;return `<input placeholder="transportador" value="${esc(h.carrier||'')}" data-nfp-f="carrier" data-i="${r.seq}" ${dis}><input class="nfp-plate" placeholder="placa" value="${esc(h.plate||'')}" data-nfp-f="plate" data-i="${r.seq}" ${dis}><select class="nfp-fmode" data-nfp-f="fmode" data-i="${r.seq}" ${dis}><option value="">frete: não lido</option>${Object.values(NFP_FRETE).map(v=>`<option ${v===h.freightMode?'selected':''}>${esc(v)}</option>`).join('')}</select><input type="number" step="0.01" min="0" class="nfp-freight" placeholder="frete R$" value="${h.freight??''}" data-nfp-f="freight" data-i="${r.seq}" ${dis}><small class="muted">${nfpFreightPays(h.freightMode)?'frete com valor gera conta a pagar ao transportador':'CIF: frete já está no preço da nota'}</small>`;}
function nfpScaleHtml(r,dis){const h=r.nf.header;const note=nfpNoteKg(h,r.nf.items);return `<input class="nfp-ticket" placeholder="nº do ticket" value="${esc(h.ticket||'')}" data-nfp-f="ticket" data-i="${r.seq}" ${dis}><input type="number" step="any" min="0" class="nfp-scale" placeholder="peso na balança (kg)" value="${h.scaleKg??''}" data-nfp-f="scale" data-i="${r.seq}" ${dis}><small class="muted">Nota: ${nfpKg(note)}</small><span data-nfp-diff="${r.seq}">${nfpDiffHtml(nfpDiff(note,h.scaleKg))}</span>`;}

/* ============================ Edição na tabela ============================ */
document.addEventListener('change',e=>{const t=e.target;if(!t.closest?.('#nfp-modal'))return;
 if(t.dataset.nfpOpt){NFP.opt[t.dataset.nfpOpt]=t.checked;nfpDrawHead();return;}
 if(t.dataset.nfpOn){const r=NFP.rows.find(x=>x.seq===Number(t.dataset.nfpOn));if(r){r.on=t.checked;nfpDrawHead();}return;}
 if(t.dataset.nfp==='all'){for(const r of NFP.rows.filter(nfpVisible))if(r.nf&&r.state!=='lancada'&&!r.dupBatch&&!r.existing)r.on=t.checked;nfpDrawBody();nfpDrawHead();return;}
 const f=t.dataset.nfpF;if(!f)return;const r=NFP.rows.find(x=>x.seq===Number(t.dataset.i));if(!r?.nf)return;const h=r.nf.header;
 if(f==='issueDate')h.issueDate=t.value;
 else if(f==='party'){if(NFP.mode==='entrada')h.supplierName=t.value.trim();else h.destName=t.value.trim();r.nameEdited=true;}
 else if(f==='total')h.totalValue=t.value===''?null:Number(t.value);
 else if(f==='carrier')h.carrier=t.value.trim();else if(f==='plate'){h.plate=t.value.trim().toUpperCase().replace(/[^A-Z0-9]/g,'');t.value=h.plate;}
 else if(f==='ticket')h.ticket=t.value.trim();
 else if(f==='freight')h.freight=t.value===''?null:Number(t.value);
 else if(f==='fmode'){h.freightMode=t.value;nfpDrawRow(r);}
 else if(f==='scale'){h.scaleKg=t.value===''?null:Number(t.value);const sp=document.querySelector(`[data-nfp-diff="${r.seq}"]`);if(sp)sp.innerHTML=nfpDiffHtml(nfpDiff(nfpNoteKg(h,r.nf.items),h.scaleKg));}
 else if(f==='venc'){const d=r.nf.dups[Number(t.dataset.j)];if(d)d.venc=t.value;}
 else if(f==='key'){const k=nfpDig(t.value);if(!nfpKeyOk(k)){notify('Chave inválida: precisa ter 44 dígitos e o dígito verificador certo.',true);return;}const ki=nfpKeyInfo(k);h.accessKey=k;h.number=ki.number;h.series=ki.series;if(!h.supplierDoc){h.supplierDoc=ki.doc;h.supplierDocFormatted=nfpFmtDoc(ki.doc);}nfpRefreshFlags();nfpDrawRow(r);}
 else if(f==='cat'){for(const it of r.nf.items.slice(0,1)){it.category=t.value;const g=v24GuessFactor(it,it.category);it.factor=g.factor;it.baseUnit=g.base;it.factorOk=g.ok;}nfpDrawRow(r);}
 else if(f==='factor'){const it=r.nf.items[0];if(it){it.factor=Number(t.value);it.factorOk=it.factor>0;}}
 r.forceReview=false;nfpDrawHead();},true);
document.addEventListener('click',async e=>{const b=e.target.closest('[data-nfp]');if(!b)return;const a=b.dataset.nfp;if(a==='all')return;e.preventDefault();e.stopPropagation();
 if(a==='open-entrada')return nfpOpen('entrada');if(a==='open-saida')return nfpOpen('saida');
 if(a==='close'){if(NFP.running&&!confirm('A leitura ainda está em andamento. Fechar a janela para a leitura?'))return;NFP.stop=true;document.getElementById('nfp-modal')?.remove();if(!NFP.running&&NFP.rows.every(r=>r.state==='lancada'))NFP.rows=[];if(typeof render==='function')render();return;}
 if(a==='more')return nfpPick();if(a==='stop'){NFP.stop=true;notify('A leitura para depois das notas que já começaram.');return;}if(a==='resume')return nfpRun();
 if(a==='filter'){NFP.filter=b.dataset.f;nfpDrawHead();nfpDrawBody();return;}
 if(a==='view'){const r=NFP.rows.find(x=>x.seq===Number(b.dataset.i));if(r){const u=URL.createObjectURL(r.file);window.open(u,'_blank');setTimeout(()=>URL.revokeObjectURL(u),60000);}return;}
 if(a==='csv'||a==='xlsx')return nfpExport(a);
 if(a==='launch')return nfpLaunch(b);},true);

/* ============================ Lançamento ============================ */
function nfpParcels(h,dups){const tot=Number(h.totalValue)||0;if(dups?.length&&dups.every(d=>d.venc))return dups.map((d,j)=>({n:d.n||String(j+1).padStart(3,'0'),venc:d.venc,valor:d.valor!=null?Number(d.valor):Math.round(tot/dups.length*100)/100,assumed:false}));
 return [{n:'001',venc:h.issueDate||new Date().toLocaleDateString('sv-SE'),valor:tot,assumed:true}];}
/* gera as contas a pagar / a receber de uma nota (PDF ou XML), sem duplicar */
async function nfpCreateParcels(kind,o){const type=kind==='pagar'?'Contas a pagar':'Contas a receber';const list=nfpRecs(type);let n=0;
 const parcels=nfpParcels({totalValue:o.total,issueDate:o.issueDate},o.dups);const doc=`NF ${o.number||'s/n'}${o.series?'/'+o.series:''}`;
 for(const p of parcels){const exists=list.some(r=>o.key?(r['Chave de acesso']===o.key&&String(r.Parcela||'001')===String(p.n)):(r['Número do documento']||'').startsWith(doc)&&nfpU(r.Fornecedor||r.Cliente)===nfpU(o.party)&&String(r.Parcela||'001')===String(p.n));if(exists)continue;
  const rec={Descrição:`NF-e ${o.number||''}${o.series?'/'+o.series:''} — ${o.desc||''}`.trim(),[kind==='pagar'?'Fornecedor':'Cliente']:o.party||'','Número do documento':doc+(parcels.length>1?` parc. ${p.n}`:''),'Valor (R$)':Math.round(p.valor*100)/100,Vencimento:p.venc,Situação:'Em aberto','Centro de custo':o.centro||'',
   Observações:`Gerado pela NF-e (${o.origin}) ${o.file||''}`.trim()+(p.assumed?' · nota sem parcela: vencimento = data de emissão, confira':''),'Chave de acesso':o.key||'',Parcela:p.n,'CPF / CNPJ':nfpFmtDoc(o.partyDoc||''),'Data de emissão':o.issueDate||'',Origem:'NF-e '+o.origin,'Registrado por':(typeof sessionUser!=='undefined'&&sessionUser?.username)||''};
  await storeSpecial(type,rec);n++;}
 return n;}
function nfpDescOf(items){const d=items.map(x=>x.description).filter(Boolean);const one=items.length===1?items[0]:null;return d.slice(0,2).join(' + ')+(d.length>2?` + ${d.length-2} item(ns)`:'')+(one?` (${nfpFmtQ(one.quantity)} ${one.unit||''})`.replace(' )',')'):'');}
async function nfpStock(r){const nf=r.nf,h=nf.header;if(!h.accessKey)throw Error('estoque: falta a chave de acesso');if(!nf.items.length)throw Error('estoque: itens não lidos');
 const first=nf.items[0];for(const it of nf.items){if(it!==first&&!it.category)it.category=v24Classify(it);if(it!==first&&it.factor==null){const g=v24GuessFactor(it,it.category);it.factor=g.factor;it.baseUnit=g.base;}}
 const bad=nf.items.find(it=>it.category!=='Não estocar'&&!(Number(it.factor)>0&&it.quantity>0));if(bad)throw Error(`estoque: informe a conversão de “${bad.description}”`);
 let st;try{st=await api('/api/v24/nfe/start',{method:'POST',body:JSON.stringify({header:{...h,supplierName:h.supplierName||'Fornecedor da NF-e',itemsCount:nf.items.length,totalValue:Number(h.totalValue)||0},xml:null})});}
 catch(e){if(/já foi importada/i.test(e.message)){r.invoiceId=null;return 'estoque já estava lançado';}throw e;}
 r.invoiceId=st.invoiceId;
 const done=new Set(st.doneItems||[]);const todo=nf.items.filter(it=>!done.has(it.itemNumber));
 for(let k=0;k<todo.length;k+=6)await api('/api/v24/nfe/items',{method:'POST',body:JSON.stringify({invoiceId:st.invoiceId,items:todo.slice(k,k+6).map(it=>({itemNumber:it.itemNumber,productCode:it.productCode,description:it.description,ncm:it.ncm,cfop:it.cfop,unit:it.unit||'UN',quantity:it.quantity,unitValue:it.unitValue,totalValue:it.totalValue,category:it.category,targetName:it.targetName||it.description,factor:Number(it.factor),baseUnit:it.category==='Ingrediente de ração'?'kg':(it.baseUnit||it.unit||'UN'),batch:'',expiry:''}))})});
 await api('/api/v24/nfe/finish',{method:'POST',body:JSON.stringify({invoiceId:st.invoiceId})});NFP.invoiceKeys?.add(h.accessKey);return 'estoque lançado';}
async function nfpLaunchRow(r){const nf=r.nf,h=nf.header;const info=[];const C=NFP.mode==='entrada';
 if(!(Number(h.totalValue)>0))throw Error('informe o valor da nota');if(!h.issueDate)throw Error('informe a data de emissão');
 const party=C?h.supplierName:h.destName;if(!party)throw Error(`informe o ${C?'fornecedor':'comprador'}`);
 const desc=nfpDescOf(nf.items);
 if(C){if(NFP.opt.estoque){info.push(await nfpStock(r));
   try{await api('/api/v24/nfe/weigh',{method:'POST',body:JSON.stringify({invoiceId:r.invoiceId||'',accessKey:h.accessKey,ticket:h.ticket||'',scaleKg:h.scaleKg??'',carrier:h.carrier||'',plate:h.plate||'',freight:h.freight??'',freightMode:h.freightMode||'',serviceDate:h.issueDate||'',noteKg:nfpNoteKg(h,nf.items)||''})});if(h.ticket||h.scaleKg!=null)info.push('ticket registrado');}catch(e){info.push('ticket não gravado: '+e.message);}}
  if(NFP.opt.contas){const cat=nf.items[0]?.category;const centro=cat?(typeof V24_CAT_AREA!=='undefined'&&V24_CAT_AREA[cat]&&V24_CAT_AREA[cat]!=='—'?V24_CAT_AREA[cat]:''):'';const n=await nfpCreateParcels('pagar',{key:h.accessKey,number:h.number,series:h.series,issueDate:h.issueDate,party,partyDoc:h.supplierDoc,total:Number(h.totalValue),desc,dups:nf.dups,file:r.file.name,origin:'PDF',centro});info.push(n?`${n} conta(s) a pagar`:'contas a pagar já existiam');const fr=await nfpUpsertFreight({key:h.accessKey,number:h.number,series:h.series,issueDate:h.issueDate,serviceDate:h.issueDate,freight:h.freight,mode:h.freightMode,carrier:h.carrier,plate:h.plate,supplier:h.supplierName});if(fr)info.push(fr);}}
 else{const one=nf.items.length===1?nf.items[0]:null;
  if(NFP.opt.receitas&&!nfpRecs('Outras receitas').some(x=>h.accessKey&&x['Chave de acesso']===h.accessKey)){
   const rec={Categoria:(typeof agvRecCategory==='function'?agvRecCategory(nf.items.map(x=>x.description).join(' ')):'')||'Outros',Descrição:desc||'Venda com NF-e','Data da venda':h.issueDate,'Cliente / comprador':party,Quantidade:one?one.quantity:'',Unidade:one&&typeof agvRecUnit==='function'?agvRecUnit(one.unit):'','Valor unitário (R$)':one?one.unitValue:'','Valor (R$)':Number(h.totalValue),'Nota fiscal':h.number?`${h.number}${h.series?'/'+h.series:''}`:'',Situação:'Em aberto','Chave de acesso':h.accessKey||'','Documento do comprador':nfpFmtDoc(h.destDoc||''),Transportador:h.carrier||'',Placa:h.plate||'','Modalidade do frete':h.freightMode||'','Valor do frete (R$)':h.freight??'','Nº do ticket':h.ticket||'','Peso da nota (kg)':nfpNoteKg(h,nf.items)??'','Peso na balança (kg)':h.scaleKg??'','Diferença (kg)':nfpDiff(nfpNoteKg(h,nf.items),h.scaleKg)?.kg??'',Observações:`Importado do PDF ${r.file.name}`,'Registrado por':(typeof sessionUser!=='undefined'&&sessionUser?.username)||''};
   await storeSpecial('Outras receitas',rec);info.push('receita lançada');}
  if(NFP.opt.contas){const n=await nfpCreateParcels('receber',{key:h.accessKey,number:h.number,series:h.series,issueDate:h.issueDate,party,partyDoc:h.destDoc,total:Number(h.totalValue),desc,dups:nf.dups,file:r.file.name,origin:'PDF',centro:'Outras receitas'});info.push(n?`${n} conta(s) a receber`:'contas a receber já existiam');}}
 return info.join(' · ');}
async function nfpLaunch(btn){const sel=NFP.rows.filter(r=>r.on&&r.nf&&r.state!=='lancada');if(!sel.length)return notify('Marque pelo menos uma nota.',true);
 if(NFP.mode==='entrada'&&!NFP.opt.estoque&&!NFP.opt.contas)return notify('Marque estoque e/ou contas a pagar.',true);if(NFP.mode==='saida'&&!NFP.opt.receitas&&!NFP.opt.contas)return notify('Marque receitas e/ou contas a receber.',true);
 const rev=sel.filter(r=>nfpKind(r)==='rev').length;if(rev&&!confirm(`${rev} nota(s) marcada(s) estão como “Revisar”. Você conferiu os campos delas?\n\nOK lança todas as marcadas. Cancelar volta para conferir.`))return;
 if(NFP.mode==='entrada'&&NFP.opt.estoque){try{await api('/api/v24/nfe/list');}catch(e){if(/migra/i.test(e.message))return notify('Para dar entrada no estoque, execute antes a migração 017 no D1 (veja as instruções da atualização). Ou desmarque “Dar entrada no estoque” e lance só as contas a pagar.',true);}}
 NFP.launching=true;nfpDrawHead();let ok=0,fail=0;const queue=[...sel];
 const one=async()=>{for(let r;(r=queue.shift());){try{r.launchInfo=await nfpLaunchRow(r);r.launchError='';r.state='lancada';r.on=false;ok++;}catch(e){r.state='falhou';r.launchError='Não lançou: '+e.message;fail++;if(/migra/i.test(e.message)){queue.length=0;}}nfpDrawRow(r);nfpDrawHead();}};
 try{/* compras com estoque: uma por vez, para não duplicar o fornecedor novo */await Promise.all(NFP.mode==='entrada'&&NFP.opt.estoque?[one()]:[one(),one(),one()]);}finally{NFP.launching=false;nfpRefreshFlags();nfpDrawBody();nfpDrawHead();
  for(const r of NFP.rows)if(r.state==='falhou')r.state='lido';
  notify(`${ok} nota(s) lançada(s)${fail?` · ${fail} com erro (marcadas na tabela)`:''}.`,!!fail);if(typeof v24State!=='undefined'){v24State.invoices=null;v24State.stock=null;v24State.fabStock=null;}}}

/* ============================ Exportação CSV / Excel ============================ */
const NFP_COLS=['Situação','Arquivo','Chave de acesso','Número','Série','Emissão','Natureza da operação','Emitente','CPF/CNPJ emitente','Destinatário','CPF/CNPJ destinatário','Transportador','Placa','Modalidade do frete','Valor do frete (R$)','Item','Código','Produto','NCM','CFOP','Unidade','Quantidade','Valor unitário (R$)','Valor do item (R$)','Valor total da nota (R$)','Peso da nota (kg)','Nº do ticket','Peso na balança (kg)','Diferença (kg)','Diferença (%)','Parcelas','1º vencimento','Leitura','Avisos'];
function nfpExportRows(){const out=[];for(const r of NFP.rows){if(!r.nf){out.push([nfpStatusOf(r)[0],r.file.name,...Array(NFP_COLS.length-4).fill(''),r.ocr?'OCR':'',r.error||'']);continue;}
  const h=r.nf.header;const par=nfpParcels(h,r.nf.dups);const note=nfpNoteKg(h,r.nf.items),df=nfpDiff(note,h.scaleKg);const base=[nfpStatusOf(r)[0],r.file.name,h.accessKey,{n:Number(h.number)||null},{n:Number(h.series)||null},{d:h.issueDate},h.nature||'',h.supplierName,nfpFmtDoc(h.supplierDoc),h.destName,nfpFmtDoc(h.destDoc),h.carrier||'',h.plate||'',h.freightMode||'',{n:h.freight==null?null:Number(h.freight)}];
  const tail=[{n:Number(h.totalValue)||0},{n:note},h.ticket||'',{n:h.scaleKg==null?null:Number(h.scaleKg)},{n:df?df.kg:null},{n:df?df.pct:null},r.nf.dups.length?r.nf.dups.map(d=>`${d.n} ${nfpBR(d.venc)} ${nfpMoneyBR(d.valor)}`).join(' | '):'sem parcela',{d:par[0]?.venc||''},r.ocr?'OCR (escaneada)':'texto do PDF',[r.dupBatch?'mesma chave de outra nota da lista':'',r.state==='lancada'?'':r.existing,r.launchInfo,r.launchError,...r.nf.warns].filter(Boolean).join('; ')];
  const items=r.nf.items.length?r.nf.items:[null];items.forEach((it,j)=>out.push([...base,it?j+1:'',it?.productCode||'',it?.description||'',it?.ncm||'',it?.cfop||'',it?.unit||'',{n:it?.quantity},{n:it?.unitValue},{n:it?.totalValue},...tail]));}
 return out;}
function nfpExport(kind){const rows=nfpExportRows();if(!rows.length)return notify('Nenhuma nota na lista.',true);const name=`Notas_${NFP.mode==='entrada'?'compra':'venda'}_PDF_${new Date().toLocaleDateString('sv-SE')}`;
 if(kind==='csv'){const cell=x=>{const v=x&&typeof x==='object'?('d' in x?nfpBR(x.d):x.n==null||!Number.isFinite(x.n)?'':x.n.toLocaleString('pt-BR',{useGrouping:false,maximumFractionDigits:4})):String(x??'');return /[";\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;};
  nfpDownload(new Blob(['\ufeff'+[NFP_COLS,...rows].map(r=>r.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}),name+'.csv');}
 else nfpDownload(nfpXlsx(NFP_COLS,rows,NFP.mode==='entrada'?'Notas de compra':'Notas de venda'),name+'.xlsx');
 notify(`${kind==='csv'?'CSV':'Excel'} gerado com ${rows.length} linha(s).`);}
function nfpDownload(blob,name){const a=document.createElement('a'),u=URL.createObjectURL(blob);a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),3000);}
/* Excel .xlsx simples (sem biblioteca): cabeçalho com filtro, datas e valores como número */
const nfpCrcT=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
function nfpCrc(u8){let c=0xFFFFFFFF;for(let i=0;i<u8.length;i++)c=nfpCrcT[(c^u8[i])&0xFF]^(c>>>8);return (c^0xFFFFFFFF)>>>0;}
function nfpZip(files){const enc=new TextEncoder(),parts=[],central=[];let off=0;
 for(const [name,content] of files){const nb=enc.encode(name),db=enc.encode(content),crc=nfpCrc(db);
  const lh=new DataView(new ArrayBuffer(30));lh.setUint32(0,0x04034b50,true);lh.setUint16(4,20,true);lh.setUint16(6,0x0800,true);lh.setUint16(12,0x21,true);lh.setUint32(14,crc,true);lh.setUint32(18,db.length,true);lh.setUint32(22,db.length,true);lh.setUint16(26,nb.length,true);parts.push(new Uint8Array(lh.buffer),nb,db);
  const ch=new DataView(new ArrayBuffer(46));ch.setUint32(0,0x02014b50,true);ch.setUint16(4,20,true);ch.setUint16(6,20,true);ch.setUint16(8,0x0800,true);ch.setUint16(14,0x21,true);ch.setUint32(16,crc,true);ch.setUint32(20,db.length,true);ch.setUint32(24,db.length,true);ch.setUint16(28,nb.length,true);ch.setUint32(42,off,true);central.push(new Uint8Array(ch.buffer),nb);off+=30+nb.length+db.length;}
 const cs=central.reduce((a,b)=>a+b.length,0),end=new DataView(new ArrayBuffer(22));end.setUint32(0,0x06054b50,true);end.setUint16(8,files.length,true);end.setUint16(10,files.length,true);end.setUint32(12,cs,true);end.setUint32(16,off,true);
 return new Blob([...parts,...central,new Uint8Array(end.buffer)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});}
function nfpXlsx(cols,rows,sheet){const X=s=>String(s??'').replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'');
 const col=i=>{let s='';i++;while(i>0){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26);}return s;};
 const serial=iso=>{if(!/^\d{4}-\d{2}-\d{2}/.test(iso||''))return null;const [y,m,d]=iso.slice(0,10).split('-').map(Number);return (Date.UTC(y,m-1,d)-Date.UTC(1899,11,30))/86400000;};
 const cell=(v,ref)=>{if(v&&typeof v==='object'){if('d' in v){const s=serial(v.d);return s==null?'':`<c r="${ref}" s="2"><v>${s}</v></c>`;}if(v.n==null||!Number.isFinite(v.n))return '';return `<c r="${ref}" s="3"><v>${v.n}</v></c>`;}if(v===''||v==null)return '';if(typeof v==='number')return `<c r="${ref}"><v>${v}</v></c>`;return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${X(v)}</t></is></c>`;};
 const all=[cols,...rows];const xml=all.map((r,ri)=>`<row r="${ri+1}">${r.map((v,ci)=>ri===0?`<c r="${col(ci)}1" s="1" t="inlineStr"><is><t>${X(v)}</t></is></c>`:cell(v,col(ci)+(ri+1))).join('')}</row>`).join('');
 const widths=null;
 const ws=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols.map((_,i)=>`<col min="${i+1}" max="${i+1}" width="${(widths||[])[i]||16}" customWidth="1"/>`).join('')}</cols><sheetData>${xml}</sheetData><autoFilter ref="A1:${col(cols.length-1)}${all.length}"/></worksheet>`;
 const styles=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00##"/></numFmts><fonts count="2"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0B412B"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
 return nfpZip([['[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
  ['_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
  ['xl/workbook.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${X(sheet).slice(0,31)}" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'${X(sheet).slice(0,31)}'!$A$1:$${col(cols.length-1)}$${all.length}</definedName></definedNames></workbook>`],
  ['xl/_rels/workbook.xml.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
  ['xl/worksheets/sheet1.xml',ws],['xl/styles.xml',styles]]);}

/* ===================== Notas já lançadas (entrada): exportar a lista ===================== */
function nfpExportInvoices(kind){const inv=typeof v24State!=='undefined'&&Array.isArray(v24State.invoices)?v24State.invoices:[];if(!inv.length)return notify('Nenhuma nota lançada para exportar.',true);
 const cols=['Número','Série','Emissão','Fornecedor','CPF/CNPJ','Valor (R$)','Itens','Transportador','Placa','Modalidade do frete','Valor do frete (R$)','Nº do ticket','Peso da nota (kg)','Peso na balança (kg)','Diferença (kg)','Diferença (%)','Chave de acesso','Lançada em','Situação'];
 const local=t=>{const d=new Date(String(t||'').replace(' ','T')+'Z');return isNaN(d)?String(t||''):d.toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});};
 const rows=inv.map(x=>{const df=nfpDiff(x.note_kg,x.scale_kg);return [{n:Number(x.number)||null},{n:Number(x.series)||null},{d:x.issue_date},x.supplier_name,nfpFmtDoc(x.supplier_doc),{n:Number(x.total_value)},x.items_count,x.carrier||'',x.plate||'',x.freight_mode||'',{n:x.freight==null?null:Number(x.freight)},x.ticket||'',{n:x.note_kg?Number(x.note_kg):null},{n:x.scale_kg==null?null:Number(x.scale_kg)},{n:df?df.kg:null},{n:df?df.pct:null},x.access_key,local(x.imported_at),x.status==='CONCLUIDA'?'Concluída':'Incompleta'];});
 const name=`Notas_lancadas_${new Date().toLocaleDateString('sv-SE')}`;
 if(kind==='csv'){const cell=x=>{const v=x&&typeof x==='object'?('d' in x?nfpBR(x.d):(x.n??'').toLocaleString('pt-BR',{useGrouping:false,maximumFractionDigits:3})):String(x??'');return /[";\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;};nfpDownload(new Blob(['\ufeff'+[cols,...rows].map(r=>r.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}),name+'.csv');}
 else nfpDownload(nfpXlsx(cols,rows,'Notas lançadas'),name+'.xlsx');}
document.addEventListener('click',e=>{const b=e.target.closest('[data-nfp-inv]');if(!b)return;e.preventDefault();e.stopPropagation();nfpExportInvoices(b.dataset.nfpInv);},true);

/* ===================== Frete FOB → conta a pagar ao transportador ===================== */
const nfpFreightPays=m=>!m||!/^(CIF|Sem frete)/.test(m); /* FOB, terceiros ou não informado: a granja paga o transportador */
async function nfpUpsertFreight(o){const type='Contas a pagar';const list=nfpRecs(type);const old=list.find(r=>o.key&&r['Chave de acesso']===o.key&&r.Parcela==='FRETE');
 const v=Number(o.freight);const nf=`NF ${o.number||'s/n'}${o.series?'/'+o.series:''}`;
 if(!(v>0)||!nfpFreightPays(o.mode)){if(old&&(!old.Situação||old.Situação==='Em aberto')&&!(v>0))return 'frete: sem valor';return '';}
 const rec={Descrição:`Frete ${nf} — ${o.carrier||'transportador'}${o.plate?' · placa '+o.plate:''}${o.mode?' · '+o.mode.split(' —')[0]:''}`,Fornecedor:o.carrier||'Transportador',
  'Número do documento':`Frete ${nf}`,'Valor (R$)':Math.round(v*100)/100,Vencimento:old?.Vencimento&&old.Vencimento!==old['Data do serviço']?old.Vencimento:(o.serviceDate||o.issueDate||new Date().toLocaleDateString('sv-SE')),
  Situação:old?.Situação||'Em aberto','Centro de custo':'Frete de insumos','Chave de acesso':o.key||'',Parcela:'FRETE','NF-e referente':nf,Transportador:o.carrier||'',Placa:o.plate||'','Data do serviço':o.serviceDate||o.issueDate||'','Modalidade do frete':o.mode||'',
  Observações:`Frete da ${nf} (${o.supplier||''}). Vencimento = data do serviço: confira.`,Origem:'Frete NF-e','Registrado por':(typeof sessionUser!=='undefined'&&sessionUser?.username)||''};
 if(old){if(old.Situação&&old.Situação!=='Em aberto')return 'conta do frete já paga: não alterada';await storeSpecial(type,rec,old._id,old);return 'conta do frete atualizada';}
 await storeSpecial(type,rec);return 'conta a pagar do frete gerada';}

/* ===================== Notas em XML também geram contas ===================== */
async function nfpPayablesFromXml(nf){try{const h=nf.header;const dups=nfpDupsFromXml(nf.xml||'');const cat=nf.items?.[0]?.category;const centro=cat&&typeof V24_CAT_AREA!=='undefined'&&V24_CAT_AREA[cat]!=='—'?V24_CAT_AREA[cat]:'';
 const n=await nfpCreateParcels('pagar',{key:h.accessKey,number:h.number,series:h.series,issueDate:h.issueDate,party:h.supplierName,partyDoc:h.supplierDoc,total:Number(h.totalValue)||0,desc:nfpDescOf(nf.items||[]),dups,file:nf.fileName||'',origin:'XML',centro});
 const tr=nfpTranspFromXml(nf.xml||'');try{await api('/api/v24/nfe/weigh',{method:'POST',body:JSON.stringify({accessKey:h.accessKey,carrier:tr.carrier||'',plate:tr.plate||'',freightMode:tr.freightMode||'',noteKg:tr.netWeight||nfpNoteKg({},nf.items)||''})});}catch{}if(n)notify(`${n} conta(s) a pagar gerada(s) pela NF-e ${h.number}.`);}catch(e){notify('Nota lançada, mas a conta a pagar não foi gerada: '+e.message,true);}}
async function nfpReceivablesFromXml(rec,dups,file){const n=await nfpCreateParcels('receber',{key:rec['Chave de acesso'],number:String(rec['Nota fiscal']||'').split('/')[0],series:String(rec['Nota fiscal']||'').split('/')[1]||'',issueDate:rec['Data da venda'],party:rec['Cliente / comprador'],partyDoc:rec['Documento do comprador'],total:Number(rec['Valor (R$)'])||0,desc:rec.Descrição,dups,file:file||'',origin:'XML',centro:'Outras receitas'});return n;}
