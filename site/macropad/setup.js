// The page's controls, for the page itself or for a copy of it inside the homepage (then entry says where its picture is)
import { createPad } from './model.js?v=4'
export async function setup(root, entry) {
const $=(s,r=root)=>r.querySelector(s),$$=(s,r=root)=>[...r.querySelectorAll(s)];
document.documentElement.classList.add('js');

document.documentElement.classList.add('js');
/* sheets */
const arts=$$('.sheets article'),bar=$('.tabs');
arts.forEach((a,i)=>{const b=document.createElement('button');b.textContent=a.dataset.tab;b.setAttribute('role','tab');b.id='t-'+a.id;b.setAttribute('aria-controls',a.id);
 a.setAttribute('role','tabpanel');a.setAttribute('aria-labelledby',b.id);b.onclick=()=>show(i);
 b.onkeydown=e=>{const s={ArrowRight:1,ArrowLeft:-1}[e.key];if(s){const n=(i+s+arts.length)%arts.length;show(n);bar.children[n].focus()}};bar.append(b)});
function show(n){arts.forEach((a,i)=>{a.hidden=i!==n;bar.children[i].setAttribute('aria-selected',i===n);bar.children[i].tabIndex=i===n?0:-1})}
show(0);
const dlg=$('#big'),pan=$('.pan'),big=new Image;
$$('.sheet').forEach((s,i)=>s.onclick=()=>{const m=$('img',s);big.src=m.currentSrc||m.src;big.alt=m.alt;big.style.setProperty('--n',m.getAttribute('width'));$('#bt').textContent=arts[i].dataset.tab;pan.append(big);fit(false);dlg.showModal();document.documentElement.style.overflow='hidden';pan.scrollTo(0,0)});
function fit(f){dlg.classList.toggle('fit',f);$('#bz').textContent=f?'Full size':'Fit to screen'}
$('#bz').onclick=()=>fit(!dlg.classList.contains('fit'));$('#bx').onclick=()=>dlg.close();dlg.onclose=()=>document.documentElement.style.overflow='';
let d;pan.onpointerdown=e=>{if(e.pointerType==='mouse'){d=[e.clientX+pan.scrollLeft,e.clientY+pan.scrollTop];pan.setPointerCapture(e.pointerId);e.preventDefault();pan.focus()}};
pan.onpointermove=e=>{if(d)pan.scrollTo(d[0]-e.clientX,d[1]-e.clientY)};pan.onpointerup=pan.onpointercancel=()=>d=null;
/* the live model */
const canvas=$('#pad'),card=$('#part'),views=$$('.views button');
const info=(name,x)=>{card.hidden=!x;if(x){$('#part-name').textContent=x[0];$('#part-meta').textContent=x[1];$('#part-role').textContent=x[2]||''}};
return createPad(canvas,{onPick:info,entry}).then(p=>{if(!entry)canvas.classList.add('ready');
 views.forEach((x,i)=>x.addEventListener('click',()=>{views.forEach(y=>y.setAttribute('aria-pressed',y===x));p.pick(null);p.view(i)}));
 $('#part-close').addEventListener('click',()=>p.pick(null));addEventListener('keydown',e=>{if(e.key==='Escape')p.pick(null)});
 return {...p,show:on=>canvas.classList.toggle('ready',on),reset(){p.pick(null);views[0].click()}}});
}
