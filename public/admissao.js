/* AGROVELYX 2.7.1 · Portal de admissão do novo funcionário
   Quem entra com o acesso de admissão (usuário primeiro.ultimo, senha = CPF) vê só esta tela:
   a lista de documentos, as instruções de como fotografar e a conferência automática da foto. */
(()=>{
'use strict';
const h=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let A=null,user=null,root=null,busy=false;
const TIPS=[['☀️','Lugar bem claro','Perto de uma janela, de dia. Não use o flash.'],['🟫','Fundo escuro e liso','Coloque o documento sobre uma mesa escura, sem nada em volta.'],['📐','Celular reto, por cima','Segure o celular paralelo ao documento, sem inclinar.'],['🔲','Documento inteiro','Os 4 cantos têm que aparecer, sem cortar nada.'],['🔍','Foco nas letras','Toque na tela em cima do documento para focar. Todas as letras e números têm que dar para ler.'],['✋','Sem dedo e sem reflexo','Não cubra nenhuma parte com o dedo. Se brilhar, mude o documento de lugar.']];
const SELFIE=[['🙂','Rosto de frente','Olhe para a câmera, sem boné, sem óculos escuros.'],['⬜','Fundo claro','Fique na frente de uma parede clara e lisa.'],['☀️','Bem iluminado','Luz de frente para o rosto, sem sombra.']];
const ST={Falta:['agv-a-falta','Falta enviar'],Enviado:['agv-a-env','Enviado · aguardando conferência do RH'],Aprovado:['agv-a-ok','Aprovado ✓'],Refazer:['agv-a-ref','Precisa enviar de novo']};

async function api(path,opt={}){const r=await fetch(path,{credentials:'same-origin',...opt});const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||('Erro '+r.status));return j;}
async function load(){A=(await api('/api/admissao/me')).admissao;draw();}
function draw(){const req=A.docs.filter(d=>d.obr),okN=req.filter(d=>d.status!=='Falta').length,first=String(A.Nome||'').split(' ')[0];
 root.innerHTML=`<div class="agv-a-wrap"><header class="agv-a-top"><span class="agv-a-brand"><img src="/icons/icon-192.png" alt=""> Stratéchne Suínos · Admissão</span><button type="button" data-a="sair">Sair</button></header>
 <section class="agv-a-hello"><h1>Olá, ${h(first)}! 👋</h1><p>Bem-vindo(a) à <b>${h(A.Granja||'')}</b>. Para fazer a sua admissão, envie os documentos abaixo pelo celular.</p>
 <div class="agv-a-prog"><div><i style="width:${Math.round(okN/Math.max(1,req.length)*100)}%"></i></div><span>${okN} de ${req.length} documentos obrigatórios enviados</span></div>
 ${A['Mensagem do RH']?`<p class="agv-a-msg"><b>Recado do RH:</b> ${h(A['Mensagem do RH'])}</p>`:''}</section>
 <details class="agv-a-tips" ${okN?'':'open'}><summary>📸 Como tirar a foto do documento (leia antes)</summary><div class="agv-a-tipgrid">${TIPS.map(([i,t,d])=>`<div><span>${i}</span><b>${h(t)}</b><small>${h(d)}</small></div>`).join('')}</div><p class="agv-a-note">O sistema confere cada foto. Se ficar escura, tremida ou com reflexo, ele pede para tirar de novo. A carteira de trabalho digital pode ser enviada em PDF (no app Carteira de Trabalho Digital → Enviar → PDF).</p></details>
 <section class="agv-a-list">${A.docs.map(d=>{const [cls,txt]=ST[d.status]||ST.Falta;return `<article class="agv-a-doc ${cls}"><div><h3>${h(d.n)}${d.obr?' <em>obrigatório</em>':''}</h3><p class="agv-a-st">${txt}${d.status==='Refazer'&&d.motivo?`: <b>${h(d.motivo)}</b>`:''}</p>${d.name&&d.status!=='Falta'?`<small>Enviado em ${new Date(d.em).toLocaleString('pt-BR')}</small>`:''}</div>
 ${d.status==='Aprovado'?'':`<div class="agv-a-btns"><label class="agv-a-cam">📷 ${d.status==='Falta'?'Tirar foto':'Tirar outra foto'}<input type="file" accept="image/*" capture="${d.kind==='selfie'?'user':'environment'}" data-doc="${d.k}"></label><label class="agv-a-file">📁 Escolher ${d.kind==='pdf'?'PDF ou foto':'da galeria'}<input type="file" accept="image/*,application/pdf" data-doc="${d.k}"></label></div>`}</article>`;}).join('')}</section>
 <p class="agv-a-foot">Dúvidas? Fale com o RH da granja. Seus documentos ficam guardados com segurança e só o RH tem acesso.</p></div>`;}

/* ---------- conferência da foto ---------- */
function loadImg(file){return new Promise((res,rej)=>{const u=URL.createObjectURL(file),i=new Image();i.onload=()=>res({i,u});i.onerror=()=>rej(Error('Não foi possível abrir a foto.'));i.src=u;});}
function check(img,kind){const W=img.naturalWidth,H=img.naturalHeight,short=Math.min(W,H),sc=Math.min(1,900/Math.max(W,H));const w=Math.round(W*sc),hh=Math.round(H*sc);
 const c=document.createElement('canvas');c.width=w;c.height=hh;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0,w,hh);const px=x.getImageData(0,0,w,hh).data;
 const g=new Float32Array(w*hh);let sum=0,glare=0;for(let i=0,j=0;i<px.length;i+=4,j++){const v=0.299*px[i]+0.587*px[i+1]+0.114*px[i+2];g[j]=v;sum+=v;if(v>250)glare++;}
 const mean=sum/(w*hh);let ls=0,ls2=0,n=0;for(let y=1;y<hh-1;y+=1)for(let xx=1;xx<w-1;xx+=1){const k=y*w+xx;const l=4*g[k]-g[k-1]-g[k+1]-g[k-w]-g[k+w];ls+=l;ls2+=l*l;n++;}
 const lap=n?ls2/n-(ls/n)**2:0,gl=glare/(w*hh);const prob=[];
 if(short<800)prob.push('A foto está pequena (pouca resolução). Use a câmera do celular, sem zoom, e chegue mais perto.');
 if(mean<70)prob.push('A foto está escura. Vá para um lugar mais claro.');
 if(mean>220)prob.push('A foto está clara demais (estourada). Saia do sol direto e não use o flash.');
 if(lap<45)prob.push('A foto está tremida ou fora de foco. Apoie os cotovelos, toque na tela para focar e espere um segundo antes de bater.');
 if(kind!=='selfie'&&gl>0.04)prob.push('Tem reflexo de luz em cima do documento. Mude o ângulo ou o lugar para não brilhar.');
 return {prob,info:{W,H,mean:Math.round(mean),lap:Math.round(lap),glare:Math.round(gl*1000)/10}};}
