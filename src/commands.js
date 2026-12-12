import * as M from './model.js'
import {esc,btn,icon,notice,modal,form,ask,closeModal,opt,fmt} from './ui.js'
import {parseMarkdown,toMarkdown} from './editor.js'
import {templateNames,templateBodies,widgets,nav} from './pages.js'
import {graphState} from './graph.js'
import {transfers} from './transfer.js'
import {editorActions,shortcuts} from './editing.js'
export function actions(c){
 const {w,n,s,edit,refresh,render,open,go,dirty}=c
 const find=id=>[...w().notes,...w().groups].find(x=>x.id===id)
 const title=x=>x?.title||x?.name||'Без названия'
 const field=(key,label,value='',options)=>({key,label,value,options})
 const groups=()=>[['','Корень пространства'],...w().groups.filter(g=>!g.trash).map(g=>[g.id,M.ancestors(w(),g.id).map(a=>a.name).join(' / ')])]
 const notes=()=>w().notes.filter(n=>!n.trash)
 const choose=(heading,rows)=>modal(heading,`<div class="menulist">${rows.map(([key,label,glyph,id])=>btn(key,label,glyph||'chevron-right','menuitem',id||'')).join('')}</div>`)
 function makeNote(parent=s.group){
  closeModal()
  const siblings=new Set(w().notes.filter(x=>!x.trash&&x.group===parent).map(x=>x.title))
  let title='Новая заметка', number=2
  while(siblings.has(title))title='Новая заметка '+number++
  const item=M.note(title,parent)
  item.blocks=[M.block('task')]
  w().notes.push(item)
  open(item.id)
  const heading=document.querySelector('[data-title]')
  heading.focus()
  const selection=getSelection()
  selection.selectAllChildren(heading)
 }
 function makeGroup(parent=''){form('Новая папка',[{...field('name','Название'),required:true},field('parent','Родительская папка',parent,groups())],d=>{const g=M.group(d.name.trim()||'Новая папка',d.parent);w().groups.push(g);for(const a of M.ancestors(w(),g.id))s.expanded.add(a.id);go('group',g.id);refresh()},'Создать')}
 function remove(id){const x=find(id);if(!x)return;const finish=()=>{M.trash(w(),id);s.tabs=s.tabs.filter(k=>!w().notes.find(n=>n.id===k)?.trash);if(s.page==='note'&&!n()||s.page==='group'&&find(s.group)?.trash)go('trash');refresh();notice('Перемещено в корзину');const a=document.createElement('button');a.textContent='Отменить';a.onclick=()=>{M.restore(w(),id);refresh();notice('Восстановлено')};document.querySelector('#toast').append(a)}
 if('parentId' in x){const gs=M.descendants(w(),id),ids=new Set(gs.map(g=>g.id));ask('Удалить группу «'+x.name+'»?','В корзину будут перемещены вложенные группы ('+(gs.length-1)+') и заметки ('+w().notes.filter(n=>ids.has(n.group)&&!n.trash).length+').',finish,'В корзину')}else finish()}
 let copied=''
 function duplicate(id,destination,batch=false){const item=find(id);if(!item)return;const map=new Map,ns=new Map
 function copyNote(note,group,isRoot=false){const copy={...structuredClone(note),id:M.uid(),group,title:note.title+(isRoot?' — копия':''),blocks:M.cloneBlocks(note.blocks),created:M.now(),updated:M.now(),demo:false};w().notes.push(copy);ns.set(note.id,copy.id);return copy}
 if('parentId' in item){const sub=M.descendants(w(),id).filter(g=>!g.trash);for(const g of sub)map.set(g.id,M.uid());for(const g of sub)w().groups.push({...g,id:map.get(g.id),name:g.name+(g.id===id?' — копия':''),parentId:g.id===id&&destination!==undefined?destination:map.get(g.parentId)||g.parentId,demo:false});for(const note of [...w().notes])if(map.has(note.group)&&!note.trash)copyNote(note,map.get(note.group));if(!batch)go('group',map.get(id))}else {const copy=copyNote(item,destination??item.group,true);if(!batch)open(copy.id)}
 if(!batch)refresh()}
 const palette=(onlyNotes=false)=>{modal(onlyNotes?'Поиск по пространству':'Палитра команд',`<div class="palinput">${icon('search')}<input id="palquery" placeholder="Название, текст или команда" autocomplete="off"></div><div class="palfilters"><select id="palscope"><option>Все</option><option>Заметки</option><option>Группы</option><option>Команды</option></select><select id="palsort"><option>По совпадению</option><option>По названию</option><option>По изменению</option></select></div><div id="results"></div>`,true)
 const q=document.querySelector('#palquery'),box=document.querySelector('#results'),scope=document.querySelector('#palscope'),sort=document.querySelector('#palsort')
 const matches=(text,term)=>{const index=text.toLowerCase().indexOf(term);return index<0||!term?esc(text):esc(text.slice(0,index))+'<mark>'+esc(text.slice(index,index+term.length))+'</mark>'+esc(text.slice(index+term.length))}
 function results(){const term=q.value.toLocaleLowerCase('ru').trim(),rows=[];for(const note of notes()){const body=M.searchText(w(),note);if(!body.includes(term))continue;const line=note.blocks.find(b=>b.text.toLowerCase().includes(term))?.text||M.ancestors(w(),note.group).map(g=>g.name).join(' / ');rows.push(['open',note.id,note.title,'file-text',line,'Заметки',note.updated])}
 for(const g of w().groups)if(!g.trash&&g.name.toLowerCase().includes(term))rows.push(['group',g.id,g.name,'folder','','Группы',''])
 if(!onlyNotes)for(const [key,label,glyph,id] of [['new','Новая заметка','plus',''],['newgroup','Новая папка','folder',''],...Object.entries(nav).map(([id,[label,glyph]])=>['nav',label,glyph,id])])if(label.toLowerCase().includes(term))rows.push([key,id,label,glyph,'Команда','Команды',''])
 if(sort.value==='По названию')rows.sort((a,b)=>a[2].localeCompare(b[2],'ru'));else if(sort.value==='По изменению')rows.sort((a,b)=>b[6].localeCompare(a[6]));else rows.sort((a,b)=>Number(b[2].toLowerCase().includes(term))-Number(a[2].toLowerCase().includes(term)))
 box.innerHTML=rows.filter(r=>scope.value==='Все'||r[5]===scope.value).slice(0,100).map(([key,id,label,glyph,preview])=>`<button class="result" data-key="${key}" data-target="${esc(id)}">${icon(glyph)}<span>${matches(label,term)}<small>${matches(preview.slice(0,160),term)}</small></span>${icon('arrow-up-right',13)}</button>`).join('')||'<p class="muted">Ничего не найдено</p>'}
 q.oninput=results;scope.onchange=sort.onchange=results;box.onclick=e=>{const b=e.target.closest('.result');if(b){closeModal();c.act(b.dataset.key,b.dataset.target)}};document.querySelector('.dialogbody').onkeydown=e=>{const bs=[...box.querySelectorAll('button')],i=bs.indexOf(document.activeElement);if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();bs[(i+(e.key==='ArrowDown'?1:-1)+bs.length)%bs.length]?.focus()}else if(e.key==='Enter'&&document.activeElement===q){e.preventDefault();bs[0]?.click()}};q.focus();results()}
 const a={
 ...transfers(c),...editorActions(c),new:()=>makeNote(s.page==='group'?s.group:s.page==='note'?n()?.group||'':''),'new-in':id=>makeNote(id),newgroup:()=>makeGroup(s.group),'newgroup-root':()=>makeGroup(),'subgroup':makeGroup,
 search:()=>palette(true),palette:()=>palette(false),
 notemenu:id=>{const x=find(id)||n();if(!x)return;choose(x.title,[['rename','Переименовать','pencil'],['favorite',x.favorite?'Убрать из избранного':'В избранное','star'],['pin',x.pinned?'Открепить':'Закрепить','pin'],['move','Переместить','move'],['dup','Дублировать','copy'],['tree-copy','Копировать','copy'],['copylink','Скопировать внутреннюю ссылку','link-2'],['appearance','Иконка и цвет','palette'],['split','Параллельный просмотр','columns-2'],['versions','История изменений','history'],['export','Экспортировать','download'],['archive',x.archived?'Извлечь из архива':'В архив','archive'],['delete','В корзину','trash-2']].map(r=>[...r,x.id]))},
 groupmenu:id=>{const x=find(id);choose(x.name,[['new-in','Создать заметку','file-plus'],['subgroup','Создать подпапку','folder-plus'],['rename','Переименовать','pencil'],['appearance','Иконка и цвет','palette'],['favorite',x.favorite?'Убрать из избранного':'В избранное','star'],['move','Переместить','move'],['dup','Дублировать','copy'],['tree-copy','Копировать','copy'],...(copied?[['tree-paste','Вставить копию','files']]:[]),['delete','В корзину','trash-2']].map(r=>[...r,id]))},
 'tree-copy':id=>{copied=id;closeModal();notice('Скопировано. Выберите «Вставить копию» в меню группы.')},
 'tree-paste':id=>{if(!find(copied)||find(copied).trash){notice('Исходный объект недоступен');return}closeModal();duplicate(copied,id)},
 rename:id=>{const x=find(id)||n();if(x)form('Переименовать',[{...field('name','Название',title(x)),required:true}],d=>{if('title' in x){edit(x);x.title=d.name.trim()||'Без названия'}else x.name=d.name.trim()||'Группа';refresh()})},
 appearance:id=>{const x=find(id)||n();form('Иконка и цвет',[field('icon','Иконка',x.icon,[['folder','Папка'],['file-text','Документ'],['code','Код'],['book-open','Книга'],['star','Звезда'],['flag','Флаг']]),{...field('color','Цвет',x.color),type:'color'}],d=>{x.icon=d.icon;x.color=d.color;refresh()})},
 favorite:id=>{closeModal();const x=find(id)||n();x.favorite=!x.favorite;refresh()},pin:id=>{closeModal();const x=find(id)||n();x.pinned=!x.pinned;refresh()},archive:id=>{closeModal();const x=find(id)||n();x.archived=!x.archived;if(x.archived)go('archive');refresh()},dup:id=>{closeModal();duplicate(id)},delete:id=>{closeModal();remove(id)},restore:id=>{M.restore(w(),id);refresh();notice('Восстановлено')},purge:id=>ask('Окончательно удалить?','Вернуть этот объект и его содержимое можно будет только из резервной копии.',()=>{M.purge(w(),id);refresh()},'Удалить навсегда'),'empty-trash':()=>ask('Очистить корзину?','Все объекты в корзине будут удалены окончательно.',()=>{for(const x of [...w().notes,...w().groups])if(x.trash)M.purge(w(),x.id);refresh()},'Очистить'),
 move:id=>{const x=find(id);form('Переместить «'+title(x)+'»',[field('dest','Группа',x.parentId||x.group||'',groups().filter(([key])=>key!==id&&!M.ancestors(w(),key).some(g=>g.id===id)))],d=>{M.move(w(),id,d.dest);refresh()})},
 bulk:()=>{
  const selected=[...s.selection].filter(id=>find(id))
  if(!selected.length)return
  const restoring=s.page==='trash'&&s.selectMode==='list'
  const roots=selected.filter(id=>{
   const item=find(id)
   return !M.ancestors(w(),item.parentId||item.group).some(g=>s.selection.has(g.id)&&(!restoring||g.trash===item.trash))
  })
  const finish=()=>{
   c.resetSelection()
   s.tabs=s.tabs.filter(id=>find(id)&&!find(id).trash)
   if((s.page==='note'&&!n())||(s.page==='group'&&find(s.group)?.trash))go('all')
   refresh()
   notice('Обработано объектов: '+selected.length)
  }
  if(restoring){
   ask('Восстановить выбранные элементы?',String(selected.length)+' объектов',()=>{
    for(const id of roots)M.restore(w(),id)
    finish()
   },'Восстановить')
   return
  }
  const destinations=groups().filter(([id])=>!M.ancestors(w(),id).some(g=>s.selection.has(g.id)))
  form('Выбрано элементов: '+selected.length,[
   field('action','Действие','Переместить',['Переместить','В корзину','Дублировать']),
   field('dest','Папка назначения','',destinations)
  ],d=>{
   if(d.action==='В корзину'){
    const copy=structuredClone(w())
    for(const id of roots)M.trash(copy,id)
    const total=copy.notes.concat(copy.groups).filter(item=>item.trash&&!find(item.id)?.trash).length
    ask('Переместить в корзину?','Выбрано: '+selected.length+'. Всего с содержимым папок: '+total+'.',()=>{
     for(const id of roots)M.trash(w(),id)
     finish()
    },'В корзину')
    return
   }
   if(d.action==='Дублировать'){
    for(const id of roots)duplicate(id,undefined,true)
   }else{
    const copy=structuredClone(w())
    for(const id of roots)M.move(copy,id,d.dest)
    Object.assign(w(),copy)
    if(d.dest)s.expanded.add(d.dest)
   }
   finish()
  },'Применить')
  const action=document.querySelector('dialog [name=action]')
  action.onchange=()=>{document.querySelector('dialog [name=dest]').closest('label').hidden=action.value!=='Переместить'}
 },
 metadata:()=>{const note=n();form('Срок заметки',[{key:'due',label:'Срок',type:'date',value:note.due}],d=>{edit(note);note.due=d.due;refresh()})},
 property:id=>{const note=n(),previous=id===''?null:note.props[Number(id)];form('Пользовательское свойство',[
 {...field('name','Имя',previous?.name),required:true},field('type','Тип',previous?.type||'Текст',['Текст','Число','Дата','Флажок','Выбор','Множественный выбор','URL','Ссылка на заметку']),
 field('options','Варианты для выбора через запятую',previous?.options?.join(', ')),
 ...(previous?[field('action','Действие','Изменить',['Изменить','Удалить'])]:[])
 ],d=>{if(d.action==='Удалить'){edit(note);note.props=note.props.filter(p=>p!==previous);refresh();return}
 const options=[...new Set(d.options.split(',').map(t=>t.trim()).filter(Boolean))],multi=d.type==='Множественный выбор'
 if((d.type==='Выбор'||multi)&&!options.length)throw Error('Для этого типа укажите варианты выбора')
 const opts=d.type==='Флажок'?['Да','Нет']:d.type==='Ссылка на заметку'?notes().map(n=>[n.id,n.title]):multi||d.type==='Выбор'?options:undefined
 form(d.name,[{...field('value','Значение',multi?(previous?.value||'').split(', '):previous?.value||'',opts),multiple:multi,type:({'Число':'number','Дата':'date','URL':'url'}[d.type]||'text')}],v=>{edit(note);note.props=note.props.filter(p=>p!==previous&&p.name!==d.name);note.props.push({name:d.name,type:d.type,options,value:multi?v.value.join(', '):v.value});refresh()})
 })},
 copylink:async id=>{closeModal();await navigator.clipboard.writeText(location.origin+location.pathname+'#note='+id);notice('Ссылка скопирована')},
 split:id=>{const ns=notes().filter(x=>x.id!==id);if(!ns.length){notice('Создайте вторую заметку');return}form('Параллельный просмотр',[field('other','Открыть рядом',ns[0].id,ns.map(n=>[n.id,n.title]))],d=>{open(id);s.split=d.other;render()})},
 versions:id=>{const note=find(id)||n();const hs=w().history.filter(h=>h.note===note.id);modal('История изменений',hs.map((h,i)=>`<details><summary>${esc(new Date(h.time).toLocaleString('ru'))} · ${esc(h.snapshot.title)}</summary><p>${esc(h.snapshot.blocks.map(b=>b.text).join(' ').slice(0,400))}</p>${btn('revert','Восстановить','rotate-ccw','secondary',w().history.indexOf(h)+'')}</details>`).join('')||'<p>Версий пока нет.</p>')},revert:id=>{const h=w().history[+id],note=find(h.note);ask('Восстановить версию?','Текущее состояние появится в истории.',()=>{edit(note);Object.assign(note,structuredClone(h.snapshot),{group:note.group,trash:note.trash,updated:M.now()});refresh()},'Восстановить')},
 'save-template':id=>{const note=find(id)||n();form('Сохранить шаблон',[{...field('name','Название',note.title),required:true}],d=>{w().templates.push({id:M.uid(),name:d.name,blocks:M.cloneBlocks(note.blocks)});refresh()})},templates:()=>{choose('Мои шаблоны',w().templates.map(t=>['edit-template',t.name,'pencil',t.id]));if(!w().templates.length)document.querySelector('.dialogbody').textContent='Сохраните заметку как шаблон через её меню.'},
 'edit-template':id=>{const t=w().templates.find(t=>t.id===id);form('Изменить шаблон',[field('name','Название',t.name),{...field('text','Содержимое',toMarkdown(t)),type:'textarea'},field('action','Действие','Сохранить',['Сохранить','Удалить'])],d=>{if(d.action==='Удалить')w().templates=w().templates.filter(t=>t.id!==id);else{t.name=d.name;t.blocks=parseMarkdown(d.text,t.blocks)}refresh()})},
 filtermore:()=>{const fields=[...new Set(notes().flatMap(n=>n.props.map(p=>p.name)))];form('Параметры фильтра',[
 field('property','Фильтр по свойству',s.property,[['','Любое'],...fields]),
 field('value','Искомое значение',s.propertyValue),
 field('groupBy','Группировка по свойству',s.groupBy,[['','Без группировки'],...fields]),
 field('name','Сохранить представление как виртуальную группу')],d=>{
 Object.assign(s,{property:d.property,propertyValue:d.value,groupBy:d.groupBy})
 if(d.name.trim())w().views.push({id:M.uid(),name:d.name,query:s.query,sort:s.sort,groupBy:s.groupBy,property:s.property,value:s.propertyValue});refresh()})},
 taskfilters:()=>form('Фильтры задач',[field('taskGroup','Папка',s.taskGroup,[['','Все'],...groups().slice(1)])],d=>{Object.assign(s,d);render()}),
 daily:()=>{let note=notes().find(n=>(n.daily||n.tags.includes('Ежедневник'))&&n.due===s.calDate);if(!note){note=M.note('Дневник · '+fmt(s.calDate+'T12:00:00'));note.daily=true;note.due=s.calDate;note.blocks=[M.block('task')];w().notes.push(note)}open(note.id);refresh()},
 widgets:()=>{const order=c.data.settings.widgets||widgets;form('Блоки главной страницы',[{...field('order','Названия по одному на строку. Измените порядок или удалите строку.',order.join('\n')),type:'textarea'}],d=>{c.data.settings.widgets=[...new Set(d.order.split('\n').map(x=>x.trim()).filter(x=>widgets.includes(x)))];refresh()})},
 workspace:()=>choose('Рабочие пространства',[...c.data.spaces.map(x=>['switchspace',x.name,x.id===c.data.active?'circle-check':'layers',x.id]),['newspace','Новое пространство','plus']]),switchspace:id=>{closeModal();c.data.active=id;c.freshSpace();refresh()},newspace:()=>form('Новое пространство',[{...field('name','Название'),required:true}],d=>{const space=M.workspace(d.name);c.data.spaces.push(space);c.data.active=space.id;c.freshSpace();refresh()}),
 'demo-remove':()=>ask('Убрать демонстрационные данные?','Примеры попадут в корзину. Ваши заметки и группы внутри демонстрационных папок будут перенесены в корень.',()=>{const ids=new Set(w().groups.filter(g=>g.demo).map(g=>g.id));w().groups.forEach(g=>{if(!g.demo&&ids.has(g.parentId))g.parentId=''});w().notes.forEach(n=>{if(!n.demo&&ids.has(n.group))n.group=''});w().groups.filter(x=>x.demo&&!x.trash).forEach(g=>M.trash(w(),g.id));w().notes.filter(x=>x.demo&&!x.trash).forEach(n=>M.trash(w(),n.id));refresh()},'Убрать'),
 notifications:async()=>{if(c.data.settings.notify){c.data.settings.notify=false;refresh();return}if(!('Notification' in window)){notice('Браузер не поддерживает уведомления');return}const perm=await Notification.requestPermission();c.data.settings.notify=perm==='granted';refresh();notice(perm==='granted'?'Напоминания включены':'Браузер не дал разрешение на уведомления')},
 shortcuts:()=>form('Горячие клавиши',Object.entries({...shortcuts,...c.data.settings.keys}).map(([k,v])=>field(k,k,v)),d=>{if(new Set(Object.values(d)).size!==Object.values(d).length)throw Error('Сочетания должны быть уникальными');c.data.settings.keys=d;refresh()}),
 tour:()=>{c.data.settings.tour=true;dirty();document.querySelector('.tourinvite')?.remove();const steps=[['Дерево заметок','Слева выберите группу или создайте заметку.','.sidebar'],['Редактор','Введите текст, добавьте чек-лист или откройте меню блоков клавишей /.','.document'],['Инспектор','Здесь находятся свойства заметки и граф её связей.','.inspector']];let i=0;function step(){document.querySelector('.touractive')?.classList.remove('touractive');const [h,b,q]=steps[i];document.querySelector(q)?.classList.add('touractive');modal(h,'<p>'+b+'</p><button id="tour-next" class="primary">'+(i===2?'Готово':'Далее')+'</button>');document.querySelector('#tour-next').onclick=()=>{i++;if(i===3){closeModal();render()}else step()}}step()},'tour-skip':()=>{c.data.settings.tour=true;refresh()}
 };return a
}
