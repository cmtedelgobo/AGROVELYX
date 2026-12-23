/* AGROVELYX 3.2 — TICKET BALANÇA: ticket de pesagem do comprador (ex.: Frisia) por foto, com OCR
   Comercial › Outras receitas › botão CARREGAR TICKETS.
   1) Carregar as fotos  2) Ler → tela de conferência (cada ticket ligado a uma nota ainda sem ticket; dá para trocar)
   3) CONFIRMAR → grava nas notas  4) Imprimir / PDF / CSV / Excel do que foi confirmado.
   Lê de cada foto: número da nota fiscal, peso bruto, tara, peso líquido, placa e nº do ticket.
   Confronta com a nota lançada (número da NF → placa) e grava na receita: ticket, peso na balança (líquido),
   bruto, tara e a conferência da placa. Tudo é lido no navegador (tesseract.js, o mesmo da importação de PDF);
   a foto não sai do computador. */
'use strict';
const TKO={rows:[],stage:'pick',done:[]};
const tkoN=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
/* "28.500" "28500" "28.500,00" "28,5" (t) → kg */
function tkoNum(raw){let s=String(raw||'').replace(/[^\d.,]/g,'');if(!s)return null;
 if(s.includes('.')&&s.includes(',')){s=s.replace(/\./g,'').replace(',','.');}
 else if(s.includes(',')){const p=s.split(',');s=p[p.length-1].length===3&&p.length>1?s.replace(/,/g,''):s.replace(',','.');}
 else if(s.includes('.')){const p=s.split('.');if(p[p.length-1].length===3)s=s.replace(/\./g,'');}
 const n=Number(s);return Number.isFinite(n)?n:null;}
const tkoKgTxt=n=>n==null||!Number.isFinite(Number(n))?'—':Number(n).toLocaleString('pt-BR',{maximumFractionDigits:0})+' kg';
function tkoPlate(s){const t=tkoN(s).replace(/[^A-Z0-9]/g,'');return t.length===7?t:'';}
/* lê os campos do texto do OCR */
/* Lê os campos do texto do OCR. Feito para o ticket da Frisia (2 vias na mesma folha):
   "Observação : NF 5081234" · "Nº 0000398496" · "50.520 Kg ( Bruto )" "17.880 Kg ( Tara )" "32.640 Kg ( Liquido )" · placa ABC1D23 na coluna PLACA.
   Também aceita o formato "PESO BRUTO 43.120". Como vêm 2 vias e várias leituras, cada campo é decidido por voto,
   e os pesos preferem um trio em que bruto − tara = líquido. */
