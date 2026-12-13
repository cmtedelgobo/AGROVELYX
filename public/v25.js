/* AGROVELYX 2.5 — Tarefas Lago Azul
   Utilização de ração separada entre Granja Lago Azul e Granja São João:
   lançamento, filtro por granja / período / mês de fechamento e download em Excel (.xlsx) e PDF.
   Os lançamentos ficam em erp_records (tipo "Utilização de ração"): não exige migração no D1. */
'use strict';

const V25_GROUP='Tarefas Lago Azul';
const V25_PAGE='Utilização de ração';
const V25_FARMS=['Lago Azul','São João'];

/* ============================== Menu =============================== */
(function v25Menu(){
 ICON.tasks='<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3 6 1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17"/>';
 if(!MENU.find(g=>g[0]===V25_GROUP))MENU.splice(1,0,[V25_GROUP,'tasks',[V25_PAGE]]);
})();

/* ============================ Utilidades =========================== */
const v25Iso=d=>d.toLocaleDateString('sv-SE');
const v25Today=()=>v25Iso(new Date());
function v25MonthRange(ym){const [y,m]=ym.split('-').map(Number);return {from:`${ym}-01`,to:v25Iso(new Date(y,m,0,12))};}
const v25CurMonth=()=>v25Today().slice(0,7);
function v25PrevMonth(){const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-1);return v25Iso(d).slice(0,7);}
const V25_MONTHS=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const v25MonthName=ym=>{const [y,m]=ym.split('-');return `${V25_MONTHS[Number(m)-1]} de ${y}`;};
const v25BR=iso=>iso&&/^\d{4}-\d{2}-\d{2}/.test(iso)?iso.slice(0,10).split('-').reverse().join('/'):(iso||'');
const v25Kg=n=>Number(n||0).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const v25Num=v=>{const n=Number(String(v??'').replace(/\s/g,'').replace(',','.'));return Number.isFinite(n)?n:0;};
const v25Slug=s=>String(s).normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9]+/g,'_').replace(/^_|_$/g,'');

const v25State={farm:'Todas',...v25MonthRange(v25CurMonth()),month:v25CurMonth(),text:'',showCanceled:false};

function v25All(){return data.records[V25_PAGE]||[];}
function v25Filtered(){const s=v25State,q=s.text.trim().toLowerCase();
 return v25All().filter(r=>{
  if(!s.showCanceled&&r.Situação==='Cancelado')return false;
  if(s.farm!=='Todas'&&r.Granja!==s.farm)return false;
  const d=String(r.Data||'');if(s.from&&d<s.from)return false;if(s.to&&d>s.to)return false;
  if(q&&!['Ração','Destino interno','Documento','Responsável','Observações'].some(k=>String(r[k]||'').toLowerCase().includes(q)))return false;
  return true;}).sort((a,b)=>String(a.Data).localeCompare(String(b.Data))||String(a.Granja).localeCompare(String(b.Granja))||String(a._created||'').localeCompare(String(b._created||'')));}
function v25Totals(list){const act=list.filter(r=>r.Situação!=='Cancelado');const t={total:0,count:act.length,byFarm:{},byFeed:new Map()};
 for(const f of V25_FARMS)t.byFarm[f]={kg:0,count:0};
 for(const r of act){const kg=v25Num(r['Quantidade (kg)']);t.total+=kg;const f=t.byFarm[r.Granja]||(t.byFarm[r.Granja]={kg:0,count:0});f.kg+=kg;f.count++;
  const feed=String(r.Ração||'Sem ração informada').trim()||'Sem ração informada';if(!t.byFeed.has(feed))t.byFeed.set(feed,Object.fromEntries(V25_FARMS.map(x=>[x,0])));const row=t.byFeed.get(feed);row[r.Granja]=(row[r.Granja]||0)+kg;}
 return t;}
function v25PeriodLabel(){const s=v25State;if(s.month){const r=v25MonthRange(s.month);if(r.from===s.from&&r.to===s.to)return v25MonthName(s.month)+` (${v25BR(s.from)} a ${v25BR(s.to)})`;}
 if(!s.from&&!s.to)return 'Todo o período';return `${s.from?v25BR(s.from):'início'} a ${s.to?v25BR(s.to):'hoje'}`;}
function v25FarmHeader(){const g=(data.records['Dados da granja']||[])[0]||{};return g['Nome fantasia']||g['Razão social']||sessionUser?.farmName||'Granja';}
function v25FeedNames(){const set=new Set();for(const f of (data.records['Formulações']||[]))if(f['Nome da ração'])set.add(String(f['Nome da ração']));for(const r of v25All())if(r.Ração)set.add(String(r.Ração));return [...set].sort((a,b)=>a.localeCompare(b,'pt-BR'));}

