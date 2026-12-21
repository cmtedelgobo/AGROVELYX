/* AGROVELYX 3.0.3.2 — Fábrica de Ração › Fornecedores da fábrica
   - Excluir fornecedor (só quando não tem compra, nota, contrato ou lote: senão, combinar ou inativar).
   - Combinar fornecedores duplicados: escolhe o que fica; ingredientes, compras, notas, contratos e lotes
     passam para ele; ingrediente com o mesmo nome vira um só; os campos vazios são completados. */
'use strict';
const fornNorm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const fornDoc=r=>String(r.CNPJ||r['CNPJ / CPF']||'').replace(/\D/g,'');
function fornList(){return (data.records['Fornecedores da fábrica']||[]).filter(r=>r&&r._id);}
function fornIngs(id){return (data.records['Ingredientes por fornecedor']||[]).filter(x=>x['Fornecedor ID']===id);}
function fornUses(id){let n=0;for(const [t,list] of Object.entries(data.records||{})){if(t==='Fornecedores da fábrica'||t==='Ingredientes por fornecedor')continue;for(const r of list||[])if(r&&r['Fornecedor ID']===id)n++;}return n;}
/* grupos de prováveis duplicados: mesmo CPF/CNPJ ou mesmo nome */
function fornDupGroups(){const g=new Map();for(const r of fornList()){const k=fornDoc(r)||('N:'+fornNorm(r.Nome));if(!k||k==='N:')continue;(g.get(k)||g.set(k,[]).get(k)).push(r);}return [...g.values()].filter(x=>x.length>1);}
{const fornOldDraw=drawSpecial;drawSpecial=function(type){fornOldDraw(type);if(type!=='Fornecedores da fábrica')return;
 const tb=content.querySelector('.v22-toolbar');if(tb&&!tb.querySelector('[data-forn="merge"]'))tb.insertAdjacentHTML('beforeend',` <button type="button" class="secondary-button" data-forn="merge">Combinar fornecedores</button>`);
 const groups=fornDupGroups();if(groups.length){const panel=content.querySelector('.panel')||content.querySelector('section');const html=`<div class="notice" id="forn-dup">${groups.map((g,i)=>`<div><b>Parecem duplicados:</b> ${g.map(r=>esc(r.Nome||'—')).join(' · ')} (${g.length} cadastros${fornDoc(g[0])?' com o mesmo CPF/CNPJ':' com o mesmo nome'}) <button type="button" class="table-action" data-forn="merge" data-g="${i}">Combinar</button></div>`).join('')}</div>`;if(panel)panel.insertAdjacentHTML('afterbegin',html);}
 const list=fornList();content.querySelectorAll('.data-table tbody tr').forEach((tr,i)=>{const r=(typeof lookup==='function'?lookup(type):list)[i];if(!r?._id)return;const a=tr.lastElementChild?.querySelector('.v22-actions');if(a&&!a.querySelector('[data-forn="del"]'))a.insertAdjacentHTML('beforeend',` <button class="table-action v24-del" data-forn="del" data-id="${esc(r._id)}">Excluir</button>`);});};}