function tkoParse(text){const T=tkoN(text).replace(/[|]/g,' ');const lines=T.split(/\n+/).map(l=>l.replace(/[ \t]+/g,' ').trim()).filter(Boolean);const all=lines.join('\n');
 const vote=arr=>{const c=new Map();arr.filter(x=>x!==''&&x!=null).forEach(x=>c.set(x,(c.get(x)||0)+1));return [...c.entries()].sort((a,b)=>b[1]-a[1])[0]?.[0]??'';};
 const kgNum=s=>{const n=tkoNum(s);return n!=null&&n>=100&&n<=120000?n:null;};
 const W={bruto:[],tara:[],liquido:[]};
 /* "50.520 Kg ( Bruto )" — número antes do rótulo (OCR troca Kg por Ka/Kq/K9 e erra letras do rótulo) */
 for(const m of all.matchAll(/(\d{1,3}[.,]\d{3}|\d{4,6})\s*K[GQ9A]?\s*[(\[{]?\s*(BRU|BR[UA]T|TAR|T[AO]R|LIQ|L[IU1]Q|UQ|LQU)/g)){const n=kgNum(m[1]);if(n==null)continue;const k=m[2];W[/^B/.test(k)?'bruto':/^T/.test(k)?'tara':'liquido'].push(n);}
 /* "PESO BRUTO 43.120" — rótulo antes do número */
 const lab=(re,key)=>{for(const l of lines){const m=l.match(re);if(!m)continue;const n=(l.slice(m.index+m[0].length).match(/\d[\d.,]*/)||[])[0];const v=kgNum(n);if(v!=null)W[key].push(v);}};
 lab(/\bPESO\s*BRUTO\b|^BRUTO\b|\bPESO\s*(DE\s*)?ENTRADA\b/,'bruto');lab(/^TARA\b|\bTARA\s*[:.]|\bPESO\s*(DE\s*)?SAIDA\b/,'tara');lab(/\bPESO\s*LIQUIDO\b|^LIQUIDO\b|\bLIQUIDO\s*[:.]/,'liquido');
 const out={bruto:null,tara:null,liquido:null};
 let best=null;for(const b of new Set(W.bruto))for(const t of new Set(W.tara)){if(b<=t)continue;const l=b-t;const score=W.liquido.filter(x=>Math.abs(x-l)<=1).length;if(score&&(!best||score>best.s))best={b,t,l,s:score};}
 if(best){out.bruto=best.b;out.tara=best.t;out.liquido=best.l;}
 else{out.bruto=vote(W.bruto)||null;out.tara=vote(W.tara)||null;out.liquido=vote(W.liquido)||null;
  if(out.liquido==null&&out.bruto&&out.tara&&out.bruto>out.tara)out.liquido=out.bruto-out.tara;
  else if(out.tara==null&&out.bruto&&out.liquido&&out.bruto>out.liquido)out.tara=out.bruto-out.liquido;
  else if(out.bruto==null&&out.tara&&out.liquido)out.bruto=out.tara+out.liquido;}
 /* nota fiscal: "NF 5081234" (no campo Observação), "NF-e 477", "NOTA FISCAL: 477" — sempre na mesma linha */
 const nfs=[];for(const m of all.matchAll(/\b(?:NOTA[ \t]*FISCAL|N[ \t]?\.?[ \t]?F\.?(?:[ \t]?-?[ \t]?E)?|NFE|DOC(?:UMENTO)?\.?[ \t]*FISCAL)[ \t]*(?:N[O0º°.]*)?[ \t]*[:.#-]?[ \t]*(\d{1,3}(?:\.\d{3})+|\d[\d \t]{1,10}\d|\d)\b/g)){const d=m[1].replace(/\D/g,'').replace(/^0+/,'');if(d&&d.length<=9)nfs.push(d);}
 out.nf=vote(nfs);
 /* placa Mercosul ou antiga (OCR troca O/0, I/1, S/5, B/8) — a mais repetida (aparece 2× por via) */
 const fixL=s=>s.replace(/0/g,'O').replace(/1/g,'I').replace(/5/g,'S').replace(/8/g,'B');const fixD=s=>s.replace(/O/g,'0').replace(/[IL]/g,'1').replace(/S/g,'5').replace(/B/g,'8');
 const pls=[];for(const m of all.matchAll(/\b([A-Z][A-Z0-9]{2})[ -]?([0-9OISB][A-Z0-9][0-9OISB]{2})\b/g)){const L=fixL(m[1]),b=m[2];if(!/^[A-Z]{3}$/.test(L)||/^(KG|NF|CEP|PRO|BRU|TAR|LIQ)/.test(L))continue;
  const p=L+fixD(b[0])+(/[A-Z]/.test(b[1])&&!/[OIL]/.test(b[1])?b[1]:fixD(b[1]))+fixD(b.slice(2));if(/^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(p))pls.push(p);}
 out.placa=vote(pls);
 /* nº do ticket: "Nº 0000398496", "TICKET 4587" */
 const tks=[];for(const m of all.matchAll(/(?:\bN\s?[º°O0]|\bNUMERO|\bTICKET(?:\s*DE\s*PESAGEM)?\s*N?[º°O0.]*)\s*[:.#-]?\s*(\d{4,12})\b/g))tks.push(m[1]);
 out.ticket=vote(tks);return out;}
/* mais de uma versão da imagem: a foto de ticket costuma vir torta, com sombra ou tirada da tela (moiré) */
async function tkoCanvas(file){const bmp=await createImageBitmap(file,{imageOrientation:'from-image'}).catch(()=>createImageBitmap(file));
 const big=Math.max(bmp.width,bmp.height),sc=Math.min(2,2600/big);const W=Math.round(bmp.width*sc),H=Math.round(bmp.height*sc);
 const mk=(blur,k,off)=>{const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:true});if(blur)g.filter=`blur(${blur}px)`;g.drawImage(bmp,0,0,W,H);g.filter='none';
  const im=g.getImageData(0,0,W,H),d=im.data;let sum=0;for(let i=0;i<d.length;i+=4){const y=0.299*d[i]+0.587*d[i+1]+0.114*d[i+2];d[i]=y;sum+=y;}const mean=sum/(d.length/4);
  for(let i=0;i<d.length;i+=4){let y=(d[i]-mean)*k+off;y=y<0?0:y>255?255:y;d[i]=d[i+1]=d[i+2]=y;}g.putImageData(im,0,0);return c;};
 const out=[mk(0,1.6,150),mk(1.2,1.4,140)];bmp.close?.();return out;}
function tkoRecs(){return (typeof val==='function'?val('Outras receitas'):[]).filter(r=>r.Situação!=='Cancelado');}
const tkoNfNum=r=>String(r['Nota fiscal']||'').split('/')[0].replace(/\D/g,'').replace(/^0+/,'');
const tkoPend=r=>!(Number(r['Peso na balança (kg)'])>0);
const tkoTaken=(id,self)=>TKO.rows.some(x=>x!==self&&x.recId===id);
function tkoMatch(o,self){const recs=tkoRecs().filter(r=>!tkoTaken(r._id,self));let r=null;
 if(o.nf){const m=recs.filter(x=>tkoNfNum(x)===o.nf);r=m.find(tkoPend)||m[0]||null;}
 if(!r&&o.placa)r=recs.filter(x=>tkoPend(x)&&tkoPlate(x.Placa)===o.placa).sort((a,b)=>String(b['Data da venda']).localeCompare(String(a['Data da venda'])))[0]||null;
 return r;}
const tkoImg=f=>/^image\//.test(f.type)||/\.(jpe?g|png|webp|bmp|gif)$/i.test(f.name);
function tkoOpen(){TKO.stage='pick';TKO.rows=[];TKO.done=[];document.getElementById('tko-modal')?.remove();
 document.body.insertAdjacentHTML('beforeend',`<div class="modal-overlay" id="tko-modal"><section class="editor-modal nfp-modal" style="display:flex;flex-direction:column"><div class="modal-head"><h2>Ticket balança</h2><button type="button" class="modal-close" data-tko="close">×</button></div><div id="tko-main" style="display:flex;flex-direction:column;min-height:0;flex:1"></div></section></div>`);tkoDraw();}
function tkoAddFiles(files){files=[...files].filter(tkoImg);if(!files.length)return notify('Escolha as fotos dos tickets (JPG ou PNG).',true);
 for(const f of files)TKO.rows.push({file:f,url:URL.createObjectURL(f),st:'Aguardando',o:{},recId:''});tkoDraw();}
function tkoPick(){const i=document.createElement('input');i.type='file';i.accept='image/*';i.multiple=true;i.onchange=()=>tkoAddFiles(i.files||[]);i.click();}
async function tkoRead(){TKO.stage='check';for(const row of TKO.rows)if(row.st==='Aguardando')row.st='Lendo…';tkoDraw();
 const full=o=>o.nf&&o.liquido!=null&&o.bruto!=null&&o.tara!=null&&o.placa;
 for(const row of TKO.rows){if(row.st!=='Lendo…')continue;try{const [c1,c2]=await tkoCanvas(row.file);let txt='';let o={};
   for(const [c,psm] of [[c1,6],[c2,11],[c2,6],[c1,11]]){txt+='\n'+await nfpOcr(c,psm);o=tkoParse(txt);if(full(o))break;}
   c1.width=c1.height=c2.width=c2.height=0;row.o=o;row.text=txt;}catch(e){row.o={};row.err=e.message;}
  const r=tkoMatch(row.o,row);row.recId=r?._id||'';row.st=row.err?'Erro na leitura':r?'Pronto':'Escolha a nota';tkoDraw();}}
function tkoCmp(row){const r=tkoRecs().find(x=>x._id===row.recId);const o=row.o||{};if(!r||row.st==='Lendo…')return '';const out=[];
 if(tkoTaken(row.recId,row))out.push(`<div style="color:#b42318"><b>Atenção:</b> outro ticket também está nesta nota</div>`);
 if(!tkoPend(r))out.push(`<div class="muted">Nota já tinha peso na balança (${tkoKgTxt(r['Peso na balança (kg)'])}); confirmar substitui</div>`);
 if(o.nf&&tkoNfNum(r)&&o.nf!==tkoNfNum(r))out.push(`<div style="color:#b42318">NF lida (${esc(o.nf)}) ≠ nota escolhida (${esc(tkoNfNum(r))})</div>`);
 const nk=Number(r['Peso da nota (kg)']);if(o.liquido!=null&&nk>0){const d=o.liquido-nk,p=d/nk*100;out.push(`<div>Nota ${tkoKgTxt(nk)} → balança <b>${tkoKgTxt(o.liquido)}</b> <b style="color:${d<0?'#b42318':d>0?'#1c6b43':'inherit'}">${d>0?'+':''}${tkoKgTxt(d)} (${p>0?'+':''}${p.toLocaleString('pt-BR',{maximumFractionDigits:2})}%)</b></div>`);}
 else if(o.liquido!=null)out.push(`<div>Balança <b>${tkoKgTxt(o.liquido)}</b> <small class="muted">(nota sem peso)</small></div>`);
 if(o.bruto!=null&&o.tara!=null&&o.liquido!=null&&Math.abs(o.bruto-o.tara-o.liquido)>1)out.push(`<div style="color:#b42318">Bruto − tara (${tkoKgTxt(o.bruto-o.tara)}) ≠ líquido</div>`);
 const pn=tkoPlate(r.Placa);if(o.placa&&pn)out.push(pn===o.placa?`<div style="color:#1c6b43">Placa confere (${esc(o.placa)})</div>`:`<div style="color:#b42318">Placa: nota ${esc(pn)} × ticket ${esc(o.placa)}</div>`);
 return out.join('');}
function tkoOpts(row){const recs=tkoRecs();const lab=r=>`NF ${esc(r['Nota fiscal']||'s/n')} · ${esc(String(r['Data da venda']||'').split('-').reverse().join('/'))} · ${esc(String(r['Cliente / comprador']||'').slice(0,20))}${r.Placa?' · '+esc(r.Placa):''}`;
 const opt=r=>`<option value="${esc(r._id)}" ${r._id===row.recId?'selected':''}>${lab(r)}${tkoTaken(r._id,row)?' (já usada)':''}</option>`;
 const p=recs.filter(tkoPend),c=recs.filter(r=>!tkoPend(r));return `<option value="">— escolher a nota —</option><optgroup label="Notas sem ticket">${p.map(opt).join('')}</optgroup>${c.length?`<optgroup label="Notas que já têm ticket">${c.map(opt).join('')}</optgroup>`:''}`;}
/* verde = OCR leu tudo e amarrou na nota; laranja = faltou ler algo ou não achou a nota (conferir/editar) */
function tkoOk(row){const o=row.o||{};const r=row.recId&&tkoRecs().find(x=>x._id===row.recId);return !!(r&&!row.err&&o.nf&&o.nf===tkoNfNum(r)&&Number(o.liquido)>0&&o.placa&&!tkoTaken(row.recId,row));}
const tkoBg=row=>row.st==='Lendo…'||row.st==='Aguardando'?'':tkoOk(row)?'background:#e6f6ec':'background:#fff0dc';
function tkoMiss(row){const o=row.o||{};const m=[];if(!o.nf)m.push('NF');if(!(Number(o.liquido)>0))m.push('peso');if(!o.placa)m.push('placa');if(!row.recId)m.push('nota');return m;}
const tkoStat=row=>row.st==='Lendo…'?tkoBadge('Lendo…'):tkoOk(row)?'<span class="v24-badge v24-green">Amarrado</span>':`<span class="v24-badge v24-amber">Conferir</span><small style="display:block;color:#9a5b00">${row.recId&&!tkoMiss(row).length?'NF lida ≠ nota':'Falta: '+tkoMiss(row).join(', ')}</small>`;
const tkoBadge=st=>`<span class="${st==='Pronto'?'v24-badge v24-green':st==='Lendo…'||st==='Aguardando'?'v24-badge':'v24-badge v24-amber'}">${esc(st)}</span>`;
const tkoFoot=btns=>`<div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;padding:12px 22px 18px;border-top:1px solid #e3ece7">${btns}</div>`;
function tkoDraw(){const m=document.getElementById('tko-main');if(!m)return;
 if(TKO.stage==='pick'){m.innerHTML=`<p class="muted" style="padding:0 22px">Carregue a foto de um ou vários tickets de pesagem (ex.: os que a Frisia manda). Depois clique em <b>Ler tickets</b>: o sistema lê cada foto e monta a conferência.</p>
  <div id="tko-drop" data-tko="pick" style="margin:6px 22px;border:2px dashed #b9d3c4;border-radius:12px;padding:22px;text-align:center;cursor:pointer;background:#f7fbf8">📷 Clique para escolher ou arraste aqui as fotos dos tickets</div>
  <div style="display:flex;flex-wrap:wrap;gap:10px;padding:8px 22px;overflow:auto">${TKO.rows.map((r,i)=>`<figure style="margin:0;width:110px;position:relative"><img src="${r.url}" alt="ticket" style="width:110px;height:130px;object-fit:cover;border-radius:8px;border:1px solid #dbe7df"><button type="button" data-tko="rm" data-i="${i}" title="Tirar" style="position:absolute;top:4px;right:4px;border:0;border-radius:50%;width:24px;height:24px;background:#fff;cursor:pointer">×</button><figcaption style="font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.file.name)}</figcaption></figure>`).join('')}</div>
  ${tkoFoot(`<button type="button" class="secondary-button" data-tko="close">Cancelar</button><button type="button" class="primary-button" data-tko="read" ${TKO.rows.length?'':'disabled'}>Ler ${TKO.rows.length||''} ticket(s)</button>`)}`;
  const d=document.getElementById('tko-drop');d.ondragover=e=>{e.preventDefault();d.style.background='#e6f3eb';};d.ondragleave=()=>d.style.background='#f7fbf8';d.ondrop=e=>{e.preventDefault();tkoAddFiles(e.dataTransfer.files);};return;}
 if(TKO.stage==='check'){const busy=TKO.rows.some(r=>r.st==='Lendo…');const ok=TKO.rows.filter(r=>r.recId).length;
  m.innerHTML=`<p class="muted" style="padding:0 22px">Confira cada ticket. O sistema já escolheu a nota pelo número lido; se o OCR errou, corrija os números ou escolha outra nota na lista. Depois clique em <b>CONFIRMAR</b>.<br><span style="background:#e6f6ec;padding:1px 6px;border-radius:4px">verde</span> = leu e amarrou na nota · <span style="background:#fff0dc;padding:1px 6px;border-radius:4px">laranja</span> = o OCR não conseguiu ler tudo: confira e complete.</p>
  <div class="table-scroll nfp-scroll"><table class="data-table nfp-table agv-cards" style="min-width:0"><thead><tr><th>Foto</th><th>Lido no ticket (editável)</th><th>Nota</th><th>Confronto</th><th>Situação</th></tr></thead><tbody>${TKO.rows.map((row,i)=>{const o=row.o||{};const dis=row.st==='Lendo…'?'disabled':'';
   const inp=(k,ph,num)=>`<input ${num?'type="number" step="any" min="0"':''} placeholder="${ph}" value="${esc(o[k]??'')}" data-tko-f="${k}" data-i="${i}" style="width:100px" ${dis}>`;
   return `<tr data-tko-row="${i}" style="${tkoBg(row)}"><td><a href="${row.url}" target="_blank" rel="noopener"><img src="${row.url}" alt="ticket" style="width:96px;max-height:120px;object-fit:cover;border-radius:6px;border:1px solid #dbe7df"></a></td>
   <td><div style="display:grid;grid-template-columns:auto auto;gap:4px 8px;align-items:center;font-size:12px"><span>NF</span>${inp('nf','nº da nota')}<span>Bruto</span>${inp('bruto','kg',1)}<span>Tara</span>${inp('tara','kg',1)}<span>Líquido</span>${inp('liquido','kg',1)}<span>Placa</span>${inp('placa','ABC1D23')}<span>Ticket</span>${inp('ticket','nº')}</div></td>
   <td><select data-tko-rec="${i}" ${dis} style="max-width:260px">${tkoOpts(row)}</select></td><td style="font-size:12px;min-width:220px">${tkoCmp(row)}</td><td data-tko-st>${tkoStat(row)}${row.err?`<small style="display:block;color:#b42318">${esc(row.err)}</small>`:''}</td></tr>`;}).join('')}</tbody></table></div>
  ${tkoFoot(`<button type="button" class="secondary-button" data-tko="close">Cancelar</button><button type="button" class="primary-button" data-tko="save" ${busy||!ok?'disabled':''}>${busy?'Lendo…':`CONFIRMAR (${ok})`}</button>`)}`;return;}
 const D=TKO.done;m.innerHTML=`<p style="padding:0 22px"><b>${D.length} ticket(s) lançado(s) nas notas.</b> Imprima ou exporte a conferência:</p>
  <div class="table-scroll nfp-scroll"><table class="data-table agv-cards" style="min-width:0"><thead><tr>${TKO_H.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${D.map(r=>`<tr>${tkoRow(r).map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
  ${tkoFoot(`<button type="button" class="secondary-button" data-tko="print">🖨 Imprimir / PDF</button><button type="button" class="secondary-button" data-tko="csv">CSV</button><button type="button" class="secondary-button" data-tko="xlsx">Excel</button><button type="button" class="primary-button" data-tko="close">Concluir</button>`)}`;}
const TKO_H=['Nota fiscal','Data da venda','Cliente / comprador','Nº do ticket','Placa da nota','Placa no ticket','Placa confere','Peso da nota (kg)','Bruto (kg)','Tara (kg)','Líquido balança (kg)','Diferença (kg)','Diferença (%)'];
const tkoDt=x=>/^\d{4}-\d{2}-\d{2}/.test(String(x||''))?String(x).slice(0,10).split('-').reverse().join('/'):String(x||'');
function tkoRow(r){const nk=Number(r['Peso da nota (kg)'])||'',l=Number(r['Peso na balança (kg)'])||'',d=r['Diferença (kg)'];return [r['Nota fiscal']||'',tkoDt(r['Data da venda']),r['Cliente / comprador']||'',r['Nº do ticket']||'',r.Placa||'',r['Placa no ticket']||'',r['Placa confere']||'',nk,r['Ticket bruto (kg)']??'',r['Ticket tara (kg)']??'',l,d??'',nk&&l?Math.round((l-nk)/nk*10000)/100:''];}
function tkoCsv(){const q=v=>{const s=String(v??'');return /[;"\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};const num=v=>typeof v==='number'?String(v).replace('.',','):v;
 const txt='\ufeff'+[TKO_H,...TKO.done.map(tkoRow)].map(r=>r.map(num).map(q).join(';')).join('\r\n');v25Download(new Blob([txt],{type:'text/csv;charset=utf-8'}),'Tickets_balanca.csv');}
function tkoXlsx(){if(typeof v26Xlsx!=='function')return notify('Excel indisponível.',true);const body=TKO.done.map(r=>tkoRow(r).map(v=>({v,s:4})));
 const sheet=[...v26Head('Ticket balança — conferência',`${TKO.done.length} ticket(s) · ${new Date().toLocaleString('pt-BR')}`),TKO_H.map(h=>({v:h,s:3})),...body];
 v25Download(v26Xlsx([{name:'Tickets',xml:v25Sheet(sheet,TKO_H.map(h=>Math.max(12,h.length+3)),{freeze:6,filter:`A6:${v25Col(TKO_H.length-1)}${sheet.length}`})}]),'Tickets_balanca.xlsx');}
function tkoPrint(){const w=window.open('','_blank');if(!w)return notify('Libere as janelas (pop-up) para imprimir.',true);
 w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Ticket balança — conferência</title><style>body{font:12px Arial,sans-serif;margin:18px;color:#1d2a23}h1{font-size:17px;margin:0 0 4px}p{margin:0 0 12px;color:#55665c}table{border-collapse:collapse;width:100%}th,td{border:1px solid #c9d6ce;padding:5px 6px;text-align:left}th{background:#eef5f0}td.n{text-align:right}.neg{color:#b42318;font-weight:bold}@page{size:landscape;margin:12mm}</style></head><body><h1>Ticket balança — conferência das notas</h1><p>Stratéchne Suínos · ${TKO.done.length} ticket(s) · ${new Date().toLocaleString('pt-BR')}</p><table><thead><tr>${TKO_H.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${TKO.done.map(r=>`<tr>${tkoRow(r).map((c,i)=>`<td class="${i>=7?'n':''}${(i>=11&&Number(c)<0)||(i===6&&c==='Não')?' neg':''}">${esc(typeof c==='number'?c.toLocaleString('pt-BR'):c)}</td>`).join('')}</tr>`).join('')}</tbody></table><script>setTimeout(()=>print(),300)<\/script></body></html>`);w.document.close();}
document.addEventListener('input',e=>{const t=e.target;const k=t.dataset?.tkoF;if(!k)return;const row=TKO.rows[Number(t.dataset.i)];if(!row)return;
 row.o[k]=['bruto','tara','liquido'].includes(k)?(t.value===''?null:Number(t.value)):k==='placa'?tkoPlate(t.value)||t.value.toUpperCase():t.value.trim();
 if((k==='bruto'||k==='tara')&&row.o.bruto>0&&row.o.tara>0){row.o.liquido=row.o.bruto-row.o.tara;const l=document.querySelector(`[data-tko-f="liquido"][data-i="${t.dataset.i}"]`);if(l)l.value=row.o.liquido;}
 if(k==='nf'){const r=tkoMatch(row.o,row);if(r&&r._id!==row.recId){row.recId=r._id;row.st='Pronto';const s=document.querySelector(`[data-tko-rec="${t.dataset.i}"]`);if(s)s.value=r._id;}}
 const tr=t.closest('tr');if(tr){tr.children[3].innerHTML=tkoCmp(row);tr.style.cssText=tkoBg(row);const sc=tr.querySelector('[data-tko-st]');if(sc)sc.innerHTML=tkoStat(row);}},true);
document.addEventListener('change',e=>{const t=e.target;if(t.dataset?.tkoRec===undefined)return;const row=TKO.rows[Number(t.dataset.tkoRec)];if(!row)return;row.recId=t.value;row.st=t.value?'Pronto':'Escolha a nota';tkoDraw();},true);
document.addEventListener('click',async e=>{const b=e.target.closest('[data-tko]');if(!b)return;e.preventDefault();const a=b.dataset.tko;
 if(a==='open')return tkoOpen();if(a==='pick')return tkoPick();
 if(a==='rm'){const r=TKO.rows.splice(Number(b.dataset.i),1)[0];if(r)URL.revokeObjectURL(r.url);return tkoDraw();}
 if(a==='read')return tkoRead();if(a==='print')return tkoPrint();if(a==='csv')return tkoCsv();if(a==='xlsx')return tkoXlsx();
 if(a==='close'){TKO.rows.forEach(r=>URL.revokeObjectURL(r.url));TKO.rows=[];document.getElementById('tko-modal')?.remove();return;}
 if(a==='save'){const todo=TKO.rows.filter(r=>r.recId);if(!todo.length)return notify('Escolha a nota de pelo menos um ticket.',true);
  const ids=todo.map(r=>r.recId);if(new Set(ids).size!==ids.length)return notify('Dois tickets estão na mesma nota. Corrija antes de confirmar.',true);
  const bad=todo.find(r=>!(Number(r.o.liquido)>0));if(bad)return notify(`${bad.file.name}: informe o peso líquido.`,true);
  b.disabled=true;const done=[];try{for(const row of todo){const r=tkoRecs().find(x=>x._id===row.recId);if(!r)continue;const o=row.o;const nk=Number(r['Peso da nota (kg)']);const pn=tkoPlate(r.Placa);
    const ch={'Nº do ticket':o.ticket||r['Nº do ticket']||'(foto)','Peso na balança (kg)':Number(o.liquido),'Diferença (kg)':nk>0?Math.round((Number(o.liquido)-nk)*1000)/1000:'','Ticket bruto (kg)':o.bruto??'','Ticket tara (kg)':o.tara??'','Placa no ticket':o.placa||'','Placa confere':o.placa&&pn?(o.placa===pn?'Sim':'Não'):'','Ticket conferido em':new Date().toISOString().slice(0,16).replace('T',' '),'Ticket conferido por':(typeof sessionUser!=='undefined'&&sessionUser?.username)||''};
    if(!pn&&o.placa)ch.Placa=o.placa;await storeSpecial('Outras receitas',ch,r._id,r);done.push({...r,...ch});}
   TKO.done=done;TKO.stage='done';tkoDraw();if(typeof render==='function')render();notify(`${done.length} ticket(s) lançado(s) nas notas.`);}catch(err){notify(err.message,true);b.disabled=false;}}});
