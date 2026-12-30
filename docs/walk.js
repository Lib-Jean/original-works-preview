import { createInteriorRenderer } from './room-renderer.js?v=3';
import { homeLayout } from './walk-layout.js?v=4';
import { getProducts } from './catalog.js?v=4';
import { visibility } from './review-store.js?v=2';
import { fillFrameOptions, frameFinishes } from './frames.js';

const byId = (id) => document.getElementById(id);
const canvas = byId('walk-canvas');
const stage = byId('walk-stage');
const message = byId('walk-message');
const select = byId('object-select');
const light = byId('walk-light');
const artSelect = byId('walk-art');
const frameSelect = byId('walk-frame');
const original = homeLayout();
const entry = {
  living: [2.74,1.59,6.26,-2.68,-.126],
  dining: [5.10,1.63,6.42,2.79,-.09],
  library: [-.80,1.50,7.82,.68,-.25],
};
const stateKey = 'original-works-walk-layout';
let [x,y,z,yaw,pitch] = entry.living;
let objects = structuredClone(original.items);
let pictures = [{id:'wall-art',name:'Main painting',at:[1.26,1.88,.14],turn:0,frame:'oak',product:'flowers-fruit'}];
try {
  const saved = JSON.parse(localStorage.getItem(stateKey) ?? 'null');
  if (saved?.objects) {
    for (const object of objects) {
      const savedObject = saved.objects[object.id];
      const priorDeskChair = object.id === 'desk-seat' && savedObject?.at?.join() === '0.8,0,8.4' && savedObject.turn === Math.PI;
      if (!priorDeskChair && savedObject?.at?.length === 3 && savedObject.at.every(Number.isFinite)) {
        object.at = savedObject.at;
        if (Number.isFinite(savedObject.turn)) object.turn = savedObject.turn;
      }
    }
    if (saved.pictures?.length && saved.pictures.every((p) => p.at?.length === 3 && p.at.every(Number.isFinite))) pictures = saved.pictures;
  }
} catch { /* browser storage is optional */ }

let mode = 'explore';
let selected;
let products = [];
let model = [];
let boxes = [];
let shadows = true;
let animation = 0;
let previousTime = 0;
let pointer;
let place = false;
const pressed = new Set();
const structure = original.structure;
const clamp = (n, min, max) => Math.max(min, Math.min(max,n));
const radians = Math.PI / 180;
const rotate = ([x,y,z], t) => [x*Math.cos(t)+z*Math.sin(t),y,z*Math.cos(t)-x*Math.sin(t)];
const staticObstacles = structure.filter((p) => p.obstacle);
const nameById = new Intl.Collator('en',{numeric:true});
let renderer;
try { renderer = createInteriorRenderer(canvas); } catch { /* show the compatible fixed scene link below */ }
if (!renderer) {
  message.textContent = 'This browser needs WebGL 2 for walking. Quick room preview is available above.';
} else {
  initialize().catch(() => {
    message.hidden = false;
    message.textContent = 'The artwork catalog could not load. Refresh the preview to try again.';
  });
}

function save() {
  try { localStorage.setItem(stateKey, JSON.stringify({pictures, objects:Object.fromEntries(objects.map(({id,at,turn})=>[id,{at,turn}]))})); } catch { /* optional persistence */ }
}

function rebuild() {
  boxes = [];
  model = [...structure];
  for (const item of objects) {
    for (const part of item.parts) {
      const at = rotate(part.at,item.turn).map((n,i)=>n+item.at[i]);
      const mesh = {...part,at,turn:(part.turn ?? 0)+item.turn};
      model.push(mesh);
      boxes.push({mesh,item});
    }
  }
  shadows = true;
  schedule();
}

function paintingObjects() {
  return pictures.flatMap((p) => {
    const artwork = products.find((art)=>art.id===p.product);
    if (!artwork) return [];
    const aspect = artwork.preview_aspect;
    const edge = .4 * (artwork.preview_scale ?? 1);
    return [{...p,image:artwork.image,width:aspect>1?edge:edge*aspect,height:aspect>1?edge/aspect:edge}];
  });
}

