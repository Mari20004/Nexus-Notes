export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export const icon=(name,size=17)=>`<svg class="icon" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><use href="./assets/icons.svg#${esc(name)}"/></svg>`
export const btn=(action,name,glyph,cls='',value='')=>`<button type="button" class="${cls}" data-a="${esc(action)}" data-id="${esc(value)}" title="${esc(name)}" aria-label="${esc(name)}">${glyph?icon(glyph):''}${cls.split(' ').includes('ib')?'':esc(name)}</button>`
export const opt=(value,label,current)=>`<option value="${esc(value)}" ${value===current?'selected':''}>${esc(label)}</option>`
export const plain=html=>{const t=document.createElement('template');t.innerHTML=html;return t.content.textContent||''}
export const color=(x,initial='#9c89ef')=>/^#[a-f0-9]{6}$/i.test(x)?x:initial
export function clean(html){
 const t=document.createElement('template');t.innerHTML=String(html)
 const safe=new Set(['B','STRONG','I','EM','U','S','STRIKE','BR','MARK','CODE','A','FONT','SPAN','SUB','SUP'])
 function visit(root){for(const node of [...root.children]){
  if(['SCRIPT','STYLE','SVG','MATH','IFRAME','OBJECT','IMG'].includes(node.tagName)){node.remove();continue}
  visit(node);if(!safe.has(node.tagName)){node.replaceWith(...node.childNodes);continue}
  const href=node.getAttribute('href')||'',fg=node.getAttribute('color')||node.style.color,bg=node.style.backgroundColor
  for(const a of [...node.attributes])node.removeAttribute(a.name)
  if(node.tagName==='A'&&/^(https?:\/\/|mailto:|#note=[\w-]+$)/i.test(href)){node.setAttribute('href',href);if(!href.startsWith('#')){node.target='_blank';node.rel='noopener noreferrer'}}
  if(fg)node.style.color=fg;if(bg)node.style.backgroundColor=bg
 }}
 visit(t.content);return t.innerHTML
}
export function download(name,content,type='application/json'){const url=URL.createObjectURL(content instanceof Blob?content:new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)}
export const fmt=date=>new Intl.DateTimeFormat('ru',{day:'numeric',month:'short',year:'numeric'}).format(Number.isFinite(Date.parse(date))?new Date(date):new Date())
export function notice(msg){const t=document.querySelector('#toast');t.textContent=msg;t.classList.add('on');clearTimeout(notice.timer);notice.timer=setTimeout(()=>t.classList.remove('on'),4200)}
const dlg=()=>document.querySelector('#dialog')
export function modal(title,body,wide=false){const d=dlg();d.className=wide?'wide':'';d.innerHTML=`<div class="dialogtitle"><h2>${esc(title)}</h2>${btn('dismiss','Закрыть','x','ib')}</div><div class="dialogbody">${body}</div>`;if(!d.open)d.showModal();const first=d.querySelector('input:not([type=checkbox]),textarea,select');if(first){first.focus();if(first.type==='text')first.select()}}
export function form(title,fields,onSubmit,submit='Сохранить'){
 modal(title,`<form id="form">${fields.map(f=>`<label class="field">${esc(f.label)}${f.options?`<select name="${esc(f.key)}" ${f.multiple?'multiple size="5"':''}>${f.options.map(x=>opt(Array.isArray(x)?x[0]:x,Array.isArray(x)?x[1]:x,f.multiple&&Array.isArray(f.value)&&f.value.includes(Array.isArray(x)?x[0]:x)?(Array.isArray(x)?x[0]:x):f.value)).join('')}</select>`:f.type==='textarea'?`<textarea name="${esc(f.key)}" rows="5">${esc(f.value||'')}</textarea>`:`<input name="${esc(f.key)}" type="${f.type||'text'}" value="${esc(f.value||'')}" ${f.required?'required':''} ${f.type==='checkbox'&&f.value?'checked':''}>`}</label>`).join('')}<div class="formfoot">${btn('dismiss','Отмена','','secondary')}<button class="primary">${esc(submit)}</button></div></form>`)
 dlg().querySelector('form').onsubmit=async e=>{e.preventDefault();const input=new FormData(e.target),data=Object.fromEntries(input);for(const f of fields)if(f.multiple)data[f.key]=input.getAll(f.key);dlg().close();try{await onSubmit(data)}catch(err){notice(err.message)}}
}
export const closeModal=()=>{if(dlg().open)dlg().close()}
export function ask(title,body,action,accept='Подтвердить'){modal(title,`<p>${esc(body)}</p><div class="formfoot">${btn('dismiss','Отмена','','secondary')}<button id="accept" class="primary">${esc(accept)}</button></div>`);dlg().querySelector('#accept').onclick=()=>{closeModal();action()}}
export const inputFile=(accept,callback,folder=false)=>{const f=document.createElement('input');f.type='file';f.accept=accept;f.multiple=folder;if(folder)f.webkitdirectory=true;f.onchange=async()=>{try{if(f.files.length)await callback(folder?[...f.files]:f.files[0])}catch(e){notice(e.message)}};f.click()}
export const readAsset=f=>new Promise((resolve,reject)=>{const r=new FileReader;r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.readAsDataURL(f)})