/* ============================== Tela =============================== */
function v25Page(){const s=v25State,list=v25Filtered(),t=v25Totals(list),la=t.byFarm['Lago Azul'],sj=t.byFarm['São João'];
 const pct=x=>t.total>0?Math.round(x/t.total*1000)/10:0,pctBR=x=>pct(x).toLocaleString('pt-BR')+'%';
 const monthOpts=(()=>{const out=[];const d=new Date();d.setDate(1);for(let i=0;i<18;i++){const ym=v25Iso(d).slice(0,7);out.push(ym);d.setMonth(d.getMonth()-1);}if(s.month&&!out.includes(s.month))out.unshift(s.month);return out;})();
 const feedRows=[...t.byFeed.entries()].sort((a,b)=>a[0].localeCompare(b[0],'pt-BR'));
 content.innerHTML=shellHero(V25_PAGE,'Separação da ração utilizada entre a Granja Lago Azul e a Granja São João: lance, filtre por período e baixe em Excel ou PDF para o fechamento mensal (Agroceres).',V25_GROUP)+
 `<div class="v231-toolbar"><button type="button" class="primary-button" data-v25="new">+ Lançar utilização</button><button type="button" class="secondary-button" data-v25="xlsx">Baixar Excel</button><button type="button" class="secondary-button" data-v25="pdf">Baixar PDF</button></div>
 <section class="panel v25-filters">
  <div class="v24-tabs">${['Todas',...V25_FARMS].map(f=>`<button type="button" class="${s.farm===f?'active':''}" data-v25="farm" data-farm="${esc(f)}">${f==='Todas'?'Todas as granjas':'Granja '+esc(f)}</button>`).join('')}</div>
  <div class="v25-filter-grid">
   <label class="field"><span>Mês de fechamento</span><select id="v25-month"><option value="">Período livre</option>${monthOpts.map(m=>`<option value="${m}" ${s.month===m?'selected':''}>${esc(v25MonthName(m))}</option>`).join('')}</select></label>
   <label class="field"><span>De</span><input type="date" id="v25-from" value="${esc(s.from)}"></label>
   <label class="field"><span>Até</span><input type="date" id="v25-to" value="${esc(s.to)}"></label>
   <label class="field"><span>Buscar (ração, destino, documento)</span><input type="search" id="v25-text" value="${esc(s.text)}" placeholder="Ex.: Gestação, Galpão 3"></label>
  </div>
  <div class="v25-quick"><span>Atalhos:</span><button type="button" data-v25="quick" data-q="today">Hoje</button><button type="button" data-v25="quick" data-q="7">Últimos 7 dias</button><button type="button" data-v25="quick" data-q="month">Este mês</button><button type="button" data-v25="quick" data-q="prev">Mês anterior (fechamento)</button><button type="button" data-v25="quick" data-q="all">Tudo</button><label class="v25-check"><input type="checkbox" id="v25-canceled" ${s.showCanceled?'checked':''}> Mostrar cancelados</label></div>
 </section>
 <div class="module-metrics v25-metrics">
  <div class="module-metric v25-la"><small>Granja Lago Azul</small><strong>${v25Kg(la.kg)} kg</strong><span>${la.count} lançamento(s) · ${pctBR(la.kg)}</span></div>
  <div class="module-metric v25-sj"><small>Granja São João</small><strong>${v25Kg(sj.kg)} kg</strong><span>${sj.count} lançamento(s) · ${pctBR(sj.kg)}</span></div>
  <div class="module-metric"><small>Total no período</small><strong>${v25Kg(t.total)} kg</strong><span>${esc(v25PeriodLabel())}</span></div>
 </div>
 ${t.total>0&&s.farm==='Todas'?`<div class="v25-split" aria-label="Divisão entre as granjas"><div class="v25-la-bar" style="width:${pct(la.kg)}%">${pct(la.kg)>=12?'Lago Azul '+pctBR(la.kg):''}</div><div class="v25-sj-bar" style="width:${pct(sj.kg)}%">${pct(sj.kg)>=12?'São João '+pctBR(sj.kg):''}</div></div>`:''}
 <section class="panel"><h3>Resumo por ração (kg)</h3><div class="table-scroll"><table class="data-table"><thead><tr><th>Ração / fórmula</th>${V25_FARMS.map(f=>`<th class="v25-num">${esc(f)}</th>`).join('')}<th class="v25-num">Total</th></tr></thead><tbody>${feedRows.map(([n,v])=>`<tr><td>${esc(n)}</td>${V25_FARMS.map(f=>`<td class="v25-num">${v25Kg(v[f])}</td>`).join('')}<td class="v25-num"><b>${v25Kg(V25_FARMS.reduce((a,f)=>a+v[f],0))}</b></td></tr>`).join('')||`<tr><td colspan="4">Nenhum lançamento no período.</td></tr>`}</tbody>${feedRows.length?`<tfoot><tr><th>Total</th>${V25_FARMS.map(f=>`<th class="v25-num">${v25Kg(t.byFarm[f].kg)}</th>`).join('')}<th class="v25-num">${v25Kg(t.total)}</th></tr></tfoot>`:''}</table></div></section>
 <section class="panel"><h3>Lançamentos (${list.length})</h3><div class="table-scroll"><table class="data-table"><thead><tr><th>Data</th><th>Granja</th><th>Ração</th><th class="v25-num">Quantidade (kg)</th><th>Destino interno</th><th>Documento</th><th>Responsável</th><th>Ações</th></tr></thead><tbody>${list.map(r=>{const c=r.Situação==='Cancelado';return `<tr class="${c?'v25-canceled':''}"><td>${esc(v25BR(r.Data))}</td><td><span class="v25-tag ${r.Granja==='Lago Azul'?'v25-tag-la':'v25-tag-sj'}">${esc(r.Granja)}</span></td><td>${esc(r.Ração||'—')}</td><td class="v25-num"><b>${v25Kg(v25Num(r['Quantidade (kg)']))}</b></td><td>${esc(r['Destino interno']||'—')}</td><td>${esc(r.Documento||'—')}</td><td>${esc(r.Responsável||'—')}</td><td>${c?`<span class="muted" title="${esc(r['Motivo do cancelamento']||'')}">Cancelado</span> <button type="button" class="table-action" data-v25="restore" data-id="${esc(r._id)}">Reativar</button>`:`<button type="button" class="table-action" data-v25="edit" data-id="${esc(r._id)}">Editar</button> <button type="button" class="table-action" data-v25="cancel" data-id="${esc(r._id)}">Cancelar</button>`}</td></tr>`;}).join('')||'<tr><td colspan="8">Nenhum lançamento encontrado com esses filtros.</td></tr>'}</tbody></table></div></section>`;}