function fornMergeModal(groupIdx){const list=fornList();if(list.length<2)return notify('É preciso ter pelo menos 2 fornecedores para combinar.',true);
 const g=groupIdx!=null?fornDupGroups()[Number(groupIdx)]:null;const pre=new Set((g||[]).map(r=>r._id));
 const score=r=>Object.values(r).filter(v=>v!==''&&v!=null).length+fornIngs(r._id).length*2+fornUses(r._id)*3;const keep=g?[...g].sort((a,b)=>score(b)-score(a))[0]._id:'';
 document.getElementById('forn-modal')?.remove();
 document.body.insertAdjacentHTML('beforeend',`<div class="modal-overlay" id="forn-modal"><section class="editor-modal" style="width:min(820px,96vw)"><div class="modal-head"><h2>Combinar fornecedores</h2><button type="button" class="modal-close" data-forn="close" aria-label="Fechar">×</button></div>
 <div style="padding:16px 24px;overflow:auto"><p>Marque em <b>Fica</b> o cadastro certo e em <b>Juntar</b> os duplicados. Ingredientes, compras, notas, contratos e lotes dos duplicados passam para o que fica. Ingrediente com o mesmo nome vira um só. Campos vazios do que fica são completados com os dos outros. Os duplicados são apagados.</p>
 <div class="table-scroll"><table class="data-table"><thead><tr><th>Fica</th><th>Juntar</th><th>Fornecedor</th><th>CPF/CNPJ</th><th>Contato</th><th>Ingredientes</th><th>Lançamentos</th></tr></thead><tbody>${list.map(r=>`<tr><td><input type="radio" name="forn-keep" value="${esc(r._id)}" ${r._id===keep?'checked':''}></td><td><input type="checkbox" data-forn-m="${esc(r._id)}" ${pre.has(r._id)&&r._id!==keep?'checked':''}></td><td><b>${esc(r.Nome||'—')}</b></td><td>${esc(r.CNPJ||'—')}</td><td>${esc(r.Contato||'—')}</td><td>${esc(fornIngs(r._id).map(x=>x['Nome do ingrediente']).join(', ')||'—')}</td><td>${fornUses(r._id)}</td></tr>`).join('')}</tbody></table></div></div>
 <div class="modal-footer"><button type="button" class="secondary-button" data-forn="close">Cancelar</button><button type="button" class="primary-button" data-forn="doMerge">Combinar</button></div></section></div>`);}
async function fornDoMerge(btn){const m=document.getElementById('forn-modal');const keepId=m.querySelector('input[name="forn-keep"]:checked')?.value;const ids=[...m.querySelectorAll('[data-forn-m]:checked')].map(x=>x.dataset.fornM).filter(x=>x!==keepId);
 if(!keepId)return notify('Marque o fornecedor que fica.',true);if(!ids.length)return notify('Marque pelo menos um fornecedor para juntar.',true);
 const L=fornList();const nm=id=>L.find(r=>r._id===id)?.Nome||'—';if(!confirm(`Juntar ${ids.map(nm).join(', ')} em "${nm(keepId)}"?\n\nOs ${ids.length} cadastro(s) duplicado(s) serão apagados e tudo o que era deles passa para "${nm(keepId)}". Não dá para desfazer.`))return;
 btn.disabled=true;try{const r=await api('/api/v24/suppliers/merge',{method:'POST',body:JSON.stringify({keepId,mergeIds:ids})});m.remove();if(typeof v24Reload==='function')await v24Reload();render();notify(`Fornecedores combinados: ${r.merged} juntado(s), ${r.records} lançamento(s) transferido(s)${r.ingredientsUnified?`, ${r.ingredientsUnified} ingrediente(s) unificado(s)`:''}.`);}catch(e){btn.disabled=false;notify(e.message,true);}}
async function fornDelete(id){const r=fornList().find(x=>x._id===id);if(!r)return;const n=fornUses(id);
 if(n)return notify(`${r.Nome} tem ${n} lançamento(s). Para não perder o histórico, use “Combinar fornecedores” (se for duplicado) ou “Inativar”.`,true);
 if(!confirm(`Excluir o fornecedor "${r.Nome}"${fornIngs(id).length?` e os ingredientes cadastrados dele (${fornIngs(id).map(x=>x['Nome do ingrediente']).join(', ')})`:''}?\n\nNão dá para desfazer.`))return;
 try{await api('/api/v24/suppliers/delete',{method:'POST',body:JSON.stringify({id})});if(typeof v24Reload==='function')await v24Reload();render();notify(`Fornecedor ${r.Nome} excluído.`);}catch(e){notify(e.message,true);}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-forn]');if(!b)return;e.preventDefault();e.stopPropagation();const a=b.dataset.forn;
 if(a==='merge')return fornMergeModal(b.dataset.g);if(a==='close')return document.getElementById('forn-modal')?.remove();if(a==='doMerge')return fornDoMerge(b);if(a==='del')return fornDelete(b.dataset.id);},true);
