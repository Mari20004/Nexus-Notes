import {spawn} from 'node:child_process'
import {createServer} from 'node:http'
import {readFile,stat} from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../dist/',import.meta.url)),port=Number(process.env.PORT||4173)
const url='http://127.0.0.1:'+port
const launch=()=>{if(process.argv.includes('--open')&&process.platform==='win32'){spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true,stdio:'ignore',detached:true}).unref()}}
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json','.txt':'text/plain; charset=utf-8'}
try{await stat(path.join(root,'index.html'))}catch{await import('./build.mjs')}
const server=createServer(async(req,res)=>{try{const p=decodeURIComponent(new URL(req.url,'http://localhost').pathname);const file=path.resolve(root,'.'+(p==='/'?'/index.html':p));if(path.relative(root,file).startsWith('..'))throw Error();const content=await readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' data: blob:; frame-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'self'"});res.end(content)}catch{res.writeHead(404);res.end('Not found')}})
server.on('error',async e=>{if(e.code==='EADDRINUSE'&&process.argv.includes('--open')){try{const manifest=await (await fetch(url+'/manifest.webmanifest',{signal:AbortSignal.timeout(2000)})).json();if(manifest.name==='Nexus Notes'){launch();return}}catch{}}console.error(e.message);process.exitCode=1})
server.listen(port,'127.0.0.1',()=>{console.log('Nexus Notes · '+url);launch()})

