export type Kind = 'p'|'h1'|'h2'|'h3'|'h4'|'h5'|'h6'|'task'|'quote'|'code'|'bullet'|'number'|'divider'|'callout'|'details'|'table'|'image'|'file'|'math'|'diagram'|'toc'
export type Block = {id:string, kind:Kind, text:string, html?:string, done?:boolean, level?:number, priority?:string, due?:string, description?:string, completed?:string, asset?:string}
export type Property = {name:string, type:string, value:string, options?:string[]}
export type Tag = {id:string, name:string}
export type Note = {id:string, group:string, title:string, status:string, priority:string, due:string, tags:string[], props:Property[], blocks:Block[], created:string, updated:string, viewed:string, favorite:boolean, pinned:boolean, archived:boolean, trash:string, icon:string, color:string, demo?:boolean}
export type Group = {id:string, parentId:string, name:string, color:string, icon:string, trash:string, favorite:boolean, demo?:boolean}
export type Edge = {id:string, from:string, to:string, type:string, directed:boolean, description:string}
export type Asset = {id:string,name:string,data:string}
export type Workspace = {id:string,name:string, groups:Group[],notes:Note[],tags?:Tag[],links:Edge[],assets:Asset[],history:{note:string,time:string,snapshot:Note}[],templates:{id:string,name:string,blocks:Block[]}[],positions:Record<string,{x:number,y:number}>,views:{id:string,name:string,query:string,hideDone?:boolean,sort?:string,groupBy?:string,property?:string,value?:string}[]}
export type Data = {schema:1,active:string,spaces:Workspace[],settings:Record<string,any>}
export const uid = () => crypto.randomUUID()
export const now = () => new Date().toISOString()
export const dateKey = (d = new Date()) => [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
export const statuses = ['Без статуса','Запланировано','В процессе','Приостановлено','Выполнено']
export const priorities = ['Обычный','Низкий','Средний','Высокий']
export const kinds:Kind[] = ['p','h1','h2','h3','h4','h5','h6','task','quote','code','bullet','number','divider','callout','details','table','image','file','math','diagram','toc']
export function block(kind:Kind='p', text=''):Block {return {id:uid(),kind,text,...(kind==='task'?{done:false,priority:'Обычный',due:'',level:0}:{})}}
export function group(name:string,parentId=''):Group {return {id:uid(),name,parentId,icon:'folder',color:'#9c8ae8',trash:'',favorite:false}}
export function note(title:string, group=''):Note {
 const time=now()
 return {id:uid(),group,title,blocks:[block('task')],created:time,updated:time,viewed:time,status:statuses[0],priority:priorities[0],due:'',tags:[],props:[],favorite:false,pinned:false,archived:false,trash:'',icon:'file-text',color:'#a295ed'}
}
export function workspace(name:string):Workspace {return {id:uid(),name,groups:[],notes:[],tags:[],links:[],assets:[],history:[],templates:[],positions:{},views:[]}}
export function syncTags(w:Workspace){
 const tags=w.tags??(w.tags=[]),names=new Set(tags.map(t=>t.name))
 for(const note of w.notes)for(const name of note.tags)if(!names.has(name)){tags.push({id:uid(),name});names.add(name)}
}
export function ancestors(w:Workspace,id:string):Group[] {
 const result:Group[]=[], seen=new Set<string>()
 const byId=new Map(w.groups.map(g=>[g.id,g]))
 while(id && !seen.has(id)){seen.add(id);const g=byId.get(id);if(!g)break;result.unshift(g);id=g.parentId}
 return result
}
export function descendants(w:Workspace,id:string){return w.groups.filter(g=>ancestors(w,g.id).some(a=>a.id===id))}
export function move(w:Workspace,id:string,dest:string){
 if(dest && !w.groups.some(g=>g.id===dest&&!g.trash))throw Error('Группа назначения недоступна')
 const g=w.groups.find(g=>g.id===id), n=w.notes.find(n=>n.id===id)
 if(g){if(ancestors(w,dest).some(a=>a.id===id))throw Error('Нельзя переместить группу в её собственную ветвь');g.parentId=dest}
 else if(n){n.group=dest;n.updated=now()}
}
export function trash(w:Workspace,id:string){
 const g=w.groups.find(x=>x.id===id)
 if(g){const ids=new Set(descendants(w,id).map(x=>x.id));w.groups.forEach(x=>{if(ids.has(x.id)&&!x.trash)x.trash=id});w.notes.forEach(n=>{if(ids.has(n.group)&&!n.trash)n.trash=id})}
 else {const n=w.notes.find(x=>x.id===id);if(n)n.trash=id}
}
export function restore(w:Workspace,id:string){
 const items=[...w.groups,...w.notes], item=items.find(x=>x.id===id)
 if(!item)return
 const selected=new Set(('parentId' in item?descendants(w,id).map(x=>x.id):[]))
 const batch=item.trash
 const restored=items.filter(x=>x.id===id || (x.trash===batch && (selected.has(x.id)||('group' in x&&selected.has(x.group)))))
 restored.forEach(x=>x.trash='')
 const valid=new Set(w.groups.filter(g=>!g.trash).map(g=>g.id))
 restored.forEach(x=>{if('parentId' in x){if(!valid.has(x.parentId))x.parentId=''}else if(!valid.has(x.group))x.group=''})
}
export function purge(w:Workspace,id:string){
 const gs=new Set(w.groups.some(g=>g.id===id&&g.trash)?descendants(w,id).filter(g=>g.trash).map(g=>g.id):[])
 const ns=new Set(w.notes.filter(n=>n.trash&&(n.id===id||gs.has(n.group))).map(n=>n.id))
 w.notes=w.notes.filter(n=>!ns.has(n.id));w.groups=w.groups.filter(g=>!gs.has(g.id));w.links=w.links.filter(l=>!ns.has(l.from)&&!ns.has(l.to));w.history=w.history.filter(h=>!ns.has(h.note))
 for(const n of ns)delete w.positions[n]
}
export const tasks=(n:Note)=>n.blocks.filter(b=>b.kind==='task')
export function completed(n:Note){
 const items=tasks(n)
 return items.length>0&&items.every(b=>b.done===true)
}
export function progress(bs:Block[]){const ts=bs.filter(b=>b.kind==='task');return ts.length?Math.round(ts.filter(b=>b.done).length*100/ts.length):null}
export function folderProgress(w:Workspace){
 const totals=new Map(w.groups.filter(g=>!g.trash).map(g=>[g.id,{done:0,total:0,parent:g.parentId}]))
 for(const note of w.notes){
  if(note.trash||note.archived||!totals.has(note.group))continue
  const items=tasks(note),done=items.filter(item=>item.done===true).length,seen=new Set<string>()
  for(let id=note.group; totals.has(id)&&!seen.has(id);){
   seen.add(id)
   const count=totals.get(id)!
   count.done+=done
   count.total+=items.length
   id=count.parent
  }
 }
 return new Map([...totals].map(([id,{done,total}])=>[id,total?Math.min(done===total?100:99,Math.round(done*100/total)):0]))
}
export function touch(w:Workspace,n:Note){if(!w.history.some(h=>h.note===n.id&&h.time===n.updated)){w.history.unshift({note:n.id,time:n.updated,snapshot:structuredClone(n)});w.history=w.history.filter((h,i,a)=>h.note!==n.id||a.slice(0,i).filter(x=>x.note===n.id).length<40)}n.updated=now()}
export function cloneBlocks(bs:Block[]){return bs.map(b=>({...structuredClone(b),id:uid()}))}
const indexes=new WeakMap<Workspace,Map<string,string>>()
export function invalidateSearch(w:Workspace){indexes.delete(w)}
export function searchText(w:Workspace,n:Note){
 let index=indexes.get(w)
 if(!index){
  const paths=new Map<string,string[]>()
  for(const g of w.groups)paths.set(g.id,ancestors(w,g.id).map(x=>x.name))
  index=new Map()
  for(const note of w.notes)index.set(note.id,searchFields(note,paths.get(note.group)||[]))
  indexes.set(w,index)
 }
 return index.get(n.id)||''
}
function searchFields(n:Note, folders:string[]){
 return [n.title,n.due,n.created,n.updated,...folders,...n.props.map(p=>p.name+' '+p.value),...n.blocks.map(b=>[b.text,b.description,b.due].join(' '))].join(' ').toLocaleLowerCase('ru')
}
export function seed():Data {
 const w=workspace('Моё пространство'),study=group('Учёба'),code=group('Программирование',study.id),math=group('Математика',study.id),projects=group('Проекты'),personal=group('Личное')
 w.groups.push(study,code,math,projects,personal);w.groups.forEach(g=>g.demo=true)
 const a=note('Алгоритмы C++',code.id);a.favorite=true;a.pinned=true
 a.blocks=[block('p','Конспект по базовым алгоритмам: от сортировки массивов до эффективного поиска данных.'),block('h2','План изучения'),...['Сортировка выбором','Сортировка слиянием','Быстрая сортировка','Бинарный поиск'].map((t,i)=>({...block('task',t),done:i<2})),block('h2','Заметки к практике'),block('callout','Сравнивайте алгоритмы по времени выполнения и объёму дополнительной памяти.')]
 w.notes.push(a)
 const samples=[['Структуры данных','Способы хранения и организации данных. Стек работает по принципу «последним пришёл — первым вышел».'],['Массивы','Элементы массива доступны по индексу.'],['Бинарный поиск','На каждой итерации область поиска в отсортированном массиве уменьшается вдвое.'],['Конспекты лекций','Записывайте определения и примеры после каждой лекции.'],['Сортировки','Сортировка слиянием делит массив на части и объединяет отсортированные последовательности.']]
 samples.forEach(([title,body],i)=>{const n=note(title,code.id);n.blocks=[block('p',body)];if(i===1)n.blocks.push({...block('bullet','Операции с массивами')},{...block('bullet','Доступ по индексу'),level:1});w.notes.push(n)})

 w.notes.forEach(n=>n.demo=true);a.viewed=now()
 syncTags(w)
 return {schema:1,active:w.id,spaces:[w],settings:{theme:'dark',accent:'#9981ff',size:12,compact:true,delay:480,left:252,right:286,sort:'manual',lang:'ru',tour:false}}
}
export function validate(data:unknown):asserts data is Data {
 const fail=()=>{throw Error('Некорректная структура резервной копии')}
 const obj=(v:any)=>v!==null&&typeof v==='object'&&!Array.isArray(v)
 const strings=(o:any,keys:string[])=>obj(o)&&keys.every(k=>typeof o[k]==='string')
 const arr=(x:any)=>Array.isArray(x)
 const d=data as Data
 if(!obj(d)||d.schema!==1||!obj(d.settings)||!arr(d.spaces)||!d.spaces.length||!d.spaces.some(w=>w.id===d.active))fail()
 const unique=(list:{id:string}[])=>list.every(x=>x&&typeof x.id==='string'&&/^[\w-]{1,128}$/.test(x.id)&&!['__proto__','prototype','constructor'].includes(x.id))&&new Set(list.map(x=>x.id)).size===list.length
 const validId=(id:unknown)=>typeof id==='string'&&/^[\w-]{1,128}$/.test(id)
 const checkBlock=(b:Block)=>strings(b,['id','text'])&&validId(b.id)&&kinds.includes(b.kind)&&
  ['html','asset','priority','due','description','completed'].every(k=>!(k in b)||typeof b[k as keyof Block]==='string')&&
  (b.level===undefined||Number.isInteger(b.level)&&b.level>=0&&b.level<=1000)&&
  (b.done===undefined||typeof b.done==='boolean')
 const checkNote=(n:Note)=>strings(n,['id','group','title','status','priority','due','created','updated','viewed','trash','icon','color'])&&arr(n.tags)&&n.tags.every(t=>typeof t==='string')&&arr(n.props)&&n.props.every(p=>strings(p,['name','type','value'])&&(p.options===undefined||Array.isArray(p.options)&&p.options.every(v=>typeof v==='string')))&&arr(n.blocks)&&unique(n.blocks)&&n.blocks.every(checkBlock)
 if(!unique(d.spaces))fail()
 const settings=d.settings
 if(!['light','dark','system'].includes(settings.theme)||!/^#[0-9a-f]{6}$/i.test(settings.accent)||
   !['left','right','size','delay'].every(k=>Number.isFinite(settings[k]))||
   (settings.keys&&(!obj(settings.keys)||!Object.values(settings.keys).every(v=>typeof v==='string')))||
   (settings.widgets&&(!arr(settings.widgets)||!settings.widgets.every((v:unknown)=>typeof v==='string'))))fail()
 if(settings.graph){
  const graph=settings.graph
  if(!obj(graph)||!Array.isArray(graph.pan)||graph.pan.length!==2||!graph.pan.every(Number.isFinite)||
   !Number.isFinite(graph.zoom)||!Number.isFinite(graph.depth)||!strings(graph,['mode','group','tag','search','color','selected']))fail()
 }
 for(const w of d.spaces){
  if(!strings(w,['id','name'])||![w.notes,w.groups,w.links,w.assets,w.history,w.templates,w.views].every(arr)||!obj(w.positions)||!unique([...w.notes,...w.groups,...w.links,...w.assets,...w.templates,...w.views]))fail()
  const gs=new Set(w.groups.map(g=>g.id)),ns=new Set(w.notes.map(n=>n.id))
  if(w.tags!==undefined&&(!arr(w.tags)||!unique(w.tags)||!w.tags.every(t=>strings(t,['name']))))fail()
  for(const g of w.groups)if(!strings(g,['name','parentId','icon','color','trash'])||(g.parentId&&!gs.has(g.parentId))||ancestors(w,g.parentId).some(p=>p.id===g.id))fail()
  for(const n of w.notes)if(!checkNote(n)||(n.group&&!gs.has(n.group))||![n.created,n.updated,n.viewed].every(v=>Number.isFinite(Date.parse(v))))fail()
  if(!Object.values(w.positions).every(p=>obj(p)&&Number.isFinite(p.x)&&Number.isFinite(p.y)))fail()
  for(const l of w.links)if(!strings(l,['from','to','type','description'])||!ns.has(l.from)||!ns.has(l.to)||l.from===l.to)fail()
  if(!w.assets.every(a=>strings(a,['name','data'])&&/^data:[^,]*;base64,[A-Za-z0-9+/=\s]*$/.test(a.data))||!w.templates.every(t=>strings(t,['name'])&&arr(t.blocks)&&unique(t.blocks)&&t.blocks.every(checkBlock))||!w.history.every(h=>strings(h,['time','note'])&&ns.has(h.note)&&h.snapshot.id===h.note&&checkNote(h.snapshot)&&[h.time,h.snapshot.updated,h.snapshot.created].every(v=>Number.isFinite(Date.parse(v))))||!w.views.every(v=>strings(v,['name','query'])))fail()
 }
}

export function treeGraph(w, focus=''){
 const path=focus?new Set(ancestors(w,w.notes.find(n=>n.id===focus)?.group||'').map(g=>g.id)):null
 const nodes=[
  ...w.groups.filter(g=>!g.trash&&(!path||path.has(g.id))).map(g=>({id:g.id,title:g.name,parent:g.parentId,folder:true,color:g.color})),
  ...w.notes.filter(n=>!n.trash&&(!n.archived||n.id===focus)&&(!focus||n.id===focus)).map(n=>({id:n.id,title:n.title,parent:n.group,folder:false,color:n.color,completed:completed(n)}))
 ]
 const ids=new Set(nodes.map(n=>n.id))
 const edges=nodes.filter(n=>ids.has(n.parent)).map(n=>({id:n.id,from:n.parent,to:n.id,directed:true}))
 return {nodes,edges}
}
