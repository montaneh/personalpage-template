import {fireplaceSound} from './hearth-sound.js';

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
const poses={
  wide:[0,1.25,4.72,0,1.18,.8,49],
  hearth:[.91,1.11,3.76,0,.72,1.04,46],
  phone:[-.35,.94,3.38,0,.91,.79,66],
  logs:[-.25,.525,2.18,0,.35,1,43],
};
export function mountHearth(desk,{zh,signal,room,paint,exit,motion,visible}) {
  const t=(en,cn)=>zh?cn:en;
  const audio=fireplaceSound(signal);
  const state={heat:1,night:0,time:1};
  const bar=document.createElement('div');
  bar.className='hearth-bar';
  bar.hidden=true;
  bar.setAttribute('role','group');
  bar.setAttribute('aria-label',t('Fireplace','壁炉'));
  bar.innerHTML=`
    <div class="hearth-views">
      <button data-shot="wide">${t('Library','阅读角')}</button>
      <button data-shot="hearth">${t('Fireside','炉边')}</button>
      <button data-shot="logs">${t('Close-up','近看')}</button>
    </div>
    <div>
      <button data-light></button>
      <button data-flame></button>
      <button data-sound></button>
      <input type="range" min="0" max="100" value="50" aria-label="${t('Fire volume','炉火音量')}">
    </div>
    <button data-leave aria-label="${t('Back to the room','返回房间')}">×</button>`;
  desk.querySelector('.desk-viewport').append(bar);
  const get=s=>bar.querySelector(s);
  const volume=get('input'), flame=get('[data-flame]'), sound=get('[data-sound]');
  let muted=false, shot='hearth', zoom=1, yaw=0, pitch=0, level=50;
  let last=0, timer, frame;
  function cameraPose(aspect) {
    const key=shot==='hearth' && aspect<.93?'phone':shot;
    const [x,y,z,tx,ty,tz,fov]=poses[key];
    const depth=Math.hypot(x-tx,z-tz),r=Math.hypot(depth,y-ty);
    const angle=clamp(Math.atan2(x-tx,z-tz)+yaw,-.79,.79);
    const tilt=clamp(Math.atan2(y-ty,depth)+pitch,Math.asin((.23-ty)/r),Math.asin(Math.min(.62,(2.8-ty)/r)));
    const fit=Math.max(1,({wide:1.18,hearth:1.08,phone:.54,logs:1.34}[key])/aspect);
    const field=2*Math.atan(Math.tan(fov*Math.PI/360)*fit/zoom)*180/Math.PI;
    return [tx+r*Math.sin(angle)*Math.cos(tilt),ty+r*Math.sin(tilt),tz+r*Math.cos(angle)*Math.cos(tilt),
      tx,ty,tz,clamp(field,15,96)];
  }
  function listen(){
    audio(!bar.hidden && state.heat && !muted && !document.hidden ? level/100 : 0,()=>{
      muted=true;
      sound.textContent=t('Retry sound','重试声音');
    });
  }
  function update(){
    flame.textContent=state.heat?t('Put out','熄火'):t('Light','点火');
    get('[data-light]').textContent=state.night?t('Day','白天'):t('Night','夜晚');
    sound.textContent=muted?t('Unmute','开声'):t('Mute','静音');
    sound.disabled=volume.disabled=!state.heat;
    volume.value=muted?0:level;
    for(const b of bar.querySelectorAll('[data-shot]'))b.setAttribute('aria-pressed',String(b.dataset.shot===shot));
    listen();
  }
  function reset(name) { shot=name; zoom=1; yaw=pitch=0; }
  bar.addEventListener('click',event=>{
    const b=event.target.closest('button');
    if(!b)return;
    if(b.hasAttribute('data-leave'))return exit();
    if(b.dataset.shot)reset(b.dataset.shot);
    if(b===flame)state.heat=1-state.heat;
    if(b===sound)muted=!muted;
    if(b.hasAttribute('data-light'))state.night=1-state.night;
    update();paint();
  },{signal});
  volume.addEventListener('input',()=>{
    muted=!volume.valueAsNumber;
    if(!muted)level=volume.valueAsNumber;
    update();
  },{signal});
  document.addEventListener('visibilitychange',listen,{signal});
  // Never redraw the entire room for a hidden fire. Software WebGL uses
  // a still, and motion preferences apply to the flame as well as the camera.
  function tick(now) {
    if(signal.aborted)return;
    const active=state.heat && motion() && !document.hidden && visible();
    if(active && now-last>=48){
      state.time+=Math.min(.1,(now-last)/1000);
      last=now;
      paint(true);
    }
    if(active) frame=requestAnimationFrame(tick);
    else timer=setTimeout(()=>{frame=requestAnimationFrame(tick);},300);
  }
  if(!room.software)frame=requestAnimationFrame(tick);
  signal.addEventListener('abort',()=>{
    cancelAnimationFrame(frame);clearTimeout(timer);bar.remove();
  },{once:true});
  return {
    state,cameraPose,
    open(){
      reset('hearth');bar.hidden=false;state.night=1;
      update();get('[data-leave]').focus({preventScroll:true});
    },
    close(){bar.hidden=true;state.night=0;listen();},
    toggle(){flame.click();},
    move(dx,dy,ratio=1){
      yaw=clamp(yaw-dx*1.6/desk.clientHeight,-1.1,1.1);
      pitch=clamp(pitch+dy*1.6/desk.clientHeight,-.55,.6);
      zoom=clamp(zoom*ratio,.8,2.6);
    },
  };
}
