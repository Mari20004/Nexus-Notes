import {esc,btn,opt,color} from './ui.js'
import {treeGraph} from './model.js'
export const graphState={mode:'Все папки',search:'',zoom:1,pan:[0,0],selected:''}

function layout(nodes,mini){
 const children=new Map(),positions=new Map()
 for(const n of nodes){
  if(!children.has(n.parent))children.set(n.parent,[])
  children.get(n.parent).push(n)
 }
 let row=0,depth=0
 function place(node,level){
  depth=Math.max(depth,level)
  const branch=children.get(node.id)||[]
  const ys=branch.map(child=>place(child,level+1))
  const y=ys.length?(ys[0]+ys.at(-1))/2:row++
  positions.set(node.id,mini?{x:24,y:24+level*44}:{x:90+level*190,y:45+y*58})
  return y
 }
 const ids=new Set(nodes.map(n=>n.id))
 for(const n of nodes)if(!ids.has(n.parent))place(n,0)
 return {positions,width:mini?250:Math.max(740,190*(depth+1)),height:mini?Math.max(56,48+44*depth):Math.max(420,60+58*row)}
}
export function graph(w,current,mini=false){
 const s=graphState,local=mini||s.mode==='Путь к заметке'
 const {nodes,edges}=treeGraph(w,local?current?.id:'')
 const {positions,width,height}=layout(nodes,mini)
 const pos=id=>!local&&w.positions[id]||positions.get(id)
 const near=new Set([s.selected])
 for(const edge of edges)if([edge.from,edge.to].includes(s.selected)){near.add(edge.from);near.add(edge.to)}
 const lines=edges.map(edge=>{
  const a=pos(edge.from),b=pos(edge.to)
  return `<line data-edge="${edge.id}" data-from="${edge.from}" data-to="${edge.to}" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="var(--edge)" stroke-width="1.6" marker-end="url(#arrow${mini})"/>`
 }).join('')
 const shapes=nodes.map(node=>{
  const {x,y}=pos(node.id)
  const fill=node.folder?color(node.color):node.completed?'var(--graph-complete)':'var(--graph-pending)'
  const state=node.folder?'':node.completed?' · Выполнено':' · Не выполнено'
  const ring=node.id===current?.id?'<circle r="10" fill="none" stroke="var(--accent)" stroke-width="1.5"/>':''
  const dim=!mini&&((s.selected&&!near.has(node.id))||!node.title.toLowerCase().includes(s.search.toLowerCase()))
  const limit=mini?29:22
  const label=node.title.length>limit?node.title.slice(0,limit-1)+'…':node.title
  const shape=node.folder?'<rect x="-7" y="-7" width="14" height="14" rx="3"/>':'<circle r="6"/>'
  return `<g class="node" data-node="${node.id}" tabindex="0" role="button" aria-label="${esc(node.title+state)}" opacity="${dim?.24:1}" transform="translate(${x} ${y})"><title>${esc(node.title+state)}</title>${ring}<g fill="${fill}">${shape}</g><text x="${mini?19:0}" y="${mini?4:23}" text-anchor="${mini?'start':'middle'}" fill="var(--text)" font-size="12">${esc(label)}</text></g>`
 }).join('')
 const svg=`<svg class="graphsvg ${mini?'mini':'large'}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Дерево папок"><defs><marker id="arrow${mini}" markerWidth="10" markerHeight="10" refX="16" refY="5" orient="auto" markerUnits="userSpaceOnUse"><path d="M1 1L8 5L1 9" fill="none" stroke="var(--muted)" stroke-width="1.6"/></marker></defs><g class="plot" transform="translate(${mini?0:s.pan[0]} ${mini?0:s.pan[1]}) scale(${mini?1:s.zoom})">${lines}${shapes}</g></svg>`
 if(mini)return svg
 return `<div class="pagehead"><h1>Граф папок</h1></div><div class="graphcontrols"><select data-graph="mode">${['Все папки',...(current?['Путь к заметке']:[])].map(x=>opt(x,x,s.mode)).join('')}</select><input data-graph="search" placeholder="Найти папку или заметку" value="${esc(s.search)}">${btn('focus','Режим концентрации','maximize-2','ib')}</div><div class="graphboard">${svg}<div class="graphzoom">${btn('zoom-out','Уменьшить','minus','ib')}<span data-zoom-value>${Math.round(s.zoom*100)}%</span>${btn('zoom-in','Увеличить','plus','ib')}${btn('layout','Авторасстановка','crosshair','ib')}</div></div><div class="graph-legend"><span>Выполнено</span><span>Не выполнено</span></div><small>Два пальца — перемещение · Щипок или Ctrl + колесо — масштаб · Двойной щелчок — открыть</small>`
}