/* ========================= Lançar / editar ========================= */
function v25Modal(id,title,body,footer){document.getElementById(id)?.remove();modalOpen=true;document.body.insertAdjacentHTML('beforeend',`<div class="modal-overlay" id="${id}"><section class="editor-modal" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="modal-head"><h2>${esc(title)}</h2><button type="button" class="modal-close" data-v25="close" data-target="${id}" aria-label="Fechar">×</button></div><div class="v24-modal-body">${body}</div><div class="modal-footer">${footer}</div></section></div>`);}
function v25Close(id){document.getElementById(id)?.remove();modalOpen=!!document.querySelector('.modal-overlay');}
function v25Form(id='',keep={}){const r=v25All().find(x=>x._id===id)||{};const v=k=>r[k]??keep[k]??'';
 const farm=v('Granja')||(v25State.farm!=='Todas'?v25State.farm:'');
 v25Modal('v25-modal',id?'Editar utilização de ração':'Lançar utilização de ração',
 `<form id="v25-form" class="form-grid" data-id="${esc(id)}">
  <fieldset class="v25-farm-pick"><legend>Granja de destino *</legend>${V25_FARMS.map(f=>`<label class="${f==='Lago Azul'?'v25-pick-la':'v25-pick-sj'}"><input type="radio" name="Granja" value="${esc(f)}" ${farm===f?'checked':''} required> Granja ${esc(f)}</label>`).join('')}</fieldset>
  <label class="field"><span>Data *</span><input type="date" name="Data" value="${esc(v('Data')||v25Today())}" required></label>
  <label class="field"><span>Quantidade (kg) *</span><input type="number" name="Quantidade (kg)" min="0.01" step="0.01" inputmode="decimal" value="${esc(id?v('Quantidade (kg)'):'')}" required></label>
  <label class="field"><span>Ração / fórmula *</span><input name="Ração" list="v25-feeds" value="${esc(v('Ração'))}" required maxlength="120"><datalist id="v25-feeds">${v25FeedNames().map(n=>`<option value="${esc(n)}">`).join('')}</datalist></label>
  <label class="field"><span>Destino interno (galpão, lote ou silo)</span><input name="Destino interno" value="${esc(v('Destino interno'))}" maxlength="120"></label>
  <label class="field"><span>Documento (ordem, romaneio ou NF)</span><input name="Documento" value="${esc(id?v('Documento'):'')}" maxlength="80"></label>
  <label class="field"><span>Responsável</span><input name="Responsável" value="${esc(v('Responsável')||sessionUser?.name||'')}" maxlength="120"></label>
  <label class="field v25-wide"><span>Observações</span><textarea name="Observações" rows="2" maxlength="600">${esc(id?v('Observações'):'')}</textarea></label>
 </form>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="v25-modal">Cancelar</button>${id?'':'<button type="button" class="secondary-button" data-v25="save" data-again="1">Salvar e lançar outro</button>'}<button type="button" class="primary-button" data-v25="save">Salvar lançamento</button>`);
 document.querySelector(farm?'#v25-form input[name="Quantidade (kg)"]':'#v25-form input[name="Granja"]')?.focus();}
