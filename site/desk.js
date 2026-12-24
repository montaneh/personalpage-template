import { brand } from './profile.js';
import {isLife,lifePose,lifeView,mountLife} from './life.js';
import {liteMarkup,mountLite} from './desk-lite.js?v=lite2';
import {cabinMarkup,getMarkers,mountBoard,mountTape} from './desk-cabin.js?v=level1';
import {desktopMarkup,glyph,mountDesktop,nowEntries} from './desk-os.js?v=lite2';
import {liveMarkup,mountLive} from './desk-live.js?v=mu1';
import {mountNotes} from './desk-notes.js?v=lite2';

const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const wrap=a=>((a%360)+540)%360-180;
const wallIndex=yaw=>(Math.round(wrap(yaw)/90)+4)%4;
const faceWall=bay=>({yaw:wrap(90*bay),pitch:0,zoom:0});
export const overview={yaw:-32,pitch:17,zoom:-1};
const overviewIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M12 2 2.5 7.5v10L12 23l9.5-5.5v-10L12 2Zm0 21V13L2.5 7.5M12 13l9.5-5.5"/></svg>';
const levelIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M3 8V5h4m10 0h4v3M3 16v3h4m10 0h4v-3M2 12h6m8 0h6"/><circle cx="12" cy="12" r="2.5"/></svg>';

// Keep the current page and reading position under the open book.
export function openWriting(tool, options, session) {
  if(tool==='manuscript') return session?.manuscript();
  session?.pause?.();
  const dialog=document.createElement('dialog');
  const controller=new AbortController();
  dialog.className='writing-dialog';
  dialog.setAttribute('data-page-interactive','');
  document.body.append(dialog);
  dialog.addEventListener('close',()=>{
    controller.abort();
    dialog.remove();
  },{once:true});
  dialog.setAttribute('aria-label',options.zh?'研究手记':'Field Notes');
  dialog.innerHTML='<div class="desk-notes-host"></div>';
  dialog.showModal();
  mountNotes(dialog.firstElementChild,{
    ...options, signal:controller.signal, fromWrite:true, lite:!!session?.lite,
    close:()=>dialog.close(),
    openComputer() {
      dialog.close();
      session?.manuscript(true);
    },
  });
}

export function deskMarkup(options) {
  const t=(en,cn)=>options.zh?cn:en;
  if(options.lite) return `<div class="desk" data-room="lite" data-viewing="desk">
    <h1 class="sr-only" id="chapter-title" tabindex="-1">${t('Explore','探索')}</h1>
    ${liteMarkup(options.zh,options.sea,nowEntries(options,true))}
    <div class="desk-wall-host" data-page-interactive></div>
  </div>`;
  return `<div class="desk" data-viewing="desk" data-facing="0" data-travel>
    <h1 class="sr-only" id="chapter-title" tabindex="-1">${brand('workspaceName',options.zh)}</h1>
    <div class="desk-viewport" data-boot-code="${brand('osBootCode',options.zh)}" data-page-interactive>
      <canvas class="desk-room" aria-hidden="true"></canvas>
      <span class="desk-tip" aria-hidden="true" hidden></span>
      ${cabinMarkup(options.zh,options.sea)}
      ${liveMarkup(options.zh)}
      <nav class="desk-zoom" aria-label="${t('Room view','工作室视角')}">
        <button data-desk="level" aria-keyshortcuts="L" title="${t('Face the nearest wall','正对当前墙面')} (L)">${levelIcon}${t('Eye level','平视')}</button>
        ${[['overview',overviewIcon,'Full room','全景'],['in',glyph('plus'),'Zoom in','放大'],['out',glyph('minus'),'Zoom out','缩小'],['reset',glyph('reset'),'Reset view','复位']].map(([key,icon,en,cn])=>
          `<button data-desk="${key}" aria-label="${t(en,cn)}" title="${t(en,cn)}">${icon}${key==='overview'?t(en,cn):''}</button>`).join('')}
      </nav>
      <div class="desk-glass">${desktopMarkup(options)}
        <div class="desk-boot" aria-hidden="true" hidden>
          <strong>${glyph('screen')} ${brand('osTitle',options.zh)}</strong><span>BOOT / 02</span>
          <div></div><small>${t('Loading ','正在载入 ')+brand('workspaceName',options.zh)}</small>
        </div>
      </div>
    </div>
    <div class="desk-wall-host" data-page-interactive></div>
    <div class="desk-notes-host" data-page-interactive hidden></div>
  </div>`;
}

