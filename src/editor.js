import {completed,block,tasks,progress,ancestors,statuses,priorities} from './model.js'
import {esc,clean,icon,btn,opt,color,fmt} from './ui.js'
import {graph} from './graph.js'
import {highlight} from './rich.js'
export const names={p:'Текст',h1:'Заголовок 1',h2:'Заголовок 2',h3:'Заголовок 3',h4:'Заголовок 4',h5:'Заголовок 5',h6:'Заголовок 6',task:'Задача',bullet:'Маркированный список',number:'Нумерованный список',quote:'Цитата',callout:'Подсказка',details:'Сворачиваемый блок',code:'Код',divider:'Разделитель',table:'Таблица',image:'Изображение',file:'Вложение',math:'Формула LaTeX',diagram:'Диаграмма Mermaid',toc:'Оглавление'}
export const toMarkdown=n=>n.blocks.map(markdownBlock).join('\n')
function markdownBlock(b){
 if(b.kind==='table'){const rows=b.text.split('\n').map(r=>'| '+r.split('|').join(' | ')+' |');rows.splice(1,0,'| '+b.text.split('\n')[0].split('|').map(()=>'---').join(' | ')+' |');return rows.join('\n')}
 if(b.kind==='image'||b.kind==='file')return (b.kind==='image'?'!':'')+'['+b.text+'](attachment:'+b.asset+')'
 if(b.kind==='toc')return '[TOC]'
 if(b.kind==='details')return '<details>\n'+b.text+'\n</details>'
 const prefix={task:b.done?'- [x] ':'- [ ] ',bullet:'- ',number:'1. ',quote:'> ',callout:'> [!NOTE] ',divider:'---'}[b.kind]||(/^h[1-6]$/.test(b.kind)?'#'.repeat(+b.kind[1])+' ':'')
 if(['code','diagram','math'].includes(b.kind))return b.kind==='math'?'$$\n'+b.text+'\n$$':'```'+(b.kind==='diagram'?'mermaid':'')+'\n'+b.text+'\n```'
 let text=b.text
 if(b.html){const box=document.createElement('div');box.innerHTML=clean(b.html).replace(/<(b|strong)>(.*?)<\/\1>/gi,'**$2**').replace(/<(em|i)>(.*?)<\/\1>/gi,'*$2*').replace(/<s>(.*?)<\/s>/gi,'~~$1~~').replace(/<a [^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/gi,'[$2]($1)').replace(/<br\s*\/?>/gi,'\n');text=box.textContent}
 return '  '.repeat(Math.min(32,b.level||0))+prefix+text
}
export function parseMarkdown(value,previous=[]){
 const result=[],lines=value.replaceAll('\r','').split('\n'),used=new Set,byFirst=new Map
 for(const b of previous){const text=markdownBlock(b).split('\n');if(!byFirst.has(text[0]))byFirst.set(text[0],[]);byFirst.get(text[0]).push({b,text})}
 for(let i=0;i<lines.length;i++){let line=lines[i],m,kind='p',done=false,level=0,asset=''
 const same=byFirst.get(line)?.find(({b,text})=>!used.has(b.id)&&text.every((entry,j)=>lines[i+j]===entry))
 if(same){used.add(same.b.id);result.push(same.b);i+=same.text.length-1;continue}
 if(/^(?:```|\$\$$)/.test(line)){const marker=line.startsWith('```')?'```':'$$';kind=marker==='$$'?'math':line.includes('mermaid')?'diagram':'code';const code=[];while(i+1<lines.length&&!(lines[++i].startsWith(marker)))code.push(lines[i]);line=code.join('\n')}
 else if((m=line.match(/^(\s*)(?:[-*+] \[([ xX])\]|([-*+])|(\d+)\.)\s+(.*)$/))){kind=m[2]!==undefined?'task':m[3]?'bullet':'number';done=m[2]?.toLowerCase()==='x';level=Math.floor(m[1].length/2);line=m[5]}
 else if((m=line.match(/^(!?)\[(.*)\]\(attachment:([\w-]+)\)$/))){kind=m[1]?'image':'file';line=m[2];asset=m[3]}
 else if(line==='[TOC]'){kind='toc';line=''}
 else if(line==='<details>'){kind='details';const body=[];while(i+1<lines.length&&lines[++i]!=='</details>')body.push(lines[i]);line=body.join('\n')}
 else if(/^\s*\|.*\|\s*$/.test(line)&&/^\s*\|[ |:-]+\|\s*$/.test(lines[i+1]||'')){kind='table';const cells=r=>r.trim().slice(1,-1).split('|').map(s=>s.trim()).join('|'),rows=[cells(line)];i++;while(i+1<lines.length&&/^\s*\|.*\|\s*$/.test(lines[i+1]))rows.push(cells(lines[++i]));line=rows.join('\n')}
 else if((m=line.match(/^(#{1,6}) (.*)$/))){kind='h'+m[1].length;line=m[2]}
 else if(line==='---'){kind='divider';line=''}else if(line.startsWith('> [!NOTE] ')){kind='callout';line=line.slice(10)}else if(line.startsWith('> ')){kind='quote';line=line.slice(2)}
 const candidate=previous[result.length],prev=candidate&&!used.has(candidate.id)?candidate:null;const b=prev&&prev.kind===kind?{...prev}:block(kind);used.add(b.id);b.text=line;b.level=level;if(kind==='task')b.done=done;if(asset)b.asset=asset
 if(!prev||line!==prev.text||kind!==prev.kind){delete b.html;if(!['code','math','diagram'].includes(kind)){const html=esc(line).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\*([^*]+?)\*/g,'<i>$1</i>').replace(/~~(.+?)~~/g,'<s>$1</s>').replace(/\[([^\]]+)\]\((https?:\/\/[^ )]+|#note=[\w-]+)\)/g,'<a href="$2">$1</a>');if(html!==esc(line)){b.html=clean(html);const d=document.createElement('div');d.innerHTML=b.html;b.text=d.textContent}}}
 result.push(b)}return result
}
function edit(b,extra='',tag='div'){return `<${tag} class="editable ${extra}" contenteditable="true" role="textbox" spellcheck="true" data-edit="${b.id}" aria-label="${esc(names[b.kind])}" data-placeholder="${b.kind==='task'?'Добавьте дело':'Введите текст или / для команд'}">${b.html?clean(b.html):esc(b.text)}</${tag}>`}
export function blockView(b,n,w,index){
 let html='',a=w.assets.find(a=>a.id===b.asset)
 if(b.kind==='task')html=`<label class="checkbox"><input type="checkbox" data-task="${b.id}" data-note="${n.id}" aria-label="Выполнено: ${esc(b.text)}" ${b.done?'checked':''}><span>${icon('check',13)}</span></label>${edit(b,b.done?'done':'')}${b.due?`<small>${esc(b.due)}</small>`:''}`
 else if(b.kind==='code')html='<pre class="editable" contenteditable="true" role="textbox" aria-label="Код" data-edit="'+b.id+'">'+highlight(b.text)+'</pre>'
 else if(b.kind==='math'||b.kind==='diagram')html=edit(b,'sourcecode','pre')+'<div class="renderpreview" data-preview="'+b.kind+'"></div>'
 else if(b.kind==='divider')html='<hr>'
 else if(b.kind==='details')html=`<details open><summary>Подробности</summary>${edit(b)}</details>`
 else if(b.kind==='toc')html=`<div class="toc">${n.blocks.filter(x=>/^h\d$/.test(x.kind)).map(x=>btn('anchor',x.text,'align-left','link',x.id)).join('')||'Добавьте заголовок'}</div>`
 else if(b.kind==='table'){const rows=b.text.split('\n');html=`<div class="tablewrap"><table>${rows.map((r,i)=>'<tr>'+r.split('|').map((c,j)=>`<td contenteditable="true" data-cell="${b.id}" data-row="${i}" data-col="${j}">${esc(c)}</td>`).join('')+'</tr>').join('')}</table></div>`}
 else if(b.kind==='image'&&a&&/^data:image\/(?:png|jpeg|gif|webp|avif);base64,/i.test(a.data))html=`<figure><img alt="${esc(b.text)}" src="${esc(a.data)}"><figcaption>${esc(b.text)}</figcaption></figure>`
 else if(b.kind==='file'||b.kind==='image')html=btn('asset',a?.name||'Вложение недоступно','paperclip','secondary',b.asset)
 else if(b.kind==='bullet'||b.kind==='number'){let number=1;for(let i=index-1;i>=0&&n.blocks[i].kind==='number';i--)if(n.blocks[i].level===b.level)number++;html=`<span class="listmark">${b.kind==='bullet'?'•':number+'.'}</span>${edit(b)}`}
 else if(b.kind==='callout')html=icon('info')+edit(b)
 else if(/^h\d$/.test(b.kind))html=edit(b,'',b.kind)
 else html=edit(b,'',b.kind==='code'?'pre':b.kind==='quote'?'blockquote':'div')
 return `<div class="block k-${b.kind}" data-block="${b.id}" style="--indent:${Math.min(32,Math.max(0,+b.level||0))}"><button type="button" class="handle" draggable="true" data-a="blockmenu" data-id="${b.id}" aria-label="Действия с блоком" title="Действия с блоком">${icon('grip-vertical',14)}</button>${html}</div>`
}
export function progressView(n){const p=progress(n.blocks),ts=tasks(n);return p===null?'':`<div class="progressbox"><div><span>${icon('list-checks',14)}Прогресс выполнения</span><strong>${p}%</strong></div><div class="track"><i style="width:${p}%"></i></div><small>${ts.filter(t=>t.done).length} из ${ts.length} задач выполнено</small></div>`}
export function noteView(n,w,s){
 const p=ancestors(w,n.group)
 return `<article class="document" data-document="${n.id}"><div class="crumb">${icon('folder',14)} ${[btn('nav',w.name,'','crumbbtn','root'),...p.map(g=>btn('group',g.name,'','crumbbtn',g.id)),'<button class="crumbbtn" data-a="note-top" data-path-title>'+esc(n.title)+'</button>'].join(icon('chevron-right',12))}<span class="spacer"></span>${btn('favorite',n.favorite?'Убрать из избранного':'В избранное','star','ib '+(n.favorite?'fav':''),n.id)}${btn('notemenu','Действия с заметкой','ellipsis','ib',n.id)}</div><div class="notehero"><h1 contenteditable="true" role="textbox" data-title="${n.id}" aria-label="Название заметки">${esc(n.title)}</h1>
 <div class="deadline">${completed(n)?'<span class="complete-label">'+icon('circle-check',14)+'Выполнено</span>':''}${icon('calendar-days',14)}<label for="deadline">Дедлайн</label>
 <input id="deadline" type="date" data-deadline value="${esc(n.due)}">
 <button type="button" class="ib" data-a="clear-deadline" title="Убрать дедлайн" aria-label="Убрать дедлайн" ${n.due?'':'hidden'}>${icon('x',13)}</button></div></div>
 <div class="toolbar" aria-label="Форматирование">${btn('blocktype','Тип блока','type','ib')}${icon('chevron-down',10)}<i></i>${['bold','italic','underline','strikethrough'].map((x,i)=>btn('format',['Жирный','Курсив','Подчёркнутый','Зачёркнутый'][i],x,'ib',x==='strikethrough'?'strikeThrough':x)).join('')}<i></i>${btn('insert','Список','list','ib','bullet')}${btn('insert','Чек-лист','list-todo','ib','task')}${btn('insert','Блок кода','code','ib','code')}${btn('commands','Добавить блок','plus','ib')}<span class="spacer"></span>${btn('markdown',s.markdown?'Визуальный режим':'Markdown','curly-braces','ib '+(s.markdown?'active':''))}</div>
 ${s.markdown?`<textarea class="md" aria-label="Markdown" data-markdown="${n.id}">${esc(toMarkdown(n))}</textarea>`:`<div class="blocks">${n.blocks.map((b,i)=>blockView(b,n,w,i)).join('')}</div>`}${progressView(n)}
 <div class="docfoot">${icon('clock',13)} <span>Изменено ${esc(fmt(n.updated))}</span><span class="spacer"></span><span data-count>${n.blocks.map(b=>b.text).join(' ').trim().split(/\s+/).filter(Boolean).length} слов</span></div></article>`
}
export function inspector(n,w,tab='Связи'){
 if(!n)return ''
 return `<div class="inspecthead">${icon('sliders-horizontal',16)}<strong>Инспектор</strong><span class="spacer"></span>${btn('right','Свернуть инспектор','panel-right','ib')}</div><div class="inspecttabs">${['Связи','Свойства'].map(x=>btn('ins-tab',x,'',tab===x?'active':'',x)).join('')}</div>
 ${tab==='Связи'?`<div class="inscontent"><div class="sectionlabel"><span>Путь к заметке</span>${btn('localgraph','Развернуть граф','maximize-2','ib')}</div><div class="minigraph">${graph(w,n,true)}</div><div class="graphlegend">Папки → заметка</div><hr><div class="sectionlabel">Содержание</div><div class="outline">${n.blocks.filter(b=>/^h\d$/.test(b.kind)).map(b=>btn('anchor',b.text,'hash','outlineitem',b.id)).join('')||'<small>В заметке пока нет заголовков.</small>'}</div></div>`:`<div class="inscontent"><dl><dt>Создана</dt><dd>${fmt(n.created)}</dd><dt>Изменена</dt><dd>${fmt(n.updated)}</dd><dt>Срок</dt><dd data-inspector-due>${esc(n.due||'Без срока')}</dd></dl>${progressView(n)}${btn('metadata','Изменить свойства','pencil','secondary widebtn')}${n.props.map((p,i)=>btn('property',p.name+' · '+(p.type==='Ссылка на заметку'?w.notes.find(x=>x.id===p.value)?.title||'Недоступна':p.value),'pencil','outlineitem',String(i))).join('')}${btn('property','Добавить свойство','plus','dashed')}<hr>${btn('versions','История изменений','history','secondary widebtn')}</div>`}`
}
