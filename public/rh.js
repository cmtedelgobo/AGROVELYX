/* AGROVELYX /RH (futuro Stratéchne RH)
   Abre em /rh com menu próprio e o mesmo login do AgroVelyx.
   Colaboradores (matrícula automática, CPF, PIS), Cargos e setores, Escalas (5x2 + travas), Calendário de feriados,
   Relógio de ponto (em teste), Ocorrências, Férias e ausências, Treinamentos (terceiros, comunicado, lista de presença,
   certificado com código), ASO, CAT, Configurações. Anexos no R2. */
'use strict';

const RH_MODE=location.pathname.startsWith('/rh');
const RH_CFG_TYPE='RH Configuração';
const RH_SETORES_PADRAO=['Gestação','Maternidade','Creche','Terminação','Fábrica de Ração','Administração','Manutenção','Conservação e limpeza'];

/* ========================== Utilidades gerais ========================== */
const rhT=()=>v25Today();
const rhAddMonths=(iso,n)=>{if(!iso)return '';const d=v26D(iso);const day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+Number(n||0));const last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();d.setDate(Math.min(day,last));return v25Iso(d);};
const rhDiff=(a,b)=>Math.round((v26D(b)-v26D(a))/864e5);
const rhDigits=s=>String(s||'').replace(/\D/g,'');
function rhCpfOk(c){const d=rhDigits(c);if(d.length!==11||/^(\d)\1{10}$/.test(d))return false;const calc=n=>{let s=0;for(let i=0;i<n;i++)s+=Number(d[i])*(n+1-i);const r=(s*10)%11;return r===10?0:r;};return calc(9)===Number(d[9])&&calc(10)===Number(d[10]);}
function rhPisOk(p){const d=rhDigits(p);if(d.length!==11||/^(\d)\1{10}$/.test(d))return false;const w=[3,2,9,8,7,6,5,4,3,2];let s=0;for(let i=0;i<10;i++)s+=Number(d[i])*w[i];let r=11-(s%11);if(r>=10)r=0;return r===Number(d[10]);}
const rhCpfFmt=c=>{const d=rhDigits(c);return d.length===11?`${d.slice(0,3)}.${d.slice(3,6)}.${d.slice(6,9)}-${d.slice(9)}`:(c||'');};
const rhPisFmt=p=>{const d=rhDigits(p);return d.length===11?`${d.slice(0,3)}.${d.slice(3,8)}.${d.slice(8,10)}-${d.slice(10)}`:(p||'');};
const rhCpfMask=c=>{const d=rhDigits(c);return d.length===11?`***.${d.slice(3,6)}.${d.slice(6,9)}-**`:'';};
const rhUser=()=>sessionUser?.name||sessionUser?.username||'';
const rhList=t=>data.records[t]||[];
async function rhPut(type,rec){await api('/api/records',{method:'POST',body:JSON.stringify({id:rec._id,type,value:rec})});data.records[type]??=[];const l=data.records[type];const i=l.findIndex(x=>x._id===rec._id);if(i>=0)l[i]=rec;else l.unshift(rec);return rec;}
const rhNew=(old={})=>{const now=new Date().toISOString();return {_id:old._id||crypto.randomUUID(),_created:old._created||now,_updated:now,'Lançado por':old['Lançado por']||rhUser()};};
const rhModal=(id,title,body,footer,wide)=>{v25Modal(id,title,body,footer);if(wide)v26Wide(id);};
const rhClose=id=>v25Close(id);
const rhFormVals=f=>{const v={};for(const el of f.elements){if(!el.name||el.type==='file'||el.type==='button')continue;if(el.type==='checkbox'){if(el.dataset.multi)continue;v[el.name]=el.checked;}else if(el.type==='radio'){if(el.checked)v[el.name]=el.value;}else v[el.name]=String(el.value).trim();}return v;};
const rhF={
 text:(n,l,v='',o={})=>`<label class="field ${o.wide?'v25-wide':''}"><span>${esc(l)}${o.req?' *':''}</span><input name="${esc(n)}" value="${esc(v??'')}" ${o.req?'required':''} ${o.ph?`placeholder="${esc(o.ph)}"`:''} ${o.type?`type="${o.type}"`:''} ${o.mode?`inputmode="${o.mode}"`:''} maxlength="${o.max||200}"></label>`,
 date:(n,l,v='',o={})=>`<label class="field"><span>${esc(l)}${o.req?' *':''}</span><input type="date" name="${esc(n)}" value="${esc(v||'')}" ${o.req?'required':''}></label>`,
 time:(n,l,v='')=>`<label class="field"><span>${esc(l)}</span><input type="time" name="${esc(n)}" value="${esc(v||'')}"></label>`,
 num:(n,l,v='',o={})=>`<label class="field"><span>${esc(l)}${o.req?' *':''}</span><input type="number" name="${esc(n)}" value="${esc(v??'')}" min="${o.min??0}" step="${o.step||'any'}" ${o.req?'required':''} inputmode="decimal"></label>`,
 sel:(n,l,opts,v='',o={})=>`<label class="field ${o.wide?'v25-wide':''}"><span>${esc(l)}${o.req?' *':''}</span><select name="${esc(n)}" ${o.req?'required':''}>${o.blank!==false?'<option value="">Selecione</option>':''}${opts.map(x=>{const [val,lab]=Array.isArray(x)?x:[x,x];return `<option value="${esc(val)}" ${String(v)===String(val)?'selected':''}>${esc(lab)}</option>`;}).join('')}</select></label>`,
 area:(n,l,v='',o={})=>`<label class="field v25-wide"><span>${esc(l)}${o.req?' *':''}</span><textarea name="${esc(n)}" rows="${o.rows||3}" maxlength="${o.max||2000}" ${o.req?'required':''}>${esc(v||'')}</textarea></label>`,
 emp:(n,l,v='',o={})=>`<label class="field wide rh-emp-search-field"><span>Buscar colaborador</span><input type="search" class="rh-emp-search" data-for="${esc(n)}" placeholder="Digite nome, matrícula ou setor" autocomplete="off"></label>`+rhF.sel(n,l,v26Staff().concat(o.inactive?(rhList('Colaboradores').filter(x=>['Inativo','Desligado'].includes(x.Situação))):[]).map(e=>[e._id,`${e.Matrícula?e.Matrícula+' · ':''}${e['Nome completo']} — ${v26Sector(e)}`]),v,{req:o.req,wide:true}),
};
const rhEmpName=id=>{const e=v26Emp(id);return e?e['Nome completo']:'';};
const rhEmpLabel=e=>e?`${e.Matrícula?e.Matrícula+' · ':''}${e['Nome completo']}`:'';

/* ============================ Configuração ============================ */
const RH_CFG_DEFAULT={UF:'PR',Município:'Ponta Grossa','Código IBGE':'4119905','Feriados personalizados':[{data:'09-15',nome:'Aniversário de Ponta Grossa',tipo:'Municipal'},{data:'07-26',nome:"Sant'Ana, padroeira de Ponta Grossa (conferir)",tipo:'Municipal'}],'Dias sem trabalho':{},'Mínimo por setor':{},'Máx dias seguidos':6,'Descanso mínimo (h)':11,'Prazo ASO padrão (meses)':12,'Prazo ASO por cargo':{},'Estaduais ocultos':[],'Jornada padrão':{Entrada:'07:30',Saída:'16:54'},'Jornada por setor':{}};
function rhCfg(){const r=rhList(RH_CFG_TYPE)[0];return {...RH_CFG_DEFAULT,...(r||{})};}
async function rhSaveCfg(patch){const old=rhList(RH_CFG_TYPE)[0]||{};const rec={...RH_CFG_DEFAULT,...old,...patch,...rhNew(old),'Alterado por':rhUser()};await rhPut(RH_CFG_TYPE,rec);rhHolCache.clear();return rec;}

/* ======================== Feriados e calendário ======================== */
function rhEaster(y){const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mo=Math.floor((h+l-7*m+114)/31),da=((h+l-7*m+114)%31)+1;return `${y}-${String(mo).padStart(2,'0')}-${String(da).padStart(2,'0')}`;}
/* Estaduais: datas conhecidas; confira na lei do seu estado e ajuste em Calendário (é possível ocultar ou incluir). */
const RH_ESTADUAIS={AL:[['06-24','São João'],['06-29','São Pedro']],AM:[['09-05','Elevação do Amazonas a província']],CE:[['03-19','São José, padroeiro do Ceará']],DF:[['11-30','Dia do Evangélico']],MA:[['07-28','Adesão do Maranhão à Independência']],MS:[['10-11','Criação do Estado de Mato Grosso do Sul']],PA:[['08-15','Adesão do Pará à Independência']],PR:[['12-19','Emancipação política do Paraná (conferir: Lei 18.384/2014)']],RJ:[['04-23','Dia de São Jorge']],RN:[['10-03','Mártires de Cunhaú e Uruaçu']],RS:[['09-20','Revolução Farroupilha']],SP:[['07-09','Revolução Constitucionalista']],TO:[['10-05','Criação do Estado do Tocantins']]};
const RH_UFS=['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];
const rhHolCache=new Map();
function rhHolidays(y){if(rhHolCache.has(y))return rhHolCache.get(y);const cfg=rhCfg(),E=rhEaster(y),out=[];const add=(date,nome,tipo,extra={})=>out.push({date,nome,tipo,...extra});
 [['01-01','Confraternização Universal'],['04-21','Tiradentes'],['05-01','Dia do Trabalho'],['09-07','Independência do Brasil'],['10-12','Nossa Senhora Aparecida'],['11-02','Finados'],['11-15','Proclamação da República'],['11-20','Dia Nacional de Zumbi e da Consciência Negra'],['12-25','Natal']].forEach(([d,n])=>add(`${y}-${d}`,n,'Nacional'));
 add(v26Add(E,-2),'Sexta-feira Santa','Nacional');
 add(v26Add(E,-48),'Carnaval (segunda-feira)','Facultativo');add(v26Add(E,-47),'Carnaval (terça-feira)','Facultativo');add(v26Add(E,-46),'Quarta-feira de Cinzas (até 14h)','Facultativo');add(v26Add(E,60),'Corpus Christi','Facultativo');
 add(`${y}-10-28`,'Dia do Servidor Público','Facultativo');add(`${y}-12-24`,'Véspera de Natal (após 14h)','Facultativo');add(`${y}-12-31`,'Véspera de Ano-Novo (após 14h)','Facultativo');
 for(const [d,n] of (RH_ESTADUAIS[cfg.UF]||[]))if(!(cfg['Estaduais ocultos']||[]).includes(d))add(`${y}-${d}`,n,'Estadual');
 for(const f of (cfg['Feriados personalizados']||[])){const date=/^\d{4}-/.test(f.data)?f.data:`${y}-${f.data}`;if(date.slice(0,4)===String(y))add(date,f.nome,f.tipo||'Municipal',{custom:true,key:f.data});}
 out.sort((a,b)=>a.date.localeCompare(b.date));rhHolCache.set(y,out);return out;}
function rhHolidayOn(iso){if(!iso)return null;const l=rhHolidays(Number(iso.slice(0,4))).filter(h=>h.date===iso);if(!l.length)return null;const main=l.find(h=>h.tipo!=='Facultativo')||l[0];return {...main,all:l,off:!!rhCfg()['Dias sem trabalho']?.[iso]};}
const RH_HOL_COLORS={Nacional:'rh-h-nac',Estadual:'rh-h-est',Municipal:'rh-h-mun',Facultativo:'rh-h-fac'};

/* Escalas: feriados e "granja não trabalha" entram na escala */
const rhV26DayBase=v26Day;
v26Day=function(emp,iso){const d=rhV26DayBase(emp,iso);const h=rhHolidayOn(iso);if(!h)return d;
 if(h.off&&d.kind!=='aus'&&!(d.adj&&d.kind==='work'))return {kind:'hol',label:h.nome,min:0,hol:h};d.hol=h;return d;};
const rhV26CellBase=v26Cell;
v26Cell=function(d){if(d.kind==='hol')return `<span class="rh-hol-off" title="${esc(d.label)}">Feriado</span>`;return rhV26CellBase(d)+(d.hol&&d.kind==='work'?`<small class="rh-holtag" title="${esc(d.hol.nome)}">${esc(d.hol.tipo==='Facultativo'?'facultativo':'feriado')}</small>`:'');};
const rhV26TxtBase=v26DayTxt;
v26DayTxt=function(d){if(d.kind==='hol')return 'FERIADO ('+d.label+')';return rhV26TxtBase(d)+(d.hol&&d.kind==='work'?` (feriado: ${d.hol.nome})`:'');};

/* ========================= Travas da escala ========================= */
function rhEscalaAlerts(staff,days){const cfg=rhCfg(),maxRun=Number(cfg['Máx dias seguidos'])||6,rest=(Number(cfg['Descanso mínimo (h)'])||11)*60,minSec=cfg['Mínimo por setor']||{};const out=[];
 const from=v26Add(days[0],-13);const span=v26Days(from,days[days.length-1]);
 for(const e of staff){const g=span.map(d=>({d,x:v26Day(e,d)}));let run=0;
  for(let i=0;i<g.length;i++){const {d,x}=g[i];if(x.kind==='work'){run++;if(run>maxRun&&d>=days[0])out.push({kind:'run',sev:'alta',emp:e,d,msg:`${e['Nome completo']}: ${run}º dia seguido de trabalho em ${v25BR(d)} (máximo ${maxRun}).`});}else run=0;
   if(i>0&&d>=days[0]&&x.kind==='work'&&g[i-1].x.kind==='work'){const a=g[i-1].x,b=x;const ai=v26Min(a.ini),af=v26Min(a.fim),bi=v26Min(b.ini);if(ai!==null&&af!==null&&bi!==null){const end=af>=ai?af:af+1440;const r=1440+bi-end;if(r<rest)out.push({kind:'rest',sev:'alta',emp:e,d,msg:`${e['Nome completo']}: só ${v26H(r)} de descanso antes de ${v25BR(d)} (mínimo ${cfg['Descanso mínimo (h)']||11}h).`});}}
   if(d>=days[0]&&x.kind==='work'&&x.hol&&x.hol.tipo!=='Facultativo')out.push({kind:'hol',sev:'info',emp:e,d,msg:`${e['Nome completo']} escalado(a) no feriado ${x.hol.nome} (${v25BR(d)}).`});}}
 const sectors=[...new Set(staff.map(v26Sector))];
 for(const s of sectors){const min=Number(minSec[s]||0);if(!min)continue;const people=staff.filter(e=>v26Sector(e)===s);
  for(const d of days){if(rhHolidayOn(d)?.off)continue;const n=people.filter(e=>v26Day(e,d).kind==='work').length;if(n<min)out.push({kind:'min',sev:'alta',d,msg:`${s}: ${n} trabalhando em ${V26_DOW[v26Dow(d)]} ${v25BR(d)} (mínimo ${min}).`});}}
 return out;}
const rhWeekBase=v26WeekPage;
v26WeekPage=function(){rhWeekBase();const s=v26S,days=v26Days(s.week,v26Add(s.week,6)),staff=v26Visible(s.sector,s.text);const al=rhEscalaAlerts(staff,days);
 const hols=days.map(d=>rhHolidayOn(d)).filter(Boolean);
 const html=`<section class="panel rh-alerts ${al.some(a=>a.sev==='alta')?'rh-alerts-bad':'rh-alerts-ok'}"><h3>Travas da escala ${al.filter(a=>a.sev==='alta').length?`· ${al.filter(a=>a.sev==='alta').length} problema(s)`:'· tudo certo'}</h3>
  ${hols.length?`<p class="muted">Feriados na semana: ${hols.map(h=>`<span class="rh-chip ${RH_HOL_COLORS[h.tipo]}">${v26DM(h.date)} ${esc(h.nome)}${h.off?' · granja não trabalha':''}</span>`).join(' ')}</p>`:''}
  ${al.length?`<ul>${al.slice(0,40).map(a=>`<li class="rh-al-${a.sev}">${esc(a.msg)}</li>`).join('')}</ul>${al.length>40?`<p class="muted">+${al.length-40} aviso(s).</p>`:''}`:'<p class="muted">Nenhum setor abaixo do mínimo, ninguém passando do limite de dias seguidos e descanso entre jornadas respeitado.</p>'}
  <p class="muted">Regras: ${esc(String(rhCfg()['Máx dias seguidos']))} dias seguidos no máximo · ${esc(String(rhCfg()['Descanso mínimo (h)']))}h de descanso entre jornadas · mínimo por setor em <button type="button" class="table-action" data-rh="go" data-page="Configurações do RH">Configurações do RH</button>.</p></section>`;
 const anchor=content.querySelector('.v25-filters');anchor?.insertAdjacentHTML('afterend',html);};

/* ============================== Arquivos (R2) ============================== */
async function rhUpload(file,folder){if(!file)return null;if(file.size>10*1024*1024)throw Error(`${file.name}: maior que 10 MB.`);
 const r=await fetch(`/api/rh/files?folder=${encodeURIComponent(folder)}&name=${encodeURIComponent(file.name)}`,{method:'POST',credentials:'same-origin',headers:{'content-type':file.type||'application/octet-stream'},body:file});
 const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||`Erro ${r.status} ao enviar ${file.name}`);return {key:j.key,name:file.name,size:file.size,type:j.type,em:new Date().toISOString(),por:rhUser()};}
const rhFileInput=(label='Anexos (PDF ou foto, até 10 MB cada)')=>`<label class="field v25-wide"><span>${esc(label)}</span><input type="file" name="__files" multiple accept=".pdf,image/*"></label>`;
const rhFilesView=list=>(list||[]).length?`<div class="rh-files">${list.map(a=>`<a href="/api/rh/files?key=${encodeURIComponent(a.key)}" target="_blank" rel="noopener">📎 ${esc(a.name)}</a>`).join('')}</div>`:'';
async function rhCollectFiles(form,folder){const out=[];const inp=form.querySelector('input[name="__files"]');for(const f of (inp?.files||[]))out.push(await rhUpload(f,folder));return out;}
async function rhImgToJpeg(file,maxW=420,maxH=180){if(!file)return '';const url=URL.createObjectURL(file);try{const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(Error('Imagem inválida.'));i.src=url;});
 const s=Math.min(1,maxW/img.width,maxH/img.height);const c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.width*s));c.height=Math.max(1,Math.round(img.height*s));const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',0.85);}finally{URL.revokeObjectURL(url);}}
async function rhUrlToJpeg(src,maxW=420,maxH=180){if(!src)return '';const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(Error('Imagem inválida.'));i.src=src;});const s=Math.min(1,maxW/img.width,maxH/img.height);const c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.width*s));c.height=Math.max(1,Math.round(img.height*s));const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',0.85);}

/* ============================== WhatsApp ============================== */
function rhWaOpen(phone,msg){const p=v26Phone(phone);const mobile=/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
 const url=mobile?`https://wa.me/${p}?text=${encodeURIComponent(msg)}`:`https://web.whatsapp.com/send?${p?'phone='+p+'&':''}text=${encodeURIComponent(msg)}`;if(!window.open(url,'_blank'))notify('Permita a abertura de janelas para abrir o WhatsApp.',true);}

/* ============================== Colaboradores ============================== */
const RH_REGIMES=['Controle de ponto obrigatório','Dispensado de ponto — cargo de confiança (art. 62 CLT)','Controle de ponto dispensado (enquadramento legal)','Outro regime'];
const rhSemPonto=e=>/dispensad/i.test(e?.['Regime de ponto']||'');
const rhC={text:'',sector:'Todos',sit:'Ativos'};
const rhMatOk=m=>/^[1-9]\d{5}$/.test(String(m||''))&&Number(m)%2===0&&!String(m).includes('13');
function rhStaffFiltered(){const q=v25N(rhC.text);return rhList('Colaboradores').filter(e=>e&&e['Nome completo']).filter(e=>{const inat=['Inativo','Desligado'].includes(e.Situação);if(rhC.sit==='Ativos'&&inat)return false;if(rhC.sit==='Inativos'&&!inat)return false;if(rhC.sector!=='Todos'&&v26Sector(e)!==rhC.sector)return false;
 if(q){const hay=v25N([e['Nome completo'],e.Cargo,e.Matrícula,rhDigits(e.CPF),rhDigits(e.PIS)].join(' '));const qd=rhDigits(rhC.text);if(!hay.includes(q)&&!(qd&&(rhDigits(e.CPF).includes(qd)||rhDigits(e.PIS).includes(qd)||String(e.Matrícula||'').includes(qd))))return false;}return true;})
 .sort((a,b)=>String(a['Nome completo']).localeCompare(String(b['Nome completo']),'pt-BR'));}
function rhStaffPage(){const list=rhStaffFiltered(),all=rhList('Colaboradores').filter(e=>e&&e['Nome completo']);const semMat=all.filter(e=>!rhMatOk(e.Matrícula)).length;
 content.innerHTML=shellHero('Colaboradores','Cadastro completo: matrícula automática, CPF, PIS, admissão, cargo, setor, jornada e regime de ponto.','RH')+
 `<div class="v231-toolbar"><button type="button" class="primary-button" data-rh="empNew">+ Novo colaborador</button><button type="button" class="secondary-button" data-v26="import">Importar colaboradores (Excel/CSV)</button>${semMat?`<button type="button" class="secondary-button" data-rh="genMat">Gerar matrícula para ${semMat} colaborador(es)</button>`:''}<button type="button" class="secondary-button" data-rh="empXlsx">Baixar Excel</button><button type="button" class="secondary-button" data-rh="empCsv">Baixar CSV</button></div>
 <section class="panel v25-filters"><div class="v24-tabs">${['Ativos','Inativos','Todos'].map(s=>`<button type="button" class="${rhC.sit===s?'active':''}" data-rh="empSit" data-v="${s}">${s}</button>`).join('')}</div>${v26SectorTabs(rhC.sector,'rhsector').replace(/data-v26=/g,'data-rh=')}
 <label class="field"><span>Buscar por nome, matrícula, CPF ou PIS</span><input type="search" id="rh-emp-text" value="${esc(rhC.text)}" placeholder="Ex.: 101020, Maria, 123.456"></label></section>
 <section class="panel"><h3>${list.length} colaborador(es)</h3><div class="table-scroll"><table class="data-table"><thead><tr><th>Matrícula</th><th>Nome</th><th>CPF</th><th>Cargo</th><th>Setor</th><th>Admissão</th><th>Situação</th><th>Ações</th></tr></thead><tbody>
 ${list.map(e=>`<tr class="${['Inativo','Desligado'].includes(e.Situação)?'v25-canceled':''}"><td class="v25-nw"><b>${esc(e.Matrícula||'—')}</b></td><td>${esc(e['Nome completo'])}</td><td class="v25-nw">${esc(rhCpfFmt(e.CPF))}</td><td>${esc(e.Cargo||'')}</td><td>${esc(v26Sector(e))}</td><td class="v25-nw">${v25BR(e.Admissão)}</td><td>${esc(e.Situação||'Ativo')}</td>
  <td class="v25-nw"><button type="button" class="table-action" data-rh="empView" data-id="${esc(e._id)}">Ficha</button> <button type="button" class="table-action" data-rh="empEdit" data-id="${esc(e._id)}">Editar</button> <button type="button" class="table-action" data-rh="docOpen" data-id="${esc(e._id)}">Ver documentos</button></td></tr>`).join('')||'<tr><td colspan="8">Nenhum colaborador com esses filtros.</td></tr>'}</tbody></table></div></section>`;}
function rhSectorOptions(){return [...new Set([...RH_SETORES_PADRAO,...rhList('Colaboradores').map(e=>e['Setor principal']).filter(Boolean),...rhList('Cargos e setores').map(x=>x.Setor).filter(Boolean)])].sort((a,b)=>a.localeCompare(b,'pt-BR'));}
function rhCargoOptions(){return [...new Set([...rhList('Cargos e setores').map(x=>x['Cargo / função']).filter(Boolean),...rhList('Colaboradores').map(e=>e.Cargo).filter(Boolean)])].sort((a,b)=>a.localeCompare(b,'pt-BR'));}
function rhEmpForm(id=''){const e=rhList('Colaboradores').find(x=>x._id===id)||{};const v=k=>e[k]??'';
 rhModal('rh-emp',id?'Editar colaborador':'Novo colaborador',`<form id="rh-emp-form" class="form-grid" data-id="${esc(id)}">
  <div class="field"><span>Matrícula</span><strong class="rh-mat">${esc(e.Matrícula||'gerada ao salvar')}</strong></div>
  ${rhF.text('Nome completo','Nome completo',v('Nome completo'),{req:true,wide:true,max:150})}
  ${rhF.text('CPF','CPF',rhCpfFmt(v('CPF')),{mode:'numeric',ph:'000.000.000-00'})}${rhF.text('PIS','PIS / NIS',rhPisFmt(v('PIS')),{mode:'numeric'})}
  ${rhF.date('Data de nascimento','Data de nascimento',v('Data de nascimento'))}${rhF.date('Admissão','Data de admissão',v('Admissão'),{req:true})}
  ${rhF.text('Telefone','Telefone (WhatsApp)',v('Telefone'),{mode:'tel'})}${rhF.text('E-mail','E-mail',v('E-mail'),{type:'email'})}
  ${rhF.text('Endereço','Endereço',v('Endereço'),{wide:true,max:250})}
  <label class="field"><span>Cargo *</span><input name="Cargo" list="rh-cargos" value="${esc(v('Cargo'))}" required maxlength="120"><datalist id="rh-cargos">${rhCargoOptions().map(c=>`<option value="${esc(c)}">`).join('')}</datalist></label>
  <label class="field"><span>Setor *</span><input name="Setor principal" list="rh-setores" value="${esc(v('Setor principal'))}" required maxlength="120"><datalist id="rh-setores">${rhSectorOptions().map(c=>`<option value="${esc(c)}">`).join('')}</datalist></label>
  ${rhF.text('Superior imediato','Superior imediato',v('Superior imediato'))}${rhF.num('Salário-base','Salário-base (R$)',v('Salário-base'),{step:'0.01'})}
  ${rhF.num('Jornada semanal (h)','Jornada contratual (h/semana)',v('Jornada semanal (h)')||44,{step:'0.5'})}${rhF.sel('Regime de ponto','Regime de controle de jornada',RH_REGIMES,v('Regime de ponto')||RH_REGIMES[0],{blank:false})}
  ${rhF.sel('Situação','Situação',['Ativo','Afastado','Inativo','Desligado'],v('Situação')||'Ativo',{blank:false})}${rhF.date('Data de desligamento','Data de desligamento',v('Data de desligamento'))}
  ${rhF.area('Observações','Observações',v('Observações'),{rows:2})}</form>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="rh-emp">Cancelar</button><button type="button" class="primary-button" data-rh="empSave">Salvar</button>`,true);}
async function rhNextMat(){const r=await api('/api/rh/next-matricula');return String(r.next);}
async function rhEmpSave(btn){const f=document.getElementById('rh-emp-form');if(!f.reportValidity())return;const id=f.dataset.id;const old=rhList('Colaboradores').find(x=>x._id===id)||{};const v=rhFormVals(f);
 if(v.CPF&&!rhCpfOk(v.CPF))return notify('CPF inválido. Confira os números.',true);if(v.PIS&&!rhPisOk(v.PIS))return notify('PIS inválido. Confira os números.',true);
 v.CPF=rhDigits(v.CPF);v.PIS=rhDigits(v.PIS);if(v['Salário-base'])v['Salário-base']=Number(v['Salário-base']);if(v['Jornada semanal (h)'])v['Jornada semanal (h)']=Number(v['Jornada semanal (h)']);
 const dupCpf=v.CPF&&rhList('Colaboradores').find(x=>x._id!==id&&rhDigits(x.CPF)===v.CPF);if(dupCpf)return notify(`CPF já cadastrado para ${dupCpf['Nome completo']}.`,true);
 btn.disabled=true;try{let mat=old.Matrícula;let tries=0;
  while(true){if(!rhMatOk(mat))mat=await rhNextMat();try{const rec={...v,Matrícula:mat};if(old.Matrícula&&old.Matrícula!==mat)rec['Matrícula anterior']=old.Matrícula;await storeSpecial('Colaboradores',rec,id,old);break;}catch(e){if(/Matrícula/.test(e.message)&&tries++<3){mat='';continue;}throw e;}}
  rhClose('rh-emp');render();notify(`Colaborador salvo · matrícula ${mat}.`);}catch(e){btn.disabled=false;notify('Não foi possível salvar: '+e.message,true);}}
async function rhGenMat(btn){const list=rhList('Colaboradores').filter(e=>e&&e['Nome completo']&&!rhMatOk(e.Matrícula)).sort((a,b)=>String(a.Admissão||'9999').localeCompare(String(b.Admissão||'9999'))||String(a._created||'').localeCompare(String(b._created||'')));
 if(!confirm(`Gerar matrícula para ${list.length} colaborador(es), pela ordem de admissão? Matrículas antigas digitadas à mão ficam guardadas como "Matrícula anterior".`))return;btn.disabled=true;let n=0;
 for(const e of list){const mat=await rhNextMat();const rec={Matrícula:mat};if(e.Matrícula)rec['Matrícula anterior']=e.Matrícula;await storeSpecial('Colaboradores',rec,e._id,e);n++;btn.textContent=`Gerando ${n}/${list.length}...`;}
 render();notify(`${n} matrícula(s) gerada(s).`);}
function rhEmpView(id){const e=rhList('Colaboradores').find(x=>x._id===id);if(!e)return;const same=r=>r['Colaborador ID']===e._id||(!r['Colaborador ID']&&v25N(r.Colaborador)===v25N(e['Nome completo']));
 const row=(k,v)=>v?`<div><small>${esc(k)}</small><strong>${esc(v)}</strong></div>`:'';
 const asos=rhList('ASO').filter(same).sort((a,b)=>String(b['Data do exame']).localeCompare(String(a['Data do exame'])));
 const ocs=rhList('Ocorrências').filter(same).sort((a,b)=>String(b.Data).localeCompare(String(a.Data)));
 const trs=rhList('Treinamentos').filter(t=>(t.Participantes||[]).includes(e._id));const cats=rhList('CAT').filter(same);const aus=rhList('Férias e ausências').filter(same);
 const p=v26CurrentPattern(e);
 rhModal('rh-ficha','Ficha do colaborador',`<div class="v231-info-grid">${row('Matrícula',e.Matrícula)}${row('Nome',e['Nome completo'])}${row('CPF',rhCpfFmt(e.CPF))}${row('PIS',rhPisFmt(e.PIS))}${row('Cargo',e.Cargo)}${row('Setor',v26Sector(e))}${row('Admissão',v25BR(e.Admissão))}${row('Situação',e.Situação||'Ativo')}${row('Telefone',e.Telefone)}${row('Superior',e['Superior imediato'])}${row('Jornada',e['Jornada semanal (h)']?e['Jornada semanal (h)']+' h/semana':'')}${row('Regime de ponto',e['Regime de ponto'])}${row('Escala atual',p?`${p.Entrada} às ${p.Saída} · ${v26FolgaTxt(p)}`:'Sem escala')}</div>
 <h3>Histórico</h3><div class="rh-timeline">${[...asos.map(a=>({d:a['Data do exame'],t:`ASO ${a.Tipo} — ${a.Resultado||''}`})),...ocs.map(o=>({d:o.Data,t:`Ocorrência: ${o.Tipo}${o.Situação==='Cancelada'?' (cancelada)':''} — ${o.Descrição||''}`})),...trs.map(t=>({d:t.Data,t:`Treinamento: ${t.Treinamento} (${t.Presenças?.[e._id]||t.Situação||'Previsto'})`})),...rhList('Certificados').filter(c=>c.Origem==='Importado'&&c.Situação!=='Cancelado'&&c['Participante ID']===e._id).map(c=>({d:c.Data,t:`Certificado: ${c.Treinamento}${c['Empresa que ministrou']?' — '+c['Empresa que ministrou']:''}${c['Validade até']?' (válido até '+v25BR(c['Validade até'])+')':''}`})),...cats.map(c=>({d:c['Data do acidente'],t:`CAT: ${c['Tipo de acidente']||''} — ${c.Situação||''}`})),...aus.map(a=>({d:a['Data inicial'],t:`${a.Tipo}: ${v25BR(a['Data inicial'])} a ${v25BR(a['Data final'])}`})),...(e.Admissão?[{d:e.Admissão,t:'Admissão'}]:[])].sort((a,b)=>String(b.d).localeCompare(String(a.d))).map(x=>`<div><b>${v25BR(x.d)||'—'}</b><span>${esc(x.t)}</span></div>`).join('')||'<p class="muted">Sem registros.</p>'}</div>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="rh-ficha">Fechar</button><button type="button" class="secondary-button" data-rh="docOpen" data-id="${esc(id)}">Ver documentos</button><button type="button" class="primary-button" data-rh="empEdit" data-id="${esc(id)}">Editar</button>`,true);}
function rhEmpExport(kind){const list=rhStaffFiltered();if(!list.length)return notify('Nenhum colaborador para exportar.',true);
 const H=['Matrícula','Nome','CPF','PIS','Cargo','Setor','Admissão','Situação','Telefone','E-mail','Superior imediato','Jornada (h/semana)','Regime de ponto'];
 const rows=list.map(e=>[e.Matrícula||'',e['Nome completo'],rhCpfFmt(e.CPF),rhPisFmt(e.PIS),e.Cargo||'',v26Sector(e),v25BR(e.Admissão),e.Situação||'Ativo',e.Telefone||'',e['E-mail']||'',e['Superior imediato']||'',e['Jornada semanal (h)']||'',e['Regime de ponto']||'']);
 if(kind==='csv')return v25Download(v26Csv([H,...rows]),'Colaboradores.csv');
 const sheet=[...v26Head('Colaboradores',`${list.length} colaborador(es) · ${rhC.sit}`),H.map(h=>({v:h,s:3})),...rows.map(r=>r.map(c=>({v:c,s:4})))];
 v25Download(v26Xlsx([{name:'Colaboradores',xml:v25Sheet(sheet,[11,34,16,16,22,18,12,10,16,24,22,12,30],{freeze:6,filter:`A6:M${sheet.length}`})}]),'Colaboradores.xlsx');}

/* ============================== Calendário ============================== */
const rhCal={year:new Date().getFullYear(),show:{Nacional:true,Estadual:true,Municipal:true,Facultativo:true},mun:null};
function rhCalPage(){const cfg=rhCfg(),y=rhCal.year,hols=rhHolidays(y).filter(h=>rhCal.show[h.tipo]);const byDate=new Map();for(const h of hols){if(!byDate.has(h.date))byDate.set(h.date,[]);byDate.get(h.date).push(h);}
 const off=cfg['Dias sem trabalho']||{};
 const months=[...Array(12)].map((_,m)=>{const first=`${y}-${String(m+1).padStart(2,'0')}-01`;const start=v26Add(first,-((v26Dow(first)+6)%7));const cells=[];for(let i=0;i<42;i++){const d=v26Add(start,i);const inM=d.slice(5,7)===first.slice(5,7);const hs=inM?(byDate.get(d)||[]):[];
  cells.push(`<div class="rh-cd ${inM?'':'rh-out'} ${hs.length?RH_HOL_COLORS[(hs.find(h=>h.tipo!=='Facultativo')||hs[0]).tipo]:''} ${off[d]&&hs.length?'rh-off':''} ${d===rhT()?'rh-today':''}" title="${esc(hs.map(h=>h.tipo+': '+h.nome).join(' | '))}">${inM?Number(d.slice(8)):''}</div>`);}
  return `<div class="rh-month"><b>${V25_MONTHS[m]}</b><div class="rh-dow">${['S','T','Q','Q','S','S','D'].map(x=>`<span>${x}</span>`).join('')}</div><div class="rh-grid">${cells.join('')}</div></div>`;}).join('');
 content.innerHTML=shellHero('Calendário','Feriados nacionais, estaduais, municipais e pontos facultativos. Marque os dias em que a granja não trabalha: a escala segue o calendário.','RH')+
 `<section class="panel v25-filters"><div class="v26-weeknav"><button type="button" class="secondary-button" data-rh="calYear" data-n="-1">◀ ${y-1}</button><strong class="v26-weeklabel" style="margin:0 8px">${y}</strong><button type="button" class="secondary-button" data-rh="calYear" data-n="1">${y+1} ▶</button></div>
  <div class="v24-tabs">${Object.keys(rhCal.show).map(k=>`<button type="button" class="${rhCal.show[k]?'active':''} ${RH_HOL_COLORS[k]}-btn" data-rh="calShow" data-k="${k}">${k==='Facultativo'?'Ponto facultativo':k==='Nacional'?'Nacionais':k==='Estadual'?'Estaduais':'Municipais'}</button>`).join('')}</div>
  <div class="v25-filter-grid"><label class="field"><span>Estado (UF)</span><select id="rh-uf">${RH_UFS.map(u=>`<option ${cfg.UF===u?'selected':''}>${u}</option>`).join('')}</select></label><label class="field"><span>Município</span><select id="rh-mun"><option>${esc(cfg.Município||'')}</option></select></label><div class="field"><span>&nbsp;</span><button type="button" class="primary-button" data-rh="calHolNew">+ Feriado municipal / outro</button></div></div>
  <p class="muted">Nacionais e pontos facultativos são calculados sozinhos todo ano. Não existe fonte oficial gratuita de feriados municipais: cadastre os do seu município uma vez e eles se repetem todo ano. Confira também os estaduais na lei do seu estado.</p></section>
 <section class="panel"><div class="rh-legend">${Object.keys(RH_HOL_COLORS).map(k=>`<span class="rh-chip ${RH_HOL_COLORS[k]}">${k==='Facultativo'?'Ponto facultativo':k}</span>`).join('')}<span class="rh-chip rh-off-chip">Granja não trabalha</span></div><div class="rh-year">${months}</div></section>
 <section class="panel"><h3>Datas de ${y} (${hols.length})</h3><div class="table-scroll"><table class="data-table"><thead><tr><th>Data</th><th>Dia</th><th>Feriado</th><th>Tipo</th><th>Granja</th><th></th></tr></thead><tbody>
 ${hols.map(h=>`<tr><td class="v25-nw">${v25BR(h.date)}</td><td>${V26_DOW_FULL[v26Dow(h.date)]}</td><td>${esc(h.nome)}</td><td><span class="rh-chip ${RH_HOL_COLORS[h.tipo]}">${h.tipo==='Facultativo'?'Ponto facultativo':h.tipo}</span></td>
  <td><label class="v25-check"><input type="checkbox" data-rh-off="${h.date}" ${off[h.date]?'checked':''}> Não trabalha (todos de folga)</label></td>
  <td class="v25-nw">${h.custom?`<button type="button" class="table-action" data-rh="calHolDel" data-key="${esc(h.key)}" data-nome="${esc(h.nome)}">Remover</button>`:h.tipo==='Estadual'?`<button type="button" class="table-action" data-rh="calEstHide" data-key="${esc(h.date.slice(5))}">Ocultar</button>`:''}</td></tr>`).join('')||'<tr><td colspan="6">Nenhuma data com esses filtros.</td></tr>'}</tbody></table></div>
 ${(cfg['Estaduais ocultos']||[]).length?`<p class="muted">Estaduais ocultos: ${(cfg['Estaduais ocultos']).join(', ')} <button type="button" class="table-action" data-rh="calEstShow">Mostrar de novo</button></p>`:''}</section>`;
 rhLoadMunicipios(cfg.UF,cfg.Município);}
async function rhLoadMunicipios(uf,cur){const sel=document.getElementById('rh-mun');if(!sel)return;try{rhCal.mun??={};if(!rhCal.mun[uf]){const r=await fetch(`https://servicodados.ibge.gov.br/api/v1/localidades/estados/${uf}/municipios`);rhCal.mun[uf]=(await r.json()).map(m=>({id:String(m.id),nome:m.nome})).sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'));}
 const s=document.getElementById('rh-mun');if(!s)return;s.innerHTML=rhCal.mun[uf].map(m=>`<option value="${esc(m.nome)}" data-id="${m.id}" ${m.nome===cur?'selected':''}>${esc(m.nome)}</option>`).join('');}catch{/* sem internet: mantém o município salvo */}}
function rhHolForm(){rhModal('rh-hol','Novo feriado',`<form id="rh-hol-form" class="form-grid">${rhF.text('nome','Nome do feriado','',{req:true,wide:true,ph:'Ex.: Aniversário da cidade'})}${rhF.sel('tipo','Tipo',['Municipal','Estadual','Facultativo'],'Municipal',{blank:false})}${rhF.date('data','Data','',{req:true})}<label class="v25-check v25-wide"><input type="checkbox" name="rec" checked> Repetir todo ano nesta data</label></form>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="rh-hol">Cancelar</button><button type="button" class="primary-button" data-rh="calHolSave">Salvar</button>`);}

/* ============================== Ocorrências ============================== */
const RH_OC_TIPOS=['Atraso','Falta','Saída antecipada','Atestado médico','Advertência verbal','Advertência escrita','Advertência — ausência do registro de ponto','Suspensão disciplinar','Afastamento','Alteração de escala','Ajuste de ponto','Alteração de banco de horas','Outra ocorrência administrativa'];
const rhO={tipo:'Todos',text:'',...v25MonthRange(v25CurMonth()),canc:false};
function rhOcPage(){const q=v25N(rhO.text);const list=rhList('Ocorrências').filter(o=>(rhO.canc||o.Situação!=='Cancelada')&&(rhO.tipo==='Todos'||o.Tipo===rhO.tipo)&&(!rhO.from||o.Data>=rhO.from)&&(!rhO.to||o.Data<=rhO.to)&&(!q||v25N(o.Colaborador+' '+(o.Descrição||'')).includes(q))).sort((a,b)=>String(b.Data).localeCompare(String(a.Data)));
 content.innerHTML=shellHero('Ocorrências','Atrasos, faltas, atestados, advertências, suspensões e afastamentos. Nada é apagado: correções e cancelamentos ficam no histórico com quem fez e o motivo.','RH')+
 `<div class="v231-toolbar"><button type="button" class="primary-button" data-rh="ocNew">+ Nova ocorrência</button><button type="button" class="secondary-button" data-rh="ocCsv">Baixar CSV</button></div>
 <section class="panel v25-filters"><div class="v25-filter-grid">${`<label class="field"><span>Tipo</span><select id="rh-oc-tipo"><option>Todos</option>${RH_OC_TIPOS.map(t=>`<option ${rhO.tipo===t?'selected':''}>${t}</option>`).join('')}</select></label>`}<label class="field"><span>De</span><input type="date" id="rh-oc-from" value="${rhO.from}"></label><label class="field"><span>Até</span><input type="date" id="rh-oc-to" value="${rhO.to}"></label><label class="field"><span>Buscar colaborador</span><input type="search" id="rh-oc-text" value="${esc(rhO.text)}"></label></div><label class="v25-check"><input type="checkbox" id="rh-oc-canc" ${rhO.canc?'checked':''}> Mostrar canceladas</label></section>
 <section class="panel"><h3>${list.length} ocorrência(s)</h3><div class="table-scroll"><table class="data-table"><thead><tr><th>Data</th><th>Colaborador</th><th>Tipo</th><th>Descrição</th><th>Lançado por</th><th>Anexos</th><th>Ações</th></tr></thead><tbody>
 ${list.map(o=>`<tr class="${o.Situação==='Cancelada'?'v25-canceled':''}"><td class="v25-nw">${v25BR(o.Data)}</td><td>${esc(o.Colaborador)}</td><td>${esc(o.Tipo)}</td><td>${esc(o.Descrição||'')}</td><td>${esc(o['Lançado por']||'')}</td><td>${rhFilesView(o.Anexos)}</td><td class="v25-nw">${o.Situação==='Cancelada'?'Cancelada':`<button type="button" class="table-action" data-rh="ocEdit" data-id="${esc(o._id)}">Editar</button> <button type="button" class="table-action" data-rh="ocCancel" data-id="${esc(o._id)}">Cancelar</button>`} <button type="button" class="table-action" data-rh="ocHist" data-id="${esc(o._id)}">Histórico</button></td></tr>`).join('')||'<tr><td colspan="7">Nenhuma ocorrência.</td></tr>'}</tbody></table></div></section>`;}
function rhOcForm(id=''){const o=rhList('Ocorrências').find(x=>x._id===id)||{};
 rhModal('rh-oc',id?'Editar ocorrência':'Nova ocorrência',`<form id="rh-oc-form" class="form-grid" data-id="${esc(id)}">${rhF.emp('Colaborador ID','Colaborador',o['Colaborador ID'],{req:true})}${rhF.sel('Tipo','Tipo',RH_OC_TIPOS,o.Tipo,{req:true})}${rhF.date('Data','Data do evento',o.Data||rhT(),{req:true})}
 ${rhF.area('Descrição','Descrição',o.Descrição,{req:true})}${rhF.area('Justificativa','Justificativa',o.Justificativa,{rows:2})}${rhF.area('Observações internas','Observações internas',o['Observações internas'],{rows:2})}
 ${id?rhF.text('Motivo da alteração','Motivo da alteração (obrigatório)','',{req:true,wide:true}):''}${rhFilesView(o.Anexos)}${rhFileInput()}</form>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="rh-oc">Cancelar</button><button type="button" class="primary-button" data-rh="ocSave">Salvar</button>`,true);}
async function rhOcSave(btn){const f=document.getElementById('rh-oc-form');if(!f.reportValidity())return;const id=f.dataset.id;const old=rhList('Ocorrências').find(x=>x._id===id)||{};const v=rhFormVals(f);const e=v26Emp(v['Colaborador ID']);if(!e)return notify('Selecione o colaborador.',true);
 btn.disabled=true;try{const files=await rhCollectFiles(f,'ocorrencias');const motivo=v['Motivo da alteração'];delete v['Motivo da alteração'];
  const hist=[...(old.Histórico||[]),{em:new Date().toISOString(),por:rhUser(),ação:id?'Alteração':'Lançamento',motivo:motivo||'',antes:id?{Tipo:old.Tipo,Data:old.Data,Descrição:old.Descrição}:undefined}];
  await rhPut('Ocorrências',{...old,...v,...rhNew(old),Colaborador:e['Nome completo'],Matrícula:e.Matrícula||'',Situação:'Ativa',Anexos:[...(old.Anexos||[]),...files],Histórico:hist});
  rhClose('rh-oc');render();notify('Ocorrência salva.');}catch(err){btn.disabled=false;notify(err.message,true);}}
async function rhOcCancel(id){const o=rhList('Ocorrências').find(x=>x._id===id);if(!o)return;const m=prompt(`Cancelar a ocorrência de ${o.Colaborador} (${o.Tipo}, ${v25BR(o.Data)})?\nMotivo obrigatório:`);if(!m?.trim())return;
 await rhPut('Ocorrências',{...o,_updated:new Date().toISOString(),Situação:'Cancelada',Histórico:[...(o.Histórico||[]),{em:new Date().toISOString(),por:rhUser(),ação:'Cancelamento',motivo:m.trim()}]});render();notify('Ocorrência cancelada (fica no histórico).');}
function rhHistModal(rec){rhModal('rh-hist','Histórico',`<div class="rh-timeline">${(rec.Histórico||[]).slice().reverse().map(h=>`<div><b>${esc(new Date(h.em).toLocaleString('pt-BR'))}</b><span>${esc(h.ação)} por ${esc(h.por||'—')}${h.motivo?' · motivo: '+esc(h.motivo):''}</span></div>`).join('')||'<p class="muted">Sem histórico.</p>'}</div>`,`<button type="button" class="secondary-button" data-v25="close" data-target="rh-hist">Fechar</button>`);}

/* ========================== Férias e ausências ========================== */
const RH_AUS_TIPOS=['Férias','Atestado','Afastamento','Licença','Ausência justificada','Outros'];
function rhAusPage(){const list=rhList('Férias e ausências').filter(a=>a&&a['Data inicial']).sort((a,b)=>String(b['Data inicial']).localeCompare(String(a['Data inicial'])));const t=rhT();
 content.innerHTML=shellHero('Férias e ausências','Férias, atestados e afastamentos. Os aprovados entram sozinhos na escala.','RH')+
 `<div class="v231-toolbar"><button type="button" class="primary-button" data-rh="ausNew">+ Lançar férias ou ausência</button></div>
 <section class="panel"><div class="table-scroll"><table class="data-table"><thead><tr><th>Colaborador</th><th>Tipo</th><th>Período</th><th>Dias</th><th>Situação</th><th>Anexos</th><th>Ações</th></tr></thead><tbody>
 ${list.map(a=>`<tr class="${a.Situação==='Rejeitada'?'v25-canceled':''}"><td>${esc(a.Colaborador)}</td><td>${esc(a.Tipo)}</td><td class="v25-nw">${v25BR(a['Data inicial'])} a ${v25BR(a['Data final']||a['Data inicial'])}${a['Data inicial']<=t&&(a['Data final']||a['Data inicial'])>=t?' <span class="rh-chip rh-h-mun">agora</span>':''}</td><td>${rhDiff(a['Data inicial'],a['Data final']||a['Data inicial'])+1}</td><td>${esc(a.Situação||'')}</td><td>${rhFilesView(a.Anexos)}</td><td><button type="button" class="table-action" data-rh="ausEdit" data-id="${esc(a._id)}">Editar</button></td></tr>`).join('')||'<tr><td colspan="7">Nenhum lançamento.</td></tr>'}</tbody></table></div></section>`;}
function rhAusForm(id=''){const a=rhList('Férias e ausências').find(x=>x._id===id)||{};
 rhModal('rh-aus',id?'Editar férias / ausência':'Férias ou ausência',`<form id="rh-aus-form" class="form-grid" data-id="${esc(id)}">${rhF.emp('Colaborador ID','Colaborador',a['Colaborador ID']||(rhList('Colaboradores').find(e=>v25N(e['Nome completo'])===v25N(a.Colaborador))||{})._id,{req:true})}${rhF.sel('Tipo','Tipo',RH_AUS_TIPOS,a.Tipo,{req:true})}${rhF.date('Data inicial','Data inicial',a['Data inicial'],{req:true})}${rhF.date('Data final','Data final',a['Data final'],{req:true})}${rhF.sel('Situação','Situação',['Aprovada','Solicitada','Rejeitada'],a.Situação||'Aprovada',{blank:false})}${rhF.text('Aprovado por','Aprovado por',a['Aprovado por']||rhUser())}${rhF.area('Motivo / observações','Motivo / observações',a['Motivo / observações'],{rows:2})}${rhFilesView(a.Anexos)}${rhFileInput()}</form>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="rh-aus">Cancelar</button><button type="button" class="primary-button" data-rh="ausSave">Salvar</button>`,true);}
async function rhAusSave(btn){const f=document.getElementById('rh-aus-form');if(!f.reportValidity())return;const id=f.dataset.id;const old=rhList('Férias e ausências').find(x=>x._id===id)||{};const v=rhFormVals(f);const e=v26Emp(v['Colaborador ID']);if(!e)return notify('Selecione o colaborador.',true);if(v['Data final']<v['Data inicial'])return notify('A data final precisa ser depois da inicial.',true);
 btn.disabled=true;try{const files=await rhCollectFiles(f,'ausencias');await rhPut('Férias e ausências',{...old,...v,...rhNew(old),Colaborador:e['Nome completo'],Anexos:[...(old.Anexos||[]),...files]});rhClose('rh-aus');render();notify('Lançamento salvo.');}catch(err){btn.disabled=false;notify(err.message,true);}}

/* ================================ ASO ================================ */
const RH_ASO_TIPOS=['Admissional','Periódico','Retorno ao trabalho','Mudança de risco ocupacional','Demissional'];
function rhAsoDue(a){if(!a||a.Tipo==='Demissional')return '';if(a['Próximo exame'])return a['Próximo exame'];const cfg=rhCfg();const e=v26Emp(a['Colaborador ID']);const m=Number((cfg['Prazo ASO por cargo']||{})[e?.Cargo]||cfg['Prazo ASO padrão (meses)']||12);return rhAddMonths(a['Data do exame'],m);}
function rhAsoStatus(e){const l=rhList('ASO').filter(a=>a['Colaborador ID']===e._id&&a.Situação!=='Cancelado').sort((a,b)=>String(b['Data do exame']).localeCompare(String(a['Data do exame'])));const last=l[0];if(!last)return {st:'Sem ASO',cls:'bad'};const due=rhAsoDue(last);if(!due)return {st:last.Tipo,last,cls:'muted'};const d=rhDiff(rhT(),due);
 return {last,due,days:d,st:d<0?'Vencido':d<=30?'Vence em '+d+' dia(s)':'Em dia',cls:d<0?'bad':d<=30?'warn':'ok'};}
const rhA={tab:'situacao'};
function rhAsoPage(){const staff=v26Staff();const st=staff.map(e=>({e,...rhAsoStatus(e)})).sort((a,b)=>(a.days??-9999)-(b.days??-9999));const list=rhList('ASO').filter(a=>a.Situação!=='Cancelado').sort((a,b)=>String(b['Data do exame']).localeCompare(String(a['Data do exame'])));
 content.innerHTML=shellHero('ASO — Atestado de Saúde Ocupacional','Admissional, periódico, retorno ao trabalho, mudança de risco e demissional (NR-7). Dado de saúde: só quem tem permissão no RH vê.','RH')+
 `<div class="v231-toolbar"><button type="button" class="primary-button" data-rh="asoNew">+ Lançar ASO</button></div>
 <div class="module-metrics"><div class="module-metric"><small>Vencidos</small><strong>${st.filter(x=>x.cls==='bad'&&x.st==='Vencido').length}</strong></div><div class="module-metric"><small>Vencem em 30 dias</small><strong>${st.filter(x=>x.cls==='warn').length}</strong></div><div class="module-metric"><small>Sem ASO</small><strong>${st.filter(x=>x.st==='Sem ASO').length}</strong></div><div class="module-metric"><small>Prazo padrão do periódico</small><strong>${rhCfg()['Prazo ASO padrão (meses)']} meses</strong><span>ajuste por cargo em Configurações</span></div></div>
 <div class="v24-tabs">${[['situacao','Situação por colaborador'],['lista','Todos os ASOs']].map(([k,l])=>`<button type="button" class="${rhA.tab===k?'active':''}" data-rh="asoTab" data-k="${k}">${l}</button>`).join('')}</div>
 <section class="panel">${rhA.tab==='situacao'?`<div class="table-scroll"><table class="data-table"><thead><tr><th>Colaborador</th><th>Cargo</th><th>Último ASO</th><th>Próximo exame</th><th>Situação</th><th></th></tr></thead><tbody>${st.map(x=>`<tr><td>${esc(rhEmpLabel(x.e))}</td><td>${esc(x.e.Cargo||'')}</td><td>${x.last?`${esc(x.last.Tipo)} · ${v25BR(x.last['Data do exame'])} · ${esc(x.last.Resultado||'')}`:'—'}</td><td>${v25BR(x.due)||'—'}</td><td><span class="rh-st rh-st-${x.cls}">${esc(x.st)}</span></td><td><button type="button" class="table-action" data-rh="asoNew" data-emp="${esc(x.e._id)}">Lançar ASO</button></td></tr>`).join('')||'<tr><td colspan="6">Sem colaboradores ativos.</td></tr>'}</tbody></table></div>`
 :`<div class="table-scroll"><table class="data-table"><thead><tr><th>Data</th><th>Colaborador</th><th>Tipo</th><th>Resultado</th><th>Médico / CRM</th><th>Clínica</th><th>Próximo</th><th>Anexos</th><th></th></tr></thead><tbody>${list.map(a=>`<tr><td class="v25-nw">${v25BR(a['Data do exame'])}</td><td>${esc(a.Colaborador)}</td><td>${esc(a.Tipo)}</td><td>${esc(a.Resultado||'')}</td><td>${esc(a.Médico||'')} ${a.CRM?'· CRM '+esc(a.CRM):''}</td><td>${esc(a.Clínica||'')}</td><td>${v25BR(rhAsoDue(a))||'—'}</td><td>${rhFilesView(a.Anexos)}</td><td><button type="button" class="table-action" data-rh="asoEdit" data-id="${esc(a._id)}">Editar</button></td></tr>`).join('')||'<tr><td colspan="9">Nenhum ASO lançado.</td></tr>'}</tbody></table></div>`}</section>`;}
function rhAsoForm(id='',emp=''){const a=rhList('ASO').find(x=>x._id===id)||{};
 rhModal('rh-aso',id?'Editar ASO':'Lançar ASO',`<form id="rh-aso-form" class="form-grid" data-id="${esc(id)}">${rhF.emp('Colaborador ID','Colaborador',a['Colaborador ID']||emp,{req:true,inactive:true})}${rhF.sel('Tipo','Tipo de exame',RH_ASO_TIPOS,a.Tipo,{req:true})}${rhF.date('Data do exame','Data do exame',a['Data do exame']||rhT(),{req:true})}${rhF.sel('Resultado','Resultado',['Apto','Apto com restrição','Inapto'],a.Resultado||'Apto',{blank:false})}
 ${rhF.text('Médico','Médico',a.Médico)}${rhF.text('CRM','CRM',a.CRM)}${rhF.text('Clínica','Clínica',a.Clínica,{wide:true})}${rhF.date('Próximo exame','Próximo exame (se o ASO informar)',a['Próximo exame'])}${rhF.area('Observações','Observações / restrições',a.Observações,{rows:2})}${rhFilesView(a.Anexos)}${rhFileInput('ASO assinado (PDF ou foto)')}
 <p class="muted v25-wide">Sem "próximo exame", o sistema calcula pela regra do cargo (padrão ${rhCfg()['Prazo ASO padrão (meses)']} meses).</p></form>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="rh-aso">Cancelar</button><button type="button" class="primary-button" data-rh="asoSave">Salvar ASO</button>`,true);}
async function rhAsoSave(btn){const f=document.getElementById('rh-aso-form');if(!f.reportValidity())return;const id=f.dataset.id;const old=rhList('ASO').find(x=>x._id===id)||{};const v=rhFormVals(f);const e=v26Emp(v['Colaborador ID']);if(!e)return notify('Selecione o colaborador.',true);
 btn.disabled=true;try{const files=await rhCollectFiles(f,'aso');await rhPut('ASO',{...old,...v,...rhNew(old),Colaborador:e['Nome completo'],Matrícula:e.Matrícula||'',Situação:'Ativo',Anexos:[...(old.Anexos||[]),...files]});rhClose('rh-aso');render();notify('ASO salvo.');}catch(err){btn.disabled=false;notify(err.message,true);}}

/* ================================ CAT ================================ */
function rhBusinessDayAfter(iso){let d=v26Add(iso,1);for(let i=0;i<15;i++){const dow=v26Dow(d);const h=rhHolidayOn(d);if(dow!==0&&dow!==6&&!(h&&h.tipo!=='Facultativo'))return d;d=v26Add(d,1);}return d;}
function rhCatPrazo(c){if(c['Recibo eSocial'])return {st:'Enviada',cls:'ok'};if(c.Óbito==='Sim')return {st:'Óbito: comunicar imediatamente',cls:'bad'};const p=rhBusinessDayAfter(c['Data do acidente']);const d=rhDiff(rhT(),p);return {prazo:p,st:d<0?`Atrasada (prazo era ${v25BR(p)})`:`Prazo: ${v25BR(p)}${d===0?' (hoje)':''}`,cls:d<0?'bad':d<=1?'warn':'ok'};}
function rhCatOpenPage(id=''){const c=rhList('CAT').find(x=>x._id===id)||{};const v=k=>c[k]??'';
 content.innerHTML=shellHero(id?'Editar CAT':'Abertura de CAT','Comunicação de Acidente de Trabalho. A CAT oficial é transmitida pelo eSocial (evento S-2210): aqui ficam os dados organizados e o número do recibo depois do envio.','RH / CAT')+
 `<section class="panel"><form id="rh-cat-form" class="form-grid" data-id="${esc(id)}">
 <h3 class="v25-wide">Acidentado</h3>${rhF.emp('Colaborador ID','Colaborador',v('Colaborador ID'),{req:true,inactive:true})}
 <h3 class="v25-wide">Acidente</h3>${rhF.date('Data do acidente','Data do acidente',v('Data do acidente')||rhT(),{req:true})}${rhF.time('Hora do acidente','Hora do acidente',v('Hora do acidente'))}${rhF.num('Horas trabalhadas antes','Horas trabalhadas antes do acidente',v('Horas trabalhadas antes'),{step:'0.5'})}
 ${rhF.sel('Tipo de acidente','Tipo',['Típico','Trajeto','Doença ocupacional'],v('Tipo de acidente'),{req:true})}${rhF.sel('Tipo de CAT','Tipo de CAT',['Inicial','Reabertura','Comunicação de óbito'],v('Tipo de CAT')||'Inicial',{blank:false})}${rhF.sel('Óbito','Houve óbito?',['Não','Sim'],v('Óbito')||'Não',{blank:false})}
 ${rhF.text('Local do acidente','Local (setor, galpão, estrada...)',v('Local do acidente'),{req:true,wide:true})}${rhF.text('Parte do corpo atingida','Parte do corpo atingida',v('Parte do corpo atingida'))}${rhF.text('Agente causador','Agente causador',v('Agente causador'))}
 ${rhF.area('Descrição','Descrição do acidente',v('Descrição'),{req:true})}${rhF.area('Testemunhas','Testemunhas (nome e contato)',v('Testemunhas'),{rows:2})}
 ${rhF.sel('Houve afastamento','Houve afastamento?',['Não','Sim'],v('Houve afastamento')||'Não',{blank:false})}${rhF.text('Dias de afastamento','Dias de afastamento',v('Dias de afastamento'),{mode:'numeric'})}${rhF.sel('Registro policial','Registro policial?',['Não','Sim'],v('Registro policial')||'Não',{blank:false})}
 <h3 class="v25-wide">Atendimento médico</h3>${rhF.text('Unidade de atendimento','Unidade de atendimento',v('Unidade de atendimento'),{wide:true})}${rhF.date('Data do atendimento','Data do atendimento',v('Data do atendimento'))}${rhF.time('Hora do atendimento','Hora',v('Hora do atendimento'))}${rhF.text('Médico','Médico',v('Médico'))}${rhF.text('CRM','CRM',v('CRM'))}${rhF.text('CID','CID',v('CID'))}${rhF.area('Diagnóstico','Diagnóstico provável / natureza da lesão',v('Diagnóstico'),{rows:2})}
 <h3 class="v25-wide">Envio ao eSocial</h3>${rhF.text('Recibo eSocial','Número do recibo (S-2210)',v('Recibo eSocial'))}${rhF.date('Data do envio','Data do envio',v('Data do envio'))}${rhF.text('Responsável pelo envio','Responsável pelo envio',v('Responsável pelo envio'))}
 ${id?rhF.text('Motivo da alteração','Motivo da alteração (obrigatório)','',{req:true,wide:true}):''}${rhFilesView(c.Anexos)}${rhFileInput('Anexos (atestado, boletim, fotos...)')}</form>
 <div class="v231-toolbar"><button type="button" class="primary-button" data-rh="catSave">${id?'Salvar alterações':'Abrir CAT'}</button><button type="button" class="secondary-button" data-rh="go" data-page="Registro de CAT">Ver registro de CATs</button></div>
 <p class="muted">Prazo legal: até o 1º dia útil seguinte ao acidente; em caso de óbito, imediatamente. Quem envia é o empregador, pelo eSocial.</p></section>`;}
async function rhCatSave(btn){const f=document.getElementById('rh-cat-form');if(!f.reportValidity())return;const id=f.dataset.id;const old=rhList('CAT').find(x=>x._id===id)||{};const v=rhFormVals(f);const e=v26Emp(v['Colaborador ID']);if(!e)return notify('Selecione o colaborador.',true);
 btn.disabled=true;try{const files=await rhCollectFiles(f,'cat');const motivo=v['Motivo da alteração'];delete v['Motivo da alteração'];const seq=old['Número interno']||`CAT-${v['Data do acidente'].slice(0,4)}-${String(rhList('CAT').filter(c=>String(c['Data do acidente']||'').slice(0,4)===v['Data do acidente'].slice(0,4)).length+1).padStart(3,'0')}`;
  const rec={...old,...v,...rhNew(old),'Número interno':seq,Colaborador:e['Nome completo'],Matrícula:e.Matrícula||'',CPF:e.CPF||'',Cargo:e.Cargo||'',Setor:v26Sector(e),Situação:v['Recibo eSocial']?'Enviada ao eSocial':'Aberta — falta enviar',Anexos:[...(old.Anexos||[]),...files],Histórico:[...(old.Histórico||[]),{em:new Date().toISOString(),por:rhUser(),ação:id?'Alteração':'Abertura',motivo:motivo||''}]};
  await rhPut('CAT',rec);page='Registro de CAT';render();notify(`${seq} salva. ${rhCatPrazo(rec).st}.`);}catch(err){btn.disabled=false;notify(err.message,true);}}
function rhCatListPage(){const list=rhList('CAT').slice().sort((a,b)=>String(b['Data do acidente']).localeCompare(String(a['Data do acidente'])));
 content.innerHTML=shellHero('Registro de CAT','Todas as CATs registradas, com prazo e situação do envio ao eSocial.','RH / CAT')+
 `<div class="v231-toolbar"><button type="button" class="primary-button" data-rh="go" data-page="Abertura de CAT">+ Abrir nova CAT</button></div>
 <section class="panel"><div class="table-scroll"><table class="data-table"><thead><tr><th>Nº</th><th>Data</th><th>Acidentado</th><th>Tipo</th><th>Local</th><th>Afastamento</th><th>Situação</th><th>Prazo</th><th>Anexos</th><th>Ações</th></tr></thead><tbody>
 ${list.map(c=>{const p=rhCatPrazo(c);return `<tr><td class="v25-nw">${esc(c['Número interno']||'')}</td><td class="v25-nw">${v25BR(c['Data do acidente'])} ${esc(c['Hora do acidente']||'')}</td><td>${esc(c.Colaborador)}</td><td>${esc(c['Tipo de acidente']||'')}</td><td>${esc(c['Local do acidente']||'')}</td><td>${esc(c['Houve afastamento']==='Sim'?(c['Dias de afastamento']||'sim')+' dia(s)':'Não')}</td><td>${esc(c.Situação||'')}${c['Recibo eSocial']?'<br><small>Recibo '+esc(c['Recibo eSocial'])+'</small>':''}</td><td><span class="rh-st rh-st-${p.cls}">${esc(p.st)}</span></td><td>${rhFilesView(c.Anexos)}</td><td class="v25-nw"><button type="button" class="table-action" data-rh="catEdit" data-id="${esc(c._id)}">Abrir</button> <button type="button" class="table-action" data-rh="catPrint" data-id="${esc(c._id)}">Imprimir</button></td></tr>`;}).join('')||'<tr><td colspan="10">Nenhuma CAT registrada.</td></tr>'}</tbody></table></div></section>`;}
function rhPrintDoc(title,inner,landscape){const g=(data.records['Dados da granja']||[])[0]||{};const w=window.open('','_blank');if(!w)return notify('Permita a abertura de janelas para imprimir.',true);
 w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(title)}</title><style>@page{size:A4 ${landscape?'landscape':'portrait'};margin:14mm}body{font:12px Arial,sans-serif;color:#1d2b4f}header{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #1d2b4f;padding-bottom:8px;margin-bottom:12px;gap:10px}header img{max-height:55px;max-width:150px}h1{font-size:18px;margin:6px 0}table{width:100%;border-collapse:collapse;margin:8px 0}th,td{border:1px solid #9aa6bd;padding:7px;text-align:left;vertical-align:top}th{background:#e9edf5}.sig td{height:34px}.kv th{width:32%}.foot{margin-top:40px;display:flex;gap:40px}.foot div{flex:1;border-top:1px solid #333;text-align:center;padding-top:5px}@media print{button{display:none}}</style></head><body>${inner.replace('%HEAD%',`<header><div><b>${esc(g['Nome fantasia']||sessionUser?.farmName||'')}</b><br><small>${esc(g['Razão social']||'')} ${g.CNPJ?'· CNPJ '+esc(g.CNPJ):''}</small></div>%LOGOS%</header>`)}<button onclick="print()">Imprimir / salvar em PDF</button></body></html>`);w.document.close();}
function rhCatPrint(id){const c=rhList('CAT').find(x=>x._id===id);if(!c)return;const skip=new Set(['Histórico','Anexos','Colaborador ID']);
 rhPrintDoc('CAT '+(c['Número interno']||''),`%HEAD%<h1>Comunicação de Acidente de Trabalho — ${esc(c['Número interno']||'')}</h1><p>Documento interno de apoio. A CAT oficial é transmitida pelo eSocial (S-2210).</p><table class="kv">${Object.entries(c).filter(([k])=>!k.startsWith('_')&&!skip.has(k)).map(([k,v])=>`<tr><th>${esc(k)}</th><td>${esc(/^\d{4}-\d{2}-\d{2}$/.test(v)?v25BR(v):k==='CPF'?rhCpfFmt(v):v)}</td></tr>`).join('')}</table><div class="foot"><div>Responsável pela empresa</div><div>Acidentado</div></div>`.replace('%LOGOS%',''));}

/* ============================== Treinamentos ============================== */
function rhTrPart(t,pid){if(String(pid).startsWith('t-')){const x=(t.Terceiros||[]).find(y=>y.id===pid)||{};return {id:pid,nome:x.Nome||'',cpf:x.CPF||'',tel:x.Telefone||'',org:x.Empresa||'Terceiro',terceiro:true};}const e=v26Emp(pid)||rhList('Colaboradores').find(x=>x._id===pid)||{};return {id:pid,nome:e['Nome completo']||'(removido)',cpf:e.CPF||'',tel:e.Telefone||'',org:v26Sector(e),mat:e.Matrícula||''};}
const rhTrParts=t=>[...(t.Participantes||[]),...(t.Terceiros||[]).map(x=>x.id)].filter((v,i,a)=>a.indexOf(v)===i).map(id=>rhTrPart(t,id));
function rhTrValidity(t){return t['Validade (meses)']?rhAddMonths(t.Data,t['Validade (meses)']):(t.Validade||'');}
function rhTrPage(){const list=rhList('Treinamentos').filter(t=>t&&t.Treinamento&&t.Situação!=='Cancelado').sort((a,b)=>String(b.Data).localeCompare(String(a.Data)));const certs=rhList('Certificados');const t0=rhT();
 const exp=certs.filter(c=>rhCertAtivo(c)&&c['Validade até']&&rhDiff(t0,c['Validade até'])<=30);
 content.innerHTML=shellHero('Treinamentos','Matrícula de colaboradores e terceiros, comunicado pelo WhatsApp, lista de presença para assinar e certificado com código de verificação.','RH')+
 `<div class="v231-toolbar"><button type="button" class="primary-button" data-rh="trNew">+ Novo treinamento</button><button type="button" class="secondary-button" data-rh="go" data-page="Importar certificados antigos">Importar certificados antigos</button><button type="button" class="secondary-button" data-rh="go" data-page="Certificados">Todos os certificados</button></div>
 ${exp.length?`<div class="notice">${exp.length} certificado(s) vencido(s) ou vencendo em 30 dias: ${exp.slice(0,8).map(c=>`${esc(c.Participante)} (${esc(c.Treinamento)}, ${v25BR(c['Validade até'])})`).join(', ')}${exp.length>8?'…':''}</div>`:''}
 <section class="panel"><div class="table-scroll"><table class="data-table"><thead><tr><th>Data</th><th>Treinamento</th><th>Instrutor</th><th>Participantes</th><th>Validade</th><th>Situação</th><th>Ações</th></tr></thead><tbody>
 ${list.map(t=>{const ps=rhTrParts(t);const pres=ps.filter(p=>t.Presenças?.[p.id]==='Presente').length;return `<tr><td class="v25-nw">${v25BR(t.Data)} ${esc(t.Horário||'')}</td><td><b>${esc(t.Treinamento)}</b><small class="rh-sub">${esc(t.Local||'')}</small></td><td>${esc(t.Instrutor||'')}<small class="rh-sub">${esc(t['Empresa do instrutor']||'')}</small></td><td>${ps.length}${t.Situação==='Concluído'?` · ${pres} presente(s)`:''}</td><td class="v25-nw">${v25BR(rhTrValidity(t))||'—'}</td><td>${esc(t.Situação||'Previsto')}</td>
  <td class="rh-actions"><button type="button" class="table-action" data-rh="trEdit" data-id="${esc(t._id)}">Editar treinamento</button><button type="button" class="table-action v26-wa" data-rh="trCom" data-id="${esc(t._id)}">Comunicado WhatsApp</button><button type="button" class="table-action" data-rh="trList" data-id="${esc(t._id)}">Lista de presença</button>${t.Situação==='Concluído'?`<button type="button" class="table-action" data-rh="trCerts" data-id="${esc(t._id)}">Certificados</button>`:`<button type="button" class="table-action" data-rh="trDone" data-id="${esc(t._id)}">Finalizar</button>`}</td></tr>`;}).join('')||'<tr><td colspan="7">Nenhum treinamento.</td></tr>'}</tbody></table></div></section>`;}
let rhTrEdit=null;
function rhTrForm(id=''){const t=rhList('Treinamentos').find(x=>x._id===id)||{};rhTrEdit={id,terceiros:structuredClone(t.Terceiros||[]),logoT:t['Logo do treinamento']||'',logoE:t['Logo da empresa do instrutor']||''};const sel=new Set(t.Participantes||[]);
 rhModal('rh-tr',id?'Editar treinamento':'Novo treinamento',`<form id="rh-tr-form" class="form-grid" data-id="${esc(id)}">
 ${rhF.text('Treinamento','Nome do treinamento',t.Treinamento,{req:true,wide:true})}${rhF.date('Data','Data',t.Data,{req:true})}${rhF.time('Horário','Horário de início',t.Horário)}${rhF.num('Carga horária','Carga horária (h)',t['Carga horária'],{req:true,step:'0.5'})}${rhF.text('Local','Local',t.Local)}
 ${rhF.num('Validade (meses)','Validade do certificado (meses, vazio = sem validade)',t['Validade (meses)'],{step:'1'})}
 ${rhF.text('Instrutor','Nome do instrutor',t.Instrutor,{req:true})}${rhF.text('Empresa do instrutor','Empresa do instrutor',t['Empresa do instrutor'])}
 <div class="field"><span>Logomarca do treinamento</span><div class="rh-logo-box" id="rh-logo-t">${rhTrEdit.logoT?`<img src="${rhTrEdit.logoT}" alt="">`:'<small>sem imagem</small>'}</div><input type="file" accept="image/*" data-rh-logo="t"></div>
 <div class="field"><span>Logomarca da empresa do instrutor</span><div class="rh-logo-box" id="rh-logo-e">${rhTrEdit.logoE?`<img src="${rhTrEdit.logoE}" alt="">`:'<small>sem imagem</small>'}</div><input type="file" accept="image/*" data-rh-logo="e"></div>
 <div class="field"><span>Logomarca da granja (padrão)</span><div class="rh-logo-box">${rhCfg()['Logo da granja (JPEG)']?`<img src="${rhCfg()['Logo da granja (JPEG)']}" alt="">`:'<small>defina em Configurações do RH</small>'}</div></div>
 ${rhF.area('Conteúdo programático','Conteúdo programático',t['Conteúdo programático'],{rows:2})}
 <fieldset class="v25-wide v26-mode"><legend>Participantes</legend><label class="field"><span>Filtrar</span><input type="search" id="rh-tr-filter" placeholder="Nome ou setor"></label>
  <div class="v22-participants rh-tr-staff">${v26Staff().map(e=>`<label data-q="${esc(v25N(e['Nome completo']+' '+v26Sector(e)))}"><input type="checkbox" name="part" data-multi="1" value="${esc(e._id)}" ${sel.has(e._id)?'checked':''}> ${esc(rhEmpLabel(e))} <small>${esc(v26Sector(e))}</small></label>`).join('')}</div>
  <div id="rh-tr-terc"></div><button type="button" class="secondary-button" data-rh="trAddT">+ Adicionar terceiro</button></fieldset></form>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="rh-tr">Cancelar</button><button type="button" class="primary-button" data-rh="trSave">Salvar treinamento</button>`,true);rhTrTerc();}
function rhTrTerc(){const box=document.getElementById('rh-tr-terc');if(!box)return;box.innerHTML=rhTrEdit.terceiros.length?`<h4>Terceiros</h4>${rhTrEdit.terceiros.map((x,i)=>`<div class="rh-terc"><input data-rh-t="${i}" data-k="Nome" value="${esc(x.Nome)}" placeholder="Nome *"><input data-rh-t="${i}" data-k="CPF" value="${esc(x.CPF)}" placeholder="CPF" inputmode="numeric"><input data-rh-t="${i}" data-k="Empresa" value="${esc(x.Empresa)}" placeholder="Empresa"><input data-rh-t="${i}" data-k="Telefone" value="${esc(x.Telefone)}" placeholder="Telefone" inputmode="tel"><button type="button" class="table-action" data-rh="trDelT" data-i="${i}">Remover</button></div>`).join('')}`:'';}
async function rhTrSave(btn){const f=document.getElementById('rh-tr-form');if(!f.reportValidity())return;const id=f.dataset.id;const old=rhList('Treinamentos').find(x=>x._id===id)||{};const v=rhFormVals(f);
 const terc=rhTrEdit.terceiros.filter(x=>String(x.Nome||'').trim());for(const x of terc){if(x.CPF&&!rhCpfOk(x.CPF))return notify(`CPF inválido do terceiro ${x.Nome}.`,true);x.CPF=rhDigits(x.CPF);}
 const parts=[...f.querySelectorAll('input[name="part"]:checked')].map(x=>x.value);
 v['Carga horária']=Number(v['Carga horária']);if(v['Validade (meses)'])v['Validade (meses)']=Number(v['Validade (meses)']);
 const rec={...old,...v,...rhNew(old),Participantes:parts,Terceiros:terc,'Logo do treinamento':rhTrEdit.logoT,'Logo da empresa do instrutor':rhTrEdit.logoE,Situação:old.Situação||'Previsto',Validade:''};rec.Validade=rhTrValidity(rec);
 rec['Colaborador / equipe']=rhTrParts(rec).map(p=>p.nome).join(', ').slice(0,500);
 if(JSON.stringify(rec).length>115000)return notify('As logomarcas ficaram grandes demais. Use imagens menores.',true);
 btn.disabled=true;try{await rhPut('Treinamentos',rec);rhClose('rh-tr');render();notify(`Treinamento salvo com ${rhTrParts(rec).length} participante(s).`);}catch(e){btn.disabled=false;notify(e.message,true);}}
function rhTrMsg(t,p){return `Olá, ${v26First(p.nome)}! 👋\n\nVocê está inscrito(a) no treinamento *${t.Treinamento}*.\n\n📅 Data: ${v25BR(t.Data)} (${V26_DOW_FULL[v26Dow(t.Data)]})${t.Horário?`\n⏰ Horário: ${t.Horário}`:''}${t.Local?`\n📍 Local: ${t.Local}`:''}\n👤 Instrutor: ${t.Instrutor||''}${t['Empresa do instrutor']?` (${t['Empresa do instrutor']})`:''}\n⏳ Carga horária: ${t['Carga horária']||''} h\n\nSua presença é importante. Em caso de dúvida, procure o RH.`;}
function rhTrCom(id){const t=rhList('Treinamentos').find(x=>x._id===id);if(!t)return;const ps=rhTrParts(t);
 rhModal('rh-trc','Comunicado do treinamento',`<p><b>${esc(t.Treinamento)}</b> · ${v25BR(t.Data)} ${esc(t.Horário||'')}</p><pre class="v26-preview">${esc(rhTrMsg(t,ps[0]||{nome:'Fulano'}))}</pre><div class="table-scroll"><table class="data-table"><tbody>${ps.map(p=>`<tr><td>${esc(p.nome)}${p.terceiro?' <small>(terceiro)</small>':''}</td><td>${esc(p.tel||'sem telefone')}</td><td><button type="button" class="table-action v26-wa" data-rh="trComSend" data-id="${esc(id)}" data-p="${esc(p.id)}">WhatsApp</button></td></tr>`).join('')||'<tr><td>Nenhum participante.</td></tr>'}</tbody></table></div>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="rh-trc">Fechar</button>`,true);}
function rhTrList(id){const t=rhList('Treinamentos').find(x=>x._id===id);if(!t)return;const ps=rhTrParts(t);const cfg=rhCfg();
 const logos=[t['Logo do treinamento'],t['Logo da empresa do instrutor'],cfg['Logo da granja (JPEG)']].filter(Boolean).map(s=>`<img src="${s}">`).join(' ');
 rhPrintDoc('Lista de presença',`%HEAD%<h1>Lista de presença — ${esc(t.Treinamento)}</h1><p><b>Data:</b> ${v25BR(t.Data)} ${esc(t.Horário||'')} · <b>Local:</b> ${esc(t.Local||'')} · <b>Carga horária:</b> ${esc(t['Carga horária']||'')} h<br><b>Instrutor:</b> ${esc(t.Instrutor||'')} ${t['Empresa do instrutor']?'— '+esc(t['Empresa do instrutor']):''}</p>
 <table class="sig"><thead><tr><th style="width:4%">Nº</th><th style="width:32%">Nome</th><th style="width:16%">Matrícula / CPF</th><th style="width:16%">Setor / Empresa</th><th>Assinatura</th></tr></thead><tbody>${ps.map((p,i)=>`<tr><td>${i+1}</td><td>${esc(p.nome)}</td><td>${esc(p.mat||rhCpfMask(p.cpf))}</td><td>${esc(p.org)}</td><td></td></tr>`).join('')}${[...Array(Math.max(0,4))].map((_,i)=>`<tr><td>${ps.length+i+1}</td><td></td><td></td><td></td><td></td></tr>`).join('')}</tbody></table>
 ${t['Conteúdo programático']?`<p><b>Conteúdo:</b> ${esc(t['Conteúdo programático'])}</p>`:''}<div class="foot"><div>${esc(t.Instrutor||'Instrutor')}</div><div>${esc(cfg['Responsável pelos certificados']||'Responsável')}</div></div>`.replace('%LOGOS%',`<div>${logos}</div>`));}
function rhTrDone(id){const t=rhList('Treinamentos').find(x=>x._id===id);if(!t)return;const ps=rhTrParts(t);if(!ps.length)return notify('Matricule participantes antes de finalizar.',true);
 rhModal('rh-trd','Finalizar treinamento — presença',`<p>Marque quem esteve presente. Os presentes recebem certificado com código de verificação.</p><form id="rh-trd-form" data-id="${esc(id)}" class="v22-attendance">${ps.map(p=>`<label>${esc(p.nome)}${p.terceiro?' <small>(terceiro)</small>':''}<select name="${esc(p.id)}"><option ${t.Presenças?.[p.id]!=='Ausente'?'selected':''}>Presente</option><option ${t.Presenças?.[p.id]==='Ausente'?'selected':''}>Ausente</option></select></label>`).join('')}</form>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="rh-trd">Cancelar</button><button type="button" class="primary-button" data-rh="trDoneSave">Finalizar e emitir certificados</button>`,true);}
/* 3.0.2: chave do treinamento (NR-35 = NR-35 escrito de qualquer jeito) e certificado "ativo" = o mais novo daquele treinamento para a pessoa */
function rhCertKey(n){const s=v25N(n);const m=s.match(/\bNR\s*-?\s*0?(\d{1,2})\b/);if(m&&!/AGROTOX|MOTOSSERRA|TRATOR/.test(s))return 'NR'+Number(m[1]);return s;}
function rhCertAtivo(c){if(!c||c.Situação==='Cancelado')return false;const k=rhCertKey(c.Treinamento),who=c['Participante ID']||v25N(c.Participante);
 return !rhList('Certificados').some(o=>o!==c&&o.Situação!=='Cancelado'&&(o['Participante ID']||v25N(o.Participante))===who&&rhCertKey(o.Treinamento)===k&&(String(o.Data)>String(c.Data)||(o.Data===c.Data&&String(o._created)>String(c._created))));}
function rhCode(){const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';const b=crypto.getRandomValues(new Uint8Array(10));return [...b].map(x=>A[x%A.length]).join('');}
async function rhTrDoneSave(btn){const f=document.getElementById('rh-trd-form');const id=f.dataset.id;const t=rhList('Treinamentos').find(x=>x._id===id);const pres=Object.fromEntries(new FormData(f));
 btn.disabled=true;try{const rec={...t,Presenças:pres,Situação:'Concluído','Concluído em':new Date().toISOString(),'Concluído por':rhUser(),_updated:new Date().toISOString()};await rhPut('Treinamentos',rec);let n=0;
  for(const p of rhTrParts(rec)){const ex=rhList('Certificados').find(c=>c['Treinamento ID']===id&&c['Participante ID']===p.id);
   if(pres[p.id]!=='Presente'){if(ex&&ex.Situação!=='Cancelado')await rhPut('Certificados',{...ex,Situação:'Cancelado',_updated:new Date().toISOString()});continue;}
   await rhPut('Certificados',{...(ex||{}),...rhNew(ex||{}),Código:ex?.Código||rhCode(),'Treinamento ID':id,'Participante ID':p.id,Participante:p.nome,CPF:p.cpf,Telefone:p.tel,Treinamento:rec.Treinamento,'Carga horária':rec['Carga horária'],Data:rec.Data,Local:rec.Local||'',Instrutor:rec.Instrutor||'','Empresa do instrutor':rec['Empresa do instrutor']||'','Validade até':rhTrValidity(rec),'Emitido em':ex?.['Emitido em']||rhT(),Situação:'Válido'});n++;}
  rhClose('rh-trd');render();notify(`Treinamento finalizado: ${n} certificado(s).`);rhTrCerts(id);}catch(e){btn.disabled=false;notify(e.message,true);}}
const rhCertUrl=c=>`${location.origin}/api/public/certificado/${c.Código}`;
function rhTrCerts(id){const t=rhList('Treinamentos').find(x=>x._id===id);const cs=rhList('Certificados').filter(c=>c['Treinamento ID']===id&&c.Situação!=='Cancelado');
 rhModal('rh-trcs','Certificados — '+(t?.Treinamento||''),`<p class="muted">O PDF é montado na hora em que alguém abre o link (paisagem, com as três logomarcas e o código de verificação).</p><div class="table-scroll"><table class="data-table"><thead><tr><th>Participante</th><th>Código</th><th>Validade</th><th>Ações</th></tr></thead><tbody>${cs.map(c=>`<tr><td>${esc(c.Participante)}</td><td><code>${esc(c.Código)}</code></td><td>${v25BR(c['Validade até'])||'—'}</td><td class="v25-nw"><a class="table-action" href="${esc(rhCertUrl(c))}/pdf" target="_blank" rel="noopener">PDF</a> <button type="button" class="table-action v26-wa" data-rh="certWa" data-id="${esc(c._id)}">WhatsApp</button></td></tr>`).join('')||'<tr><td colspan="4">Nenhum certificado.</td></tr>'}</tbody></table></div>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="rh-trcs">Fechar</button>`,true);}
function rhCertWa(id){const c=rhList('Certificados').find(x=>x._id===id);if(!c)return;rhWaOpen(c.Telefone,`Olá, ${v26First(c.Participante)}! 🎓\n\nParabéns pela conclusão do treinamento *${c.Treinamento}* (${v25BR(c.Data)}).\n\nSeu certificado está aqui:\n${rhCertUrl(c)}\n\nCódigo de verificação: ${c.Código}${c['Validade até']?`\nVálido até ${v25BR(c['Validade até'])}.`:''}`);}

/* ============================ Relógio de ponto ============================ */
let rhPonto=null;
const rhPP={...v25MonthRange(v25CurMonth()),emp:''};
function rhPontoPage(){rhColKick();const imps=rhList('Ponto importações').sort((a,b)=>String(b._created).localeCompare(String(a._created)));
 const marks=rhList('Ponto marcações');const days=v26Days(rhPP.from,rhPP.to);
 const byEmp=new Map();for(const m of marks){if(rhPP.emp&&m['Colaborador ID']!==rhPP.emp)continue;const cur=byEmp.get(m['Colaborador ID'])||{};for(const [d,t] of Object.entries(m.Marcações||{}))if(d>=rhPP.from&&d<=rhPP.to)cur[d]=[...new Set([...(cur[d]||[]),...t])].sort();byEmp.set(m['Colaborador ID'],cur);}
 content.innerHTML=rhPnbBar()+shellHero('Carregar arquivo ponto','Carregue o arquivo AFD do relógio. O sistema liga cada marcação ao funcionário pelo CPF, PIS, matrícula ou nome, junta com a escala do dia e mostra quem esqueceu de bater o ponto.','RH / Relógio de ponto')+
 `<section class="panel rh-afd-guide"><h3>Como tirar o arquivo AFD (relógio Control iD + SmartPonto)</h3><ol><li><b>Pelo SmartPonto (computador da granja):</b> depois de coletar as marcações do relógio, use a opção de exportar o <b>AFD</b> do REP (costuma ficar na aba <b>Fiscalização</b>) e salve o arquivo .txt.</li><li><b>Pelo pen drive:</b> no relógio, entre no menu (senha de administrador) → <b>Pen drive</b> → <b>Exportar AFD</b>. Leve o pen drive até o computador.</li><li><b>Pelo computador da granja:</b> no navegador, digite o endereço IP do relógio, entre com o usuário administrador e exporte o <b>AFD</b> (o nome do menu muda um pouco conforme a versão do relógio).</li><li>Clique em <b>Importar arquivo AFD</b> aqui embaixo e escolha o arquivo (.txt). Pode importar o arquivo inteiro sempre: marcações repetidas são ignoradas.</li></ol><p class="muted">O AFD traz o nome e o CPF de quem está cadastrado no relógio. Quem ainda não tem CPF no AgroVelyx é ligado pelo nome e o CPF é gravado no cadastro na hora de confirmar.</p></section>
 <div class="v231-toolbar"><button type="button" class="primary-button" data-rh="pontoImport">Carregar arquivo AFD</button></div>
 <section class="panel"><h3>Importações (${imps.length})</h3><div class="table-scroll"><table class="data-table"><thead><tr><th>Quando</th><th>Quem</th><th>Arquivo</th><th>Formato</th><th>Período</th><th>Marcações</th><th>Identificados</th><th>Não identificados</th><th>Repetidas</th></tr></thead><tbody>
 ${imps.map(i=>`<tr><td class="v25-nw">${esc(new Date(i._created).toLocaleString('pt-BR'))}</td><td>${esc(i['Lançado por']||'')}</td><td>${i['Arquivo original']?`<a href="/api/rh/files?key=${encodeURIComponent(i['Arquivo original'])}" target="_blank">${esc(i.Arquivo)}</a>`:esc(i.Arquivo)}</td><td>${esc(i.Formato)}</td><td class="v25-nw">${v25BR(i['Período de'])} a ${v25BR(i['Período até'])}</td><td>${i.Marcações}</td><td>${i.Identificados}</td><td>${i['Não identificados']}${(i['Ids não identificados']||[]).length?`<small class="rh-sub">${esc(i['Ids não identificados'].slice(0,5).join(', '))}</small>`:''}</td><td>${i.Repetidas}</td></tr>`).join('')||'<tr><td colspan="9">Nenhuma importação ainda.</td></tr>'}</tbody></table></div></section>
 <section class="panel"><h3>Marcações</h3><div class="v25-filter-grid"><label class="field"><span>De</span><input type="date" id="rh-pp-from" value="${rhPP.from}"></label><label class="field"><span>Até</span><input type="date" id="rh-pp-to" value="${rhPP.to}"></label>${rhF.emp('rh-pp-emp','Colaborador',rhPP.emp).replace('name="rh-pp-emp"','id="rh-pp-emp"').replace('<option value="">Selecione</option>','<option value="">Todos</option>')}</div>
 <div class="table-scroll"><table class="data-table"><thead><tr><th>Colaborador</th><th>Data</th><th>Marcações</th><th>Escala do dia</th></tr></thead><tbody>
 ${[...byEmp.entries()].flatMap(([eid,ds])=>Object.keys(ds).sort().map(d=>{const e=v26Emp(eid);const x=e?v26Day(e,d):null;return `<tr><td>${esc(rhEmpLabel(e)||eid)}</td><td class="v25-nw">${v25BR(d)} ${V26_DOW[v26Dow(d)]}</td><td>${ds[d].map(h=>`<span class="rh-chip">${h}</span>`).join(' ')}${ds[d].length%2?' <span class="rh-st rh-st-warn">ímpar</span>':''}</td><td>${x?v26Cell(x):''}</td></tr>`;})).join('')||'<tr><td colspan="4">Sem marcações no período.</td></tr>'}</tbody></table></div></section>`;}
function rhParseAfd(text){const out=[];const people=new Map();let fmt='';for(const raw of text.split(/\r?\n/)){const l=raw.replace(/\s+$/,'');if(l.length<20)continue;
 if(l[9]==='5'){const p671=/^\d{9}5\d{4}-\d{2}-\d{2}T[\d:]{5,8}[-+]\d{4}([IAE])(\d{12})(.+?)\s{2,}/.exec(l+'  '),p1510=/^\d{9}5\d{12}([IAE])(\d{12})(.+?)\s{2,}/.exec(l+'  ');const m=p671||p1510;if(m){const id=m[2].replace(/^0(\d{11})$/,'$1');if(m[1]==='E')people.delete(id);else people.set(id,m[3].trim());}continue;}
 if(l[9]!=='3')continue;
 const r671=/^(\d{9})3(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::\d{2})?[-+]\d{4}(\d{11,12})/.exec(l);
 if(r671){fmt='AFD (Portaria 671)';out.push({date:r671[2],time:`${r671[3]}:${r671[4]}`,id:r671[5].replace(/^0(\d{11})$/,'$1'),nsr:r671[1]});continue;}
 const r1510=/^(\d{9})3(\d{2})(\d{2})(\d{4})(\d{2})(\d{2})(\d{12})/.exec(l);
 if(r1510){fmt=fmt||'AFD (Portaria 1510)';out.push({date:`${r1510[4]}-${r1510[3]}-${r1510[2]}`,time:`${r1510[5]}:${r1510[6]}`,id:r1510[7].replace(/^0(\d{11})$/,'$1'),nsr:r1510[1]});}}
 return {fmt,rows:out,people,idType:/671/.test(fmt)?'CPF':'PIS'};}
function rhParseSheet(raw){raw=(raw||[]).map(r=>(r||[]).map(c=>typeof c==='number'?c:String(c??'').trim()));const h=raw.findIndex(r=>r.some(c=>/^(CPF|PIS|MATRICULA)/.test(v25N(c)))&&r.some(c=>/^DATA/.test(v25N(c))));if(h<0)return {fmt:'',rows:[]};
 const N=raw[h].map(v25N);const ix=re=>N.findIndex(x=>re.test(x));const cId=[ix(/^CPF/),ix(/^PIS/),ix(/^MATRICULA/)];const cD=ix(/^DATA/),cH=ix(/^HORA/);const out=[];
 for(const r of raw.slice(h+1)){let date=r[cD];if(typeof date==='number')date=v25Iso(new Date(Math.round((date-25569)*864e5)+43200000));else if(/^\d{2}\/\d{2}\/\d{4}/.test(date))date=date.slice(6,10)+'-'+date.slice(3,5)+'-'+date.slice(0,2);
  let time=cH>=0?r[cH]:String(r[cD]).slice(11,16);if(typeof time==='number')time=`${String(Math.floor(time*24)).padStart(2,'0')}:${String(Math.round(time*1440)%60).padStart(2,'0')}`;time=String(time||'').slice(0,5);
  const id=cId.map(i=>i>=0?rhDigits(r[i]):'').find(Boolean)||'';if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^\d{2}:\d{2}$/.test(time)||!id)continue;out.push({date,time,id});}
 return {fmt:'Planilha (Excel/CSV)',rows:out};}
function rhPontoPick(){const i=document.createElement('input');i.type='file';i.accept='.txt,.afd,.csv,.xlsx';i.multiple=true;i.onchange=async()=>{const files=[...(i.files||[])];if(!files.length)return;
 try{let all=null;const bad=[];
  for(const file of files){let res;if(/\.(xlsx|csv)$/i.test(file.name))res=rhParseSheet(await v25ReadFile(file));else{const buf=await file.arrayBuffer();let txt=new TextDecoder('utf-8').decode(buf);if(txt.includes('\uFFFD'))txt=new TextDecoder('windows-1252').decode(buf);res=rhParseAfd(txt);}
   if(!res.rows.length){bad.push(file.name);continue;}
   if(!all)all={fmt:res.fmt,rows:[],people:new Map(),idType:res.idType};all.rows.push(...res.rows);for(const [k,v] of (res.people||new Map()))all.people.set(k,v);if(all.fmt!==res.fmt)all.fmt+=' + '+res.fmt;}
  if(bad.length)notify(`Sem marcações ou formato não reconhecido: ${bad.join(', ')}`,true);
  if(!all)return;
  const name=files.length===1?files[0].name:`${files.length-bad.length} arquivos AFD (${files.filter(f=>!bad.includes(f.name)).map(f=>(f.name.match(/AFD(\d{17})/)||[])[1]?.slice(-5)||f.name).join(', ')})`;
  rhPontoPreview({name,files:files.filter(f=>!bad.includes(f.name))},all);}catch(e){notify('Não foi possível ler: '+e.message,true);}};i.click();}

function rhPontoBuild(res,opt={}){const staff=rhList('Colaboradores');const link=new Map();
 const byName=nm=>{const k=v25N(nm);if(!k)return null;const ex=staff.filter(e=>v25N(e['Nome completo'])===k);if(ex.length===1)return ex[0];const pre=staff.filter(e=>{const n=v25N(e['Nome completo']);return n.startsWith(k)||k.startsWith(n);});return !opt.strict&&pre.length===1?pre[0]:null;};
 const kind=res.idType||'CPF';const cache=new Map();
 const find=id=>{if(cache.has(id))return cache.get(id);let e=staff.find(e=>rhDigits(e.CPF)===id)||staff.find(e=>rhDigits(e.PIS)===id)||staff.find(e=>String(e.Matrícula||'')===String(Number(id)));
  if(!e){const nm=res.people?.get(id);const n=nm&&byName(nm);if(n&&!rhDigits(n[kind])){link.set(n._id,{id,nm,kind});e=n;}}cache.set(id,e||null);return e||null;};
 const existing=new Set();for(const m of rhList('Ponto marcações'))for(const [d,ts] of Object.entries(m.Marcações||{}))for(const t of ts)existing.add(m['Colaborador ID']+'|'+d+'|'+t);
 const seen=new Set();const per=new Map();const unk=new Map();let dup=0;
 for(const r of res.rows){const e=find(r.id);if(!e){unk.set(r.id,(unk.get(r.id)||0)+1);continue;}const k=e._id+'|'+r.date+'|'+r.time;if(existing.has(k)||seen.has(k)){dup++;continue;}seen.add(k);const m=per.get(e._id)||{};(m[r.date]??=[]).push(r.time);per.set(e._id,m);}
 const dates=res.rows.map(r=>r.date).sort();return {res,per,unk,dup,link,from:dates[0],to:dates[dates.length-1]};}
function rhPontoPreview(file,res){const B=rhPontoBuild(res);const {per,unk,dup,link}=B;rhPonto={file,...B};const nId=[...per.values()].reduce((a,m)=>a+Object.values(m).reduce((x,t)=>x+t.length,0),0);
 rhModal('rh-pt','Prévia da importação de ponto',`<div class="v231-info-grid"><div><small>Arquivo</small><strong>${esc(file.name)}</strong></div><div><small>Formato reconhecido</small><strong>${esc(res.fmt)}</strong></div><div><small>Período</small><strong>${v25BR(rhPonto.from)} a ${v25BR(rhPonto.to)}</strong></div><div><small>Marcações no arquivo</small><strong>${res.rows.length}</strong></div><div><small>Colaboradores identificados (CPF/PIS)</small><strong>${per.size}</strong></div><div><small>Marcações novas</small><strong>${nId}</strong></div><div><small>Repetidas (ignoradas)</small><strong>${dup}</strong></div><div><small>Sem cadastro</small><strong>${unk.size} pessoa(s) · ${[...unk.values()].reduce((a,b)=>a+b,0)} marcação(ões)</strong></div></div>
 ${link.size?`<p class="notice"><b>${link.size}</b> colaborador(es) ligados pelo <b>nome</b> cadastrado no relógio. O CPF/PIS do relógio será gravado no cadastro deles: ${esc([...link.values()].slice(0,8).map(x=>x.nm).join(', '))}${link.size>8?'…':''}.</p>`:''}
 ${unk.size?rhPontoLinkTable(res,unk):''}
 ${false?`<p class="muted">CPF/PIS sem cadastro: ${esc([...unk.keys()].slice(0,15).join(', '))}${unk.size>15?'…':''}. Cadastre o CPF ou PIS no colaborador e importe de novo (as repetidas são ignoradas).</p>`:''}
 <div class="table-scroll v26-scroll"><table class="data-table"><thead><tr><th>Colaborador</th><th>Dias</th><th>Marcações</th></tr></thead><tbody>${[...per.entries()].map(([id,m])=>`<tr><td>${esc(rhEmpLabel(v26Emp(id)||rhList('Colaboradores').find(x=>x._id===id)))}</td><td>${Object.keys(m).length}</td><td>${Object.values(m).reduce((a,t)=>a+t.length,0)}</td></tr>`).join('')}</tbody></table></div>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="rh-pt">Cancelar</button>${nId?'':'<span class="muted" style="margin-right:auto;color:#a15c07">Nada novo para gravar: nenhum CPF/PIS do arquivo está nos cadastros. Cadastre o CPF dos colaboradores (Colaboradores › Importar colaboradores) e importe este arquivo de novo.</span>'}<button type="button" class="primary-button" data-rh="pontoSave" ${nId?'':'disabled'}>Confirmar importação</button>`,true);}
async function rhPontoCommit(P,meta={}){const key=meta.key||'';
 const imp={...rhNew(),Arquivo:meta.name||P.file?.name||'',...(meta.extra||{}),'Arquivo original':key,Formato:P.res.fmt,'Período de':P.from,'Período até':P.to,Marcações:P.res.rows.length,Identificados:P.per.size,'Não identificados':P.unk.size,'Ids não identificados':[...P.unk.keys()].slice(0,100),Repetidas:P.dup,Situação:'Em teste'};
 await rhPut('Ponto importações',imp);let n=0;
 for(const [eid,x] of P.link||[]){const e=rhList('Colaboradores').find(c=>c._id===eid);if(!e)continue;await rhPut('Colaboradores',{...e,[x.kind||'CPF']:x.id,_updated:new Date().toISOString()});}
 for(const [eid,m] of P.per){for(const d of Object.keys(m))m[d].sort();await rhPut('Ponto marcações',{...rhNew(),'Colaborador ID':eid,Colaborador:rhEmpName(eid),'Importação ID':imp._id,Marcações:m});n++;meta.onProgress&&meta.onProgress(n,P.per.size);}
  return {imp,n};}
async function rhPontoSave(btn){if(!rhPonto)return;btn.disabled=true;const P=rhPonto;try{let key='';try{const fl=P.file?.files||[P.file];const ks=[];for(const f of fl){const k=(await rhUpload(f,'ponto'))?.key;if(k)ks.push(k);}key=ks[0]||'';}catch{/* sem R2: segue sem guardar o original */}
const {n}=await rhPontoCommit(P,{key,onProgress:(i,t)=>{btn.textContent=`Gravando ${i}/${t}...`;}});
 rhPonto=null;rhClose('rh-pt');render();notify(`Importação gravada: ${n} colaborador(es).${key?'':' (Arquivo original não guardado: R2 ainda não ligado.)'}`);}catch(e){btn.disabled=false;notify(e.message,true);}}

/* ============================ Configurações ============================ */
function rhCfgPage(){const cfg=rhCfg();const sectors=[...new Set([...v26Sectors(),...rhSectorOptions()])].filter(x=>x!=='Sem setor').sort((a,b)=>a.localeCompare(b,'pt-BR'));const cargos=rhCargoOptions();
 content.innerHTML=shellHero('Configurações do RH','Travas da escala, prazos do ASO, município e logomarca da granja para certificados e listas de presença.','RH')+
 `<form id="rh-cfg-form"><section class="panel"><h3>Travas da escala</h3><div class="v25-filter-grid">${rhF.num('Máx dias seguidos','Máximo de dias seguidos trabalhando',cfg['Máx dias seguidos'],{step:'1'})}${rhF.num('Descanso mínimo (h)','Descanso mínimo entre jornadas (h)',cfg['Descanso mínimo (h)'],{step:'0.5'})}</div>
  </section>
 <section class="panel"><h3>Jornada padrão</h3><p class="muted">Horário que entra sozinho em toda escala nova. Almoço padrão: escritório, administração e gerência das 12:00 às 13:00; demais setores das 11:30 às 12:30. Mude o que precisar em cada setor. Guardas (12x36) não usam esta jornada.</p>
  <div class="v25-filter-grid"><label class="field"><span>Entrada padrão</span><input type="time" name="jEnt" value="${esc((cfg['Jornada padrão']||{}).Entrada||'07:30')}"></label><label class="field"><span>Saída padrão</span><input type="time" name="jSai" value="${esc((cfg['Jornada padrão']||{}).Saída||'16:54')}"></label></div>
  <div class="table-scroll"><table class="data-table"><thead><tr><th>Setor</th><th>Entrada</th><th>Saída</th><th>Almoço início</th><th>Almoço fim</th><th>Horas/dia</th></tr></thead><tbody>${sectors.map(s=>{const j=v26Jorn(s);return `<tr data-jsec="${esc(s)}"><td><b>${esc(s)}</b></td><td><input type="time" name="Entrada" value="${esc(j.Entrada)}"></td><td><input type="time" name="Saída" value="${esc(j.Saída)}"></td><td><input type="time" name="Almoço início" value="${esc(j['Almoço início'])}"></td><td><input type="time" name="Almoço fim" value="${esc(j['Almoço fim'])}"></td><td class="rh-jh">${rhJornH(j)}</td></tr>`;}).join('')||'<tr><td colspan="6">Cadastre colaboradores com setor.</td></tr>'}</tbody></table></div>
  <div class="v25-filter-grid"><label class="v25-check"><input type="checkbox" name="jApply"> Atualizar também as escalas já cadastradas</label><label class="field"><span>a partir de</span><input type="date" name="jFrom" value="${v26Mon(v26Add(v25Today(),7))}"></label></div>
  <p class="muted"><small>As escalas já cadastradas só mudam se você marcar a caixa acima. O passado não muda e o rodízio das folgas continua igual.</small></p></section>
 <section class="panel"><h3>Mínimo por setor</h3>
  <h4>Mínimo de pessoas trabalhando por dia, por setor (0 = sem trava)</h4><div class="v25-filter-grid">${sectors.map(s=>`<label class="field"><span>${esc(s)}</span><input type="number" min="0" step="1" data-min-sec="${esc(s)}" value="${esc((cfg['Mínimo por setor']||{})[s]||0)}"></label>`).join('')||'<p class="muted">Cadastre colaboradores com setor.</p>'}</div></section>
 <section class="panel"><h3>ASO — prazo do periódico</h3><div class="v25-filter-grid">${rhF.num('Prazo ASO padrão (meses)','Prazo padrão (meses)',cfg['Prazo ASO padrão (meses)'],{step:'1'})}</div><h4>Prazo por cargo (vazio = padrão), conforme o PCMSO</h4><div class="v25-filter-grid">${cargos.map(c=>`<label class="field"><span>${esc(c)}</span><input type="number" min="1" step="1" data-aso-cargo="${esc(c)}" value="${esc((cfg['Prazo ASO por cargo']||{})[c]||'')}"></label>`).join('')||'<p class="muted">Sem cargos cadastrados.</p>'}</div></section>
 <section class="panel"><h3>Certificados e documentos</h3><div class="v25-filter-grid">${rhF.text('Responsável pelos certificados','Responsável que assina',cfg['Responsável pelos certificados'])}${rhF.text('Cargo do responsável','Cargo do responsável',cfg['Cargo do responsável'])}</div>
  <div class="field"><span>Logomarca da granja (usada em todos os certificados e listas)</span><div class="rh-logo-box" id="rh-logo-g">${cfg['Logo da granja (JPEG)']?`<img src="${cfg['Logo da granja (JPEG)']}" alt="">`:'<small>sem imagem</small>'}</div><input type="file" accept="image/*" data-rh-logo="g">${(data.records['Dados da granja']||[])[0]?.Logomarca?'<button type="button" class="table-action" data-rh="cfgLogoFromFarm">Usar a logomarca de "Dados da granja"</button>':''}</div></section>
 <div class="v231-toolbar"><button type="button" class="primary-button" data-rh="cfgSave">Salvar configurações</button></div></form>`;}
async function rhCfgSave(btn){const f=document.getElementById('rh-cfg-form');const v=rhFormVals(f);const min={},aso={};
 f.querySelectorAll('[data-min-sec]').forEach(i=>{const n=Number(i.value);if(n>0)min[i.dataset.minSec]=n;});f.querySelectorAll('[data-aso-cargo]').forEach(i=>{const n=Number(i.value);if(n>0)aso[i.dataset.asoCargo]=n;});
 const JK=['Entrada','Saída','Almoço início','Almoço fim'];const std={Entrada:f.elements.jEnt.value||'07:30',Saída:f.elements.jSai.value||'16:54'};const jsec={};
 f.querySelectorAll('tr[data-jsec]').forEach(tr=>{const sec=tr.dataset.jsec;const base={...v26JornDefault(sec),...std};const o={};for(const k of JK){const val=tr.querySelector(`[name="${k}"]`).value;if(val&&val!==base[k])o[k]=val;}if(Object.keys(o).length)jsec[sec]=o;});
 const jApply=f.elements.jApply.checked,jFrom=f.elements.jFrom.value;if(jApply&&!jFrom)return notify('Informe a partir de quando atualizar as escalas.',true);
 btn.disabled=true;try{await rhSaveCfg({'Jornada padrão':std,'Jornada por setor':jsec,'Máx dias seguidos':Number(v['Máx dias seguidos'])||6,'Descanso mínimo (h)':Number(v['Descanso mínimo (h)'])||11,'Prazo ASO padrão (meses)':Number(v['Prazo ASO padrão (meses)'])||12,'Mínimo por setor':min,'Prazo ASO por cargo':aso,'Responsável pelos certificados':v['Responsável pelos certificados']||'','Cargo do responsável':v['Cargo do responsável']||''});let n=0;if(jApply&&confirm(`Atualizar o horário das escalas ativas a partir de ${v25BR(jFrom)}?`))n=await v26ApplyJornada(jFrom);render();notify(n?`Configurações salvas. ${n} escala(s) atualizadas com a jornada do setor.`:'Configurações salvas.');}catch(e){btn.disabled=false;notify(e.message,true);}}

/* ============================== Painel ============================== */
function rhDash(){rhColKick();const staff=v26Staff(),all=rhList('Colaboradores').filter(e=>e&&e['Nome completo']);const t=rhT();
 const bySec=new Map();for(const e of staff)bySec.set(v26Sector(e),(bySec.get(v26Sector(e))||0)+1);
 const aso=staff.map(e=>({e,...rhAsoStatus(e)}));const asoBad=aso.filter(x=>x.cls==='bad'),asoWarn=aso.filter(x=>x.cls==='warn');
 const cats=rhList('CAT').filter(c=>!c['Recibo eSocial']);const certs=rhList('Certificados').filter(c=>rhCertAtivo(c)&&c['Validade até']&&rhDiff(t,c['Validade até'])<=30);
 const afast=staff.filter(e=>e.Situação==='Afastado');const noPat=staff.filter(e=>e.Situação!=='Afastado'&&!rhSemPonto(e)&&!v26CurrentPattern(e));const pnb=rhFaltas();const aus=rhList('Férias e ausências').filter(a=>a.Situação!=='Rejeitada'&&a['Data inicial']<=t&&(a['Data final']||a['Data inicial'])>=t);
 const ocs=rhList('Ocorrências').filter(o=>o.Situação!=='Cancelada'&&o.Data>=v25CurMonth()+'-01');const next=rhHolidays(new Date().getFullYear()).concat(rhHolidays(new Date().getFullYear()+1)).filter(h=>h.date>=t).slice(0,4);
 const week=v26Days(v26Mon(t),v26Add(v26Mon(t),6));const al=rhEscalaAlerts(staff,week).filter(a=>a.sev==='alta');
 const card=(l,n,s,go,cls='')=>`<button type="button" class="module-metric rh-card ${cls}" data-rh="go" data-page="${esc(go)}"><small>${esc(l)}</small><strong>${n}</strong><span>${s}</span></button>`;
 content.innerHTML=shellHero('Painel do RH','Visão geral: equipe, escalas, saúde ocupacional, acidentes e treinamentos.','AgroVelyx /RH')+
 `<div class="module-metrics rh-cards">${card('Colaboradores ativos',staff.length-afast.length,`${afast.length} afastado(s) · ${all.length-staff.length} inativo(s)`,'Colaboradores')}${card('Travas da escala (semana)',al.length,al.length?'problema(s) na semana':'tudo certo','Escala da semana',al.length?'rh-card-bad':'')}${card('Sem escala',noPat.length,'colaborador(es)','Configurador de escala',noPat.length?'rh-card-warn':'')}${card('Ausentes hoje',aus.length+afast.length,'férias, atestados, afastamentos','Férias e ausências')}
 ${card('ASO vencido / sem ASO',asoBad.length,`${asoWarn.length} vencendo em 30 dias`,'ASO',asoBad.length?'rh-card-bad':asoWarn.length?'rh-card-warn':'')}${card('CAT sem recibo',cats.length,'falta enviar ao eSocial','Registro de CAT',cats.length?'rh-card-bad':'')}${card('Certificados vencendo',certs.length,'em até 30 dias','Certificados',certs.length?'rh-card-warn':'')}${card('Ocorrências no mês',ocs.length,'lançadas','Ocorrências')}${pnb.lastFile?card('Pontos não batidos',pnb.open.length,`últimos ${RH_FALTA_DIAS} dias · relógio até ${v25BR(pnb.lastFile)}${pnb.semEscala?` · ${pnb.semEscala} sem escala`:''}`,'Pontos não batidos',pnb.open.length?'rh-card-bad':''):card('Pontos não batidos',0,'aguardando integração do relógio','Relógio de ponto')}</div>
 <div class="rh-two"><section class="panel"><h3>Colaboradores por setor</h3>${[...bySec.entries()].sort((a,b)=>b[1]-a[1]).map(([s,n])=>`<div class="rh-bar"><span>${esc(s)}</span><div><i style="width:${Math.round(n/Math.max(...bySec.values())*100)}%"></i></div><b>${n}</b></div>`).join('')||'<p class="muted">Sem colaboradores.</p>'}</section>
 <section class="panel"><h3>Próximos feriados</h3>${next.map(h=>`<div class="rh-next"><b>${v25BR(h.date)}</b> ${V26_DOW[v26Dow(h.date)]} <span class="rh-chip ${RH_HOL_COLORS[h.tipo]}">${esc(h.tipo==='Facultativo'?'Facultativo':h.tipo)}</span> ${esc(h.nome)}</div>`).join('')}
 <h3 style="margin-top:16px">Avisos</h3><ul class="rh-warn-list">${[...asoBad.slice(0,5).map(x=>`ASO: ${x.e['Nome completo']} — ${x.st}`),...cats.slice(0,5).map(c=>`CAT ${c['Número interno']}: ${rhCatPrazo(c).st}`),...certs.slice(0,5).map(c=>`Certificado de ${c.Participante} (${c.Treinamento}) vence ${v25BR(c['Validade até'])}`),...al.slice(0,5).map(a=>a.msg)].map(x=>`<li>${esc(x)}</li>`).join('')||'<li>Nenhum aviso.</li>'}</ul></section></div>`;}

/* =============================== Navegação =============================== */
const RH_MENU=[['Painel do RH','dashboard'],['Colaboradores','users'],['Cargos e setores','users'],['Rotatividade','users',['Admissões','Desligamentos']],['Organograma','network',['Organograma resumido','Organograma detalhado']],['Escalas','calendar',['Escala da semana','Configurador de escala','Configurações de mensagens','Relatório de escalas']],['Calendário','calendar'],['Relógio de ponto','clock',['Espelho ponto','Fechamento de ponto','Acerto de ponto','Conexão com o sistema de ponto','Carregar arquivo ponto']],['Envio para contabilidade','document',['Informativo de holerites','Admissões e desligamentos','Férias e afastamentos','Ocorrências e advertências','Acidentes (CAT) e ASO','Enviar à contabilidade']],['Ocorrências','document'],['Férias e ausências','calendar'],['Treinamentos','document',['Treinamentos','Certificados','Importar certificados antigos']],['ASO','shield'],['CAT','shield',['Abertura de CAT','Registro de CAT']],['Configurações do RH','settings'],['Backups','save']];
const RH_PAGES={'Painel do RH':rhDash,'Colaboradores':rhStaffPage,'Cargos e setores':()=>renderHierarchy(),'Escala da semana':()=>v26WeekPage(),'Escalas':()=>v26WeekPage(),'Escalas cadastradas':()=>v26ListPage(),'Configurador de escala':()=>v26ListPage(),'Configurações de mensagens':()=>v26ConfigPage(),'Relatório de escalas':()=>v26ReportPage(),'Calendário':rhCalPage,'Relógio de ponto':()=>rhPontoHome(),'Carregar arquivo ponto':rhPontoPage,'Integração do relógio':rhPontoPage,'Pontos não batidos':()=>rhFaltaPage(),'Espelho ponto':()=>rhCartaoPage(),'Cartão ponto':()=>rhCartaoPage(),'Fechamento de ponto':()=>rhFechPage(),'Fechamento':()=>rhFechPage(),'Acerto de ponto':()=>rhAcertoPage(),'Admissões':()=>rhAdmPage(),'Desligamentos':()=>rhDesPage(),'Informativo de holerites':()=>rhCtb('hol'),'Admissões e desligamentos':()=>rhCtb('adm'),'Férias e afastamentos':()=>rhCtb('aus'),'Ocorrências e advertências':()=>rhCtb('oc'),'Acidentes (CAT) e ASO':()=>rhCtb('cat'),'Enviar à contabilidade':()=>rhCtbSend(),'Conexão com o sistema de ponto':()=>rhConexPage(),'Ocorrências':rhOcPage,'Férias e ausências':rhAusPage,'Treinamentos':rhTrPage,'Certificados':()=>ciListPage(),'Importar certificados antigos':()=>ciImportPage(),'ASO':rhAsoPage,'Abertura de CAT':()=>rhCatOpenPage(rhCatEditId||''),'Registro de CAT':rhCatListPage,'Configurações do RH':rhCfgPage};
let rhCatEditId='';const rhOpen=new Set(['Organograma','Escalas','CAT','Relógio de ponto','Treinamentos']);
if(RH_MODE){
 document.title='AgroVelyx /RH | Stratéchne';group='RH';page='Painel do RH';expanded='RH';
 drawNav=function(){nav.innerHTML=RH_MENU.map(([n,ic,sub])=>sub?`<button class="nav-group ${rhOpen.has(n)?'expanded':''}" data-rhx="${esc(n)}">${icon(ic)}<span>${esc(n)}</span>${icon('chevron',15)}</button><div class="nav-sub ${rhOpen.has(n)?'open':''}">${sub.map(s=>`<button class="${page===s?'active':''}" data-rhp="${esc(s)}">${esc(s)}</button>`).join('')}</div>`
  :`<button class="nav-main ${page===n?'active':''}" data-rhp="${esc(n)}">${icon(ic)} <span>${esc(n)}</span></button>`).join('')+`<a class="nav-main rh-back" href="/">${icon('dashboard')} <span>← Voltar ao AgroVelyx</span></a>`;};
 render=function(){if(!RH_PAGES[page])page='Painel do RH';group='RH';document.getElementById('current-title').textContent=page;drawNav();try{RH_PAGES[page]();}catch(e){content.innerHTML=`<section class="panel"><p>Erro ao abrir a tela: ${esc(e.message)}</p></section>`;console.error(e);}
  if(page!=='Abertura de CAT')rhCatEditId='';try{updateConnection();}catch{}document.getElementById('sidebar')?.classList.remove('open');};
}else{
 /* No AgroVelyx: o grupo RH vira um atalho para /rh */
 const rhBaseNav=drawNav;drawNav=function(){rhBaseNav();const g=nav.querySelector('[data-expand="RH"]');if(!g)return;const sub=g.nextElementSibling;if(sub)sub.innerHTML=`<a class="rh-open-link" href="/rh/">Abrir AgroVelyx /RH ↗</a>`;};
}
document.addEventListener('click',e=>{const x=e.target.closest('[data-rhx]');if(x){e.stopImmediatePropagation();const n=x.dataset.rhx;if(n==='Relógio de ponto'&&page!=='Relógio de ponto'){rhOpen.add(n);page=n;render();return;}rhOpen.has(n)?rhOpen.delete(n):rhOpen.add(n);drawNav();return;}
 const p=e.target.closest('[data-rhp]');if(p){e.stopImmediatePropagation();page=p.dataset.rhp;rhCatEditId='';render();window.scrollTo(0,0);}},true);

/* ============================== Ações ============================== */
document.addEventListener('click',async e=>{const b=e.target.closest('[data-rh]');if(!b||/^(org|doc|bk)/.test(b.dataset.rh))return;e.stopImmediatePropagation();const a=b.dataset.rh,id=b.dataset.id;try{switch(a){
 case 'go':page=b.dataset.page;render();window.scrollTo(0,0);break;
 case 'empNew':rhEmpForm();break;case 'empEdit':rhClose('rh-ficha');rhEmpForm(id);break;case 'empView':rhEmpView(id);break;case 'empSave':await rhEmpSave(b);break;case 'genMat':await rhGenMat(b);break;
 case 'empSit':rhC.sit=b.dataset.v;render();break;case 'rhsector':rhC.sector=b.dataset.sector;render();break;case 'empXlsx':rhEmpExport('xlsx');break;case 'empCsv':rhEmpExport('csv');break;
 case 'calYear':rhCal.year+=Number(b.dataset.n);render();break;case 'calShow':rhCal.show[b.dataset.k]=!rhCal.show[b.dataset.k];render();break;case 'calHolNew':rhHolForm();break;
 case 'calHolSave':{const f=document.getElementById('rh-hol-form');if(!f.reportValidity())break;const v=rhFormVals(f);const c=rhCfg();const key=v.rec?v.data.slice(5):v.data;const dup=(c['Feriados personalizados']||[]).find(x=>x.data===key);if(dup){rhClose('rh-hol');rhCal.year=Number(v.data.slice(0,4))||rhCal.year;rhCal.show[dup.tipo||'Municipal']=true;render();notify(`Esse dia já está cadastrado: ${dup.nome}.`);break;}rhCal.year=Number(v.data.slice(0,4))||rhCal.year;rhCal.show[v.tipo]=true;await rhSaveCfg({'Feriados personalizados':[...(c['Feriados personalizados']||[]),{data:v.rec?v.data.slice(5):v.data,nome:v.nome,tipo:v.tipo}]});rhClose('rh-hol');render();notify('Feriado incluído.');break;}
 case 'calHolDel':{if(!confirm(`Remover "${b.dataset.nome}"?`))break;const c=rhCfg();await rhSaveCfg({'Feriados personalizados':(c['Feriados personalizados']||[]).filter(x=>x.data!==b.dataset.key||x.nome!==b.dataset.nome)});render();break;}
 case 'calEstHide':{const c=rhCfg();await rhSaveCfg({'Estaduais ocultos':[...new Set([...(c['Estaduais ocultos']||[]),b.dataset.key])]});render();break;}
 case 'calEstShow':await rhSaveCfg({'Estaduais ocultos':[]});render();break;
 case 'ocNew':rhOcForm();break;case 'ocEdit':rhOcForm(id);break;case 'ocSave':await rhOcSave(b);break;case 'ocCancel':await rhOcCancel(id);break;case 'ocHist':rhHistModal(rhList('Ocorrências').find(x=>x._id===id)||{});break;
 case 'ocCsv':{const l=rhList('Ocorrências');v25Download(v26Csv([['Data','Matrícula','Colaborador','Tipo','Descrição','Justificativa','Situação','Lançado por'],...l.map(o=>[v25BR(o.Data),o.Matrícula||'',o.Colaborador,o.Tipo,o.Descrição||'',o.Justificativa||'',o.Situação||'',o['Lançado por']||''])]),'Ocorrencias.csv');break;}
 case 'ausNew':rhAusForm();break;case 'ausEdit':rhAusForm(id);break;case 'ausSave':await rhAusSave(b);break;
 case 'asoNew':rhAsoForm('',b.dataset.emp||'');break;case 'asoEdit':rhAsoForm(id);break;case 'asoSave':await rhAsoSave(b);break;case 'asoTab':rhA.tab=b.dataset.k;render();break;
 case 'catSave':await rhCatSave(b);break;case 'catEdit':rhCatEditId=id;page='Abertura de CAT';render();rhCatEditId=id;break;case 'catPrint':rhCatPrint(id);break;
 case 'trNew':rhTrForm();break;case 'trEdit':rhTrForm(id);break;case 'trSave':await rhTrSave(b);break;case 'trAddT':rhTrEdit.terceiros.push({id:'t-'+crypto.randomUUID(),Nome:'',CPF:'',Empresa:'',Telefone:''});rhTrTerc();break;
 case 'trDelT':rhTrEdit.terceiros.splice(Number(b.dataset.i),1);rhTrTerc();break;case 'trCom':rhTrCom(id);break;
 case 'trComSend':{const t=rhList('Treinamentos').find(x=>x._id===id);const p=rhTrPart(t,b.dataset.p);rhWaOpen(p.tel,rhTrMsg(t,p));break;}
 case 'trList':rhTrList(id);break;case 'trDone':rhTrDone(id);break;case 'trDoneSave':await rhTrDoneSave(b);break;case 'trCerts':rhTrCerts(id);break;case 'certWa':rhCertWa(id);break;
 case 'pontoImport':rhPontoPick();break;case 'pontoSave':await rhPontoSave(b);break;
 case 'cfgSave':await rhCfgSave(b);break;
 case 'cfgLogoFromFarm':{const src=(data.records['Dados da granja']||[])[0]?.Logomarca;const j=await rhUrlToJpeg(src);await rhSaveCfg({'Logo da granja (JPEG)':j});render();notify('Logomarca da granja definida.');break;}
 }}catch(err){b.disabled=false;notify(err.message||String(err),true);}},true);
document.addEventListener('change',async e=>{const t=e.target;try{
 if(t.dataset?.rhOff){const c=rhCfg();const off={...(c['Dias sem trabalho']||{})};if(t.checked)off[t.dataset.rhOff]=true;else delete off[t.dataset.rhOff];await rhSaveCfg({'Dias sem trabalho':off});notify(t.checked?'Marcado: a granja não trabalha nesse dia (todos de folga na escala).':'Desmarcado: dia normal de escala.');}
 else if(t.id==='rh-uf'){await rhSaveCfg({UF:t.value,Município:'','Código IBGE':''});render();}
 else if(t.id==='rh-mun'){await rhSaveCfg({Município:t.value,'Código IBGE':t.selectedOptions[0]?.dataset.id||''});notify(`Município: ${t.value}. Cadastre os feriados municipais em "+ Feriado municipal".`);}
 else if(t.id==='rh-oc-tipo'){rhO.tipo=t.value;render();}else if(t.id==='rh-oc-from'||t.id==='rh-oc-to'){rhO[t.id==='rh-oc-from'?'from':'to']=t.value;render();}else if(t.id==='rh-oc-canc'){rhO.canc=t.checked;render();}
 else if(t.id==='rh-pp-from'||t.id==='rh-pp-to'){rhPP[t.id==='rh-pp-from'?'from':'to']=t.value;render();}else if(t.id==='rh-pp-emp'){rhPP.emp=t.value;render();}
 else if(t.dataset?.rhLogo){const file=t.files?.[0];if(!file)return;const j=await rhImgToJpeg(file);const k=t.dataset.rhLogo;
  if(k==='g'){await rhSaveCfg({'Logo da granja (JPEG)':j});render();notify('Logomarca da granja salva.');}else{rhTrEdit[k==='t'?'logoT':'logoE']=j;document.getElementById('rh-logo-'+k).innerHTML=`<img src="${j}" alt="">`;}}
 else if(t.dataset?.rhT!==undefined){rhTrEdit.terceiros[Number(t.dataset.rhT)][t.dataset.k]=t.value;}
}catch(err){notify(err.message||String(err),true);}});
document.addEventListener('input',e=>{const t=e.target;if(t.dataset?.rhT!==undefined){rhTrEdit.terceiros[Number(t.dataset.rhT)][t.dataset.k]=t.value;return;}
 if(t.id==='rh-tr-filter'){const q=v25N(t.value);document.querySelectorAll('.rh-tr-staff label').forEach(l=>l.style.display=!q||l.dataset.q.includes(q)?'':'none');return;}
 const map={'rh-emp-text':[rhC,'text'],'rh-oc-text':[rhO,'text']};const m=map[t.id];if(!m)return;clearTimeout(window.rhTyping);window.rhTyping=setTimeout(()=>{m[0][m[1]]=t.value;render();const i=document.getElementById(t.id);if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length);}},300);});
if(RH_MODE){const rhHeroBase=shellHero;shellHero=function(t,s,c){return rhHeroBase(t,s,c).replace(/AGROVELYX SUÍNOS · VERSÃO [\d.]+/,'AGROVELYX /RH · STRATÉCHNE RH');};}

/* ============================== Organograma ==============================
   Resumido: só cargos e posição. Detalhado: colaboradores (nome, cargo, setor, chefia direta).
   Os quadros podem ser arrastados (mouse ou dedo) e editados com um clique. Posições ficam salvas na configuração do RH. */
const ORG={w:{res:180,det:210},h:{res:66,det:92},gx:28,gy:70,pad:30};
const rhOrgCfg=k=>rhCfg()[k]||{};
function rhOrgResumido(){const cfg=rhOrgCfg('Organograma resumido');const staff=v26Staff();const hidden=new Set(cfg.ocultos||[]);
 const cargos=[...new Set([...rhList('Cargos e setores').map(x=>x['Cargo / função']).filter(Boolean),...staff.map(e=>e.Cargo).filter(Boolean),...Object.keys(cfg.extras||{})])].filter(c=>!hidden.has(c));
 const pai={};const ref=Object.fromEntries(rhList('Cargos e setores').filter(x=>x['Cargo / função']).map(x=>[x['Cargo / função'],x]));
 for(const c of cargos){const r=ref[c];if(r?.['Relação hierárquica']==='Abaixo de'&&r['Cargo de referência'])pai[c]=r['Cargo de referência'];}
 for(const c of cargos){const r=ref[c];if(r?.['Relação hierárquica']==='Paralelo de'&&r['Cargo de referência']&&pai[r['Cargo de referência']])pai[c]??=pai[r['Cargo de referência']];}
 for(const e of staff){const sup=rhOrgSupEmp(e);if(e.Cargo&&sup?.Cargo&&sup.Cargo!==e.Cargo)pai[e.Cargo]??=sup.Cargo;}
 Object.assign(pai,cfg.pai||{});for(const c of Object.keys(pai))if(!cargos.includes(pai[c])||pai[c]===c)delete pai[c];
 const setorOf=c=>{const m=new Map();for(const e of staff)if(e.Cargo===c)m.set(v26Sector(e),(m.get(v26Sector(e))||0)+1);return ref[c]?.Setor||[...m.entries()].sort((a,b)=>b[1]-a[1])[0]?.[0]||'';};
 return cargos.map(c=>({id:c,title:c,sub:setorOf(c),count:staff.filter(e=>e.Cargo===c).length,parent:pai[c]||''}));}
function rhOrgSupEmp(e){if(!e)return null;const staff=v26Staff();if(e['Superior imediato ID'])return staff.find(x=>x._id===e['Superior imediato ID'])||null;const n=v25N(e['Superior imediato']);return n?staff.find(x=>x._id!==e._id&&v25N(x['Nome completo'])===n)||null:null;}
function rhOrgDetalhado(){return v26Staff().map(e=>{const s=rhOrgSupEmp(e);return {id:e._id,title:e['Nome completo'],sub:e.Cargo||'Sem cargo',sub2:v26Sector(e),mat:e.Matrícula||'',parent:s&&s._id!==e._id?s._id:''};});}
function rhOrgLayout(nodes,kind,saved){const W=ORG.w[kind],H=ORG.h[kind];const by=Object.fromEntries(nodes.map(n=>[n.id,n]));
 const kids=new Map();for(const n of nodes){const p=by[n.parent]&&!rhOrgCycle(by,n.id,n.parent)?n.parent:'';n._p=p;if(!kids.has(p))kids.set(p,[]);kids.get(p).push(n);}
 for(const l of kids.values())l.sort((a,b)=>String(a.title).localeCompare(String(b.title),'pt-BR'));
 const width=n=>{const k=kids.get(n.id)||[];n._w=k.length?Math.max(W,k.reduce((a,c)=>a+width(c),0)+ORG.gx*(k.length-1)):W;return n._w;};
 const place=(n,x,depth)=>{n._ax=x+(n._w-W)/2;n._ay=ORG.pad+depth*(H+ORG.gy);let cx=x;for(const c of (kids.get(n.id)||[])){place(c,cx,depth+1);cx+=c._w+ORG.gx;}};
 let x=ORG.pad;for(const r of (kids.get('')||[])){width(r);place(r,x,0);x+=r._w+ORG.gx*2;}
 for(const n of nodes){const p=saved?.[n.id];n.x=p?p.x:(n._ax??ORG.pad);n.y=p?p.y:(n._ay??ORG.pad);}return nodes;}
function rhOrgCycle(by,id,parent){let p=parent,i=0;while(p&&i++<200){if(p===id)return true;p=by[p]?._p??by[p]?.parent;}return false;}
const rhOrgState={kind:'res',nodes:[]};
function rhOrgPage(kind){rhOrgState.kind=kind;const isRes=kind==='res';const key=isRes?'Organograma resumido':'Organograma detalhado';const nodes=rhOrgLayout(isRes?rhOrgResumido():rhOrgDetalhado(),kind,rhOrgCfg(key).pos||{});rhOrgState.nodes=nodes;
 content.innerHTML=shellHero(isRes?'Organograma resumido':'Organograma detalhado',isRes?'Só as funções e a posição de cada uma. Arraste os quadros para organizar e clique para editar.':'Nomes, funções, setor e chefia direta. Arraste os quadros e clique para trocar o superior ou editar o colaborador.','RH / Organograma')+
 `<div class="v231-toolbar">${isRes?'<button type="button" class="primary-button" data-rh="orgNewCargo">+ Novo cargo</button>':'<button type="button" class="primary-button" data-rh="empNew">+ Novo colaborador</button>'}${isRes?'':'<button type="button" class="primary-button" data-rh="orgChefSetor">Definir chefia por setor</button>'}<button type="button" class="secondary-button" data-rh="orgAuto">Organizar automaticamente</button><button type="button" class="secondary-button" data-rh="orgPrint">Imprimir / PDF</button>${isRes&&(rhOrgCfg(key).ocultos||[]).length?`<button type="button" class="secondary-button" data-rh="orgUnhide">Mostrar cargos ocultos (${rhOrgCfg(key).ocultos.length})</button>`:''}</div>
 <p class="muted rh-org-help">Arraste para mover (a posição salva sozinha) · clique no quadro para editar · o superior define as linhas.</p>
 <section class="panel rh-org-wrap"><div class="rh-org" id="rh-org">${nodes.length?'':'<p class="muted">Cadastre colaboradores ou cargos para montar o organograma.</p>'}</div></section>`;rhOrgDraw();}
function rhOrgDraw(){const box=document.getElementById('rh-org');if(!box)return;const k=rhOrgState.kind,W=ORG.w[k],H=ORG.h[k],nodes=rhOrgState.nodes;if(!nodes.length)return;const by=Object.fromEntries(nodes.map(n=>[n.id,n]));
 const maxX=Math.max(...nodes.map(n=>n.x+W))+ORG.pad,maxY=Math.max(...nodes.map(n=>n.y+H))+ORG.pad;
 const lines=nodes.filter(n=>n._p&&by[n._p]).map(n=>{const p=by[n._p];const x1=p.x+W/2,y1=p.y+H,x2=n.x+W/2,y2=n.y;const my=y1+(y2-y1)/2;return `<path d="M${x1} ${y1} V${my} H${x2} V${y2}" />`;}).join('');
 box.style.width=maxX+'px';box.style.height=maxY+'px';
 box.innerHTML=`<svg class="rh-org-lines" width="${maxX}" height="${maxY}">${lines}</svg>`+nodes.map(n=>`<div class="rh-org-node rh-org-${k}" data-org="${esc(n.id)}" style="left:${n.x}px;top:${n.y}px;width:${W}px;height:${H}px"><strong>${esc(n.title)}</strong>${k==='res'?`<small>${esc(n.sub||'')}</small><span>${n.count} colaborador(es)</span>`:`<small>${esc(n.sub)}</small><span>${esc(n.sub2)}${n.mat?' · '+esc(n.mat):''}</span>`}</div>`).join('');}
let rhOrgDrag=null,rhOrgSaveT=null;
document.addEventListener('pointerdown',e=>{const el=e.target.closest('.rh-org-node');if(!el||e.button>0)return;const n=rhOrgState.nodes.find(x=>x.id===el.dataset.org);if(!n)return;
 rhOrgDrag={n,el,sx:e.clientX,sy:e.clientY,ox:n.x,oy:n.y,moved:false};el.setPointerCapture(e.pointerId);el.classList.add('rh-org-drag');e.preventDefault();});
document.addEventListener('pointermove',e=>{const d=rhOrgDrag;if(!d)return;const dx=e.clientX-d.sx,dy=e.clientY-d.sy;if(!d.moved&&Math.hypot(dx,dy)<5)return;d.moved=true;
 d.n.x=Math.max(0,Math.round((d.ox+dx)/10)*10);d.n.y=Math.max(0,Math.round((d.oy+dy)/10)*10);d.el.style.left=d.n.x+'px';d.el.style.top=d.n.y+'px';
 const by=Object.fromEntries(rhOrgState.nodes.map(n=>[n.id,n])),k=rhOrgState.kind,W=ORG.w[k],H=ORG.h[k];const svg=document.querySelector('#rh-org .rh-org-lines');
 if(svg)svg.innerHTML=rhOrgState.nodes.filter(n=>n._p&&by[n._p]).map(n=>{const p=by[n._p];const x1=p.x+W/2,y1=p.y+H,x2=n.x+W/2,y2=n.y;const my=y1+(y2-y1)/2;return `<path d="M${x1} ${y1} V${my} H${x2} V${y2}" />`;}).join('');});
document.addEventListener('pointerup',e=>{const d=rhOrgDrag;if(!d)return;rhOrgDrag=null;d.el.classList.remove('rh-org-drag');
 if(!d.moved){rhOrgEdit(d.n.id);return;}rhOrgDraw();clearTimeout(rhOrgSaveT);rhOrgSaveT=setTimeout(rhOrgSavePos,600);});
async function rhOrgSavePos(){const k=rhOrgState.kind,key=k==='res'?'Organograma resumido':'Organograma detalhado';const cur=rhOrgCfg(key);
 try{await rhSaveCfg({[key]:{...cur,pos:Object.fromEntries(rhOrgState.nodes.map(n=>[n.id,{x:n.x,y:n.y}]))}});notify('Posição salva.');}catch(err){notify('Não foi possível salvar a posição: '+err.message,true);}}
function rhOrgEdit(id){const k=rhOrgState.kind,nodes=rhOrgState.nodes,n=nodes.find(x=>x.id===id);if(!n)return;const by=Object.fromEntries(nodes.map(x=>[x.id,x]));
 const desc=new Set([id]);let grew=true;while(grew){grew=false;for(const x of nodes)if(x._p&&desc.has(x._p)&&!desc.has(x.id)){desc.add(x.id);grew=true;}}
 const opts=nodes.filter(x=>!desc.has(x.id)).sort((a,b)=>String(a.title).localeCompare(String(b.title),'pt-BR')).map(x=>[x.id,k==='res'?x.title:`${x.title} — ${x.sub}`]);
 if(k==='res'){const ref=rhList('Cargos e setores').find(x=>x['Cargo / função']===id);
  rhModal('rh-orge','Editar cargo',`<form id="rh-orge-form" class="form-grid" data-id="${esc(id)}">${rhF.text('nome','Nome do cargo',n.title,{req:true,wide:true})}${rhF.text('setor','Setor',ref?.Setor||n.sub||'')}${rhF.sel('pai','Subordinado a',opts,n._p,{})}<p class="muted v25-wide">${n.count} colaborador(es) com este cargo. Trocar o nome atualiza o cargo deles também.</p></form>`,
  `<button type="button" class="secondary-button" data-rh="orgHide" data-id="${esc(id)}">Ocultar do organograma</button><button type="button" class="secondary-button" data-v25="close" data-target="rh-orge">Cancelar</button><button type="button" class="primary-button" data-rh="orgSaveCargo">Salvar</button>`);}
 else{const e=v26Emp(id);rhModal('rh-orge','Editar no organograma',`<form id="rh-orge-form" class="form-grid" data-id="${esc(id)}"><div class="field v25-wide"><span>Colaborador</span><strong>${esc(rhEmpLabel(e))}</strong></div>
  <label class="field"><span>Cargo</span><input name="Cargo" list="rh-cargos2" value="${esc(e.Cargo||'')}" maxlength="120"><datalist id="rh-cargos2">${rhCargoOptions().map(c=>`<option value="${esc(c)}">`).join('')}</datalist></label>
  <label class="field"><span>Setor</span><input name="Setor principal" list="rh-setores2" value="${esc(e['Setor principal']||'')}" maxlength="120"><datalist id="rh-setores2">${rhSectorOptions().map(c=>`<option value="${esc(c)}">`).join('')}</datalist></label>
  ${rhF.sel('sup','Chefia direta (superior)',opts,n._p||rhChefSug(e)||'',{wide:true})}${!n._p&&rhChefSug(e)?'<p class="muted v25-wide">Sugerido pela chefia do setor. Confira e clique em Salvar.</p>':''}</form>`,
  `<button type="button" class="secondary-button" data-rh="empView" data-id="${esc(id)}">Ver ficha</button><button type="button" class="secondary-button" data-v25="close" data-target="rh-orge">Cancelar</button><button type="button" class="primary-button" data-rh="orgSaveEmp">Salvar</button>`);}}
async function rhOrgSaveCargo(btn){const f=document.getElementById('rh-orge-form');if(!f.reportValidity())return;const old=f.dataset.id,v=rhFormVals(f),nome=v.nome.trim();const key='Organograma resumido',cur=rhOrgCfg(key);
 if(nome!==old&&rhCargoOptions().includes(nome)&&!confirm(`Já existe o cargo "${nome}". Juntar os dois?`))return;btn.disabled=true;
 try{const pai={...(cur.pai||{})};delete pai[old];if(v.pai)pai[nome]=v.pai;else pai[nome]='';for(const c of Object.keys(pai))if(pai[c]===old)pai[c]=nome;
  const pos={...(cur.pos||{})};if(pos[old]){pos[nome]=pos[old];if(nome!==old)delete pos[old];}const extras={...(cur.extras||{})};if(extras[old]){delete extras[old];extras[nome]=true;}
  if(nome!==old){for(const e of rhList('Colaboradores').filter(x=>x.Cargo===old))await storeSpecial('Colaboradores',{Cargo:nome},e._id,e);}
  const ref=rhList('Cargos e setores').find(x=>x['Cargo / função']===old);if(ref&&(nome!==old||v.setor!==(ref.Setor||'')))await rhPut('Cargos e setores',{...ref,'Cargo / função':nome,Setor:v.setor,_updated:new Date().toISOString()});
  else if(!ref&&v.setor)await rhPut('Cargos e setores',{...rhNew(),'Cargo / função':nome,Setor:v.setor});
  if(!pai[nome])delete pai[nome];
  await rhSaveCfg({[key]:{...cur,pai:Object.fromEntries(Object.entries({...pai,...(v.pai?{}:{[nome]:''})}).map(([a,b])=>[a,b])),pos,extras}});rhClose('rh-orge');render();notify('Cargo salvo.');}catch(err){btn.disabled=false;notify(err.message,true);}}
async function rhOrgSaveEmp(btn){const f=document.getElementById('rh-orge-form');const id=f.dataset.id,e=rhList('Colaboradores').find(x=>x._id===id);const v=rhFormVals(f);const sup=v26Emp(v.sup);btn.disabled=true;
 try{await storeSpecial('Colaboradores',{Cargo:v.Cargo,'Setor principal':v['Setor principal'],'Superior imediato':sup?sup['Nome completo']:'','Superior imediato ID':sup?sup._id:''},id,e);rhClose('rh-orge');render();notify('Organograma atualizado.');}catch(err){btn.disabled=false;notify(err.message,true);}}
function rhOrgPrint(){const box=document.getElementById('rh-org');if(!box)return;const title=page;
 rhPrintDoc(title,`%HEAD%<h1>${esc(title)}</h1><div style="position:relative;transform-origin:0 0;zoom:${Math.min(1,1050/box.offsetWidth).toFixed(3)}">${box.outerHTML}</div><style>.rh-org{position:relative}.rh-org-lines{position:absolute;left:0;top:0}.rh-org-lines path{fill:none;stroke:#7a8aa8;stroke-width:1.6}.rh-org-node{position:absolute;box-sizing:border-box;border:1.5px solid #1d2b4f;border-radius:10px;padding:7px 9px;background:#fff;display:flex;flex-direction:column;justify-content:center;gap:2px;overflow:hidden}.rh-org-node strong{font-size:12px}.rh-org-node small,.rh-org-node span{font-size:10px;color:#556}</style>`.replace('%LOGOS%',''),true);}
RH_PAGES['Organograma resumido']=()=>rhOrgPage('res');RH_PAGES['Organograma detalhado']=()=>rhOrgPage('det');RH_PAGES['Organograma']=()=>rhOrgPage('res');
document.addEventListener('click',async e=>{const b=e.target.closest('[data-rh^="org"]');if(!b)return;e.stopImmediatePropagation();const a=b.dataset.rh;try{switch(a){
 case 'orgAuto':{if(!confirm('Reorganizar todos os quadros automaticamente? As posições arrastadas à mão serão trocadas.'))break;const key=rhOrgState.kind==='res'?'Organograma resumido':'Organograma detalhado';await rhSaveCfg({[key]:{...rhOrgCfg(key),pos:{}}});render();notify('Organograma reorganizado.');break;}
 case 'orgPrint':rhOrgPrint();break;
 case 'orgNewCargo':{const n=prompt('Nome do novo cargo:');if(!n?.trim())break;const key='Organograma resumido',cur=rhOrgCfg(key);await rhSaveCfg({[key]:{...cur,extras:{...(cur.extras||{}),[n.trim()]:true},ocultos:(cur.ocultos||[]).filter(x=>x!==n.trim())}});render();rhOrgEdit(n.trim());break;}
 case 'orgHide':{const key='Organograma resumido',cur=rhOrgCfg(key);await rhSaveCfg({[key]:{...cur,ocultos:[...new Set([...(cur.ocultos||[]),b.dataset.id])]}});rhClose('rh-orge');render();notify('Cargo oculto do organograma.');break;}
 case 'orgUnhide':{const key='Organograma resumido';await rhSaveCfg({[key]:{...rhOrgCfg(key),ocultos:[]}});render();break;}
 case 'orgSaveCargo':await rhOrgSaveCargo(b);break;
 case 'orgSaveEmp':await rhOrgSaveEmp(b);break;
 }}catch(err){b.disabled=false;notify(err.message||String(err),true);}},true);

/* ======================= Documentos do colaborador =======================
   Junta num lugar só: documentos enviados (contrato, RG, CTPS...), ASO, atestados e ocorrências, férias e afastamentos,
   CAT e certificados de treinamento. Filtro por tipo, período e texto; download individual ou ZIP com tudo o que está filtrado. */
const RH_DOC_TIPOS=['Contrato de trabalho','Aditivo contratual','Ficha de registro','RG / CNH','CPF','CTPS','Título de eleitor','Certificado de reservista','Comprovante de residência','Certidão (nascimento/casamento)','Comprovante de escolaridade','Termo / declaração assinada','Recibo de EPI','Atestado médico','Outro'];
const rhDocS={emp:'',cat:'Todos',from:'',to:'',text:'',sel:new Set()};
function rhDocItems(empId){const e=rhList('Colaboradores').find(x=>x._id===empId);if(!e)return [];const same=r=>r['Colaborador ID']===e._id||(!r['Colaborador ID']&&v25N(r.Colaborador)===v25N(e['Nome completo']));const out=[];
 const push=(cat,date,desc,a,rec,extra={})=>out.push({cat,date:date||'',desc:desc||'',name:a.name,url:`/api/rh/files?key=${encodeURIComponent(a.key)}`,key:a.key,size:a.size||0,rec,...extra});
 for(const d of rhList('Documentos').filter(x=>x.Situação!=='Removido'&&same(x)))for(const a of (d.Anexos||[]))push(d.Tipo||'Documento',d.Data,d.Descrição,a,d,{removable:true});
 for(const r of rhList('ASO').filter(x=>x.Situação!=='Cancelado'&&same(x)))for(const a of (r.Anexos||[]))push('ASO',r['Data do exame'],`${r.Tipo} · ${r.Resultado||''}`,a,r);
 for(const r of rhList('Ocorrências').filter(x=>x.Situação!=='Cancelada'&&same(x))){const disc=rhIsDisc(r.Tipo),cat=r.Tipo==='Atestado médico'?'Atestado médico':disc?'Advertência / suspensão':'Ocorrência';
  if(disc)out.push({cat,date:r.Data||'',desc:`${r.Tipo} · ${r.Descrição||''}`,name:`Termo_${v25Slug(r.Tipo.startsWith('Suspens')?'suspensao':'advertencia')}_${v25Slug(e['Nome completo'])}_${v25BR(r.Data).replace(/\//g,'-')}.html`,url:rhTermoUrl(r,e),rec:r,generated:true});
  for(const a of (r.Anexos||[]))push(cat,r.Data,`${r.Tipo} · ${r.Descrição||''}${disc?' (via assinada)':''}`,a,r);}
 for(const r of rhList('Férias e ausências').filter(x=>x.Situação!=='Rejeitada'&&same(x)))for(const a of (r.Anexos||[]))push(r.Tipo==='Atestado'?'Atestado médico':r.Tipo||'Ausência',r['Data inicial'],`${r.Tipo} · ${v25BR(r['Data inicial'])} a ${v25BR(r['Data final'])}`,a,r);
 for(const r of rhList('CAT').filter(same))for(const a of (r.Anexos||[]))push('CAT',r['Data do acidente'],`${r['Número interno']||''} · ${r['Tipo de acidente']||''}`,a,r);
 for(const c of rhList('Certificados').filter(x=>x.Situação!=='Cancelado'&&x.Origem==='Importado'&&x['Participante ID']===e._id))for(const a of (c.Anexos||[]))push('Treinamento / certificado',c.Data,`${c.Treinamento}${c['Empresa que ministrou']?' · '+c['Empresa que ministrou']:''}${c['Validade até']?' · válido até '+v25BR(c['Validade até']):''} (importado)`,a,c);
 for(const c of rhList('Certificados').filter(x=>x.Situação!=='Cancelado'&&x.Origem!=='Importado'&&x['Participante ID']===e._id))out.push({cat:'Treinamento / certificado',date:c.Data,desc:`${c.Treinamento} · código ${c.Código}${c['Validade até']?' · válido até '+v25BR(c['Validade até']):''}`,name:`Certificado_${v25Slug(c.Treinamento)}_${c.Código}.pdf`,url:`/api/public/certificado/${c.Código}/pdf`,rec:c,generated:true});
 return out.map((x,i)=>({...x,id:String(i)})).sort((a,b)=>String(b.date).localeCompare(String(a.date)));}
function rhDocFiltered(){const q=v25N(rhDocS.text);return rhDocItems(rhDocS.emp).filter(x=>(rhDocS.cat==='Todos'||x.cat===rhDocS.cat)&&(!rhDocS.from||x.date>=rhDocS.from)&&(!rhDocS.to||x.date<=rhDocS.to)&&(!q||v25N(x.cat+' '+x.desc+' '+x.name).includes(q)));}
function rhDocOpen(empId){if(empId&&empId!==rhDocS.emp)Object.assign(rhDocS,{emp:empId,cat:'Todos',from:'',to:'',text:''});rhDocS.sel=new Set();const e=rhList('Colaboradores').find(x=>x._id===rhDocS.emp);if(!e)return;rhClose('rh-ficha');
 const all=rhDocItems(e._id),list=rhDocFiltered();const cats=[...new Set(all.map(x=>x.cat))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
 rhModal('rh-docs','Documentos — '+rhEmpLabel(e),`<div class="v231-toolbar"><button type="button" class="primary-button" data-rh="docNew">+ Enviar documento</button><button type="button" class="secondary-button" data-rh="docZip" ${list.length?'':'disabled'}>Baixar ZIP (${list.length} filtrado${list.length===1?'':'s'})</button><button type="button" class="secondary-button" data-rh="docZipSel" disabled>Baixar ZIP dos marcados</button></div>
 <div class="v24-tabs">${['Todos',...cats].map(c=>`<button type="button" class="${rhDocS.cat===c?'active':''}" data-rh="docCat" data-k="${esc(c)}">${esc(c)} ${c==='Todos'?all.length:all.filter(x=>x.cat===c).length}</button>`).join('')}</div>
 <div class="v25-filter-grid"><label class="field"><span>De</span><input type="date" id="rh-doc-from" value="${rhDocS.from}"></label><label class="field"><span>Até</span><input type="date" id="rh-doc-to" value="${rhDocS.to}"></label><label class="field" style="grid-column:span 2"><span>Buscar</span><input type="search" id="rh-doc-text" value="${esc(rhDocS.text)}" placeholder="Ex.: contrato, NR-31, periódico"></label></div>
 <div class="table-scroll v26-scroll"><table class="data-table"><thead><tr><th><input type="checkbox" id="rh-doc-all" aria-label="Marcar todos"></th><th>Tipo</th><th>Data</th><th>Descrição</th><th>Arquivo</th><th>Ações</th></tr></thead><tbody>
 ${list.map(x=>`<tr><td><input type="checkbox" data-doc-sel="${x.id}"></td><td><span class="rh-chip">${esc(x.cat)}</span></td><td class="v25-nw">${v25BR(x.date)||'—'}</td><td>${esc(x.desc)}</td><td>${esc(x.name)}${x.size?` <small class="rh-sub">${(x.size/1024/1024).toFixed(2)} MB</small>`:''}${x.generated?'<small class="rh-sub">gerado na hora</small>':''}</td>
  <td class="v25-nw"><a class="table-action" href="${esc(x.url)}" target="_blank" rel="noopener">Abrir</a> <a class="table-action" href="${esc(x.url)}" download="${esc(x.name)}">Baixar</a>${x.removable?` <button type="button" class="table-action" data-rh="docDel" data-rec="${esc(x.rec._id)}">Remover</button>`:''}</td></tr>`).join('')||`<tr><td colspan="6">${all.length?'Nenhum documento com esses filtros.':'Nenhum documento ainda. Envie o contrato e os outros documentos pelo botão "+ Enviar documento". Os anexos de ASO, atestados, CAT e os certificados aparecem aqui sozinhos.'}</td></tr>`}</tbody></table></div>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="rh-docs">Fechar</button>`,true);}
function rhDocNew(){const e=rhList('Colaboradores').find(x=>x._id===rhDocS.emp);
 rhModal('rh-docn','Enviar documento — '+(e?.['Nome completo']||''),`<form id="rh-docn-form" class="form-grid">${rhF.sel('Tipo','Tipo de documento',RH_DOC_TIPOS,'',{req:true})}${rhF.date('Data','Data do documento',rhT())}${rhF.text('Descrição','Descrição',''
 ,{wide:true,ph:'Ex.: contrato de experiência 45 dias'})}<label class="field v25-wide"><span>Arquivo(s) * (PDF ou foto, até 10 MB cada)</span><input type="file" name="__files" multiple accept=".pdf,image/*" required></label></form>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="rh-docn">Cancelar</button><button type="button" class="primary-button" data-rh="docSave">Enviar</button>`);}
async function rhDocSave(btn){const f=document.getElementById('rh-docn-form');if(!f.reportValidity())return;const e=rhList('Colaboradores').find(x=>x._id===rhDocS.emp);const v=rhFormVals(f);btn.disabled=true;btn.textContent='Enviando...';
 try{const files=await rhCollectFiles(f,'documentos');await rhPut('Documentos',{...rhNew(),...v,'Colaborador ID':e._id,Colaborador:e['Nome completo'],Matrícula:e.Matrícula||'',Situação:'Ativo',Anexos:files});rhClose('rh-docn');rhDocOpen();notify(`${files.length} arquivo(s) enviado(s).`);}catch(err){btn.disabled=false;btn.textContent='Enviar';notify(err.message,true);}}
async function rhDocZip(btn,onlySel){const e=rhList('Colaboradores').find(x=>x._id===rhDocS.emp);let list=rhDocFiltered();if(onlySel)list=list.filter(x=>rhDocS.sel.has(x.id));if(!list.length)return;
 const label=btn.textContent;btn.disabled=true;const files=[],used=new Set(),fails=[];let n=0;
 for(const x of list){btn.textContent=`Baixando ${++n}/${list.length}...`;try{const r=await fetch(x.url,{credentials:'same-origin'});if(!r.ok)throw Error(String(r.status));const buf=new Uint8Array(await r.arrayBuffer());
  let name=`${v25Slug(x.cat)}/${x.date?x.date+'_':''}${x.name.replace(/[\\/:*?"<>|]/g,'_')}`;let k=1;while(used.has(name)){name=name.replace(/(\.[^./]+)?$/,m=>`_${++k}${m}`);}used.add(name);files.push([name,buf]);}catch{fails.push(x.name);}}
 if(fails.length)files.push(['LEIA-ME_arquivos_que_falharam.txt',`Não foi possível baixar:\n${fails.join('\n')}\n`]);
 const zip=new Blob([v25Zip(files)],{type:'application/zip'});v25Download(zip,`Documentos_${e?.Matrícula||''}_${v25Slug(e?.['Nome completo']||'colaborador')}.zip`);
 btn.disabled=false;btn.textContent=label;notify(`ZIP gerado com ${files.length-(fails.length?1:0)} arquivo(s)${fails.length?` · ${fails.length} falharam`:''}.`,!!fails.length);}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-rh^="doc"]');if(!b)return;e.stopImmediatePropagation();const a=b.dataset.rh;try{switch(a){
 case 'docOpen':rhDocOpen(b.dataset.id);break;case 'docNew':rhDocNew();break;case 'docSave':await rhDocSave(b);break;
 case 'docCat':rhDocS.cat=b.dataset.k;rhDocOpen();break;
 case 'docZip':await rhDocZip(b,false);break;case 'docZipSel':await rhDocZip(b,true);break;
 case 'docDel':{const r=rhList('Documentos').find(x=>x._id===b.dataset.rec);if(!r||!confirm(`Remover "${r.Tipo}" de ${r.Colaborador}? O arquivo continua guardado no histórico.`))break;await rhPut('Documentos',{...r,Situação:'Removido','Removido por':rhUser(),'Removido em':new Date().toISOString(),_updated:new Date().toISOString()});rhDocOpen();notify('Documento removido da lista.');break;}
 }}catch(err){b.disabled=false;notify(err.message||String(err),true);}},true);
document.addEventListener('change',e=>{const t=e.target;if(!t.closest?.('#rh-docs'))return;
 if(t.id==='rh-doc-from'||t.id==='rh-doc-to'){rhDocS[t.id==='rh-doc-from'?'from':'to']=t.value;rhDocOpen();return;}
 if(t.id==='rh-doc-all'){document.querySelectorAll('#rh-docs [data-doc-sel]').forEach(c=>{c.checked=t.checked;t.checked?rhDocS.sel.add(c.dataset.docSel):rhDocS.sel.delete(c.dataset.docSel);});}
 else if(t.dataset.docSel!==undefined){t.checked?rhDocS.sel.add(t.dataset.docSel):rhDocS.sel.delete(t.dataset.docSel);}
 const z=document.querySelector('#rh-docs [data-rh="docZipSel"]');if(z){z.disabled=!rhDocS.sel.size;z.textContent=`Baixar ZIP dos marcados${rhDocS.sel.size?` (${rhDocS.sel.size})`:''}`;}});
document.addEventListener('input',e=>{if(e.target.id!=='rh-doc-text')return;clearTimeout(window.rhDocT);window.rhDocT=setTimeout(()=>{rhDocS.text=e.target.value;rhDocOpen();const i=document.getElementById('rh-doc-text');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length);}},300);});

/* ================================ Backups ================================
   Backup total do RH (todos os registros do RH desta granja) em arquivo BACKUPRH_<GRANJA>_<DD-MM-AAAA>_<HHhMM>.json.
   Automático: ao clicar no RH dentro do AgroVelyx (e ao abrir /rh direto), antes de abrir o RH.
   Carregar backup: prévia do que muda, backup de segurança do estado atual e restauração registro a registro. */
const RH_BACKUP_TYPES=['Colaboradores','Cargos e setores','Escalas','Férias e ausências','Treinamentos','Certificados','ASO','CAT','Ocorrências','Documentos','Ponto importações','Ponto marcações','RH Configuração'];
const RH_BACKUP_FORMAT='agrovelyx-rh-backup';
function rhFarmName(){const g=(data.records['Dados da granja']||[])[0]||{};return g['Nome fantasia']||sessionUser?.farmName||'GRANJA';}
function rhBackupName(ext='json'){const d=new Date(),p=n=>String(n).padStart(2,'0');const farm=String(rhFarmName()).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,'_').replace(/^_|_$/g,'')||'GRANJA';
 return `BACKUPRH_${farm}_${p(d.getDate())}-${p(d.getMonth()+1)}-${d.getFullYear()}_${p(d.getHours())}h${p(d.getMinutes())}.${ext}`;}
async function rhSha(text){const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));return [...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join('');}
async function rhBackupBuild(kind){const records={};const counts={};for(const t of RH_BACKUP_TYPES){records[t]=(data.records[t]||[]).filter(Boolean);counts[t]=records[t].length;}
 const body=JSON.stringify(records);return {format:RH_BACKUP_FORMAT,version:1,farm:rhFarmName(),farmId:sessionUser?.farmId||'',createdAt:new Date().toISOString(),createdBy:sessionUser?.username||'',kind,counts,total:Object.values(counts).reduce((a,b)=>a+b,0),sha256:await rhSha(body),records};}
function rhBackupLog(b,file,useBeacon){const rec={...rhNew(),Tipo:b.kind,Arquivo:file,Registros:b.total,Contagem:b.counts,SHA256:b.sha256,Granja:b.farm};
 const payload=JSON.stringify({id:rec._id,type:'RH Backups',value:rec});
 if(useBeacon&&navigator.sendBeacon){navigator.sendBeacon('/api/records',new Blob([payload],{type:'application/json'}));return;}
 rhPut('RH Backups',rec).catch(()=>{});}
async function rhBackupDownload(kind='manual',useBeacon=false){const b=await rhBackupBuild(kind);const name=rhBackupName('json');
 v25Download(new Blob([JSON.stringify(b,null,1)],{type:'application/json'}),name);rhBackupLog(b,name,useBeacon);try{sessionStorage.setItem('rhBackupAt',String(Date.now()));}catch{}return {b,name};}
async function rhBackupZip(btn){const b=await rhBackupBuild('completo (com anexos)');const keys=new Map();
 for(const t of RH_BACKUP_TYPES)for(const r of b.records[t]){for(const a of (r.Anexos||[]))if(a?.key)keys.set(a.key,a.name);if(r['Arquivo original'])keys.set(r['Arquivo original'],r.Arquivo||'ponto.txt');}
 const files=[['backup.json',JSON.stringify(b,null,1)]],fails=[];let n=0;const label=btn.textContent;btn.disabled=true;
 for(const [key,nm] of keys){btn.textContent=`Baixando anexos ${++n}/${keys.size}...`;try{const r=await fetch(`/api/rh/files?key=${encodeURIComponent(key)}`,{credentials:'same-origin'});if(!r.ok)throw 0;files.push([`anexos/${key.split('/').slice(2).join('/')}`,new Uint8Array(await r.arrayBuffer())]);}catch{fails.push(nm);}}
 if(fails.length)files.push(['LEIA-ME_anexos_que_falharam.txt',fails.join('\n')]);
 const name=rhBackupName('zip');v25Download(new Blob([v25Zip(files)],{type:'application/zip'}),name);rhBackupLog(b,name,false);btn.disabled=false;btn.textContent=label;
 notify(`Backup completo gerado: ${b.total} registro(s) e ${keys.size-fails.length} anexo(s)${fails.length?` · ${fails.length} anexo(s) falharam`:''}.`,!!fails.length);}
function rhBackupPage(){const logs=rhList('RH Backups').slice().sort((a,b)=>String(b._created).localeCompare(String(a._created))).slice(0,30);const total=RH_BACKUP_TYPES.reduce((a,t)=>a+(data.records[t]||[]).length,0);
 content.innerHTML=shellHero('Backups','Backup total do RH e restauração. Sempre que o RH é aberto pelo AgroVelyx, o sistema baixa um backup automático antes de abrir.','RH')+
 `<div class="module-metrics"><div class="module-metric"><small>Registros do RH hoje</small><strong>${total}</strong><span>${RH_BACKUP_TYPES.length} tipos de cadastro</span></div><div class="module-metric"><small>Backup automático</small><strong>Ligado</strong><span>ao abrir o RH</span></div><div class="module-metric"><small>Último backup</small><strong>${logs[0]?esc(new Date(logs[0]._created).toLocaleDateString('pt-BR')):'—'}</strong><span>${logs[0]?esc(new Date(logs[0]._created).toLocaleTimeString('pt-BR').slice(0,5)+' · '+(logs[0].Tipo||'')):'nenhum ainda'}</span></div></div>
 <section class="panel"><h3>Fazer backup</h3><div class="v231-toolbar"><button type="button" class="primary-button" data-rh="bkDown">Backup total do RH</button><button type="button" class="secondary-button" data-rh="bkZip">Backup completo com anexos (ZIP)</button></div>
 <p class="muted">O arquivo sai com o nome <b>${esc(rhBackupName('json'))}</b> e vai para a pasta Downloads do computador. Guarde os backups numa pasta separada (ou num pen drive / nuvem).</p></section>
 <section class="panel"><h3>Carregar backup de RH</h3><div class="v231-toolbar"><button type="button" class="primary-button" data-rh="bkLoad">Carregar backup de RH</button></div>
 <p class="muted">Aceita o arquivo .json (ou o .zip completo). Antes de gravar, mostra o que vai voltar e baixa um backup de segurança do estado atual. Registros criados depois do backup não são apagados: eles aparecem na prévia.</p></section>
 <section class="panel"><h3>Histórico de backups</h3><div class="table-scroll"><table class="data-table"><thead><tr><th>Quando</th><th>Quem</th><th>Tipo</th><th>Arquivo</th><th>Registros</th></tr></thead><tbody>${logs.map(l=>`<tr><td class="v25-nw">${esc(new Date(l._created).toLocaleString('pt-BR'))}</td><td>${esc(l['Lançado por']||'')}</td><td>${esc(l.Tipo||'')}</td><td>${esc(l.Arquivo||'')}</td><td>${esc(l.Registros??'')}</td></tr>`).join('')||'<tr><td colspan="5">Nenhum backup registrado.</td></tr>'}</tbody></table></div></section>`;}
let rhRestore=null;
function rhBackupPick(){const i=document.createElement('input');i.type='file';i.accept='.json,.zip';i.onchange=async()=>{const f=i.files?.[0];if(!f)return;try{let text;
 if(/\.zip$/i.test(f.name)){const get=await v24Unzip(await f.arrayBuffer());text=await get('backup.json');if(!text)throw Error('O ZIP não tem o arquivo backup.json.');}else text=await f.text();
 const b=JSON.parse(text);if(b.format!==RH_BACKUP_FORMAT||!b.records)throw Error('Este arquivo não é um backup do RH.');
 const ok=(await rhSha(JSON.stringify(b.records)))===b.sha256;rhRestorePreview(f.name,b,ok);}catch(e){notify('Não foi possível ler o backup: '+e.message,true);}};i.click();}
function rhRestorePreview(file,b,ok){const rows=[];let changes=0;
 for(const t of RH_BACKUP_TYPES){const bk=(b.records[t]||[]).filter(r=>r&&r._id);const cur=new Map((data.records[t]||[]).filter(r=>r&&r._id).map(r=>[r._id,r]));let novo=0,alt=0,igual=0;
  for(const r of bk){const c=cur.get(r._id);if(!c)novo++;else if(JSON.stringify(c)!==JSON.stringify(r))alt++;else igual++;}
  const depois=[...cur.keys()].filter(id=>!bk.some(r=>r._id===id)).length;changes+=novo+alt;rows.push({t,novo,alt,igual,depois,n:bk.length});}
 rhRestore={b,rows};const other=b.farmId&&sessionUser?.farmId&&b.farmId!==sessionUser.farmId;
 rhModal('rh-rest','Carregar backup de RH',`<div class="v231-info-grid"><div><small>Arquivo</small><strong>${esc(file)}</strong></div><div><small>Granja do backup</small><strong>${esc(b.farm)}</strong></div><div><small>Feito em</small><strong>${esc(new Date(b.createdAt).toLocaleString('pt-BR'))} por ${esc(b.createdBy||'')}</strong></div><div><small>Integridade</small><strong>${ok?'✔ arquivo íntegro':'⚠ o conteúdo foi alterado depois do backup'}</strong></div></div>
 ${other?'<div class="notice">⚠ Este backup é de outra granja. Restaurar aqui vai copiar os registros dela para esta granja.</div>':''}
 <div class="table-scroll"><table class="data-table"><thead><tr><th>Cadastro</th><th class="v25-num">No backup</th><th class="v25-num">Voltam (apagados/novos)</th><th class="v25-num">Voltam ao estado do backup</th><th class="v25-num">Iguais</th><th class="v25-num">Criados depois (ficam)</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.t)}</td><td class="v25-num">${r.n}</td><td class="v25-num">${r.novo}</td><td class="v25-num">${r.alt}</td><td class="v25-num">${r.igual}</td><td class="v25-num">${r.depois}</td></tr>`).join('')}</tbody></table></div>
 <p class="muted">Antes de restaurar, o sistema baixa um backup de segurança do estado atual. Serão gravados <b>${changes}</b> registro(s).</p>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="rh-rest">Cancelar</button><button type="button" class="primary-button" data-rh="bkRestore" ${changes&&ok!==undefined?'':'disabled'}>Restaurar ${changes} registro(s)</button>`,true);}
async function rhRestoreRun(btn){if(!rhRestore)return;if(!confirm('Restaurar o backup agora? Um backup de segurança do estado atual será baixado antes.'))return;btn.disabled=true;
 await rhBackupDownload('segurança (antes de restaurar)');const {b}=rhRestore;const todo=[];
 for(const t of RH_BACKUP_TYPES){const cur=new Map((data.records[t]||[]).filter(r=>r&&r._id).map(r=>[r._id,r]));for(const r of (b.records[t]||[])){if(!r?._id)continue;const c=cur.get(r._id);if(!c||JSON.stringify(c)!==JSON.stringify(r))todo.push([t,r]);}}
 const order=t=>t==='Colaboradores'?0:t==='RH Configuração'?1:2;todo.sort((a,c)=>order(a[0])-order(c[0]));
 const res=await v252Pool(todo,async([t,r])=>{await rhPut(t,{...r,'Restaurado em':new Date().toISOString(),'Restaurado por':rhUser()});},n=>{btn.textContent=`Restaurando ${n}/${todo.length}...`;});
 rhPut('RH Backups',{...rhNew(),Tipo:'restauração',Arquivo:`restaurado de ${b.createdAt}`,Registros:res.done}).catch(()=>{});
 rhRestore=null;rhHolCache.clear();rhClose('rh-rest');render();notify(`Restauração concluída: ${res.done} registro(s)${res.fail?` · ${res.fail} com erro (tente carregar de novo)`:''}.`,!!res.fail);}
RH_PAGES['Backups']=rhBackupPage;
document.addEventListener('click',async e=>{const b=e.target.closest('[data-rh^="bk"]');if(!b)return;e.stopImmediatePropagation();try{switch(b.dataset.rh){
 case 'bkDown':{const r=await rhBackupDownload('manual');notify(`Backup baixado: ${r.name} (${r.b.total} registros).`);setTimeout(()=>{if(page==='Backups')render();},800);break;}
 case 'bkZip':await rhBackupZip(b);break;case 'bkLoad':rhBackupPick();break;case 'bkRestore':await rhRestoreRun(b);break;}}catch(err){b.disabled=false;notify(err.message||String(err),true);}},true);
/* Automático: no AgroVelyx, o atalho do RH baixa o backup antes de abrir /rh. Abrindo /rh direto, baixa ao carregar. */
document.addEventListener('click',async e=>{const a=e.target.closest('.rh-open-link');if(!a)return;e.preventDefault();e.stopImmediatePropagation();
 try{if(!sessionUser)throw Error('sem sessão');const r=await rhBackupDownload('automático (ao abrir o RH)',true);notify(`Backup automático baixado: ${r.name}. Abrindo o RH...`);}catch(err){if(!confirm('Não foi possível baixar o backup automático ('+(err.message||err)+'). Abrir o RH mesmo assim?'))return;}
 setTimeout(()=>{location.href='/rh/';},700);},true);
if(RH_MODE){let rhAutoDone=false;const rhRenderAuto=render;render=function(){rhRenderAuto();if(rhAutoDone||!sessionUser)return;rhAutoDone=true;let at=0;try{at=Number(sessionStorage.getItem('rhBackupAt')||0);}catch{}
 if(Date.now()-at>5*60*1000)setTimeout(()=>rhBackupDownload('automático (ao abrir o RH)').then(r=>notify(`Backup automático baixado: ${r.name}`)).catch(()=>notify('Não foi possível baixar o backup automático. Faça em Backups.',true)),600);};}

/* ================= Administração › Documentos e conformidade (AgroVelyx) =================
   Importar documento (PDF/foto, no R2) e, em cada um: Ver, Compartilhar e Excluir (com motivo, fica no histórico). */
const DOC_CONF='Documentos e conformidade';
const DOC_CONF_TIPOS=['Licença ambiental','Alvará de funcionamento','AVCB / Bombeiros','Certificado sanitário','Registro no MAPA / Adapar','Outorga de água','Contrato','Laudo técnico','Nota fiscal','GTA','Seguro','Outro'];
const rhDC={text:'',tipo:'Todos',sit:'Ativos'};
const rhDCStatus=r=>{if(!r.Validade)return {st:'Sem validade',cls:'muted'};const d=rhDiff(rhT(),r.Validade);return d<0?{st:'Vencido',cls:'bad'}:d<=30?{st:`Vence em ${d} dia(s)`,cls:'warn'}:{st:'Em dia',cls:'ok'};};
function rhDCPage(){const q=v25N(rhDC.text);const all=rhList(DOC_CONF).filter(Boolean);
 const list=all.filter(r=>(rhDC.sit==='Excluídos')===(r.Situação==='Excluído')).filter(r=>(rhDC.tipo==='Todos'||r.Tipo===rhDC.tipo)&&(!q||v25N([r['Descrição / código'],r.Tipo,r['Granja / setor'],r['Animal ou lote vinculado'],r.Observações].join(' ')).includes(q))).sort((a,b)=>String(b.Data||'').localeCompare(String(a.Data||'')));
 const venc=all.filter(r=>r.Situação!=='Excluído'&&['bad','warn'].includes(rhDCStatus(r).cls));
 content.innerHTML=shellHero(DOC_CONF,'Licenças, alvarás, laudos, contratos e outros documentos da granja. Importe o arquivo e depois veja, compartilhe ou exclua.','Administração')+
 `<div class="v231-toolbar"><button type="button" class="primary-button" data-dc="new">Importar documento</button><button type="button" class="secondary-button" data-dc="csv">Exportar CSV</button></div>
 ${venc.length?`<div class="notice">${venc.length} documento(s) vencido(s) ou vencendo em 30 dias: ${venc.slice(0,6).map(r=>esc(r['Descrição / código'])).join(', ')}${venc.length>6?'…':''}</div>`:''}
 <section class="panel v25-filters"><div class="v24-tabs">${['Ativos','Excluídos'].map(s=>`<button type="button" class="${rhDC.sit===s?'active':''}" data-dc="sit" data-v="${s}">${s}</button>`).join('')}</div>
 <div class="v25-filter-grid"><label class="field"><span>Tipo</span><select id="dc-tipo"><option>Todos</option>${DOC_CONF_TIPOS.map(t=>`<option ${rhDC.tipo===t?'selected':''}>${t}</option>`).join('')}</select></label><label class="field" style="grid-column:span 3"><span>Buscar</span><input type="search" id="dc-text" value="${esc(rhDC.text)}" placeholder="Descrição, setor, lote..."></label></div></section>
 <section class="panel"><h3>${list.length} documento(s)</h3><div class="table-scroll"><table class="data-table"><thead><tr><th>Descrição / código</th><th>Tipo</th><th>Granja / setor</th><th>Data</th><th>Validade</th><th>Arquivo</th><th>Ações</th></tr></thead><tbody>
 ${list.map(r=>{const s=rhDCStatus(r);const a=(r.Anexos||[])[0];return `<tr class="${r.Situação==='Excluído'?'v25-canceled':''}"><td><b>${esc(r['Descrição / código']||'')}</b>${r['Animal ou lote vinculado']?`<small class="rh-sub">Lote: ${esc(r['Animal ou lote vinculado'])}</small>`:''}</td><td>${esc(r.Tipo||'')}</td><td>${esc(r['Granja / setor']||'')}</td><td class="v25-nw">${v25BR(r.Data)}</td><td class="v25-nw">${r.Validade?v25BR(r.Validade)+` <span class="rh-st rh-st-${s.cls}">${esc(s.st)}</span>`:'—'}</td><td>${(r.Anexos||[]).map(x=>esc(x.name)).join('<br>')||'—'}</td>
  <td class="rh-actions">${a?`<button type="button" class="table-action" data-dc="view" data-id="${esc(r._id)}">Ver</button><button type="button" class="table-action v26-wa" data-dc="share" data-id="${esc(r._id)}">Compartilhar</button>`:''}${r.Situação==='Excluído'?`<span class="muted" title="${esc(r['Motivo da exclusão']||'')}">Excluído</span><button type="button" class="table-action" data-dc="restore" data-id="${esc(r._id)}">Restaurar</button>`:`<button type="button" class="table-action" data-dc="edit" data-id="${esc(r._id)}">Editar</button><button type="button" class="table-action" data-dc="del" data-id="${esc(r._id)}">Excluir</button>`}</td></tr>`;}).join('')||`<tr><td colspan="7">${all.length?'Nenhum documento com esses filtros.':'Nenhum documento ainda. Clique em "Importar documento".'}</td></tr>`}</tbody></table></div></section>`;}
function rhDCForm(id=''){const r=rhList(DOC_CONF).find(x=>x._id===id)||{};
 rhModal('dc-form',id?'Editar documento':'Importar documento',`<form id="dc-f" class="form-grid" data-id="${esc(id)}">${rhF.text('Descrição / código','Descrição / código',r['Descrição / código'],{req:true,wide:true,ph:'Ex.: Licença de operação IAT nº 1234'})}${rhF.sel('Tipo','Tipo',DOC_CONF_TIPOS,r.Tipo,{req:true})}${rhF.text('Granja / setor','Granja / setor',r['Granja / setor']||sessionUser?.farmName||'')}${rhF.text('Animal ou lote vinculado','Animal ou lote vinculado',r['Animal ou lote vinculado'])}${rhF.date('Data','Data de emissão',r.Data||rhT(),{req:true})}${rhF.date('Validade','Validade (se tiver)',r.Validade)}${rhF.area('Observações','Observações',r.Observações,{rows:2})}
 ${(r.Anexos||[]).length?`<div class="field v25-wide"><span>Arquivo atual</span>${(r.Anexos||[]).map(a=>esc(a.name)).join(', ')}</div>`:''}<label class="field v25-wide"><span>${id?'Trocar / incluir arquivo':'Arquivo *'} (PDF ou foto, até 10 MB)</span><input type="file" name="__files" multiple accept=".pdf,image/*" ${id?'':'required'}></label></form>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="dc-form">Cancelar</button><button type="button" class="primary-button" data-dc="save">${id?'Salvar':'Importar'}</button>`,true);}
async function rhDCSave(btn){const f=document.getElementById('dc-f');if(!f.reportValidity())return;const id=f.dataset.id,old=rhList(DOC_CONF).find(x=>x._id===id)||{};const v=rhFormVals(f);btn.disabled=true;btn.textContent='Enviando...';
 try{const files=await rhCollectFiles(f,'conformidade');await rhPut(DOC_CONF,{...old,...v,...rhNew(old),Situação:'Ativo',Anexos:[...(old.Anexos||[]),...files],Histórico:[...(old.Histórico||[]),{em:new Date().toISOString(),por:rhUser(),ação:id?'Alteração':'Importação'}]});rhClose('dc-form');render();notify(id?'Documento salvo.':'Documento importado.');}catch(e){btn.disabled=false;btn.textContent=id?'Salvar':'Importar';notify(e.message,true);}}
const rhDCUrl=a=>`/api/rh/files?key=${encodeURIComponent(a.key)}`;
async function rhDCShare(id){const r=rhList(DOC_CONF).find(x=>x._id===id);const a=(r?.Anexos||[])[0];if(!a)return;const txt=`${r['Descrição / código']} (${r.Tipo||'documento'})${r.Validade?` · validade ${v25BR(r.Validade)}`:''}`;
 try{const res=await fetch(rhDCUrl(a),{credentials:'same-origin'});if(!res.ok)throw Error('não foi possível baixar o arquivo');const blob=await res.blob();const file=new File([blob],a.name,{type:blob.type||a.type||'application/pdf'});
  if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:r['Descrição / código'],text:txt});return;}
  v25Download(blob,a.name);rhWaOpen('',`Segue o documento: ${txt}`);notify('Arquivo baixado. No WhatsApp, escolha o contato e arraste o arquivo para a conversa.');}catch(e){if(e.name!=='AbortError')notify('Não foi possível compartilhar: '+e.message,true);}}
async function rhDCDel(id){const r=rhList(DOC_CONF).find(x=>x._id===id);if(!r)return;const m=prompt(`Excluir "${r['Descrição / código']}"?\nEle sai da lista (fica em "Excluídos" e pode ser restaurado).\nMotivo:`);if(!m?.trim())return;
 await rhPut(DOC_CONF,{...r,Situação:'Excluído','Motivo da exclusão':m.trim(),'Excluído por':rhUser(),'Excluído em':new Date().toISOString(),_updated:new Date().toISOString(),Histórico:[...(r.Histórico||[]),{em:new Date().toISOString(),por:rhUser(),ação:'Exclusão',motivo:m.trim()}]});render();notify('Documento excluído (pode ser restaurado em "Excluídos").');}
if(!RH_MODE){const rhDCRenderBase=renderRecords;renderRecords=function(){if(page===DOC_CONF)return rhDCPage();return rhDCRenderBase();};}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-dc]');if(!b)return;e.stopImmediatePropagation();const id=b.dataset.id;try{switch(b.dataset.dc){
 case 'new':rhDCForm();break;case 'edit':rhDCForm(id);break;case 'save':await rhDCSave(b);break;
 case 'view':{const r=rhList(DOC_CONF).find(x=>x._id===id);const a=(r?.Anexos||[])[0];if(a)window.open(rhDCUrl(a),'_blank','noopener');break;}
 case 'share':await rhDCShare(id);break;case 'del':await rhDCDel(id);break;
 case 'restore':{const r=rhList(DOC_CONF).find(x=>x._id===id);await rhPut(DOC_CONF,{...r,Situação:'Ativo',_updated:new Date().toISOString(),Histórico:[...(r.Histórico||[]),{em:new Date().toISOString(),por:rhUser(),ação:'Restauração'}]});render();notify('Documento restaurado.');break;}
 case 'sit':rhDC.sit=b.dataset.v;render();break;
 case 'csv':{const l=rhList(DOC_CONF).filter(r=>r.Situação!=='Excluído');v25Download(v26Csv([['Descrição / código','Tipo','Granja / setor','Animal ou lote','Data','Validade','Situação','Arquivo'],...l.map(r=>[r['Descrição / código']||'',r.Tipo||'',r['Granja / setor']||'',r['Animal ou lote vinculado']||'',v25BR(r.Data),v25BR(r.Validade),rhDCStatus(r).st,(r.Anexos||[]).map(a=>a.name).join(' | ')])]),'Documentos_conformidade.csv');break;}
 }}catch(err){b.disabled=false;notify(err.message||String(err),true);}},true);
document.addEventListener('change',e=>{if(e.target.id==='dc-tipo'){rhDC.tipo=e.target.value;render();}});
document.addEventListener('input',e=>{if(e.target.id!=='dc-text')return;clearTimeout(window.rhDCT);window.rhDCT=setTimeout(()=>{rhDC.text=e.target.value;render();const i=document.getElementById('dc-text');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length);}},300);});

/* ================= Administração › Backup (sistema inteiro) =================
   Backup total: BACKUPTOTAL_<GRANJA>_<DD-MM-AAAA>_<HHhMM>.json. Automático ao entrar no sistema (uma vez a cada 30 min por aba).
   Restaurar: só os cadastros (erp_records); as outras tabelas vão no arquivo como cópia de segurança. */
const SYS_BK_FORMAT='agrovelyx-backup-total';
function sysBkName(){return rhBackupName('json').replace(/^BACKUPRH_/,'BACKUPTOTAL_');}
async function sysBkBuild(kind){let b;try{b=await api('/api/backup/full');}catch(e){/* sem permissão de administrador: backup dos cadastros que este usuário enxerga */
  const rows=[];for(const [t,l] of Object.entries(data.records))for(const v of l)if(v&&v._id)rows.push({id:v._id,record_type:t,payload_json:JSON.stringify(v)});
  b={format:SYS_BK_FORMAT,version:1,farmId:sessionUser?.farmId||'',farm:sessionUser?.farmName||'',createdAt:new Date().toISOString(),createdBy:sessionUser?.username||'',counts:{erp_records:rows.length},tables:{erp_records:rows},parcial:'Backup só dos cadastros visíveis para este usuário ('+e.message+').'};}
 b.kind=kind;b.farm=rhFarmName();b.sha256=await rhSha(JSON.stringify(b.tables));b.total=Object.values(b.counts).reduce((a,c)=>a+c,0);return b;}
async function sysBkDownload(kind='manual'){const b=await sysBkBuild(kind);const name=sysBkName();v25Download(new Blob([JSON.stringify(b)],{type:'application/json'}),name);
 rhPut('Backups do sistema',{...rhNew(),Tipo:kind,Arquivo:name,Registros:b.total,Tabelas:b.counts,SHA256:b.sha256,Parcial:b.parcial||''}).catch(()=>{});try{sessionStorage.setItem('agvTotalBackupAt',String(Date.now()));}catch{}return {b,name};}
function sysBkPage(){const logs=rhList('Backups do sistema').slice().sort((a,b)=>String(b._created).localeCompare(String(a._created))).slice(0,30);const n=Object.values(data.records).reduce((a,l)=>a+l.length,0);const admin=['OWNER','ADMIN'].includes(sessionUser?.role);
 content.innerHTML=shellHero('Backup','Backup total do sistema e restauração. Ao entrar no sistema, um backup total é baixado automaticamente.','Administração')+
 `<div class="module-metrics"><div class="module-metric"><small>Cadastros carregados</small><strong>${n}</strong><span>registros desta granja</span></div><div class="module-metric"><small>Backup automático</small><strong>Ligado</strong><span>ao entrar no sistema</span></div><div class="module-metric"><small>Último backup</small><strong>${logs[0]?esc(new Date(logs[0]._created).toLocaleDateString('pt-BR')):'—'}</strong><span>${logs[0]?esc(new Date(logs[0]._created).toLocaleTimeString('pt-BR').slice(0,5)+' · '+(logs[0].Tipo||'')):'nenhum ainda'}</span></div></div>
 ${admin?'':'<div class="notice">Seu usuário não é administrador: o backup inclui só os cadastros que você enxerga. O backup completo (todas as tabelas) é feito pelo usuário Master/Admin.</div>'}
 <section class="panel"><h3>Salvar</h3><div class="v231-toolbar"><button type="button" class="primary-button" data-sb="down">Salvar backup total do sistema</button></div><p class="muted">O arquivo sai como <b>${esc(sysBkName())}</b>, na pasta Downloads. Guarde numa pasta separada, pen drive ou nuvem.</p></section>
 <section class="panel"><h3>Restaurar</h3><div class="v231-toolbar"><button type="button" class="primary-button" data-sb="load">Restaurar sistema</button></div><p class="muted">Escolha o último backup válido (BACKUPTOTAL...json). O sistema confere se o arquivo está íntegro, mostra o que muda e baixa um backup de segurança antes de gravar. Restaura os cadastros; registros criados depois do backup não são apagados.</p>
 <p class="muted">Rede de segurança extra: o banco D1 da Cloudflare tem o <b>Time Travel</b>, que volta o banco inteiro a qualquer minuto dos últimos dias (painel Cloudflare › D1 › agrovelyx-prod › Time Travel).</p></section>
 <section class="panel"><h3>Histórico de backups</h3><div class="table-scroll"><table class="data-table"><thead><tr><th>Quando</th><th>Quem</th><th>Tipo</th><th>Arquivo</th><th>Registros</th></tr></thead><tbody>${logs.map(l=>`<tr><td class="v25-nw">${esc(new Date(l._created).toLocaleString('pt-BR'))}</td><td>${esc(l['Lançado por']||'')}</td><td>${esc(l.Tipo||'')}${l.Parcial?' <small class="rh-sub">parcial</small>':''}</td><td>${esc(l.Arquivo||'')}</td><td>${esc(l.Registros??'')}</td></tr>`).join('')||'<tr><td colspan="5">Nenhum backup registrado.</td></tr>'}</tbody></table></div></section>`;}
let sysRestore=null;
function sysBkPick(){const i=document.createElement('input');i.type='file';i.accept='.json';i.onchange=async()=>{const f=i.files?.[0];if(!f)return;try{const b=JSON.parse(await f.text());if(b.format!==SYS_BK_FORMAT||!b.tables?.erp_records)throw Error('Este arquivo não é um backup total do AgroVelyx.');
 const ok=(await rhSha(JSON.stringify(b.tables)))===b.sha256;const rows=b.tables.erp_records;const by=new Map();
 for(const r of rows){let v;try{v=JSON.parse(r.payload_json);}catch{continue;}const cur=(data.records[r.record_type]||[]).find(x=>x._id===(v._id||r.id));const k=r.record_type;const s=by.get(k)||{novo:0,alt:0,igual:0};if(!cur)s.novo++;else if(JSON.stringify(cur)!==JSON.stringify(v))s.alt++;else s.igual++;by.set(k,s);}
 const changes=[...by.values()].reduce((a,s)=>a+s.novo+s.alt,0);sysRestore={b,ok};const other=b.farmId&&sessionUser?.farmId&&b.farmId!==sessionUser.farmId;
 rhModal('sb-rest','Restaurar sistema',`<div class="v231-info-grid"><div><small>Arquivo</small><strong>${esc(f.name)}</strong></div><div><small>Granja</small><strong>${esc(b.farm)}</strong></div><div><small>Feito em</small><strong>${esc(new Date(b.createdAt).toLocaleString('pt-BR'))} por ${esc(b.createdBy||'')}</strong></div><div><small>Integridade</small><strong>${ok?'✔ backup válido':'⚠ arquivo alterado: não restaure'}</strong></div></div>
 ${other?'<div class="notice">⚠ Este backup é de outra granja.</div>':''}${b.parcial?`<div class="notice">${esc(b.parcial)}</div>`:''}
 <div class="table-scroll v26-scroll"><table class="data-table"><thead><tr><th>Cadastro</th><th class="v25-num">Voltam (apagados/novos)</th><th class="v25-num">Voltam ao estado do backup</th><th class="v25-num">Iguais</th></tr></thead><tbody>${[...by.entries()].sort((a,c)=>a[0].localeCompare(c[0],'pt-BR')).map(([k,s])=>`<tr><td>${esc(k)}</td><td class="v25-num">${s.novo}</td><td class="v25-num">${s.alt}</td><td class="v25-num">${s.igual}</td></tr>`).join('')}</tbody></table></div>
 <p class="muted">Tabelas guardadas no arquivo só como cópia (restauram pelo Time Travel do D1): ${esc(Object.keys(b.tables).filter(t=>t!=='erp_records').join(', ')||'nenhuma')}.</p>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="sb-rest">Cancelar</button><button type="button" class="primary-button" data-sb="run" ${ok&&changes?'':'disabled'}>Restaurar ${changes} registro(s)</button>`,true);}catch(e){notify('Não foi possível ler o backup: '+e.message,true);}};i.click();}
async function sysBkRun(btn){if(!sysRestore?.ok)return;if(!confirm('Restaurar o sistema com este backup? Um backup de segurança do estado atual será baixado antes.'))return;btn.disabled=true;await sysBkDownload('segurança (antes de restaurar)');
 const todo=[];for(const r of sysRestore.b.tables.erp_records){let v;try{v=JSON.parse(r.payload_json);}catch{continue;}const id=v._id||r.id;const cur=(data.records[r.record_type]||[]).find(x=>x._id===id);if(!cur||JSON.stringify(cur)!==JSON.stringify(v))todo.push({id,type:r.record_type,v});}
 const fails=[];const res=await v252Pool(todo,async x=>{try{await api('/api/records',{method:'POST',body:JSON.stringify({id:x.id,type:x.type,value:x.v})});data.records[x.type]??=[];const l=data.records[x.type];const i=l.findIndex(y=>y._id===x.id);if(i>=0)l[i]=x.v;else l.unshift(x.v);}catch(e){fails.push(`${x.type}: ${e.message}`);throw e;}},n=>{btn.textContent=`Restaurando ${n}/${todo.length}...`;});
 rhPut('Backups do sistema',{...rhNew(),Tipo:'restauração',Arquivo:`restaurado de ${sysRestore.b.createdAt}`,Registros:res.done}).catch(()=>{});sysRestore=null;rhClose('sb-rest');render();
 notify(`Restauração concluída: ${res.done} registro(s)${res.fail?` · ${res.fail} não puderam voltar (ex.: ${fails[0]})`:''}.`,!!res.fail);}
if(!RH_MODE){
 const adm=MENU.find(g=>g[0]==='Administração');if(adm&&!adm[2].includes('Backup'))adm[2].push('Backup');
 const sysRenderBase=renderRecords;renderRecords=function(){if(page==='Backup')return sysBkPage();return sysRenderBase();};
 let sysAutoUser='';const sysRenderAuto=render;render=function(...a){const r=sysRenderAuto.apply(this,a);const who=sessionUser?(sessionUser.username+'@'+sessionUser.farmId):'';if(who&&who!==sysAutoUser){sysAutoUser=who;let at=0;try{at=Number(sessionStorage.getItem('agvTotalBackupAt')||0);}catch{}
  if(Date.now()-at>30*60*1000)sysBkDownload('automático (ao entrar)').then(x=>notify(`Backup automático baixado: ${x.name}`)).catch(e=>notify('Não foi possível fazer o backup automático ao entrar: '+e.message,true));}return r;};
}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-sb]');if(!b)return;e.stopImmediatePropagation();try{switch(b.dataset.sb){
 case 'down':{b.disabled=true;const x=await sysBkDownload('manual');b.disabled=false;notify(`Backup total baixado: ${x.name} (${x.b.total} registros).`);setTimeout(()=>{if(page==='Backup')render();},600);break;}
 case 'load':sysBkPick();break;case 'run':await sysBkRun(b);break;}}catch(err){b.disabled=false;notify(err.message||String(err),true);}},true);

/* 2.7.1: busca de colaborador nos formulários do RH + texto padrão da advertência de ponto */
document.addEventListener('input',e=>{const inp=e.target;if(!inp.classList?.contains('rh-emp-search'))return;
 const form=inp.closest('form')||document;const sel=form.querySelector(`select[name="${CSS.escape(inp.dataset.for)}"]`);if(!sel)return;
 if(!sel._rhAll)sel._rhAll=[...sel.options].map(o=>({v:o.value,t:o.textContent}));
 const q=v25N(inp.value),cur=sel.value;const list=sel._rhAll.filter((o,i)=>!o.v||!q||v25N(o.t).includes(q));
 sel.innerHTML=list.map(o=>`<option value="${esc(o.v)}">${esc(o.t)}</option>`).join('');
 const real=list.filter(o=>o.v);if(real.some(o=>o.v===cur))sel.value=cur;else if(real.length===1)sel.value=real[0].v;else sel.value='';
 sel.dispatchEvent(new Event('change',{bubbles:true}));});
document.addEventListener('keydown',e=>{const inp=e.target;if(!inp.classList?.contains('rh-emp-search')||e.key!=='Enter')return;e.preventDefault();
 const sel=(inp.closest('form')||document).querySelector(`select[name="${CSS.escape(inp.dataset.for)}"]`);const first=sel&&[...sel.options].find(o=>o.value);if(first){sel.value=first.value;sel.dispatchEvent(new Event('change',{bubbles:true}));sel.focus();}});
document.addEventListener('change',e=>{const t=e.target;if(t.name!=='Tipo'||!t.closest('#rh-oc-form'))return;
 const f=t.closest('form'),d=f.querySelector('[name="Descrição"]'),dt=f.querySelector('[name="Data"]')?.value;
 if(t.value==='Advertência — ausência do registro de ponto'&&d&&!d.value.trim())d.value=`Advertência por ausência do registro de ponto${dt?` no dia ${v25BR(dt)}`:''}, em desacordo com as normas internas da empresa. O colaborador deve registrar todas as marcações (entrada, intervalo e saída) no relógio de ponto. A reincidência poderá resultar em medidas disciplinares mais severas.`;});

/* 2.7.1: advertências e suspensões aparecem nos documentos do colaborador, com o termo pronto para imprimir e assinar */
function rhIsDisc(t){return /^Advert|^Suspens/.test(String(t||''));}
const rhTermoCache=new Map();
function rhTermoUrl(r,e){const k=r._id+'|'+(r._updated||'');if(rhTermoCache.has(k))return rhTermoCache.get(k);
 const cfg=rhCfg(),susp=/^Suspens/.test(r.Tipo),verbal=/verbal/i.test(r.Tipo),meses=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
 const d=r.Data?new Date(r.Data+'T12:00:00'):new Date(),hoje=`${d.getDate()} de ${meses[d.getMonth()]} de ${d.getFullYear()}`;
 const titulo=susp?'TERMO DE SUSPENSÃO DISCIPLINAR':verbal?'REGISTRO DE ADVERTÊNCIA VERBAL':'TERMO DE ADVERTÊNCIA DISCIPLINAR';
 const motivo=r.Tipo==='Advertência — ausência do registro de ponto'?'ausência do registro de ponto':'';
 const h=x=>String(x??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const html=`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${h(titulo)} — ${h(e['Nome completo'])}</title>
<style>body{font-family:Arial,Helvetica,sans-serif;color:#111;max-width:760px;margin:32px auto;padding:0 28px;line-height:1.55;font-size:14.5px}h1{text-align:center;font-size:19px;letter-spacing:.04em;margin:8px 0 26px}.emp{font-size:13px;color:#333;text-align:center;margin-bottom:6px}table{width:100%;border-collapse:collapse;margin:0 0 22px}td{border:1px solid #999;padding:7px 9px;font-size:13.5px}td b{display:block;font-size:11px;color:#555;font-weight:600;text-transform:uppercase}.fato{border:1px solid #999;padding:12px 14px;margin:8px 0 18px;white-space:pre-wrap}.sig{display:grid;grid-template-columns:1fr 1fr;gap:46px 40px;margin-top:58px}.sig div{border-top:1px solid #111;padding-top:6px;font-size:12.5px;text-align:center}.note{font-size:11.5px;color:#555;margin-top:30px}.bar{position:sticky;top:0;background:#fff;padding:10px 0;text-align:right}.bar button{font:inherit;padding:8px 16px;border-radius:8px;border:1px solid #14532d;background:#14532d;color:#fff;cursor:pointer}@media print{.bar{display:none}body{margin:0 auto}}</style></head><body>
<div class="bar"><button onclick="print()">Imprimir / salvar em PDF</button></div>
<div class="emp">${h(sessionUser?.farmName||'')}</div><h1>${h(titulo)}</h1>
<table><tr><td><b>Colaborador(a)</b>${h(e['Nome completo'])}</td><td><b>Matrícula</b>${h(e.Matrícula||'—')}</td></tr><tr><td><b>Cargo</b>${h(e.Cargo||'—')}</td><td><b>Setor</b>${h(e['Setor principal']||'—')}</td></tr><tr><td><b>Data do fato</b>${h(v25BR(r.Data))}</td><td><b>Tipo</b>${h(r.Tipo)}</td></tr></table>
<p>Pelo presente, ${susp?`comunicamos ao(à) colaborador(a) acima que fica <b>SUSPENSO(A)</b> de suas atividades${r['Dias de suspensão']?` por ${h(r['Dias de suspensão'])} dia(s)`:''}`:`fica o(a) colaborador(a) acima <b>ADVERTIDO(A)</b>${verbal?' verbalmente':' por escrito'}`}${motivo?` por <b>${h(motivo)}</b>`:''}, em razão do fato descrito abaixo:</p>
<div class="fato">${h(r.Descrição||'')}</div>
${r.Justificativa?`<p><b>Justificativa apresentada pelo(a) colaborador(a):</b> ${h(r.Justificativa)}</p>`:''}
<p>Esclarecemos que a repetição de condutas desta natureza poderá acarretar a aplicação de penalidades mais severas, conforme a legislação trabalhista e as normas internas da empresa.</p>
<p style="margin-top:22px">${h(cfg.Município||'')}${cfg.UF?' – '+h(cfg.UF):''}, ${hoje}.</p>
<div class="sig"><div>${h(e['Nome completo'])}<br>Colaborador(a) — ciente</div><div>Empregador / responsável<br>${h(sessionUser?.farmName||'')}</div><div>Testemunha 1<br>Nome e CPF</div><div>Testemunha 2<br>Nome e CPF</div></div>
<p class="note">Se o(a) colaborador(a) se recusar a assinar, duas testemunhas assinam confirmando que o termo foi lido e entregue. Depois de assinado, anexe a via digitalizada na ocorrência (Ocorrências → Editar → Anexos); ela aparece nos documentos como "via assinada".</p>
</body></html>`;
 const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));rhTermoCache.set(k,url);return url;}

/* 2.7.1: Pontos não batidos — cruza a escala do dia com as marcações do relógio */
const RH_FALTA_DIAS=7;
function rhMarks(){const m=new Map();for(const r of rhList('Ponto marcações')){const cur=m.get(r['Colaborador ID'])||{};for(const [d,t] of Object.entries(r.Marcações||{}))cur[d]=[...new Set([...(cur[d]||[]),...t])].sort();m.set(r['Colaborador ID'],cur);}return m;}
function rhFaltas(dias=RH_FALTA_DIAS){const imps=rhList('Ponto importações');const lastFile=imps.map(i=>i['Período até']).filter(Boolean).sort().pop()||'';if(!lastFile)return {lastFile:'',list:[],open:[],semEscala:0};
 const ontem=v26Add(rhT(),-1),fim=lastFile<ontem?lastFile:ontem,ini=v26Add(fim,-(dias-1));const marks=rhPunchMap();const list=[];let semEscala=0;
 const ocs=rhList('Ocorrências').filter(o=>o.Situação!=='Cancelada');
 for(const e of v26Staff()){if(e.Situação==='Afastado'||rhSemPonto(e))continue;if(!v26CurrentPattern(e)){semEscala++;}
  const adm=e.Admissão||'';for(const d of v26Days(ini,fim)){if(adm&&d<adm)continue;const x=v26Day(e,d);if(x.kind!=='work'||rhFeriado(d))continue;
   const t=rhDayPunches(e,d,marks).map(p=>p.h+(p.next?'⁺¹':''));const exp=x.ai&&x.af?4:2;if(t.length>=exp&&t.length%2===0)continue;
   let prob;if(!t.length)prob='Nenhuma marcação no dia';else if(t.length%2)prob=t.length===1?'Só 1 marcação: falta entrada ou saída':`${t.length} marcações (número ímpar): falta 1`;else prob=`Faltou marcar o intervalo (${t.length} de ${exp})`;
   const trat=ocs.find(o=>o['Colaborador ID']===e._id&&o.Data===d);list.push({e,d,x,t,prob,exp,trat});}}
 list.sort((a,b)=>b.d.localeCompare(a.d)||String(a.e['Nome completo']).localeCompare(String(b.e['Nome completo']),'pt-BR'));
 return {lastFile,ini,fim,list,open:list.filter(r=>!r.trat),semEscala};}
const rhFS={all:false,dias:RH_FALTA_DIAS};
function rhFaltaPage(){const r=rhFaltas(rhFS.dias);
 if(!r.lastFile){content.innerHTML=shellHero('Pontos não batidos','Cruza a escala de cada dia com as marcações do relógio de ponto.','RH')+`<section class="panel"><p>Ainda não há arquivo do relógio importado.</p><button type="button" class="primary-button" data-rh="go" data-page="Carregar arquivo ponto">Importar arquivo AFD</button></section>`;return;}
 const rows=rhFS.all?r.list:r.open;
 content.innerHTML=shellHero('Pontos não batidos',`Escala do dia × marcações do relógio, de ${v25BR(r.ini)} a ${v25BR(r.fim)}. O dia de hoje não entra (ainda não terminou).`,'RH')+
 `<div class="v231-toolbar"><button type="button" class="secondary-button" data-rh="go" data-page="Carregar arquivo ponto">Importar arquivo AFD</button>${[7,15,30].map(n=>`<button type="button" class="secondary-button ${rhFS.dias===n?'active':''}" data-rh="faltaDias" data-n="${n}">Últimos ${n} dias</button>`).join('')}<label class="v25-check"><input type="checkbox" id="rh-falta-all" ${rhFS.all?'checked':''}> Mostrar também os já tratados (${r.list.length-r.open.length})</label></div>
 ${r.semEscala?`<div class="notice"><b>${r.semEscala}</b> colaborador(es) sem escala cadastrada: para eles não dá para saber se deviam trabalhar. Cadastre em Escalas → Configurador de escala.</div>`:''}
 <section class="panel"><h3>${rows.length} ponto(s) não batido(s)</h3><div class="table-scroll"><table class="data-table"><thead><tr><th>Data</th><th>Colaborador</th><th>Setor</th><th>Escala</th><th>Marcações</th><th>Problema</th><th>Ações</th></tr></thead><tbody>
 ${rows.map(x=>`<tr class="${x.trat?'v25-canceled':''}"><td class="v25-nw">${v25BR(x.d)} ${V26_DOW[v26Dow(x.d)]}</td><td>${esc(rhEmpLabel(x.e))}</td><td>${esc(v26Sector(x.e))}</td><td>${v26Cell(x.x)}</td><td>${x.t.map(h=>`<span class="rh-chip">${h}</span>`).join(' ')||'—'}</td><td>${esc(x.prob)}${x.trat?`<small class="rh-sub">Tratado: ${esc(x.trat.Tipo)}</small>`:''}</td>
 <td class="v25-nw">${x.trat?'':`<button type="button" class="table-action" data-rh="faltaOc" data-emp="${esc(x.e._id)}" data-d="${x.d}" data-t="Ajuste de ponto">Ajuste</button> <button type="button" class="table-action" data-rh="faltaOc" data-emp="${esc(x.e._id)}" data-d="${x.d}" data-t="Falta">Falta</button> <button type="button" class="table-action" data-rh="faltaOc" data-emp="${esc(x.e._id)}" data-d="${x.d}" data-t="Advertência — ausência do registro de ponto">Advertência</button>`}</td></tr>`).join('')||'<tr><td colspan="7">Nenhum ponto não batido no período. 👍</td></tr>'}</tbody></table></div>
 <p class="muted">Quando você lança uma ocorrência (ajuste, falta, atestado, advertência) para a pessoa naquele dia, a linha conta como tratada e sai do painel.</p></section>`;}
window.addEventListener('click',e=>{const b=e.target.closest('[data-rh="faltaDias"],[data-rh="faltaOc"]');if(!b)return;e.stopImmediatePropagation();
 if(b.dataset.rh==='faltaDias'){rhFS.dias=Number(b.dataset.n);render();return;}
 rhOcForm();const f=document.getElementById('rh-oc-form');if(!f)return;const sel=f.querySelector('[name="Colaborador ID"]'),tp=f.querySelector('[name="Tipo"]'),dt=f.querySelector('[name="Data"]');
 if(sel)sel.value=b.dataset.emp;if(dt)dt.value=b.dataset.d;if(tp){tp.value=b.dataset.t;tp.dispatchEvent(new Event('change',{bubbles:true}));}
 const d=f.querySelector('[name="Descrição"]');if(d&&!d.value.trim()&&b.dataset.t==='Ajuste de ponto')d.value=`Ajuste de ponto do dia ${v25BR(b.dataset.d)}: marcação não registrada no relógio.`;},true);
document.addEventListener('change',e=>{if(e.target.id==='rh-falta-all'){rhFS.all=e.target.checked;render();}});

/* ===================== 2.7.1 · Cartão ponto, acerto e fechamento =====================
   As marcações do relógio (AFD) nunca são alteradas. O acerto grava à parte, com motivo e quem fez:
   "Incluir" uma marcação esquecida ou "Desconsiderar" uma marcação errada. Período fechado não aceita acerto. */
const RH_AJ='Ponto ajustes',RH_FECH='Ponto fechamentos',RH_TOL=10;
function rhFeriado(d){const h=rhHolidays(Number(d.slice(0,4))).find(x=>x.date===d);return h&&h.tipo!=='Facultativo'?h:null;}
function rhPunchMap(){const m=rhMarks();for(const a of rhList(RH_AJ).filter(x=>x.Situação!=='Cancelado').sort((a,b)=>String(a._created).localeCompare(String(b._created)))){
  const cur=m.get(a['Colaborador ID'])||{};let t=cur[a.Data]||[];if(a.Ação==='Incluir')t=[...new Set([...t,a.Hora])];else if(a.Ação==='Desconsiderar')t=t.filter(h=>h!==a.Hora);cur[a.Data]=t.sort();m.set(a['Colaborador ID'],cur);}return m;}
const rhHM=min=>{const neg=min<0;min=Math.abs(Math.round(min));return (neg?'-':'')+Math.floor(min/60)+':'+String(min%60).padStart(2,'0');};
function rhCover(){const k=rhList('Ponto importações').length+'|'+rhList(RH_AJ).length;if(rhCover.k===k)return rhCover.v;const v=rhList('Ponto importações').filter(i=>i['Período de']&&i['Período até']).map(i=>[i['Período de'],i['Período até']]);rhCover.k=k;rhCover.v=v;return v;}
const rhCovered=d=>d<rhT()&&rhCover().some(([a,b])=>d>=a&&d<=b);
/* Noturno: rural pecuária 20h–4h (25%), rural agricultura 21h–5h (25%), urbano 22h–5h (20%, hora de 52min30s) */
const RH_NOT={'Rural — pecuária':{ini:20*60,fim:28*60,pct:25,red:false},'Rural — agricultura':{ini:21*60,fim:29*60,pct:25,red:false},'Urbano (CLT)':{ini:22*60,fim:29*60,pct:20,red:true}};
function rhNot(){return RH_NOT[rhCfg()['Trabalho noturno']]||RH_NOT['Rural — pecuária'];}
function rhTol(){const n=Number(rhCfg()['Tolerância (min)']);return Number.isFinite(n)&&n>=0?n:RH_TOL;}
const rhOvernight=x=>x&&x.kind==='work'&&x.ini&&x.fim&&v26Min(x.fim)<=v26Min(x.ini);
/* Marcações do dia d, levando para o dia certo quem vira a noite (ex.: guarda 19:00–07:00) */
function rhDayPunches(e,d,map){const own=(map.get(e._id)||{})[d]||[],x=v26Day(e,d),px=v26Day(e,v26Add(d,-1));
 let mine=own.map(h=>({h,m:v26Min(h)}));
 if(rhOvernight(px)){const cut=v26Min(px.fim)+240,st=x.kind==='work'&&x.ini?v26Min(x.ini)-90:1440;mine=mine.filter(p=>p.m>=cut||p.m>=st);}
 if(rhOvernight(x)){const cut=v26Min(x.fim)+240,next=(map.get(e._id)||{})[v26Add(d,1)]||[];mine=mine.filter(p=>p.m>=v26Min(x.ini)-180);for(const h of next){const m=v26Min(h);if(m<cut)mine.push({h,m:m+1440,next:true});}}
 return mine.sort((a,b)=>a.m-b.m);}
function rhNightMin(a,b){const N=rhNot();let t=0;for(const k of [-1,0,1]){const s=k*1440+N.ini,f=k*1440+N.fim;t+=Math.max(0,Math.min(b,f)-Math.max(a,s));}return t;}
function rhDayCalc(e,d,map){const x=v26Day(e,d),hol=rhFeriado(d),P=rhDayPunches(e,d,map),t=P.map(p=>p.h+(p.next?'⁺¹':''));
 const aj=rhList(RH_AJ).some(a=>a.Situação!=='Cancelado'&&a['Colaborador ID']===e._id&&(a.Data===d||(rhOvernight(x)&&a.Data===v26Add(d,1))));
 let trab=0,not=0;for(let i=0;i+1<P.length;i+=2){trab+=P[i+1].m-P[i].m;not+=rhNightMin(P[i].m,P[i+1].m);}
 if(rhNot().red&&not)trab+=Math.round(not*60/52.5-not);
 const oc=rhList('Ocorrências').find(o=>o.Situação!=='Cancelada'&&o['Colaborador ID']===e._id&&o.Data===d);
 const r={d,x,hol,t,aj,trab,not,prev:0,ex50:0,ex100:0,deb:0,falta:false,obs:[],impar:t.length%2===1};
 if(e.Admissão&&d<e.Admissão){r.obs.push('antes da admissão');return r;}
 if(rhSemPonto(e)){r.obs.push('dispensado de ponto');r.impar=false;return r;}
 if(x.kind==='aus'){r.obs.push(x.label);return r;}
 if(x.kind==='work'&&!hol){r.prev=x.min||0;
  if(!t.length){if(oc&&/Atestado|Afastamento|Ajuste/.test(oc.Tipo))r.obs.push(oc.Tipo+' (abonado)');else if(!rhCovered(d)){r.prev=0;r.semArq=true;if(d<rhT())r.obs.push('sem arquivo do relógio');}else{r.falta=true;r.deb=r.prev;r.obs.push(oc?oc.Tipo:'Falta');}}
  else if(r.impar){r.pend=true;}
  else{let diff=trab-r.prev;if(Math.abs(diff)<=rhTol())diff=0;if(diff>0)r.ex50=diff;else r.deb=-diff;}}
 else if(trab>0){r.ex100=trab;r.obs.push(hol?'Trabalho em feriado ('+hol.nome+')':x.kind==='none'?'Sem escala':'Trabalho na folga');}
 else if(hol)r.obs.push(hol.nome);
 if(r.impar)r.obs.push('marcação ímpar: acerte o ponto (horas não calculadas)');if(aj)r.obs.push('ponto acertado');return r;}
function rhPer(ym){const cfg=rhCfg(),sd=Math.min(28,Math.max(1,Number(cfg['Início do fechamento'])||1));const [y,m]=ym.split('-').map(Number);
 if(sd===1){const last=new Date(y,m,0).getDate();return {from:`${ym}-01`,to:`${ym}-${String(last).padStart(2,'0')}`};}
 const pm=m===1?12:m-1,py=m===1?y-1:y;return {from:`${py}-${String(pm).padStart(2,'0')}-${String(sd).padStart(2,'0')}`,to:`${ym}-${String(sd-1).padStart(2,'0')}`};}
function rhClosed(d){return rhList(RH_FECH).find(f=>f.Situação==='Fechado'&&f['Período de']<=d&&f['Período até']>=d);}
const rhCP={emp:'',ym:v25CurMonth(),q:''};
function rhCardCalc(e,per){const map=rhPunchMap();const days=v26Days(per.from,per.to).map(d=>rhDayCalc(e,d,map));const tot={prev:0,trab:0,not:0,ex50:0,ex100:0,deb:0,faltas:0,dias:0,impar:0};
 for(const r of days){tot.prev+=r.prev;tot.trab+=r.trab;tot.not+=r.not;tot.ex50+=r.ex50;tot.ex100+=r.ex100;tot.deb+=r.falta?0:r.deb;if(r.falta)tot.faltas++;if(r.t.length)tot.dias++;if(r.impar)tot.impar++;}return {days,tot};}
function rhEmpPicker(id,val){const staff=rhList('Colaboradores').filter(e=>e&&e['Nome completo']).sort((a,b)=>String(a['Nome completo']).localeCompare(String(b['Nome completo']),'pt-BR'));
 return `<label class="field"><span>Buscar funcionário (nome ou matrícula)</span><input type="search" class="rh-emp-search" data-for="${id}" placeholder="Ex.: 246 ou Adriano" autocomplete="off"></label><label class="field"><span>Funcionário</span><select name="${id}" id="${id}"><option value="">Selecione</option>${staff.map(e=>`<option value="${esc(e._id)}" ${e._id===val?'selected':''}>${esc(rhEmpLabel(e))} — ${esc(v26Sector(e))}${e.Situação&&e.Situação!=='Ativo'?' ('+esc(e.Situação)+')':''}</option>`).join('')}</select></label>`;}
function rhCartaoPage(){const per=rhPer(rhCP.ym),e=rhList('Colaboradores').find(x=>x._id===rhCP.emp),fech=rhList(RH_FECH).find(f=>f.Situação==='Fechado'&&f['Período de']===per.from&&f['Período até']===per.to);
 let body='';if(e){const {days,tot}=rhCardCalc(e,per);
  body=`<section class="panel"><div class="rh-cp-head"><div><h3>${esc(rhEmpLabel(e))}</h3><p class="muted">${esc(e.Cargo||'')} · ${esc(v26Sector(e))} · período ${v25BR(per.from)} a ${v25BR(per.to)}${fech?' · <b>período fechado</b>':''}${rhSemPonto(e)?' · <b>dispensado de ponto (cargo de confiança)</b>: sem cálculo de horas, faltas ou extras':''}</p></div><button type="button" class="secondary-button" data-rh="cpPrint">Imprimir espelho de ponto</button></div>
  <div class="table-scroll"><table class="data-table rh-cp"><thead><tr><th>Data</th><th>Escala</th><th>Marcações</th><th>Trabalhado</th><th>Previsto</th><th>Noturno</th><th>Extra 50%</th><th>Extra 100%</th><th>Atraso / falta</th><th>Observação</th><th></th></tr></thead><tbody>
  ${days.map(r=>`<tr class="${r.falta||r.impar?'rh-cp-bad':r.hol||r.x.kind==='off'?'rh-cp-off':''}"><td class="v25-nw">${v25BR(r.d)} ${V26_DOW[v26Dow(r.d)]}</td><td>${r.hol?`<span class="v26-off">Feriado</span>`:v26Cell(r.x)}</td><td>${r.t.map(h=>`<span class="rh-chip">${h}</span>`).join(' ')||'—'}</td><td>${r.trab?rhHM(r.trab):''}</td><td>${r.prev?rhHM(r.prev):''}</td><td>${r.not?rhHM(r.not):''}</td><td>${r.ex50?rhHM(r.ex50):''}</td><td>${r.ex100?rhHM(r.ex100):''}</td><td>${r.falta?'<b>falta</b>':r.deb?rhHM(r.deb):''}</td><td><small>${esc(r.obs.join(' · '))}</small></td><td>${fech?'':`<button type="button" class="table-action" data-rh="cpAcertar" data-d="${r.d}">Acertar</button>`}</td></tr>`).join('')}</tbody>
  <tfoot><tr><th colspan="3">Totais · ${tot.dias} dia(s) com marcação</th><th>${rhHM(tot.trab)}</th><th>${rhHM(tot.prev)}</th><th>${rhHM(tot.not)}</th><th>${rhHM(tot.ex50)}</th><th>${rhHM(tot.ex100)}</th><th>${rhHM(tot.deb)}${tot.faltas?` + ${tot.faltas} falta(s)`:''}</th><th colspan="2">${tot.impar?`${tot.impar} dia(s) com marcação ímpar`:''}</th></tr></tfoot></table></div>
  <p class="muted">Tolerância de ${rhTol()} minutos por dia. Trabalho em folga ou feriado conta como extra 100%. Noturno: ${esc(rhCfg()['Trabalho noturno']||'Rural — pecuária')} (${rhHM(rhNot().ini)} às ${rhHM(rhNot().fim-1440)}, adicional de ${rhNot().pct}%). ⁺¹ = marcação do dia seguinte (turno que vira a noite).</p></section>`;}
 content.innerHTML=rhPnbBar()+shellHero('Espelho ponto','Marcações do relógio dia a dia, com a escala, horas trabalhadas, extras e faltas. O acerto fica registrado com motivo; o arquivo original do relógio não é alterado.','RH')+
 `<section class="panel"><div class="v25-filter-grid">${rhEmpPicker('rh-cp-emp',rhCP.emp)}<label class="field"><span>Mês do fechamento</span><input type="month" id="rh-cp-ym" value="${rhCP.ym}"></label></div></section>${body||'<section class="panel"><p class="muted">Escolha o funcionário para ver o espelho de ponto.</p></section>'}`;}
function rhAcertar(d){const e=rhList('Colaboradores').find(x=>x._id===rhCP.emp);if(!e)return;if(rhClosed(d))return notify('Este dia está num período fechado. Reabra o fechamento para acertar.',true);
 const P=rhDayPunches(e,d,rhPunchMap()),x=v26Day(e,d),ov=rhOvernight(x),hist=rhList(RH_AJ).filter(a=>a['Colaborador ID']===e._id&&(a.Data===d||(ov&&a.Data===v26Add(d,1))));
 rhModal('rh-acerto',`Acertar ponto — ${rhEmpLabel(e)} · ${v25BR(d)} ${V26_DOW[v26Dow(d)]}`,`<form id="rh-acerto-form" data-d="${d}">
 <p>Escala do dia: <b>${esc(v26DayTxt(x))}</b></p>
 <h4>Marcações do dia${ov?' (turno que vira a noite)':''}</h4>${P.length?P.map(p=>`<label class="v25-check"><input type="checkbox" name="desc" value="${p.next?'+':''}${p.h}"> ${p.h}${p.next?' (dia seguinte)':''} — desconsiderar</label>`).join(''):'<p class="muted">Nenhuma marcação.</p>'}${ov?'<p class="muted">Turno da noite: horários antes da entrada (ex.: saída às 07:00) são gravados no dia seguinte automaticamente.</p>':''}
 <h4>Incluir marcações esquecidas</h4><div class="v25-filter-grid">${[0,1,2,3].map(i=>`<label class="field"><span>Hora ${i+1}</span><input type="time" name="inc"></label>`).join('')}</div>
 <label class="field wide"><span>Motivo do acerto *</span><input type="text" name="motivo" required placeholder="Ex.: esqueceu de bater a saída; confirmado pelo encarregado"></label>
 ${hist.length?`<h4>Acertos já feitos neste dia</h4><ul>${hist.map(a=>`<li>${esc(a.Ação)} ${esc(a.Hora)} — ${esc(a.Motivo)} <small>(${esc(a['Lançado por']||'')}, ${esc(new Date(a._created).toLocaleString('pt-BR'))})</small></li>`).join('')}</ul>`:''}</form>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="rh-acerto">Cancelar</button><button type="button" class="primary-button" data-rh="cpSave">Salvar acerto</button>`,true);}
async function rhAcertoSave(btn){const f=document.getElementById('rh-acerto-form');if(!f.reportValidity())return;const d=f.dataset.d,motivo=f.motivo.value.trim();
 const desc=[...f.querySelectorAll('[name="desc"]:checked')].map(i=>i.value),inc=[...f.querySelectorAll('[name="inc"]')].map(i=>i.value).filter(Boolean);
 if(!desc.length&&!inc.length)return notify('Marque uma marcação para desconsiderar ou informe uma hora para incluir.',true);btn.disabled=true;
 try{const e=rhList('Colaboradores').find(x=>x._id===rhCP.emp);const x=v26Day(e,d),ov=rhOvernight(x);
  const where=(acao,h)=>{if(h.startsWith('+'))return [v26Add(d,1),h.slice(1)];if(acao==='Incluir'&&ov&&v26Min(h)<v26Min(x.ini)-180)return [v26Add(d,1),h];return [d,h];};
  for(const [acao,list] of [['Desconsiderar',desc],['Incluir',inc]])for(const raw of list){const [dd,h]=where(acao,raw);if(rhClosed(dd))throw Error('O dia '+v25BR(dd)+' está num período fechado.');await rhPut(RH_AJ,{...rhNew(),'Colaborador ID':e._id,Colaborador:e['Nome completo'],Matrícula:e.Matrícula||'',Data:dd,Ação:acao,Hora:h,Motivo:motivo,Situação:'Ativo'});}
  rhClose('rh-acerto');render();notify('Ponto acertado.');}catch(err){btn.disabled=false;notify(err.message,true);}}
function rhCartaoHtml(e,per){const {days,tot}=rhCardCalc(e,per);const h=x=>String(x??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 return `<section class="cp"><div class="emp">${h(sessionUser?.farmName||'')}</div><h1>ESPELHO DE PONTO</h1><table class="info"><tr><td><b>Funcionário</b>${h(e['Nome completo'])}</td><td><b>Matrícula</b>${h(e.Matrícula||'—')}</td><td><b>Período</b>${v25BR(per.from)} a ${v25BR(per.to)}</td></tr><tr><td><b>Cargo</b>${h(e.Cargo||'—')}</td><td><b>Setor</b>${h(e['Setor principal']||'—')}</td><td><b>CPF</b>${h(e.CPF||'—')}</td></tr></table>
 <table class="days"><thead><tr><th>Data</th><th>Escala</th><th>Marcações</th><th>Trab.</th><th>Prev.</th><th>Not.</th><th>Ex. 50%</th><th>Ex. 100%</th><th>Atraso/falta</th><th>Obs.</th></tr></thead><tbody>${days.map(r=>`<tr><td>${v25BR(r.d)} ${V26_DOW[v26Dow(r.d)]}</td><td>${r.hol?'Feriado':h(v26DayTxt(r.x))}</td><td>${r.t.join('  ')||'—'}</td><td>${r.trab?rhHM(r.trab):''}</td><td>${r.prev?rhHM(r.prev):''}</td><td>${r.not?rhHM(r.not):''}</td><td>${r.ex50?rhHM(r.ex50):''}</td><td>${r.ex100?rhHM(r.ex100):''}</td><td>${r.falta?'falta':r.deb?rhHM(r.deb):''}</td><td>${h(r.obs.join('; '))}</td></tr>`).join('')}</tbody>
 <tfoot><tr><th colspan="3">Totais</th><th>${rhHM(tot.trab)}</th><th>${rhHM(tot.prev)}</th><th>${rhHM(tot.not)}</th><th>${rhHM(tot.ex50)}</th><th>${rhHM(tot.ex100)}</th><th>${rhHM(tot.deb)}${tot.faltas?' + '+tot.faltas+' falta(s)':''}</th><th></th></tr></tfoot></table>
 <p class="dec">Reconheço como verdadeiras as marcações acima.</p><div class="sig"><div>${h(e['Nome completo'])}<br>Funcionário</div><div>Responsável<br>${h(sessionUser?.farmName||'')}</div></div></section>`;}
function rhPrintCards(list,per){const w=window.open('','_blank');if(!w)return notify('Libere as janelas (pop-up) para imprimir.',true);
 w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Espelho de ponto ${v25BR(per.from)} a ${v25BR(per.to)}</title><style>body{font-family:Arial,sans-serif;color:#111;margin:18px;font-size:11px}.cp{page-break-after:always}.cp:last-child{page-break-after:auto}.emp{text-align:center;font-size:11px}h1{text-align:center;font-size:15px;margin:4px 0 10px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #999;padding:3px 5px;text-align:left}.info td b{display:block;font-size:9px;color:#555;text-transform:uppercase}.info{margin-bottom:8px}.days th{background:#eee}.dec{margin-top:10px}.sig{display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:36px}.sig div{border-top:1px solid #111;text-align:center;padding-top:4px}.bar{text-align:right;margin-bottom:8px}@media print{.bar{display:none}}</style></head><body><div class="bar"><button onclick="print()">Imprimir / salvar em PDF</button></div>${list.map(e=>rhCartaoHtml(e,per)).join('')}</body></html>`);w.document.close();}
function rhFechPage(){const per=rhPer(rhCP.ym),fech=rhList(RH_FECH).filter(f=>f['Período de']===per.from&&f['Período até']===per.to).sort((a,b)=>String(b._created).localeCompare(String(a._created)))[0];
 const closed=fech?.Situação==='Fechado';const staff=v26Staff();const rows=closed?(fech.Resumo||[]):staff.map(e=>{const {tot}=rhCardCalc(e,per);return {id:e._id,Matrícula:e.Matrícula||'',Nome:e['Nome completo'],Setor:v26Sector(e),Situação:e.Situação||'Ativo',semPonto:rhSemPonto(e),...tot};});
 const pend=closed?0:rows.reduce((a,r)=>a+r.impar,0);
 content.innerHTML=rhPnbBar()+shellHero('Fechamento de ponto',`Resumo do período ${v25BR(per.from)} a ${v25BR(per.to)} para a folha: horas trabalhadas, extras, atrasos e faltas.`,'RH')+
 `<section class="panel"><div class="v25-filter-grid"><label class="field"><span>Mês do fechamento</span><input type="month" id="rh-cp-ym" value="${rhCP.ym}"></label><label class="field"><span>Dia de início do período</span><input type="number" min="1" max="28" id="rh-fech-dia" data-cfg="Início do fechamento" value="${Number(rhCfg()['Início do fechamento'])||1}"></label>
 <label class="field"><span>Tolerância por dia (minutos)</span><input type="number" min="0" max="30" data-cfg="Tolerância (min)" value="${rhTol()}"></label>
 <label class="field"><span>Trabalho noturno</span><select data-cfg="Trabalho noturno">${Object.keys(RH_NOT).map(k=>`<option ${k===(rhCfg()['Trabalho noturno']||'Rural — pecuária')?'selected':''}>${k}</option>`).join('')}</select></label></div>
 <p class="muted"><b>Regras do fechamento.</b> Início no dia 21 → o fechamento de janeiro vai de 21/12 a 20/01; dia 1 → mês cheio. Granja de suínos é atividade rural de pecuária: noturno das 20h às 4h, adicional de 25%, sem hora reduzida (Lei 5.889/73). Confirme com a contabilidade. Hora extra é paga (sem banco de horas).</p></section>
 ${closed?`<div class="notice">🔒 <b>Período fechado</b> por ${esc(fech['Fechado por']||'')} em ${esc(new Date(fech._updated).toLocaleString('pt-BR'))}. Os acertos deste período estão bloqueados. <button type="button" class="secondary-button" data-rh="fechReopen" data-id="${esc(fech._id)}">Reabrir</button></div>`:pend?`<div class="notice">⚠️ ${pend} dia(s) com marcação ímpar no período. Acerte em Acerto de ponto antes de fechar.</div>`:''}
 <div class="v231-toolbar">${closed?'':`<button type="button" class="primary-button" data-rh="fechClose">Fechar período</button>`}<button type="button" class="secondary-button" data-rh="fechCsv">Baixar planilha (CSV)</button><button type="button" class="secondary-button" data-rh="fechPrint">Imprimir todos os espelhos</button></div>
 <section class="panel"><h3>${rows.length} funcionário(s)</h3><div class="table-scroll"><table class="data-table"><thead><tr><th>Matrícula</th><th>Nome</th><th>Setor</th><th>Dias c/ marcação</th><th>Trabalhado</th><th>Previsto</th><th>Noturno</th><th>Extra 50%</th><th>Extra 100%</th><th>Atrasos</th><th>Faltas</th><th>Ímpares</th><th></th></tr></thead><tbody>
 ${rows.map(r=>`<tr><td>${esc(r.Matrícula)}</td><td>${esc(r.Nome)}${r.Situação!=='Ativo'?` <small class="rh-sub">${esc(r.Situação)}</small>`:''}${r.semPonto?' <small class="rh-sub">dispensado de ponto</small>':''}</td><td>${esc(r.Setor)}</td><td>${r.dias}</td><td>${rhHM(r.trab)}</td><td>${rhHM(r.prev)}</td><td>${r.not?rhHM(r.not):''}</td><td>${rhHM(r.ex50)}</td><td>${rhHM(r.ex100)}</td><td>${rhHM(r.deb)}</td><td>${r.faltas||''}</td><td>${r.impar?`<b>${r.impar}</b>`:''}</td><td><button type="button" class="table-action" data-rh="fechCard" data-id="${esc(r.id)}">Espelho</button></td></tr>`).join('')}</tbody></table></div></section>`;}
async function rhFechClose(btn){const per=rhPer(rhCP.ym);const staff=v26Staff();const rows=staff.map(e=>{const {tot}=rhCardCalc(e,per);return {id:e._id,Matrícula:e.Matrícula||'',Nome:e['Nome completo'],Setor:v26Sector(e),Situação:e.Situação||'Ativo',semPonto:rhSemPonto(e),...tot};});
 const pend=rows.reduce((a,r)=>a+r.impar,0);if(!confirm(`Fechar o ponto de ${v25BR(per.from)} a ${v25BR(per.to)}?${pend?`\n\nAtenção: ainda há ${pend} dia(s) com marcação ímpar.`:''}\n\nDepois de fechado, os acertos deste período ficam bloqueados (dá para reabrir com motivo).`))return;
 btn.disabled=true;try{const old=rhList(RH_FECH).find(f=>f['Período de']===per.from&&f['Período até']===per.to)||{};await rhPut(RH_FECH,{...old,...rhNew(old),'Período de':per.from,'Período até':per.to,Situação:'Fechado','Fechado por':rhUser(),Resumo:rows,Histórico:[...(old.Histórico||[]),{em:new Date().toISOString(),por:rhUser(),ação:'Fechamento'}]});render();notify('Período fechado.');}catch(e){btn.disabled=false;notify(e.message,true);}}
async function rhFechReopen(id){const f=rhList(RH_FECH).find(x=>x._id===id);if(!f)return;const m=prompt('Reabrir o fechamento. Motivo obrigatório:');if(!m?.trim())return;
 await rhPut(RH_FECH,{...f,_updated:new Date().toISOString(),Situação:'Reaberto',Histórico:[...(f.Histórico||[]),{em:new Date().toISOString(),por:rhUser(),ação:'Reabertura',motivo:m.trim()}]});render();notify('Fechamento reaberto.');}
function rhFechCsv(){const per=rhPer(rhCP.ym);const f=rhList(RH_FECH).find(x=>x.Situação==='Fechado'&&x['Período de']===per.from&&x['Período até']===per.to);
 const rows=f?f.Resumo:v26Staff().map(e=>{const {tot}=rhCardCalc(e,per);return {Matrícula:e.Matrícula||'',Nome:e['Nome completo'],Setor:v26Sector(e),Situação:e.Situação||'Ativo',semPonto:rhSemPonto(e),...tot};});
 v25Download(v26Csv([['Matrícula','Nome','Setor','Situação','Dias com marcação','Horas trabalhadas','Horas previstas','Horas noturnas (adicional '+rhNot().pct+'%)','Extra 50%','Extra 100%','Atrasos','Faltas (dias)','Dias com marcação ímpar'],...rows.map(r=>[r.Matrícula,r.Nome,r.Setor,r.Situação,r.dias,rhHM(r.trab),rhHM(r.prev),rhHM(r.not||0),rhHM(r.ex50),rhHM(r.ex100),rhHM(r.deb),r.faltas,r.impar])]),`Fechamento_ponto_${per.from}_a_${per.to}.csv`);}
window.addEventListener('click',async e=>{const b=e.target.closest('[data-rh="cpAcertar"],[data-rh="cpSave"],[data-rh="cpPrint"],[data-rh="fechClose"],[data-rh="fechReopen"],[data-rh="fechCsv"],[data-rh="fechPrint"],[data-rh="fechCard"]');if(!b)return;e.stopImmediatePropagation();
 const per=rhPer(rhCP.ym);try{switch(b.dataset.rh){case 'cpAcertar':rhAcertar(b.dataset.d);break;case 'cpSave':await rhAcertoSave(b);break;
  case 'cpPrint':{const emp=rhList('Colaboradores').find(x=>x._id===rhCP.emp);if(emp)rhPrintCards([emp],per);break;}
  case 'fechClose':await rhFechClose(b);break;case 'fechReopen':await rhFechReopen(b.dataset.id);break;case 'fechCsv':rhFechCsv();break;
  case 'fechPrint':rhPrintCards(v26Staff(),per);break;case 'fechCard':rhCP.emp=b.dataset.id;page='Espelho ponto';render();break;}}catch(err){notify(err.message||String(err),true);}},true);
document.addEventListener('change',async e=>{const t=e.target;
 if(t.id==='rh-cp-emp'){if(t.value&&t.value!==rhCP.emp){rhCP.emp=t.value;if(page==='Espelho ponto'||page==='Cartão ponto'||page==='Acerto de ponto')render();}}
 else if(t.id==='rh-cp-ym'&&t.value){rhCP.ym=t.value;render();}
 else if(t.dataset?.cfg&&t.closest('.content')){const k=t.dataset.cfg;let v=t.value;if(k==='Início do fechamento')v=Math.min(28,Math.max(1,Number(v)||1));if(k==='Tolerância (min)')v=Math.min(30,Math.max(0,Number(v)||0));const cur=rhList(RH_CFG_TYPE)[0]||{};await rhPut(RH_CFG_TYPE,{...cur,...rhNew(cur),[k]:v});render();notify('Regra do fechamento salva.');}});

/* 2.7.1: chefia por setor — cada setor tem um chefe; os chefes respondem ao gerente */
const rhIsLead=c=>/^(ENC|ENCARREG|LIDER|SUPERVIS|COORDEN|CHEFE|MONITOR)/.test(v25N(c||''));
const rhIsBoss=c=>/GERENTE|DIRETOR|ADMINISTRADOR DA GRANJA/.test(v25N(c||''));
function rhChefCfg(){return rhCfg()['Chefia por setor']||{};}
function rhChefGuess(){const staff=v26Staff(),cfg=rhChefCfg(),sec=new Map();for(const e of staff){const k=v26Sector(e);if(!sec.has(k))sec.set(k,[]);sec.get(k).push(e);}
 const boss=(cfg._gerente&&staff.find(e=>e._id===cfg._gerente))||staff.find(e=>rhIsBoss(e.Cargo));const out=[];
 for(const [setor,list] of [...sec.entries()].sort((a,b)=>a[0].localeCompare(b[0],'pt-BR'))){if(list.every(e=>e===boss))continue;
  const saved=cfg[setor]&&staff.find(e=>e._id===cfg[setor]);const lead=saved||list.find(e=>rhIsLead(e.Cargo))||null;out.push({setor,list,lead});}
 return {boss,rows:out};}
function rhChefSug(e){if(!e)return '';const {boss,rows}=rhChefGuess();if(boss&&e._id===boss._id)return '';const r=rows.find(x=>x.setor===v26Sector(e));const lead=r?.lead;if(lead&&lead._id!==e._id)return lead._id;return boss?boss._id:'';}
function rhChefOpen(){const {boss,rows}=rhChefGuess(),staff=v26Staff();const opt=sel=>`<option value="">— ninguém —</option>`+staff.map(e=>`<option value="${esc(e._id)}" ${sel&&sel._id===e._id?'selected':''}>${esc(rhEmpLabel(e))} · ${esc(e.Cargo||'')}</option>`).join('');
 rhModal('rh-chef','Definir chefia por setor',`<form id="rh-chef-form"><p class="muted">Escolha o chefe de cada setor (o sistema já sugere pelo cargo: encarregado, líder, supervisor). Todos do setor passam a responder a ele, e os chefes respondem ao gerente.</p>
 <label class="field"><span><b>Gerente</b> (chefe dos chefes de setor)</span><select name="_gerente">${opt(boss)}</select></label>
 <div class="table-scroll"><table class="data-table"><thead><tr><th>Setor</th><th>Pessoas</th><th>Chefe do setor</th></tr></thead><tbody>${rows.map(r=>`<tr><td><b>${esc(r.setor)}</b></td><td>${r.list.length}</td><td><select data-setor="${esc(r.setor)}">${opt(r.lead)}</select>${r.lead?'':'<small class="rh-sub">sem chefe: respondem direto ao gerente</small>'}</td></tr>`).join('')}</tbody></table></div>
 <label class="v25-check"><input type="checkbox" name="over"> Substituir também quem já tem superior definido</label></form>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="rh-chef">Cancelar</button><button type="button" class="primary-button" data-rh="orgChefSave">Aplicar no organograma</button>`,true);}
async function rhChefSave(btn){const f=document.getElementById('rh-chef-form');const staff=v26Staff(),by=id=>staff.find(e=>e._id===id);const boss=by(f._gerente.value);const map={_gerente:boss?._id||''};
 f.querySelectorAll('[data-setor]').forEach(s=>{map[s.dataset.setor]=s.value;});const over=f.over.checked;btn.disabled=true;let n=0;
 try{const cur=rhList(RH_CFG_TYPE)[0]||{};await rhPut(RH_CFG_TYPE,{...cur,...rhNew(cur),'Chefia por setor':map});
  for(const e of staff){if(boss&&e._id===boss._id)continue;if(!over&&e['Superior imediato ID'])continue;const lead=by(map[v26Sector(e)]);
   const sup=lead&&lead._id!==e._id?lead:boss;if(!sup||sup._id===e._id)continue;if(e['Superior imediato ID']===sup._id)continue;
   await storeSpecial('Colaboradores',{'Superior imediato':sup['Nome completo'],'Superior imediato ID':sup._id},e._id,e);n++;btn.textContent=`Gravando ${n}...`;}
  rhClose('rh-chef');try{rhOrgState.auto=true}catch{}render();notify(`Chefia definida para ${n} colaborador(es). Use "Organizar automaticamente" para arrumar o desenho.`);}catch(err){btn.disabled=false;notify(err.message,true);}}
window.addEventListener('click',async e=>{const b=e.target.closest('[data-rh="orgChefSetor"],[data-rh="orgChefSave"]');if(!b)return;e.stopImmediatePropagation();
 try{if(b.dataset.rh==='orgChefSetor')rhChefOpen();else await rhChefSave(b);}catch(err){notify(err.message||String(err),true);}},true);

/* ============ 2.7.1 · Relógio de ponto: início, faixa de atenção, acerto e conexão ============ */
function rhPnbBar(){let n=0;try{n=rhFaltas().open.length}catch{}return `<button type="button" class="rh-pnb ${n?'bad':'ok'}" data-rh="go" data-page="Pontos não batidos">${n?`⚠️ ATENÇÃO: HÁ <b>${n}</b> PONTO${n>1?'S':''} NÃO BATIDO${n>1?'S':''}`:'✓ Nenhum ponto não batido'}<span>Ver quem →</span></button>`;}
function rhPontoHome(){rhColKick();const imps=rhList('Ponto importações'),rels=rhList(RH_REL),last=imps.map(i=>i['Período até']).filter(Boolean).sort().pop();
 const tile=(t,d,pg)=>`<button type="button" class="module-metric rh-card" data-rh="go" data-page="${esc(pg)}"><small>${esc(t)}</small><span>${d}</span></button>`;
 content.innerHTML=rhPnbBar()+shellHero('Relógio de ponto','Espelho, fechamento e acerto do ponto, conexão com os relógios e carga do arquivo AFD.','RH')+
 `<div class="module-metrics rh-cards">${tile('Espelho ponto','Marcações do funcionário dia a dia, com horas, extras e faltas','Espelho ponto')}${tile('Fechamento de ponto','Resumo do período para a folha e fechamento','Fechamento de ponto')}${tile('Acerto de ponto','Incluir ou desconsiderar marcações, com motivo','Acerto de ponto')}${tile('Conexão com o sistema de ponto',`${rels.length} relógio(s) cadastrado(s) · coletor automático do AFD`,'Conexão com o sistema de ponto')}${tile('Carregar arquivo ponto',last?`Último arquivo até ${v25BR(last)} · ${imps.length} carga(s)`:'Nenhum arquivo carregado ainda','Carregar arquivo ponto')}</div>`;}
/* Acerto de ponto */
const rhAP={d:''};
function rhAcertoPage(){const per=rhPer(rhCP.ym),e=rhList('Colaboradores').find(x=>x._id===rhCP.emp);if(!rhAP.d)rhAP.d=v26Add(rhT(),-1);
 const list=rhList(RH_AJ).filter(a=>a.Data>=per.from&&a.Data<=per.to&&(!e||a['Colaborador ID']===e._id)).sort((a,b)=>String(b._created).localeCompare(String(a._created)));
 let day='';if(e){const r=rhDayCalc(e,rhAP.d,rhPunchMap());day=`<section class="panel"><h3>${esc(rhEmpLabel(e))} · ${v25BR(rhAP.d)} ${V26_DOW[v26Dow(rhAP.d)]}</h3><p>Escala: <b>${r.hol?'Feriado':esc(v26DayTxt(r.x))}</b> · Marcações: ${r.t.map(h=>`<span class="rh-chip">${h}</span>`).join(' ')||'<b>nenhuma</b>'}${r.obs.length?` · <small>${esc(r.obs.join(' · '))}</small>`:''}</p>${rhClosed(rhAP.d)?'<p class="notice">🔒 Este dia está num período fechado.</p>':`<button type="button" class="primary-button" data-rh="cpAcertar" data-d="${rhAP.d}">Acertar este dia</button>`}</section>`;}
 content.innerHTML=rhPnbBar()+shellHero('Acerto de ponto','Inclua marcações esquecidas ou desconsidere marcações erradas. Tudo fica registrado com motivo, quem fez e quando; o arquivo original do relógio não é alterado.','RH / Relógio de ponto')+
 `<section class="panel"><div class="v25-filter-grid">${rhEmpPicker('rh-cp-emp',rhCP.emp)}<label class="field"><span>Dia</span><input type="date" id="rh-ap-d" value="${rhAP.d}"></label><label class="field"><span>Mês (histórico)</span><input type="month" id="rh-cp-ym" value="${rhCP.ym}"></label></div></section>${day}
 <section class="panel"><h3>Acertos de ${v25BR(per.from)} a ${v25BR(per.to)}${e?' · '+esc(e['Nome completo']):''} (${list.length})</h3><div class="table-scroll"><table class="data-table"><thead><tr><th>Data</th><th>Funcionário</th><th>Ação</th><th>Hora</th><th>Motivo</th><th>Feito por</th><th>Quando</th><th></th></tr></thead><tbody>
 ${list.map(a=>`<tr class="${a.Situação==='Cancelado'?'v25-canceled':''}"><td class="v25-nw">${v25BR(a.Data)}</td><td>${esc((a.Matrícula?a.Matrícula+' · ':'')+(a.Colaborador||''))}</td><td>${esc(a.Ação)}</td><td>${esc(a.Hora)}</td><td>${esc(a.Motivo)}${a.Situação==='Cancelado'?`<small class="rh-sub">cancelado: ${esc(a['Motivo do cancelamento']||'')}</small>`:''}</td><td>${esc(a['Lançado por']||'')}</td><td class="v25-nw">${esc(new Date(a._created).toLocaleString('pt-BR'))}</td><td>${a.Situação!=='Cancelado'&&!rhClosed(a.Data)?`<button type="button" class="table-action" data-rh="apCancel" data-id="${esc(a._id)}">Cancelar</button>`:''}</td></tr>`).join('')||'<tr><td colspan="8">Nenhum acerto no período.</td></tr>'}</tbody></table></div></section>`;}
/* Conexão com o sistema de ponto */
const RH_REL='Ponto relógios';
function rhConexPage_v271(){const rels=rhList(RH_REL).filter(r=>r.Situação!=='Removido');
 content.innerHTML=rhPnbBar()+shellHero('Conexão com o sistema de ponto','Relógios (REP) da granja e a integração com o software de ponto. Por enquanto as marcações entram pelo arquivo AFD; a integração direta por API vem na próxima etapa.','RH / Relógio de ponto')+
 `<div class="v231-toolbar"><button type="button" class="primary-button" data-rh="relNew">+ Cadastrar relógio</button><button type="button" class="secondary-button" data-rh="go" data-page="Carregar arquivo ponto">Carregar arquivo AFD</button></div>
 <section class="panel"><h3>Relógios (${rels.length})</h3><div class="table-scroll"><table class="data-table"><thead><tr><th>Nome / local</th><th>Fabricante e modelo</th><th>Nº de série / REP</th><th>Endereço IP</th><th>Software</th><th>Última marcação recebida</th><th>Situação</th><th></th></tr></thead><tbody>
 ${rels.map(r=>`<tr><td><b>${esc(r.Nome)}</b><small class="rh-sub">${esc(r.Local||'')}</small></td><td>${esc(r.Fabricante||'')} ${esc(r.Modelo||'')}</td><td>${esc(r['Número de série']||'')}</td><td>${esc(r.IP||'')}${r.Porta?':'+esc(r.Porta):''}</td><td>${esc(r.Software||'')}</td><td>${(()=>{const l=rhList('Ponto importações').map(i=>i['Período até']).filter(Boolean).sort().pop();return l?v25BR(l)+' (arquivo)':'—';})()}</td><td><span class="rh-st rh-st-warn">Aguardando integração (API)</span></td><td class="v25-nw"><button type="button" class="table-action" data-rh="relEdit" data-id="${esc(r._id)}">Editar</button> <button type="button" class="table-action" disabled title="Disponível quando a integração por API estiver pronta">Testar conexão</button></td></tr>`).join('')||'<tr><td colspan="8">Nenhum relógio cadastrado. Cadastre o relógio da granja (ex.: Control iD, software SmartPonto).</td></tr>'}</tbody></table></div></section>
 <section class="panel"><h3>Como vai funcionar a integração</h3><ol><li><b>Agora:</b> o SmartPonto exporta o AFD e você carrega em <b>Carregar arquivo ponto</b>.</li><li><b>Próxima etapa:</b> um conector no computador da granja busca as marcações do relógio (Control iD) ou do SmartPonto e envia sozinho para o AgroVelyx, de tempos em tempos. Para isso vamos precisar do IP do relógio, usuário de acesso e um computador ligado na mesma rede.</li><li>Com isso, <b>pontos não batidos</b> passa a avisar no mesmo dia.</li></ol></section>`;}
function rhRelForm(id=''){const r=rhList(RH_REL).find(x=>x._id===id)||{Fabricante:'Control iD',Software:'SmartPonto 4 (Relocon)'};
 rhModal('rh-rel',id?'Editar relógio':'Cadastrar relógio',`<form id="rh-rel-form" class="form-grid" data-id="${esc(id)}">${rhF.text('Nome','Nome do relógio',r.Nome||'',{req:true,ph:'Ex.: Relógio da portaria'})}${rhF.text('Local','Local',r.Local||'')}${rhF.text('Fabricante','Fabricante',r.Fabricante||'')}${rhF.text('Modelo','Modelo',r.Modelo||'',{ph:'Ex.: iDClass'})}${rhF.text('Número de série','Nº de série / número do REP',r['Número de série']||'')}${rhF.text('IP','Endereço IP na rede da granja',r.IP||'',{ph:'Ex.: 192.168.0.50'})}${rhF.text('Porta','Porta',r.Porta||'')}${rhF.text('Software','Software de ponto',r.Software||'')}${rhF.area('Observações','Observações',r.Observações||'',{rows:2})}</form>`,
 `${id?`<button type="button" class="secondary-button" data-rh="relDel" data-id="${esc(id)}">Remover</button>`:''}<button type="button" class="secondary-button" data-v25="close" data-target="rh-rel">Cancelar</button><button type="button" class="primary-button" data-rh="relSave">Salvar</button>`,true);}
window.addEventListener('click',async e=>{const b=e.target.closest('[data-rh="apCancel"],[data-rh="relNew"],[data-rh="relEdit"],[data-rh="relSave"],[data-rh="relDel"]');if(!b)return;e.stopImmediatePropagation();
 try{switch(b.dataset.rh){
  case 'apCancel':{const a=rhList(RH_AJ).find(x=>x._id===b.dataset.id);if(!a)return;const m=prompt('Cancelar este acerto. Motivo:');if(!m?.trim())return;await rhPut(RH_AJ,{...a,_updated:new Date().toISOString(),Situação:'Cancelado','Motivo do cancelamento':m.trim(),'Cancelado por':rhUser()});render();notify('Acerto cancelado.');break;}
  case 'relNew':rhRelForm();break;case 'relEdit':rhRelForm(b.dataset.id);break;
  case 'relSave':{const f=document.getElementById('rh-rel-form');if(!f.reportValidity())return;const old=rhList(RH_REL).find(x=>x._id===f.dataset.id)||{};await rhPut(RH_REL,{...old,...rhNew(old),...rhFormVals(f),Situação:'Ativo'});rhClose('rh-rel');render();notify('Relógio salvo.');break;}
  case 'relDel':{const r=rhList(RH_REL).find(x=>x._id===b.dataset.id);if(!r||!confirm('Remover este relógio do cadastro?'))return;await rhPut(RH_REL,{...r,_updated:new Date().toISOString(),Situação:'Removido'});rhClose('rh-rel');render();break;}}}catch(err){notify(err.message||String(err),true);}},true);
document.addEventListener('change',e=>{if(e.target.id==='rh-ap-d'&&e.target.value){rhAP.d=e.target.value;render();}});

/* ===================== 2.7.1 · Envio para contabilidade ===================== */
const RH_ENV='Envios contabilidade';
const rhOv=(a,b,from,to)=>{const s=a>from?a:from,e=(b||a)<to?(b||a):to;return s<=e?Math.round((new Date(e)-new Date(s))/864e5)+1:0;};
function rhEmpById(id){return rhList('Colaboradores').find(x=>x._id===id);}
function rhCtbStaff(per){return rhList('Colaboradores').filter(e=>e&&e['Nome completo']&&!(e.Admissão&&e.Admissão>per.to)&&!(['Desligado','Inativo'].includes(e.Situação)&&e['Data de desligamento']&&e['Data de desligamento']<per.from)).sort((a,b)=>String(a['Nome completo']).localeCompare(String(b['Nome completo']),'pt-BR'));}
const rhAusOf=(e,a)=>a['Colaborador ID']?a['Colaborador ID']===e._id:v25N(a.Colaborador||'')===v25N(e['Nome completo']);
function rhCtbData(kind,per){const staff=rhCtbStaff(per),hm=m=>m?rhHM(m):'';
 const fech=rhList(RH_FECH).find(f=>f.Situação==='Fechado'&&f['Período de']===per.from&&f['Período até']===per.to);
 if(kind==='hol'){const H=['Matrícula','Nome','CPF','Cargo','Setor','Situação','Dias trabalhados','Faltas (dias)','Atrasos (h)','Extra 50% (h)','Extra 100% (h)','Noturno (h)','Atestados (dias)','Suspensões','Advertências','Observações'];
  const rows=staff.map(e=>{const fr=fech?.Resumo?.find(r=>r.id===e._id);const t=fr||rhCardCalc(e,per).tot;const semP=rhSemPonto(e);
   const aus=rhList('Férias e ausências').filter(a=>a.Situação!=='Rejeitada'&&rhAusOf(e,a));const at=aus.filter(a=>a.Tipo==='Atestado').reduce((x,a)=>x+rhOv(a['Data inicial'],a['Data final'],per.from,per.to),0);
   const ocs=rhList('Ocorrências').filter(o=>o.Situação!=='Cancelada'&&o['Colaborador ID']===e._id&&o.Data>=per.from&&o.Data<=per.to);
   const obs=[];if(semP)obs.push('Dispensado de ponto (cargo de confiança)');if(e.Situação==='Afastado')obs.push('Afastado'+(e['Situação na folha']?': '+e['Situação na folha']:''));
   for(const a of aus){const d=rhOv(a['Data inicial'],a['Data final'],per.from,per.to);if(d&&a.Tipo!=='Atestado')obs.push(`${a.Tipo} ${v25BR(a['Data inicial'])} a ${v25BR(a['Data final']||a['Data inicial'])}`);}
   if(e.Admissão>=per.from&&e.Admissão<=per.to)obs.push('Admitido em '+v25BR(e.Admissão));if(e['Data de desligamento']>=per.from&&e['Data de desligamento']<=per.to)obs.push('Desligado em '+v25BR(e['Data de desligamento']));
   if(t.impar)obs.push(`${t.impar} dia(s) com ponto pendente`);
   return [e.Matrícula||'',e['Nome completo'],e.CPF||'',e.Cargo||'',v26Sector(e),e.Situação||'Ativo',semP?'':t.dias,semP?'':(t.faltas||''),semP?'':hm(t.deb),semP?'':hm(t.ex50),semP?'':hm(t.ex100),semP?'':hm(t.not),at||'',ocs.filter(o=>/^Suspens/.test(o.Tipo)).length||'',ocs.filter(o=>/^Advert/.test(o.Tipo)).length||'',obs.join('; ')];});
  return {title:'Informativo de holerites',sub:fech?'Período fechado.':'Atenção: o período ainda não foi fechado em Fechamento de ponto.',H,rows};}
 if(kind==='adm'){const H=['Movimento','Data','Matrícula','Nome','CPF','Cargo','Setor','Salário-base','Observações'];const rows=[];
  for(const e of rhList('Colaboradores')){if(e.Admissão>=per.from&&e.Admissão<=per.to)rows.push(['Admissão',v25BR(e.Admissão),e.Matrícula||'',e['Nome completo'],e.CPF||'',e.Cargo||'',v26Sector(e),e['Salário-base']||'',e.Observações||'']);
   if(e['Data de desligamento']>=per.from&&e['Data de desligamento']<=per.to)rows.push(['Desligamento',v25BR(e['Data de desligamento']),e.Matrícula||'',e['Nome completo'],e.CPF||'',e.Cargo||'',v26Sector(e),'',e.Observações||'']);}
  return {title:'Admissões e desligamentos',sub:'Entradas e saídas de colaboradores no período.',H,rows:rows.sort((a,b)=>a[1].split('/').reverse().join().localeCompare(b[1].split('/').reverse().join()))};}
 if(kind==='aus'){const H=['Matrícula','Nome','Tipo','Início','Fim','Dias no período','Situação','Motivo / observações'];const rows=[];
  for(const a of rhList('Férias e ausências')){if(a.Situação==='Rejeitada')continue;const d=rhOv(a['Data inicial'],a['Data final'],per.from,per.to);if(!d)continue;const e=rhEmpById(a['Colaborador ID'])||{};rows.push([e.Matrícula||'',e['Nome completo']||a.Colaborador||'',a.Tipo||'',v25BR(a['Data inicial']),v25BR(a['Data final']||a['Data inicial']),d,a.Situação||'',a['Motivo / observações']||'']);}
  for(const e of staff.filter(x=>x.Situação==='Afastado'))rows.push([e.Matrícula||'',e['Nome completo'],'Afastado (cadastro)','','','',e['Situação na folha']||'Afastado','']);
  return {title:'Férias e afastamentos',sub:'Férias, atestados, licenças e afastamentos que caem no período.',H,rows};}
 if(kind==='oc'){const H=['Data','Matrícula','Nome','Tipo','Descrição','Situação'];
  const rows=rhList('Ocorrências').filter(o=>o.Situação!=='Cancelada'&&o.Data>=per.from&&o.Data<=per.to).sort((a,b)=>a.Data.localeCompare(b.Data)).map(o=>{const e=rhEmpById(o['Colaborador ID'])||{};return [v25BR(o.Data),e.Matrícula||'',e['Nome completo']||o.Colaborador||'',o.Tipo||'',o.Descrição||'',o.Situação||''];});
  return {title:'Ocorrências e advertências',sub:'Faltas, atrasos, atestados, advertências, suspensões e ajustes lançados no período.',H,rows};}
 if(kind==='cat'){const H=['Registro','Data','Matrícula','Nome','Tipo','Detalhe','Afastamento / resultado','Recibo eSocial'];const rows=[];
  for(const c of rhList('CAT')){if(!(c['Data do acidente']>=per.from&&c['Data do acidente']<=per.to))continue;const e=rhEmpById(c['Colaborador ID'])||{};rows.push(['CAT',v25BR(c['Data do acidente']),e.Matrícula||'',e['Nome completo']||'',c['Tipo de CAT']||'',c['Tipo de acidente']||'',c['Houve afastamento']==='Sim'||c['Dias de afastamento']?`${c['Dias de afastamento']||''} dia(s)`:'Sem afastamento',c['Recibo eSocial']||'pendente']);}
  for(const a of rhList('ASO')){if(!(a['Data do exame']>=per.from&&a['Data do exame']<=per.to))continue;const e=rhEmpById(a['Colaborador ID'])||{};rows.push(['ASO',v25BR(a['Data do exame']),e.Matrícula||'',e['Nome completo']||'',a.Tipo||'',a.Clínica||'',a.Resultado||'','']);}
  return {title:'Acidentes (CAT) e ASO',sub:'CAT abertas e exames ocupacionais (ASO) do período.',H,rows};}}
function rhCtbXlsx(list,per,file){const sheets=list.map(d=>{const head=v26Head(d.title,`Período ${v25BR(per.from)} a ${v25BR(per.to)}`);const rows=[...head,d.H.map(h=>({v:h,s:3})),...d.rows.map(r=>r.map(c=>({v:typeof c==='number'?c:String(c??''),s:4})))];
  return {name:d.title.slice(0,31),xml:v25Sheet(rows,d.H.map((h,i)=>i===1?34:/Observ|Descri|Motivo|Detalhe/.test(h)?44:16),{freeze:head.length+1})};});
 v25Download(v26Xlsx(sheets),file);}
function rhCtbPrint(list,per){const w=window.open('','_blank');if(!w)return notify('Libere as janelas (pop-up) para imprimir.',true);const h=x=>String(x??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Contabilidade ${v25BR(per.from)} a ${v25BR(per.to)}</title><style>body{font-family:Arial,sans-serif;font-size:10.5px;margin:16px;color:#111}h1{font-size:15px;margin:0}h2{font-size:13px;margin:18px 0 4px}.s{color:#444;margin:2px 0 8px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #999;padding:3px 4px;text-align:left}th{background:#eee}.bar{text-align:right}@media print{.bar{display:none}@page{size:landscape;margin:10mm}}</style></head><body><div class="bar"><button onclick="print()">Imprimir / salvar em PDF</button></div><h1>${h(sessionUser?.farmName||'')} — informações para a contabilidade</h1><p class="s">Período ${v25BR(per.from)} a ${v25BR(per.to)} · emitido em ${new Date().toLocaleString('pt-BR')} por ${h(rhUser())}</p>
 ${list.map(d=>`<h2>${h(d.title)}</h2><p class="s">${h(d.sub)}</p><table><thead><tr>${d.H.map(x=>`<th>${h(x)}</th>`).join('')}</tr></thead><tbody>${d.rows.map(r=>`<tr>${r.map(c=>`<td>${h(c)}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${d.H.length}">Nada no período.</td></tr>`}</tbody></table>`).join('')}</body></html>`);w.document.close();}
function rhCtbMonth(){return `<section class="panel"><div class="v25-filter-grid"><label class="field"><span>Mês de referência (competência)</span><input type="month" id="rh-cp-ym" value="${rhCP.ym}"></label></div></section>`;}
function rhCtb(kind){const per=rhPer(rhCP.ym),d=rhCtbData(kind,per);
 content.innerHTML=shellHero(d.title,`${d.sub} Período ${v25BR(per.from)} a ${v25BR(per.to)}.`,'RH / Envio para contabilidade')+rhCtbMonth()+
 `<div class="v231-toolbar"><button type="button" class="secondary-button" data-rh="ctbX" data-k="${kind}">Baixar Excel</button><button type="button" class="secondary-button" data-rh="ctbP" data-k="${kind}">Imprimir / PDF</button><button type="button" class="primary-button" data-rh="go" data-page="Enviar à contabilidade">Enviar à contabilidade</button></div>
 <section class="panel"><h3>${d.rows.length} registro(s)</h3><div class="table-scroll"><table class="data-table"><thead><tr>${d.H.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${d.rows.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${d.H.length}">Nada no período.</td></tr>`}</tbody></table></div></section>`;}
const RH_EVT=[['ex50','Horas extras 50%','h'],['ex100','Horas extras 100%','h'],['not','Adicional noturno','h'],['faltas','Faltas','dias'],['deb','Atrasos / saídas antecipadas','h'],['at','Atestados (abonados)','dias'],['susp','Suspensões','dias']];
function rhCtbSend(){const per=rhPer(rhCP.ym),cfg=rhCfg(),ev=cfg['Eventos da folha']||{},all=['hol','adm','aus','oc','cat'].map(k=>rhCtbData(k,per));const fech=rhList(RH_FECH).find(f=>f.Situação==='Fechado'&&f['Período de']===per.from&&f['Período até']===per.to);
 const envs=rhList(RH_ENV).sort((a,b)=>String(b._created).localeCompare(String(a._created)));
 content.innerHTML=shellHero('Enviar à contabilidade','Tudo o que a contabilidade precisa para a folha do mês, num pacote: informativo de holerites, admissões e desligamentos, férias e afastamentos, ocorrências, CAT e ASO.','RH / Envio para contabilidade')+rhCtbMonth()+
 `${fech?'':'<div class="notice">⚠️ O ponto deste período ainda não foi fechado. Feche em <b>Relógio de ponto → Fechamento de ponto</b> antes de enviar, para os números não mudarem depois.</div>'}
 <div class="module-metrics rh-cards">${all.map((d,i)=>`<button type="button" class="module-metric rh-card" data-rh="go" data-page="${esc(['Informativo de holerites','Admissões e desligamentos','Férias e afastamentos','Ocorrências e advertências','Acidentes (CAT) e ASO'][i])}"><small>${esc(d.title)}</small><strong>${d.rows.length}</strong><span>registro(s)</span></button>`).join('')}</div>
 <section class="panel"><h3>1. Gerar os arquivos</h3><div class="v231-toolbar"><button type="button" class="primary-button" data-rh="ctbAll">Baixar Excel completo (todas as abas)</button><button type="button" class="secondary-button" data-rh="ctbPAll">Imprimir / PDF completo</button><button type="button" class="secondary-button" data-rh="ctbEvt">Baixar arquivo de eventos da folha (CSV)</button></div>
 <p class="muted">O arquivo de eventos sai no formato <b>matrícula; código do evento; quantidade; competência</b>, com os códigos que a contabilidade usa (preencha abaixo). Se a contabilidade pedir outro formato, é só mandar o modelo.</p></section>
 <section class="panel"><h3>2. Enviar</h3><form id="rh-ctb-form" class="form-grid"><label class="field"><span>E-mail da contabilidade</span><input type="email" name="email" value="${esc(cfg['E-mail da contabilidade']||'')}" placeholder="folha@contabilidade.com.br"></label><label class="field"><span>Contato (WhatsApp)</span><input name="fone" value="${esc(cfg['WhatsApp da contabilidade']||'')}" placeholder="(42) 99999-0000"></label></form>
 <div class="v231-toolbar"><button type="button" class="secondary-button" data-rh="ctbMail">Abrir e-mail com o resumo</button><button type="button" class="secondary-button" data-rh="ctbWa">Mandar resumo no WhatsApp</button><button type="button" class="primary-button" data-rh="ctbReg">Registrar envio</button></div><p class="muted">Anexe no e-mail o Excel e o arquivo de eventos que você baixou (o navegador não anexa sozinho).</p></section>
 <section class="panel"><h3>Códigos dos eventos na folha</h3><div class="v25-filter-grid">${RH_EVT.map(([k,n,u])=>`<label class="field"><span>${esc(n)} (${u})</span><input data-evt="${k}" value="${esc(ev[k]||'')}" placeholder="código"></label>`).join('')}</div><p class="muted">Peça esses códigos à contabilidade (ex.: hora extra 50% = 201). Salva sozinho ao alterar.</p></section>
 <section class="panel"><h3>Envios registrados (${envs.length})</h3><div class="table-scroll"><table class="data-table"><thead><tr><th>Quando</th><th>Quem</th><th>Competência</th><th>Período</th><th>Para</th><th>Conteúdo</th></tr></thead><tbody>${envs.map(x=>`<tr><td class="v25-nw">${esc(new Date(x._created).toLocaleString('pt-BR'))}</td><td>${esc(x['Lançado por']||'')}</td><td>${esc(x.Competência)}</td><td class="v25-nw">${v25BR(x['Período de'])} a ${v25BR(x['Período até'])}</td><td>${esc(x.Para||'')}</td><td><small>${esc(x.Resumo||'')}</small></td></tr>`).join('')||'<tr><td colspan="6">Nenhum envio registrado.</td></tr>'}</tbody></table></div></section>`;}
function rhCtbResumo(per){const all=['hol','adm','aus','oc','cat'].map(k=>rhCtbData(k,per));const hol=all[0];const sum=i=>hol.rows.reduce((a,r)=>{const v=String(r[i]||'');const m=/^(-?\d+):(\d{2})$/.exec(v);return a+(m?Number(m[1])*60+Number(m[2]):Number(v)||0);},0);
 return `Informações da folha — ${sessionUser?.farmName||''} — competência ${rhCP.ym.split('-').reverse().join('/')} (${v25BR(per.from)} a ${v25BR(per.to)})\n\n• ${hol.rows.length} colaboradores no informativo de holerites\n• Horas extras 50%: ${rhHM(sum(9))} · 100%: ${rhHM(sum(10))} · Noturno: ${rhHM(sum(11))}\n• Faltas: ${sum(7)} dia(s) · Atrasos: ${rhHM(sum(8))}\n• Admissões/desligamentos: ${all[1].rows.length}\n• Férias e afastamentos: ${all[2].rows.length}\n• Ocorrências: ${all[3].rows.length}\n• CAT/ASO: ${all[4].rows.length}\n\nSeguem em anexo o Excel completo e o arquivo de eventos.`;}
function rhCtbEventos(per){const ev=rhCfg()['Eventos da folha']||{},comp=rhCP.ym.split('-').reverse().join('/');const out=[['Matrícula','Código do evento','Evento','Quantidade','Unidade','Competência']];const miss=new Set();
 for(const e of rhCtbStaff(per)){if(rhSemPonto(e))continue;const fech=rhList(RH_FECH).find(f=>f.Situação==='Fechado'&&f['Período de']===per.from&&f['Período até']===per.to);const t=fech?.Resumo?.find(r=>r.id===e._id)||rhCardCalc(e,per).tot;
  const aus=rhList('Férias e ausências').filter(a=>a.Situação!=='Rejeitada'&&a.Tipo==='Atestado'&&rhAusOf(e,a)).reduce((x,a)=>x+rhOv(a['Data inicial'],a['Data final'],per.from,per.to),0);
  const susp=rhList('Ocorrências').filter(o=>o.Situação!=='Cancelada'&&o['Colaborador ID']===e._id&&/^Suspens/.test(o.Tipo)&&o.Data>=per.from&&o.Data<=per.to).length;
  const val={ex50:t.ex50/60,ex100:t.ex100/60,not:(t.not||0)/60,faltas:t.faltas,deb:t.deb/60,at:aus,susp};
  for(const [k,n,u] of RH_EVT){const q=val[k];if(!q)continue;if(!ev[k])miss.add(n);out.push([e.Matrícula||'',ev[k]||'',n,Math.round(q*100)/100,u,comp]);}}
 return {rows:out,miss:[...miss]};}
window.addEventListener('click',async e=>{const b=e.target.closest('[data-rh^="ctb"]');if(!b)return;e.stopImmediatePropagation();const per=rhPer(rhCP.ym),tag=`${rhCP.ym}_${v25Slug(sessionUser?.farmName||'granja')}`;
 try{switch(b.dataset.rh){
  case 'ctbX':{const d=rhCtbData(b.dataset.k,per);rhCtbXlsx([d],per,`${v25Slug(d.title)}_${tag}.xlsx`);break;}
  case 'ctbP':rhCtbPrint([rhCtbData(b.dataset.k,per)],per);break;
  case 'ctbAll':rhCtbXlsx(['hol','adm','aus','oc','cat'].map(k=>rhCtbData(k,per)),per,`Contabilidade_${tag}.xlsx`);break;
  case 'ctbPAll':rhCtbPrint(['hol','adm','aus','oc','cat'].map(k=>rhCtbData(k,per)),per);break;
  case 'ctbEvt':{const r=rhCtbEventos(per);v25Download(v26Csv(r.rows),`Eventos_folha_${tag}.csv`);if(r.miss.length)notify('Arquivo gerado, mas faltam os códigos de: '+r.miss.join(', ')+'. Preencha os códigos dos eventos.',true);break;}
  case 'ctbMail':{const f=document.getElementById('rh-ctb-form');location.href=`mailto:${encodeURIComponent(f.email.value)}?subject=${encodeURIComponent(`Informações da folha — ${sessionUser?.farmName||''} — ${rhCP.ym.split('-').reverse().join('/')}`)}&body=${encodeURIComponent(rhCtbResumo(per))}`;break;}
  case 'ctbWa':{const f=document.getElementById('rh-ctb-form');rhWaOpen(f.fone.value,rhCtbResumo(per));break;}
  case 'ctbReg':{const f=document.getElementById('rh-ctb-form');await rhPut(RH_ENV,{...rhNew(),Competência:rhCP.ym.split('-').reverse().join('/'),'Período de':per.from,'Período até':per.to,Para:f.email.value||f.fone.value||'',Resumo:rhCtbResumo(per).split('\n').filter(l=>l.startsWith('•')).join(' ')});render();notify('Envio registrado.');break;}}}catch(err){notify(err.message||String(err),true);}},true);
document.addEventListener('change',async e=>{const t=e.target;if(!t.closest('#rh-ctb-form')&&!t.dataset?.evt)return;const cur=rhList(RH_CFG_TYPE)[0]||{};let patch={};
 if(t.dataset.evt)patch={'Eventos da folha':{...(cur['Eventos da folha']||{}),[t.dataset.evt]:t.value.trim()}};else if(t.name==='email')patch={'E-mail da contabilidade':t.value.trim()};else if(t.name==='fone')patch={'WhatsApp da contabilidade':t.value.trim()};else return;
 await rhPut(RH_CFG_TYPE,{...cur,...rhNew(cur),...patch});notify('Salvo.');});

/* ===================== 2.7.1 · Rotatividade: admissões e desligamentos ===================== */
const RH_ADM_DOCS=[['rg_frente','RG ou CNH — frente',1],['rg_verso','RG ou CNH — verso',1],['cpf','CPF',0],['comprovante_residencia','Comprovante de residência',1],['ctps','Carteira de trabalho digital',1],['titulo_eleitor','Título de eleitor',0],['reservista','Certificado de reservista',0],['certidao','Certidão de nascimento ou casamento',1],['escolaridade','Comprovante de escolaridade',0],['pis','PIS / NIS',0],['foto','Foto do rosto',1],['banco','Dados bancários / PIX',1],['dependentes','Certidões e CPF dos dependentes',0],['vacina','Caderneta de vacinação dos filhos',0]];
const RH_ADM_ST={'Aguardando documentos':'rh-st-warn','Documentos enviados':'rh-st-info','Pendências':'rh-st-bad','Em conferência':'rh-st-ok','Concluída':'rh-st-ok','Cancelada':''};
const rhFone=t=>{const d=String(t||'').replace(/\D/g,'');return d.length>=10?`(${d.slice(0,2)}) ${d.slice(2,-4)}-${d.slice(-4)}`:t||'';};
async function rhAdmApi(path,body){const r=await fetch(path,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(body||{})});const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||'Erro '+r.status);if(j.record){data.records['Admissões']??=[];const l=data.records['Admissões'];const i=l.findIndex(x=>x._id===j.record._id);if(i>=0)l[i]=j.record;else l.unshift(j.record);}return j;}
const rhAdmS={all:false};
function rhAdmPage(){const list=rhList('Admissões').filter(a=>rhAdmS.all||!['Concluída','Cancelada'].includes(a.Situação)).sort((a,b)=>String(b._created).localeCompare(String(a._created)));
 const req=RH_ADM_DOCS.filter(d=>d[2]);
 content.innerHTML=shellHero('Admissões','Cadastre o novo funcionário com nome, telefone e CPF. Ele recebe um acesso pelo WhatsApp e envia os documentos pelo celular; o RH confere, pede para refazer o que não ficou bom e conclui a admissão.','RH / Rotatividade')+
 `<div class="v231-toolbar"><button type="button" class="primary-button" data-rh="admNew">+ Adicionar</button><label class="v25-check"><input type="checkbox" id="rh-adm-all" ${rhAdmS.all?'checked':''}> Mostrar concluídas e canceladas</label></div>
 <section class="panel"><h3>${list.length} admissão(ões)</h3><div class="table-scroll"><table class="data-table"><thead><tr><th>Nome</th><th>Telefone</th><th>CPF</th><th>Usuário de acesso</th><th>Documentos</th><th>Situação</th><th>Criada em</th><th></th></tr></thead><tbody>
 ${list.map(a=>{const d=a.Documentos||{};const env=req.filter(([k])=>d[k]).length,ok=req.filter(([k])=>d[k]?.status==='Aprovado').length,ref=Object.values(d).filter(x=>x.status==='Refazer').length,alert=Object.values(d).filter(x=>x.alerta&&x.status==='Enviado').length;
  return `<tr><td><b>${esc(a.Nome)}</b></td><td class="v25-nw">${esc(rhFone(a.Telefone))}</td><td class="v25-nw">${esc(rhCpfFmt(a.CPF))}</td><td><code>${esc(a.Usuário||'')}</code></td><td>${env}/${req.length} enviados · ${ok} aprovados${ref?` · <b style="color:#b91c1c">${ref} para refazer</b>`:''}${alert?` · <span title="O funcionário enviou mesmo com aviso de qualidade">⚠️ ${alert}</span>`:''}</td><td><span class="rh-st ${RH_ADM_ST[a.Situação]||''}">${esc(a.Situação)}</span></td><td class="v25-nw">${esc(new Date(a._created).toLocaleDateString('pt-BR'))}</td><td><button type="button" class="table-action" data-rh="admOpen" data-id="${esc(a._id)}">Abrir</button></td></tr>`;}).join('')||'<tr><td colspan="8">Nenhuma admissão em andamento.</td></tr>'}</tbody></table></div></section>`;}
function rhAdmNew(){rhModal('rh-admn','Nova admissão',`<form id="rh-admn-form" class="form-grid">${rhF.text('nome','Nome completo',' '.trim(),{req:true,wide:true,max:150})}${rhF.text('telefone','Telefone (WhatsApp)','',{req:true,mode:'tel',ph:'(42) 99999-0000'})}${rhF.text('cpf','CPF','',{req:true,mode:'numeric',ph:'000.000.000-00'})}
 <p class="muted v25-wide">O sistema cria o acesso <b>primeiro.último nome</b> com a <b>senha = CPF (só números)</b>. Esse acesso só abre a tela de envio de documentos da própria admissão, vale por 30 dias e é desligado quando a admissão for concluída ou cancelada.</p></form>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="rh-admn">Cancelar</button><button type="button" class="primary-button" data-rh="admCreate">Criar acesso</button>`);}
function rhAdmMsg(a){return `Olá, ${String(a.Nome).split(' ')[0]}! Seja bem-vindo(a) à ${sessionUser?.farmName||'granja'}. 🐷\n\nPara a sua admissão, envie os seus documentos pelo celular:\n${location.origin}\n\nUsuário: *${a.Usuário}*\nSenha: *seu CPF* (só os números)\n\n📸 Dicas para as fotos: lugar bem claro e sem flash, documento inteiro sobre uma mesa escura, celular reto por cima e todas as letras legíveis. O sistema avisa se a foto ficar ruim.\n\nO acesso vale até ${v25BR(a['Acesso válido até'])}. Qualquer dúvida, fale com o RH.`;}
function rhAdmOpen(id){const a=rhList('Admissões').find(x=>x._id===id);if(!a)return;const d=a.Documentos||{},open=!['Concluída','Cancelada'].includes(a.Situação);
 rhModal('rh-adm',`Admissão — ${a.Nome}`,`<div class="v231-info-grid"><div><small>Telefone</small><strong>${esc(rhFone(a.Telefone))}</strong></div><div><small>CPF</small><strong>${esc(rhCpfFmt(a.CPF))}</strong></div><div><small>Usuário</small><strong>${esc(a.Usuário)}</strong></div><div><small>Acesso válido até</small><strong>${v25BR(a['Acesso válido até'])}</strong></div><div><small>Situação</small><strong>${esc(a.Situação)}</strong></div></div>
 <div class="table-scroll"><table class="data-table"><thead><tr><th>Documento</th><th>Situação</th><th>Enviado</th><th>Ações</th></tr></thead><tbody>
 ${RH_ADM_DOCS.map(([k,n,obr])=>{const x=d[k];return `<tr><td><b>${esc(n)}</b>${obr?'':' <small>(se tiver)</small>'}</td><td>${x?`<span class="rh-st ${x.status==='Aprovado'?'rh-st-ok':x.status==='Refazer'?'rh-st-bad':'rh-st-info'}">${esc(x.status)}</span>${x.motivo?`<small class="rh-sub">${esc(x.motivo)}</small>`:''}${x.alerta?`<small class="rh-sub">⚠️ ${esc(x.alerta)}</small>`:''}`:'<span class="rh-st">Falta</span>'}</td><td class="v25-nw">${x?`${esc(new Date(x.em).toLocaleString('pt-BR'))}<small class="rh-sub">por ${esc(x.por||'')}</small>`:''}</td>
 <td class="v25-nw">${x?`<a class="table-action" href="/api/rh/files?key=${encodeURIComponent(x.key)}" target="_blank" rel="noopener">Abrir</a> <a class="table-action" href="/api/rh/files?key=${encodeURIComponent(x.key)}" download="${esc(x.name)}">Baixar</a> `:''}${open&&x&&x.status!=='Aprovado'?`<button type="button" class="table-action" data-rh="admOk" data-id="${esc(id)}" data-doc="${k}">Aprovar</button> <button type="button" class="table-action" data-rh="admRedo" data-id="${esc(id)}" data-doc="${k}">Pedir de novo</button> `:''}${open?`<button type="button" class="table-action" data-rh="admUp" data-id="${esc(id)}" data-doc="${k}">Enviar arquivo</button>`:''}</td></tr>`;}).join('')}</tbody></table></div>
 ${open?`<label class="field"><span>Recado para o funcionário (aparece na tela dele)</span><textarea id="rh-adm-msg" rows="2" maxlength="500">${esc(a['Mensagem do RH']||'')}</textarea></label>`:''}`,
 open?`<button type="button" class="secondary-button" data-rh="admCancel" data-id="${esc(id)}">Cancelar admissão</button><button type="button" class="secondary-button" data-rh="admWa" data-id="${esc(id)}">Enviar acesso no WhatsApp</button><button type="button" class="secondary-button" data-rh="admReset" data-id="${esc(id)}">Renovar acesso</button><button type="button" class="secondary-button" data-rh="admSaveMsg" data-id="${esc(id)}">Salvar recado</button><button type="button" class="primary-button" data-rh="admDone" data-id="${esc(id)}">Concluir admissão</button>`:`<button type="button" class="secondary-button" data-v25="close" data-target="rh-adm">Fechar</button>`,true);}
function rhAdmDoneForm(id){const a=rhList('Admissões').find(x=>x._id===id);const d=a.Documentos||{};const miss=RH_ADM_DOCS.filter(([k,,o])=>o&&d[k]?.status!=='Aprovado').map(x=>x[1]);
 rhModal('rh-admd','Concluir admissão — '+a.Nome,`<form id="rh-admd-form" class="form-grid" data-id="${esc(id)}">${miss.length?`<p class="notice v25-wide">Ainda não aprovados: ${esc(miss.join(', '))}.</p>`:''}
 ${rhF.date('Admissão','Data de admissão',rhT(),{req:true})}${rhF.text('Matrícula','Matrícula (da folha)','',{ph:'opcional'})}
 <label class="field"><span>Cargo *</span><input name="Cargo" list="rh-cargos3" required maxlength="120"><datalist id="rh-cargos3">${rhCargoOptions().map(c=>`<option value="${esc(c)}">`).join('')}</datalist></label>
 <label class="field"><span>Setor *</span><input name="Setor principal" list="rh-setores3" required maxlength="120"><datalist id="rh-setores3">${rhSectorOptions().map(c=>`<option value="${esc(c)}">`).join('')}</datalist></label>
 ${rhF.num('Salário-base','Salário-base (R$)','',{step:'0.01'})}${rhF.num('Jornada semanal (h)','Jornada (h/semana)',44,{step:'0.5'})}
 <p class="muted v25-wide">Ao concluir: o funcionário entra em Colaboradores, os documentos vão para "Ver documentos" dele e o acesso de admissão é desligado.</p></form>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="rh-admd">Voltar</button><button type="button" class="primary-button" data-rh="admDoneSave">Concluir e cadastrar</button>`);}
async function rhAdmDoneSave(btn){const f=document.getElementById('rh-admd-form');if(!f.reportValidity())return;const a=rhList('Admissões').find(x=>x._id===f.dataset.id);const v=rhFormVals(f);btn.disabled=true;
 try{const e={...rhNew(),'Nome completo':a.Nome,CPF:a.CPF,Telefone:a.Telefone,Admissão:v.Admissão,Matrícula:v.Matrícula||'',Cargo:v.Cargo,'Setor principal':v['Setor principal'],'Salário-base':v['Salário-base']||'','Jornada semanal (h)':v['Jornada semanal (h)']||44,'Regime de ponto':RH_REGIMES[0],Situação:'Ativo','Admissão digital ID':a._id};
  await rhPut('Colaboradores',e);
  for(const [k,n] of RH_ADM_DOCS){const x=a.Documentos?.[k];if(!x)continue;await rhPut('Documentos',{...rhNew(),'Colaborador ID':e._id,Colaborador:e['Nome completo'],Tipo:'Admissão',Data:v.Admissão,Descrição:n,Anexos:[{key:x.key,name:x.name,size:x.size,type:x.type,em:x.em,por:x.por}],Situação:'Ativo'});}
  await rhAdmApi('/api/rh/admissao/encerrar',{id:a._id,situacao:'Concluída',colaboradorId:e._id});
  rhClose('rh-admd');rhClose('rh-adm');render();notify(`${a.Nome} cadastrado(a) em Colaboradores. Acesso de admissão desligado.`);}catch(err){btn.disabled=false;notify(err.message,true);}}
function rhAdmUpload(id,doc){const i=document.createElement('input');i.type='file';i.accept='image/*,application/pdf';i.onchange=async()=>{const f=i.files?.[0];if(!f)return;if(f.size>10*1024*1024)return notify('Arquivo maior que 10 MB.',true);
 try{const r=await fetch(`/api/rh/admissao/upload?id=${encodeURIComponent(id)}&doc=${encodeURIComponent(doc)}&name=${encodeURIComponent(f.name)}`,{method:'POST',credentials:'same-origin',headers:{'content-type':f.type||'application/octet-stream'},body:f});const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||'Erro '+r.status);
  const l=data.records['Admissões'];const k=l.findIndex(x=>x._id===id);l[k]=j.record;rhAdmOpen(id);render();notify('Arquivo anexado.');}catch(e){notify(e.message,true);}};i.click();}
/* Desligamentos */
const RH_DES_TIPOS=['Pedido de demissão','Dispensa sem justa causa','Dispensa por justa causa','Término de contrato de experiência','Término de contrato por prazo determinado','Acordo entre as partes (art. 484-A CLT)','Aposentadoria','Falecimento','Outro'];
function rhDesPage(){const recs=rhList('Desligamentos').filter(x=>x.Situação!=='Cancelado').sort((a,b)=>String(b.Data).localeCompare(String(a.Data)));const ids=new Set(recs.map(r=>r['Colaborador ID']));
 const old=rhList('Colaboradores').filter(e=>e.Situação==='Desligado'&&!ids.has(e._id));
 content.innerHTML=shellHero('Desligamentos','Registro dos desligamentos: tipo, aviso prévio, último dia e o que falta devolver. O colaborador passa para Desligado e entra no envio para a contabilidade.','RH / Rotatividade')+
 `<div class="v231-toolbar"><button type="button" class="primary-button" data-rh="desNew">+ Adicionar</button></div>
 <section class="panel"><h3>${recs.length+old.length} desligamento(s)</h3><div class="table-scroll"><table class="data-table"><thead><tr><th>Data</th><th>Matrícula</th><th>Nome</th><th>Cargo / setor</th><th>Tipo</th><th>Aviso prévio</th><th>Pendências</th><th>Registrado por</th></tr></thead><tbody>
 ${recs.map(r=>{const e=rhEmpById(r['Colaborador ID'])||{};const pend=[r['ASO demissional']?'':'ASO demissional',r['Devolução de EPI/uniforme']?'':'EPI/uniforme',r['Devolução de crachá/chaves']?'':'crachá/chaves'].filter(Boolean);
  return `<tr><td class="v25-nw">${v25BR(r.Data)}</td><td>${esc(e.Matrícula||'')}</td><td><b>${esc(r.Colaborador||e['Nome completo']||'')}</b></td><td>${esc(e.Cargo||'')}<small class="rh-sub">${esc(e['Setor principal']||'')}</small></td><td>${esc(r.Tipo)}</td><td>${esc(r['Aviso prévio']||'')}</td><td>${pend.length?`<span class="rh-st rh-st-warn">${esc(pend.join(', '))}</span>`:'<span class="rh-st rh-st-ok">ok</span>'}</td><td>${esc(r['Lançado por']||'')}</td></tr>`;}).join('')}
 ${old.map(e=>`<tr><td class="v25-nw">${v25BR(e['Data de desligamento'])}</td><td>${esc(e.Matrícula||'')}</td><td><b>${esc(e['Nome completo'])}</b></td><td>${esc(e.Cargo||'')}</td><td colspan="4"><small>Marcado como Desligado no cadastro</small></td></tr>`).join('')}
 ${recs.length+old.length?'':'<tr><td colspan="8">Nenhum desligamento registrado.</td></tr>'}</tbody></table></div></section>`;}
function rhDesNew(){rhModal('rh-des','Registrar desligamento',`<form id="rh-des-form" class="form-grid">${rhEmpPicker('rh-des-emp','')}
 ${rhF.date('Data','Data do desligamento',rhT(),{req:true})}${rhF.sel('Tipo','Tipo de desligamento',RH_DES_TIPOS,'',{req:true})}${rhF.sel('Aviso prévio','Aviso prévio',['Trabalhado','Indenizado','Dispensado','Não se aplica'],'',{})}${rhF.date('Último dia trabalhado','Último dia trabalhado','')}
 ${rhF.area('Motivo / observações','Motivo / observações','',{rows:2})}
 <label class="v25-check"><input type="checkbox" name="ASO demissional"> ASO demissional feito/agendado</label><label class="v25-check"><input type="checkbox" name="Devolução de EPI/uniforme"> EPI e uniforme devolvidos</label><label class="v25-check"><input type="checkbox" name="Devolução de crachá/chaves"> Crachá e chaves devolvidos</label></form>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="rh-des">Cancelar</button><button type="button" class="primary-button" data-rh="desSave">Registrar desligamento</button>`,true);}
async function rhDesSave(btn){const f=document.getElementById('rh-des-form');if(!f.reportValidity())return;const e=rhEmpById(f.querySelector('#rh-des-emp').value);if(!e)return notify('Escolha o colaborador.',true);
 const v=rhFormVals(f);for(const k of ['ASO demissional','Devolução de EPI/uniforme','Devolução de crachá/chaves'])v[k]=f.querySelector(`[name="${k}"]`).checked;
 if(!confirm(`Registrar o desligamento de ${e['Nome completo']} em ${v25BR(v.Data)}? Ele passa para Desligado e sai das escalas.`))return;btn.disabled=true;
 try{await rhPut('Desligamentos',{...rhNew(),'Colaborador ID':e._id,Colaborador:e['Nome completo'],Data:v.Data,Tipo:v.Tipo,'Aviso prévio':v['Aviso prévio']||'','Último dia trabalhado':v['Último dia trabalhado']||'','Motivo / observações':v['Motivo / observações']||'','ASO demissional':v['ASO demissional'],'Devolução de EPI/uniforme':v['Devolução de EPI/uniforme'],'Devolução de crachá/chaves':v['Devolução de crachá/chaves'],Situação:'Registrado'});
  await storeSpecial('Colaboradores',{Situação:'Desligado','Data de desligamento':v.Data,'Motivo do desligamento':v.Tipo},e._id,e);
  for(const p of v26Patterns().filter(p=>v26Same(p,e)&&(!p.Término||p.Término>v.Data)))await v26Put({...p,_updated:new Date().toISOString(),Término:v.Data});
  rhClose('rh-des');render();notify('Desligamento registrado.');}catch(err){btn.disabled=false;notify(err.message,true);}}
window.addEventListener('click',async e=>{const b=e.target.closest('[data-rh^="adm"],[data-rh^="des"]');if(!b)return;e.stopImmediatePropagation();const id=b.dataset.id;
 try{switch(b.dataset.rh){
  case 'admNew':rhAdmNew();break;
  case 'admCreate':{const f=document.getElementById('rh-admn-form');if(!f.reportValidity())return;b.disabled=true;try{const j=await rhAdmApi('/api/rh/admissao/criar',{nome:f.nome.value,telefone:f.telefone.value,cpf:f.cpf.value});rhClose('rh-admn');render();
    rhModal('rh-admok','Acesso criado',`<p>Usuário: <b>${esc(j.usuario)}</b><br>Senha: <b>CPF do funcionário (só números)</b></p><p class="muted">Mande a mensagem abaixo pelo WhatsApp. Ela explica como entrar e como tirar as fotos.</p><textarea rows="12" style="width:100%" readonly>${esc(rhAdmMsg(j.record))}</textarea>`,`<button type="button" class="secondary-button" data-v25="close" data-target="rh-admok">Fechar</button><button type="button" class="primary-button" data-rh="admWa" data-id="${esc(j.record._id)}">Enviar no WhatsApp</button>`);}finally{b.disabled=false;}break;}
  case 'admOpen':rhAdmOpen(id);break;
  case 'admWa':{const a=rhList('Admissões').find(x=>x._id===id);rhWaOpen(a.Telefone,rhAdmMsg(a));break;}
  case 'admOk':await rhAdmApi('/api/rh/admissao/doc',{id,doc:b.dataset.doc,status:'Aprovado'});rhAdmOpen(id);render();break;
  case 'admRedo':{const m=prompt('O que precisa ser refeito? (o funcionário vai ver esta mensagem)','A foto está ilegível. Tire de novo num lugar claro, com o documento inteiro.');if(!m?.trim())return;await rhAdmApi('/api/rh/admissao/doc',{id,doc:b.dataset.doc,status:'Refazer',motivo:m});rhAdmOpen(id);render();notify('Pedido enviado. Avise o funcionário pelo WhatsApp.');break;}
  case 'admUp':rhAdmUpload(id,b.dataset.doc);break;
  case 'admSaveMsg':await rhAdmApi('/api/rh/admissao/mensagem',{id,mensagem:document.getElementById('rh-adm-msg').value});notify('Recado salvo.');break;
  case 'admReset':if(!confirm('Renovar o acesso por mais 30 dias e voltar a senha para o CPF?'))return;await rhAdmApi('/api/rh/admissao/reenviar',{id});rhAdmOpen(id);render();notify('Acesso renovado.');break;
  case 'admCancel':{const m=prompt('Cancelar esta admissão. Motivo:');if(!m?.trim())return;await rhAdmApi('/api/rh/admissao/encerrar',{id,situacao:'Cancelada',motivo:m});rhClose('rh-adm');render();notify('Admissão cancelada e acesso desligado.');break;}
  case 'admDone':rhAdmDoneForm(id);break;case 'admDoneSave':await rhAdmDoneSave(b);break;
  case 'desNew':rhDesNew();break;case 'desSave':await rhDesSave(b);break;}}catch(err){notify(err.message||String(err),true);}},true);
document.addEventListener('change',e=>{if(e.target.id==='rh-adm-all'){rhAdmS.all=e.target.checked;render();}});

/* horas por dia da jornada do setor (mostra ao editar) */
function rhJornH(j){const m=t=>{const [h,mi]=(t||'').split(':').map(Number);return h*60+mi;};if(!j.Entrada||!j.Saída)return '—';let d=m(j.Saída)-m(j.Entrada);if(d<0)d+=1440;if(j['Almoço início']&&j['Almoço fim'])d-=Math.max(0,m(j['Almoço fim'])-m(j['Almoço início']));const h=Math.floor(d/60),mi=d%60;return `${h}h${String(mi).padStart(2,'0')} · ${(h*5+Math.floor(mi*5/60))}h${String((mi*5)%60).padStart(2,'0')}/sem (5 dias)`;}
window.addEventListener('input',e=>{const tr=e.target.closest?.('tr[data-jsec]');if(!tr)return;const g=k=>tr.querySelector(`[name="${k}"]`).value;tr.querySelector('.rh-jh').textContent=rhJornH({Entrada:g('Entrada'),Saída:g('Saída'),'Almoço início':g('Almoço início'),'Almoço fim':g('Almoço fim')});},true);
window.addEventListener('change',e=>{const t=e.target;if(!['jEnt','jSai'].includes(t?.name)||!t.closest('#rh-cfg-form'))return;const f=t.closest('form');const old=f.dataset.jstd?JSON.parse(f.dataset.jstd):null;f.querySelectorAll('tr[data-jsec]').forEach(tr=>{const k=t.name==='jEnt'?'Entrada':'Saída';const i=tr.querySelector(`[name="${k}"]`);if(!old||i.value===old[k])i.value=t.value;});f.dataset.jstd=JSON.stringify({Entrada:f.elements.jEnt.value,Saída:f.elements.jSai.value});},true);
window.addEventListener('focusin',e=>{const t=e.target;if(!['jEnt','jSai'].includes(t?.name))return;const f=t.closest('form');if(f)f.dataset.jstd=JSON.stringify({Entrada:f.elements.jEnt.value,Saída:f.elements.jSai.value});},true);

/* ===================== 3.0.2 · Coletor automático do AFD (Control iD) =====================
   O relógio iDClass só responde na rede da granja. Um script (PowerShell) no computador da granja
   entra no relógio, pega o AFD novo (get_afd.fcgi, Portaria 671) e envia ao AgroVelyx com uma chave.
   Os arquivos recebidos são importados aqui com a mesma leitura do AFD carregado à mão. */
let rhCol={list:null,at:0,busy:false,last:0};
async function rhColLoad(force){if(!force&&rhCol.list&&Date.now()-rhCol.at<30000)return rhCol.list;try{const r=await api('/api/rh/coletor/lista');rhCol.list=r.coletores||[];}catch{rhCol.list=rhCol.list||[];}rhCol.at=Date.now();return rhCol.list;}
const rhAgo=iso=>{if(!iso)return '';const d=new Date(String(iso).replace(' ','T')+(String(iso).includes('Z')||String(iso).includes('+')?'':'Z'));const m=Math.round((Date.now()-d)/60000);return m<1?'agora':m<60?`há ${m} min`:m<1440?`há ${Math.round(m/60)} h`:d.toLocaleString('pt-BR');};
function rhColCell(r){const c=(rhCol.list||[]).find(x=>x.relogio_id===r._id&&x.active);
 if(!rhCol.list)return '<small class="muted">carregando…</small>';
 if(!c)return `<span class="rh-st rh-st-warn">Sem coletor</span><br><button type="button" class="table-action" data-rh="colNew" data-id="${esc(r._id)}">Ligar coletor automático</button>`;
 const ok=c.last_seen_at&&(Date.now()-new Date(String(c.last_seen_at).replace(' ','T')+'Z'))<3*3600e3;
 return `<span class="rh-st ${ok?'rh-st-ok':'rh-st-warn'}">${c.last_seen_at?(ok?'Conectado':'Sem contato'):'Aguardando o 1º contato'}</span><small class="rh-sub">${c.last_seen_at?'Último contato '+esc(rhAgo(c.last_seen_at)):'Instale o coletor no computador da granja'}${c.last_nsr?' · NSR '+esc(c.last_nsr):''}${c.pendentes?` · <b>${c.pendentes}</b> arquivo(s) a importar`:''}</small><button type="button" class="table-action" data-rh="colNew" data-id="${esc(r._id)}">Nova chave / baixar coletor</button> <button type="button" class="table-action" data-rh="colOff" data-id="${esc(c.id)}">Desligar</button>`;}
function rhConexPage(){const rels=rhList(RH_REL).filter(r=>r.Situação!=='Removido');if(!rhCol.list||Date.now()-rhCol.at>30000)rhColLoad().then(()=>{if(page==='Conexão com o sistema de ponto')rhConexPage();});rhColKick();
 const lastImp=rhList('Ponto importações').map(i=>i['Período até']).filter(Boolean).sort().pop();
 content.innerHTML=rhPnbBar()+shellHero('Conexão com o sistema de ponto','Relógios (REP) da granja e o coletor automático: um programa no computador da granja busca o AFD no relógio e envia para o AgroVelyx sozinho, de 15 em 15 minutos.','RH / Relógio de ponto')+
 `<div class="v231-toolbar"><button type="button" class="primary-button" data-rh="relNew">+ Cadastrar relógio</button><button type="button" class="secondary-button" data-rh="colSync">Importar agora o que chegou</button><button type="button" class="secondary-button" data-rh="go" data-page="Carregar arquivo ponto">Carregar arquivo AFD à mão</button></div>
 <section class="panel"><h3>Relógios (${rels.length})</h3><div class="table-scroll"><table class="data-table"><thead><tr><th>Nome / local</th><th>Fabricante e modelo</th><th>Endereço IP</th><th>Última marcação</th><th>Coletor automático</th><th></th></tr></thead><tbody>
 ${rels.map(r=>`<tr><td><b>${esc(r.Nome)}</b><small class="rh-sub">${esc(r.Local||'')}</small></td><td>${esc(r.Fabricante||'')} ${esc(r.Modelo||'')}<small class="rh-sub">${esc(r['Número de série']||'')}</small></td><td>${esc(r.IP||'')}${r.Porta?':'+esc(r.Porta):''}</td><td>${lastImp?v25BR(lastImp):'—'}</td><td>${rhColCell(r)}</td><td class="v25-nw"><button type="button" class="table-action" data-rh="relEdit" data-id="${esc(r._id)}">Editar</button></td></tr>`).join('')||'<tr><td colspan="6">Nenhum relógio cadastrado. Cadastre o relógio da granja (ex.: Control iD iDClass, IP na rede da granja).</td></tr>'}</tbody></table></div></section>
 <section class="panel"><h3>Como ligar o coletor automático</h3><ol>
  <li>Cadastre o relógio com o <b>endereço IP</b> dele na rede da granja (aparece no menu do relógio, em Rede).</li>
  <li>Clique em <b>Ligar coletor automático</b> e baixe o arquivo <b>coletor-agrovelyx.ps1</b>.</li>
  <li>No <b>computador da granja que fica ligado</b> (mesma rede do relógio), crie a pasta <b>C:\\AgroVelyx</b> e salve o arquivo nela.</li>
  <li>Abra o arquivo no Bloco de Notas e troque a <b>senha do administrador do relógio</b> na linha indicada. Salve.</li>
  <li>No <b>Prompt de Comando</b>, cole o primeiro comando que aparece ao gerar a chave: ele faz a primeira coleta e mostra o resultado.</li>
  <li>Depois cole o segundo comando: ele agenda a coleta de 15 em 15 minutos, mesmo sem ninguém logado no AgroVelyx.</li></ol>
  ${(rhCol.unk||[]).length?`<p class="notice">Marcações do relógio com CPF sem cadastro no AgroVelyx: <b>${esc(rhCol.unk.slice(0,12).join(', '))}</b>${rhCol.unk.length>12?'…':''}. Cadastre o CPF no colaborador: as marcações entram sozinhas na próxima coleta (o arquivo espera até 7 dias).</p>`:''}
  <p class="muted">O coletor só lê as marcações do relógio; ele não altera nada no relógio. A chave pode ser desligada aqui a qualquer momento. As marcações chegam por CPF (Portaria 671) e são ligadas ao funcionário pelo CPF, PIS, matrícula ou nome igual ao do cadastro.</p></section>`;}
function rhColScript(o){const L=[
'# Coletor AgroVelyx - relogio de ponto Control iD (iDClass)',
'# Relogio: '+o.nome.replace(/[^\x20-\x7e]/g,'?'),
'# Gerado em '+new Date().toLocaleString('pt-BR').replace(/[^\x20-\x7e]/g,' '),
'#',
'# >>> Troque apenas a SENHA do administrador do relogio na linha abaixo, se nao for admin <<<',
'$RelogioSenha   = "admin"',
'$RelogioUsuario = "admin"',
'$RelogioIP      = "'+o.ip+'"',
'$AgroVelyx      = "'+o.origin+'"',
'$Chave          = "'+o.token+'"',
'$DiasPrimeiraColeta = 60',
'',
'$ErrorActionPreference = "Stop"',
'$Pasta = Split-Path -Parent $MyInvocation.MyCommand.Path',
'$Log = Join-Path $Pasta "coletor-agrovelyx.log"',
'function Log($m){ $l = (Get-Date -Format "yyyy-MM-dd HH:mm:ss") + "  " + $m; Add-Content -Path $Log -Value $l; Write-Host $l }',
'',
'if ($args -contains "instalar") {',
'  $cmd = "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File " + $MyInvocation.MyCommand.Path',
'  schtasks /Create /SC MINUTE /MO 15 /TN "Coletor AgroVelyx" /TR $cmd /F | Out-Null',
'  Log "Coleta agendada de 15 em 15 minutos (tarefa: Coletor AgroVelyx)."',
'  exit 0',
'}',
'',
'[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12',
'[Net.ServicePointManager]::Expect100Continue = $false',
'# O relogio usa certificado autoassinado: aceita apenas para o IP do relogio',
'if (-not ("AgvTrust" -as [type])) {',
'Add-Type -TypeDefinition @"',
'using System; using System.Net; using System.Net.Security; using System.Security.Cryptography.X509Certificates;',
'public static class AgvTrust {',
'  public static string Host = "";',
'  public static bool Check(object s, X509Certificate c, X509Chain ch, SslPolicyErrors e) {',
'    if (e == SslPolicyErrors.None) return true;',
'    HttpWebRequest r = s as HttpWebRequest;',
'    return r != null && r.RequestUri.Host == Host;',
'  }',
'  public static void Install(string h) { Host = h; ServicePointManager.ServerCertificateValidationCallback = new RemoteCertificateValidationCallback(Check); }',
'}',
'"@',
'}',
'[AgvTrust]::Install($RelogioIP)',
'',
'$Auth = @{ Authorization = "Bearer " + $Chave }',
'$Latin1 = [Text.Encoding]::GetEncoding(28591)',
'$sessao = $null',
'try {',
'  $st = Invoke-RestMethod -Uri ($AgroVelyx + "/api/ponto/coletor/status") -Headers $Auth -Method Get',
'  $ultimo = [int64]$st.ultimoNSR',
'  $login = Invoke-RestMethod -Uri ("https://" + $RelogioIP + "/login.fcgi") -Method Post -ContentType "application/json" -Body (@{ login = $RelogioUsuario; password = $RelogioSenha } | ConvertTo-Json)',
'  $sessao = $login.session',
'  if (-not $sessao) { throw "O relogio recusou o login. Confira usuario e senha." }',
'  if ($ultimo -gt 0) { $corpo = @{ initial_nsr = ($ultimo + 1) } }',
'  else { $d = (Get-Date).AddDays(-$DiasPrimeiraColeta); $corpo = @{ initial_date = @{ day = $d.Day; month = $d.Month; year = $d.Year } } }',
'  $r = Invoke-WebRequest -UseBasicParsing -Uri ("https://" + $RelogioIP + "/get_afd.fcgi?session=" + $sessao + "&mode=671") -Method Post -ContentType "application/json" -Body ($corpo | ConvertTo-Json -Depth 3)',
'  $texto = $Latin1.GetString($r.RawContentStream.ToArray())',
'  $linhas = @($texto -split "`r?`n" | Where-Object { $_ -match "^\\d{9}[1-9]" -and $_.Substring(0,9) -ne "000000000" -and $_.Substring(0,9) -ne "999999999" } | Where-Object { [int64]$_.Substring(0,9) -gt $ultimo })',
'  if ($linhas.Count -eq 0) { Log "Nada novo no relogio (ultimo NSR $ultimo)."; exit 0 }',
'  $parte = New-Object System.Text.StringBuilder; $enviadas = 0',
'  function Enviar($txt) {',
'    $b = [Text.Encoding]::UTF8.GetBytes($txt)',
'    $res = Invoke-RestMethod -Uri ($AgroVelyx + "/api/ponto/coletor/afd") -Headers $Auth -Method Post -ContentType "text/plain; charset=utf-8" -Body $b',
'    return [int]$res.recebidas',
'  }',
'  foreach ($l in $linhas) {',
'    [void]$parte.AppendLine($l)',
'    if ($parte.Length -gt 700000) { $enviadas += Enviar $parte.ToString(); $parte.Clear() | Out-Null }',
'  }',
'  if ($parte.Length -gt 0) { $enviadas += Enviar $parte.ToString() }',
'  Log ("Enviadas " + $enviadas + " linha(s) do AFD para o AgroVelyx.")',
'} catch {',
'  Log ("ERRO: " + $_.Exception.Message)',
'  exit 1',
'} finally {',
'  if ($sessao) { try { Invoke-RestMethod -Uri ("https://" + $RelogioIP + "/logout.fcgi?session=" + $sessao) -Method Post -ContentType "application/json" -Body "{}" | Out-Null } catch {} }',
'}'];
 return '\ufeff'+L.join('\r\n')+'\r\n';}
async function rhColNew(relId){const r=rhList(RH_REL).find(x=>x._id===relId);if(!r)return;
 if(!/^\d{1,3}(\.\d{1,3}){3}$/.test(String(r.IP||'').trim()))return notify('Cadastre primeiro o endereço IP do relógio (botão Editar).',true);
 const had=(rhCol.list||[]).some(x=>x.relogio_id===relId&&x.active);
 if(had&&!confirm('Gerar uma chave nova desliga a chave anterior deste relógio. O coletor instalado vai parar até você trocar o arquivo. Continuar?'))return;
 let res;try{res=await api('/api/rh/coletor/criar',{method:'POST',body:JSON.stringify({relogioId:relId,nome:r.Nome})});}catch(e){return notify(e.message,true);}
 const script=rhColScript({nome:r.Nome||'',ip:String(r.IP).trim(),origin:location.origin,token:res.token});
 const url=URL.createObjectURL(new Blob([script],{type:'text/plain;charset=utf-8'}));
 const cmdRun='powershell -NoProfile -ExecutionPolicy Bypass -File C:\\AgroVelyx\\coletor-agrovelyx.ps1';const cmd=cmdRun+' instalar';
 rhModal('rh-col','Coletor automático · '+(r.Nome||''),`<p>Chave criada. <b>Baixe o coletor agora</b>: a chave fica dentro do arquivo e não aparece de novo.</p>
  <p><a class="primary-button" href="${url}" download="coletor-agrovelyx.ps1">⬇ Baixar coletor-agrovelyx.ps1</a></p>
  <ol><li>No computador da granja, crie a pasta <b>C:\\AgroVelyx</b> e salve o arquivo nela (sem espaços no caminho).</li><li>Abra no Bloco de Notas e, se a senha do relógio não for <b>admin</b>, troque na linha <code>$RelogioSenha</code>. Salve.</li><li>Abra o <b>Prompt de Comando</b> e cole este comando para a <b>primeira coleta</b> (últimos 60 dias):<br><code class="rh-code">${esc(cmdRun)}</code> <button type="button" class="table-action" data-rh="colCopy" data-t="${esc(cmdRun)}">Copiar</button></li><li>Se aparecer "Enviadas ... linha(s)", deu certo. Para <b>agendar de 15 em 15 minutos</b>, cole:<br><code class="rh-code">${esc(cmd)}</code> <button type="button" class="table-action" data-rh="colCopy" data-t="${esc(cmd)}">Copiar</button></li></ol>
  <p class="muted"><small>Relógio ${esc(r.IP)} · o histórico da coleta fica em C:\\AgroVelyx\\coletor-agrovelyx.log.</small></p>`,
 `<button type="button" class="primary-button" data-v25="close" data-target="rh-col">Pronto</button>`,true);
 await rhColLoad(true);if(page==='Conexão com o sistema de ponto')rhConexPage();}
/* Importa sozinho os arquivos que o coletor mandou */
async function rhColSync(manual){if(rhCol.busy)return;rhCol.busy=true;rhCol.last=Date.now();rhCol.unk=[];let tot=0,files=0;
 try{const r=await api('/api/rh/coletor/pendentes');for(const f of (r.arquivos||[])){const res=rhParseAfd(f.content||'');
   if(!res.rows.length){await api('/api/rh/coletor/importado',{method:'POST',body:JSON.stringify({id:f.id,status:'Sem marcações novas',resumo:'Sem marcações no envio'})});continue;}
   const B=rhPontoBuild(res,{strict:true});const nId=[...B.per.values()].reduce((a,m)=>a+Object.values(m).reduce((x,t)=>x+t.length,0),0);
   /* CPF ainda sem cadastro: o arquivo fica esperando até 7 dias, para entrar assim que o CPF for cadastrado */
   const waitUnk=B.unk.size>0&&(Date.now()-new Date(String(f.received_at).replace(' ','T')+'Z'))<7*864e5;
   if(!nId&&waitUnk){rhCol.unk=[...B.unk.keys()].map(id=>res.people?.get(id)?`${res.people.get(id)} (${id})`:id);continue;}
   if(!nId){await api('/api/rh/coletor/importado',{method:'POST',body:JSON.stringify({id:f.id,status:'Sem marcações novas',resumo:`${res.rows.length} marcação(ões) já importadas ou sem cadastro (${B.unk.size})`})});continue;}
   const {imp}=await rhPontoCommit(B,{name:`Coletor automático · ${f.relogio_nome||'relógio'} · NSR ${f.nsr_from||''}–${f.nsr_to||''}`,extra:{Origem:'Coletor automático','Lançado por':'Coletor automático'}});
   if(waitUnk){rhCol.unk=[...B.unk.keys()];tot+=nId;files++;continue;}
   await api('/api/rh/coletor/importado',{method:'POST',body:JSON.stringify({id:f.id,status:'Importado',importId:imp._id,resumo:`${nId} marcação(ões) de ${B.per.size} colaborador(es)`})});tot+=nId;files++;}
  if(tot){notify(`Coletor automático: ${tot} marcação(ões) nova(s) importada(s).`);rhCol.at=0;render();}else if(manual)notify('Nenhum arquivo novo do coletor para importar.');
 }catch(e){if(manual)notify('Coletor: '+e.message,true);}finally{rhCol.busy=false;}}
function rhColKick(){if(typeof sessionUser==='undefined'||!sessionUser||Date.now()-rhCol.last<180000)return;setTimeout(()=>rhColSync(false),400);}
window.addEventListener('click',async e=>{const b=e.target.closest('[data-rh="colNew"],[data-rh="colOff"],[data-rh="colSync"],[data-rh="colCopy"]');if(!b)return;e.stopImmediatePropagation();
 if(b.dataset.rh==='colNew')return rhColNew(b.dataset.id);
 if(b.dataset.rh==='colSync')return rhColSync(true);
 if(b.dataset.rh==='colCopy'){try{await navigator.clipboard.writeText(b.dataset.t);notify('Comando copiado.');}catch{notify('Selecione o comando e copie.',true);}return;}
 if(b.dataset.rh==='colOff'){if(!confirm('Desligar este coletor? O programa no computador da granja para de enviar até você gerar uma chave nova.'))return;try{await api('/api/rh/coletor/revogar',{method:'POST',body:JSON.stringify({id:b.dataset.id})});await rhColLoad(true);render();notify('Coletor desligado.');}catch(err){notify(err.message,true);}}},true);

/* ===================== 3.0.5 · Ligar o CPF/PIS do relógio ao cadastro =====================
   O AFD da Portaria 671 traz só o CPF (sem nome) quando o arquivo não tem os registros de funcionários.
   Na prévia, cada CPF sem cadastro aparece com os horários de costume para o RH escolher quem é;
   o número vai para o cadastro (CPF, ou PIS se for um PIS) e as próximas cargas entram sozinhas. */
function rhIdKind(id,pref){const d=rhDigits(id);const cpf=rhCpfOk(d),pis=typeof rhPisOk==='function'&&rhPisOk(d);if(cpf&&pis)return pref||'CPF';return cpf?'CPF':pis?'PIS':(pref||'CPF');}
function rhPontoLinkTable(res,unk){const staff=v26Staff().concat(rhList('Colaboradores').filter(e=>e.Situação&&e.Situação!=='Ativo'&&e.Situação!=='Desligado')).filter((e,i,a)=>a.findIndex(x=>x._id===e._id)===i);
 const free=staff.filter(e=>!rhDigits(e.CPF)||!rhDigits(e.PIS)).sort((a,b)=>String(a['Nome completo']).localeCompare(String(b['Nome completo']),'pt-BR'));
 const info=id=>{const rows=res.rows.filter(r=>r.id===id);const byDay=new Map();for(const r of rows){(byDay.get(r.date)||byDay.set(r.date,[]).get(r.date)).push(r.time);}
  const firsts=[...byDay.values()].map(t=>t.sort()[0]);const lasts=[...byDay.values()].map(t=>t.sort().slice(-1)[0]);const mode=a=>{const c={};for(const x of a){const k=x.slice(0,2)+':'+(Number(x.slice(3))<30?'00':'30');c[k]=(c[k]||0)+1;}return Object.entries(c).sort((a,b)=>b[1]-a[1])[0]?.[0]||'';};
  const days=[...byDay.keys()].sort();return {n:rows.length,d:byDay.size,ent:mode(firsts),sai:mode(lasts),from:days[0],to:days[days.length-1]};};
 const ids=[...unk.keys()].sort((a,b)=>unk.get(b)-unk.get(a));
 return `<section class="rh-link"><h4>${ids.length} ${res.idType==='PIS'?'PIS':'CPF'} do relógio sem cadastro no AgroVelyx</h4>
 <p class="muted">O arquivo traz só o número da pessoa, sem o nome. Escolha quem é cada um: o número vai para o cadastro do colaborador e, nas próximas cargas, ele é reconhecido sozinho. Os horários de costume ajudam a identificar (ex.: guarda bate à noite).</p>
 <div class="table-scroll v26-scroll"><table class="data-table"><thead><tr><th>Número no relógio</th><th>Marcações</th><th>Costuma entrar / sair</th><th>Colaborador</th></tr></thead><tbody>
 ${ids.map(id=>{const k=rhIdKind(id,res.idType==='PIS'?'PIS':'CPF');const x=info(id);return `<tr><td class="v25-nw"><b>${esc(k==='CPF'?rhCpfFmt(id):rhPisFmt(id))}</b><small class="rh-sub">${k}${res.people?.get(id)?' · '+esc(res.people.get(id)):''}</small></td><td>${x.n} em ${x.d} dia(s)<small class="rh-sub">${v25BR(x.from)} a ${v25BR(x.to)}</small></td><td class="v25-nw">${esc(x.ent)} · ${esc(x.sai)}</td>
  <td><select data-rh-link="${esc(id)}" data-kind="${k}"><option value="">— escolher —</option>${free.filter(e=>!rhDigits(e[k])).map(e=>`<option value="${esc(e._id)}">${esc(rhEmpLabel(e))} — ${esc(v26Sector(e))}</option>`).join('')}</select></td></tr>`;}).join('')}</tbody></table></div>
 <div class="v231-toolbar"><button type="button" class="secondary-button" data-rh="ptLink">Gravar no cadastro e recalcular</button></div></section>`;}
window.addEventListener('click',async e=>{const b=e.target.closest('[data-rh="ptLink"]');if(!b)return;e.stopImmediatePropagation();if(!rhPonto)return;
 const sel=[...document.querySelectorAll('[data-rh-link]')].filter(x=>x.value);if(!sel.length)return notify('Escolha pelo menos um colaborador.',true);
 const used=new Set();for(const x of sel){if(used.has(x.value))return notify('O mesmo colaborador foi escolhido para dois números diferentes.',true);used.add(x.value);}
 b.disabled=true;try{for(const x of sel){const emp=rhList('Colaboradores').find(c=>c._id===x.value);if(!emp)continue;await rhPut('Colaboradores',{...emp,[x.dataset.kind]:x.dataset.rhLink,_updated:new Date().toISOString()});}
  notify(`${sel.length} número(s) gravado(s) no cadastro.`);const P=rhPonto;rhClose('rh-pt');rhPontoPreview(P.file,P.res);}catch(err){b.disabled=false;notify(err.message,true);}},true);
