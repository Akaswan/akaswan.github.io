// The page's controls, for the page itself or for a copy of it inside the homepage (then entry says where its picture is)
import { words } from '/shared/touch.js?v=41'
import { createMap } from './map3d.js?v=41'
export async function setup(root, entry, landed) { // landed: it starts in its place on the page
const NS='http://www.w3.org/2000/svg',$=s=>root.querySelector(s),X=x=>x+9,Y=y=>40-y;
const el=(p,t,a={},txt)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);if(txt!=null)e.textContent=txt;p.append(e);return e};
const RAMP=['#2f5f98','#5a8fce','#93bdec','#eaf2fb'],DIRECT='#7fb2ea',RELAY='#ffc91f';
const bin=(v,cuts)=>cuts.filter(c=>v>=c).length;
const VIEWS={
  route:{legend:[[DIRECT,'Mostly direct'],[RELAY,'Mostly through a relay']],fill:c=>c[5]==='direct'?DIRECT:RELAY},
  signal:{legend:[[RAMP[0],'Under −70 dBm'],[RAMP[1],'−70 to −60'],[RAMP[2],'−60 to −50'],[RAMP[3],'−50 and up'],[null,'Too few readings']],fill:c=>c[2]==null?null:RAMP[bin(c[2],[-70,-60,-50])]},
  loss:{legend:[[RAMP[0],'None lost'],[RAMP[1],'Under 10%'],[RAMP[2],'10 to 30%'],[RAMP[3],'30% and up']],fill:c=>RAMP[c[3]===0?0:1+bin(c[3],[10,30])]},
  ms:{legend:[[RAMP[0],'Under 10 ms'],[RAMP[1],'10 to 30'],[RAMP[2],'30 to 100'],[RAMP[3],'100 ms and up'],[null,'No replies']],fill:c=>c[4]==null?null:RAMP[bin(c[4],[10,30,100])]}
};
const START={A:[-1.5,18.5],B:[20.5,.5],C:[-.5,24.5]};
const minus=v=>String(v).replace('-','−');
const paint=(r,f)=>{r.setAttribute('fill',f||'none');r.style.stroke=f?'':'#5a8fce'};

