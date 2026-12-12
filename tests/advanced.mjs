import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFile} from 'node:fs/promises'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({headless:true,...(process.env.EDGE_PATH?{executablePath:process.env.EDGE_PATH}:{})}),ctx=await browser.newContext(),p=await ctx.newPage()
const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
p.setDefaultTimeout(10000)
const click=(a,id)=>p.locator('[data-a="'+a+'"]'+(id?'[data-id="'+id+'"]':'')).filter({visible:true}).first().click()
const submit=()=>p.locator('dialog form button.primary').click()
const field=k=>p.locator('dialog [name="'+k+'"]')
async function add(k){await click('commands');await p.locator('dialog [data-a=insert][data-id="'+k+'"]').click()}
try{
 await p.goto(process.env.NEXUS_URL||'http://127.0.0.1:4173');await add('math');await p.locator('[data-preview=math] math').waitFor()
 await add('diagram');await p.locator('[data-preview=diagram] img').waitFor()
 await add('code');await p.locator('.k-code pre').fill('const value = 42;');await p.locator('[data-title]').focus();await p.locator('.syntax-keyword').getByText('const').waitFor()
 await add('table');await p.locator('[data-cell]').first().fill('Заголовок')
 const file=p.waitForEvent('filechooser');await add('file');await (await file).setFiles({name:'пример.txt',mimeType:'text/plain',buffer:Buffer.from('Содержимое файла')});await p.locator('.k-file').waitFor()
 const source=await p.locator('[data-document]').getAttribute('data-document')
 await click('ins-tab','Свойства');await click('property');await field('name').fill('Сложность');await field('type').selectOption('Число');await submit();await field('value').fill('3');await submit()
 await click('ins-tab','Связи');
 await click('notemenu',source);await click('dup',source);assert.match(await p.locator('[data-title]').innerText(),/копия/)
 const copy=await p.locator('[data-document]').getAttribute('data-document');await click('notemenu',copy);await click('split',copy);await submit();await p.locator('.splitdoc').waitFor();await click('endsplit')
 await click('nav','settings');const zip=p.waitForEvent('download');await click('backup-zip');const downloaded=await zip;const buff=await readFile(await downloaded.path());assert.equal(buff.subarray(0,2).toString(),'PK')
 const file2=p.waitForEvent('filechooser');await click('restore-backup');await (await file2).setFiles({name:'backup.zip',mimeType:'application/zip',buffer:buff});await p.locator('#accept').click();await p.locator('.k-file').waitFor()
 await click('nav','settings');await click('import-tree');await field('text').fill('Занятия/\n  Материалы/\n    Темы семинара');await submit();await p.locator('#confirmtree').click()
 await p.keyboard.press('Control+k');await p.locator('#palquery').fill('Все заметки');await p.locator('#results .result').first().click();await p.locator('[data-filter=query]').fill('Темы семинара');await p.locator('.notelist .rowmain').first().click()
 await p.locator('[data-edit]').first().fill('Задача семинара');assert.equal(await p.locator('.mini [marker-end]').count(),2)
 await click('notemenu',await p.locator('[data-document]').getAttribute('data-document'));await click('versions');assert.ok(await p.locator('dialog details').count()>0);await click('dismiss')
 await click('nav','graph');await p.locator('[data-graph=mode]').selectOption('Все папки');const node=p.locator('svg.large [data-node]').first();const pos=await node.boundingBox();await p.mouse.move(pos.x+pos.width/2,pos.y+6);await p.mouse.down();await p.mouse.move(pos.x+pos.width/2+40,pos.y+33,{steps:5});await p.mouse.up()
 const graph=p.locator('svg.large')
 const box=await graph.boundingBox()
 const anchor={x:Math.floor(box.x+box.width*.64),y:Math.floor(box.y+box.height*.42)}
 const position=()=>graph.evaluate((svg,anchor)=>{
  const matrix=svg.querySelector('.plot').getScreenCTM()
  const at=new DOMPoint(anchor.x,anchor.y).matrixTransform(matrix.inverse())
  return {x:matrix.e,y:matrix.f,zoom:matrix.a,ax:at.x,ay:at.y,scroll:svg.closest('.mainbody').scrollTop}
 },anchor)
 const before=await position()
 await p.mouse.move(anchor.x,anchor.y)
 await p.mouse.wheel(27,36)
 await p.waitForFunction(()=>document.querySelector('.large .plot').transform.baseVal.getItem(0).matrix.e!==0)
 const moved=await position()
 assert.ok(Math.abs(moved.x-before.x+27)<1&&Math.abs(moved.y-before.y+36)<1)
 assert.equal(moved.scroll,before.scroll)
 assert.equal(moved.zoom,before.zoom)
 const pinch=deltaY=>graph.evaluate((svg,init)=>svg.dispatchEvent(new WheelEvent('wheel',init)),{
  clientX:anchor.x,clientY:anchor.y,deltaY,ctrlKey:true,cancelable:true,bubbles:true
 })
 assert.equal(await pinch(-26),false)
 const close=await position()
 assert.ok(close.zoom>before.zoom)
 assert.ok(Math.abs(close.ax-moved.ax)<.01&&Math.abs(close.ay-moved.ay)<.01)
 await pinch(26)
 assert.ok(Math.abs((await position()).zoom-before.zoom)<.001)
 assert.equal(await p.locator('[data-zoom-value]').innerText(),'100%')
 await p.mouse.move(box.x+15,box.y+15)
 await p.mouse.down()
 await p.mouse.move(box.x+42,box.y+51,{steps:4})
 await p.mouse.up()
 const dragged=await position()
 assert.ok(Math.abs(dragged.x-before.x)<1&&Math.abs(dragged.y-before.y)<1)
 assert.deepEqual(errors,[]);console.log('PASS · LaTeX, Mermaid, подсветка кода, таблица, файл, свойства, дублирование, разделение, ZIP, импорт дерева, стрелки папок, версии и граф')
}finally{await ctx.close();await browser.close()}