function shrink(img,type){const W=img.naturalWidth,H=img.naturalHeight,sc=Math.min(1,2400/Math.max(W,H));const c=document.createElement('canvas');c.width=Math.round(W*sc);c.height=Math.round(H*sc);c.getContext('2d').drawImage(img,0,0,c.width,c.height);
 return new Promise(r=>c.toBlob(b=>r(b),'image/jpeg',0.88));}
let pending=null;
async function pick(input){const file=input.files?.[0];input.value='';if(!file)return;const doc=A.docs.find(d=>d.k===input.dataset.doc);
 if(file.type==='application/pdf'){if(file.size>10*1024*1024)return alert('O PDF passou de 10 MB.');return send(doc,file,file.name,'');}
 if(!/^image\//.test(file.type))return alert('Envie uma foto ou um PDF.');
 try{const {i,u}=await loadImg(file);const r=check(i,doc.kind);pending={doc,img:i,url:u,r,name:file.name};preview();}catch(e){alert(e.message);}}
function preview(){const {doc,url,r}=pending,good=!r.prob.length;const tips=doc.kind==='selfie'?SELFIE:TIPS;
 const m=document.createElement('div');m.className='agv-a-modal';m.innerHTML=`<div class="agv-a-card"><h3>${h(doc.n)}</h3><img src="${url}" alt="Prévia">
 ${good?'<p class="agv-a-good">✓ A foto parece boa. Confira se dá para ler todas as letras e números.</p>':`<div class="agv-a-bad"><b>A foto não ficou boa:</b><ul>${r.prob.map(p=>`<li>${h(p)}</li>`).join('')}</ul></div><details><summary>Ver dicas de como tirar a foto</summary><ul>${tips.map(([i,t,d])=>`<li>${i} <b>${h(t)}:</b> ${h(d)}</li>`).join('')}</ul></details>`}
 <div class="agv-a-mbtn">${good?`<button type="button" class="agv-a-sec" data-a="again">Tirar de novo</button><button type="button" class="agv-a-pri" data-a="send">Enviar</button>`:`<button type="button" class="agv-a-pri" data-a="again">Tirar de novo</button><button type="button" class="agv-a-link" data-a="force">A foto está legível, enviar assim mesmo</button>`}</div></div>`;
 document.body.append(m);}
async function send(doc,blob,name,q){if(busy)return;busy=true;const bar=document.createElement('div');bar.className='agv-a-sending';bar.textContent='Enviando…';document.body.append(bar);
 try{await api(`/api/admissao/upload?doc=${encodeURIComponent(doc.k)}&name=${encodeURIComponent(name)}${q?'&q='+encodeURIComponent(q):''}`,{method:'POST',headers:{'content-type':blob.type||'image/jpeg'},body:blob});
  await load();toast(`✓ ${doc.n} enviado!`);}catch(e){alert('Não foi possível enviar: '+e.message);}finally{busy=false;bar.remove();}}
function toast(t){const d=document.createElement('div');d.className='agv-a-toast';d.textContent=t;document.body.append(d);setTimeout(()=>d.remove(),3500);}
async function closeModal(){document.querySelector('.agv-a-modal')?.remove();if(pending?.url)URL.revokeObjectURL(pending.url);}
document.addEventListener('change',e=>{const i=e.target.closest?.('input[data-doc]');if(i&&root?.contains(i))pick(i);});
document.addEventListener('click',async e=>{const b=e.target.closest?.('[data-a]');if(!b)return;const a=b.dataset.a;
 if(a==='sair'){try{await fetch('/api/logout',{method:'POST',credentials:'same-origin'})}catch{}location.href='/';return;}
 if(!pending)return;const p=pending;
 if(a==='again'){await closeModal();const inp=root.querySelector(`input[capture][data-doc="${p.doc.k}"]`);pending=null;inp?.click();return;}
 if(a==='send'||a==='force'){await closeModal();pending=null;const blob=await shrink(p.img);send(p.doc,blob,(p.name||p.doc.k).replace(/\.\w+$/,'')+'.jpg',a==='force'?'Enviado mesmo com aviso: '+p.r.prob.map(x=>x.split('.')[0]).join('; '):'');}});

window.agvAdmissao=async function(u){user=u;document.querySelectorAll('body > *:not(script)').forEach(n=>n.style.display='none');
 root=document.createElement('main');root.id='agv-admissao';document.body.append(root);document.title='Admissão | Stratéchne Suínos';
 root.innerHTML='<p style="padding:40px;text-align:center">Carregando…</p>';try{await load();}catch(e){root.innerHTML=`<div class="agv-a-wrap"><p class="agv-a-msg">${h(e.message)}</p><button type="button" data-a="sair">Sair</button></div>`;}};
})();
