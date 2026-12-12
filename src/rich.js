import {esc} from './ui.js'
// Render on blur so syntax highlighting never moves a live editing caret.
export function highlight(text){
 const token=/(\/\/[^\n]*|\/\*[\s\S]*?\*\/|#[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:const|let|var|return|if|else|for|while|class|function|def|import|from|int|void|bool|double|float|auto|using|namespace|public|private|new|await|async|true|false|null|None|print|try|catch|throw|export)\b|\b\d+(?:\.\d+)?\b)/g
 let out='',at=0
 for(const m of text.matchAll(token)){out+=esc(text.slice(at,m.index));const v=m[0],type=/^(\/|#)/.test(v)?'comment':/^["']/.test(v)?'string':/^\d/.test(v)?'number':'keyword';out+='<span class="syntax-'+type+'">'+esc(v)+'</span>';at=m.index+v.length}
 return out+esc(text.slice(at))
}
const rendered=new Map
let engine
export async function renderRich(root){
 for(const el of root.querySelectorAll('[data-preview]')){
 const type=el.dataset.preview,source=el.parentElement.querySelector('[data-edit]')?.innerText||''
 const key=[type,document.documentElement.dataset.theme,source].join('|')
 if(el.dataset.key===key)continue
 el.dataset.key=key
 try{let markup=rendered.get(key)
 if(!markup){if(type==='math'){const katex=await import('./assets/diagrams/katex-DXDNVO6V.js');markup=katex.renderToString(source,{output:'mathml',displayMode:true,trust:false,throwOnError:true,maxExpand:500,maxSize:20})}
 else{const {a:mermaid}=await import('./assets/diagrams/chunk-ZPRTLRWH.js');const theme=document.documentElement.dataset.theme==='light'?'default':'dark';if(engine!==theme){mermaid.initialize({startOnLoad:false,securityLevel:'strict',theme,htmlLabels:false,flowchart:{htmlLabels:false},maxTextSize:30000,suppressErrorRendering:true});engine=theme}
 const {svg}=await mermaid.render('diagram-'+crypto.randomUUID(),source);markup='<img alt="Диаграмма Mermaid" src="data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg).replaceAll("'","%27")+'">'}
 if(rendered.size>80)rendered.clear();rendered.set(key,markup)}
 if(el.isConnected&&el.dataset.key===key)el.innerHTML=markup
 }catch(err){if(el.isConnected&&el.dataset.key===key)el.textContent=(type==='math'?'Ошибка формулы: ':'Ошибка диаграммы: ')+String(err.message||err).split('\n').slice(0,2).join(' ')}
 }}

