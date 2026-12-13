import * as M from './model.js'
import {read,write} from './storage.js'
import {esc,icon,btn,notice,color,modal,closeModal,ask} from './ui.js'
import {noteView,inspector,parseMarkdown} from './editor.js'
import {selectionBar,nav,bindVirtual,collection,home,calendar,taskPage,settingsPage,head,empty,help} from './pages.js'
import {graph,bindGraph,graphState} from './graph.js'
import {actions} from './commands.js'
import {bindEditing} from './editing.js'
import {renderRich} from './rich.js'
const root=document.querySelector('#app')
const s={page:'note',id:'',group:'',tabs:[],expanded:new Set,inspect:'Связи',left:true,right:true,split:'',markdown:false,query:'',sort:'Вручную',layout:'Список',limit:120,taskFilter:'Все',taskLayout:'Список',calDate:M.dateKey(),calWeek:false,helpQuery:'',selectMode:'',selection:new Set,block:'',mobileLeft:false,mobileRight:false}
let data,timer,changes=0,written=0,saveMessage='Сохранено локально',lastEdit='',lastTime=0
const w=()=>data.spaces.find(x=>x.id===data.active)
const n=()=>w().notes.find(x=>x.id===s.id&&!x.trash)
function status(){const el=document.querySelector('#savestate');if(el){el.innerHTML=icon(written===changes?'circle-check':'history',14)+'<span>'+esc(saveMessage)+'</span>';el.classList.toggle('dirty',written!==changes)}}
async function flush(){clearTimeout(timer);if(changes===written)return;const version=changes;try{await write(data);written=Math.max(written,version);if(written===changes)saveMessage='Сохранено локально'}catch(e){saveMessage='Ошибка сохранения';notice(e.message||'Не удалось сохранить. Скачайте резервную копию.')}status()}
function dirty(){M.invalidateSearch(w());changes++;saveMessage='Сохранение…';status();clearTimeout(timer);timer=setTimeout(flush,Math.max(100,Math.min(3000,Number(data.settings.delay)||480)))}
function edit(note,key=''){if(!note)return;if(!key||lastEdit!==key||Date.now()-lastTime>1500)M.touch(w(),note);else note.updated=M.now();lastEdit=key;lastTime=Date.now();dirty()}
function refresh(){M.syncTags(w());dirty();render()}
function theme(){const p=data.settings,st=document.documentElement.style;document.documentElement.dataset.theme=p.theme==='system'?(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'):p.theme;st.setProperty('--accent',color(p.accent));st.setProperty('--editor-size',Math.max(12,Math.min(28,+p.size||12))+'px');st.setProperty('--left',Math.min(430,Math.max(185,+p.left||252))+'px');st.setProperty('--right',Math.min(450,Math.max(215,+p.right||286))+'px')}
function resetSelection(){
 s.selectMode=''
 s.selection.clear()
}
function updateSelection(){
 for(const el of root.querySelectorAll('[data-select]'))el.checked=s.selection.has(el.dataset.select)
 for(const el of root.querySelectorAll('[data-total]'))el.textContent=s.selection.size
 for(const el of root.querySelectorAll('[data-a="bulk"]'))el.disabled=!s.selection.size
}
function treeCheck(item){
 if(s.selectMode!=='tree')return ''
 return '<input class="bulkcheck" type="checkbox" data-select="'+item.id+'" aria-label="Выбрать '+esc(item.title||item.name)+'">'
}
function open(id){const note=w().notes.find(x=>x.id===id&&!x.trash);if(!note){notice('Заметка недоступна');return}if(!s.tabs.includes(id))s.tabs.push(id);s.page='note';s.id=id;s.group=note.group;s.mobileLeft=false;resetSelection();s.markdown=false;s.block='';if(s.split===id)s.split='';for(const g of M.ancestors(w(),note.group))s.expanded.add(g.id);note.viewed=M.now();history.replaceState(null,'','#note='+id);dirty();render()}
function go(page,id=''){s.page=page;s.query='';s.property='';s.propertyValue='';s.groupBy='';s.limit=120;resetSelection();s.mobileLeft=false;s.mobileRight=false;if(page==='group'){s.group=id;for(const folder of M.ancestors(w(),id))s.expanded.add(folder.id)}else if(page!=='note')s.group='';if(page==='tag')s.tag=id;history.replaceState(null,'',location.pathname+location.search);render()}
function openNode(id){if(w().groups.some(g=>g.id===id))go('group',id);else open(id)}
function freshSpace(){const first=w().notes.filter(n=>!n.trash&&!n.archived).sort((a,b)=>b.viewed.localeCompare(a.viewed))[0];resetSelection();s.query='';s.groupBy='';s.property='';s.propertyValue='';graphState.selected='';s.tabs=[];s.expanded=new Set;s.split='';s.group='';s.id='';if(first)open(first.id);else go('home')}
function sorted(list,key){return data.settings.sort==='name'?[...list].sort((a,b)=>a[key].localeCompare(b[key],'ru')):list}
function sidebar(){
 const space=w(),active=space.notes.filter(n=>!n.trash&&!n.archived)
 const navRow=(k,count='')=>`<button class="navrow ${s.page===k?'current':''}" data-a="nav" data-id="${k}">${icon(nav[k][1])}<span>${nav[k][0]}</span>${count!==''?`<small>${count}</small>`:''}</button>`
 const children=new Map,notes=new Map,progress=M.folderProgress(space)
 for(const g of sorted(space.groups.filter(g=>!g.trash),'name')){if(!children.has(g.parentId))children.set(g.parentId,[]);children.get(g.parentId).push(g)}
 for(const n of sorted(active,'title')){if(!notes.has(n.group))notes.set(n.group,[]);notes.get(n.group).push(n)}
 const tree=(parent,depth)=>`<div class="treelevel">${(children.get(parent)||[]).map(g=>`<div class="treerow ${s.page==='group'&&s.group===g.id?'current':''}" style="--depth:${depth}" data-tree="${g.id}" draggable="true">${treeCheck(g)}<button data-a="expand" data-id="${g.id}" class="twisty" aria-label="Развернуть или свернуть ${esc(g.name)}">${icon(s.expanded.has(g.id)?'chevron-down':'chevron-right',12)}</button><button data-a="group" data-id="${g.id}"><span style="color:${color(g.color)}">${icon(g.icon,16)}</span><span class="folder-name">${esc(g.name)}</span><small class="folder-progress" aria-label="Выполнено ${progress.get(g.id)}%">${progress.get(g.id)}%</small></button></div>${s.expanded.has(g.id)?tree(g.id,depth+1):''}`).join('')}${(notes.get(parent)||[]).slice(0,s.limit).map(note=>`<div class="tree-note-line">${treeCheck(note)}<button draggable="true" data-tree="${note.id}" style="--depth:${depth}" data-a="open" data-id="${note.id}" class="treenote ${s.id===note.id&&s.page==='note'?'active':''}" title="${esc(note.title)}">${M.completed(note)?'<i class="complete-icon" title="Выполнено">'+icon('circle-check',15)+'</i>':icon('file-text',15)}<span>${esc(note.title)}</span></button></div>`).join('')}${(notes.get(parent)||[]).length>s.limit?btn('more','Показать ещё','plus','navrow'):''}</div>`
 return `<button class="brand" data-a="nav" data-id="home"><img src="./assets/logo.svg" alt=""><b>Nexus Notes</b></button><button class="spacepicker" data-a="workspace"><span class="spaceavatar">N</span><span>${esc(space.name)}</span>${icon('chevrons-up-down',13)}</button><div class="sideactions"><button class="searchbutton" data-a="search">${icon('search',15)} Поиск заметок <kbd>Ctrl K</kbd></button>${btn('new','Новая заметка','plus','newnote')}</div><div class="sidescroll"><div class="sidelabel">Мои папки ${s.selectMode==='tree'?'':selectionBar('tree',false)}${btn('newgroup-root','Новая папка','plus','ib')}</div>${s.selectMode==='tree'?selectionBar('tree',true):''}<div class="tree">${tree('',0)}</div>${space.views.map(v=>btn('virtual',v.name,'list-filter','navrow',v.id)).join('')}<div class="sidediv"></div>${['graph','archive','trash'].map(k=>navRow(k)).join('')}</div><div class="sidefoot">${navRow('settings')}${navRow('help')}</div>`
}
function page(){const space=w(),note=n();switch(s.page){
 case 'note':return note?noteView(note,space,s):empty('Откройте заметку или создайте новую')
 case 'home':return home(space,s,data.settings)
 case 'calendar':return calendar(space,s)
 case 'tasks':return taskPage(space,s)
 case 'settings':return settingsPage(data)
 case 'graph':return graph(space,note)
 case 'help':return head('Справочный центр')+`<input class="fullinput" data-filter="helpQuery" value="${esc(s.helpQuery)}" placeholder="Поиск по документации"><div class="helpitems">${help.filter(v=>v.join(' ').toLowerCase().includes(s.helpQuery.toLowerCase())).map(([t,b])=>`<details ${s.helpQuery?'open':''}><summary>${esc(t)}</summary><p>${esc(b)}</p></details>`).join('')||empty('Ничего не найдено')}</div>`+btn('tour','Пройти обучение','compass','secondary')
 default:return collection(space,s)
 }}
let lastRoute=''
function render(){const space=w(),note=n(),notePage=s.page==='note',split=s.split&&space.notes.find(n=>n.id===s.split&&!n.trash)
 const scrolls=['.sidescroll','.mainbody','.inscontent'].map(q=>document.querySelector(q)?.scrollTop||0)
 const route=[space.id,s.page,s.page==='note'?s.id:s.group].join('/');if(route!==lastRoute){scrolls[1]=0;scrolls[2]=0}lastRoute=route;
 theme();root.className=[s.left?'':'hideleft',s.right&&notePage&&note?'':'hideright',s.mobileLeft?'mobileleft':'',s.mobileRight?'mobileright':'',s.focus?'focus':''].join(' ')
 root.innerHTML=`<aside class="sidebar">${sidebar()}<span class="resize resizeleft" data-resize="left"></span></aside><main><header class="topbar">${btn('left','Показать или скрыть папки','panel-left','ib')}<span class="topsep"></span>${icon('layers',15)} <nav class="top-path" aria-label="Путь">${[btn('nav',space.name,'','crumbbtn','root'),...M.ancestors(space,notePage?note?.group:s.group).map(g=>btn('group',g.name,'','crumbbtn',g.id)),...(notePage&&note?['<button data-a="note-top" class="crumbbtn" data-path-title>'+esc(note.title)+'</button>']:nav[s.page]?['<strong>'+esc(nav[s.page][0])+'</strong>']:[])].join(icon('chevron-right',12))}</nav><span class="spacer"></span><span id="savestate"></span>${btn('focus','Режим концентрации','maximize-2','ib')}${btn('right','Инспектор','panel-right','ib')}</header><div class="tabs">${s.tabs.filter(id=>space.notes.some(n=>n.id===id&&!n.trash)).map(id=>`<div class="tab ${notePage&&id===s.id?'active':''}">${btn('open',space.notes.find(n=>n.id===id).title,M.completed(space.notes.find(n=>n.id===id))?'circle-check':'file-text','tabname',id)}${btn('close-tab','Закрыть вкладку','x','ib',id)}</div>`).join('')}${btn('new','Открыть новую заметку','plus','ib')}</div><div class="workarea"><div class="mainbody ${notePage?'':'page'} ${split&&notePage?'split':''}">${page()}${split&&notePage?`<aside class="splitdoc"><div class="sectionlabel">Параллельный просмотр ${btn('endsplit','Закрыть просмотр','x','ib')}</div><h2>${esc(split.title)}</h2>${split.blocks.map(b=>`<p>${b.kind==='task'?(b.done?'☑ ':'☐ '):''}${esc(b.text)}</p>`).join('')}</aside>`:''}</div>${notePage&&note?`<aside class="inspector"><span class="resize resizeright" data-resize="right"></span>${inspector(note,space,s.inspect)}</aside>`:''}</div><footer><span class="localdot"></span> Локальное пространство <span class="spacer"></span>${btn('palette','Палитра команд','keyboard','footlink')}<kbd>Ctrl K</kbd></footer></main><button aria-label="Закрыть панель" class="shade" data-a="close-panels"></button>`
 status();['.sidescroll','.mainbody','.inscontent'].forEach((q,i)=>{const el=document.querySelector(q);if(el)el.scrollTop=scrolls[i]})
 for(const el of root.querySelectorAll('[data-select]'))el.checked=s.selection.has(el.dataset.select)
 root.dataset.selectMode=s.selectMode;updateSelection();bindVirtual(root,s.selection);if(notePage){
 for(const a of root.querySelectorAll('.blocks a[href^="#note="]')){const linked=space.notes.find(n=>n.id===a.hash.slice(6)&&!n.trash);if(linked){a.textContent=linked.title;a.title=linked.blocks.map(b=>b.text).join(' ').slice(0,200)}}
 renderRich(root)
 }
 if(s.page==='graph')bindGraph(root,space,render,dirty,openNode)
}
const ctx={s,w,n,resetSelection,get data(){return data},edit,dirty,refresh,render,open,go,freshSpace,flush,replace:d=>{data=d;if(!data.settings.compact){data.settings.size=12;data.settings.compact=true}freshSpace();refresh()},act:(...args)=>act(...args)}
const commands=actions(ctx)
async function act(key,id='',el=null){try{if(commands[key])await commands[key](id,el);else switch(key){
 case 'select-start':resetSelection();s.selectMode=id;render();break
 case 'select-end':resetSelection();render();break
 case 'clear-deadline':{const item=n();if(item){edit(item);item.due='';render()}break}
 case 'note-top':document.querySelector('.mainbody')?.scrollTo({top:0});document.querySelector('[data-title]')?.focus();break;case 'dismiss':closeModal();break;case 'nav':if(id==='graph')Object.assign(graphState,{mode:'Все папки',selected:'',pan:[0,0],zoom:1,search:''});go(id);break;case 'open':closeModal();open(id);break;case 'group':go('group',id);break;case 'tag':go('tag',id);break
 case 'expand':if(s.expanded.has(id))s.expanded.delete(id);else s.expanded.add(id);render();break
 case 'ins-tab':s.inspect=id;render();break
 case 'left':if(innerWidth<790)s.mobileLeft=!s.mobileLeft;else s.left=!s.left;render();break
 case 'right':if(innerWidth<1080)s.mobileRight=!s.mobileRight;else s.right=!s.right;render();break
 case 'focus':s.focus=!s.focus;render();break;case 'close-panels':s.mobileLeft=false;s.mobileRight=false;render();break
 case 'anchor':document.querySelector('[data-block="'+CSS.escape(id)+'"]')?.scrollIntoView({behavior:'smooth',block:'center'});break
 case 'markdown':s.markdown=!s.markdown;render();break;case 'endsplit':s.split='';render();break
 case 'close-tab':s.tabs=s.tabs.filter(x=>x!==id);if(id===s.id){if(s.tabs.length)open(s.tabs.at(-1));else{s.id='';go('all')}}else render();break
 case 'localgraph':Object.assign(graphState,{mode:'Путь к заметке',selected:'',pan:[0,0],zoom:1,search:''});go('graph');break;case 'zoom-in':case 'zoom-out':graphState.zoom=Math.min(5,Math.max(.15,graphState.zoom*(key==='zoom-in'?1.2:1/1.2)));render();break
 case 'layout':w().positions={};graphState.pan=[0,0];graphState.zoom=1;refresh();break
 case 'home-day':s.calDate=id;go('calendar');break;case 'cal-day':s.calDate=id;render();break;case 'cal-prev':case 'cal-next':{const d=new Date(s.calDate+'T12:00:00'),delta=key==='cal-prev'?-1:1;if(s.calWeek)d.setDate(d.getDate()+7*delta);else{d.setDate(1);d.setMonth(d.getMonth()+delta)}s.calDate=M.dateKey(d);render();break}
 case 'cal-week':s.calWeek=!s.calWeek;render();break
 case 'more':s.limit+=120;render();break;case 'virtual':{const v=w().views.find(v=>v.id===id);if(v){go('virtual');s.virtualName=v.name;s.query=v.query;s.groupBy=v.groupBy;s.property=v.property;s.propertyValue=v.value;s.sort=v.sort||'Вручную';render()}break}
 }}catch(e){notice(e.message||'Действие не выполнено')}}
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]')
 if(el&&s.selectMode&&['open','group','restore'].includes(el.dataset.a)){
  const row=el.closest(s.selectMode==='tree'?'.tree-note-line,.treerow':'.noterow')
  const box=row?.querySelector('[data-select]')
  if(box){box.click();return}
 }
 if(el){act(el.dataset.a,el.dataset.id||'',el);return}const node=e.target.closest('.mini [data-node]');if(node)openNode(node.dataset.node);const a=e.target.closest('a[href^="#note="]');if(a){e.preventDefault();open(a.hash.slice(6))}})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&s.selectMode&&!document.querySelector('dialog').open){resetSelection();render()}})
