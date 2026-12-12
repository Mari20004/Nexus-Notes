import {cp,mkdir,readFile,writeFile,readdir} from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {stripTypeScriptTypes} from 'node:module'
import {createHash} from 'node:crypto'
const root=fileURLToPath(new URL('../',import.meta.url)),dist=path.join(root,'dist')
await mkdir(dist,{recursive:true})
await cp(path.join(root,'public'),dist,{recursive:true})
for(const file of await readdir(path.join(root,'src'))){if(file.endsWith('.js'))await cp(path.join(root,'src',file),path.join(dist,file))}
await writeFile(path.join(dist,'model.js'),stripTypeScriptTypes(await readFile(path.join(root,'src/model.ts'),'utf8')))
async function files(dir){const entries=await readdir(dir,{withFileTypes:true});return (await Promise.all(entries.map(e=>e.isDirectory()?files(path.join(dir,e.name)):path.join(dir,e.name)))).flat()}
const assets=(await files(dist)).filter(f=>!f.endsWith('sw.js')).sort(),hash=createHash('sha256')
for(const file of assets)hash.update(await readFile(file))
const cache='nexus-shell-'+hash.digest('hex').slice(0,16),urls=assets.map(f=>'./'+path.relative(dist,f).split(path.sep).join('/'))
await writeFile(path.join(dist,'sw.js'),`const CACHE=${JSON.stringify(cache)},FILES=${JSON.stringify(urls)};
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('nexus-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{const url=new URL(event.request.url);if(event.request.method!=='GET'||url.origin!==self.location.origin)return;event.respondWith(caches.open(CACHE).then(async cache=>{if(event.request.mode==='navigate')return await cache.match('./index.html')||fetch(event.request);return await cache.match(event.request)||fetch(event.request)}))});`)
console.log('Готово: dist/ · '+urls.length+' файлов · '+cache)

