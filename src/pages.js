import {completed,ancestors,descendants,progress,tasks,dateKey,searchText,statuses,priorities} from './model.js'
import {btn,icon,esc,opt,color,fmt} from './ui.js'
export const nav={home:['Главная','house'],inbox:['Входящие','inbox'],all:['Все заметки','files'],favorite:['Избранное','star'],recent:['Недавние','history'],tasks:['Мои задачи','list-checks'],calendar:['Календарь','calendar-days'],graph:['Граф связей','share-2'],archive:['Архив','archive'],trash:['Корзина','trash-2'],settings:['Настройки','settings'],help:['Справочный центр','circle-help']}
export const templateNames=['Пустая заметка','Конспект лекции','Подготовка к экзамену','Лабораторная работа','План проекта','Список задач','Ежедневник','Собрание','База знаний','Документация программного проекта']
export const templateBodies=['','# Тема лекции\n\n## Основные идеи\n- \n## Вопросы\n- [ ] Повторить материал','## Темы\n- [ ] Повторить теорию\n- [ ] Решить задачи','## Цель\n\n## Ход работы\n\n## Выводы','## Цель проекта\n\n## Этапы\n- [ ] Подготовить план','## Задачи\n- [ ] Первая задача','## План дня\n- [ ] Главное дело\n## Итоги дня','## Повестка\n\n## Решения\n\n## Действия\n- [ ] Отправить итоги','## Определение\n\n## Примеры\n\n## Источники','## Установка\n\n## Архитектура\n\n## Использование']
export const help=[
 ['Начало работы','Откройте демонстрационную заметку в дереве слева. Отметьте задачу и посмотрите, как меняется прогресс. Для своего материала создайте группу кнопкой + возле заголовка «Мои папки».'],
 ['Заметки и группы','Новая заметка попадёт в открытую группу. Меню по правой кнопке позволяет переименовать, переместить, продублировать или удалить объект. Перетащите заметку на папку, чтобы перенести её. Корневой уровень доступен в меню «Переместить».'],
 ['Блочный редактор','Щёлкните текст, чтобы редактировать. Enter создаёт следующий блок. Через / откройте список типов. Ручка слева от блока открывает действия и позволяет перетаскивать его. Табуляция меняет уровень пунктов списка.'],
 ['Справочник Markdown','В текстовом режиме используйте # для заголовков, - для списков, - [ ] и - [x] для задач, > для цитат и тройные обратные кавычки для кода. Выделение **текста** даёт жирное начертание.'],
 ['Чек-листы и задачи','Добавьте задачу кнопкой с чек-листом. Срок доступен через меню блока. В разделе «Мои задачи» доступны список, таблица и доска.'],
 ['Связи папок','Граф строится автоматически. Стрелка ведёт от родительской папки к подпапке и от папки к её заметкам. Переместите элемент, чтобы изменить путь.'],
 ['Граф знаний','Проведите двумя пальцами по тачпаду, чтобы переместить граф в любом направлении. Разведите пальцы для приближения или сведите для отдаления. Мышью перетаскивайте фон и меняйте масштаб колесом с Ctrl. Удерживайте узел, чтобы перенести его, или дважды нажмите, чтобы открыть заметку. Двойной щелчок по папке открывает её содержимое.'],
 ['Импорт и экспорт','В настройках можно импортировать Markdown, TXT, папку или дерево с отступами. В меню заметки есть экспорт в Markdown, TXT, HTML и печать в PDF.'],
 ['Резервная копия','В настройках скачайте JSON или ZIP. Копия включает все пространства, вложения, версии и настройки. Перед восстановлением приложение проверит структуру и попросит подтвердить замену.'],
 ['Горячие клавиши','Ctrl+N — заметка, Ctrl+Shift+N — группа, Ctrl+K — команды, Ctrl+Shift+F — поиск, Ctrl+F — найти в заметке, Ctrl+S — сохранить, Ctrl+W — закрыть вкладку. Esc закрывает диалог.'],
 ['Настройки и приватность','Выберите тему, цвет, размер текста и задержку сохранения. Заметки хранятся в IndexedDB этого браузера. Очистка данных сайта удаляет пространство, поэтому регулярно скачивайте копию.'],
 ['Организация базы знаний','Создавайте папки по темам и переносите в них списки дел. Названия папок в пути над заметкой открывают соответствующие разделы.'],
 ['Частые вопросы','Как вернуть заметку? Откройте корзину и нажмите «Восстановить». Как работать офлайн? Откройте приложение один раз на localhost или HTTPS и дождитесь установки офлайн-копии.']
]
export const head=(title,extra='')=>`<div class="pagehead"><div class="eyebrow">МОЁ ПРОСТРАНСТВО</div><div class="titlerow"><h1>${esc(title)}</h1>${extra}</div></div>`
export const empty=(text,glyph='files')=>`<div class="empty">${icon(glyph,31)}<p>${esc(text)}</p></div>`
export function selectionBar(scope,active){
 const start=btn('select-start','Выбрать','list-checks','select-start',scope)
 if(!active)return start
 return '<div class="selectbar">'+btn('select-end','Отмена','','cancel-select')+
 '<button type="button" class="primary" data-a="bulk" disabled>Действия (<span data-total>0</span>)</button></div>'
}
export const noteRow=(n,trash=false)=>`<div class="noterow"><input class="bulkcheck" type="checkbox" data-select="${n.id}" aria-label="Выбрать ${esc(n.title)}"><button data-a="${trash?'restore':'open'}" data-id="${n.id}" class="rowmain">${icon(completed(n)?'circle-check':n.icon)}<span>${esc(n.title)}<small>${completed(n)?'Выполнено · ':''}${esc(tasks(n).filter(b=>b.done).length+' из '+tasks(n).length+' дел')}</small></span></button><span class="rowdate">${esc(n.due||fmt(n.updated))}</span>${trash?btn('purge','Удалить навсегда','trash-2','ib',n.id):btn('notemenu','Действия с заметкой','ellipsis','ib',n.id)}</div>`
let virtualRows=null
export function bindVirtual(root,selected){
 const holder=root.querySelector('[data-virtual-notes]'),scroller=root.querySelector('.mainbody')
 if(!holder||!scroller||!virtualRows)return
 const {notes,trash}=virtualRows,rows=holder.firstElementChild
 let frame=0,last=''
 const update=()=>{frame=0;const top=scroller.getBoundingClientRect().top-holder.getBoundingClientRect().top
 const start=Math.max(0,Math.floor(top/52)-6),end=Math.min(notes.length,Math.max(start+1,Math.ceil((top+scroller.clientHeight)/52)+6))
 const key=start+':'+end;if(last===key)return;last=key
 rows.style.transform='translateY('+(start*52)+'px)';rows.innerHTML=notes.slice(start,end).map(n=>noteRow(n,trash)).join('')
 for(const el of rows.querySelectorAll('[data-select]'))el.checked=selected.has(el.dataset.select)
 }
 update();scroller.addEventListener('scroll',()=>{if(!frame)frame=requestAnimationFrame(update)},{passive:true})
}
function groupedRows(notes,property,trash,layout){
 if(!property&&layout!=='Карточки'&&notes.length>180){virtualRows={notes,trash};return '<div data-virtual-notes style="height:'+(notes.length*52)+'px"><div class="virtualwindow"></div></div>'}
 if(!property)return notes.map(n=>noteRow(n,trash)).join('')
 const groups=new Map()
 for(const n of notes){const value=n.props.find(p=>p.name===property)?.value||'Без значения';if(!groups.has(value))groups.set(value,[]);groups.get(value).push(n)}
 return [...groups].map(([value,ns])=>'<section><h3>'+esc(value)+'</h3>'+ns.map(n=>noteRow(n,trash)).join('')+'</section>').join('')
}
export function collection(w,s){
 const v=s.page,g=w.groups.find(g=>g.id===s.group),active=w.notes.filter(n=>!n.trash&&!n.archived)
 let ns=v==='trash'?w.notes.filter(n=>n.trash):v==='archive'?w.notes.filter(n=>n.archived&&!n.trash):active
 let gs=[]
 switch(v){case 'root':ns=ns.filter(n=>!n.group);gs=w.groups.filter(g=>!g.trash&&!g.parentId);break;case 'group':ns=ns.filter(n=>n.group===s.group);gs=w.groups.filter(x=>x.parentId===s.group&&!x.trash);break;case 'inbox':ns=ns.filter(n=>!n.group);break;case 'favorite':ns=ns.filter(n=>n.favorite);gs=w.groups.filter(x=>x.favorite&&!x.trash);break;case 'recent':ns=[...ns].sort((a,b)=>b.viewed.localeCompare(a.viewed));break;case 'tag':ns=ns.filter(n=>n.tags.includes(s.tag));break;case 'trash':gs=w.groups.filter(g=>g.trash);break}
 if(s.property)ns=ns.filter(n=>n.props.some(p=>p.name===s.property&&p.value.toLowerCase().includes((s.propertyValue||'').toLowerCase())))
 if(s.query)ns=ns.filter(n=>searchText(w,n).includes(s.query.toLowerCase()))
 if(s.sort==='Имя')ns=[...ns].sort((a,b)=>a.title.localeCompare(b.title,'ru'))
 if(s.sort==='Изменение')ns=[...ns].sort((a,b)=>b.updated.localeCompare(a.updated))
 if(s.sort?.startsWith('Свойство · ')){const name=s.sort.slice('Свойство · '.length);ns=[...ns].sort((a,b)=>String(a.props.find(p=>p.name===name)?.value||'').localeCompare(String(b.props.find(p=>p.name===name)?.value||''),'ru',{numeric:true}))}
 const title=v==='root'?w.name:v==='group'?g?.name||'Группа':v==='tag'?'# '+s.tag:v==='virtual'?s.virtualName:nav[v]?.[0]||'Поиск'
 const groupRow=x=>`<div class="noterow"><input class="bulkcheck" type="checkbox" data-select="${x.id}" aria-label="Выбрать группу"><button class="rowmain" data-a="${v==='trash'?'restore':'group'}" data-id="${x.id}">${icon(x.icon)}<span>${esc(x.name)}<small>Группа</small></span></button>${btn(v==='trash'?'purge':'groupmenu','Действия с группой',v==='trash'?'trash-2':'ellipsis','ib',x.id)}</div>`
 const path=v==='group'?'<div class="crumb">'+[btn('nav',w.name,'','crumbbtn','root'),...ancestors(w,s.group).map(a=>btn('group',a.name,'','crumbbtn',a.id))].join(icon('chevron-right',12))+'</div>':''
 return path+head(title,v==='trash'?btn('empty-trash','Очистить корзину','trash-2','secondary'):btn('new','Новая заметка','plus','primary'))+`<div class="controls"><input data-filter="query" placeholder="Фильтр по содержимому" value="${esc(s.query)}"><select data-filter="sort">${['Вручную','Имя','Изменение',...new Set(ns.flatMap(n=>n.props.map(p=>'Свойство · '+p.name)))].map(x=>opt(x,x,s.sort)).join('')}</select><select data-filter="layout">${['Список','Таблица','Карточки'].map(x=>opt(x,x,s.layout)).join('')}</select>${btn('filtermore','Параметры фильтра','sliders-horizontal','ib')}</div><div class="sectionlabel"><span>${gs.length} групп · ${ns.length} заметок ${v==='group'&&progress(ns.flatMap(n=>n.blocks))!==null?' · Выполнено '+progress(ns.flatMap(n=>n.blocks))+'%':''}</span>${selectionBar('list',s.selectMode==='list')}</div>${s.layout==='Таблица'&&ns.length?'<div class="tablehead">Название <span>Дата</span></div>':''}<div class="${s.layout==='Карточки'?'cards':'notelist'}">${gs.map(groupRow).join('')}${groupedRows(s.layout==='Карточки'||s.groupBy?ns.slice(0,s.limit):ns,s.groupBy,v==='trash',s.layout)}</div>${(s.layout==='Карточки'||s.groupBy)&&ns.length>s.limit?btn('more','Показать ещё','plus','secondary'):''}${!ns.length&&!gs.length?empty(v==='trash'?'Корзина пуста':'Здесь пока нет заметок'):''}`
}
export function taskRows(w,s){
 const day=dateKey(),rows=w.notes.filter(n=>!n.trash&&!n.archived).flatMap(n=>tasks(n).map(b=>({n,b:b.due?b:{...b,due:n.due}}))).filter(({n,b})=>(!s.taskGroup||ancestors(w,n.group).some(g=>g.id===s.taskGroup)))
 return rows.filter(({b})=>({'Сегодня':!b.done&&b.due===day,'Предстоящие':!b.done&&b.due>day,'Просроченные':!b.done&&b.due&&b.due<day,'Выполненные':b.done,'Без срока':!b.due,'Все':true}[s.taskFilter]))
}
export const taskRow=({n,b},table=false)=>`<div class="taskrow" draggable="true" data-taskdrag="${b.id}"><label class="checkbox"><input type="checkbox" data-task="${b.id}" data-note="${n.id}" aria-label="${esc(b.text)}" ${b.done?'checked':''}><span>${icon('check',13)}</span></label><div><span class="${b.done?'done':''}">${esc(b.text||'Задача')}</span><button class="link small" data-a="open" data-id="${n.id}">${esc(n.title)}</button></div>${table?`<small>${esc(b.due||'Без срока')}</small>`:''}</div>`
export function taskPage(w,s){
 const rows=taskRows(w,s)
 return head('Мои задачи')+`<div class="controls"><select data-filter="taskFilter">${['Все','Сегодня','Предстоящие','Просроченные','Выполненные','Без срока'].map(x=>opt(x,x,s.taskFilter)).join('')}</select><select data-filter="taskLayout">${['Список','Таблица','Kanban'].map(x=>opt(x,x,s.taskLayout)).join('')}</select>${btn('taskfilters','Фильтры','sliders-horizontal','secondary')}</div>`+(s.taskLayout==='Kanban'?`<div class="kanban">${['Без срока','Запланировано','Выполнено'].map((x,i)=>`<section data-lane="${i}"><h3>${x}</h3>${rows.filter(({b})=>i===2?b.done:!b.done&&(i===1?!!b.due:!b.due)).map(r=>taskRow(r)).join('')}</section>`).join('')}</div>`:rows.length?(s.taskLayout==='Таблица'?'<div class="tablehead">Задача <span>Срок</span></div>':'')+rows.map(r=>taskRow(r,s.taskLayout==='Таблица')).join(''):empty('Подходящих задач пока нет','list-checks'))
}
export function calendar(w,s){const shown=new Date(s.calDate+'T12:00:00'),month=new Date(shown.getFullYear(),shown.getMonth(),1,12),start=new Date(s.calWeek?shown:month);start.setDate(start.getDate()-(start.getDay()+6)%7)
 const active=w.notes.filter(n=>!n.trash&&!n.archived),all=active.flatMap(n=>tasks(n).map(b=>({n,b}))),selected=s.calDate
 const cell=d=>{const day=dateKey(d),count=all.filter(r=>r.b.due===day).length+active.filter(n=>n.due===day).length;return `<button class="calcell ${day===selected?'selected':''} ${d.getMonth()!==shown.getMonth()?'muted':''}" data-a="cal-day" data-id="${day}">${d.getDate()}${count?`<i>${count}</i>`:''}</button>`}
 return head('Календарь',selectionBar('list',s.selectMode==='list'))+`<div class="controls">${btn('cal-prev','Назад','chevron-left','ib')}<strong>${shown.toLocaleDateString('ru',{month:'long',year:'numeric'})}</strong>${btn('cal-next','Вперёд','chevron-right','ib')}<span class="spacer"></span>${btn('cal-week',s.calWeek?'Месяц':'Неделя','calendar-days','secondary')}</div><div class="calendar">${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(x=>'<small>'+x+'</small>').join('')}${Array.from({length:s.calWeek?7:Math.ceil(((month.getDay()+6)%7+new Date(shown.getFullYear(),shown.getMonth()+1,0).getDate())/7)*7},(_,i)=>{const d=new Date(start);d.setDate(d.getDate()+i);return cell(d)}).join('')}</div><div class="sectionlabel">${fmt(selected+'T12:00:00')}${btn('daily','Ежедневная заметка','plus','secondary')}</div>${active.filter(n=>n.due===selected).map(n=>noteRow(n)).join('')}${all.filter(({b})=>b.due===selected||b.completed===selected).map(r=>taskRow(r,true)).join('')}`
}
export const widgets=['Закреплённые заметки','Недавние заметки','Задачи на сегодня','Предстоящие сроки','Просроченные задачи','Избранные группы','Общий прогресс','Календарь','Быстрые ссылки']
export function home(w,s,settings){const ns=w.notes.filter(n=>!n.trash&&!n.archived),ts=ns.flatMap(n=>tasks(n).map(b=>({n,b}))),day=dateKey()
 const weekStart=new Date();weekStart.setDate(weekStart.getDate()-(weekStart.getDay()+6)%7);const week=Array.from({length:7},(_,i)=>{const d=new Date(weekStart);d.setDate(d.getDate()+i);return btn('home-day',d.toLocaleDateString('ru',{weekday:'short',day:'numeric'}),'',dateKey(d)===day?'tag':'secondary',dateKey(d))}).join('')
 const contents=[ns.filter(n=>n.pinned).map(n=>noteRow(n)).join(''),[...ns].sort((a,b)=>b.viewed.localeCompare(a.viewed)).slice(0,5).map(n=>noteRow(n)).join(''),ts.filter(r=>!r.b.done&&r.b.due===day).map(r=>taskRow(r)).join(''),ts.filter(r=>!r.b.done&&r.b.due>day).map(r=>taskRow(r,true)).join('')+ns.filter(n=>n.due>day&&!completed(n)).map(n=>noteRow(n)).join(''),ts.filter(r=>!r.b.done&&r.b.due&&r.b.due<day).map(r=>taskRow(r)).join(''),w.groups.filter(g=>g.favorite&&!g.trash).map(g=>btn('group',g.name,'folder','secondary',g.id)).join(''),`<p>${ns.length} заметок · ${ts.length} задач · ${w.groups.filter(g=>g.parentId&&!g.trash).length+ns.filter(n=>n.group).length} связей</p>${ts.length?progress(ns.flatMap(n=>n.blocks))+'% выполнено':'Пока нет задач'}`,'<div class="controls">'+week+'</div>',['all','graph','tasks'].map(key=>btn('nav',nav[key][0],nav[key][1],'secondary',key)).join('')]
 return head('Главная',selectionBar('list',s.selectMode==='list')+btn('new','Новая заметка','plus','primary'))+btn('widgets','Настроить главную','sliders-horizontal','secondary')+(settings.widgets||widgets).map(k=>`<section class="homewidget"><h2>${esc(k)}</h2>${contents[widgets.indexOf(k)]||'<small>Пока пусто</small>'}</section>`).join('')
}
export function settingsPage(d){const s=d.settings
 const row=(t,input)=>`<label class="settingrow"><span>${t}</span>${input}</label>`
 return head('Настройки')+'<h2>Внешний вид</h2>'+row('Тема',`<select data-setting="theme">${[['dark','Тёмная'],['light','Светлая'],['system','Системная']].map(([v,l])=>opt(v,l,s.theme)).join('')}</select>`)+row('Акцентный цвет',`<input type="color" data-setting="accent" value="${color(s.accent)}">`)+row('Размер текста',`<input type="number" min="12" max="28" data-setting="size" value="${+s.size}">`)+row('Язык интерфейса','<span>Русский</span>')+'<h2>Редактор и автосохранение</h2>'+row('Задержка сохранения, мс',`<input type="number" min="100" max="3000" data-setting="delay" value="${+s.delay}">`)+row('Сортировка дерева',`<select data-setting="sort">${opt('manual','Вручную',s.sort)+opt('name','По названию',s.sort)}</select>`)+btn('shortcuts','Горячие клавиши','keyboard','secondary')+'<h2>Рабочие пространства</h2>'+btn('workspace','Сменить пространство','layers','secondary')+btn('newspace','Создать пространство','plus','secondary')+'<h2>Хранение и резервное копирование</h2><p>Данные хранятся в этом браузере. Перед очисткой данных сайта скачайте резервную копию.</p><div class="actiongrid">'+[['backup','Скачать JSON'],['backup-zip','Скачать ZIP'],['restore-backup','Восстановить копию'],['import','Импорт Markdown / TXT / JSON'],['import-folder','Импорт папки'],['import-tree','Импорт дерева']].map(([k,l])=>btn(k,l,k.startsWith('backup')?'download':'upload','secondary')).join('')+'</div><h2>Уведомления</h2>'+btn('notifications',s.notify?'Выключить напоминания':'Включить напоминания','bell','secondary')+'<p>Проверка сроков выполняется, пока приложение открыто.</p><h2>Приватность</h2><p>Содержимое пространства остаётся на устройстве. Для резервного копирования используются локальные файлы.</p><h2>О приложении</h2><p>Nexus Notes · 1.0</p>'+btn('demo-remove','Убрать демонстрационные данные','trash-2','secondary')
}