document.addEventListener('contextmenu',e=>{const row=e.target.closest('[data-tree],[data-block]');if(!row)return;e.preventDefault();if(s.selectMode==='tree'&&row.dataset.tree){if(!s.selection.has(row.dataset.tree))s.selection.add(row.dataset.tree);updateSelection();act('bulk');return}if(row.dataset.block)act('blockmenu',row.dataset.block);else act(w().groups.some(g=>g.id===row.dataset.tree)?'groupmenu':'notemenu',row.dataset.tree)})
document.addEventListener('change',e=>{const el=e.target
 if(el.dataset.task){const note=w().notes.find(n=>n.id===el.dataset.note),b=note?.blocks.find(b=>b.id===el.dataset.task);if(!b)return;edit(note);b.done=el.checked;b.completed=b.done?M.dateKey():'';render();return}
 if(el.dataset.setting){const k=el.dataset.setting;data.settings[k]=el.type==='checkbox'?el.checked:el.type==='number'?Math.max(+el.min,Math.min(+el.max,+el.value)):el.value;refresh()}
 if(el.dataset.graph){graphState[el.dataset.graph]=el.value;render()}
 if(el.dataset.filter){s[el.dataset.filter]=el.value;render()}
 if(el.dataset.select){
  if(el.checked)s.selection.add(el.dataset.select)
  else s.selection.delete(el.dataset.select)
  updateSelection()
 }
 if(el.matches('[data-deadline]')&&el.validity.valid){
  const item=n()
  if(item&&item.due!==el.value){
   edit(item,'due'+item.id)
   item.due=el.value
   el.parentElement.querySelector('[data-a="clear-deadline"]').hidden=!item.due
   const label=root.querySelector('[data-inspector-due]')
   if(label)label.textContent=item.due||'Без срока'
  }
 }
})
document.addEventListener('input',e=>{const el=e.target;if(el.matches('input[data-filter],input[data-graph]')){const k=el.dataset.filter||el.dataset.graph,pos=el.selectionStart;(el.dataset.graph?graphState:s)[k]=el.value;render();const next=document.querySelector('[data-'+(el.dataset.graph?'graph':'filter')+'="'+k+'"]');next.focus();next.setSelectionRange(pos,pos)}})
document.addEventListener('pointerdown',e=>{const side=e.target.dataset.resize;if(!side)return;const start=e.clientX,size=data.settings[side];const drag=ev=>{data.settings[side]=Math.max(185,Math.min(450,size+(ev.clientX-start)*(side==='right'?-1:1)));theme()};document.addEventListener('pointermove',drag);document.addEventListener('pointerup',()=>{document.removeEventListener('pointermove',drag);dirty()},{once:true})})
document.querySelector('#dialog').addEventListener('click',e=>{if(e.target===e.currentTarget){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeModal()}})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&data)flush()});window.addEventListener('pagehide',()=>{if(data)flush()});window.addEventListener('beforeunload',e=>{if(changes!==written){e.preventDefault();e.returnValue=''}})
matchMedia('(prefers-color-scheme: light)').addEventListener('change',()=>{if(data)theme()})
async function init(){try{const stored=await read();data=stored||M.seed();if(!data.settings.compact){data.settings.size=12;data.settings.compact=true;delete data.settings.graph;dirty()}Object.assign(graphState,data.settings.graph||{});if(!stored){dirty();await flush()}bindEditing(ctx);const id=location.hash.match(/^#note=([\w-]+)$/)?.[1];if(id&&w().notes.some(n=>n.id===id&&!n.trash))open(id);else freshSpace()
 window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#note='))open(location.hash.slice(6))})
 if(!location.search.includes('desktop=1')&&'serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>notice('Офлайн-копия недоступна в этом браузере'))
 }catch(e){root.textContent='Не удалось открыть хранилище. '+e.message}}
let closeState=''
window.nexusClosing=()=>{
 if(written===changes)return 'ready'
 if(!closeState){
  closeState='pending'
  flush().then(()=>{closeState=written===changes?'ready':'failed'})
 }
 if(closeState==='failed'){closeState='';return 'failed'}
 return closeState
}
init()