// The paper clone uses a still rendered from the same WebGL desk.
export function previewDesk(desk) { if(desk.dataset.room!=='lite') desk.dataset.print=''; }

export function mountDesk(desk,options,saved) {
  if (options.lite) return mountLite(desk,options,saved);
  const controller=new AbortController(), {signal}=controller;
  const select=s=>desk.querySelector(s);
  const viewport=select('.desk-viewport'), canvas=select('.desk-room');
  const tip=select('.desk-tip');
  const shell=select('.os-shell'), notes=select('.desk-notes-host'), boot=select('.desk-boot');
  const tabs=[...desk.querySelectorAll('[data-bay]')], tools=[...desk.querySelectorAll('[data-tools]')];
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const motion=()=>!reduced.matches && document.documentElement.dataset.motion!=='paused';
  const tape=mountTape(desk,options.zh,signal);
  const live=mountLive(select('.live-console'),{zh:options.zh,canvas,signal,invalidate,exit:back,
    studio(){ live.close(); enter(marker('cartridge',1)); },
  });
  const os=mountDesktop(shell,{...options,signal,exit:back});
  let mode='desk', room, hearth, life, ready=false, notesSession, bootTimer, facing;
  const home=faceWall(0);
  let view={yaw:saved?.yaw??home.yaw,pitch:saved?.pitch??home.pitch,zoom:saved?.zoom??0,life:saved?.life??0};
  let destination, wheelGoal, zoomAnchor, closeup, target, progress=0, hover, animation, frame, settle, tapeFrame, spin=0, vinylAngle=0;
  // Repeated turns count from the requested wall, even during the flight.
  const currentBay=()=>wallIndex((destination || wheelGoal || view).yaw);
  let markers=getMarkers(desk), entries=[];
  const wall=mountBoard(desk,options.zh,signal,items=>{
    entries=items;
    markers=getMarkers(desk);
    room?.updateBoard(items);
  },back);
  const marker=(key,bay)=>markers.find(t=>t.bay===bay && t.key===key);
  const ui=el=>el.closest('.desk-zoom,.cabin-nav,.desk-mobile,.desk-glass');
  const power=select('[data-desk=reboot]');
  function setPower(on) {
    room?.power(on);
    power.setAttribute('aria-pressed',String(on));
    invalidate();
  }
  power.setAttribute('aria-pressed','true');
  const dim=select('[data-desk=lamp]');
  dim.setAttribute('aria-pressed','true');

  function orient() {
    const next=wallIndex(view.yaw);
    const overhead=view.zoom<-.55;
    const level=!progress && Math.abs(view.zoom)<.001 && Math.abs(view.pitch)<.001 &&
      Math.abs(wrap(view.yaw-90*next))<.001;
    if(facing!==next || overhead!==desk.hasAttribute('data-overview')) {
      facing=next;
      desk.dataset.facing=next;
      tabs.forEach((tab,i)=>{
        tab.setAttribute('aria-pressed',String(!overhead && i===facing));
        tools[i].hidden=i!==facing;
      });
    }
    desk.toggleAttribute('data-zoomed',Math.abs(view.zoom)>.001);
    desk.toggleAttribute('data-overview',overhead);
    desk.toggleAttribute('data-level',level);
    select('[data-desk=overview]').setAttribute('aria-pressed',String(overhead));
    select('[data-desk=level]').setAttribute('aria-pressed',String(level));
    select('[data-desk=out]').disabled=view.zoom<=-1;
    select('[data-desk=in]').disabled=view.zoom>=1;
  }
  // Reuse the last room frame while the stars drift. Camera flights, the
  // fireplace and the record player already present their own frames.
  let skyTime=0, skyFrame=0, lastSky=0, skyVisible=false;
  function skyActive(){
    return ready && skyVisible && !signal.aborted && !document.hidden && motion() &&
      (mode==='desk' || mode==='hearth' || mode==='life' && !life.state.mood);
  }
  function animateSky(now) {
    skyFrame=0;
    if(!skyActive())return;
    const delta=now-lastSky;
    if(delta>=(room.software?125:1000/30-1)){
      skyTime+=Math.min(delta,250)/1000;
      lastSky=now;
      if(!animation && !frame && !settle)room.drawSky(skyTime);
    }
    skyFrame=requestAnimationFrame(animateSky);
  }
  function startSky() {
    if(!skyFrame && skyActive()){
      lastSky=performance.now();
      skyFrame=requestAnimationFrame(animateSky);
    }
  }
  document.addEventListener('visibilitychange',startSky,{signal});
  reduced.addEventListener('change',startSky,{signal});
  function paint(fast=false) {
    if(!ready || signal.aborted || mode==='computer') return;
    const width=desk.clientWidth,height=desk.clientHeight;
    if(!width || !height) return;
    orient();
    const night=mode==='hearth' ? hearth.state.night : document.documentElement.dataset.period==='night' ? .9 : 0;
    skyVisible=room?.draw({...hearth?.state,...life?.state,night,view,width,height,target,progress,fast,skyTime,
      spin,vinylAngle,vinylPlaying:!!tape.track(),dim:desk.hasAttribute('data-dim')});
    startSky();
    for(const m of markers) {
      const {el,bay}=m;
      if(!room) { el.hidden=bay!==facing;continue; }
      const p=room.project(m);
      const outside=view.zoom<-.46;
      const visible=!!p && !outside && Math.abs(wrap(view.yaw-90*bay))<98 && !progress;
      el.hidden=!visible;
      if(!visible) continue;
      el.style.left=p.x*100+'%';
      el.style.top=p.y*100+'%';
      el.style.setProperty('--shift',clamp(90-p.x*width,0,90)-clamp(90-(1-p.x)*width,0,90)+'px');
    }
    clearTimeout(settle);
    settle=fast && !animation ? setTimeout(()=>paint(),155) : 0;
  }
  function invalidate() {
    if(!ready || animation || frame || signal.aborted || mode==='computer') return;
    frame=requestAnimationFrame(()=>{ frame=0;paint(mode==='instrument'); });
  }
  function interact() {
    desk.dataset.explored='';
    orient();
    if(!frame) frame=requestAnimationFrame(()=>{frame=0;paint(true);});
  }
  // A single cancellable camera flight drives presets, object focus and return.
  function cancelFlight() {
    cancelAnimationFrame(animation);
    cancelAnimationFrame(frame);
    clearTimeout(settle);
    frame=animation=settle=0;
    destination=wheelGoal=null;
    desk.removeAttribute('data-travel');
  }
  function fly(to,end=0,done,duration=730) {
    cancelFlight();
    destination=to;
    const start=performance.now(), from={...view}, initial=progress;
    const diff=wrap(to.yaw-from.yaw);
    desk.dataset.travel='';
    function step(now){
      const t=motion() && room ? clamp((now-start)/duration,0,1) : 1;
      const a=t*t*(3-2*t);
      view={yaw:wrap(from.yaw+diff*a),pitch:from.pitch+(to.pitch-from.pitch)*a,zoom:from.zoom+(to.zoom-from.zoom)*a,
        life:(from.life||0)+((to.life||0)-(from.life||0))*a};
      progress=initial+(end-initial)*a;
      if(t<1) animation=requestAnimationFrame(step);
      else {
        animation=0;
        destination=null;
        desk.removeAttribute('data-travel');
        if(!end) target=null;
      }
      paint(t<1);
      if(t===1) done?.();
    }
    if(motion() && room) animation=requestAnimationFrame(step);
    else step(start);
  }
  function clearHover() {
    if(isLife(hover?.key)){room.highlight(null);invalidate();}
    hover?.el.removeAttribute('data-hover');
    hover=null;tip.hidden=true;
    canvas.style.cursor='';
  }
  function moveCamera(to,duration) {
    clearHover();closeup=null;
    desk.dataset.explored='';
    fly(to,0,null,duration);
  }
  function visit(n) {
    const i=(n+4)%4;
    if(i!==1) tape.stop();
    moveCamera(faceWall(i),view.zoom<-.4?780:460);
  }
  function zoomBy(amount,x=.5,y=.5) {
    const base=wheelGoal || destination || view;
    const prev=base.zoom;
    // Pause at normal distance when crossing from a close-up to the
    // overhead orbit. Returning should not depend on the cursor's new Y.
    const zoom=prev*(prev+amount)<0 ? 0 : clamp(prev+amount,-1,1);
    if(prev<=-.46) zoomAnchor=faceWall(wallIndex(base.yaw));
    else if(!prev) zoomAnchor={...base};
    if(zoomAnchor && prev*amount<0) {
      const t=1-zoom/prev;
      return {zoom,life:base.life,yaw:wrap(base.yaw+wrap(zoomAnchor.yaw-base.yaw)*t),
        pitch:base.pitch+(zoomAnchor.pitch-base.pitch)*t};
    }
    const delta=Math.max(zoom,0)-Math.max(prev,0);
    // Bias a push towards the cursor, but never steer an overhead orbit.
    return {zoom,life:base.life,yaw:wrap(base.yaw+(x-.5)*delta*57),pitch:clamp(base.pitch+(y-.5)*delta*39,-81,83)};
  }
  function dolly(to) {
    if(!motion()) {view=to;interact();return;}
    const active=!!wheelGoal;
    wheelGoal=to;
    if(active) return;
    let last=performance.now()-14;
    const follow=now=>{
      const fraction=1-Math.exp(-clamp(now-last,10,90)/62);
      last=now;
      const goal=wheelGoal;
      view.yaw=wrap(view.yaw+wrap(goal.yaw-view.yaw)*fraction);
      view.pitch+=(goal.pitch-view.pitch)*fraction;
      view.zoom+=(goal.zoom-view.zoom)*fraction;
      if(Math.abs(goal.zoom-view.zoom)<.004) {
        view=goal;
        wheelGoal=null;
        animation=0;
      } else animation=requestAnimationFrame(follow);
      paint(true);
    };
    cancelAnimationFrame(frame);frame=0;
    desk.dataset.explored='';
    animation=requestAnimationFrame(follow);
  }
  function change(name) {
    if(mode==='life' && name!=='life')life.close();
    if(mode==='hearth' && name!=='hearth')hearth.close();
    mode=name;desk.dataset.viewing=name;
    shell.inert=name!=='computer';
    if (!shell.inert) os.updateTime();
    viewport.inert=name==='wall'||name==='notes'||name==='chapter';
    clearTimeout(bootTimer);boot.hidden=true;
  }
  function hideNotes() { notesSession?.abort();notes.hidden=true; }
  function computer(app, state) {
    hideNotes();
    change('computer');
    os.open(app, state);
    shell.focus({preventScroll:true});
  }
  function back() {
    if(reading) return options.closeChapter();
    if(wall.isOpen) return wall.close();
    live.close(); os.stop(); hideNotes(); change('desk');
    select('h1').focus({preventScroll:true});
    if (!room) return loadRoom();
    fly(view,0,null,view.zoom<-.4?960:610);
  }
  function enter(item, app='desktop') {
    const {key,el}=item;
    if(key==='wall'||el.dataset.note) {
      change('wall');wall.open(el.dataset.note);
    } else if(key==='notes') {
      change('notes');notesSession=new AbortController();notes.hidden=false;
      mountNotes(notes,{...options,signal:notesSession.signal,close:back,openComputer:computer});
    } else if(el.getAttribute('href')?.startsWith('#')) {
      // Also retain the exact viewing angle for a mesh (non-anchor) click.
      history.replaceState({...history.state,reading:{page:'now',top:0,desk:{...view}}},'');
      location.hash=el.hash;
    } else if(key==='sea') {
      window.open(el.href,'_blank','noopener,noreferrer');
      back();
    } else if(key==='computer' && power.getAttribute('aria-pressed')==='false') {
      setPower(true);
      computer(app);boot.hidden=false;
      bootTimer=setTimeout(()=>{boot.hidden=true;},motion()?1200:320);
    } else if(room && key==='synth') {
      change('instrument');
      live.open(room.instrument());
    } else if(key==='cartridge'||key==='synth') {
      computer('studio', {instrument:{tone:'harp'}});
    } else computer(key==='computer'?app:key);
  }
  let lastSpin=0;
  desk.addEventListener('tapechange',()=>{
    cancelAnimationFrame(tapeFrame);
    lastSpin=performance.now();
    if(motion() && desk.hasAttribute('data-tape'))tapeFrame=requestAnimationFrame(animateReels);
    invalidate();
  },{signal});
  function animateReels(now) {
    if(!desk.hasAttribute('data-tape') || signal.aborted) return;
    tapeFrame=requestAnimationFrame(animateReels);
    if(motion() && !animation && !frame && now-lastSpin>(room.software?180:65)) {
      const angle=Math.min(now-lastSpin,500)/845;
      if(tape.track())vinylAngle+=angle;
      else spin+=angle;
      lastSpin=now;
      paint(true);
    }
  }
  // Both the directory and the physical objects route to the same monitor.
  // Keep view unchanged so leaving the OS reverses the flight to the exact spot.
  let reading, pendingJump=saved?.lifeTopic;
  function showChapter() {
    change('computer');
    if(document.getElementById('chapters').inert)
      select('#chapter-title')?.focus({preventScroll:true});
  }
  function read(section,label,backToApp) {
    if(!section && !reading)return;
    pendingJump=null;
    reading=section;
    if (section && !room) {
      // Open a deep link even if the visitor changed chapters mid-load.
      ready=true;
      desk.dataset.room='3d';
      delete desk.dataset.loadingRoom;
      desk.removeAttribute('data-travel');
      change('computer');
    }
    os.chapter(section,label);
    if(!ready)return;
    if(!section) {
      if(backToApp) return computer(backToApp);
      os.stop();
      change('desk');
      select('h1').focus({preventScroll:true});
      if (!room) return loadRoom();
      fly(view,0,null,view.zoom<-.42?1050:650);
      return;
    }
    if(mode==='computer'||!room)return showChapter();
    if(mode==='chapter')return;
    clearHover();
    tape.stop();live.close();os.stop();hideNotes();
    if(power.getAttribute('aria-pressed')==='false')setPower(true);
    change('chapter');
    target=marker('computer',0);
    fly(view,1,showChapter,view.zoom<-.42?1120:780);
  }
  // The directory uses the same camera and power state as a click on a model.
  function jump(shortcut) {
    const app=shortcut==='now/desktop'?'desktop':'log';
    if (!ready) { pendingJump=shortcut; return; }
    if(shortcut.startsWith('now/life/')){
      if(mode==='computer') { os.stop();change('desk'); }
      if(!room){pendingJump=shortcut;view={...lifeView};return loadRoom();}
      fly(lifeView,0,()=>focusLife(shortcut.split('/')[2]),550);
      return;
    }
    if (shortcut==='now/room') {
      if(mode==='computer') { os.stop();change('desk'); }
      if (!room) {
        view={...overview};
        return loadRoom();
      }
      moveCamera(overview,920);
    } else if(mode==='computer' || (target?.key==='computer' && progress===1)) {
      cancelFlight();
      computer(app);
    } else {
      progress=0;
      activate(marker('computer',0),app);
    }
  }
  function focusLife(key) {
    if(!isLife(key))return;
    clearHover();tape.stop();closeup=zoomAnchor=null;
    const open=()=>{
      target={...marker(key,3),cameraPose:aspect=>lifePose(key,aspect)};
      change('life');
      life.open(key);
      fly(view,1,null,view.zoom<-.4?1020:620);
    };
    if(mode==='life')fly(view,0,open,260);
    else open();
  }
  function activate(item,app) {
    if(!item) return;
    clearHover();zoomAnchor=null;
    desk.dataset.explored='';
    const {key}=item;
    if(isLife(key))return focusLife(key);
    if(key==='face') return visit(item.bay);
    if(key==='hearth'){
      tape.stop();
      target={...item,cameraPose:hearth.cameraPose};
      change('hearth');
      hearth.open();
      fly(view,1,null,650);
      return;
    }
    if(item.el.hasAttribute('data-chapter-object') && item.el.hash) return enter(item);
    if(key==='reboot') return setPower(power.getAttribute('aria-pressed')!=='true');
    if(key==='lamp' || key==='tape') {
      if(key==='lamp') dim.setAttribute('aria-pressed',String(!desk.toggleAttribute('data-dim')));
      else tape.toggle();
      if(closeup?.key===key) return moveCamera(closeup.previous,550);
      const [x,,z]=item.point;
      closeup={key,previous:{...view}};
      // Keep the actual control in reach so it can be toggled a second time.
      const yaw=item.bay*90+Math.atan2(x,3.4-z)*180/Math.PI;
      fly({yaw,pitch:key==='lamp'?0:5,zoom:clamp(view.zoom,.45,.71)},0,null,view.zoom<-.4?960:540);
      return;
    }
    tape.stop();
    target=item;
    fly(view,1,()=>enter(item,app),view.zoom<-.42?1120:key==='sea'?480:770);
  }

  document.addEventListener('daylightchange',invalidate,{signal});
  const resize=new ResizeObserver(invalidate);
  resize.observe(desk);
  function reveal() {
    ready=true;
    desk.dataset.room='3d';
    delete desk.dataset.loadingRoom;
    desk.removeAttribute('data-travel');
    if (pendingJump) {
      const next=pendingJump;
      pendingJump=null;
      return jump(next);
    }
    paint();
  }

  // Direct OS and reading links don't need an invisible WebGL scene.
  // Build it once, when the visitor first asks to see the physical room.
  let loading=false;
  async function loadRoom() {
    ready=false;
    delete desk.dataset.room;
    desk.dataset.travel='';
    desk.dataset.loadingRoom='';
    if (loading) return;
    loading=true;
    try {
      const module=await import('./desk-room.js?v=level1');
      if (signal.aborted || mode==='computer') return;
      await module.prepareSurfaces();
      if (signal.aborted || mode==='computer') return;
      room=await module.createRoom(canvas,options.zh,invalidate,signal);
      if (signal.aborted) return;
      if (!room) return options.fallback();
      hearth=module.mountHearth(desk,{
        zh:options.zh,room,motion,signal,paint,exit:back,
        visible:()=>ready && !animation && !frame && (mode==='hearth' ||
          (mode==='desk' && !target && facing===3 && view.zoom>=0 && view.pitch>-15))
      });
      life=mountLife(desk,options,{signal,focus:focusLife,exit:back,tape,paint:invalidate});
      room.updateBoard(entries);
      if (mode!=='computer') reveal();
    } catch (error) {
      if (!signal.aborted) {
        console.warn('Opening Lite',error);
        options.fallback();
      }
    } finally {
      loading=false;
    }
  }
  canvas.addEventListener('webglcontextlost',()=>options.fallback(),{signal});
  if (options.startChapter) {
    if (saved?.yaw==null) view=options.startChapter==='life'
      ? {...lifeView} : faceWall(markers.find(m=>m.key===options.startChapter).bay);
    // fillSpread calls read() with the chapter as soon as its DOM is mounted.
  } else if (saved?.app) {
    computer(saved.app, saved);
    reveal();
  } else loadRoom();

  const points=new Map();
  let drag, moved=false;
  function measure() {
    const [a,b=a]=points.values();
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,span:Math.hypot(a.x-b.x,a.y-b.y)};
  }
  const allowed=e=>ready && (mode==='hearth' ? e.target===canvas && !animation : mode==='desk' && !ui(e.target));
  function takeControl() {
    if(!animation) return;
    cancelFlight();
    target=null;progress=0;
    invalidate();
  }
  function pick(event) {
    const el=event.target.closest('.desk-object');
    if(el) return markers.find(m=>m.el===el);
    if(!room) return;
    const r=canvas.getBoundingClientRect();
    const hit=room.pick((event.clientX-r.left)/r.width,(event.clientY-r.top)/r.height,view.zoom<-.46);
    if(hit?.key==='face') return {key:'face',bay:hit.bay,el:tabs[hit.bay]};
    return hit && marker(hit.key,hit.bay);
  }
  viewport.addEventListener('wheel',e=>{
    if(!allowed(e) || !room) return;
    e.preventDefault();
    if(mode==='hearth'){
      hearth.move(0,0,Math.exp(-clamp(e.deltaY,-140,140)*.0018));
      invalidate();return;
    }
    clearHover();closeup=null;
    if(Math.abs(e.deltaX)>Math.abs(e.deltaY)) {
      takeControl();zoomAnchor=null;
      view.yaw=wrap(view.yaw+e.deltaX*.15);
      return interact();
    }
    if(!wheelGoal) takeControl();
    const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?desk.clientHeight:1);
    const r=canvas.getBoundingClientRect();
    dolly(zoomBy(clamp(-delta*(e.ctrlKey ? .008 : .00155),-1,1),(e.clientX-r.x)/r.width,(e.clientY-r.y)/r.height));
  },{signal,passive:false});
  viewport.addEventListener('pointerdown',e=>{
    if(e.isPrimary) moved=false;
    if(!allowed(e) || e.button) return;
    takeControl();
    points.set(e.pointerId,{x:e.clientX,y:e.clientY});
    drag=measure();
    if(points.size>1) moved=true;
  },{signal});
  viewport.addEventListener('pointerleave',clearHover,{signal});
  viewport.addEventListener('pointermove',e=>{
    if(mode==='instrument') return;
    if(!allowed(e) || !room) return clearHover();
    if(!points.has(e.pointerId)) {
      if(mode==='hearth')return;
      if(e.pointerType!=='mouse'||frame||animation||points.size) return;
      const hit=pick(e);
      if(hover?.el!==hit?.el) {
        clearHover();
        if(hit){
          hover=hit;
          if(isLife(hit.key)){room.highlight(hit.key);invalidate();}
          hover.el.dataset.hover='';
          canvas.style.cursor='pointer';
          if(hit.el.hidden || hit.key==='face') {
            tip.textContent=hit.key==='face'?hit.el.textContent:hit.el.getAttribute('aria-label');
            tip.hidden=false;
          }
        }
      }
      if(!tip.hidden) {
        const rect=canvas.getBoundingClientRect();
        tip.style.left=clamp(e.clientX-rect.x,100,rect.width-100)+'px';
        tip.style.top=Math.max(60,e.clientY-rect.y)+'px';
      }
      return;
    }
    points.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const next=measure();
    const dx=next.x-drag.x,dy=next.y-drag.y;
    if(!moved && Math.hypot(dx,dy)<5) return;
    moved=true;closeup=null;
    clearHover();
    if(!viewport.hasPointerCapture(e.pointerId)) viewport.setPointerCapture(e.pointerId);
    viewport.classList.add('dragging');
    if(mode==='hearth') {
      if(drag.span && next.span)hearth.move(0,0,next.span/drag.span);
      else hearth.move(dx,dy);
    } else if(drag.span && next.span) {
      // Moving one finger before the other should not tilt the whole room.
      view=zoomBy(Math.log(next.span/drag.span)/1.32);
    } else {
      zoomAnchor=null;
      const speed=1-.56*Math.max(0,view.zoom);
      view.yaw=wrap(view.yaw-dx*speed*168/desk.clientWidth);
      view.pitch=clamp(view.pitch-dy*speed*94/desk.clientHeight,-81,83);
    }
    interact();drag=next;
  },{signal});
  function release(e) {
    if(!points.delete(e.pointerId)) return;
    if(points.size) drag=measure();
    else {
      viewport.classList.remove('dragging');
      if(mode==='desk' && e.type==='pointerup' && moved && !view.zoom && Math.abs(view.pitch)<4 &&
          Math.abs(wrap(view.yaw-90*facing))<8) moveCamera(faceWall(facing),170);
    }
  }
  window.addEventListener('pointerup',release,{signal,capture:true});
  window.addEventListener('pointercancel',release,{signal,capture:true});
  window.addEventListener('blur',()=>{
    points.clear();
    viewport.classList.remove('dragging');
    clearHover();
  },{signal});

  viewport.addEventListener('click',e=>{
    if(e.target.closest('.desk-glass,.live-console,.hearth-bar') || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if(mode==='life'){if(e.target===canvas)back();return;}
    if(e.detail && moved) {e.preventDefault();moved=false;return;}
    if(mode==='hearth'){
      if(!animation && e.target===canvas && pick(e)?.key==='hearth')hearth.toggle();
      return;
    }
    if(!ready || mode!=='desk'){e.preventDefault();return;}
    const tab=e.target.closest('[data-bay],[data-step-bay]');
    if(tab) return visit(tab.hasAttribute('data-bay')?+tab.dataset.bay:currentBay()+Number(tab.dataset.stepBay));
    const button=e.target.closest('[data-desk]');
    const key=button?.dataset.desk;
    if(key==='reset') return moveCamera(home);
    if(key==='level') return visit(currentBay());
    if(key==='overview') {
      if((destination || view).zoom<-.55) return visit(currentBay());
      return moveCamera({...overview,yaw:wrap(currentBay()*90+overview.yaw)},850);
    }
    if(key==='in'||key==='out') return moveCamera(zoomBy(key==='in' ? .28 : -.28),300);
    if(target) { e.preventDefault();return; }
    const mobile=e.target.closest('.desk-mobile');
    if(mobile && !button) return;
    e.preventDefault();
    activate(mobile?marker(key,facing):pick(e));
  },{signal});
  document.addEventListener('keydown',e=>{
    if(!ready || mode==='chapter'||(!room&&mode==='desk') || mode==='notes'||wall.isOpen||e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey||
        !document.getElementById('chapters').inert) return;
    const key=e.key.toLowerCase();
    if(key==='escape') {
      e.preventDefault();
      if(mode==='computer'||mode==='life'||target) back();
      else moveCamera(home);
    } else if(mode==='desk' && !target && !e.target.closest('input,textarea,select,[contenteditable]')) {
      if(key==='l' || /^[1-4]$/.test(key)) {
        e.preventDefault();visit(key==='l'?currentBay():Number(key)-1);
      } else if(['q','e'].includes(key)||(!e.shiftKey && ['arrowleft','arrowright'].includes(key))) {
        e.preventDefault();visit(currentBay()+(['q','arrowleft'].includes(key)?-1:1));
      } else if(key==='enter' && !e.target.closest('button,a,input,select')) {
        e.preventDefault();activate(marker('computer',0));
      } else if(['+','=','-','0'].includes(key)) {
        e.preventDefault();moveCamera(key==='0'?home:zoomBy(key==='-'?-.28:.28),350);
      }
    }
  },{signal});
  return {
    read, jump, lite:false, zh:options.zh,
    inOS:()=>mode==='computer', studio:os.studio, manuscript:os.manuscript,
    state(){return mode==='computer'&&!reading?{...os.snapshot(),...view}:{...view};},
    destroy(){
      cancelFlight();
      cancelAnimationFrame(skyFrame);cancelAnimationFrame(tapeFrame);clearTimeout(bootTimer);
      resize.disconnect();hideNotes();controller.abort();
    }
  };
}
