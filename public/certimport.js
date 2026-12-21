/* AGROVELYX /RH 3.0.2 — Certificados antigos
   - "Importar certificados antigos": envia vários PDFs/fotos de uma vez. O navegador lê o texto
     (PDF com texto pelo pdf.js; PDF escaneado ou foto pelo OCR em português) e reconhece:
     colaborador, treinamento, data, validade, carga horária, empresa que ministrou, CNPJ e instrutor.
     Tudo aparece numa tabela para conferir/corrigir antes de gravar. O arquivo original vai para o R2.
   - "Certificados": lista única com os certificados emitidos pelo sistema e os importados,
     com situação (em dia, vencendo, vencido, substituído), filtros, edição e CSV.
   Nada é gravado sem você clicar em "Importar". */
'use strict';

/* ============================ Bibliotecas ============================ */
const CI_PDFJS='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
const CI_PDFJS_WORKER='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
const CI_TESS='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
const ciLibs={};
function ciLoad(src){return ciLibs[src]??=new Promise((ok,ko)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>{delete ciLibs[src];ko(Error('Sem internet para carregar o leitor de arquivos.'));};document.head.appendChild(s);});}
async function ciPdfLib(){await ciLoad(CI_PDFJS);pdfjsLib.GlobalWorkerOptions.workerSrc=CI_PDFJS_WORKER;return pdfjsLib;}
let ciOcrWorker=null;
async function ciOcr(canvasOrBlob){await ciLoad(CI_TESS);ciOcrWorker??=await Tesseract.createWorker('por');const r=await ciOcrWorker.recognize(canvasOrBlob);return r.data.text||'';}

/* ============================ Leitura do arquivo ============================ */
/* Devolve as páginas: [{n, text, ocr}] */
async function ciReadFile(file,useOcr,onStep){
 const isPdf=file.type==='application/pdf'||/\.pdf$/i.test(file.name);
 if(!isPdf){if(!useOcr)return [{n:1,text:'',ocr:false}];onStep('lendo a imagem (OCR)');return [{n:1,text:await ciOcr(await ciImgCanvas(file)),ocr:true}];}
 const lib=await ciPdfLib();const pdf=await lib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;const out=[];
 const max=Math.min(pdf.numPages,40);
 for(let n=1;n<=max;n++){onStep(`página ${n}/${pdf.numPages}`);const pg=await pdf.getPage(n);const tc=await pg.getTextContent();
  /* monta as linhas pela altura do texto */
  const rows=[];for(const it of tc.items){if(!it.str?.trim())continue;const y=Math.round(it.transform[5]);let r=rows.find(x=>Math.abs(x.y-y)<=3);if(!r){r={y,parts:[]};rows.push(r);}r.parts.push({x:it.transform[4],s:it.str});}
  rows.sort((a,b)=>b.y-a.y);let text=rows.map(r=>r.parts.sort((a,b)=>a.x-b.x).map(p=>p.s).join(' ').replace(/\s+/g,' ').trim()).join('\n');let ocr=false;
  if(text.replace(/\s/g,'').length<40&&useOcr){onStep(`página ${n}/${pdf.numPages} (escaneada, OCR)`);const vp=pg.getViewport({scale:2.2});const c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;await pg.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;text=await ciOcr(c);ocr=true;}
  out.push({n,text,ocr});}
 return out;}
async function ciImgCanvas(file){const url=URL.createObjectURL(file);try{const img=await new Promise((ok,ko)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>ko(Error('Imagem inválida.'));i.src=url;});
 const k=Math.min(1,2600/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c;}finally{URL.revokeObjectURL(url);}}

