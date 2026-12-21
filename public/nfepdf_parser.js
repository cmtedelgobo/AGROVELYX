/* AGROVELYX 3.0.3 — Leitor de DANFE (NF-e em PDF)
   Recebe o texto da nota (do PDF com texto ou do OCR de PDF escaneado) e devolve os campos,
   no mesmo formato da leitura do XML: cabeçalho, itens e duplicatas.
   Tudo é conferido: dígito verificador da chave, CPF/CNPJ, soma dos itens, quantidade × valor
   unitário, soma das parcelas e mês da emissão contra a chave. */
'use strict';
const nfpU=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
const nfpDig=s=>String(s??'').replace(/\D/g,'');
const NFP_MONEY_RE=/\d{1,3}(?:\.\d{3})+,\d{2,4}|\d+,\d{2,4}/g;
const NFP_DATE_RE=/(\d{2})\s?\/\s?(\d{2})\s?\/\s?(\d{4})/g;
const NFP_DOC_RE=/\d{2}[.,]?\d{3}[.,]?\d{3}\s?\/\s?\d{4}\s?-\s?\d{2}|\d{3}[.,]\d{3}[.,]\d{3}\s?-\s?\d{2}/;
function nfpNum(s){if(typeof s==='number')return s;const t=String(s??'').replace(/\s/g,'');if(!t)return null;const n=Number(t.replace(/\./g,'').replace(',','.'));return Number.isFinite(n)?n:null;}
const nfpR2=n=>Math.round(n*100)/100;
const nfpNear=(a,b,tol)=>a!=null&&b!=null&&Math.abs(a-b)<=(tol??Math.max(0.05,Math.abs(b)*0.002));
function nfpKeyOk(k){if(!/^\d{44}$/.test(k))return false;let s=0,w=2;for(let i=42;i>=0;i--){s+=Number(k[i])*w;w=w===9?2:w+1;}const r=s%11;return (r<2?0:11-r)===Number(k[43]);}
function nfpCpfOk(c){c=nfpDig(c);if(c.length!==11||/^(\d)\1+$/.test(c))return false;for(const t of [9,10]){let s=0;for(let i=0;i<t;i++)s+=Number(c[i])*(t+1-i);const d=(s*10)%11%10;if(d!==Number(c[t]))return false;}return true;}
function nfpCnpjOk(c){c=nfpDig(c);if(c.length!==14||/^(\d)\1+$/.test(c))return false;const calc=n=>{const w=n===12?[5,4,3,2,9,8,7,6,5,4,3,2]:[6,5,4,3,2,9,8,7,6,5,4,3,2];let s=0;for(let i=0;i<n;i++)s+=Number(c[i])*w[i];const r=s%11;return r<2?0:11-r;};return calc(12)===Number(c[12])&&calc(13)===Number(c[13]);}
function nfpFmtDoc(d){d=nfpDig(d);return d.length===14?d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,'$1.$2.$3/$4-$5'):d.length===11?d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/,'$1.$2.$3-$4'):d;}
function nfpIso(d,m,y){const D=Number(d),M=Number(m),Y=Number(y);if(!(D>=1&&D<=31&&M>=1&&M<=12&&Y>=2000&&Y<=2100))return '';return `${y}-${m}-${d}`;}
function nfpDates(s){const out=[];for(const m of String(s).matchAll(NFP_DATE_RE)){const iso=nfpIso(m[1],m[2],m[3]);if(iso)out.push(iso);}return out;}
function nfpMoney(s){return (String(s).match(NFP_MONEY_RE)||[]).map(nfpNum);}
/* chave: junta os grupos de 4 dígitos e confere o dígito verificador */
function nfpFindKeys(lines){const out=[];const scan=t=>{const c=t.replace(/(\d)[ .]+(?=\d)/g,'$1');for(const m of c.matchAll(/\d{44}/g))out.push(m[0]);};
 for(const l of lines)scan(l);
 for(let i=0;i<lines.length-1;i++){const a=nfpDig(lines[i]),b=nfpDig(lines[i+1]);if(a.length>=20&&a.length<44&&a.length+b.length>=44)scan(a+b);}
 const fix=t=>t.replace(/[Oo]/g,'0').replace(/[Il|!]/g,'1').replace(/S/g,'5').replace(/B/g,'8');
 if(!out.some(nfpKeyOk))for(const l of lines)if((l.match(/\d/g)||[]).length>=30)scan(fix(l));
 return [...new Set(out)];}