function schedule() { if (!animation) animation = requestAnimationFrame(tick); }
function tick(time) {
  animation = 0;
  const dt = Math.min((time-(previousTime||time))/1000,.035);
  previousTime = time;
  if (pressed.size) moveViewer(dt);
  const aim = [x+Math.sin(yaw)*Math.cos(pitch),y+Math.sin(pitch),z+Math.cos(yaw)*Math.cos(pitch)];
  renderer.render({room:'walk',wall:'ivory',light:light.value,
    walk:{eye:[x,y,z],aim,geometry:model,paintings:paintingObjects(),updateShadows:shadows}});
  shadows = false;
  if (pressed.size) schedule();
}
function blocked(px,pz) {
  if (px < -3.72 || px > 8.13 || pz < .24 || pz > 10.72 || (px>3.83 && pz>6.79)) return true;
  for(const {at,scale} of staticObstacles) {
    if(Math.abs(px-at[0])<scale[0]/2+.17 && Math.abs(pz-at[2])<scale[2]/2+.17)return true;
  }
  return objects.some((o) => {
    if (!o.foot || o.at[1]>.95) return false;
    const [lx,,lz]=rotate([px-o.at[0],0,pz-o.at[2]],-o.turn);
    return Math.abs(lx)<o.foot[0]+.17 && Math.abs(lz)<o.foot[1]+.17;
  });
}
function moveViewer(dt) {
  const step = (k,other)=> Number(pressed.has(k)||pressed.has(other));
  const forward=step('w','arrowup')-step('s','arrowdown');
  const sideways=step('d','arrowright')-step('a','arrowleft');
  const speed = dt*2/Math.max(1,Math.hypot(forward,sideways));
  const nx=x+(Math.sin(yaw)*forward-Math.cos(yaw)*sideways)*speed;
  const nz=z+(Math.cos(yaw)*forward+Math.sin(yaw)*sideways)*speed;
  if(!blocked(nx,z))x=nx;
  if(!blocked(x,nz))z=nz;
  y=clamp(y+dt*(step('e','pageup')-step('q','pagedown')),.50,2.57);
}
function rayBox(ray, mesh) {
  const offset=rotate(ray.origin.map((n,i)=>n-mesh.at[i]),-(mesh.turn??0));
  const direction=rotate(ray.direction,-(mesh.turn??0));
  let near=0,far=Infinity,axis=-1,sign=0;
  for(let i=0;i<3;i++){
    const r=mesh.scale[i]/2;
    if(Math.abs(direction[i])<.00001){if(Math.abs(offset[i])>r)return null;continue;}
    const a=(-r-offset[i])/direction[i],b=(r-offset[i])/direction[i];
    if(Math.min(a,b)>near){near=Math.min(a,b);axis=i;sign=a<b?-1:1;}
    far=Math.min(far,Math.max(a,b));
    if(near>far)return null;
  }
  if(axis<0)return null;
  const normal=[0,0,0];normal[axis]=sign;
  return {t:near,axis,normal:rotate(normal,mesh.turn??0),p:ray.origin.map((n,i)=>n+near*ray.direction[i])};
}
function pick(ray) {
  let found=null;
  for(const {mesh,item} of [...boxes,...paintingObjects().map(p=>({mesh:{at:p.at,scale:[p.width,p.height,.12],turn:p.turn},item:pictures.find(q=>q.id===p.id)}))]){
    const hit=rayBox(ray,mesh);
    if(hit && (!found||hit.t<found.t))found={...hit,item};
  }
  return found;
}
function hitWall(ray) {
  let best=null;
  for(const mesh of staticObstacles){
    if(mesh.scale[1]<2.85)continue;
    const hit=rayBox(ray,mesh);
    if(hit && hit.axis!==1 && hit.p[1]>.54 && hit.p[1]<2.91 && (!best||hit.t<best.t))best=hit;
  }
  return best;
}
function onPlane(ray,height) {
  if(Math.abs(ray.direction[1])<.019)return null;
  const t=(height-ray.origin[1])/ray.direction[1];
  return t>0&&t<21?ray.origin.map((v,i)=>v+t*ray.direction[i]):null;
}
function updateObject(item, next, angle=item.turn) {
  const difference=angle-item.turn;
  for(const child of objects.filter(o=>o.parent===item.id)){
    child.at=rotate(child.at.map((v,i)=>v-item.at[i]),difference).map((v,i)=>v+next[i]);
    child.turn+=difference;
  }
  item.at=next;item.turn=angle;
  rebuild();
}
function setSelected(item) {
  selected=item;
  select.value=item?.id??'';
  byId('height').value=item?.at[1]??0;
  byId('height-value').value=Number(item?.at[1]??0).toFixed(2)+' m';
  message.textContent=item?'Selected · '+item.name:'';
  message.hidden=!item;
}
function options() {
  const list=[...pictures,...objects].sort((a,b)=>nameById.compare(a.name,b.name));
  select.replaceChildren(new Option('Choose an object',''),...list.map(o=>new Option(o.name,o.id)));
  setSelected(selected);
}
function setMode(next) {
  mode=next;
  place=false;
  byId('explore').setAttribute('aria-pressed',String(next==='explore'));
  byId('arrange').setAttribute('aria-pressed',String(next==='arrange'));
  stage.dataset.edit=String(next==='arrange');
  byId('arrange-controls').hidden=next!=='arrange';
  byId('walk-help').textContent=next==='arrange'?'Select and drag a piece of furniture. Change its height or rotate it in the side panel. The arrow keys still move you.':'Drag to look 360°. Use WASD or the arrow keys to walk. Q and E lower or raise the viewpoint.';
  if(next==='explore')setSelected(undefined);
  canvas.focus({preventScroll:true});
}
function jump(room) {
  [x,y,z,yaw,pitch]=entry[room];
  schedule();
}
function wallPosition(item, hit) {
  item.at=hit.p.map((v,i)=>v+hit.normal[i]*.045);
  item.turn=Math.atan2(hit.normal[0],hit.normal[2]);
  shadows=true;
  schedule();
  setSelected(item);
}