async function v25Put(rec){await api('/api/records',{method:'POST',body:JSON.stringify({id:rec._id,type:V25_PAGE,value:rec})});data.records[V25_PAGE]??=[];const i=data.records[V25_PAGE].findIndex(x=>x._id===rec._id);if(i>=0)data.records[V25_PAGE][i]=rec;else data.records[V25_PAGE].unshift(rec);}
async function v25Save(again,btnEl){const form=document.getElementById('v25-form');if(!form||!form.reportValidity())return;const id=form.dataset.id;const values=Object.fromEntries(new FormData(form));
 const kg=v25Num(values['Quantidade (kg)']);if(!(kg>0))return notify('Informe uma quantidade maior que zero.',true);
 if(!V25_FARMS.includes(values.Granja))return notify('Escolha a granja de destino.',true);
 for(const k of Object.keys(values))values[k]=String(values[k]).trim();values['Quantidade (kg)']=Math.round(kg*100)/100;
 const old=v25All().find(x=>x._id===id);const now=new Date().toISOString();
 const rec={...(old||{}),...values,Situação:old?.Situação||'Ativo',_id:id||crypto.randomUUID(),_created:old?._created||now,_updated:now,'Lançado por':old?.['Lançado por']||sessionUser?.username||''};
 btnEl&&(btnEl.disabled=true);
 try{await v25Put(rec);}catch(e){btnEl&&(btnEl.disabled=false);return notify('Não foi possível salvar: '+e.message,true);}
 v25Close('v25-modal');
 if(rec.Data&&((v25State.from&&rec.Data<v25State.from)||(v25State.to&&rec.Data>v25State.to)))notify(`Lançamento salvo (${v25Kg(rec['Quantidade (kg)'])} kg para ${rec.Granja}). A data ${v25BR(rec.Data)} está fora do período filtrado.`);
 else notify(`Lançamento salvo: ${v25Kg(rec['Quantidade (kg)'])} kg para a Granja ${rec.Granja}.`);
 render();
 if(again)v25Form('',{Data:rec.Data,Granja:rec.Granja,Ração:rec.Ração,'Destino interno':rec['Destino interno'],Responsável:rec.Responsável});}
function v25CancelForm(id){const r=v25All().find(x=>x._id===id);if(!r)return;
 v25Modal('v25-cancel','Cancelar lançamento',`<p>${esc(v25BR(r.Data))} · Granja ${esc(r.Granja)} · ${esc(r.Ração||'')} · <b>${v25Kg(v25Num(r['Quantidade (kg)']))} kg</b></p><p class="muted">O lançamento não é apagado: fica marcado como cancelado, sai dos totais e dos arquivos e pode ser reativado.</p><form id="v25-cancel-form"><label class="field"><span>Motivo *</span><input name="motivo" required maxlength="200" placeholder="Ex.: lançado em duplicidade"></label></form>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="v25-cancel">Voltar</button><button type="button" class="primary-button" data-v25="confirmCancel" data-id="${esc(id)}">Cancelar lançamento</button>`);
 document.querySelector('#v25-cancel-form input')?.focus();}
async function v25SetStatus(id,status,reason=''){const r=v25All().find(x=>x._id===id);if(!r)return;const now=new Date().toISOString();
 const rec={...r,Situação:status,_updated:now};if(status==='Cancelado'){rec['Motivo do cancelamento']=reason;rec['Cancelado por']=sessionUser?.username||'';rec['Cancelado em']=now;}else{delete rec['Motivo do cancelamento'];delete rec['Cancelado por'];delete rec['Cancelado em'];}
 await v25Put(rec);v25Close('v25-cancel');render();notify(status==='Cancelado'?'Lançamento cancelado.':'Lançamento reativado.');}

/* ======================== Dados para exportar ======================= */
function v25Report(){const list=v25Filtered().filter(r=>r.Situação!=='Cancelado'),t=v25Totals(list);const s=v25State;
 return {list,t,farmName:v25FarmHeader(),period:v25PeriodLabel(),scope:s.farm==='Todas'?'Lago Azul e São João':'Granja '+s.farm,
  emitted:new Date().toLocaleString('pt-BR'),by:sessionUser?.name||sessionUser?.username||'',
  feeds:[...t.byFeed.entries()].sort((a,b)=>a[0].localeCompare(b[0],'pt-BR')),
  file:`Utilizacao_racao_${s.farm==='Todas'?'LagoAzul_SaoJoao':v25Slug(s.farm)}_${s.month&&v25MonthRange(s.month).from===s.from&&v25MonthRange(s.month).to===s.to?s.month:(s.from||'inicio')+'_a_'+(s.to||'hoje')}`};}