const D=await fetch('/assets/mesh-data.json').then(r=>r.json());{
  let node='C',view='route',cur=null,rects=[];
  const map=$('#map');
  const defs=el(map,'defs'),f=el(defs,'filter',{id:'walls','color-interpolation-filters':'sRGB'});
  el(f,'feColorMatrix',{values:'0 0 0 0 .34  0 0 0 0 .46  0 0 0 0 .6  0 0 0 .75 0'});
  const [x0,x1,y0,y1]=D.extent;
  el(map,'image',{href:'/assets/mesh-walls.webp',x:0,y:0,width:x1-x0,height:y1-y0,preserveAspectRatio:'none',filter:'url(#walls)'});
  const gc=el(map,'g',{class:'cells'});
  // the known mapping error, marked where it is
  const n=el(map,'g',{fill:'none',stroke:'#fff','stroke-width':.18});
  el(n,'path',{d:'M42 5.2V4.2H61V5.2'});
  el(map,'text',{class:'note',x:51.5,y:3.2,'font-size':1.45,fill:'#fff','text-anchor':'middle'},'Mapping error: this hallway is drawn twice');
  const gp=el(map,'g',{'pointer-events':'none'}),gn=el(map,'g',{'pointer-events':'none'});
  const mark=(g,k,on)=>{const [x,y]=D.nodes[k];el(g,'circle',{cx:X(x),cy:Y(y),r:1.6,fill:on?'#fff':'#001f42',stroke:'#fff','stroke-width':.28});
    el(g,'text',{x:X(x),y:Y(y)+.68,'font-size':1.9,'text-anchor':'middle',fill:on?'#001f42':'#fff'},k)};
  const pick=c=>{cur=c;gp.replaceChildren();
    const pts=[[c[0],c[1]]];if(c[5]!=='direct')pts.push(D.nodes[c[5]]);pts.push(D.nodes[node]);
    const d='M'+pts.map(p=>X(p[0])+' '+Y(p[1])).join('L');
    el(gp,'path',{d,fill:'none',stroke:'#001f42','stroke-width':.62});
    el(gp,'path',{d,fill:'none',stroke:'#fff','stroke-width':.34,'stroke-dasharray':'1 .6'});
    const x=X(c[0]),y=Y(c[1]);
    el(gp,'rect',{x:x-.85,y:y-.85,width:1.7,height:1.7,rx:.3,fill:c[5]==='direct'?DIRECT:RELAY,stroke:'#fff','stroke-width':.32});
    const up=c[1]>5;el(gp,'text',{x:Math.max(x,2.2),y:up?y-1.7:y+2.7,'font-size':1.45,'text-anchor':'middle',fill:'#fff',stroke:'#001f42','stroke-width':.5,'paint-order':'stroke'},'Cart');
    const b=document.createElement('b');
    b.textContent=c[5]==='direct'?`Here, most traffic to ${node} went direct.`:`Here, most traffic to ${node} went through ${c[5]}.`;
    $('#say').replaceChildren(b,`${c[2]==null?'Too few signal readings':`Signal to ${node} ${minus(c[2])} dBm`}, ${c[3]}% of pings lost, ${c[4]==null?'no replies':c[4]+' ms'}`)};
  const at=([x,y],list=D.cells[node])=>list.reduce((a,c)=>Math.hypot(c[0]-x,c[1]-y)<Math.hypot(a[0]-x,a[1]-y)?c:a);
  const color=()=>{const v=VIEWS[view];rects.forEach(([r,c])=>paint(r,v.fill(c)));
    const L=$('#legend');L.replaceChildren();const rows=[v.legend.slice(0,view==='route'?2:3),v.legend.slice(view==='route'?2:3)];
    rows.filter(r=>r.length).forEach(row=>{const d=document.createElement('div');row.forEach(([c,t])=>{const s=document.createElement('span'),i=document.createElement('i');i.style.cssText=c?`background:${c}`:'border:2px solid #5a8fce';s.append(i,t);d.append(s)});L.append(d)});
    if(view==='route'){const d=document.createElement('div');d.style.fontWeight=400;d.textContent=words('Point at a square for its numbers.');L.append(d)}};
  const draw=()=>{gc.replaceChildren();rects=D.cells[node].map(c=>[el(gc,'rect',{x:X(c[0])-.5,y:Y(c[1])-.5,width:1,height:1,rx:.18}),c]);
    gn.replaceChildren();for(const k of 'ABC')mark(gn,k,k===node);color();pick(at(START[node]))};
  const press=(sel,b)=>root.querySelectorAll(sel).forEach(o=>o.setAttribute('aria-pressed',o===b));
  root.querySelectorAll('[data-node]').forEach(b=>b.onclick=()=>{node=b.dataset.node;press('[data-node]',b);draw()});
  root.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{view=b.dataset.view;press('[data-view]',b);color()});
  const point=e=>{const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(map.getScreenCTM().inverse()),q=[p.x-9,40-p.y],c=at(q);
    if(c!==cur&&Math.hypot(c[0]-q[0],c[1]-q[1])<(e.pointerType==='touch'?5:2.5))pick(c)};
  map.addEventListener('pointermove',point);map.addEventListener('click',point); // a tap
  map.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch'&&document.activeElement!==map)pick(at(START[node]))});
  map.addEventListener('keydown',e=>{const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];if(!d)return;e.preventDefault();
    const s=c=>{const u=c[0]-cur[0],v=c[1]-cur[1],f=u*d[0]+v*d[1],o=Math.abs(u*d[1])+Math.abs(v*d[0]);return f>0&&o<=f*2?f+o*2:1e9};
    const c=D.cells[node].reduce((a,c)=>s(c)<s(a)?c:a);if(s(c)<1e9)pick(c)});
  draw();
}
if(entry){const m=await createMap(root,D,entry,landed);return{...m,reset(){$('[data-node=C]').click();$('[data-view=route]').click()}}}
}
