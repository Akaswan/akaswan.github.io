// The page's controls, for the page itself or for a copy of it inside the homepage (then entry says where its picture is)
import { words } from '/shared/touch.js?v=41'
import { createPad } from './model.js?v=41'
import { sheets } from './sheets.js?v=41'
export async function setup(root, entry, landed) { // landed: it starts in its place on the page
const $=(s,r=root)=>r.querySelector(s),$$=(s,r=root)=>[...r.querySelectorAll(s)];
const closeSheet=sheets($$('.sheet'),$('#big'));
/* the live model */
const canvas=$('#pad'),card=$('#part'),tip=$('#turn'),hint=$('#turn b');
for(const p of [$('#turn span'),$('.head p')])p.textContent=p.textContent.replace(/Click.*/,words);
const turned=on=>{tip.classList.toggle('done',on);hint.textContent=on?words('Double-click to put it back'):'Drag to turn it'};
const info=(name,x)=>{card.hidden=!x;if(x){$('#part-name').textContent=x[0];$('#part-meta').textContent=x[1];$('#part-role').textContent=x[2]||''}};
const views=$$('.views button'),viewed=v=>views.forEach(b=>{const on=b.dataset.view===v;b.setAttribute('aria-pressed',on);b.classList.toggle('line',!on)});
return createPad(canvas,{onPick:info,onTurn:turned,onView:viewed,entry,landed}).then(p=>{if(!entry||landed)canvas.classList.add('ready');
 views.forEach(b=>b.addEventListener('click',()=>p.view(b.dataset.view)));
 $('#part-close').addEventListener('click',()=>p.pick(null));addEventListener('keydown',e=>{if(e.key==='Escape')p.pick(null)});
 return {...p,show:on=>canvas.classList.toggle('ready',on),reset(){closeSheet();p.pick(null);p.home();turned(false)}}});
}