/* ================== Excel (.xlsx) sem biblioteca ==================== */
const V25_CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
function v25Crc(u8){let c=0xFFFFFFFF;for(let i=0;i<u8.length;i++)c=V25_CRC[(c^u8[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0;}
function v25Zip(files){const enc=new TextEncoder(),parts=[],central=[];let off=0;
 for(const [name,content] of files){const nb=enc.encode(name),db=typeof content==='string'?enc.encode(content):content,crc=v25Crc(db);
  const lh=new DataView(new ArrayBuffer(30));lh.setUint32(0,0x04034b50,true);lh.setUint16(4,20,true);lh.setUint16(6,0x0800,true);lh.setUint16(8,0,true);lh.setUint16(10,0,true);lh.setUint16(12,0x21,true);lh.setUint32(14,crc,true);lh.setUint32(18,db.length,true);lh.setUint32(22,db.length,true);lh.setUint16(26,nb.length,true);lh.setUint16(28,0,true);
  parts.push(new Uint8Array(lh.buffer),nb,db);
  const ch=new DataView(new ArrayBuffer(46));ch.setUint32(0,0x02014b50,true);ch.setUint16(4,20,true);ch.setUint16(6,20,true);ch.setUint16(8,0x0800,true);ch.setUint16(10,0,true);ch.setUint16(12,0,true);ch.setUint16(14,0x21,true);ch.setUint32(16,crc,true);ch.setUint32(20,db.length,true);ch.setUint32(24,db.length,true);ch.setUint16(28,nb.length,true);ch.setUint32(42,off,true);
  central.push(new Uint8Array(ch.buffer),nb);off+=30+nb.length+db.length;}
 const csize=central.reduce((a,b)=>a+b.length,0),end=new DataView(new ArrayBuffer(22));end.setUint32(0,0x06054b50,true);end.setUint16(8,files.length,true);end.setUint16(10,files.length,true);end.setUint32(12,csize,true);end.setUint32(16,off,true);
 return new Blob([...parts,...central,new Uint8Array(end.buffer)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});}
const v25X=s=>String(s??'').replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'');
function v25Col(i){let s='';i++;while(i>0){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26);}return s;}
function v25Serial(iso){const [y,m,d]=iso.split('-').map(Number);return (Date.UTC(y,m-1,d)-Date.UTC(1899,11,30))/86400000;}
/* estilos: 0 normal · 1 título · 2 info · 3 cabeçalho · 4 texto c/ borda · 5 número · 6 data · 7 total texto · 8 total número · 9 Lago Azul · 10 São João */
function v25Sheet(rows,widths,opts={}){const xml=[];rows.forEach((row,ri)=>{if(!row)return;const cells=row.map((c,ci)=>{if(c===null||c===undefined)return '';const o=typeof c==='object'?c:{v:c};const ref=v25Col(ci)+(ri+1),st=o.s?` s="${o.s}"`:'';
  if(o.v===''||o.v===null||o.v===undefined)return o.s?`<c r="${ref}"${st}/>`:'';
  if(typeof o.v==='number')return `<c r="${ref}"${st}><v>${o.v}</v></c>`;return `<c r="${ref}"${st} t="inlineStr"><is><t xml:space="preserve">${v25X(o.v)}</t></is></c>`;}).join('');
  xml.push(`<row r="${ri+1}">${cells}</row>`);});
 return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${opts.freeze?`<sheetViews><sheetView workbookViewId="0"><pane ySplit="${opts.freeze}" topLeftCell="A${opts.freeze+1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`:''}<cols>${widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${xml.join('')}</sheetData>${opts.filter?`<autoFilter ref="${opts.filter}"/>`:''}${opts.merges?.length?`<mergeCells count="${opts.merges.length}">${opts.merges.map(m=>`<mergeCell ref="${m}"/>`).join('')}</mergeCells>`:''}<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;}
function v25XlsxBlob(rep){
 const head=[[{v:rep.farmName,s:1}],[{v:'Utilização de ração — '+rep.scope,s:2}],[{v:'Período: '+rep.period,s:2}],[{v:`Emitido em ${rep.emitted}${rep.by?' por '+rep.by:''} · AGROVELYX`,s:2}],null];
 // Aba 1 — Lançamentos
 const H=['Data','Granja','Ração / fórmula','Quantidade (kg)','Destino interno','Documento','Responsável','Observações'];
 const r1=[...head,H.map(h=>({v:h,s:3}))];const first=r1.length+1;
 for(const r of rep.list)r1.push([{v:v25Serial(r.Data),s:6},{v:r.Granja,s:r.Granja==='Lago Azul'?9:10},{v:r.Ração||'',s:4},{v:v25Num(r['Quantidade (kg)']),s:5},{v:r['Destino interno']||'',s:4},{v:r.Documento||'',s:4},{v:r.Responsável||'',s:4},{v:r.Observações||'',s:4}]);
 const last=r1.length;r1.push(null);
 for(const f of V25_FARMS)if(rep.list.some(r=>r.Granja===f)||v25State.farm==='Todas')r1.push([null,null,{v:'Total Granja '+f,s:7},{v:Math.round(rep.t.byFarm[f].kg*100)/100,s:8}]);
 r1.push([null,null,{v:'Total geral',s:7},{v:Math.round(rep.t.total*100)/100,s:8}]);
 const s1=v25Sheet(r1,[12,13,30,16,24,18,20,36],{freeze:first-1,filter:`A${first-1}:H${Math.max(last,first-1)}`});
 // Aba 2 — Resumo por granja e ração
 const r2=[...head,[{v:'Ração / fórmula',s:3},...V25_FARMS.map(f=>({v:f+' (kg)',s:3})),{v:'Total (kg)',s:3}]];
 for(const [n,v] of rep.feeds)r2.push([{v:n,s:4},...V25_FARMS.map(f=>({v:Math.round(v[f]*100)/100,s:5})),{v:Math.round(V25_FARMS.reduce((a,f)=>a+v[f],0)*100)/100,s:8}]);
 r2.push([{v:'Total',s:7},...V25_FARMS.map(f=>({v:Math.round(rep.t.byFarm[f].kg*100)/100,s:8})),{v:Math.round(rep.t.total*100)/100,s:8}]);
 r2.push(null,[{v:'Lançamentos',s:7},...V25_FARMS.map(f=>({v:rep.t.byFarm[f].count,s:4})),{v:rep.t.count,s:4}]);
 const s2=v25Sheet(r2,[34,18,18,18]);
 const styles=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.00"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/></numFmts><fonts count="5"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="14"/><color rgb="FF0B412B"/><name val="Arial"/></font><font><sz val="10"/><color rgb="FF55665C"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font></fonts><fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF163D2B"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE6F0E9"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDCEBFA"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFBF0D9"/></patternFill></fill></fills><borders count="2"><border/><border><left style="thin"><color rgb="FFC9D6CD"/></left><right style="thin"><color rgb="FFC9D6CD"/></right><top style="thin"><color rgb="FFC9D6CD"/></top><bottom style="thin"><color rgb="FFC9D6CD"/></bottom></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="11"><xf xfId="0" borderId="0" fillId="0" fontId="0" numFmtId="0"/><xf xfId="0" borderId="0" fillId="0" numFmtId="0" fontId="1" applyFont="1"/><xf xfId="0" borderId="0" fillId="0" numFmtId="0" fontId="2" applyFont="1"/><xf xfId="0" numFmtId="0" fontId="3" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="center" wrapText="1"/></xf><xf xfId="0" fillId="0" fontId="0" numFmtId="0" borderId="1" applyBorder="1"/><xf xfId="0" fillId="0" fontId="0" numFmtId="164" borderId="1" applyNumberFormat="1" applyBorder="1"/><xf xfId="0" fillId="0" fontId="0" numFmtId="165" borderId="1" applyNumberFormat="1" applyBorder="1"><alignment horizontal="left"/></xf><xf xfId="0" numFmtId="0" fontId="4" fillId="3" borderId="1" applyFont="1" applyFill="1" applyBorder="1"/><xf xfId="0" numFmtId="164" fontId="4" fillId="3" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/><xf xfId="0" fontId="0" numFmtId="0" fillId="4" borderId="1" applyFill="1" applyBorder="1"/><xf xfId="0" fontId="0" numFmtId="0" fillId="5" borderId="1" applyFill="1" applyBorder="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
 return v25Zip([
  ['[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
  ['_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
  ['xl/workbook.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Lançamentos" sheetId="1" r:id="rId1"/><sheet name="Resumo por granja" sheetId="2" r:id="rId2"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'Lançamentos'!$A$${first-1}:$H$${Math.max(last,first-1)}</definedName></definedNames></workbook>`],
  ['xl/_rels/workbook.xml.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
  ['xl/styles.xml',styles],['xl/worksheets/sheet1.xml',s1],['xl/worksheets/sheet2.xml',s2]]);}

/* ===================== PDF (arquivo real) sem biblioteca ===================== */
const V25_W=[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
function v25TW(s,size,bold){let w=0;for(const ch of String(s).normalize('NFD').replace(/[̀-ͯ]/g,'')){const c=ch.charCodeAt(0);const base=c>=32&&c<=126?V25_W[c-32]:556;w+=bold&&!(c>=48&&c<=57)?base*1.07:base;}return w*size/1000;}
function v25Fit(s,max,size,bold){s=String(s??'');if(v25TW(s,size,bold)<=max)return s;while(s.length>1&&v25TW(s+'…',size,bold)>max)s=s.slice(0,-1);return s+'…';}
const V25_WIN={'€':128,'‚':130,'„':132,'…':133,'‘':145,'’':146,'“':147,'”':148,'•':149,'–':150,'—':151,'º':186,'ª':170};
function v25PStr(s){let o='';for(const ch of String(s)){let c=V25_WIN[ch]??ch.charCodeAt(0);if(c>255)c=63;const k=String.fromCharCode(c);o+=k==='\\'||k==='('||k===')'?'\\'+k:k;}return '('+o+')';}
function v25PdfBlob(rep){
 const W=842,H=595,M=36,pages=[];let ops,y;
 const rgb=(h)=>[parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255].map(n=>n.toFixed(3)).join(' ');
 const text=(s,x,yy,size=9,bold=false,color='#143b2b',align='left',maxW=0)=>{if(maxW)s=v25Fit(s,maxW,size,bold);const w=v25TW(s,size,bold);const xx=align==='right'?x-w:align==='center'?x-w/2:x;ops.push(`BT ${rgb(color)} rg /${bold?'F2':'F1'} ${size} Tf ${xx.toFixed(2)} ${yy.toFixed(2)} Td ${v25PStr(s)} Tj ET`);};
 const rect=(x,yy,w,h,fill,stroke)=>{if(fill)ops.push(`${rgb(fill)} rg ${x.toFixed(2)} ${yy.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);if(stroke)ops.push(`${rgb(stroke)} RG 0.5 w ${x.toFixed(2)} ${yy.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);};
 const newPage=()=>{ops=[];pages.push(ops);rect(0,H-6,W,6,'#163d2b');text(rep.farmName,M,H-34,15,true,'#0b412b');text('UTILIZAÇÃO DE RAÇÃO — '+rep.scope.toUpperCase(),M,H-50,10,true,'#2f5d45');text('Período: '+rep.period,W-M,H-34,9,false,'#55665c','right');text(`Emitido em ${rep.emitted}${rep.by?' por '+rep.by:''}`,W-M,H-48,8,false,'#55665c','right');ops.push(`${rgb('#c9d6cd')} RG 0.8 w ${M} ${H-60} m ${W-M} ${H-60} l S`);y=H-78;};
 const table=(cols,rows,opts={})=>{const rh=17,hh=20;const head=()=>{rect(M,y-hh+5,W-2*M,hh,'#163d2b');let x=M;for(const c of cols){text(c.h,c.align==='right'?x+c.w-5:x+5,y-9,8,true,'#ffffff',c.align||'left',c.w-10);x+=c.w;}y-=hh;};
  if(opts.title){if(y<M+60){newPage();}text(opts.title,M,y,11,true,'#0b412b');y-=14;}
  if(y<M+hh+rh+20)newPage();head();
  rows.forEach((r,i)=>{if(y-rh<M+24){newPage();if(opts.title)text(opts.title+' (continuação)',M,y,11,true,'#0b412b'),y-=14;head();}
   const fill=r._total?'#e6f0e9':r._fill||(i%2?'#f6f9f7':null);rect(M,y-rh+5,W-2*M,rh,fill,null);let x=M;
   cols.forEach((c,ci)=>{text(r[ci]??'',c.align==='right'?x+c.w-5:x+5,y-7,8.5,!!r._total||c.bold,'#143b2b',c.align||'left',c.w-10);x+=c.w;});
   ops.push(`${rgb('#dbe5de')} RG 0.4 w ${M} ${(y-rh+5).toFixed(2)} m ${W-M} ${(y-rh+5).toFixed(2)} l S`);y-=rh;});
  y-=16;};
 newPage();
 // Cartões de total
 const cw=(W-2*M-24)/3,cards=[['GRANJA LAGO AZUL',rep.t.byFarm['Lago Azul'],'#dcebfa','#1f4f86'],['GRANJA SÃO JOÃO',rep.t.byFarm['São João'],'#fbf0d9','#7a5512'],['TOTAL NO PERÍODO',{kg:rep.t.total,count:rep.t.count},'#e6f0e9','#0b412b']];
 cards.forEach(([l,v,bg,fg],i)=>{const x=M+i*(cw+12);rect(x,y-44,cw,52,bg,null);text(l,x+12,y-6,8,true,fg);text(v25Kg(v.kg)+' kg',x+12,y-26,16,true,fg);text(v.count+' lançamento(s)'+(rep.t.total>0&&i<2?` · ${(v.kg/rep.t.total*100).toLocaleString('pt-BR',{maximumFractionDigits:1})}%`:''),x+12,y-39,8,false,'#55665c');});
 y-=68;
 const fw=W-2*M-3*120;
 table([{h:'Ração / fórmula',w:fw},...V25_FARMS.map(f=>({h:f+' (kg)',w:120,align:'right'})),{h:'Total (kg)',w:120,align:'right',bold:true}],
  [...rep.feeds.map(([n,v])=>[n,...V25_FARMS.map(f=>v25Kg(v[f])),v25Kg(V25_FARMS.reduce((a,f)=>a+v[f],0))]),Object.assign(['Total',...V25_FARMS.map(f=>v25Kg(rep.t.byFarm[f].kg)),v25Kg(rep.t.total)],{_total:true})],{title:'Resumo por ração'});
 const lw=W-2*M;const cols=[{h:'Data',w:62},{h:'Granja',w:72},{h:'Ração / fórmula',w:170},{h:'Qtde (kg)',w:82,align:'right',bold:true},{h:'Destino interno',w:120},{h:'Documento',w:90},{h:'Responsável',w:0}];cols[6].w=lw-cols.slice(0,6).reduce((a,c)=>a+c.w,0);
 const rows=rep.list.map(r=>Object.assign([v25BR(r.Data),r.Granja,r.Ração||'',v25Kg(v25Num(r['Quantidade (kg)'])),r['Destino interno']||'',r.Documento||'',r.Responsável||''],{_fill:r.Granja==='Lago Azul'?null:null}));
 for(const f of V25_FARMS)if(v25State.farm==='Todas'||f===v25State.farm)rows.push(Object.assign(['','Total '+f,'',v25Kg(rep.t.byFarm[f].kg),'','',''],{_total:true}));
 if(v25State.farm==='Todas')rows.push(Object.assign(['','Total geral','',v25Kg(rep.t.total),'','',''],{_total:true}));
 table(cols,rows.length?rows:[['','Nenhum lançamento no período','','','','','']],{title:'Lançamentos'});
 // Rodapé com numeração
 pages.forEach((p,i)=>{ops=p;ops.push(`${rgb('#c9d6cd')} RG 0.5 w ${M} ${M-8} m ${W-M} ${M-8} l S`);text('AGROVELYX Suínos · Stratéchne',M,M-20,7.5,false,'#7b8b81');text(`Página ${i+1} de ${pages.length}`,W-M,M-20,7.5,false,'#7b8b81','right');});
 // Montagem do arquivo
 const objs=[];const add=s=>{objs.push(s);return objs.length;};
 const cat=add(''),pagesId=add(''),f1=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'),f2=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
 const kids=[];for(const p of pages){const st=p.join('\n');const c=add(`<< /Length ${st.length} >>\nstream\n${st}\nendstream`);kids.push(add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${c} 0 R >>`));}
 objs[cat-1]=`<< /Type /Catalog /Pages ${pagesId} 0 R >>`;objs[pagesId-1]=`<< /Type /Pages /Kids [${kids.map(k=>k+' 0 R').join(' ')}] /Count ${kids.length} >>`;
 const info=add(`<< /Title ${v25PStr('Utilização de ração — '+rep.scope+' — '+rep.period)} /Producer (AGROVELYX) >>`);
 let out='%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';const xref=[];objs.forEach((o,i)=>{xref.push(out.length);out+=`${i+1} 0 obj\n${o}\nendobj\n`;});
 const xs=out.length;out+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n${xref.map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<< /Size ${objs.length+1} /Root ${cat} 0 R /Info ${info} 0 R >>\nstartxref\n${xs}\n%%EOF`;
 const u8=new Uint8Array(out.length);for(let i=0;i<out.length;i++)u8[i]=out.charCodeAt(i)&255;return new Blob([u8],{type:'application/pdf'});}

function v25Download(blob,name){const a=document.createElement('a'),u=URL.createObjectURL(blob);a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);}
function v25Export(kind){const rep=v25Report();if(!rep.list.length)return notify('Nenhum lançamento ativo com esses filtros para baixar.',true);
 if(kind==='xlsx')v25Download(v25XlsxBlob(rep),rep.file+'.xlsx');else v25Download(v25PdfBlob(rep),rep.file+'.pdf');
 notify(`${kind==='xlsx'?'Excel':'PDF'} gerado com ${rep.list.length} lançamento(s) · ${v25Kg(rep.t.total)} kg.`);}

/* ============================ Integração =========================== */
const v25OldRenderRecords=renderRecords;renderRecords=function(){if(page===V25_PAGE)return v25Page();return v25OldRenderRecords();};
document.addEventListener('click',async e=>{const b=e.target.closest('[data-v25]');if(!b)return;e.stopImmediatePropagation();const a=b.dataset.v25,id=b.dataset.id;try{switch(a){
 case 'new':v25Form();break;
 case 'edit':v25Form(id);break;
 case 'close':v25Close(b.dataset.target);break;
 case 'save':await v25Save(!!b.dataset.again,b);break;
 case 'cancel':v25CancelForm(id);break;
 case 'confirmCancel':{const m=document.querySelector('#v25-cancel-form input');if(!m.reportValidity())break;b.disabled=true;await v25SetStatus(id,'Cancelado',m.value.trim());break;}
 case 'restore':await v25SetStatus(id,'Ativo');break;
 case 'farm':v25State.farm=b.dataset.farm;render();break;
 case 'quick':{const q=b.dataset.q,t=v25Today();let from='',to='',month='';
  if(q==='today'){from=to=t;}else if(q==='7'){const d=new Date();d.setDate(d.getDate()-6);from=v25Iso(d);to=t;}else if(q==='month'){month=v25CurMonth();}else if(q==='prev'){month=v25PrevMonth();}
  if(month)({from,to}=v25MonthRange(month));Object.assign(v25State,{from,to,month});render();break;}
 case 'xlsx':v25Export('xlsx');break;
 case 'pdf':v25Export('pdf');break;
 }}catch(err){b.disabled=false;notify(err.message||String(err),true);}},true);
document.addEventListener('change',e=>{const t=e.target;if(page!==V25_PAGE)return;
 if(t.id==='v25-month'){v25State.month=t.value;if(t.value)Object.assign(v25State,v25MonthRange(t.value));render();}
 else if(t.id==='v25-from'||t.id==='v25-to'){v25State[t.id==='v25-from'?'from':'to']=t.value;v25State.month='';render();}
 else if(t.id==='v25-canceled'){v25State.showCanceled=t.checked;render();}});
let v25Typing;document.addEventListener('input',e=>{if(e.target.id!=='v25-text')return;clearTimeout(v25Typing);v25Typing=setTimeout(()=>{v25State.text=e.target.value;render();const i=document.getElementById('v25-text');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length);}},350);});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.closest?.('#v25-form')&&e.target.tagName!=='TEXTAREA'){e.preventDefault();document.querySelector('#v25-modal [data-v25="save"]:not([data-again])')?.click();}});
