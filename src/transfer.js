import * as M from './model.js'
import {inputFile,download,ask,notice,modal,form,btn,esc,closeModal} from './ui.js'
import {parseMarkdown,toMarkdown,noteView} from './editor.js'
async function zipLib(){if(!window.JSZip)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='./assets/zip.js';s.onload=ok;s.onerror=()=>no(Error('Не удалось открыть модуль ZIP'));document.head.append(s)});return window.JSZip}
export function transfers(c){
 const {w,n,s,refresh,open}=c
 const backup=()=>JSON.stringify(c.data,null,2)
 const importNote=(file,text,parent)=>{const note=M.note(file.name.replace(/\.(md|markdown|txt)$/i,''),parent);note.blocks=parseMarkdown(text);w().notes.push(note);return note}
 return {
 'backup':()=>download('Nexus-Notes-'+M.dateKey()+'.json',backup()),
 'backup-zip':async()=>{const Zip=await zipLib(),z=new Zip();z.file('workspace.json',backup());download('Nexus-Notes-'+M.dateKey()+'.zip',await z.generateAsync({type:'blob',compression:'DEFLATE'}))},
 'restore-backup':()=>inputFile('.zip,.json',async f=>{let raw;if(f.name.toLowerCase().endsWith('.zip')){const zip=await (await zipLib()).loadAsync(f);const file=zip.file('workspace.json');if(!file)throw Error('В архиве отсутствует workspace.json');raw=await file.async('string')}else raw=await f.text();const data=JSON.parse(raw);M.validate(data);ask('Восстановить резервную копию?','Текущие пространства будут заменены. В копии пространств: '+data.spaces.length+'. Скачайте текущую копию, если она вам нужна.',()=>c.replace(data),'Восстановить')}),
 'import':()=>inputFile('.md,.markdown,.txt,.json',async f=>{
 if(!f.name.toLowerCase().endsWith('.json')){const note=importNote(f,await f.text(),s.group);open(note.id);refresh();return}
 const input=JSON.parse(await f.text())
 if(input.schema===1&&input.spaces){M.validate(input);ask('Восстановить пространство?','Этот файл содержит полную копию. Текущие данные будут заменены.',()=>c.replace(input),'Восстановить');return}
 const source=input.kind==='nexus-note'?input.note:input,assets=input.kind==='nexus-note'?input.assets:[]
 const stage=M.workspace('Импорт'),note={...source,group:'',trash:''};stage.notes=[note];stage.assets=assets
 M.validate({schema:1,active:stage.id,spaces:[stage],settings:c.data.settings})
 const ids=new Map(assets.map(a=>[a.id,M.uid()]))
 note.id=M.uid();note.group=s.group;note.demo=false;note.blocks=M.cloneBlocks(note.blocks).map(b=>({...b,...(b.asset?{asset:ids.get(b.asset)||b.asset}:{})}))
 w().assets.push(...assets.map(a=>({...a,id:ids.get(a.id)})));w().notes.push(note);open(note.id);refresh()
 }),
 'import-folder':()=>inputFile('',async files=>{const valid=files.filter(f=>/\.(md|markdown|txt)$/i.test(f.name)),contents=await Promise.all(valid.map(f=>f.text())),paths=new Map([['',s.group]]);for(let i=0;i<valid.length;i++){const f=valid[i],parts=f.webkitRelativePath.split('/').slice(0,-1);let path='';for(const name of parts){const next=path+'/'+name;if(!paths.has(next)){const g=M.group(name,paths.get(path));w().groups.push(g);paths.set(next,g.id)}path=next}importNote(f,contents[i],paths.get(path))}refresh();notice('Импортировано заметок: '+valid.length)},true),
 'import-tree':()=>form('Импорт дерева',[{key:'text',label:'Структура с отступами. Ветви и строки с / в конце станут группами.',type:'textarea',required:true}],({text})=>{
 const rows=text.split(/\r?\n/).filter(t=>t.trim()).map(t=>({depth:t.replaceAll('\t','  ').match(/^ */)[0].length,name:t.trim().replace(/^[-*+]\s+/,'')}));if(!rows.length)return
 modal('Предварительный просмотр',`<pre>${esc(rows.map((r,i)=>' '.repeat(Math.min(r.depth,100))+(r.name.endsWith('/')||rows[i+1]?.depth>r.depth?'▸ ':'· ')+r.name).join('\n'))}</pre><button id="confirmtree" class="primary">Импортировать</button>`);document.querySelector('#confirmtree').onclick=()=>{const stack=[];rows.forEach((r,i)=>{while(stack.length&&stack.at(-1).depth>=r.depth)stack.pop();const parent=stack.at(-1)?.id||s.group;if(r.name.endsWith('/')||rows[i+1]?.depth>r.depth){const g=M.group(r.name.replace(/\/$/,'')||'Группа',parent);w().groups.push(g);stack.push({depth:r.depth,id:g.id})}else w().notes.push(M.note(r.name,parent))});closeModal();refresh();notice('Дерево импортировано')}
 },'Предпросмотр'),
 'export':id=>{const note=w().notes.find(x=>x.id===id)||n();form('Экспорт заметки',[{key:'format',label:'Формат файла',options:['Markdown','TXT','HTML','PDF','JSON']}],({format})=>{const md='# '+note.title+'\n\n'+toMarkdown(note);if(format==='Markdown')download(note.title+'.md',md,'text/markdown;charset=utf-8');if(format==='TXT')download(note.title+'.txt',note.title+'\n\n'+note.blocks.map(b=>b.text).join('\n'),'text/plain;charset=utf-8');if(format==='JSON')download(note.title+'.json',JSON.stringify({kind:'nexus-note',schema:1,note,assets:w().assets.filter(a=>note.blocks.some(b=>b.asset===a.id))},null,2))
 if(format==='HTML'||format==='PDF'){const article=document.createElement('div');article.innerHTML=noteView(note,w(),{markdown:false});article.querySelectorAll('button,.toolbar,.crumb,.docfoot,.handle').forEach(e=>e.remove());article.querySelectorAll('[contenteditable]').forEach(e=>e.removeAttribute('contenteditable'));const html='<!doctype html><html lang="ru"><meta charset="utf-8"><title>'+esc(note.title)+'</title><style>body{font:16px/1.6 system-ui;max-width:780px;margin:48px auto;padding:24px}img{max-width:100%}.k-task{display:flex;gap:8px}.done{text-decoration:line-through}svg{display:none}pre{white-space:pre-wrap}table,td{border:1px solid gray;border-collapse:collapse;padding:6px}</style>'+article.innerHTML+'</html>';if(format==='HTML')download(note.title+'.html',html,'text/html;charset=utf-8');else{const f=document.createElement('iframe');f.style.cssText='position:fixed;width:0;height:0;border:0';document.body.append(f);f.onload=()=>{f.contentWindow.onafterprint=()=>f.remove();f.contentWindow.print()};f.srcdoc=html}}},'Экспортировать')}
 }}