async function initialize() {
  rebuild();
  const [catalog,include] = await Promise.all([getProducts(),visibility()]);
  products=catalog;
  const params = new URLSearchParams(location.search);
  const artwork = params.get('artwork');
  if (Array.from(light.options).some((option) => option.value === params.get('light'))) light.value = params.get('light');
  const visible=catalog.filter(p=>include(p)||p.id===artwork);
  artSelect.replaceChildren(...visible.map(p=>new Option(p.title_en,p.id)));
  artSelect.value=visible.some(p=>p.id===artwork)?artwork:pictures[0].product;
  if(!artSelect.value)artSelect.selectedIndex=0;
  pictures[0].product=artSelect.value;
  fillFrameOptions(frameSelect);
  frameSelect.value=Object.hasOwn(frameFinishes,pictures[0].frame)?pictures[0].frame:'oak';
  options();
  schedule();

  const keys = ['w','a','s','d','q','e','arrowup','arrowdown','arrowleft','arrowright','pageup','pagedown'];
  document.addEventListener('keydown',(event)=>{
    const key=event.key.toLowerCase();
    if(!keys.includes(key)||event.ctrlKey||event.metaKey||event.target.closest('select,input,button,textarea,a'))return;
    event.preventDefault();
    if(!pressed.size)previousTime=0;
    pressed.add(key);schedule();
  });
  document.addEventListener('keyup',(e)=>pressed.delete(e.key.toLowerCase()));
  window.addEventListener('blur',()=>pressed.clear());
  for(const button of document.querySelectorAll('.move-pad button')){
    button.addEventListener('pointerdown',(event)=>{button.setPointerCapture(event.pointerId);pressed.add(button.dataset.key);schedule();});
    for(const event of ['lostpointercapture','pointerup','pointercancel'])button.addEventListener(event,()=>pressed.delete(button.dataset.key));
  }
  canvas.addEventListener('pointerdown',(event)=>{
    if(event.button!==0)return;
    canvas.focus({preventScroll:true});
    const ray=renderer.ray(event.clientX,event.clientY);
    if(!ray)return;
    if(place){
      const wall=hitWall(ray);
      if(wall){wallPosition(pictures[0],wall);save();place=false;}
      else {message.hidden=false;message.textContent='Choose a wall surface to hang the artwork.';}
      return;
    }
    pointer={id:event.pointerId,x:event.clientX,y:event.clientY,drag:false};
    if(mode==='arrange'&&!event.shiftKey){
      const found=pick(ray);
      setSelected(found?.item);
      if(!found){pointer=null;return;}
      const plane=onPlane(ray,selected.at[1]);
      pointer.drag=true;
      pointer.offset=plane?plane.map((value,i)=>value-selected.at[i]):[0,0,0];
    }
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove',(event)=>{
    if(pointer?.id!==event.pointerId)return;
    if(pointer.drag&&selected){
      const ray=renderer.ray(event.clientX,event.clientY);
      if(!ray)return;
      if(pictures.includes(selected)){
        const wall=hitWall(ray);if(wall)wallPosition(selected,wall);
      }else{
        const p=onPlane(ray,selected.at[1]);
        if(p){
          const px=clamp(p[0]-pointer.offset[0],-3.77,8.13), pz=clamp(p[2]-pointer.offset[2],.24,10.65);
          if(px<3.8||pz<6.76) updateObject(selected,[px,selected.at[1],pz]);
        }
      }
    }else{
      yaw-=(event.clientX-pointer.x)*.0060;
      pitch=clamp(pitch-(event.clientY-pointer.y)*.005,-84*radians,84*radians);
      pointer.x=event.clientX;pointer.y=event.clientY;schedule();
    }
  });
  canvas.addEventListener('lostpointercapture',()=>{if(pointer?.drag)save();pointer=null;});
  byId('arrange').onclick=()=>setMode('arrange');
  byId('explore').onclick=()=>setMode('explore');
  byId('jump').onchange=(e)=>jump(e.target.value);
  light.onchange=()=>{shadows=true;schedule();};
  select.onchange=()=>setSelected([...pictures,...objects].find(o=>o.id===select.value));
  byId('place-art').onclick=()=>{
    setMode('arrange');
    place=true;
    setSelected(pictures[0]);
    message.textContent='Click a wall to hang the selected painting.';
  };
  artSelect.onchange=()=>{pictures[0].product=artSelect.value;shadows=true;schedule();save();};
  frameSelect.onchange=()=>{pictures[0].frame=frameSelect.value;schedule();save();};
  for(const [id,angle] of [['left-turn',-.17],['right-turn',.17]])byId(id).onclick=()=>{
    if(!selected||pictures.includes(selected))return;
    updateObject(selected,[...selected.at],selected.turn+angle);save();
  };
  byId('height').oninput=(e)=>{
    if(!selected)return;
    const at=[selected.at[0],Number(e.target.value),selected.at[2]];
    if(pictures.includes(selected)){selected.at=at;shadows=true;schedule();}
    else updateObject(selected,at);
    setSelected(selected);save();
  };
  byId('reset-view').onclick=()=>jump(byId('jump').value);
  byId('reset-home').onclick=()=>{
    objects=structuredClone(original.items);
    pictures[0].at=[1.26,1.88,.14];pictures[0].turn=0;setSelected(undefined);options();rebuild();save();
  };
  byId('expand').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await stage.requestFullscreen();}
    catch{message.hidden=false;message.textContent='Full screen is unavailable here.';}
  };
  new ResizeObserver(schedule).observe(canvas);
}