export function bindGraph(root,w,refresh,save,open){
 for(const node of root.querySelectorAll('[data-node]'))node.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();open(node.dataset.node)}}
 const svg=root.querySelector('svg.large');if(!svg)return
 const pt=e=>{const p=new DOMPoint(e.clientX,e.clientY);return p.matrixTransform(svg.getScreenCTM().inverse())}
 const plot=svg.querySelector('.plot')
 const board=svg.closest('.graphboard')
 const readout=board.querySelector('[data-zoom-value]')
 // Chromium reports precision touchpad scrolling as pixel deltas and pinch as Ctrl+wheel.
 board.addEventListener('wheel',event=>{
  if(!event.cancelable)return
  event.preventDefault()
  const matrix=svg.getScreenCTM()
  if(!matrix)return
  const unit=event.deltaMode===1?16:event.deltaMode===2?svg.clientHeight:1
  const dx=event.deltaX*unit,dy=event.deltaY*unit
  const mouseStep=event.deltaMode===1||(
   event.deltaMode===0&&dx===0&&Math.abs(dy)>=80&&
   event.wheelDeltaY&&event.wheelDeltaY%120===0&&Math.abs(event.wheelDeltaY+3*dy)>1
  )
  const [x,y]=graphState.pan
  if(event.ctrlKey||event.metaKey||mouseStep){
   const point=pt(event)
   const oldZoom=graphState.zoom
   const change=event.ctrlKey||event.metaKey?-dy*.01:-Math.sign(dy)*Math.log(1.12)
   graphState.zoom=Math.max(.15,Math.min(5,oldZoom*Math.exp(change)))
   const ratio=graphState.zoom/oldZoom
   graphState.pan=[point.x-(point.x-x)*ratio,point.y-(point.y-y)*ratio]
   readout.textContent=Math.round(graphState.zoom*100)+'%'
  }else{
   const delta=new DOMPoint(dx,dy,0,0).matrixTransform(matrix.inverse())
   graphState.pan=[x-delta.x,y-delta.y]
  }
  plot.setAttribute('transform','translate('+graphState.pan.join(' ')+') scale('+graphState.zoom+')')
 },{passive:false})
 svg.onpointerdown=e=>{if(e.button!==0)return;const node=e.target.closest('[data-node]'),edge=e.target.closest('[data-edge]');if(edge){return}const start=pt(e),pan=[...graphState.pan],id=node?.dataset.node,old=node?.transform.baseVal.getItem(0).matrix;let moved=false;svg.setPointerCapture(e.pointerId)
 svg.onpointermove=ev=>{const end=pt(ev),dx=end.x-start.x,dy=end.y-start.y;if(Math.abs(dx)+Math.abs(dy)<2&&!moved)return;moved=true;if(id&&graphState.mode==='Путь к заметке')return;if(id){const x=old.e+dx/graphState.zoom,y=old.f+dy/graphState.zoom;w.positions[id]={x,y};node.setAttribute('transform',`translate(${x} ${y})`);for(const l of treeGraph(w).edges.filter(l=>l.from===id||l.to===id)){const line=svg.querySelector('[data-edge="'+l.id+'"]');const i=l.from===id?'1':'2';line?.setAttribute('x'+i,x);line?.setAttribute('y'+i,y)}}else{graphState.pan=[pan[0]+dx,pan[1]+dy];svg.querySelector('.plot').setAttribute('transform',`translate(${graphState.pan.join(' ')}) scale(${graphState.zoom})`)}}
 svg.onpointerup=()=>{svg.onpointermove=null;svg.onpointerup=null;if(moved){save();refresh()}else if(id){if(graphState.last===id&&Date.now()-graphState.clickTime<420){open(id);return}graphState.last=id;graphState.clickTime=Date.now();graphState.selected=id;refresh()}}
 }
}

