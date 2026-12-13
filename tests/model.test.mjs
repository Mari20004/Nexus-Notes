import test from 'node:test'
import assert from 'node:assert/strict'
import * as M from '../src/model.ts'
test('Демонстрационное пространство проходит полную проверку',()=>{const d=M.seed();M.validate(d);assert.equal(M.progress(d.spaces[0].notes[0].blocks),50)})
test('Вложенные группы и запрет циклов при переносе',()=>{const w=M.workspace('Тест'),a=M.group('А'),b=M.group('Б',a.id),d=M.group('В',b.id);w.groups.push(a,b,d);assert.equal(M.ancestors(w,d.id).length,3);assert.throws(()=>M.move(w,a.id,d.id));M.move(w,d.id,'');assert.equal(d.parentId,'')})
test('Стрелки повторяют путь и обновляются при переносе',()=>{
 const w=M.seed().spaces[0],n=w.notes[0],g=w.groups[1]
 const path=()=>M.treeGraph(w,n.id).edges.map(e=>[e.from,e.to,e.directed])
 assert.deepEqual(path(),[[g.parentId,g.id,true],[g.id,n.id,true]])
 M.move(w,g.id,w.groups[3].id)
 assert.deepEqual(path(),[[w.groups[3].id,g.id,true],[g.id,n.id,true]])
 M.move(w,n.id,'');assert.deepEqual(path(),[])
 M.move(w,n.id,g.id);M.trash(w,g.id);assert.deepEqual(path(),[])
 M.restore(w,g.id);assert.equal(path().length,2)
})
test('Восстановление ветви сохраняет независимо удалённую заметку',()=>{const w=M.seed().spaces[0],n=w.notes[0],g=w.groups[0];M.trash(w,n.id);M.trash(w,g.id);M.restore(w,g.id);assert.ok(n.trash);assert.ok(w.notes.slice(1).every(n=>!n.trash))})
test('Можно восстановить потомка в корень при удалённом родителе',()=>{const w=M.seed().spaces[0],n=w.notes[0];M.trash(w,w.groups[0].id);M.restore(w,n.id);assert.equal(n.group,'');assert.equal(n.trash,'')})
test('Удаление навсегда очищает связи и версии',()=>{const w=M.seed().spaces[0],n=w.notes[0];M.touch(w,n);M.trash(w,n.id);M.purge(w,n.id);assert.ok(!w.history.some(h=>h.note===n.id));assert.ok(!w.links.some(l=>[l.from,l.to].includes(n.id)))})
test('Новая заметка начинается с дела',()=>{const n=M.note('Тест');assert.equal(M.progress(n.blocks),0);n.blocks[0].done=true;assert.equal(M.progress(n.blocks),100)})
test('Прогресс складывает дела подпапок и исключает архив и корзину',()=>{
 const w=M.workspace('Тест'), parent=M.group('Курс'), child=M.group('Раздел',parent.id), empty=M.group('Пустая')
 const direct=M.note('Прямая',parent.id), nested=M.note('Вложенная',child.id), archived=M.note('Архив',child.id), trashed=M.note('Корзина',child.id)
 direct.blocks.push(M.block('task'))
 nested.blocks[0].done=true
 archived.archived=true
 trashed.trash=trashed.id
 w.groups.push(parent,child,empty)
 w.notes.push(direct,nested,archived,trashed)
 const counts=M.folderProgress(w)
 assert.equal(counts.get(parent.id),33)
 assert.equal(counts.get(child.id),100)
 assert.equal(counts.get(empty.id),0)
 assert.equal(M.treeGraph(w).nodes.find(n=>n.id===nested.id).completed,true)
 assert.equal(M.treeGraph(w,direct.id).nodes.find(n=>n.id===direct.id).completed,false)
})
test('Проверка резервной копии отклоняет битые ссылки, циклы и повторные ID',()=>{for(const breakIt of [w=>w.notes[0].group='missing',w=>w.groups[0].parentId=w.groups[1].id,w=>w.notes[0].id=w.notes[1].id]){const d=M.seed();breakIt(d.spaces[0]);assert.throws(()=>M.validate(d))}})
test('Копирование блоков даёт независимые идентификаторы',()=>{const n=M.seed().spaces[0].notes[0],copy=M.cloneBlocks(n.blocks);assert.notEqual(copy[0].id,n.blocks[0].id);copy[0].text='Тест';assert.notEqual(copy[0].text,n.blocks[0].text)})
test('Поиск по тексту, задачам, группам',()=>{const w=M.seed().spaces[0],text=M.searchText(w,w.notes[0]);for(const term of ['объёму','сортировка выбором','программирование'])assert.ok(text.includes(term))})

