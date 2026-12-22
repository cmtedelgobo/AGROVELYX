/* AGROVELYX 2.6 — RH › Escalas (5x2)
   Submenu "Escalas" no RH com:
   - Escala da semana: lista por setor, filtro por semana, setor e colaborador, Excel/CSV,
     "Ver escalas" (próximos 60 dias ou até o fim da escala) e envio pelo WhatsApp.
   - Configurador de escala: escala de cada colaborador (horário, almoço, folgas fixas ou em rodízio) e ajustes por dia.
   - Configurações de mensagens: modelo do texto do WhatsApp e o aviso IMPORTANTE.
   - Relatório de escalas: dias trabalhados, folgas, ausências e horas previstas por período (fechamento).
   Tudo fica em erp_records do tipo "Escalas" (mesma permissão de antes): não exige migração no D1. */
'use strict';

const V26_TYPE='Escalas';
const V26_PAGES=['Escala da semana','Configurador de escala','Configurações de mensagens','Relatório de escalas'];
const V26_DOW=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
const V26_DOW_FULL=['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
const V26_WEEK_ORDER=[1,2,3,4,5,6,0];
const V26_DEFAULT_TEMPLATE='{saudacao}, {colaborador}!\n\nSua escala de trabalho de {periodo} ficou definida da seguinte maneira:\n\n{dias}\n\nSua pausa para almoço será {almoco}.\n\n⚠️ IMPORTANTE: {importante}';
const V26_DEFAULT_IMPORTANT='Trocas de folga só com autorização do encarregado. Em caso de falta, avise com antecedência.';
const V26_VARS=[['{saudacao}','Bom dia / Boa tarde / Boa noite (pelo horário do envio)'],['{colaborador}','Primeiro nome'],['{nome_completo}','Nome completo'],['{periodo}','Data inicial até data final'],['{dias}','Lista: dia - horário (folgas e ausências incluídas)'],['{almoco}','Horário da pausa para almoço'],['{importante}','Texto IMPORTANTE abaixo'],['{setor}','Setor'],['{cargo}','Cargo']];
const V26_PERIODS=[['week','Semana selecionada na tela'],['7','Próximos 7 dias'],['15','Próximos 15 dias'],['30','Próximos 30 dias'],['60','Próximos 60 dias'],['custom','Escolher datas']];

/* ============================== Menu =============================== */
(function v26Menu(){const rh=MENU.find(g=>g[0]==='RH');if(!rh)return;const at=rh[2].indexOf('Escalas');
 const list=rh[2].filter(p=>p!=='Escalas'&&!V26_PAGES.includes(p));list.splice(at<0?list.length:at,0,...V26_PAGES);rh[2]=list;})();
let v26SubOpen=null;
const v26DrawNavBase=drawNav;
drawNav=function(){v26DrawNavBase();
 const sub=[...nav.querySelectorAll('.nav-sub')].find(d=>d.previousElementSibling?.dataset.expand==='RH');if(!sub)return;
 const btns=[...sub.querySelectorAll('button[data-p]')].filter(b=>V26_PAGES.includes(b.dataset.p));if(!btns.length)return;
 const open=v26SubOpen??(group==='RH'&&(V26_PAGES.includes(page)||page==='Escalas'));
 const wrap=document.createElement('div');wrap.className='v25-subgroup'+(open?' open':'');
 wrap.innerHTML=`<button type="button" class="v25-subgroup-toggle" data-v26sub="1" aria-expanded="${open}"><span>Escalas</span>${icon('chevron',13)}</button><div class="v25-subgroup-items"></div>`;
 btns[0].before(wrap);const box=wrap.querySelector('.v25-subgroup-items');for(const b of btns)box.append(b);};
document.addEventListener('click',e=>{const t=e.target.closest('[data-v26sub]');if(!t)return;e.stopPropagation();
 const w=t.closest('.v25-subgroup');v26SubOpen=!w.classList.contains('open');w.classList.toggle('open',v26SubOpen);t.setAttribute('aria-expanded',v26SubOpen);},true);

/* Telefone no cadastro do colaborador */
const v26SpecialRowsBase=specialRows;
specialRows=function(type,old={}){const h=v26SpecialRowsBase(type,old);if(type!=='Colaboradores')return h;return h+sTxt('Telefone',old.Telefone||'');};

/* ============================ Datas e horas ======================== */
const v26D=iso=>new Date(iso+'T12:00:00');
const v26Add=(iso,n)=>{const d=v26D(iso);d.setDate(d.getDate()+n);return v25Iso(d);};
const v26Mon=iso=>{const d=v26D(iso);return v26Add(iso,-((d.getDay()+6)%7));};
const v26Dow=iso=>v26D(iso).getDay();
const v26Days=(from,to)=>{const out=[];if(!from||!to||to<from)return out;for(let d=from;d<=to&&out.length<400;d=v26Add(d,1))out.push(d);return out;};
const v26DM=iso=>iso?iso.slice(8,10)+'/'+iso.slice(5,7):'';
const v26Min=t=>{const m=/^(\d{1,2}):(\d{2})/.exec(String(t||''));return m?Number(m[1])*60+Number(m[2]):null;};
const v26Span=(a,b)=>{const x=v26Min(a),y=v26Min(b);if(x===null||y===null)return 0;return y>=x?y-x:y+1440-x;};
const v26H=min=>{const h=Math.floor(min/60),m=Math.round(min%60);return `${h}h${m?String(m).padStart(2,'0'):''}`;};
const v26HDec=min=>Math.round(min/60*100)/100;

/* ============================== Dados ============================== */
const v26All=()=>data.records[V26_TYPE]||[];
const v26Staff=()=>(data.records['Colaboradores']||[]).filter(x=>x&&x['Nome completo']&&!['Inativo','Desligado'].includes(x.Situação)).sort((a,b)=>String(a['Nome completo']).localeCompare(String(b['Nome completo']),'pt-BR'));
const v26Sector=e=>String(e?.['Setor principal']||'').trim()||'Sem setor';
const v26Sectors=()=>[...new Set(v26Staff().map(v26Sector))].sort((a,b)=>a==='Sem setor'?1:b==='Sem setor'?-1:a.localeCompare(b,'pt-BR'));
const v26Patterns=(withRemoved=false)=>v26All().filter(r=>r._tipo==='Padrão'&&(withRemoved||r.Situação!=='Removida'));
const v26Adjusts=(withRemoved=false)=>v26All().filter(r=>!r._tipo&&r['Data da escala']&&(withRemoved||!['Cancelada','Removida'].includes(r.Situação)));
const v26Config=()=>v26All().find(r=>r._tipo==='Configuração')||{};
const v26Emp=id=>(data.records['Colaboradores']||[]).find(x=>x._id===id);
const v26Same=(r,emp)=>r['Colaborador ID']?r['Colaborador ID']===emp._id:v25N(r.Colaborador)===v25N(emp['Nome completo']);
const v26First=n=>String(n||'').trim().split(/\s+/)[0]||'';
function v26PatternAt(emp,iso){let best=null;for(const p of v26Patterns()){if(!v26Same(p,emp))continue;if(p.Início&&p.Início>iso)continue;if(p.Término&&p.Término<iso)continue;if(!best||String(p.Início||'')>String(best.Início||''))best=p;}return best;}
function v26CurrentPattern(emp){const t=v25Today();return v26PatternAt(emp,t)||v26Patterns().filter(p=>v26Same(p,emp)&&(!p.Término||p.Término>=t)).sort((a,b)=>String(a.Início).localeCompare(String(b.Início)))[0]||null;}
function v26OffDays(p,iso){if(p.Modo==='Ciclo'&&Array.isArray(p.Ciclo)&&p.Ciclo.length){const L=p.Ciclo.length,w=Math.round((v26D(v26Mon(iso))-v26D(v26Mon(p.Início||iso)))/(7*864e5));return (p.Ciclo[((w%L)+L)%L]||[]).map(Number);}
 if(p.Modo==='12x36'){const n=Math.round((v26D(iso)-v26D(p.Início||iso))/864e5);return ((n%2)+2)%2===1?[v26Dow(iso)]:[];}
 const base=(p.Folgas||[]).map(Number);if(p.Modo!=='Rodízio')return base;
 const w=Math.round((v26D(v26Mon(iso))-v26D(v26Mon(p.Início||iso)))/(7*864e5));return base.map(d=>(((d+w)%7)+7)%7);}
const v26FolgaTxt=p=>{if(p.Modo==='Ciclo'&&Array.isArray(p.Ciclo))return `Rodízio de ${p.Ciclo.length} semanas: `+p.Ciclo.map((w,i)=>`S${i+1} ${w.map(d=>V26_DOW[d]).join('+')}`).join(' · ');if(p.Modo==='12x36')return '12x36 (trabalha um dia, folga o outro)';const f=(p.Folgas||[]).map(Number);const n=f.map(d=>V26_DOW[d]).join(' e ');return p.Modo==='Rodízio'?`Rodízio (começa em ${n}, anda 1 dia por semana)`:`Fixas: ${n}`;};
/* Situação do colaborador em um dia: ausência > ajuste do dia > escala cadastrada */
function v26Day(emp,iso){
 for(const a of (data.records['Férias e ausências']||[])){if(a.Situação==='Rejeitada'||!a['Data inicial'])continue;if(!v26Same(a,emp))continue;if(a['Data inicial']<=iso&&(a['Data final']||a['Data inicial'])>=iso)return {kind:'aus',label:a.Tipo||'Ausência',min:0};}
 const p=v26PatternAt(emp,iso);
 const adj=v26Adjusts().filter(r=>r['Data da escala']===iso&&v26Same(r,emp)).sort((a,b)=>String(b._updated||'').localeCompare(String(a._updated||'')))[0];
 if(adj){const tipo=adj['Tipo de ajuste']||'';const txt=String(adj['Turno / horário']||'');
  if(adj.Situação==='Ausência'||tipo==='Ausência')return {kind:'aus',label:'Ausência',min:0,adj};
  if(tipo==='Folga'||/folga/i.test(txt))return {kind:'off',label:'Folga',min:0,adj};
  let ini=adj.Entrada,fim=adj.Saída;if(!ini||!fim){const m=txt.match(/(\d{1,2}:\d{2})\D+(\d{1,2}:\d{2})/);if(m){ini=m[1];fim=m[2];}}
  const ai=adj['Almoço início']||p?.['Almoço início']||'',af=adj['Almoço fim']||p?.['Almoço fim']||'';
  if(ini&&fim)return {kind:'work',ini,fim,ai,af,label:`${ini} às ${fim}`,min:Math.max(0,v26Span(ini,fim)-v26Span(ai,af)),adj};
  return {kind:'work',label:txt||'Trabalho',min:0,adj};}
 if(!p)return {kind:'none',label:'Sem escala',min:0};
 if(v26OffDays(p,iso).includes(v26Dow(iso)))return {kind:'off',label:'Folga',min:0,p};
 return {kind:'work',ini:p.Entrada,fim:p.Saída,ai:p['Almoço início'],af:p['Almoço fim'],label:`${p.Entrada} às ${p.Saída}`,min:Math.max(0,v26Span(p.Entrada,p.Saída)-v26Span(p['Almoço início'],p['Almoço fim'])),p};}
function v26Cell(d){if(d.kind==='work')return `<span class="v26-work">${esc(d.ini&&d.fim?`${d.ini}–${d.fim}`:d.label)}</span>${d.adj?'<small class="v26-adj">ajuste</small>':''}`;
 if(d.kind==='off')return `<span class="v26-off">Folga</span>${d.adj?'<small class="v26-adj">ajuste</small>':''}`;
 if(d.kind==='aus')return `<span class="v26-aus">${esc(d.label)}</span>`;return '<span class="v26-none">—</span>';}
function v26DayTxt(d){if(d.kind==='work')return d.ini&&d.fim?`${d.ini} às ${d.fim}`:d.label;if(d.kind==='off')return 'FOLGA';if(d.kind==='aus')return d.label.toUpperCase();return 'sem escala definida';}

/* ============================ Gravação ============================= */
async function v26Put(rec){await api('/api/records',{method:'POST',body:JSON.stringify({id:rec._id,type:V26_TYPE,value:rec})});data.records[V26_TYPE]??=[];const l=data.records[V26_TYPE];const i=l.findIndex(x=>x._id===rec._id);if(i>=0)l[i]=rec;else l.unshift(rec);return rec;}
const v26Stamp=(old={})=>{const now=new Date().toISOString();return {_id:old._id||crypto.randomUUID(),_created:old._created||now,_updated:now};};
function v26Wide(id){document.querySelector(`#${id} .editor-modal`)?.classList.add('v231-wide');}

/* ========================= Estado das telas ======================== */
const v26S={week:v26Mon(v25Today()),to:'',sector:'Todos',text:''};
/* período escolhido: de v26S.week até v26S.to (padrão: a semana) */
const v26Range=()=>{const a=v26S.week,b=v26S.to&&v26S.to>=a?v26S.to:v26Add(a,6);return [a,b>v26Add(a,61)?v26Add(a,61):b];};
const v26R={...v25MonthRange(v25CurMonth()),month:v25CurMonth(),sector:'Todos',text:''};
const v26C={sector:'Todos',text:'',removed:false};
function v26Visible(sector,text){const q=v25N(text);return v26Staff().filter(e=>(sector==='Todos'||v26Sector(e)===sector)&&(!q||v25N(e['Nome completo']+' '+(e.Cargo||'')).includes(q)));}
function v26SectorTabs(cur,attr){return `<div class="v24-tabs">${['Todos',...v26Sectors()].map(s=>`<button type="button" class="${cur===s?'active':''}" data-v26="${attr}" data-sector="${esc(s)}">${s==='Todos'?'Todos os setores':esc(s)}</button>`).join('')}</div>`;}

/* ===================== Tela 1 — Escala da semana =================== */
function v26WeekPage(){const s=v26S,[rA,rB]=v26Range(),days=v26Days(rA,rB),nd=days.length,staff=v26Visible(s.sector,s.text);
 const sectors=[...new Set(staff.map(v26Sector))].sort((a,b)=>a==='Sem setor'?1:b==='Sem setor'?-1:a.localeCompare(b,'pt-BR'));
 const all=v26Staff(),noPat=all.filter(e=>!v26CurrentPattern(e)).length;
 content.innerHTML=shellHero('Escala da semana','Escala 5x2 por setor: cada colaborador trabalha 5 dias e folga 2. Filtre a semana, busque o colaborador, veja os próximos 60 dias e envie pelo WhatsApp.','RH / Escalas')+
 `<div class="v231-toolbar"><button type="button" class="primary-button" data-v26="autoOpen">⚙ Gerar escala automática</button><button type="button" class="secondary-button" data-v26="pattern">+ Definir escala</button><button type="button" class="secondary-button" data-v26="import">Importar colaboradores (Excel/CSV)</button><button type="button" class="secondary-button" data-v26="weekXlsx">Baixar Excel</button><button type="button" class="secondary-button" data-v26="weekCsv">Baixar CSV</button></div>
 ${!all.length?'<div class="notice">Nenhum colaborador cadastrado ainda. Use <b>Importar colaboradores</b> (planilha com Nome, Cargo, Setor e Telefone) ou cadastre em RH › Colaboradores.</div>':noPat?`<div class="notice">${noPat} colaborador(es) sem escala definida. <button type="button" class="table-action" data-v26="goto" data-page="Configurador de escala">Ver quem falta</button></div>`:''}
 <section class="panel v25-filters">
  <div class="v26-weeknav"><button type="button" class="secondary-button" data-v26="week" data-n="-1">◀ Anterior</button><label class="field"><span>De</span><input type="date" id="v26-week" value="${esc(rA)}"></label><label class="field"><span>Até</span><input type="date" id="v26-to" value="${esc(rB)}" min="${esc(rA)}"></label><button type="button" class="secondary-button" data-v26="week" data-n="1">Próximo ▶</button><button type="button" class="secondary-button" data-v26="week" data-n="0">Esta semana</button><button type="button" class="secondary-button" data-v26="week" data-n="next">Próxima semana</button><strong class="v26-weeklabel">${v25BR(rA)} a ${v25BR(rB)} · ${nd} dia(s)</strong></div>
  ${v26SectorTabs(s.sector,'sector')}
  <label class="field"><span>Buscar colaborador</span><input type="search" id="v26-text" value="${esc(s.text)}" placeholder="Nome ou cargo"></label>
 </section>
 ${sectors.map(sec=>{const people=staff.filter(e=>v26Sector(e)===sec);const grid=people.map(e=>days.map(d=>v26WeekDay(e,d)));
  const working=days.map((d,i)=>grid.filter(g=>g[i].kind==='work').length);
  return `<section class="panel"><div class="v26-sec-head"><h3>${esc(sec)} · ${people.length} colaborador(es)</h3><span class="v26-sec-btns"><button type="button" class="secondary-button" data-v26="printSector" data-sector="${esc(sec)}">Imprimir escala e termo de adesão</button><button type="button" class="secondary-button" data-v26="bulk" data-sector="${esc(sec)}">Escala do setor (distribuir folgas)</button></span></div>
  <div class="table-scroll"><table class="data-table v26-week"><thead><tr><th>Colaborador</th>${days.map(d=>`<th class="${v26Dow(d)===0?'v26-sun':''}">${V26_DOW[v26Dow(d)]}<small>${v26DM(d)}</small></th>`).join('')}<th>Horas</th><th>Ações</th></tr></thead><tbody>
  ${people.map((e,i)=>{const p=v26CurrentPattern(e);const min=grid[i].reduce((a,x)=>a+x.min,0);return `<tr><td><b>${esc(e['Nome completo'])}</b><small>${esc(e.Cargo||'Sem cargo')}</small></td>${grid[i].map(x=>`<td class="v26-c${x.afast?' v26-c-afast':''}" ${x.afast?`title="${esc(x.label)}"`:''}>${v26Cell(x)}</td>`).join('')}<td class="v25-num">${min?v26H(min):'—'}</td>
   <td class="v25-nw"><button type="button" class="table-action" data-v26="view" data-id="${esc(e._id)}">Ver escalas</button> <button type="button" class="table-action v26-wa" data-v26="wa" data-id="${esc(e._id)}">WhatsApp</button> <button type="button" class="table-action" data-v26="pattern" data-emp="${esc(e._id)}" data-id="${esc(p?._id||'')}">${p?'Editar escala':'Definir escala'}</button></td></tr>`;}).join('')}
  </tbody><tfoot><tr><th>Trabalhando</th>${working.map(n=>`<th class="${n===0&&people.length?'v26-zero':''}">${n}</th>`).join('')}<th></th><th></th></tr></tfoot></table></div></section>`;}).join('')||`<section class="panel"><p class="muted">${all.length?'Nenhum colaborador com esses filtros.':'Sem colaboradores.'}</p></section>`}`;}

/* 3.0.2: na Escala da semana, afastados em vermelho — quem está com Situação "Afastado" no cadastro
   e os dias de atestado, afastamento ou licença lançados em Férias e ausências. Não contam em "Trabalhando". */
const V26_AFAST_RE=/afast|atestad|licen/i;
function v26WeekDay(e,d){const x=v26Day(e,d);if(x.kind==='aus'&&V26_AFAST_RE.test(x.label))return {...x,afast:true};
 if(e.Situação==='Afastado'&&x.kind!=='aus')return {kind:'aus',label:'Afastado'+(e['Situação na folha']?': '+e['Situação na folha']:''),min:0,afast:true};return x;}
document.head.insertAdjacentHTML('beforeend','<style>.v26-week td.v26-c-afast{background:#fbd5d5}.v26-week td.v26-c-afast .v26-aus{background:#dc2626;color:#fff}</style>');

/* ===================== Tela 2 — Configurador de escala ================= */
function v26ListPage(){const c=v26C,q=v25N(c.text);
 const match=r=>{const e=v26Emp(r['Colaborador ID']);const sec=e?v26Sector(e):(r.Setor||'Sem setor');if(c.sector!=='Todos'&&sec!==c.sector)return false;if(q&&!v25N((r.Colaborador||'')+' '+(e?.Cargo||'')).includes(q))return false;return true;};
 const pats=v26Patterns(c.removed).filter(match).sort((a,b)=>String(a.Colaborador).localeCompare(String(b.Colaborador),'pt-BR')||String(b.Início).localeCompare(String(a.Início)));
 const adjs=v26Adjusts(c.removed).filter(match).sort((a,b)=>String(b['Data da escala']).localeCompare(String(a['Data da escala'])));
 const missing=v26Visible(c.sector,c.text).filter(e=>!v26CurrentPattern(e));
 const t=v25Today();
 content.innerHTML=shellHero('Configurador de escala','Escala de cada colaborador (horário, almoço e folgas) e os ajustes de dias específicos. Edite ou remova quando precisar.','RH / Escalas')+
 `<div class="v231-toolbar"><button type="button" class="primary-button" data-v26="autoOpen">⚙ Gerar escala automática</button><button type="button" class="secondary-button" data-v26="pattern">+ Definir escala</button><button type="button" class="secondary-button" data-v26="adjust">+ Ajuste de dia (troca, folga extra, falta)</button></div>
 <section class="panel v25-filters">${v26SectorTabs(c.sector,'csector')}<div class="v25-filter-grid"><label class="field"><span>Buscar colaborador</span><input type="search" id="v26-ctext" value="${esc(c.text)}" placeholder="Nome ou cargo"></label><label class="v25-check"><input type="checkbox" id="v26-removed" ${c.removed?'checked':''}> Mostrar removidas</label></div></section>
 ${(()=>{const secs=[...new Set(v26Visible(c.sector,c.text).map(v26Sector))].sort((a,b)=>a==='Sem setor'?1:b==='Sem setor'?-1:a.localeCompare(b,'pt-BR'));if(!secs.length)return '';
  return `<section class="panel"><h3>Setores (${secs.length})</h3><div class="table-scroll"><table class="data-table v26-sectbl"><thead><tr><th>Setor</th><th>Pessoas</th><th>Com escala</th><th>Horário</th><th></th></tr></thead><tbody>${secs.map(sec=>{const ppl=v26Staff().filter(e=>v26Sector(e)===sec);const withP=ppl.filter(e=>v26CurrentPattern(e));const hs=[...new Set(withP.map(e=>{const p=v26CurrentPattern(e);return p.Modo==='12x36'?'12x36':`${p.Entrada}–${p.Saída}`;}))];
   return `<tr><td><b>${esc(sec)}</b></td><td>${ppl.length}</td><td>${withP.length===ppl.length?withP.length:`<span class="v26-aus">${withP.length}</span>`}</td><td>${esc(hs.slice(0,3).join(' · ')||'—')}</td><td class="v25-nw"><button type="button" class="table-action" data-v26="bulk" data-sector="${esc(sec)}">✎ Editar</button> <button type="button" class="table-action" data-v26="viewSector" data-sector="${esc(sec)}">👁 Ver</button> <button type="button" class="table-action" data-v26="printSector" data-sector="${esc(sec)}">🖨 Imprimir</button></td></tr>`;}).join('')}</tbody></table></div></section>`;})()}
 ${missing.length?`<section class="panel"><h3>Sem escala definida (${missing.length})</h3><div class="v26-chips">${missing.map(e=>`<button type="button" class="table-action" data-v26="pattern" data-emp="${esc(e._id)}">${esc(e['Nome completo'])} · ${esc(v26Sector(e))}</button>`).join('')}</div></section>`:''}
 <section class="panel"><h3>Escalas (${pats.length})</h3><div class="table-scroll"><table class="data-table"><thead><tr><th>Colaborador</th><th>Setor</th><th>Vigência</th><th>Horário</th><th>Almoço</th><th>Folgas</th><th>Situação</th><th>Ações</th></tr></thead><tbody>
 ${pats.map(p=>{const e=v26Emp(p['Colaborador ID']);const rem=p.Situação==='Removida';const st=rem?'Removida':p.Término&&p.Término<t?'Encerrada':p.Início>t?'Futura':'Em vigor';
  return `<tr class="${rem?'v25-canceled':''}"><td><b>${esc(p.Colaborador)}</b></td><td>${esc(e?v26Sector(e):p.Setor||'')}</td><td class="v25-nw">${v25BR(p.Início)} ${p.Término?'até '+v25BR(p.Término):'· sem data final'}</td><td class="v25-nw">${esc(p.Entrada)} às ${esc(p.Saída)}</td><td class="v25-nw">${p['Almoço início']?esc(p['Almoço início'])+' às '+esc(p['Almoço fim']):'—'}</td><td>${esc(v26FolgaTxt(p))}</td><td>${st}</td>
  <td class="v25-nw">${rem?`<button type="button" class="table-action" data-v26="restore" data-id="${esc(p._id)}">Reativar</button>`:`<button type="button" class="table-action" data-v26="pattern" data-id="${esc(p._id)}" data-emp="${esc(p['Colaborador ID']||'')}">Editar</button> <button type="button" class="table-action" data-v26="remove" data-id="${esc(p._id)}">Remover</button>`}</td></tr>`;}).join('')||'<tr><td colspan="8">Nenhuma escala com esses filtros.</td></tr>'}
 </tbody></table></div></section>
 <section class="panel"><h3>Ajustes por dia (${adjs.length})</h3><p class="muted">Um ajuste vale só para aquele dia e tem prioridade sobre a escala (ex.: troca de folga, hora diferente, falta). Férias e atestados lançados em RH › Férias e ausências também aparecem na escala.</p><div class="table-scroll"><table class="data-table"><thead><tr><th>Data</th><th>Colaborador</th><th>Tipo</th><th>Horário</th><th>Observações</th><th>Ações</th></tr></thead><tbody>
 ${adjs.map(r=>{const rem=['Cancelada','Removida'].includes(r.Situação);return `<tr class="${rem?'v25-canceled':''}"><td class="v25-nw">${v25BR(r['Data da escala'])} ${V26_DOW[v26Dow(r['Data da escala'])]}</td><td>${esc(r.Colaborador)}</td><td>${esc(r['Tipo de ajuste']||(r.Situação==='Ausência'?'Ausência':/folga/i.test(r['Turno / horário']||'')?'Folga':'Trabalho'))}</td><td>${esc(r['Turno / horário']||'')}</td><td>${esc(r.Observações||'')}</td>
  <td class="v25-nw">${rem?`<button type="button" class="table-action" data-v26="restoreAdj" data-id="${esc(r._id)}">Reativar</button>`:`<button type="button" class="table-action" data-v26="adjust" data-id="${esc(r._id)}">Editar</button> <button type="button" class="table-action" data-v26="removeAdj" data-id="${esc(r._id)}">Remover</button>`}</td></tr>`;}).join('')||'<tr><td colspan="6">Nenhum ajuste.</td></tr>'}
 </tbody></table></div></section>`;}

/* ================= Tela 3 — Configurações de mensagens ============== */
function v26ConfigPage(){const cfg=v26Config();const tpl=cfg['Modelo da mensagem']||V26_DEFAULT_TEMPLATE;const imp=cfg['Texto importante']??V26_DEFAULT_IMPORTANT;const per=cfg['Período padrão']||'week';
 const sample=v26Staff().find(e=>v26CurrentPattern(e))||v26Staff()[0];
 content.innerHTML=shellHero('Configurações de mensagens','Texto enviado pelo WhatsApp junto com a escala. O gestor edita aqui e vale para todos os envios.','RH / Escalas')+
 `<section class="panel"><form id="v26-cfg" class="v26-cfg">
  <label class="field"><span>⚠️ Texto IMPORTANTE</span><textarea name="Texto importante" rows="3" maxlength="800">${esc(imp)}</textarea></label>
  <label class="field"><span>Modelo da mensagem</span><textarea name="Modelo da mensagem" rows="11" maxlength="3000">${esc(tpl)}</textarea></label>
  <div class="v26-vars"><span>Campos automáticos (clique para inserir):</span>${V26_VARS.map(([k,d])=>`<button type="button" class="table-action" data-v26="var" data-var="${esc(k)}" title="${esc(d)}">${esc(k)}</button>`).join('')}</div>
  <label class="field"><span>Período padrão ao enviar</span><select name="Período padrão">${V26_PERIODS.filter(p=>p[0]!=='custom').map(([k,l])=>`<option value="${k}" ${per===k?'selected':''}>${esc(l)}</option>`).join('')}</select></label>
 </form>
 <div class="v231-toolbar"><button type="button" class="primary-button" data-v26="saveCfg">Salvar configurações</button><button type="button" class="secondary-button" data-v26="resetCfg">Restaurar modelo padrão</button></div>
 ${cfg._updated?`<p class="muted">Última alteração: ${esc(new Date(cfg._updated).toLocaleString('pt-BR'))}${cfg['Alterado por']?' por '+esc(cfg['Alterado por']):''}</p>`:''}</section>
 <section class="panel"><h3>Prévia${sample?' — '+esc(sample['Nome completo']):''}</h3><pre class="v26-preview" id="v26-preview">${esc(sample?v26Message(sample,v26Mon(v25Today()),v26Add(v26Mon(v25Today()),6),{tpl,imp}):'Cadastre colaboradores para ver a prévia.')}</pre></section>`;}
function v26PreviewCfg(){const f=document.getElementById('v26-cfg'),o=document.getElementById('v26-preview');if(!f||!o)return;const sample=v26Staff().find(e=>v26CurrentPattern(e))||v26Staff()[0];if(!sample)return;
 o.textContent=v26Message(sample,v26Mon(v25Today()),v26Add(v26Mon(v25Today()),6),{tpl:f.elements['Modelo da mensagem'].value,imp:f.elements['Texto importante'].value});}

/* ==================== Tela 4 — Relatório de escalas ================= */
function v26ReportData(){const r=v26R,days=v26Days(r.from,r.to),staff=v26Visible(r.sector,r.text);
 const rows=staff.map(e=>{const list=days.map(d=>({d,x:v26Day(e,d)}));const c=k=>list.filter(y=>y.x.kind===k).length;
  return {e,list,work:c('work'),off:c('off'),aus:c('aus'),none:c('none'),sun:list.filter(y=>y.x.kind==='work'&&v26Dow(y.d)===0).length,min:list.reduce((a,y)=>a+y.x.min,0),adj:list.filter(y=>y.x.adj).length};});
 return {days,rows};}
function v26ReportPage(){const r=v26R,{days,rows}=v26ReportData();
 const monthOpts=(()=>{const out=[];const d=new Date();d.setDate(1);d.setMonth(d.getMonth()+1);for(let i=0;i<15;i++){out.push(v25Iso(d).slice(0,7));d.setMonth(d.getMonth()-1);}if(r.month&&!out.includes(r.month))out.unshift(r.month);return out;})();
 const T=k=>rows.reduce((a,x)=>a+x[k],0);
 content.innerHTML=shellHero('Relatório de escalas','Dias de trabalho, folgas, ausências, domingos trabalhados e horas previstas por colaborador, para conferir com o fechamento.','RH / Escalas')+
 `<div class="v231-toolbar"><button type="button" class="secondary-button" data-v26="repXlsx">Baixar Excel (resumo + dia a dia)</button><button type="button" class="secondary-button" data-v26="repCsv">Baixar CSV (resumo)</button><button type="button" class="secondary-button" data-v26="repCsvDays">Baixar CSV (dia a dia)</button></div>
 <section class="panel v25-filters">${v26SectorTabs(r.sector,'rsector')}
  <div class="v25-filter-grid"><label class="field"><span>Mês de fechamento</span><select id="v26-rmonth"><option value="">Período livre</option>${monthOpts.map(m=>`<option value="${m}" ${r.month===m?'selected':''}>${esc(v25MonthName(m))}</option>`).join('')}</select></label>
  <label class="field"><span>De</span><input type="date" id="v26-rfrom" value="${esc(r.from)}"></label><label class="field"><span>Até</span><input type="date" id="v26-rto" value="${esc(r.to)}"></label>
  <label class="field"><span>Buscar colaborador</span><input type="search" id="v26-rtext" value="${esc(r.text)}" placeholder="Nome ou cargo"></label></div></section>
 <div class="module-metrics"><div class="module-metric"><small>Colaboradores</small><strong>${rows.length}</strong><span>${days.length} dia(s) no período</span></div><div class="module-metric"><small>Dias de trabalho</small><strong>${T('work')}</strong><span>${T('off')} folgas</span></div><div class="module-metric"><small>Horas previstas</small><strong>${v26H(T('min'))}</strong><span>já descontado o almoço</span></div><div class="module-metric"><small>Ausências / férias</small><strong>${T('aus')}</strong><span>${T('none')} dia(s) sem escala</span></div></div>
 <section class="panel"><h3>Resumo por colaborador · ${v25BR(r.from)} a ${v25BR(r.to)}</h3><div class="table-scroll"><table class="data-table"><thead><tr><th>Colaborador</th><th>Setor</th><th>Cargo</th><th class="v25-num">Dias trabalho</th><th class="v25-num">Folgas</th><th class="v25-num">Domingos trab.</th><th class="v25-num">Ausências/férias</th><th class="v25-num">Sem escala</th><th class="v25-num">Ajustes</th><th class="v25-num">Horas previstas</th><th></th></tr></thead><tbody>
 ${rows.map(x=>`<tr><td><b>${esc(x.e['Nome completo'])}</b></td><td>${esc(v26Sector(x.e))}</td><td>${esc(x.e.Cargo||'')}</td><td class="v25-num">${x.work}</td><td class="v25-num">${x.off}</td><td class="v25-num">${x.sun}</td><td class="v25-num">${x.aus}</td><td class="v25-num ${x.none?'v26-warn':''}">${x.none}</td><td class="v25-num">${x.adj}</td><td class="v25-num"><b>${v26H(x.min)}</b></td><td><button type="button" class="table-action" data-v26="viewRange" data-id="${esc(x.e._id)}">Dia a dia</button></td></tr>`).join('')||'<tr><td colspan="11">Nenhum colaborador com esses filtros.</td></tr>'}
 </tbody>${rows.length?`<tfoot><tr><th colspan="3">Total (${rows.length})</th><th class="v25-num">${T('work')}</th><th class="v25-num">${T('off')}</th><th class="v25-num">${T('sun')}</th><th class="v25-num">${T('aus')}</th><th class="v25-num">${T('none')}</th><th class="v25-num">${T('adj')}</th><th class="v25-num">${v26H(T('min'))}</th><th></th></tr></tfoot>`:''}</table></div></section>`;}

/* ===================== Ver escalas (60 dias) ======================= */
function v26ViewRange(emp,from,to,title){const days=v26Days(from,to);const list=days.map(d=>({d,x:v26Day(emp,d)}));const min=list.reduce((a,y)=>a+y.x.min,0);
 v25Modal('v26-view',title,`<p><b>${esc(emp['Nome completo'])}</b> · ${esc(emp.Cargo||'')} · ${esc(v26Sector(emp))}<br><span class="muted">${v25BR(from)} a ${v25BR(to)} · ${list.filter(y=>y.x.kind==='work').length} dias de trabalho · ${list.filter(y=>y.x.kind==='off').length} folgas · ${v26H(min)} previstas</span></p>
 <div class="table-scroll v26-scroll"><table class="data-table"><thead><tr><th>Data</th><th>Dia</th><th>Escala</th><th>Almoço</th></tr></thead><tbody>${list.map(({d,x})=>`<tr class="${v26Dow(d)===1&&d!==from?'v26-newweek':''}"><td class="v25-nw">${v25BR(d)}</td><td>${V26_DOW_FULL[v26Dow(d)]}</td><td>${v26Cell(x)}</td><td>${x.kind==='work'&&x.ai?esc(x.ai)+' às '+esc(x.af):''}</td></tr>`).join('')||'<tr><td colspan="4">Sem dias no período.</td></tr>'}</tbody></table></div>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="v26-view">Fechar</button><button type="button" class="secondary-button" data-v26="printOne" data-id="${esc(emp._id)}" data-from="${from}" data-to="${to}">Imprimir / PDF</button><button type="button" class="primary-button v26-wa" data-v26="wa" data-id="${esc(emp._id)}" data-from="${from}" data-to="${to}">Enviar este período no WhatsApp</button>`);}
function v26View(id){const e=v26Emp(id);if(!e)return;const t=v25Today();let to=v26Add(t,59);
 const ends=v26Patterns().filter(p=>v26Same(p,e)&&p.Término&&p.Término>=t).map(p=>p.Término);const open=v26Patterns().some(p=>v26Same(p,e)&&!p.Término);
 if(!open&&ends.length){const last=ends.sort().pop();if(last<to)to=last;}
 v26ViewRange(e,t,to,'Escala dos próximos '+(to===v26Add(t,59)?'60 dias':'dias (até o fim da escala)'));}

/* ============================ WhatsApp ============================= */
function v26Greet(){const h=new Date().getHours();return h<12?'Bom dia':h<18?'Boa tarde':'Boa noite';}
function v26Message(emp,from,to,o={}){const cfg=v26Config();const tpl=o.tpl??(cfg['Modelo da mensagem']||V26_DEFAULT_TEMPLATE);const imp=o.imp??(cfg['Texto importante']??V26_DEFAULT_IMPORTANT);
 const list=v26Days(from,to).map(d=>({d,x:v26Day(emp,d)}));
 const lines=list.map(({d,x})=>`${V26_DOW[v26Dow(d)]} ${v26DM(d)} - ${v26DayTxt(x)}`).join('\n');
 const lunch=new Map();for(const {x} of list)if(x.kind==='work'&&x.ai&&x.af){const k=`das ${x.ai} às ${x.af}`;lunch.set(k,(lunch.get(k)||0)+1);}
 const almoco=[...lunch.entries()].sort((a,b)=>b[1]-a[1])[0]?.[0]||'conforme orientação do encarregado';
 const map={'{saudacao}':v26Greet(),'{colaborador}':v26First(emp['Nome completo']),'{nome_completo}':emp['Nome completo']||'','{periodo}':`${v25BR(from)} até ${v25BR(to)}`,'{dias}':lines,'{almoco}':almoco,'{importante}':imp,'{setor}':v26Sector(emp),'{cargo}':emp.Cargo||''};
 let out=tpl;for(const [k,v] of Object.entries(map))out=out.split(k).join(v);
 if(!String(imp).trim())out=out.replace(/\n*⚠️\s*IMPORTANTE:?\s*$/,'');return out.trim();}
function v26Phone(t){let d=String(t||'').replace(/\D/g,'');if(!d)return '';d=d.replace(/^0+/,'');if(d.length===10||d.length===11)d='55'+d;return d;}
function v26WaPeriod(kind,from,to){const t=v25Today();if(kind==='week')return v26Range();if(kind==='custom')return [from||t,to||v26Add(t,6)];const n=Number(kind)||7;return [t,v26Add(t,n-1)];}
function v26Wa(id,from,to){const e=v26Emp(id);if(!e)return;v25Close('v26-view');
 const kind=from&&to?'custom':(v26Config()['Período padrão']||'week');const [f,t]=v26WaPeriod(kind,from,to);
 v25Modal('v26-wa','Enviar escala pelo WhatsApp',`<form id="v26-wa-form" class="form-grid" data-id="${esc(id)}">
  <label class="field"><span>Período</span><select name="kind">${V26_PERIODS.map(([k,l])=>`<option value="${k}" ${kind===k?'selected':''}>${esc(l)}</option>`).join('')}</select></label>
  <label class="field"><span>De</span><input type="date" name="from" value="${f}"></label><label class="field"><span>Até</span><input type="date" name="to" value="${t}"></label>
  <label class="field"><span>WhatsApp do colaborador</span><input name="phone" value="${esc(e.Telefone||'')}" placeholder="(41) 99999-9999" inputmode="tel"></label>
  <label class="field v25-wide"><span>Mensagem (pode ajustar antes de enviar)</span><textarea name="msg" rows="14">${esc(v26Message(e,f,t))}</textarea></label>
  <p class="muted v25-wide">${e.Telefone?'Abre o WhatsApp direto na conversa do colaborador.':'Sem telefone cadastrado: o WhatsApp abre para você escolher o contato.'} O telefone digitado aqui fica salvo no cadastro.</p></form>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="v26-wa">Cancelar</button><button type="button" class="secondary-button" data-v26="waCopy">Copiar mensagem</button><button type="button" class="primary-button v26-wa" data-v26="waSend">Abrir WhatsApp</button>`);v26Wide('v26-wa');}
function v26WaRefresh(changed){const f=document.getElementById('v26-wa-form');if(!f)return;const e=v26Emp(f.dataset.id);if(!e)return;
 if(changed==='kind'&&f.elements.kind.value!=='custom'){const [a,b]=v26WaPeriod(f.elements.kind.value);f.elements.from.value=a;f.elements.to.value=b;}
 if(changed==='from'||changed==='to')f.elements.kind.value='custom';
 if(f.elements.to.value<f.elements.from.value)return notify('A data final precisa ser depois da inicial.',true);
 if(v26Days(f.elements.from.value,f.elements.to.value).length>62)notify('Período longo: a mensagem pode ficar grande para o WhatsApp.');
 f.elements.msg.value=v26Message(e,f.elements.from.value,f.elements.to.value);}
async function v26WaSend(){const f=document.getElementById('v26-wa-form');if(!f)return;const e=v26Emp(f.dataset.id);const msg=f.elements.msg.value.trim();if(!msg)return notify('Mensagem vazia.',true);
 const phone=v26Phone(f.elements.phone.value);const mobile=/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
 const url=mobile?`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`:`https://web.whatsapp.com/send?${phone?'phone='+phone+'&':''}text=${encodeURIComponent(msg)}`;
 const w=window.open(url,'_blank');if(!w)return notify('Permita a abertura de janelas para abrir o WhatsApp.',true);
 v25Close('v26-wa');notify(`WhatsApp aberto com a escala de ${v26First(e?.['Nome completo'])}. Confira e clique em enviar lá.`);
 if(e&&f.elements.phone.value.trim()&&f.elements.phone.value.trim()!==(e.Telefone||'')){try{await storeSpecial('Colaboradores',{Telefone:f.elements.phone.value.trim()},e._id,e);}catch(err){notify('Telefone não foi salvo no cadastro: '+err.message,true);}}}

/* ===================== Definir / editar escala ===================== */
const v26DowSel=(name,val)=>`<select name="${name}" required>${V26_WEEK_ORDER.map(d=>`<option value="${d}" ${String(val)===String(d)?'selected':''}>${V26_DOW_FULL[d]}</option>`).join('')}</select>`;
function v26PatternForm(id='',empId=''){const p=v26Patterns(true).find(x=>x._id===id)||{};const eid=p['Colaborador ID']||empId;const f=p.Folgas||[6,0];
 const staff=v26Staff();
 v25Modal('v26-pat',id?'Editar escala':'Definir escala',`<form id="v26-pat-form" class="form-grid" data-id="${esc(id)}">
  <label class="field v25-wide"><span>Colaborador *</span><select name="emp" required ${id?'disabled':''}><option value="">Selecione</option>${staff.map(e=>`<option value="${esc(e._id)}" ${eid===e._id?'selected':''}>${esc(e['Nome completo'])} — ${esc(v26Sector(e))}</option>`).join('')}</select></label>
  <label class="field"><span>Início *</span><input type="date" name="Início" value="${esc(p.Início||v26S.week)}" required></label>
  <label class="field"><span>Término (opcional)</span><input type="date" name="Término" value="${esc(p.Término||'')}"></label>
  <label class="field"><span>Entrada *</span><input type="time" name="Entrada" value="${esc(p.Entrada||v26Jorn(eid?v26Sector(v26Emp(eid)||{}):'').Entrada)}" required></label>
  <label class="field"><span>Saída *</span><input type="time" name="Saída" value="${esc(p.Saída||v26Jorn(eid?v26Sector(v26Emp(eid)||{}):'').Saída)}" required></label>
  <label class="field"><span>Almoço início</span><input type="time" name="Almoço início" value="${esc(p['Almoço início']??v26Jorn(eid?v26Sector(v26Emp(eid)||{}):'')['Almoço início'])}"></label>
  <label class="field"><span>Almoço fim</span><input type="time" name="Almoço fim" value="${esc(p['Almoço fim']??v26Jorn(eid?v26Sector(v26Emp(eid)||{}):'')['Almoço fim'])}"></label>
  <fieldset class="v25-wide v26-mode"><legend>Folgas (5x2: duas por semana)</legend>
   <label><input type="radio" name="Modo" value="Fixa" ${p.Modo!=='Rodízio'?'checked':''}> Fixas — sempre nos mesmos dias</label>
   <label><input type="radio" name="Modo" value="Rodízio" ${p.Modo==='Rodízio'?'checked':''}> Rodízio — a cada semana as folgas andam 1 dia (na semana do início ficam nos dias abaixo)</label>
   ${p.Modo==='Ciclo'?`<label><input type="radio" name="Modo" value="Ciclo" checked> Rodízio automático — ${esc(v26FolgaTxt(p))} (mantém o rodízio gerado; para mudar as folgas, escolha outra opção)</label>`:''}
   <label><input type="radio" name="Modo" value="12x36" ${p.Modo==='12x36'?'checked':''}> 12x36 — trabalha um dia e folga o outro, a partir da data de Início (guardas). Os dias de folga abaixo são ignorados. Turno da noite: Entrada 19:00 e Saída 07:00.</label>
   <div class="v26-two"><label class="field"><span>1ª folga</span>${v26DowSel('f1',f[0])}</label><label class="field"><span>2ª folga</span>${v26DowSel('f2',f[1])}</label></div></fieldset>
  <label class="field v25-wide"><span>Observações</span><textarea name="Observações" rows="2" maxlength="500">${esc(p.Observações||'')}</textarea></label>
  <div class="v25-wide" id="v26-pat-preview"></div></form>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="v26-pat">Cancelar</button><button type="button" class="primary-button" data-v26="savePattern">Salvar escala</button>`);v26PatPreview();}
function v26PatValues(){const f=document.getElementById('v26-pat-form');if(!f)return null;const g=n=>f.elements[n]?.value||'';
 return {f,emp:f.dataset.id?(v26Patterns(true).find(x=>x._id===f.dataset.id)||{})['Colaborador ID']:g('emp'),Início:g('Início'),Término:g('Término'),Entrada:g('Entrada'),Saída:g('Saída'),'Almoço início':g('Almoço início'),'Almoço fim':g('Almoço fim'),Modo:f.querySelector('input[name="Modo"]:checked')?.value||'Fixa',Folgas:[Number(g('f1')),Number(g('f2'))],Observações:g('Observações').trim()};}
function v26PatPreview(){const v=v26PatValues(),o=document.getElementById('v26-pat-preview');if(!v||!o)return;if(!v.Início)return o.innerHTML='';
 const p={...v};const start=v26Mon(v.Início);const weeks=[0,1,2,3].map(w=>{const ws=v26Add(start,w*7);return `<tr><td class="v25-nw">${v26DM(ws)}</td>${v26Days(ws,v26Add(ws,6)).map(d=>{const off=v26OffDays(p,d).includes(v26Dow(d));const before=d<v.Início;return `<td class="v26-c">${before?'<span class="v26-none">·</span>':off?'<span class="v26-off">Folga</span>':'<span class="v26-work">T</span>'}</td>`;}).join('')}</tr>`;}).join('');
 const daily=Math.max(0,v26Span(v.Entrada,v.Saída)-v26Span(v['Almoço início'],v['Almoço fim']));
 o.innerHTML=`<p class="muted">Prévia das 4 primeiras semanas · ${v26H(daily)} por dia · ${v26H(daily*5)} por semana</p><div class="table-scroll"><table class="data-table v26-week v26-mini"><thead><tr><th>Semana</th>${V26_WEEK_ORDER.map(d=>`<th>${V26_DOW[d]}</th>`).join('')}</tr></thead><tbody>${weeks}</tbody></table></div>`;}
async function v26SavePattern(btn){const v=v26PatValues();if(!v||!v.f.reportValidity())return;const e=v26Emp(v.emp);if(!e)return notify('Selecione o colaborador.',true);
 if(v.Modo!=='Ciclo'&&v.Modo!=='12x36'&&v.Folgas[0]===v.Folgas[1])return notify('Escolha dois dias diferentes de folga (5x2).',true);
 if(v.Término&&v.Término<v.Início)return notify('O término precisa ser depois do início.',true);
 if(v.Entrada===v.Saída)return notify('Entrada e saída iguais.',true);
 if((v['Almoço início']&&!v['Almoço fim'])||(!v['Almoço início']&&v['Almoço fim']))return notify('Informe início e fim do almoço (ou deixe os dois vazios).',true);
 const id=v.f.dataset.id;const old=v26Patterns(true).find(x=>x._id===id)||{};
 const rec={...old,...v26Stamp(old),_tipo:'Padrão','Colaborador ID':e._id,Colaborador:e['Nome completo'],Setor:v26Sector(e),Início:v.Início,Término:v.Término,Entrada:v.Entrada,Saída:v.Saída,'Almoço início':v['Almoço início'],'Almoço fim':v['Almoço fim'],Modo:v.Modo,Folgas:v.Modo==='Ciclo'?old.Folgas:v.Folgas,Ciclo:v.Modo==='Ciclo'?old.Ciclo:undefined,Observações:v.Observações,Situação:'Ativa','Escala':v.Modo==='12x36'?'12x36':'5x2','Atualizado por':sessionUser?.username||''};
 delete rec.f;btn&&(btn.disabled=true);
 try{await v26ClosePrevious(e,rec);await v26Put(rec);}catch(err){btn&&(btn.disabled=false);return notify('Não foi possível salvar: '+err.message,true);}
 v25Close('v26-pat');render();notify(`Escala de ${v26First(e['Nome completo'])} salva a partir de ${v25BR(rec.Início)}.`);}
/* Uma escala nova encerra a anterior do mesmo colaborador no dia anterior ao início */
async function v26ClosePrevious(e,rec){for(const p of v26Patterns()){if(p._id===rec._id||!v26Same(p,e))continue;
 if(p.Início<rec.Início&&(!p.Término||p.Término>=rec.Início))await v26Put({...p,Término:v26Add(rec.Início,-1),_updated:new Date().toISOString()});
 else if(p.Início>=rec.Início&&(!rec.Término||p.Início<=rec.Término))await v26Put({...p,Situação:'Removida','Removida em':new Date().toISOString(),'Removida por':sessionUser?.username||'','Motivo':'Substituída por nova escala'});}}
async function v26SetPatternStatus(id,remove){const p=v26Patterns(true).find(x=>x._id===id);if(!p)return;
 if(remove&&!confirm(`Remover a escala de ${p.Colaborador} (${v25BR(p.Início)}${p.Término?' até '+v25BR(p.Término):''})?\nEla sai da escala da semana e do relatório, mas fica no histórico e pode ser reativada.`))return;
 const rec={...p,Situação:remove?'Removida':'Ativa',_updated:new Date().toISOString()};if(remove){rec['Removida em']=rec._updated;rec['Removida por']=sessionUser?.username||'';}else{delete rec['Removida em'];delete rec['Removida por'];delete rec.Motivo;}
 await v26Put(rec);render();notify(remove?'Escala removida.':'Escala reativada.');}

/* ========================= Escala do setor ========================= */
function v26BulkForm(sector){const people=v26Staff().filter(e=>v26Sector(e)===sector);
 v25Modal('v26-bulk','Escala do setor — '+sector,`<form id="v26-bulk-form" class="form-grid" data-sector="${esc(sector)}">
  <p class="v25-wide muted">Define a mesma escala para os colaboradores marcados. Com <b>distribuir folgas</b>, cada um começa num par de folga diferente, para o setor nunca ficar vazio.</p>
  <div class="v25-wide v22-participants">${people.map(e=>`<label><input type="checkbox" name="p" value="${esc(e._id)}" checked> ${esc(e['Nome completo'])} <small>${v26CurrentPattern(e)?'(já tem escala: será substituída a partir do início)':''}</small></label>`).join('')}</div>
  <label class="field"><span>Início *</span><input type="date" name="Início" value="${esc(v26S.week)}" required></label>
  <label class="field"><span>Término (opcional)</span><input type="date" name="Término"></label>
  <label class="field"><span>Entrada *</span><input type="time" name="Entrada" value="${v26Jorn(sector).Entrada}" required></label><label class="field"><span>Saída *</span><input type="time" name="Saída" value="${v26Jorn(sector).Saída}" required></label>
  <label class="field"><span>Almoço início</span><input type="time" name="Almoço início" value="${v26Jorn(sector)['Almoço início']}"></label><label class="field"><span>Almoço fim</span><input type="time" name="Almoço fim" value="${v26Jorn(sector)['Almoço fim']}"></label>
  <fieldset class="v25-wide v26-mode"><legend>Folgas</legend><label><input type="radio" name="Modo" value="Rodízio" checked> Rodízio (andam 1 dia por semana)</label><label><input type="radio" name="Modo" value="Fixa"> Fixas</label>
   <div class="v26-two"><label class="field"><span>1ª folga (1º colaborador)</span>${v26DowSel('f1',6)}</label><label class="field"><span>2ª folga</span>${v26DowSel('f2',0)}</label></div>
   <label><input type="checkbox" name="spread" checked> Distribuir folgas: o próximo colaborador começa 1 dia depois, e assim por diante</label></fieldset>
  <div class="v25-wide" id="v26-bulk-preview"></div></form>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="v26-bulk">Cancelar</button><button type="button" class="primary-button" data-v26="saveBulk">Salvar escala do setor</button>`);v26Wide('v26-bulk');v26BulkPreview();}
function v26BulkPlan(){const f=document.getElementById('v26-bulk-form');if(!f)return null;const g=n=>f.elements[n]?.value||'';
 const ids=[...f.querySelectorAll('input[name="p"]:checked')].map(x=>x.value);const spread=f.elements.spread.checked;const base=[Number(g('f1')),Number(g('f2'))];
 return {f,ids,Início:g('Início'),Término:g('Término'),Entrada:g('Entrada'),Saída:g('Saída'),'Almoço início':g('Almoço início'),'Almoço fim':g('Almoço fim'),Modo:f.querySelector('input[name="Modo"]:checked').value,
  folgas:ids.map((id,i)=>spread?base.map(d=>(d+i)%7):base)};}
function v26BulkPreview(){const b=v26BulkPlan(),o=document.getElementById('v26-bulk-preview');if(!b||!o)return;if(!b.ids.length||!b.Início)return o.innerHTML='<p class="muted">Marque ao menos um colaborador.</p>';
 const ws=v26Mon(b.Início),days=v26Days(ws,v26Add(ws,6));const plan=b.ids.map((id,i)=>({e:v26Emp(id),p:{Modo:b.Modo,Folgas:b.folgas[i],Início:b.Início}}));
 const cnt=days.map(d=>plan.filter(x=>d>=b.Início&&!v26OffDays(x.p,d).includes(v26Dow(d))).length);
 o.innerHTML=`<p class="muted">Primeira semana (${v25BR(days[0])} a ${v25BR(days[6])})</p><div class="table-scroll"><table class="data-table v26-week v26-mini"><thead><tr><th>Colaborador</th>${days.map(d=>`<th>${V26_DOW[v26Dow(d)]}<small>${v26DM(d)}</small></th>`).join('')}</tr></thead><tbody>${plan.map(x=>`<tr><td>${esc(x.e?.['Nome completo']||'')}</td>${days.map(d=>`<td class="v26-c">${d<b.Início?'<span class="v26-none">·</span>':v26OffDays(x.p,d).includes(v26Dow(d))?'<span class="v26-off">Folga</span>':'<span class="v26-work">T</span>'}</td>`).join('')}</tr>`).join('')}</tbody><tfoot><tr><th>Trabalhando</th>${cnt.map(n=>`<th class="${n===0?'v26-zero':''}">${n}</th>`).join('')}</tr></tfoot></table></div>`;}
async function v26SaveBulk(btn){const b=v26BulkPlan();if(!b||!b.f.reportValidity())return;if(!b.ids.length)return notify('Marque ao menos um colaborador.',true);
 if(b.f.elements.f1.value===b.f.elements.f2.value)return notify('Escolha dois dias diferentes de folga.',true);if(b.Término&&b.Término<b.Início)return notify('O término precisa ser depois do início.',true);
 btn.disabled=true;let ok=0,fail=0;
 for(let i=0;i<b.ids.length;i++){const e=v26Emp(b.ids[i]);if(!e)continue;const rec={...v26Stamp(),_tipo:'Padrão','Colaborador ID':e._id,Colaborador:e['Nome completo'],Setor:v26Sector(e),Início:b.Início,Término:b.Término,Entrada:b.Entrada,Saída:b.Saída,'Almoço início':b['Almoço início'],'Almoço fim':b['Almoço fim'],Modo:b.Modo,Folgas:b.folgas[i],Observações:'',Situação:'Ativa',Escala:'5x2','Atualizado por':sessionUser?.username||''};
  try{await v26ClosePrevious(e,rec);await v26Put(rec);ok++;}catch{fail++;}}
 v25Close('v26-bulk');render();notify(`Escala do setor salva para ${ok} colaborador(es)${fail?` · ${fail} falharam (tente de novo)`:''}.`,!!fail);}

/* ========================== Ajuste de dia ========================== */
function v26AdjustForm(id=''){const r=v26Adjusts(true).find(x=>x._id===id)||{};const tipo=r['Tipo de ajuste']||(r.Situação==='Ausência'?'Ausência':/folga/i.test(r['Turno / horário']||'')?'Folga':'Trabalho');
 const m=String(r['Turno / horário']||'').match(/(\d{1,2}:\d{2})\D+(\d{1,2}:\d{2})/);
 v25Modal('v26-adj',id?'Editar ajuste de dia':'Ajuste de dia',`<form id="v26-adj-form" class="form-grid" data-id="${esc(id)}">
  <label class="field v25-wide"><span>Colaborador *</span><select name="emp" required><option value="">Selecione</option>${v26Staff().map(e=>`<option value="${esc(e._id)}" ${v26Same(r,e)&&(r['Colaborador ID']||r.Colaborador)?'selected':''}>${esc(e['Nome completo'])} — ${esc(v26Sector(e))}</option>`).join('')}</select></label>
  <label class="field"><span>Data *</span><input type="date" name="Data" value="${esc(r['Data da escala']||v25Today())}" required></label>
  <label class="field"><span>Tipo *</span><select name="Tipo">${['Trabalho','Folga','Ausência'].map(t=>`<option ${tipo===t?'selected':''}>${t}</option>`).join('')}</select></label>
  <label class="field"><span>Entrada (se trabalho)</span><input type="time" name="Entrada" value="${esc(r.Entrada||m?.[1]||'')}"></label><label class="field"><span>Saída (se trabalho)</span><input type="time" name="Saída" value="${esc(r.Saída||m?.[2]||'')}"></label>
  <label class="field v25-wide"><span>Observações (ex.: troca com Fulano)</span><input name="Observações" value="${esc(r.Observações||'')}" maxlength="300"></label></form>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="v26-adj">Cancelar</button><button type="button" class="primary-button" data-v26="saveAdjust">Salvar ajuste</button>`);}
async function v26SaveAdjust(btn){const f=document.getElementById('v26-adj-form');if(!f||!f.reportValidity())return;const g=n=>f.elements[n].value;const e=v26Emp(g('emp'));if(!e)return notify('Selecione o colaborador.',true);
 const tipo=g('Tipo');if(tipo==='Trabalho'&&(!g('Entrada')||!g('Saída')))return notify('Informe entrada e saída do dia de trabalho.',true);
 const old=v26Adjusts(true).find(x=>x._id===f.dataset.id)||{};
 const rec={...old,...v26Stamp(old),'Colaborador ID':e._id,Colaborador:e['Nome completo'],Setor:v26Sector(e),'Data da escala':g('Data'),'Tipo de ajuste':tipo,Entrada:tipo==='Trabalho'?g('Entrada'):'',Saída:tipo==='Trabalho'?g('Saída'):'',
  'Turno / horário':tipo==='Trabalho'?`${g('Entrada')} às ${g('Saída')}`:tipo,Situação:tipo==='Ausência'?'Ausência':'Programada',Encarregado:old.Encarregado||e['Superior imediato']||'',Observações:g('Observações').trim()};
 btn.disabled=true;try{await v26Put(rec);}catch(err){btn.disabled=false;return notify('Não foi possível salvar: '+err.message,true);}
 v25Close('v26-adj');render();notify(`Ajuste salvo: ${v26First(e['Nome completo'])} em ${v25BR(rec['Data da escala'])} (${tipo.toLowerCase()}).`);}
async function v26SetAdjStatus(id,remove){const r=v26Adjusts(true).find(x=>x._id===id);if(!r)return;if(remove&&!confirm(`Remover o ajuste de ${r.Colaborador} em ${v25BR(r['Data da escala'])}?`))return;
 const rec={...r,_updated:new Date().toISOString()};if(remove){rec['Situação anterior']=r.Situação;rec.Situação='Removida';}else{rec.Situação=r['Situação anterior']||'Programada';delete rec['Situação anterior'];}
 await v26Put(rec);render();notify(remove?'Ajuste removido.':'Ajuste reativado.');}

/* ============================ Configuração ========================== */
async function v26SaveCfg(btn){const f=document.getElementById('v26-cfg');if(!f)return;const old=v26Config();
 const tpl=f.elements['Modelo da mensagem'].value.trim();if(!tpl.includes('{dias}'))return notify('O modelo precisa ter {dias} (é onde entra a lista da escala).',true);
 const rec={...old,...v26Stamp(old),_tipo:'Configuração','Modelo da mensagem':tpl,'Texto importante':f.elements['Texto importante'].value.trim(),'Período padrão':f.elements['Período padrão'].value,'Alterado por':sessionUser?.name||sessionUser?.username||''};
 btn.disabled=true;try{await v26Put(rec);}catch(err){btn.disabled=false;return notify('Não foi possível salvar: '+err.message,true);}render();notify('Configurações de mensagens salvas.');}

/* ======================= Exportar (Excel e CSV) ===================== */
function v26Xlsx(sheets){const ct=sheets.map((s,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('');
 return v25Zip([['[Content_Types].xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${ct}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
  ['_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
  ['xl/workbook.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s,i)=>`<sheet name="${v25X(s.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`],
  ['xl/_rels/workbook.xml.rels',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((s,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
  ['xl/styles.xml',V25_XLSX_STYLES],...sheets.map((s,i)=>[`xl/worksheets/sheet${i+1}.xml`,s.xml])]);}
function v26Csv(rows){const cell=x=>{const t=typeof x==='number'?x.toLocaleString('pt-BR',{useGrouping:false,maximumFractionDigits:2}):String(x??'');return /[";\n\r]/.test(t)?'"'+t.replace(/"/g,'""')+'"':t;};
 return new Blob(['\ufeff'+rows.map(r=>r.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'});}
const v26Head=(title,sub)=>[[{v:v25FarmHeader(),s:1}],[{v:title,s:2}],[{v:sub,s:2}],[{v:`Emitido em ${new Date().toLocaleString('pt-BR')}${sessionUser?.name?' por '+sessionUser.name:''} · AGROVELYX`,s:2}],null];
function v26WeekExport(kind){const s=v26S,days=v26Days(...v26Range()),staff=v26Visible(s.sector,s.text).sort((a,b)=>v26Sector(a).localeCompare(v26Sector(b),'pt-BR')||String(a['Nome completo']).localeCompare(String(b['Nome completo']),'pt-BR'));
 if(!staff.length)return notify('Nenhum colaborador para exportar com esses filtros.',true);
 const H=['Setor','Colaborador','Cargo','Telefone',...days.map(d=>`${V26_DOW[v26Dow(d)]} ${v26DM(d)}`),'Horas no período'];
 const body=staff.map(e=>{const g=days.map(d=>v26Day(e,d));return [v26Sector(e),e['Nome completo'],e.Cargo||'',e.Telefone||'',...g.map(v26DayTxt),v26HDec(g.reduce((a,x)=>a+x.min,0))];});
 const file=`Escala_semana_${s.week}${s.sector!=='Todos'?'_'+v25Slug(s.sector):''}`;
 if(kind==='csv'){v25Download(v26Csv([H,...body]),file+'.csv');return notify(`CSV gerado com ${body.length} colaborador(es).`);}
 const rows=[...v26Head('Escala da semana — '+(s.sector==='Todos'?'todos os setores':s.sector),`Semana de ${v25BR(days[0])} a ${v25BR(days[6])}`),H.map(h=>({v:h,s:3})),...body.map(r=>r.map((c,i)=>({v:c,s:i===H.length-1?5:4})))];
 v25Download(v26Xlsx([{name:'Escala da semana',xml:v25Sheet(rows,[18,32,22,16,...days.map(()=>15),14],{freeze:6,filter:`A6:${v25Col(H.length-1)}${rows.length}`})}]),file+'.xlsx');notify(`Excel gerado com ${body.length} colaborador(es).`);}
function v26ReportExport(kind){const r=v26R,{days,rows}=v26ReportData();if(!rows.length)return notify('Nenhum colaborador com esses filtros.',true);
 const H=['Colaborador','Setor','Cargo','Dias de trabalho','Folgas','Domingos trabalhados','Ausências/férias','Dias sem escala','Ajustes','Horas previstas'];
 const sum=rows.map(x=>[x.e['Nome completo'],v26Sector(x.e),x.e.Cargo||'',x.work,x.off,x.sun,x.aus,x.none,x.adj,v26HDec(x.min)]);
 const HD=['Data','Dia','Colaborador','Setor','Situação','Entrada','Saída','Almoço início','Almoço fim','Horas previstas','Ajuste'];
 const det=[];for(const x of rows)for(const {d,x:y} of x.list)det.push([d,V26_DOW_FULL[v26Dow(d)],x.e['Nome completo'],v26Sector(x.e),y.kind==='work'?'Trabalho':y.kind==='off'?'Folga':y.kind==='aus'?y.label:'Sem escala',y.ini||'',y.fim||'',y.ai||'',y.af||'',v26HDec(y.min),y.adj?(y.adj.Observações||'Sim'):'']);
 const file=`Relatorio_escalas_${r.from}_a_${r.to}${r.sector!=='Todos'?'_'+v25Slug(r.sector):''}`;
 if(kind==='csv'){v25Download(v26Csv([H,...sum]),file+'_resumo.csv');return notify('CSV do resumo gerado.');}
 if(kind==='csvDays'){v25Download(v26Csv([HD,...det.map(x=>[v25BR(x[0]),...x.slice(1)])]),file+'_dia_a_dia.csv');return notify('CSV dia a dia gerado.');}
 const sub=`Período: ${v25BR(r.from)} a ${v25BR(r.to)} · ${r.sector==='Todos'?'todos os setores':r.sector}`;
 const T=i=>sum.reduce((a,x)=>a+x[i],0);
 const r1=[...v26Head('Relatório de escalas — resumo',sub),H.map(h=>({v:h,s:3})),...sum.map(x=>x.map((c,i)=>({v:c,s:i===9?5:4}))),null,[{v:'Total',s:7},{v:'',s:7},{v:'',s:7},...[3,4,5,6,7,8].map(i=>({v:T(i),s:7})),{v:Math.round(T(9)*100)/100,s:8}]];
 const r2=[...v26Head('Relatório de escalas — dia a dia',sub),HD.map(h=>({v:h,s:3})),...det.map(x=>x.map((c,i)=>i===0?{v:v25Serial(c),s:6}:{v:c,s:i===9?5:4}))];
 v25Download(v26Xlsx([{name:'Resumo',xml:v25Sheet(r1,[32,18,22,14,10,14,14,14,10,14],{freeze:6})},{name:'Dia a dia',xml:v25Sheet(r2,[12,12,32,18,14,10,10,12,12,14,30],{freeze:6,filter:`A6:K${r2.length}`})}]),file+'.xlsx');notify(`Excel gerado: ${rows.length} colaborador(es), ${days.length} dia(s).`);}

/* =================== Importar colaboradores (Excel/CSV) ============= */
let v26Imp=null;
function v26PickImport(){const i=document.createElement('input');i.type='file';i.accept='.xlsx,.csv,.txt';i.onchange=async()=>{const file=i.files?.[0];if(!file)return;try{v26ParseImport(await v25ReadFile(file),file.name);}catch(e){notify('Não foi possível ler o arquivo: '+e.message,true);}};i.click();}
/* 2.7: importador de colaboradores aceita a relação da folha (Senior e similares):
   Matrícula/Cadastro, Situação, coluna única "FUNÇÃO - SETOR" e coluna Empresa/Granja.
   Acha quem já existe pela matrícula e, se não tiver, pelo nome. Lê a primeira aba do Excel. */
const V26_SETORES={GERENCIA:'Gerência',CRECHE:'Creche',MATERNIDADE:'Maternidade',GESTACAO:'Gestação',TERMINACAO:'Terminação','FABRICA DE RACAO':'Fábrica de ração',FABRICA:'Fábrica de ração',MANUTENCAO:'Manutenção',ESCRITORIO:'Escritório',ADMINISTRACAO:'Administração',COPA:'Copa',JARDINAGEM:'Jardinagem',REPRODUCAO:'Reprodução',SANIDADE:'Sanidade','PRE-CRECHE':'Pré-creche',RECRIA:'Recria',CRESCIMENTO:'Crescimento',PORTARIA:'Portaria',LIMPEZA:'Limpeza',COZINHA:'Cozinha',REFEITORIO:'Refeitório'};
function v26Title(t){return String(t||'').toLowerCase().replace(/(^|[\s/(-])([a-zà-ú])/g,(m,a,b)=>a+b.toUpperCase());}
function v26Setor(raw){const t=String(raw||'').trim();if(!t)return '';const k=v25N(t);
 const known=[...(data.records['Cargos e setores']||[]).map(x=>x.Setor),...(data.records['Colaboradores']||[]).map(x=>x['Setor principal'])].filter(Boolean);
 const hit=known.find(x=>v25N(x)===k);if(hit)return hit;return V26_SETORES[k]||v26Title(t);}
const V26_PAL={AUX:'Aux.',AUXILIAR:'Auxiliar',PROD:'Prod.',PRODUCAO:'Produção',AGROP:'Agrop.',AGROPECUARIA:'Agropecuária',MANUTENCAO:'Manutenção',FABRICA:'Fábrica',RACAO:'Ração',ENC:'Enc.',ENCARREGADO:'Encarregado',LIDER:'Líder',ADMINISTRATIVO:'Administrativo',ADMINISTRATIVA:'Administrativa',ASSISTENTE:'Assistente',ANALISTA:'Analista',COPEIRA:'Copeira',JARDINEIRO:'Jardineiro',MOTORISTA:'Motorista',GERENTE:'Gerente',TECNICO:'Técnico',TECNICA:'Técnica',VETERINARIO:'Veterinário',VETERINARIA:'Veterinária',OPERADOR:'Operador',SERVICOS:'Serviços',GERAIS:'Gerais',GESTACAO:'Gestação',MATERNIDADE:'Maternidade',CRECHE:'Creche',TERMINACAO:'Terminação',ESCRITORIO:'Escritório',SUPERVISOR:'Supervisor',COORDENADOR:'Coordenador',ZOOTECNISTA:'Zootecnista',ELETRICISTA:'Eletricista',MECANICO:'Mecânico',TRATORISTA:'Tratorista',PORTEIRO:'Porteiro',VIGIA:'Vigia',COZINHEIRA:'Cozinheira',LIMPEZA:'Limpeza'};
const V26_MIN=new Set(['DE','DA','DO','DAS','DOS','E']);
function v26Word(w,i){const k=v25N(w);if(/^(I|II|III|IV|V|VI)$/.test(k))return k;if(i>0&&V26_MIN.has(k))return k.toLowerCase();if(V26_PAL[k])return V26_PAL[k];return w.charAt(0).toUpperCase()+w.slice(1).toLowerCase();}
function v26Cargo(raw){const t=String(raw||'').trim();if(!t)return '';
 const known=[...(data.records['Cargos e setores']||[]).map(x=>x['Cargo / função']),...(data.records['Colaboradores']||[]).map(x=>x.Cargo)].filter(Boolean);
 const k=v25N(t).replace(/[.\s]+/g,' ').trim();const hit=known.find(x=>v25N(x).replace(/[.\s]+/g,' ').trim()===k&&x!==x.toUpperCase());if(hit)return hit;
 if(t!==t.toUpperCase())return t; /* já veio escrito do jeito certo */
 return t.replace(/\./g,'. ').split(/\s+/).filter(Boolean).map(v26Word).join(' ').replace(/\s+/g,' ');}
function v26Nome(raw){const t=String(raw||'').replace(/\s+/g,' ').trim();if(t!==t.toUpperCase())return t;return t.split(' ').map((w,i)=>i>0&&V26_MIN.has(v25N(w))?w.toLowerCase():w.charAt(0)+w.slice(1).toLowerCase()).join(' ');}
function v26Situacao(raw){const k=v25N(raw||'');if(!k)return {sit:'',orig:''};
 if(/TRABALHANDO|^ATIVO|NORMAL|FERIAS/.test(k))return {sit:'Ativo',orig:raw};
 if(/DEMIT|DESLIG|RESCIS|DISPENS/.test(k))return {sit:'Desligado',orig:raw};
 return {sit:'Afastado',orig:raw};}
function v26ParseImport(raw,name){raw=(raw||[]).map(r=>(r||[]).map(c=>typeof c==='number'?String(c):String(c??'').trim()));
 let h=raw.findIndex((r,i)=>i<20&&r.some(c=>/^NOME/.test(v25N(c))));const N=h>=0?raw[h].map(v25N):[];
 const col=(re,def)=>{const i=N.findIndex(x=>re.test(x));return i>=0?i:h>=0?-1:def;};
 const combo=N.findIndex(x=>/(FUNCAO|CARGO).*SETOR/.test(x));
 const C={nome:col(/^NOME|COLABORADOR|FUNCIONARIO/,0),cargo:combo>=0?-1:col(/^CARGO|FUNCAO/,1),setor:combo>=0?-1:col(/^SETOR|DEPARTAMENTO|^AREA/,2),tel:col(/TELEFONE|CELULAR|WHATS|FONE|CONTATO/,3),
  mat:col(/MATRICULA|^CADASTRO|^CHAPA|^REGISTRO|^CODIGO/,-1),cpf:col(/^CPF/,-1),pis:col(/^PIS|^NIS/,-1),adm:col(/ADMISS/,-1),sit:col(/SITUACAO|^STATUS/,-1),emp:col(/^EMPRESA|^GRANJA|^UNIDADE|^FILIAL/,-1)};
 const staff=data.records['Colaboradores']||[];const seen=new Set();const rows=[];
 /* 3.0.3.3: CPF, PIS e data de admissão; acha quem já existe também pelo CPF e por nome parecido */
 const dig=x=>String(x||'').replace(/\.0+$/,'').replace(/\D/g,'');const cpfOf=x=>{const d=dig(x);return d&&d.length<=11?d.padStart(11,'0'):'';};
 const dateOf=x=>{const t=String(x||'').trim();if(!t)return '';let m=t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);if(m)return `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;m=t.match(/^(\d{4})-(\d{2})-(\d{2})/);if(m)return m[0];const n=Number(t);if(n>20000&&n<80000){const d=new Date(Date.UTC(1899,11,30)+n*864e5);return d.toISOString().slice(0,10);}return '';};
 const taken=new Set();const looksLike=(a,b)=>{const A=a.split(' '),B=b.split(' ');if(A[0]!==B[0])return false;if(a.startsWith(b)||b.startsWith(a))return true;return A[A.length-1]===B[B.length-1]&&(A.length===2||B.length===2);};
 for(const r of raw.slice(h+1)){const g=i=>i>=0?(r[i]||'').trim():'';const nome=v26Nome(g(C.nome));if(!nome)continue;const key=v25N(nome);
  let cargo=g(C.cargo),setor=g(C.setor);
  if(combo>=0){const t=g(combo),p=t.lastIndexOf(' - ');if(p>0){cargo=t.slice(0,p).trim();setor=t.slice(p+3).trim();}else cargo=t;}
  if(!setor&&/GERENTE|GERENCIA/.test(v25N(cargo)))setor='Gerência';
  const mat=g(C.mat).replace(/\.0+$/,''),si=v26Situacao(g(C.sit));
  const v={'Nome completo':nome,Matrícula:mat,Cargo:v26Cargo(cargo),'Setor principal':v26Setor(setor),Telefone:g(C.tel),Situação:si.sit,CPF:cpfOf(g(C.cpf)),PIS:dig(g(C.pis)),Admissão:dateOf(g(C.adm))};const bad=[];if(v.CPF&&typeof rhCpfOk==='function'&&!rhCpfOk(v.CPF)){bad.push('CPF inválido');v.CPF='';}
  if(si.sit&&si.sit!=='Ativo')v['Situação na folha']=si.orig;
  {const d=x=>String(x||'').replace(/\.0+$/,'').replace(/\D/g,'');const cpf=d(g(C.cpf)),pis=d(g(C.pis));if(cpf)v.CPF=cpf.padStart(11,'0');if(pis)v.PIS=pis.padStart(11,'0');}
  const emp=g(C.emp);
  const dupKey=mat?'M'+mat:'N'+key;if(seen.has(dupKey)){rows.push({v,emp,st:'Repetido no arquivo'});continue;}seen.add(dupKey);
  const byMat=mat?staff.find(x=>String(x.Matrícula||'').trim()===mat):null,byCpf=v.CPF?staff.find(x=>dig(x.CPF).padStart(11,'0')===v.CPF):null;let byName=staff.find(x=>v25N(x['Nome completo'])===key);let fuzzy=false;
  if(!byName&&!byCpf&&!byMat){const c=staff.filter(x=>!dig(x.CPF)&&!taken.has(x._id)&&looksLike(v25N(x['Nome completo']),key));if(c.length===1){byName=c[0];fuzzy=true;}}
  if(byMat&&v25N(byMat['Nome completo'])!==key){rows.push({v,emp,st:'Conflito',ch:[`matrícula ${mat} já é de ${byMat['Nome completo']}`]});continue;}
  const old=byMat||byCpf||byName;if(old)taken.add(old._id);if(fuzzy){v['Nome completo']=old['Nome completo'];}
  if(!old){rows.push({v,emp,st:'Novo'});continue;}
  const ch=['Nome completo','Matrícula','Cargo','Setor principal','Telefone','Situação','Situação na folha','CPF','PIS','Admissão'].filter(k=>v[k]&&v[k]!==(old[k]||''));if(fuzzy)ch.push(`nome parecido: ${old['Nome completo']}`);rows.push({v,emp,old,st:ch.length?'Atualizar':'Sem alteração',ch:[...ch,...bad]});}
 if(!rows.length)return notify('Nenhum colaborador encontrado. A planilha precisa de uma coluna "Nome" (e de preferência Matrícula, Cargo, Setor, Situação e Telefone).',true);
 v26Imp={rows,name};const n=k=>rows.filter(x=>x.st===k).length;const emps=[...new Set(rows.map(x=>x.emp).filter(Boolean))];
 const hasMat=rows.some(x=>x.v.Matrícula),hasCpf=rows.some(x=>x.v.CPF),hasAdm=rows.some(x=>x.v.Admissão),hasSit=rows.some(x=>x.v.Situação),afast=rows.filter(x=>x.v.Situação&&x.v.Situação!=='Ativo').length;
 v25Modal('v26-imp','Importar colaboradores',`<p>Arquivo <b>${esc(name)}</b>${emps.length?` · empresa/granja na planilha: <b>${esc(emps.join(', '))}</b>`:''}: ${rows.length} linha(s) · <b>${n('Novo')}</b> novos · <b>${n('Atualizar')}</b> para atualizar · ${n('Sem alteração')} sem alteração${n('Repetido no arquivo')?` · ${n('Repetido no arquivo')} repetidos (ignorados)`:''}${n('Conflito')?` · <b style="color:#b45309">${n('Conflito')} com matrícula já usada por outra pessoa (não serão importados)</b>`:''}${afast?` · <b>${afast}</b> afastado(s)/desligado(s)`:''}</p>
 <p class="muted">Os colaboradores entram na granja <b>${esc(sessionUser?.farmName||'')}</b>. Quem já existe é encontrado pelo ${hasMat?'matrícula, CPF ou nome':'CPF ou pelo nome'} (nome parecido só quando o cadastro ainda não tem CPF). Campos vazios na planilha não apagam o que já está cadastrado.${emps.length>1?' <b>Atenção:</b> a planilha tem mais de uma empresa/granja; importe cada granja logado nela.':''} Só a primeira aba do Excel é lida.</p>
 <div class="table-scroll v26-scroll"><table class="data-table"><thead><tr><th>Situação no AgroVelyx</th>${hasMat?'<th>Matrícula</th>':''}<th>Nome</th>${hasCpf?'<th>CPF</th>':''}${hasAdm?'<th>Admissão</th>':''}<th>Cargo</th><th>Setor</th>${hasSit?'<th>Situação</th>':''}<th>Telefone</th></tr></thead><tbody>${rows.map(x=>`<tr class="${x.st==='Sem alteração'||x.st==='Repetido no arquivo'||x.st==='Conflito'?'v25-canceled':''}"><td>${x.st==='Conflito'?'<b style="color:#b45309">Conflito</b>':esc(x.st)}${x.ch?.length?`<small> (${esc(x.ch.join(', '))})</small>`:''}</td>${hasMat?`<td>${esc(x.v.Matrícula)}</td>`:''}<td>${esc(x.v['Nome completo'])}</td>${hasCpf?`<td class="v25-nw">${esc(typeof rhCpfFmt==='function'?rhCpfFmt(x.v.CPF):x.v.CPF)}</td>`:''}${hasAdm?`<td class="v25-nw">${esc(x.v.Admissão?x.v.Admissão.split('-').reverse().join('/'):'')}</td>`:''}<td>${esc(x.v.Cargo)}</td><td>${esc(x.v['Setor principal'])}</td>${hasSit?`<td>${esc(x.v.Situação)}${x.v['Situação na folha']?`<small> (${esc(x.v['Situação na folha'])})</small>`:''}</td>`:''}<td>${esc(x.v.Telefone)}</td></tr>`).join('')}</tbody></table></div>`,
 `<button type="button" class="secondary-button" data-v26="impModel">Baixar modelo</button><button type="button" class="secondary-button" data-v25="close" data-target="v26-imp">Cancelar</button><button type="button" class="primary-button" data-v26="impRun" ${n('Novo')+n('Atualizar')?'':'disabled'}>Importar ${n('Novo')+n('Atualizar')} colaborador(es)</button>`);v26Wide('v26-imp');}
async function v26RunImport(btn){if(!v26Imp)return;const todo=v26Imp.rows.filter(x=>x.st==='Novo'||x.st==='Atualizar');btn.disabled=true;const errs=[];
 const res=await v252Pool(todo,async x=>{try{if(x.old){const upd={};for(const k of x.ch)if(k in x.v)upd[k]=x.v[k];await storeSpecial('Colaboradores',upd,x.old._id,x.old);}else{const v={...x.v,Situação:x.v.Situação||'Ativo'};for(const k of Object.keys(v))if(v[k]==='')delete v[k];await storeSpecial('Colaboradores',v);}}catch(e){errs.push(x.v['Nome completo']+': '+(e.message||e));throw e;}},n=>{btn.textContent=`Importando ${n}/${todo.length}...`;});
 v25Close('v26-imp');v26Imp=null;render();notify(`Importação concluída: ${res.done} colaborador(es)${res.fail?` · ${res.fail} com erro: ${errs.slice(0,3).join(' | ')}`:''}.`,!!res.fail);}

/* ============================ Integração =========================== */
const v26OldRenderRecords=renderRecords;
renderRecords=function(){if(page==='Escala da semana'||page==='Escalas')return v26WeekPage();if(page==='Configurador de escala')return v26ListPage();if(page==='Configurações de mensagens')return v26ConfigPage();if(page==='Relatório de escalas')return v26ReportPage();return v26OldRenderRecords();};
document.addEventListener('click',async e=>{const b=e.target.closest('[data-v26]');if(!b)return;e.stopImmediatePropagation();const a=b.dataset.v26,id=b.dataset.id;try{switch(a){
 case 'goto':group='RH';page=b.dataset.page;render();break;
 case 'week':{const n=b.dataset.n;if(n==='0'||n==='next'){v26S.week=v26Mon(v25Today());if(n==='next')v26S.week=v26Add(v26S.week,7);v26S.to=v26Add(v26S.week,6);}else{const [a,z]=v26Range();const len=Math.round((v26D(z)-v26D(a))/864e5)+1;v26S.week=v26Add(a,Number(n)*len);v26S.to=v26Add(z,Number(n)*len);}render();break;}
 case 'sector':v26S.sector=b.dataset.sector;render();break;
 case 'csector':v26C.sector=b.dataset.sector;render();break;
 case 'rsector':v26R.sector=b.dataset.sector;render();break;
 case 'view':v26View(id);break;
 case 'viewRange':{const emp=v26Emp(id);if(emp)v26ViewRange(emp,v26R.from,v26R.to,'Escala no período do relatório');break;}
 case 'wa':v26Wa(id,b.dataset.from,b.dataset.to);break;
 case 'waSend':await v26WaSend();break;
 case 'waCopy':{const t=document.querySelector('#v26-wa-form textarea[name="msg"]');try{await navigator.clipboard.writeText(t.value);notify('Mensagem copiada.');}catch{t.select();document.execCommand('copy');notify('Mensagem copiada.');}break;}
 case 'pattern':v26PatternForm(id||'',b.dataset.emp||'');break;
 case 'savePattern':await v26SavePattern(b);break;
 case 'remove':await v26SetPatternStatus(id,true);break;
 case 'restore':await v26SetPatternStatus(id,false);break;
 case 'bulk':v26BulkForm(b.dataset.sector);break;
 case 'saveBulk':await v26SaveBulk(b);break;
 case 'adjust':v26AdjustForm(id||'');break;
 case 'saveAdjust':await v26SaveAdjust(b);break;
 case 'removeAdj':await v26SetAdjStatus(id,true);break;
 case 'restoreAdj':await v26SetAdjStatus(id,false);break;
 case 'saveCfg':await v26SaveCfg(b);break;
 case 'resetCfg':{const f=document.getElementById('v26-cfg');f.elements['Modelo da mensagem'].value=V26_DEFAULT_TEMPLATE;f.elements['Texto importante'].value=V26_DEFAULT_IMPORTANT;v26PreviewCfg();notify('Modelo padrão restaurado na tela. Clique em Salvar para gravar.');break;}
 case 'var':{const t=document.querySelector('#v26-cfg textarea[name="Modelo da mensagem"]');const s=t.selectionStart??t.value.length;t.value=t.value.slice(0,s)+b.dataset.var+t.value.slice(t.selectionEnd??s);t.focus();t.selectionStart=t.selectionEnd=s+b.dataset.var.length;v26PreviewCfg();break;}
 case 'viewSector':v26S.sector=b.dataset.sector;page='Escala da semana';render();window.scrollTo(0,0);break;
 case 'weekXlsx':v26WeekExport('xlsx');break;
 case 'weekCsv':v26WeekExport('csv');break;
 case 'repXlsx':v26ReportExport('xlsx');break;
 case 'repCsv':v26ReportExport('csv');break;
 case 'repCsvDays':v26ReportExport('csvDays');break;
 case 'import':v26PickImport();break;
 case 'impRun':await v26RunImport(b);break;
 case 'impModel':v25Download(v26Csv([['Matrícula','Nome','Cargo','Setor','Situação','Telefone'],['1001','Maria da Silva','Auxiliar de produção','Maternidade','Trabalhando','(41) 99999-0000']]),'Modelo_colaboradores.csv');break;
 }}catch(err){b.disabled=false;notify(err.message||String(err),true);}},true);
document.addEventListener('change',e=>{const t=e.target;
 if(t.id==='v26-week'&&t.value){const [a,z]=v26Range();const len=Math.round((v26D(z)-v26D(a))/864e5);v26S.week=t.value;if(!v26S.to||v26S.to<t.value)v26S.to=v26Add(t.value,len);render();}
 if(t.id==='v26-to'&&t.value){v26S.to=t.value<v26S.week?v26S.week:t.value;if(v26S.to>v26Add(v26S.week,61)){v26S.to=v26Add(v26S.week,61);notify('O período vai até 62 dias. Ajustei o fim.');}render();}
 else if(t.id==='v26-removed'){v26C.removed=t.checked;render();}
 else if(t.id==='v26-rmonth'){v26R.month=t.value;if(t.value)Object.assign(v26R,v25MonthRange(t.value));render();}
 else if(t.id==='v26-rfrom'||t.id==='v26-rto'){if(!t.value)return;v26R[t.id==='v26-rfrom'?'from':'to']=t.value;v26R.month='';if(v26R.to<v26R.from)return notify('A data final precisa ser depois da inicial.',true);render();}
 else if(t.closest?.('#v26-wa-form')&&['kind','from','to'].includes(t.name))v26WaRefresh(t.name);
 else if(t.closest?.('#v26-pat-form'))v26PatPreview();
 else if(t.closest?.('#v26-bulk-form'))v26BulkPreview();});
let v26Typing;
document.addEventListener('input',e=>{const t=e.target;if(t.closest?.('#v26-cfg'))return v26PreviewCfg();
 const map={'v26-text':[v26S,'text'],'v26-ctext':[v26C,'text'],'v26-rtext':[v26R,'text']};const m=map[t.id];if(!m)return;clearTimeout(v26Typing);
 v26Typing=setTimeout(()=>{m[0][m[1]]=t.value;render();const i=document.getElementById(t.id);if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length);}},300);});

/* ====================== 2.7.1 · Gerar escala automática ======================
   Monta a escala de todos os setores de uma vez, respeitando o mínimo de pessoas por dia (Configurações do RH)
   e o máximo de 5 dias seguidos: cada pessoa ganha um par de folgas seguidas, espalhado entre o setor.
   Depois, cada escala pode ser alterada normalmente em Configurador de escala. */
const v26AutoCfg=()=>{try{return typeof rhCfg==='function'?rhCfg():{}}catch{return {}}};
/* Jornada padrão (Configurações do RH), com ajuste por setor */
const V26_JORN_STD={Entrada:'07:30',Saída:'16:54'};
var v26IsOffice=sec=>/ESCRITORIO|ADMINISTRA|GERENCIA/.test(v25N(sec||''));
function v26JornDefault(sec){return {...V26_JORN_STD,...(v26IsOffice(sec)?{'Almoço início':'12:00','Almoço fim':'13:00'}:{'Almoço início':'11:30','Almoço fim':'12:30'})};}
function v26Jorn(sec){const c=v26AutoCfg();const std={...V26_JORN_STD,...(c['Jornada padrão']||{})};const base={...v26JornDefault(sec),Entrada:std.Entrada,Saída:std.Saída};const o=(c['Jornada por setor']||{})[sec]||{};const r={...base};for(const k of ['Entrada','Saída','Almoço início','Almoço fim'])if(o[k])r[k]=o[k];return r;}
function v26JornFill(f,sec){if(!f)return;const j=v26Jorn(sec);for(const k of ['Entrada','Saída','Almoço início','Almoço fim'])if(f.elements[k])f.elements[k].value=j[k];}
const v26AutoSkip=e=>e.Situação==='Afastado'||/dispensad/i.test(e['Regime de ponto']||'');
function v26AutoKind(sec,people){const k=v25N(sec);if(/ESCRITORIO|ADMINISTRA|GERENCIA/.test(k))return 'segsex';if(people.length&&people.every(e=>/VIGIA|GUARDA|PORTEIRO|SEGURAN/.test(v25N(e.Cargo||''))))return '12x36';return '5x2';}
function v26AutoGroups(over){const g=new Map();for(const e of v26Staff()){if(v26AutoSkip(e))continue;if(!over&&v26CurrentPattern(e))continue;const k=v26Sector(e);if(!g.has(k))g.set(k,[]);g.get(k).push(e);}return [...g.entries()].sort((a,b)=>a[0].localeCompare(b[0],'pt-BR'));}
/* Rodízio legal: ciclo de N semanas, 2 folgas por semana, nunca mais que a trava de dias seguidos,
   folga no domingo pelo menos 1 vez a cada N semanas; as folgas do setor são espalhadas para cumprir o mínimo por dia. */
const v26CycCache=new Map();
function v26Cycles(L,maxRun){const key=L+'|'+maxRun;if(v26CycCache.has(key))return v26CycCache.get(key);const pairs=[];for(let a=0;a<7;a++)for(let b=a+1;b<7;b++)pairs.push([a,b]);
 const out=[];const idx=new Array(L).fill(0);
 while(true){const weeks=idx.map(i=>pairs[i]);
  if(weeks.some(w=>w[1]===6)){const off=[];for(const w of weeks)for(let d=0;d<7;d++)off.push(w.includes(d));const n=off.length;let run=0,best=0;for(let i=0;i<2*n;i++){if(off[i%n])run=0;else{run++;if(run>best)best=run;}}
   if(best<=maxRun){const cons=weeks.filter(w=>w[1]-w[0]===1).length,sat=weeks.filter(w=>w.includes(5)).length,sun=weeks.filter(w=>w.includes(6)).length;out.push({weeks,q:(L-cons)*3+(sun>1?sun-1:0)*2+(sat?0:1)});}}
  let k=0;while(k<L){idx[k]++;if(idx[k]<pairs.length)break;idx[k]=0;k++;}if(k===L)break;}
 out.sort((a,b)=>a.q-b.q);v26CycCache.set(key,out);return out;}
function v26AutoCycle(people,min,L,maxRun){const cyc=v26Cycles(L,maxRun);const off=Array.from({length:L},()=>new Array(7).fill(0)),lead=Array.from({length:L},()=>new Array(7).fill(0));const used=new Map();const out=new Map();const n=people.length;
 const isLead=e=>/^(ENC|LIDER|SUPERV|COORD)/.test(v25N(e.Cargo||''));const order=[...people].sort((a,b)=>isLead(b)-isLead(a));
 for(const e of order){const L1=isLead(e);let best=null;
  for(let ci=0;ci<cyc.length;ci++){const c=cyc[ci];let mx=0,short=0,lo=0;
   for(let w=0;w<L;w++)for(const d of c.weeks[w]){const o=off[w][d]+1;if(o>mx)mx=o;if(n-o<min)short++;if(L1)lo+=lead[w][d];}
   const score=short*10000+mx*100+lo*20+c.q+(used.get(ci)||0)*2;if(!best||score<best.score)best={score,ci};}
  const c=cyc[best.ci];used.set(best.ci,(used.get(best.ci)||0)+1);for(let w=0;w<L;w++)for(const d of c.weeks[w]){off[w][d]++;if(L1)lead[w][d]++;}
  out.set(e._id,c.weeks.map(w=>w.map(pos=>(pos+1)%7)));}
 const work=Array.from({length:7},(_,pos)=>Math.min(...off.map(wk=>n-wk[pos])));return {cyc:out,work:[work[6],...work.slice(0,6)]};}
function v26AutoPairs(people,min){const off=[0,0,0,0,0,0,0],out=new Map();const n=people.length;
 const order=[...people].sort((a,b)=>(/^(ENC|LIDER|SUPERV|COORD)/.test(v25N(b.Cargo||''))?1:0)-(/^(ENC|LIDER|SUPERV|COORD)/.test(v25N(a.Cargo||''))?1:0));
 const leadOff=[0,0,0,0,0,0,0];
 for(const e of order){const lead=/^(ENC|LIDER|SUPERV|COORD)/.test(v25N(e.Cargo||''));let best=null;
  for(let d=0;d<7;d++){const d2=(d+1)%7;const score=Math.max(off[d],off[d2])*10+(lead?(leadOff[d]+leadOff[d2])*5:0)+(n-Math.max(off[d],off[d2])-1<min?1000:0)+((d===6||d===0)?0:0.1);if(!best||score<best.score)best={d,d2,score};}
  off[best.d]++;off[best.d2]++;if(lead){leadOff[best.d]++;leadOff[best.d2]++;}out.set(e._id,[best.d,best.d2]);}
 return {pairs:out,work:off.map(o=>n-o)};}
function v26AutoOpen(over=false){const groups=v26AutoGroups(over);const mins=v26AutoCfg()['Mínimo por setor']||{};
 const start=v26Mon(v26Add(v25Today(),7));
 v25Modal('v26-auto','Gerar escala automática',`<form id="v26-auto-form" class="form-grid">
  <p class="v25-wide muted">O sistema monta a escala de cada setor: <b>5x2</b> com o par de folgas espalhado entre as pessoas (nunca mais de 5 dias seguidos, respeitando o mínimo por dia das Configurações do RH), <b>segunda a sexta</b> para escritório e gerência, e <b>12x36</b> para vigias. Quem é dispensado de ponto ou está afastado fica de fora. Depois é só entrar em Configurador de escala e alterar quem precisar.</p>
  <label class="field"><span>Início da escala *</span><input type="date" name="Início" value="${start}" required></label>
  <label class="field"><span>Fim da escala</span><input type="date" name="Término" value=""><small class="muted">Vazio = sem data para acabar</small></label>
  <label class="field"><span>Folga no domingo pelo menos a cada</span><select name="sunEvery"><option value="2">2 semanas (revezamento quinzenal)</option><option value="3" selected>3 semanas</option><option value="4">4 semanas</option></select></label>
  <label class="v25-check v25-wide"><input type="checkbox" name="over" ${over?'checked':''} data-v26auto="reload"> Refazer também quem já tem escala</label>
  <p class="v25-wide muted"><b>Regras usadas no 5x2:</b> 2 folgas por semana (DSR); nunca mais de ${Math.min(6,Number(v26AutoCfg()['Máx dias seguidos'])||6)} dias seguidos de trabalho (trava das Configurações do RH; a lei não permite passar do 7º dia); folga coincidindo com o domingo de forma periódica, no intervalo escolhido (CLT art. 67 e Lei 605/49; para mulheres a CLT, art. 386, pede revezamento quinzenal). Confirme a regra com a contabilidade.</p>
  <div class="v25-wide table-scroll"><table class="data-table"><thead><tr><th></th><th>Setor</th><th>Pessoas</th><th>Tipo</th><th>Entrada</th><th>Saída</th><th>Almoço</th><th>Mínimo/dia</th></tr></thead><tbody>
  ${groups.map(([sec,people],i)=>{const kind=v26AutoKind(sec,people),night=kind==='12x36';return `<tr data-sec="${esc(sec)}"><td><input type="checkbox" name="on" ${sec==='Sem setor'?'':'checked'}></td><td><b>${esc(sec)}</b></td><td>${people.length}</td>
   <td><select name="kind"><option value="5x2" ${kind==='5x2'?'selected':''}>5x2 com rodízio (sábados e domingos alternados)</option><option value="segsex" ${kind==='segsex'?'selected':''}>Seg a sex (folga sáb e dom)</option><option value="12x36" ${night?'selected':''}>12x36</option></select></td>
   <td><input type="time" name="ent" value="${night?'19:00':v26Jorn(sec).Entrada}"></td><td><input type="time" name="sai" value="${night?'07:00':v26Jorn(sec).Saída}"></td>
   <td class="v25-nw"><input type="time" name="ai" value="${night?'':v26Jorn(sec)['Almoço início']}"> – <input type="time" name="af" value="${night?'':v26Jorn(sec)['Almoço fim']}"></td><td>${Number(mins[sec])||0}</td></tr>`;}).join('')||'<tr><td colspan="8">Todos já têm escala. Marque "Refazer também quem já tem escala" para gerar de novo.</td></tr>'}</tbody></table></div>
  <div class="v25-wide" id="v26-auto-prev"></div></form>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="v26-auto">Cancelar</button><button type="button" class="secondary-button" data-v26="autoPrev">Ver prévia</button><button type="button" class="primary-button" data-v26="autoSave">Gerar e salvar</button>`);v26Wide('v26-auto');v26AutoPreview();}
function v26AutoPlan(){const f=document.getElementById('v26-auto-form');if(!f)return null;const over=f.over.checked;const groups=new Map(v26AutoGroups(over));const mins=v26AutoCfg()['Mínimo por setor']||{};const plan=[];
 for(const tr of f.querySelectorAll('tr[data-sec]')){if(!tr.querySelector('[name="on"]').checked)continue;const sec=tr.dataset.sec,people=groups.get(sec)||[];const g=n=>tr.querySelector(`[name="${n}"]`).value;const kind=g('kind');
  const base={Entrada:g('ent'),Saída:g('sai'),'Almoço início':g('ai'),'Almoço fim':g('af')};let res;
  if(kind==='5x2'){const L=Number(f.elements.sunEvery.value)||3,maxRun=Math.min(6,Number(v26AutoCfg()['Máx dias seguidos'])||6);const r=v26AutoCycle(people,Number(mins[sec])||0,L,maxRun);res=people.map(e=>({e,rec:{...base,Modo:'Ciclo',Ciclo:r.cyc.get(e._id),Folgas:r.cyc.get(e._id)[0],Escala:'5x2'}}));plan.push({sec,kind,res,work:r.work,min:Number(mins[sec])||0});}
  else if(kind==='segsex'){res=people.map(e=>({e,rec:{...base,Modo:'Fixa',Folgas:[6,0],Escala:'5x2'}}));plan.push({sec,kind,res,work:[0,people.length,people.length,people.length,people.length,people.length,0],min:Number(mins[sec])||0});}
  else{res=people.map((e,i)=>({e,rec:{...base,Modo:'12x36',Folgas:[],Escala:'12x36',startShift:i%2}}));const half=Math.ceil(people.length/2);plan.push({sec,kind,res,work:[0,1,2,3,4,5,6].map(()=>`${half}/${people.length-half}`),min:Number(mins[sec])||0});}}
 return {f,plan,Início:f.elements['Início'].value,Término:f.elements['Término']?.value||''};}
function v26AutoPreview(){const P=v26AutoPlan(),o=document.getElementById('v26-auto-prev');if(!P||!o)return;
 o.innerHTML=P.plan.length?`<h4>Prévia: menor número de pessoas trabalhando em cada dia da semana (em todo o rodízio)</h4><div class="table-scroll"><table class="data-table"><thead><tr><th>Setor</th>${V26_DOW.map(d=>`<th>${d}</th>`).join('')}<th>Folgas de cada um</th></tr></thead><tbody>${P.plan.map(p=>`<tr><td><b>${esc(p.sec)}</b>${p.min?` <small>mín. ${p.min}</small>`:''}</td>${p.work.map(w=>`<td class="${typeof w==='number'&&p.min&&w<p.min&&p.kind==='5x2'?'v26-aus':''}">${w}</td>`).join('')}<td><small>${p.res.map(x=>`${esc(v26First?v26First(x.e['Nome completo']):x.e['Nome completo'])}: ${x.rec.Modo==='12x36'?'12x36':x.rec.Modo==='Ciclo'?x.rec.Ciclo.map(w=>w.map(d=>V26_DOW[d]).join('+')).join(' / '):x.rec.Folgas.map(d=>V26_DOW[d]).join('+')}`).join(' · ')}</small></td></tr>`).join('')}</tbody></table></div>${P.plan.some(p=>p.kind==='5x2'&&p.min&&p.work.some(w=>w<p.min))?'<p class="notice">Algum setor fica abaixo do mínimo em algum dia: não há gente suficiente para 2 folgas por pessoa com esse mínimo. Reduza o mínimo ou ajuste à mão depois.</p>':''}`:'';}
async function v26AutoSave(btn){const P=v26AutoPlan();if(!P||!P.f.reportValidity())return;const all=P.plan.flatMap(p=>p.res);if(!all.length)return notify('Nenhum setor marcado.',true);
 if(P.Término&&P.Término<P.Início)return notify('O fim da escala é antes do início.',true);if(!confirm(`Gerar escala para ${all.length} colaborador(es) de ${v25BR(P.Início)}${P.Término?' até '+v25BR(P.Término):' sem data para acabar'}?`))return;btn.disabled=true;let ok=0,fail=0;
 for(const {e,rec} of all){const ini=rec.startShift?v26Add(P.Início,1):P.Início;const r={...v26Stamp(),_tipo:'Padrão','Colaborador ID':e._id,Colaborador:e['Nome completo'],Setor:v26Sector(e),Início:rec.Modo==='Ciclo'?v26Mon(ini):ini,...(rec.Ciclo?{Ciclo:rec.Ciclo}:{}),Término:P.Término||'',Entrada:rec.Entrada,Saída:rec.Saída,'Almoço início':rec['Almoço início'],'Almoço fim':rec['Almoço fim'],Modo:rec.Modo,Folgas:rec.Folgas,Observações:'Gerada automaticamente',Situação:'Ativa',Escala:rec.Escala,'Atualizado por':sessionUser?.username||''};
  try{await v26ClosePrevious(e,r);await v26Put(r);ok++;btn.textContent=`Salvando ${ok}/${all.length}...`;}catch{fail++;}}
 v25Close('v26-auto');render();notify(`Escala gerada para ${ok} colaborador(es)${fail?` · ${fail} falharam (tente de novo)`:''}. Confira em Escala da semana e altere quem precisar.`,!!fail);}
window.addEventListener('click',async e=>{const b=e.target.closest('[data-v26="autoOpen"],[data-v26="autoPrev"],[data-v26="autoSave"]');if(!b)return;e.stopImmediatePropagation();
 try{const a=b.dataset.v26;if(a==='autoOpen')v26AutoOpen();else if(a==='autoPrev')v26AutoPreview();else await v26AutoSave(b);}catch(err){notify(err.message||String(err),true);}},true);
window.addEventListener('change',e=>{if(!e.target.closest('#v26-auto-form'))return;if(e.target.dataset.v26auto==='reload'){const ov=e.target.checked;v25Close('v26-auto');v26AutoOpen(ov);return;}v26AutoPreview();});

/* ============ 2.7.1 · Impressão: escala individual, escala do setor e termo de adesão ============ */
function v26PrintWin(title,body){const w=window.open('','_blank');if(!w)return notify('Libere as janelas (pop-up) para imprimir.',true);const farm=esc(sessionUser?.farmName||'');
 w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{font-family:Arial,sans-serif;color:#111;margin:18px;font-size:11px}h1{font-size:16px;margin:2px 0 4px;text-align:center}h2{font-size:13px;margin:16px 0 6px}.farm{text-align:center;font-size:11px;color:#333}.sub{text-align:center;color:#444;margin-bottom:10px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #999;padding:3px 4px;text-align:center}td.l,th.l{text-align:left}th{background:#eee}.F{background:#fde68a;font-weight:700}.A{background:#e5e7eb}.page{page-break-after:always}.page:last-child{page-break-after:auto}.sig{display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:40px}.sig div{border-top:1px solid #111;text-align:center;padding-top:4px}.txt{font-size:12px;line-height:1.55;text-align:justify}.sign td{height:30px}.bar{text-align:right;margin-bottom:8px}@media print{.bar{display:none}@page{size:landscape;margin:10mm}}</style></head><body><div class="bar"><button onclick="print()">Imprimir / salvar em PDF</button></div>${body.replace(/%FARM%/g,farm)}</body></html>`);w.document.close();}
function v26PrintOne(id,from,to){const e=v26Emp(id);if(!e)return;const p=v26CurrentPattern(e);const days=v26Days(from,to);
 v26PrintWin('Escala — '+e['Nome completo'],`<div class="page"><div class="farm">%FARM%</div><h1>ESCALA DE TRABALHO</h1><div class="sub">${esc(e['Nome completo'])} · matrícula ${esc(e.Matrícula||'—')} · ${esc(e.Cargo||'')} · ${esc(v26Sector(e))}<br>${v25BR(from)} a ${v25BR(to)}${p?' · '+esc(v26FolgaTxt(p)):''}</div>
 <table><thead><tr><th>Data</th><th class="l">Dia</th><th>Escala</th><th>Almoço</th></tr></thead><tbody>${days.map(d=>{const x=v26Day(e,d);return `<tr><td>${v25BR(d)}</td><td class="l">${V26_DOW_FULL[v26Dow(d)]}</td><td class="${x.kind==='off'?'F':x.kind==='aus'?'A':''}">${esc(v26DayTxt(x))}</td><td>${x.kind==='work'&&x.ai?esc(x.ai)+' às '+esc(x.af):''}</td></tr>`;}).join('')}</tbody></table>
 <div class="sig"><div>${esc(e['Nome completo'])}<br>Colaborador(a) — ciente</div><div>Responsável<br>%FARM%</div></div></div>`);}
function v26PrintSector(sec){const people=v26Staff().filter(e=>v26Sector(e)===sec&&e.Situação!=='Afastado');if(!people.length)return notify('Setor sem colaboradores.',true);
 const pats=people.map(e=>v26CurrentPattern(e));const L=Math.max(1,...pats.map(p=>p?.Modo==='Ciclo'?p.Ciclo.length:1));const weeks=Math.max(4,L*2);const from=v26Mon(v26S.week||v25Today()),to=v26Add(from,weeks*7-1);const days=v26Days(from,to);
 const chunks=[];for(let i=0;i<days.length;i+=14)chunks.push(days.slice(i,i+14));
 const grid=chunks.map((ch,ci)=>`<div class="page"><div class="farm">%FARM%</div><h1>ESCALA DE TRABALHO — ${esc(sec.toUpperCase())}</h1><div class="sub">${v25BR(ch[0])} a ${v25BR(ch[ch.length-1])} · folha ${ci+1} de ${chunks.length} · T = trabalho (horário ao lado do nome) · F = folga</div>
 <table><thead><tr><th class="l">Colaborador</th><th>Horário</th>${ch.map(d=>`<th>${V26_DOW[v26Dow(d)]}<br>${v25BR(d).slice(0,5)}</th>`).join('')}</tr></thead><tbody>${people.map((e,i)=>{const p=pats[i];return `<tr><td class="l">${esc(e['Nome completo'])}<br><small>${esc(e.Matrícula||'')} · ${esc(e.Cargo||'')}</small></td><td>${p?esc(p.Entrada+'–'+p.Saída):'—'}</td>${ch.map(d=>{const x=v26Day(e,d);return `<td class="${x.kind==='off'?'F':x.kind==='aus'?'A':''}">${x.kind==='work'?(x.ini&&p&&x.ini!==p.Entrada?esc(x.ini):'T'):x.kind==='off'?'F':x.kind==='aus'?esc(x.label.slice(0,3)):'—'}</td>`;}).join('')}</tr>`;}).join('')}
 <tr><th class="l" colspan="2">Trabalhando no dia</th>${ch.map(d=>`<th>${people.filter(e=>v26Day(e,d).kind==='work').length}</th>`).join('')}</tr></tbody></table></div>`).join('');
 const ex=pats.find(p=>p)||{};const jorn=ex.Entrada?`das ${ex.Entrada} às ${ex.Saída}${ex['Almoço início']?`, com intervalo das ${ex['Almoço início']} às ${ex['Almoço fim']}`:''}`:'conforme a escala anexa';
 const is12=pats.some(p=>p?.Modo==='12x36');
 const termo=`<div class="page"><div class="farm">%FARM%</div><h1>TERMO DE ADESÃO À ESCALA DE TRABALHO</h1><div class="sub">Setor: ${esc(sec)}</div>
 <p class="txt">Os colaboradores abaixo relacionados, lotados no setor <b>${esc(sec)}</b>, declaram ter recebido, lido e compreendido a escala de trabalho do setor, com início em <b>${v25BR(from)}</b>, ${is12?'no regime de <b>12 horas de trabalho por 36 horas de descanso</b>, conforme o art. 59-A da CLT':`com jornada ${esc(jorn)}, em regime de <b>revezamento</b>, com <b>duas folgas por semana</b>`}, e concordam com a sua aplicação.</p>
 <p class="txt">Ficam cientes de que: (1) o descanso semanal remunerado é garantido em todas as semanas e, em razão da atividade contínua da granja, as folgas são distribuídas em revezamento, coincidindo periodicamente com o domingo (art. 67 da CLT e Lei 605/49); (2) eventuais alterações da escala serão comunicadas com antecedência; (3) as marcações de ponto devem ser registradas em todas as entradas, intervalos e saídas; (4) trocas de folga entre colegas dependem de autorização prévia do responsável pelo setor.</p>
 <table class="sign"><thead><tr><th>#</th><th class="l">Nome</th><th>Matrícula</th><th class="l">Cargo</th><th style="width:30%">Assinatura</th><th style="width:11%">Data</th></tr></thead><tbody>${people.map((e,i)=>`<tr><td>${i+1}</td><td class="l">${esc(e['Nome completo'])}</td><td>${esc(e.Matrícula||'')}</td><td class="l">${esc(e.Cargo||'')}</td><td></td><td>___/___/____</td></tr>`).join('')}</tbody></table>
 <div class="sig"><div>Responsável pelo setor</div><div>Empregador<br>%FARM%</div></div></div>`;
 v26PrintWin('Escala e termo — '+sec,grid+termo);}
window.addEventListener('click',e=>{const b=e.target.closest('[data-v26="printOne"],[data-v26="printSector"]');if(!b)return;e.stopImmediatePropagation();
 try{if(b.dataset.v26==='printOne')v26PrintOne(b.dataset.id,b.dataset.from,b.dataset.to);else v26PrintSector(b.dataset.sector);}catch(err){notify(err.message||String(err),true);}},true);

/* jornada do setor ao escolher o colaborador numa escala nova */
window.addEventListener('change',e=>{const t=e.target;if(t?.name!=='emp')return;const f=t.closest('#v26-pat-form');if(!f||f.dataset.id)return;const emp=v26Emp(t.value);if(emp)v26JornFill(f,v26Sector(emp));},true);

/* Aplica a jornada do setor às escalas ativas (menos 12x36), a partir de uma data, sem mexer no passado nem no rodízio das folgas */
async function v26ApplyJornada(from,onlySec){let n=0;const K=['Entrada','Saída','Almoço início','Almoço fim'];
 for(const p of v26Patterns()){if(p.Modo==='12x36'||(p.Término&&p.Término<from))continue;const e=v26Emp(p['Colaborador ID']);const sec=e?v26Sector(e):(p.Setor||'');if(onlySec&&!onlySec.includes(sec))continue;
  const j=v26Jorn(sec);if(K.every(k=>(p[k]||'')===(j[k]||'')))continue;
  if((p.Início||'')>=from){await v26Put({...p,...j,_updated:new Date().toISOString()});n++;continue;}
  const phased=p.Modo==='Ciclo'||p.Modo==='Rodízio';const start=phased?v26Mon(from)<from?v26Add(v26Mon(from),7):v26Mon(from):from;
  const w=Math.round((v26D(start)-v26D(v26Mon(p.Início)))/(7*864e5));const rec={...p,...v26Stamp(),...j,Início:start,'Jornada ajustada de':p._id,Observações:((p.Observações||'')+' · Jornada do setor aplicada').replace(/^ · /,'')};
  if(p.Modo==='Ciclo'&&Array.isArray(p.Ciclo)){const L=p.Ciclo.length;rec.Ciclo=p.Ciclo.map((_,i)=>p.Ciclo[(((i+w)%L)+L)%L]);rec.Folgas=rec.Ciclo[0];}
  if(p.Modo==='Rodízio')rec.Folgas=(p.Folgas||[]).map(d=>(((Number(d)+w)%7)+7)%7);
  await v26Put({...p,Término:v26Add(start,-1),_updated:new Date().toISOString()});await v26Put(rec);n++;}
 return n;}