function nfpKeyInfo(k){const d=k.slice(6,20);const cpf=d.startsWith('000')&&nfpCpfOk(d.slice(3));return {uf:k.slice(0,2),ym:`20${k.slice(2,4)}-${k.slice(4,6)}`,doc:cpf?d.slice(3):d,model:k.slice(20,22),series:String(Number(k.slice(22,25))),number:String(Number(k.slice(25,34)))};}
/* nome em maiúsculas mais longo da linha (DANFE escreve razão social em maiúsculas) */
function nfpUpperRun(line){const toks=String(line).replace(/([A-Z])!(?=[A-Z\s]|$)/g,'$1I').split(/\s+/);let best=[],cur=[];
 for(const t of toks){if(/^[A-ZÀ-Ú0-9&.,'\-\/]+$/.test(t)&&/[A-ZÀ-Ú]/.test(t)||(cur.length&&/^(E|DE|DA|DO|DOS|DAS|&|-)$/.test(t))){cur.push(t);}else{if(cur.length>best.length)best=cur;cur=[];}}
 if(cur.length>best.length)best=cur;while(best.length&&/^(E|DE|DA|DO|DOS|DAS|&|-)$/.test(best[best.length-1]))best.pop();return best.join(' ');}
/* modalidade do frete (campo modFrete da NF-e) */
const NFP_FRETE={'0':'CIF — por conta do emitente','1':'FOB — por conta do destinatário','2':'Terceiros','3':'CIF — próprio remetente','4':'FOB — próprio destinatário','9':'Sem frete'};
const NFP_LABELS=/DOCUMENTO AUXILIAR|NOTA FISCAL|DANFE|ENTRADA|SAIDA|CHAVE DE ACESSO|N[º°O]\.?\s*\d|SERIE|FOLHA|CONSULTA|PROTOCOLO|NATUREZA|INSCRICAO|IDENTIFICACAO|RECEBIMENTO|ASSINATURA/;
function nfpCleanName(s){return String(s??'').replace(/^[^A-Za-zÀ-ú0-9]+/,'').replace(/[^A-Za-zÀ-ú0-9.)]+$/,'').replace(/\s+/g,' ').trim();}
function nfpBest(cands){const g=new Map();for(const c of cands){if(c.v===''||c.v==null)continue;const k=typeof c.v==='number'?c.v.toFixed(2):String(c.v);const x=g.get(k)||{v:c.v,w:0,src:[]};x.w+=c.w;x.src.push(c.s);g.set(k,x);}return [...g.values()].sort((a,b)=>b.w-a.w)[0]||null;}

/* linha de item: código, descrição, NCM, CST, CFOP, unidade, quantidade, unitário, total.
   Tolera leitura imperfeita do OCR: acha quantidade × unitário = total entre os números da linha. */
function nfpItemLine(raw){const c=String(raw).replace(/[|\]\[)(}{]/g,' ').replace(/\s+/g,' ').trim();if(/CODIGO|DESCRICAO DO PRODUTO/.test(nfpU(c)))return null;
 const mm=[...c.matchAll(NFP_MONEY_RE)];if(mm.length<2)return null;const nums=mm.map(m=>nfpNum(m[0]));
 const pre=c.slice(0,mm[0].index).trim().split(' ').filter(Boolean);if(pre.length<2)return null;
 let unit='',cfop='',ncm='',code='';
 if(/^[A-Za-z]{1,6}\d?\.?$/.test(pre[pre.length-1])&&pre.length>2)unit=pre.pop().replace('.','').toUpperCase();
 const toks=[...pre];if(toks.length>1&&/\d/.test(toks[0])&&!/[A-Za-z]{3}/.test(toks[0]))code=toks.shift();
 const words=[];let k=0;for(;k<toks.length;k++){const t=toks[k],d=nfpDig(t).length;if(words.length&&(d/t.length>0.4||/^\d/.test(t)&&t.length>=3))break;words.push(t);}
 for(const t of toks.slice(k)){const d=nfpDig(t);if(!cfop&&/^[1-7]\d{3}$/.test(t))cfop=t;else if(!ncm&&d.length===8)ncm=d;}
 const desc=nfpCleanName(words.join(' '));if(!/[A-Za-zÀ-ú]{3}/.test(desc))return null;
 const qty=nums[0];if(!(qty>0))return null;let vu=null,vt=null,calc=false;
 for(let i=1;i<nums.length&&vt==null;i++)for(let k=i+1;k<nums.length;k++)if(nums[i]>0&&nfpNear(nums[k],qty*nums[i],Math.max(0.05,qty*nums[i]*0.003))){vu=nums[i];vt=nums[k];break;}
 if(vt==null){vt=nums[1];vu=Math.round(vt/qty*10000)/10000;calc=true;}
 return {productCode:code,description:desc,ncm,cfop,unit,quantity:qty,unitValue:vu,totalValue:vt,batch:'',expiry:'',calc};}
/* maior pedaço em comum (para comparar o nome do cabeçalho com o do canhoto) */
function nfpCommon(a,b){a=nfpU(a).replace(/[^A-Z0-9]/g,'');b=nfpU(b).replace(/[^A-Z0-9]/g,'');let best=0;const prev=new Array(b.length+1).fill(0);for(let i=1;i<=a.length;i++){let diag=0;for(let j=1;j<=b.length;j++){const t=prev[j];prev[j]=a[i-1]===b[j-1]?diag+1:0;if(prev[j]>best)best=prev[j];diag=t;}}return a.length?best/a.length:0;}

function nfpParse(text,opts={}){
 const L=String(text||'').split(/\r?\n/).map(l=>l.replace(/\s+/g,' ').trim()).filter(Boolean);const U=L.map(nfpU);
 const find=(re,from=0,to=L.length)=>{for(let i=from;i<Math.min(to,L.length);i++)if(re.test(U[i]))return i;return -1;};
 const warns=[],checks={};
 /* ---- chave de acesso ---- */
 const keys=nfpFindKeys(L);let key='';const bk=nfpDig(opts.barcode||'');
 if(nfpKeyOk(bk))key=bk;else key=keys.find(nfpKeyOk)||'';
 checks.key=!!key;checks.keyFrom=key?(key===bk?'código de barras':'texto'):'';
 if(!key){if(keys.length)warns.push('chave de acesso lida com erro — confira');else warns.push('chave de acesso não encontrada');}
 const ki=key?nfpKeyInfo(key):null;
 /* ---- número e série ---- */
 let number=ki?.number||'',series=ki?.series||'';
 if(!number){const m=U.join('\n').match(/N[º°O]\.?\s*:?\s*(\d{3}[.\s]?\d{3}[.\s]?\d{3}|\d{1,9})\b/);if(m)number=String(Number(nfpDig(m[1])));}
 if(!series){const m=U.join('\n').match(/SERIE\s*:?\s*(\d{1,3})\b/);if(m)series=String(Number(m[1]));}
 /* ---- emitente ---- */
 const emitDoc=ki?.doc||'';const emitNames=[];
 const head=L.slice(0,5).join(' ');const cm=head.match(/\bde\s+(.+?)\s+os\s+(?:produtos|servi)/i);if(cm){const n=nfpCleanName(cm[1]);if(n.length>=4&&!/[a-z]{3}/.test(n))emitNames.push({v:n,w:2,s:'canhoto'});}
 const dI=find(/\bDANFE\b/);if(dI>=0)for(let j=Math.max(0,dI-2);j<=dI+3&&j<L.length;j++){if(j===dI)continue;const r=nfpUpperRun(L[j]);if(r.split(' ').length>=2&&r.length>=6&&!NFP_LABELS.test(nfpU(r)))emitNames.push({v:r,w:3,s:'cabeçalho'});}
 if(dI>=0){const r=nfpUpperRun(L[dI].replace(/DANFE/i,' '));if(r.split(' ').length>=2&&r.length>=6&&!NFP_LABELS.test(nfpU(r)))emitNames.push({v:r,w:3,s:'cabeçalho'});}
 /* mesma razão social nas duas leituras pesa mais */
 const sq=s=>nfpU(s).replace(/[^A-Z0-9]/g,'');for(const a of emitNames)for(const b of emitNames)if(a!==b&&a.s!==b.s&&sq(a.v)===sq(b.v))a.w+=2;
 const can=L.slice(0,2).join(' ');for(const a of emitNames){if(a.s==='canhoto')continue;const r=nfpCommon(a.v,can);a.w+=r>=0.7?4:r>=0.45?2:-2;}
 emitNames.sort((a,b)=>b.w-a.w);const supplierName=emitNames[0]?.v||'';
 /* ---- destinatário ---- */
 let destName='',destDoc='';const destDates=[];
 const rI=find(/DESTINATARIO\s*\/?\s*REMETENTE/);
 if(rI>=0)for(let j=rI+1;j<=rI+4&&j<L.length;j++){if(/RAZAO SOCIAL|ENDERECO/.test(U[j])&&!NFP_DOC_RE.test(L[j]))continue;const m=L[j].match(NFP_DOC_RE);if(m){destName=nfpCleanName(L[j].slice(0,m.index));destDoc=nfpDig(m[0]);destDates.push(...nfpDates(L[j].slice(m.index+m[0].length)));break;}}
 if(!destName){const m=head.match(/Destinat[áa]rio\s*:?\s*(.+?)\s+-\s/i);if(m)destName=nfpCleanName(m[1]);}
 if(destDoc&&!(nfpCpfOk(destDoc)||nfpCnpjOk(destDoc)))warns.push('CPF/CNPJ do destinatário não confere');
 /* ---- data de emissão ---- */
 const dc=[];destDates.forEach(d=>dc.push({v:d,w:3,s:'destinatário'}));
 const eI=find(/DATA DA EMISSAO|DATA DE EMISSAO/);if(eI>=0)for(let j=eI;j<=eI+2&&j<L.length;j++){const d=nfpDates(L[j]);if(d.length){dc.push({v:d[0],w:2,s:'campo emissão'});break;}}
 const em=nfpU(head).match(/EMISSAO\s*[:;.]?\s*(\d{2})\s?\/\s?(\d{2})\s?\/\s?(\d{4})/);if(em){const iso=nfpIso(em[1],em[2],em[3]);if(iso)dc.push({v:iso,w:2,s:'canhoto'});}
 const pI=find(/PROTOCOLO DE AUTORIZACAO/);if(pI>=0&&L[pI+1]){const d=nfpDates(L[pI+1]);if(d.length)dc.push({v:d[d.length-1],w:1,s:'protocolo'});}
 const dcOk=ki?dc.filter(c=>c.v.slice(0,7)===ki.ym):dc;if(ki&&dc.length&&!dcOk.length)warns.push('data de emissão não bate com o mês da chave');
 const issueDate=nfpBest(dcOk.length?dcOk:dc)?.v||'';checks.date=!!issueDate;
 /* ---- natureza da operação ---- */
 let nature='';const nI=find(/NATUREZA DA OPERACAO/);if(nI>=0&&L[nI+1])nature=L[nI+1].replace(/\s*\d{15}.*$/,'').trim();
 /* ---- itens ---- */
 const items=[];const sI=find(/DADOS DOS? PRODUTOS|DADOS DO PRODUTO/);const sE=sI>=0?find(/CALCULO DO ISSQN|DADOS ADICIONAIS|INFORMACOES COMPLEMENTARES/,sI+1):-1;
 if(sI>=0)for(let j=sI+1;j<(sE>0?sE:L.length);j++){const it=nfpItemLine(L[j]);if(it){it.itemNumber=items.length+1;if(it.calc)warns.push(`item ${it.itemNumber}: valor unitário calculado (total ÷ quantidade)`);delete it.calc;items.push(it);}}
 if(!items.length)warns.push('itens da nota não reconhecidos');if(items.some(x=>!x.unit))warns.push('unidade do produto não lida');
 const itemsSum=items.length?nfpR2(items.reduce((a,x)=>a+x.totalValue,0)):null;
 /* ---- duplicatas ---- */
 const dups=[];const fI=find(/DUPLICATA|^FATURA/);const fE=fI>=0?find(/CALCULO DO IMPOSTO/,fI+1):-1;
 if(fI>=0&&fE>fI&&fE-fI<=14){const blk=L.slice(fI+1,fE).join(' ');const ds=nfpDates(blk),vs=nfpMoney(blk).filter(v=>v>0);const ns=[...nfpU(blk).matchAll(/(?:NUMERO|N[º°O])\s*:?\s*(\d{1,3})\b/g)].map(x=>x[1]);
  ds.forEach((d,i)=>dups.push({n:ns[i]||String(i+1).padStart(3,'0'),venc:d,valor:vs[i]??null}));}
 const dupSum=dups.length&&dups.every(d=>d.valor!=null)?nfpR2(dups.reduce((a,d)=>a+d.valor,0)):null;
 /* ---- valor total ---- */
 const tc=[];const after=(re,w,s)=>{const i=find(re);if(i<0)return;const tail=U[i].slice(U[i].search(re));const last=!/VALOR|BASE DE/.test(tail.replace(re,''));for(let j=i+1;j<=i+2&&j<L.length;j++){const v=nfpMoney(L[j]);if(v.length){if(last)tc.push({v:v[v.length-1],w,s});break;}}};
 after(/VALOR TOTAL DA NOTA/,3,'total da nota');after(/VALOR TOTAL DOS PRODUTOS/,1,'total dos produtos');
 const cv=nfpU(head).match(/ALOR\s+TOTAL\s*:?\s*R\s?\$?\s*(\d{1,3}(?:\.\d{3})*,\d{2})/);if(cv)tc.push({v:nfpNum(cv[1]),w:2,s:'canhoto'});
 if(itemsSum!=null)tc.push({v:itemsSum,w:1,s:'soma dos itens'});if(dupSum!=null)tc.push({v:dupSum,w:1,s:'soma das parcelas'});
 const tb=nfpBest(tc);const totalValue=tb?tb.v:null;checks.total=!!tb&&tb.w>=3;
 if(!tb)warns.push('valor total não encontrado');else if(tb.w<3)warns.push('valor total confirmado por uma fonte só — confira');
 if(totalValue!=null&&itemsSum!=null&&!nfpNear(itemsSum,totalValue)&&!tc.some(c=>c.s==='total dos produtos'&&nfpNear(c.v,itemsSum)))warns.push('soma dos itens diferente do total (frete, desconto ou leitura)');
 if(dupSum!=null&&totalValue!=null&&!nfpNear(dupSum,totalValue))warns.push('soma das parcelas diferente do total da nota');
 /* ---- transportador, placa e peso (bloco TRANSPORTADOR / VOLUMES) ---- */
 let carrier='',plate='',netWeight=null,grossWeight=null,freightMode='';const tI=find(/TRANSPORTADOR/);
 if(tI>=0){for(let j=tI+1;j<=tI+3&&j<L.length;j++){if(/RAZAO|SOCIAL|FRETE|PLACA DO|NOME\b|ANTT/.test(U[j]))continue;const line=L[j];
   const pm=nfpU(line).replace(/[|\]\[]/g,' ').split(/\s+/).map(t=>t.replace(/-/g,'')).find(t=>/^[A-Z]{3}[0-9IOSB][A-Z0-9][0-9IOSB]{2}$/.test(t)&&/\d/.test(t));
   if(pm)plate=pm.slice(0,3)+pm.slice(3).replace(/^(.)(.)(..)$/,(m,a,b2,c)=>a.replace(/[IO]/,x=>x==='I'?'1':'0')+b2+c.replace(/I/g,'1').replace(/O/g,'0'));
   const fm=nfpU(line).match(/\b([0-49])\s*[-–]\s*(EMIT|DEST|REM|TERC|SEM|PROP|CONTA)/)||nfpU(line).match(/\b(EMITENTE|DESTINAT|REMETENTE|TERCEIRO|SEM FRETE|SEM OCORR)/);
   if(fm){const k=/^\d$/.test(fm[1])?fm[1]:{EMITENTE:'0',REMETENTE:'0',DESTINAT:'1',TERCEIRO:'2','SEM FRETE':'9','SEM OCORR':'9'}[fm[1]];freightMode=NFP_FRETE[k]||'';}
   const cut=line.search(/\s\d\s*-\s*[A-Za-z]|\s\(?\d\)?\s*(?:EMIT|DEST|REM|TERC|SEM|PROP|CONTA)/i);let nm=cut>0?line.slice(0,cut):line;if(pm){const k=nfpU(nm).indexOf(pm.slice(0,3));if(k>0)nm=nm.slice(0,k);}
   carrier=nfpCleanName(nm.replace(/[|\]]/g,' '));if(carrier&&!/[A-Za-z]{3}/.test(carrier))carrier='';break;}
  const wI=find(/PESO\s*LIQUIDO|PESO\s*BRUTO/,tI);if(wI>=0&&wI-tI<=8&&L[wI+1]){const u=U[wI];const vals=nfpMoney(L[wI+1]);const liqLast=/PESO\s*LIQUIDO\s*$/.test(u.trim())||u.lastIndexOf('LIQUIDO')>u.lastIndexOf('BRUTO');
   if(vals.length){if(liqLast)netWeight=vals[vals.length-1];if(vals.length>=2&&liqLast)grossWeight=vals[vals.length-2];}}}
 checks.items=items.length>0;
 const ok=checks.key&&checks.total&&checks.date&&checks.items&&!!(supplierName||emitDoc)&&!warns.some(w=>/não bate|diferente|não confere|com erro/.test(w));
 return {header:{accessKey:key,number,series,issueDate,supplierName,supplierDoc:emitDoc,supplierDocFormatted:nfpFmtDoc(emitDoc),destName,destDoc,totalValue,itemsCount:items.length,nature,carrier,plate,netWeight,grossWeight,freightMode},
  items,dups,checks,warns,ok,nameCandidates:emitNames.map(x=>x.v),keyCandidates:keys};}
/* duplicatas do XML (cobr/dup), para gerar contas a pagar / receber das notas em XML */
function nfpDupsFromXml(text){try{const doc=new DOMParser().parseFromString(String(text),'application/xml');return [...doc.getElementsByTagName('dup')].map(d=>({n:d.getElementsByTagName('nDup')[0]?.textContent||'',venc:(d.getElementsByTagName('dVenc')[0]?.textContent||'').slice(0,10),valor:Number(d.getElementsByTagName('vDup')[0]?.textContent)||0}));}catch{return [];}}
/* transportador, placa e peso líquido do XML */
function nfpTranspFromXml(text){try{const doc=new DOMParser().parseFromString(String(text),'application/xml');const g=(el,t)=>el?.getElementsByTagName(t)[0]?.textContent||'';const tr=doc.getElementsByTagName('transp')[0];if(!tr)return {};
 const vols=[...tr.getElementsByTagName('vol')];const pl=vols.reduce((a,v)=>a+(Number(g(v,'pesoL'))||0),0);
 return {freightMode:NFP_FRETE[g(tr,'modFrete')]||'',carrier:g(tr.getElementsByTagName('transporta')[0],'xNome'),plate:(g(tr.getElementsByTagName('veicTransp')[0],'placa')||'').toUpperCase(),netWeight:pl||null};}catch{return {};}}
if(typeof module!=='undefined')module.exports={nfpParse,nfpKeyOk,nfpCpfOk,nfpCnpjOk,nfpFindKeys,nfpKeyInfo};