/* ============================ Reconhecimento ============================ */
/* Validade: só onde a NR fixa a reciclagem. O resto fica vazio para você preencher. */
const CI_TRAININGS=[
 [/\bNR\W{0,3}0?35\b|TRABALHO EM ALTURA/,'NR-35 Trabalho em altura',24],
 [/\bNR\W{0,3}10\b|SEGURANCA EM INSTALACOES E SERVICOS EM ELETRICIDADE|ELETRICIDADE BASICA/,'NR-10 Segurança em eletricidade',24],
 [/\bNR\W{0,3}33\b|ESPACOS? CONFINADOS?/,'NR-33 Espaço confinado',12],
 [/AGROTOXIC|DEFENSIVOS? AGRICOLA|PRODUTOS? FITOSSANITARIO/,'NR-31 Aplicação de agrotóxicos',''],
 [/\bNR\W{0,3}31\b|TRABALHO RURAL/,'NR-31 Segurança no trabalho rural',''],
 [/MOTOSSERRA/,'NR-12 Operação de motosserra',''],
 [/TRATOR|MAQUINAS AGRICOLAS|MAQUINAS AUTOPROPELIDAS/,'NR-12 Operação de trator e máquinas agrícolas',''],
 [/\bNR\W{0,3}12\b|MAQUINAS E EQUIPAMENTOS/,'NR-12 Máquinas e equipamentos',''],
 [/\bNR\W{0,3}11\b|EMPILHADEIRA/,'NR-11 Operação de empilhadeira',''],
 [/\bNR\W{0,3}13\b|CALDEIRAS?|VASOS? DE PRESSAO/,'NR-13 Caldeiras e vasos de pressão',''],
 [/\bNR\W{0,3}20\b|INFLAMAVEIS E COMBUSTIVEIS/,'NR-20 Inflamáveis e combustíveis',''],
 [/BRIGADA|COMBATE A INCENDIO|PREVENCAO E COMBATE/,'Brigada de incêndio',12],
 [/\bNR\W{0,3}23\b/,'NR-23 Proteção contra incêndios',''],
 [/PRIMEIROS SOCORROS/,'Primeiros socorros',''],
 [/\bCIPA\b|\bNR\W{0,3}0?5\b/,'NR-05 CIPA',''],
 [/\bNR\W{0,3}0?6\b|EQUIPAMENTOS? DE PROTECAO INDIVIDUAL/,'NR-06 Uso de EPI',''],
 [/\bNR\W{0,3}36\b|ABATE E PROCESSAMENTO/,'NR-36 Abate e processamento de carnes',''],
 [/\bNR\W{0,3}17\b|ERGONOMIA/,'NR-17 Ergonomia',''],
 [/DIRECAO DEFENSIVA/,'Direção defensiva',''],
 [/INSEMINACAO ARTIFICIAL/,'Inseminação artificial em suínos',''],
 [/BIOSSEGURIDADE|BIOSSEGURANCA/,'Biosseguridade',''],
];
const CI_MESES={JANEIRO:1,FEVEREIRO:2,MARCO:3,ABRIL:4,MAIO:5,JUNHO:6,JULHO:7,AGOSTO:8,SETEMBRO:9,OUTUBRO:10,NOVEMBRO:11,DEZEMBRO:12};
const CI_STOP=new Set(['DA','DE','DO','DAS','DOS','E']);
const ciN=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9\n/.:\-]+/g,' ').replace(/ +/g,' ');
const ciIso=(d,m,y)=>{y=Number(y);if(y<100)y+=y>50?1900:2000;d=Number(d);m=Number(m);if(!(y>=1980&&y<=2100&&m>=1&&m<=12&&d>=1&&d<=31))return '';const dt=new Date(y,m-1,d);if(dt.getMonth()!==m-1)return '';return `${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;};
const ciCap=s=>String(s||'').toLowerCase().replace(/(^|\s)(\S)/g,(a,b,c)=>b+c.toUpperCase()).replace(/\b(Da|De|Do|Das|Dos|E)\b/g,w=>w.toLowerCase()).replace(/\bLtda\b/g,'Ltda').replace(/\b(Me|Epp|S\/a|Nr|Senar|Senai|Sesi|Sebrae|Sest|Senat|Idr|Cipa|Epi)\b/g,w=>w.toUpperCase());

function ciDates(N){const out=[];let m;
 const r1=/\b(\d{1,2})\s*[\/.\-]\s*(\d{1,2})\s*[\/.\-]\s*(\d{2,4})\b/g;while((m=r1.exec(N))){const iso=ciIso(m[1],m[2],m[3]);if(iso)out.push({iso,i:m.index});}
 const r2=/\b(\d{1,2})\s*(?:A\s*\d{1,2}\s*)?(?:DE\s+)?(JANEIRO|FEVEREIRO|MARCO|ABRIL|MAIO|JUNHO|JULHO|AGOSTO|SETEMBRO|OUTUBRO|NOVEMBRO|DEZEMBRO)\s+(?:DE\s+)?(\d{4})\b/g;while((m=r2.exec(N))){const iso=ciIso(m[1],CI_MESES[m[2]],m[3]);if(iso)out.push({iso,i:m.index});}
 return out.sort((a,b)=>a.i-b.i);}

function ciMatchEmp(N,emps){const cpfs=new Set((N.match(/\d{3}\.?\d{3}\.?\d{3}-?\d{2}/g)||[]).map(rhDigits));
 const words=new Set(N.split(/\s+/).map(w=>w.replace(/^[.:\-\/]+|[.:\-\/]+$/g,'')));let best=null,second=0;
 for(const e of emps){const nome=e['Nome completo'];if(!nome)continue;let score=0;const nn=ciN(nome).trim();
  if(e.CPF&&cpfs.has(rhDigits(e.CPF)))score=100;else if(N.replace(/\n/g,' ').includes(nn))score=95;
  else{const tk=nn.split(' ').filter(t=>t.length>1&&!CI_STOP.has(t));const hit=tk.filter(t=>words.has(t));if(tk.length&&words.has(tk[0])&&hit.length>=2)score=Math.round(hit.length/tk.length*85);}
  if(!score)continue;if(!best||score>best.score){second=best?.score||0;best={e,score};}else if(score>second)second=score;}
 if(best&&best.score<100&&second===best.score)best.ambiguous=true;return best;}

function ciGuessName(text){const m=ciN(text).replace(/\n/g,' ').match(/(?:CERTIFICAMOS QUE|CERTIFICA QUE|CONFERIDO A|OUTORGADO A|CONCEDIDO A)\s*:?\s*(?:O\s+|A\s+)?(?:SR\.?\s*|SRA\.?\s*)?([A-Z][A-Z ]{5,70}?)(?=\s+(?:PORTADOR|INSCRIT|CPF|RG|NASCID|PARTICIPOU|CONCLUIU|COMPARECEU|FREQUENTOU|REALIZOU|COM\b|,))/);return m?ciCap(m[1].trim()):'';}

function ciTraining(text,N,known){
 for(const [re,name,months] of CI_TRAININGS)if(re.test(N.replace(/\n/g,' ')))return {name,months,src:'NR'};
 const flat=N.replace(/\n/g,' ');for(const k of known){const kn=ciN(k.name).trim();if(kn.length>3&&flat.includes(kn))return {name:k.name,months:k.months||'',src:'cadastro'};}
 const m=text.replace(/\n/g,' ').match(/(?:curso|treinamento|capacita[cç][aã]o|qualifica[cç][aã]o|workshop|palestra)\s+(?:de|em|sobre|para|do|da)?\s*["“']?([A-Za-zÀ-ú0-9][^"”'.;:\n]{3,80}?)(?=["”']|,|\.|;|\s+(?:com carga|carga|realizad|no dia|em \d|no per[ií]odo|ministrad|promovid|totalizando|perfazendo|na cidade))/i);
 return m?{name:ciCap(m[1].trim()),months:'',src:'texto'}:{name:'',months:'',src:''};}

function ciCompany(text,N,farm){const lines=text.split('\n').map(s=>s.trim()).filter(Boolean);const LN=lines.map(ciN);const farmN=ciN(farm).trim();
 let cnpj='';const mc=text.match(/\d{2}\.?\d{3}\.?\d{3}\s*\/\s*\d{4}\s*-?\s*\d{2}/);if(mc)cnpj=rhDigits(mc[0]);
 const ok=s=>s&&s.length>=3&&s.length<=90&&!(farmN&&ciN(s).includes(farmN));
 const flat=text.replace(/\n/g,' ');
 const by=flat.match(/(?:ministrado|promovido|realizado|oferecido|organizado)\s+(?:pel[ao]|por)\s+([A-Za-zÀ-ú0-9&.\- ]{3,80}?)(?=,|\.|;|\s+(?:CNPJ|com|em|no|na|inscrit|sediad|localizad|situad|nos dias|no dia)\b)/i);if(by&&ok(by[1]))return {empresa:ciCap(by[1].trim()),cnpj};
 if(cnpj){const i=LN.findIndex(l=>l.replace(/\D/g,'').includes(cnpj));if(i>=0){const same=lines[i].replace(/CNPJ\s*(?:N[ºo°.]*)?\s*:?/i,'').replace(/\d{2}\.?\d{3}\.?\d{3}\s*\/\s*\d{4}\s*-?\s*\d{2}/,'').replace(/[\s\-–:|,]+$/,'').trim();if(ok(same)&&/[A-Za-z]{3}/.test(same))return {empresa:ciCap(same),cnpj};if(i>0&&ok(lines[i-1]))return {empresa:ciCap(lines[i-1]),cnpj};}}
 const inst=LN.findIndex(l=>/\b(SENAR|SENAI|SESI|SEST|SENAT|SEBRAE|EMATER|IDR\W?PARANA|CORPO DE BOMBEIROS|CRUZ VERMELHA)\b/.test(l));if(inst>=0){const l=LN[inst].match(/\b(SENAR(?:\W+P[RA]\b)?|SENAI|SESI|SEST\W+SENAT|SEST|SENAT|SEBRAE|EMATER|IDR\W?PARANA|CORPO DE BOMBEIROS|CRUZ VERMELHA)\b/);return {empresa:ciCap(l?l[0]:lines[inst]).replace(/\bPr\b/,'PR'),cnpj};}
 const co=lines.find((l,i)=>/\b(LTDA|EIRELI|S\/A|S\.A\.|ME|EPP|TREINAMENTOS?|CONSULTORIA|ASSESSORIA|ENGENHARIA|SEGURANCA DO TRABALHO|MEDICINA DO TRABALHO|ESCOLA|INSTITUTO|COOPERATIVA)\b/.test(LN[i])&&ok(l));
 return {empresa:co?ciCap(co):'',cnpj};}

function ciInstructor(text){const lines=text.split('\n').map(s=>s.trim()).filter(Boolean);
 const m=text.match(/instrutor(?:a)?(?:\s*\(a\))?\s*[:\-–]\s*([A-Za-zÀ-ú][A-Za-zÀ-ú.' ]{4,60})/i);if(m)return ciCap(m[1].replace(/\s+(CPF|RG|CREA|MTE|REGISTRO|CRM|COREN).*$/i,'').trim());
 const i=lines.findIndex(l=>/^instrutor(a)?\b/i.test(l)||/^(engenheir|t[eé]cnic)[oa] (de|em) seguran/i.test(l));if(i>0&&/^[A-Za-zÀ-ú.' ]{5,60}$/.test(lines[i-1])&&!/certific|curso|treinament/i.test(lines[i-1]))return ciCap(lines[i-1]);return '';}

function ciParse(text,ctx){const N=ciN(text);const flat=N.replace(/\n/g,' ');const r={};
 const em=ciMatchEmp(N,ctx.emps);r.empId=em?.e?._id||'';r.score=em?.score||0;r.ambiguous=!!em?.ambiguous;r.nomeLido=em?'':ciGuessName(text);
 const tr=ciTraining(text,N,ctx.known);r.treinamento=tr.name;r.meses=tr.months;r.trSrc=tr.src;
 const ch=flat.match(/CARGA\s*HORARIA[^0-9]{0,25}(\d{1,3}(?:[.,]\d)?)/)||flat.match(/\b(\d{1,3}(?:[.,]\d)?)\s*(?:H\b|HS\b|HRS\b|HORAS)/);r.carga=ch?ch[1].replace(',','.'):'';
 /* datas: a de validade é a que vem logo depois de "validade/válido até/vencimento" */
 const ds=ciDates(flat);const vIdx=[...flat.matchAll(/VALIDADE|VALIDO ATE|VALIDA ATE|VENCIMENTO|VENCE EM|RECICLAGEM ATE/g)].map(x=>x.index);
 const nIdx=[...flat.matchAll(/NASC/g)].map(x=>x.index);
 const isVal=d=>vIdx.some(i=>d.i>i&&d.i-i<60),isNasc=d=>nIdx.some(i=>d.i>i&&d.i-i<40);
 const val=ds.find(isVal);const rest=ds.filter(d=>!isVal(d)&&!isNasc(d)&&d.iso<=rhT()).map(d=>d.iso).sort();
 r.data=rest[0]||'';
 const vm=flat.match(/VALIDADE\s*(?:DE|:)?\s*(\d{1,2})\s*(MESES|ANOS?)/);
 if(val){r.validade=val.iso;r.valSrc='documento';}
 else if(vm&&r.data){r.validade=rhAddMonths(r.data,Number(vm[1])*(vm[2].startsWith('ANO')?12:1));r.valSrc='documento';}
 else if(r.meses&&r.data){r.validade=rhAddMonths(r.data,r.meses);r.valSrc=tr.src==='NR'?'NR':'cadastro';}
 else{r.validade='';r.valSrc='';}
 const co=ciCompany(text,N,ctx.farm);r.empresa=co.empresa;r.cnpj=co.cnpj;r.instrutor=ciInstructor(text);
 return r;}

/* ============================ Estado e utilidades ============================ */
const ciS={rows:[],busy:false,ocr:true,log:''};
const ciL={text:'',st:'Ativos',origem:'Todas'};
const ciAllEmps=()=>rhList('Colaboradores').filter(e=>e&&e['Nome completo']).sort((a,b)=>String(a['Nome completo']).localeCompare(String(b['Nome completo']),'pt-BR'));
function ciKnown(){const m=new Map();for(const t of rhList('Treinamentos'))if(t?.Treinamento)m.set(ciN(t.Treinamento).trim(),{name:t.Treinamento,months:t['Validade (meses)']||''});for(const c of rhList('Certificados'))if(c?.Treinamento&&!m.has(ciN(c.Treinamento).trim()))m.set(ciN(c.Treinamento).trim(),{name:c.Treinamento,months:''});return [...m.values()];}
function ciMonthsFor(name){if(!name)return '';const N=ciN(name);for(const [re,,months] of CI_TRAININGS)if(re.test(N))return months;const k=ciKnown().find(x=>ciN(x.name).trim()===N.trim());return k?.months||'';}
function ciDup(r){if(!r.empId||!r.treinamento||!r.data)return null;const k=rhCertKey(r.treinamento);return rhList('Certificados').find(c=>c.Situação!=='Cancelado'&&c['Participante ID']===r.empId&&c.Data===r.data&&rhCertKey(c.Treinamento)===k)||null;}
function ciStatus(r){if(r.saved)return ['ok','Importado'];if(r.err)return ['bad','Erro na leitura'];if(ciDup(r))return ['dup','Já cadastrado'];
 const miss=[!r.empId&&'colaborador',!r.treinamento&&'treinamento',!r.data&&'data'].filter(Boolean);if(miss.length)return ['bad','Falta '+miss.join(', ')];
 if(r.ambiguous||r.score<70||!r.empresa||(!r.validade&&r.valSrc!=='sem'))return ['warn','Conferir'];return ['ok','Pronto'];}
function ciSituacao(c,t0=rhT()){if(c.Situação==='Cancelado')return 'Cancelado';if(!rhCertAtivo(c))return 'Substituído';const v=c['Validade até'];if(!v)return 'Sem validade';const d=rhDiff(t0,v);return d<0?'Vencido':d<=30?'Vencendo':'Em dia';}
const ciBadge=(k,t)=>`<span class="ci-badge ci-${k}">${esc(t)}</span>`;
const CI_SIT_K={'Em dia':'ok','Vencendo':'warn','Vencido':'bad','Substituído':'dup','Sem validade':'dup','Cancelado':'dup'};

/* ============================ Tela: Importar ============================ */
function ciImportPage(){const rows=ciS.rows;const sel=rows.filter(r=>r.sel&&!r.saved);const emps=ciAllEmps();const known=ciKnown();
 const cnt=k=>rows.filter(r=>!r.saved&&ciStatus(r)[0]===k).length;
 content.innerHTML=shellHero('Importar certificados antigos','Envie de uma vez os PDFs ou fotos dos certificados que já existem. O sistema lê cada arquivo e reconhece colaborador, treinamento, data, validade, carga horária, empresa e instrutor. Você confere a tabela e só então importa.','RH')+
 `<section class="panel"><div class="ci-drop" id="ci-drop"><b>Arraste os certificados aqui</b><span>ou</span><label class="primary-button ci-pick">Escolher arquivos<input type="file" id="ci-files" accept="application/pdf,.pdf,image/jpeg,image/png,image/webp" multiple hidden ${ciS.busy?'disabled':''}></label><small>PDF, JPG ou PNG · até 10 MB cada · um PDF com vários certificados (um por página) é separado sozinho</small></div>
 <label class="ci-check"><input type="checkbox" id="ci-ocr" ${ciS.ocr?'checked':''}> Ler também PDFs escaneados e fotos (OCR — mais lento, baixa o leitor de português na primeira vez)</label>
 ${ciS.log?`<p class="muted" id="ci-log">${esc(ciS.log)}</p>`:'<p class="muted" id="ci-log"></p>'}</section>
 ${rows.length?`<section class="panel"><div class="ci-head"><h3>${rows.length} certificado(s) lido(s)</h3><div class="ci-sum">${ciBadge('ok',cnt('ok')+' pronto(s)')}${ciBadge('warn',cnt('warn')+' para conferir')}${ciBadge('bad',cnt('bad')+' incompleto(s)')}${ciBadge('dup',cnt('dup')+' já cadastrado(s)')}</div></div>
 <p class="muted">Corrija direto na tabela. Linhas amarelas: o sistema não teve certeza (nome parecido com outro, empresa ou validade não encontradas). "Validade" vazia = certificado sem validade. Passe o mouse em <b>ⓘ</b> para ver de onde veio a validade.</p>
 <datalist id="ci-tr-list">${known.map(k=>`<option value="${esc(k.name)}">`).join('')}${CI_TRAININGS.map(x=>`<option value="${esc(x[1])}">`).join('')}</datalist>
 <div class="table-scroll v26-scroll"><table class="data-table ci-table"><thead><tr><th><input type="checkbox" id="ci-all" ${sel.length&&sel.length===rows.filter(r=>!r.saved).length?'checked':''} aria-label="Marcar todos"></th><th>Arquivo</th><th>Colaborador</th><th>Treinamento</th><th>Data</th><th>Validade até</th><th>Carga (h)</th><th>Empresa que ministrou</th><th>Instrutor</th><th>Situação</th><th></th></tr></thead><tbody>
 ${rows.map((r,i)=>{const [k,t]=ciStatus(r);const dis=r.saved?'disabled':'';return `<tr class="ci-row-${k}" data-ci-row="${i}">
  <td><input type="checkbox" data-ci="sel" ${r.sel&&!r.saved?'checked':''} ${dis}></td>
  <td class="ci-file"><span title="${esc(r.file.name)}">${esc(r.file.name)}</span>${r.page?`<small>página ${r.page}${r.ocr?' · OCR':''}</small>`:r.ocr?'<small>OCR</small>':''}</td>
  <td><select data-ci="empId" ${dis}><option value="">— escolha —</option>${emps.map(e=>`<option value="${esc(e._id)}" ${r.empId===e._id?'selected':''}>${esc(rhEmpLabel(e))}${['Inativo','Desligado'].includes(e.Situação)?' (inativo)':''}</option>`).join('')}</select>${!r.empId&&r.nomeLido?`<small class="ci-hint">lido: ${esc(r.nomeLido)} — não está no cadastro</small>`:r.empId&&r.score&&r.score<100?`<small class="ci-hint">${r.ambiguous?'nome parecido com outro colaborador':'reconhecido pelo nome'} (${r.score}%)</small>`:''}</td>
  <td><input data-ci="treinamento" list="ci-tr-list" value="${esc(r.treinamento)}" ${dis}></td>
  <td><input type="date" data-ci="data" value="${esc(r.data)}" ${dis}></td>
  <td class="v25-nw"><input type="date" data-ci="validade" value="${esc(r.validade)}" ${dis}> <span class="ci-i" title="${esc(r.valSrc==='documento'?'Validade escrita no certificado':r.valSrc==='NR'?'Calculada pela reciclagem da NR — confira':r.valSrc==='cadastro'?'Calculada pela validade do treinamento cadastrado':r.valSrc==='manual'?'Digitada por você':'Validade não encontrada')}">ⓘ</span></td>
  <td><input type="number" min="0" step="0.5" data-ci="carga" value="${esc(r.carga)}" class="ci-num" ${dis}></td>
  <td><input data-ci="empresa" value="${esc(r.empresa)}" ${dis}>${r.cnpj?`<small class="ci-hint">CNPJ ${esc(r.cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,'$1.$2.$3/$4-$5'))}</small>`:''}</td>
  <td><input data-ci="instrutor" value="${esc(r.instrutor)}" ${dis}></td>
  <td>${ciBadge(k==='dup'?'dup':k,t)}</td>
  <td class="v25-nw"><button type="button" class="table-action" data-ci-act="view" data-i="${i}">Ver</button>${r.saved?'':`<button type="button" class="table-action" data-ci-act="del" data-i="${i}">Tirar</button>`}</td></tr>`;}).join('')}</tbody></table></div>
 <div class="v231-toolbar ci-foot"><button type="button" class="primary-button" data-ci-act="save" ${sel.length&&!ciS.busy?'':'disabled'}>Importar ${sel.length} certificado(s)</button><button type="button" class="secondary-button" data-ci-act="clear" ${ciS.busy?'disabled':''}>Limpar a lista</button><button type="button" class="secondary-button" data-rh="go" data-page="Certificados">Ver todos os certificados</button></div></section>`:''}`;
 ciBindDrop();}

function ciBindDrop(){const d=document.getElementById('ci-drop');if(!d)return;
 ['dragenter','dragover'].forEach(ev=>d.addEventListener(ev,e=>{e.preventDefault();d.classList.add('over');}));
 ['dragleave','drop'].forEach(ev=>d.addEventListener(ev,e=>{e.preventDefault();d.classList.remove('over');}));
 d.addEventListener('drop',e=>ciAddFiles([...(e.dataTransfer?.files||[])]));}

async function ciAddFiles(files){if(ciS.busy||!files.length)return;files=files.filter(f=>/pdf|image\//.test(f.type)||/\.(pdf|jpe?g|png|webp)$/i.test(f.name));if(!files.length)return notify('Envie PDF, JPG ou PNG.',true);
 const big=files.filter(f=>f.size>10*1024*1024);if(big.length){notify(`${big.length} arquivo(s) maiores que 10 MB foram ignorados.`,true);files=files.filter(f=>f.size<=10*1024*1024);}
 ciS.busy=true;const ctx={emps:ciAllEmps(),known:ciKnown(),farm:sessionUser?.farmName||''};let n=0,added=0;
 const log=s=>{ciS.log=s;const el=document.getElementById('ci-log');if(el)el.textContent=s;};
 render();
 for(const file of files){n++;const pre=`Lendo ${n}/${files.length}: ${file.name}`;log(pre);
  try{const pages=await ciReadFile(file,ciS.ocr,s=>log(`${pre} — ${s}`));
   const parsed=pages.map(p=>({...ciParse(p.text,ctx),text:p.text,page:p.n,ocr:p.ocr}));
   /* PDF com um certificado por página: separa quando 2+ páginas reconhecem colaboradores diferentes */
   const strong=parsed.filter(p=>p.empId&&p.score>=70);const multi=pages.length>1&&new Set(strong.map(p=>p.empId)).size>=2;
   const list=multi?parsed.filter(p=>p.text.replace(/\s/g,'').length>30):[ciParse(pages.map(p=>p.text).join('\n'),ctx)];
   if(!multi)Object.assign(list[0],{text:pages.map(p=>p.text).join('\n\n— página —\n\n'),page:0,ocr:pages.some(p=>p.ocr)});
   for(const r of list){const row={...r,file,sel:true};if(!row.text.replace(/\s/g,'').length){row.err=ciS.ocr?'Não foi possível ler texto neste arquivo.':'Arquivo sem texto (escaneado ou foto). Marque a opção de OCR e envie de novo.';}
    row.sel=!row.err&&ciStatus(row)[0]!=='dup';ciS.rows.push(row);added++;}}
  catch(e){ciS.rows.push({file,err:e.message||'Falha na leitura',text:'',sel:false,empId:'',treinamento:'',data:'',validade:'',carga:'',empresa:'',instrutor:'',score:0});added++;}}
 ciS.busy=false;ciS.log=`${files.length} arquivo(s) lido(s), ${added} certificado(s) na tabela. Confira e clique em "Importar".`;render();}

function ciRowView(i){const r=ciS.rows[i];if(!r)return;const url=URL.createObjectURL(r.file);
 rhModal('ci-view',r.file.name+(r.page?` — página ${r.page}`:''),`<div class="ci-view"><div>${/pdf/i.test(r.file.type)||/\.pdf$/i.test(r.file.name)?`<iframe src="${url}#page=${r.page||1}" title="Certificado"></iframe>`:`<img src="${url}" alt="Certificado">`}</div><div><h3>Texto lido</h3><pre class="v26-preview ci-text">${esc(r.err||r.text||'(vazio)')}</pre></div></div>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="ci-view">Fechar</button>`,true);
 setTimeout(()=>URL.revokeObjectURL(url),120000);}

async function ciSave(btn){const rows=ciS.rows.filter(r=>r.sel&&!r.saved);const bad=rows.filter(r=>!r.empId||!r.treinamento||!r.data);
 if(bad.length)return notify(`${bad.length} linha(s) marcada(s) sem colaborador, treinamento ou data. Complete ou desmarque.`,true);
 const dups=rows.filter(ciDup);if(dups.length&&!confirm(`${dups.length} certificado(s) já existem com o mesmo colaborador, treinamento e data. Importar mesmo assim?`))return;
 ciS.busy=true;btn.disabled=true;const up=new Map();let ok=0,noR2=false;const fails=[];
 for(const r of rows){btn.textContent=`Importando ${ok+fails.length+1}/${rows.length}...`;
  try{let a=up.get(r.file);if(a===undefined){try{a=await rhUpload(r.file,'certificados');}catch(e){if(/R2/.test(e.message)){noR2=true;a=null;}else throw e;}up.set(r.file,a);}
   const e=rhList('Colaboradores').find(x=>x._id===r.empId)||{};const now=new Date().toISOString();
   const rec={...rhNew(),Código:rhCode(),Origem:'Importado','Treinamento ID':'','Participante ID':r.empId,Participante:e['Nome completo']||'',Matrícula:e.Matrícula||'',CPF:e.CPF||'',Telefone:e.Telefone||'',
    Treinamento:r.treinamento.trim(),'Carga horária':r.carga?Number(r.carga):'',Data:r.data,Local:'',Instrutor:(r.instrutor||'').trim(),'Empresa do instrutor':(r.empresa||'').trim(),'Empresa que ministrou':(r.empresa||'').trim(),CNPJ:r.cnpj||'',
    'Validade até':r.validade||'','Origem da validade':r.validade?(r.valSrc||'manual'):'sem validade','Emitido em':r.data,Situação:'Válido',
    Anexos:a?[{...a,name:r.file.name}]:[],Página:r.page||'','Importado em':now,'Importado por':rhUser(),'Texto lido':String(r.text||'').slice(0,3000)};
   await rhPut('Certificados',rec);r.saved=true;r.sel=false;ok++;}
  catch(e){fails.push(`${r.file.name}: ${e.message}`);}}
 ciS.busy=false;render();
 notify(`${ok} certificado(s) importado(s).${fails.length?` ${fails.length} com erro: ${fails.slice(0,3).join(' · ')}`:''}${noR2?' Atenção: o R2 não está ligado, os arquivos originais não foram guardados.':''}`,!!fails.length||noR2);}

/* ============================ Tela: Certificados ============================ */
function ciFiltered(){const q=v25N(ciL.text);const t0=rhT();return rhList('Certificados').filter(c=>c&&c.Treinamento).map(c=>({c,sit:ciSituacao(c,t0)})).filter(({c,sit})=>{
 if(ciL.st==='Ativos'&&['Cancelado','Substituído'].includes(sit))return false;if(!['Ativos','Todos'].includes(ciL.st)&&sit!==ciL.st)return false;
 if(ciL.origem==='Importados'&&c.Origem!=='Importado')return false;if(ciL.origem==='Emitidos no sistema'&&c.Origem==='Importado')return false;
 return !q||v25N([c.Participante,c.Matrícula,c.Treinamento,c['Empresa que ministrou']||c['Empresa do instrutor'],c.Instrutor,c.Código].join(' ')).includes(q);})
 .sort((a,b)=>String(a.c.Participante).localeCompare(String(b.c.Participante),'pt-BR')||String(b.c.Data).localeCompare(String(a.c.Data)));}
function ciListPage(){const all=rhList('Certificados').filter(c=>c&&c.Treinamento);const t0=rhT();const sits=all.map(c=>ciSituacao(c,t0));const n=s=>sits.filter(x=>x===s).length;const list=ciFiltered();
 content.innerHTML=shellHero('Certificados','Todos os certificados dos colaboradores: os emitidos pelo sistema e os importados. Quando há um certificado mais novo do mesmo treinamento, o antigo fica como "Substituído" e não gera aviso de vencimento.','RH')+
 `<div class="v231-toolbar"><button type="button" class="primary-button" data-rh="go" data-page="Importar certificados antigos">Importar certificados antigos</button><button type="button" class="secondary-button" data-ci-act="csv">Exportar CSV (${list.length})</button></div>
 <div class="ci-sum">${ciBadge('ok',n('Em dia')+' em dia')}${ciBadge('warn',n('Vencendo')+' vencendo em 30 dias')}${ciBadge('bad',n('Vencido')+' vencido(s)')}${ciBadge('dup',n('Sem validade')+' sem validade')}${ciBadge('dup',n('Substituído')+' substituído(s)')}</div>
 <section class="panel"><div class="v25-filter-grid"><label class="field" style="grid-column:span 2"><span>Buscar</span><input type="search" id="ci-q" value="${esc(ciL.text)}" placeholder="Colaborador, treinamento, empresa, instrutor"></label>
 ${rhF.sel('ci-st','Situação',['Ativos','Em dia','Vencendo','Vencido','Sem validade','Substituído','Cancelado','Todos'],ciL.st,{blank:false})}${rhF.sel('ci-or','Origem',['Todas','Importados','Emitidos no sistema'],ciL.origem,{blank:false})}</div>
 <div class="table-scroll v26-scroll"><table class="data-table"><thead><tr><th>Colaborador</th><th>Treinamento</th><th>Data</th><th>Validade</th><th>Carga</th><th>Empresa / instrutor</th><th>Origem</th><th>Situação</th><th>Ações</th></tr></thead><tbody>
 ${list.map(({c,sit})=>{const a=(c.Anexos||[])[0];const imp=c.Origem==='Importado';return `<tr class="${['Cancelado','Substituído'].includes(sit)?'v25-canceled':''}"><td><b>${esc(c.Participante||'')}</b><small class="rh-sub">${esc(c.Matrícula||'')}</small></td><td>${esc(c.Treinamento)}</td><td class="v25-nw">${v25BR(c.Data)}</td><td class="v25-nw">${v25BR(c['Validade até'])||'—'}</td><td>${c['Carga horária']?esc(c['Carga horária'])+' h':'—'}</td>
  <td>${esc(c['Empresa que ministrou']||c['Empresa do instrutor']||'')}<small class="rh-sub">${esc(c.Instrutor||'')}</small></td><td>${imp?'Importado':'Sistema'}</td><td>${ciBadge(CI_SIT_K[sit]||'dup',sit)}</td>
  <td class="v25-nw">${imp?(a?`<a class="table-action" href="/api/rh/files?key=${encodeURIComponent(a.key)}" target="_blank" rel="noopener">Arquivo</a>`:'<small class="muted">sem arquivo</small>'):`<a class="table-action" href="/api/public/certificado/${esc(c.Código)}/pdf" target="_blank" rel="noopener">PDF</a>`}${imp&&c.Situação!=='Cancelado'?` <button type="button" class="table-action" data-ci-act="edit" data-id="${esc(c._id)}">Editar</button> <button type="button" class="table-action" data-ci-act="cancel" data-id="${esc(c._id)}">Cancelar</button>`:''}</td></tr>`;}).join('')||`<tr><td colspan="9">${all.length?'Nenhum certificado com esses filtros.':'Nenhum certificado ainda. Use "Importar certificados antigos".'}</td></tr>`}</tbody></table></div></section>`;}

function ciEdit(id){const c=rhList('Certificados').find(x=>x._id===id);if(!c)return;const emps=ciAllEmps();
 rhModal('ci-edit','Editar certificado importado',`<form id="ci-edit-form" class="form-grid" data-id="${esc(id)}">
 ${rhF.sel('Participante ID','Colaborador',emps.map(e=>[e._id,rhEmpLabel(e)]),c['Participante ID'],{req:true,wide:true})}
 <label class="field v25-wide"><span>Treinamento *</span><input name="Treinamento" list="ci-tr-list2" value="${esc(c.Treinamento)}" required maxlength="200"></label><datalist id="ci-tr-list2">${ciKnown().map(k=>`<option value="${esc(k.name)}">`).join('')}</datalist>
 ${rhF.date('Data','Data do certificado',c.Data,{req:true})}${rhF.date('Validade até','Validade até (vazio = sem validade)',c['Validade até'])}${rhF.num('Carga horária','Carga horária (h)',c['Carga horária'],{step:'0.5'})}
 ${rhF.text('Empresa que ministrou','Empresa que ministrou',c['Empresa que ministrou']||c['Empresa do instrutor'])}${rhF.text('CNPJ','CNPJ da empresa',c.CNPJ)}${rhF.text('Instrutor','Instrutor',c.Instrutor)}</form>`,
 `<button type="button" class="secondary-button" data-v25="close" data-target="ci-edit">Cancelar</button><button type="button" class="primary-button" data-ci-act="editSave">Salvar</button>`,true);}
async function ciEditSave(btn){const f=document.getElementById('ci-edit-form');if(!f.reportValidity())return;const c=rhList('Certificados').find(x=>x._id===f.dataset.id);if(!c)return;const v=rhFormVals(f);const e=rhList('Colaboradores').find(x=>x._id===v['Participante ID'])||{};
 const rec={...c,...v,Participante:e['Nome completo']||c.Participante,Matrícula:e.Matrícula||'',CPF:e.CPF||'',Telefone:e.Telefone||'','Carga horária':v['Carga horária']?Number(v['Carga horária']):'','Empresa do instrutor':v['Empresa que ministrou'],CNPJ:rhDigits(v.CNPJ),'Emitido em':v.Data,'Origem da validade':v['Validade até']?(v['Validade até']===c['Validade até']?c['Origem da validade']:'manual'):'sem validade',_updated:new Date().toISOString(),'Alterado por':rhUser()};
 btn.disabled=true;try{await rhPut('Certificados',rec);rhClose('ci-edit');render();notify('Certificado atualizado.');}catch(err){btn.disabled=false;notify(err.message,true);}}
async function ciCancel(id){const c=rhList('Certificados').find(x=>x._id===id);if(!c||!confirm(`Cancelar o certificado "${c.Treinamento}" de ${c.Participante}? Ele sai dos avisos, mas fica no histórico.`))return;
 await rhPut('Certificados',{...c,Situação:'Cancelado','Cancelado em':new Date().toISOString(),'Cancelado por':rhUser(),_updated:new Date().toISOString()});render();notify('Certificado cancelado.');}
function ciCsv(){const rows=ciFiltered();v25Download(v26Csv([['Matrícula','Colaborador','Treinamento','Data','Validade até','Carga horária','Empresa que ministrou','CNPJ','Instrutor','Origem','Situação','Código'],...rows.map(({c,sit})=>[c.Matrícula||'',c.Participante||'',c.Treinamento,v25BR(c.Data),v25BR(c['Validade até']),c['Carga horária']||'',c['Empresa que ministrou']||c['Empresa do instrutor']||'',c.CNPJ||'',c.Instrutor||'',c.Origem==='Importado'?'Importado':'Sistema',sit,c.Código||''])]),'Certificados.csv');}

/* ============================ Eventos ============================ */
document.addEventListener('click',async e=>{const b=e.target.closest('[data-ci-act]');if(!b)return;e.stopImmediatePropagation();const i=Number(b.dataset.i);try{switch(b.dataset.ciAct){
 case 'view':ciRowView(i);break;case 'del':ciS.rows.splice(i,1);render();break;
 case 'clear':if(!ciS.rows.some(r=>!r.saved)||confirm('Limpar a lista? O que não foi importado será descartado.')){ciS.rows=[];ciS.log='';render();}break;
 case 'save':await ciSave(b);break;case 'csv':ciCsv();break;case 'edit':ciEdit(b.dataset.id);break;case 'editSave':await ciEditSave(b);break;case 'cancel':await ciCancel(b.dataset.id);break;}}
 catch(err){notify(err.message,true);}},true);
document.addEventListener('change',e=>{const t=e.target;
 if(t.id==='ci-files'){ciAddFiles([...t.files]);t.value='';return;}
 if(t.id==='ci-ocr'){ciS.ocr=t.checked;return;}
 if(t.id==='ci-all'){ciS.rows.forEach(r=>{if(!r.saved&&!r.err)r.sel=t.checked;});render();return;}
 if(t.name==='ci-st'){ciL.st=t.value;render();return;}if(t.name==='ci-or'){ciL.origem=t.value;render();return;}
 const k=t.dataset?.ci;if(!k)return;const tr=t.closest('[data-ci-row]');const r=ciS.rows[Number(tr?.dataset.ciRow)];if(!r)return;
 if(k==='sel'){r.sel=t.checked;}else{r[k]=t.value.trim();if(k==='empId'){r.score=r.empId?100:0;r.ambiguous=false;}
  if(k==='validade')r.valSrc=r.validade?'manual':'sem';
  if((k==='data'||k==='treinamento')&&!['documento','manual','sem'].includes(r.valSrc)){const m=ciMonthsFor(r.treinamento);r.validade=m&&r.data?rhAddMonths(r.data,m):'';r.valSrc=r.validade?'NR':'';const v=tr.querySelector('[data-ci="validade"]');if(v)v.value=r.validade;}
  if(k==='empId'){const h=t.parentElement.querySelector('.ci-hint');if(h)h.remove();}}
 ciRefresh(tr,r);},true);
/* atualiza só a linha e o rodapé, sem redesenhar a tabela (não perde o cursor) */
function ciRefresh(tr,r){const [k,t]=ciStatus(r);tr.className='ci-row-'+k;const cells=tr.children;cells[cells.length-2].innerHTML=ciBadge(k,t);
 const sel=ciS.rows.filter(x=>x.sel&&!x.saved).length;const btn=document.querySelector('[data-ci-act="save"]');if(btn){btn.textContent=`Importar ${sel} certificado(s)`;btn.disabled=!sel||ciS.busy;}
 const sum=document.querySelector('.ci-head .ci-sum');if(sum){const cnt=q=>ciS.rows.filter(x=>!x.saved&&ciStatus(x)[0]===q).length;sum.innerHTML=ciBadge('ok',cnt('ok')+' pronto(s)')+ciBadge('warn',cnt('warn')+' para conferir')+ciBadge('bad',cnt('bad')+' incompleto(s)')+ciBadge('dup',cnt('dup')+' já cadastrado(s)');}}
document.addEventListener('input',e=>{if(e.target.id!=='ci-q')return;ciL.text=e.target.value;clearTimeout(ciL.tm);ciL.tm=setTimeout(()=>{const pos=e.target.selectionStart;render();const q=document.getElementById('ci-q');if(q){q.focus();q.setSelectionRange(pos,pos);}},300);});
window.addEventListener('beforeunload',e=>{if(ciS.busy||ciS.rows.some(r=>r.sel&&!r.saved)){e.preventDefault();e.returnValue='';}});

/* ============================ Estilos ============================ */
document.head.insertAdjacentHTML('beforeend',`<style>
.ci-drop{border:2px dashed #9cc4ac;border-radius:14px;padding:26px;text-align:center;display:flex;flex-direction:column;gap:8px;align-items:center;background:#f6fbf7}
.ci-drop.over{background:#e3f3e8;border-color:#1a7f45}.ci-pick{cursor:pointer}.ci-drop small{color:#5d7566}
.ci-check{display:flex;gap:8px;align-items:center;margin:12px 0 4px}
.ci-head{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px}.ci-sum{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 12px}
.ci-badge{display:inline-block;padding:3px 9px;border-radius:999px;font-size:12px;font-weight:700;white-space:nowrap}
.ci-ok{background:#e1f5e7;color:#0f6b38}.ci-warn{background:#fff3cd;color:#7a5600}.ci-bad{background:#fde4e4;color:#9b1c1c}.ci-dup{background:#e8ecf0;color:#4a5866}
.ci-table input,.ci-table select{min-width:120px;width:100%;padding:5px 6px;font-size:13px}.ci-table input[type=date]{min-width:130px}.ci-table .ci-num{min-width:64px;width:70px}
.ci-table td{vertical-align:top}.ci-row-warn{background:#fffaf0}.ci-row-bad{background:#fff5f5}.ci-row-dup{opacity:.75}
.ci-file span{display:block;max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px}.ci-file small,.ci-hint{display:block;color:#6b7f73;font-size:11px;margin-top:2px}
.ci-i{cursor:help;color:#1a7f45}.ci-foot{margin-top:14px}
.ci-view{display:grid;grid-template-columns:1.3fr 1fr;gap:14px}.ci-view iframe,.ci-view img{width:100%;height:65vh;border:1px solid #d6e2da;border-radius:8px;object-fit:contain;background:#fff}
.ci-text{max-height:65vh;overflow:auto;white-space:pre-wrap;font-size:12px}
@media(max-width:800px){.ci-view{grid-template-columns:1fr}.ci-view iframe,.ci-view img{height:45vh}}
</style>`);
