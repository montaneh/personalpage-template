export {mountHearth} from './hearth-controls.js';
import {buildLife} from './life-models.js';
import {buildVista} from './life-window.js';
import {isLife} from './life.js';
import {buildHearth} from './hearth.js';
import * as T from './vendor/three.module.js';
export {prepareSurfaces} from './cabin-kit.js';
import {makeKit,batch} from './cabin-kit.js';
import {buildShell} from './cabin-shell.js';
import {buildDesk} from './cabin-desk.js';
import {buildCartridge} from './cabin-cartridge.js';
import {buildMusic} from './cabin-music.js';
import {buildLibrary} from './cabin-library.js';
import {buildBoard} from './cabin-board.js';
import {buildSky} from './cabin-sky.js';
import {roomLight,reflectWindows} from './cabin-light.js';

const rad=Math.PI/180;
const {clamp,lerp,smoothstep}=T.MathUtils;
const forward=yaw=>new T.Vector3(Math.sin(yaw*rad),0,-Math.cos(yaw*rad));
const up=new T.Vector3(0,1,0);
const wrap=angle=>((angle%360)+540)%360-180;
const local=(bay,x,y,z)=>new T.Vector3(x,y,z-3.4).applyAxisAngle(up,-bay*Math.PI/2);

// Signed dolly. The camera first retreats from the equipment, then climbs
// above the sill before it crosses the walls. Beyond it we orbit the model.
function pose({yaw,pitch,zoom,life=0},aspect) {
  const phone=clamp((1.25-aspect)/.8,0,1);
  const pull=Math.max(0,-zoom), push=Math.max(0,zoom);
  // Put the horizon just above the CRT centre (1.415 m) and fit both
  // outermost instruments when facing a wall on narrow portrait screens.
  const eyeHeight=1.46+.15*life;
  const rest=lerp(.93+.45*phone,1.62,life);
  const fit=2*Math.atan(2.25/((3.4+rest-.9)*aspect))/rad;
  const fov=lerp(lerp(clamp(fit,56,106),clamp(fit+8,69,109),life),32+19*phone,push);
  const distance=lerp(rest,-1.73,push);
  const eye=forward(yaw).multiplyScalar(-distance);
  eye.y=eyeHeight;
  eye.z+=.36*life*(1-push);
  if (!pull) return {eye,yaw,pitch,fov,pull};
  const lift=smoothstep(pull,0,.52);
  const away=smoothstep(pull,.35,1.12);
  const angle=clamp(40+(pitch-10)*.68,14,85);
  const field=49+phone*7;
  // Fit the diagonal as well as the side length, including portrait screens.
  const radius=(4.26/Math.tan(field*rad*.5)/Math.min(1,aspect)+3.06)*(1.094+.10*phone);
  const behind=lerp(distance+lift*1.23,radius*Math.cos(angle*rad),away);
  const height=lerp(eyeHeight+lift*(5.29-eyeHeight),1.15+radius*Math.sin(angle*rad),away);
  eye.copy(forward(yaw)).multiplyScalar(-behind);
  eye.z+=.36*life*(1-lift);
  eye.y=height;
  return {eye,yaw,pull,pitch:lerp(pitch,Math.atan2(height-1.15,behind)/rad,lift),fov:lerp(fov,field,away)};
}

function focusPose({bay,point,key,cameraPose},aspect) {
  if (cameraPose) {
    const [x,y,z,ax,ay,az,fov]=cameraPose(aspect);
    const eye=local(bay,x,y,z);
    const delta=local(bay,ax,ay,az).sub(eye);
    const yaw=Math.atan2(delta.x,-delta.z)/rad;
    const pitch=Math.atan2(-delta.y,Math.hypot(delta.x,delta.z))/rad;
    return {eye,yaw,pitch,fov,pull:0};
  }
  if(key==='synth') {
    const yaw=90,pitch=40,subject=local(1,.8,1.146,.784),fov=39;
    const range=1.64/(2*Math.tan(fov*rad/2)*clamp(aspect,.34,1.21))+.09;
    const eye=subject.addScaledVector(forward(yaw),-range*Math.cos(pitch*rad));
    eye.y+=range*Math.sin(pitch*rad);
    return {eye,yaw,pitch,fov,pull:0};
  }
  const low=['notes','manuscript'].includes(key);
  const screen=key==='computer';
  const delta=low ? .74 : screen ? Math.min(.62,.96/aspect) : key==='wall' ? 1.95 : 1.02;
  const eye=local(bay,...point).addScaledVector(forward(90*bay),-delta);
  const pitch=low?44:screen?0:6;
  eye.y+=delta*Math.tan(pitch*rad);
  return {eye,yaw:bay*90,pitch,fov:screen?42:47,pull:0};
}

export async function createRoom(canvas,zh,invalidate,signal) {
  signal.throwIfAborted();
  let started=performance.now();
  async function yieldIfBusy() {
    if(performance.now()-started>=12){
      if(globalThis.scheduler?.yield)await scheduler.yield();
      else await new Promise(resolve=>setTimeout(resolve,0));
      started=performance.now();
    }
    signal.throwIfAborted();
  }
  const context=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'});
  if (!context) return null;
  const debug=context.getExtension('WEBGL_debug_renderer_info');
  const software=debug && /swiftshader|llvmpipe|software/i.test(context.getParameter(debug.UNMASKED_RENDERER_WEBGL));
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(59,1,.023,220);
  const k=makeKit(invalidate,software,signal);
  await yieldIfBusy();
  const {sides,roof,floor,tintWalls,windows}=await buildShell(scene,k,yieldIfBusy);
  await yieldIfBusy();
  const sky=buildSky(k,signal);
  await yieldIfBusy();
  const cabinets=sides.map(({bay},i)=>{
    bay.userData.bay=i;
    return k.group(bay);
  });
  const {bulb,power}=buildDesk(cabinets[0],k,zh);
  await yieldIfBusy();
  const cartridge=buildCartridge(cabinets[1],k);
  const {reels,keyboard:musicKeys}=buildMusic(cabinets[1],k,cabinets[0]);
  for (const reel of reels) reel.userData.dynamic=true;
  await yieldIfBusy();
  let lastWidth,lastHeight;
  const cork=k.group(sides[2].hull);
  const updateCards=buildBoard(cabinets[2],k,zh,invalidateBoard,cork,signal);
  batch(cork);
  await yieldIfBusy();
  buildLibrary(cabinets[3],k);
  const platter=buildLife(cabinets[3],k);
  const vista=buildVista(sides[3].hull,k);
  const hearth=buildHearth(cabinets[3],k);
  for(const cabinet of cabinets) {
    await yieldIfBusy();
    batch(cabinet);
  }

  const highlights=new Map();
  const baked=[], frustum=new T.Frustum(), projection=new T.Matrix4();
  scene.updateMatrixWorld();
  scene.traverse(obj=>{
    if(!obj.isMesh)return;
    reflectWindows(obj.material);
    let action;
    for(let p=obj;p&&!action;p=p.parent)action=p.userData.action;
    if(isLife(action) && (obj.material.emissive || action==='travel')){
      if(!highlights.has(action))highlights.set(action,[]);
      highlights.get(action).push([obj,obj.material]);
    }
    // Three's raycaster can skip the triangles in a long wall or shallow
    // tabletop when a ray crosses its bounding sphere but misses its box.
    if(obj.frustumCulled && !obj.geometry.boundingBox)obj.geometry.computeBoundingBox();
    if(obj.userData.baked)baked.push({obj,bounds:obj.geometry.boundingBox.clone().applyMatrix4(obj.matrixWorld)});
  });
  // Photographs and notes can finish loading behind the camera. Their maps
  // stay current and are uploaded on the next turn toward the gallery.
  const boardBounds=new T.Box3().setFromObject(cork);
  function invalidateBoard() {
    if(lastWidth && !signal.aborted && sides[2].hull.visible && frustum.intersectsBox(boardBounds))invalidate();
  }
  function updateBoard(entries) {
    updateCards(entries);
    invalidateBoard();
  }
  // Allocate GL buffers and attach renderer listeners only after the last
  // cancellable step. Leaving during construction can discard the CPU model.
  await yieldIfBusy();
  const renderer=new T.WebGLRenderer({canvas,context});
  renderer.setClearColor(0x000000,0);
  const finish=roomLight(renderer,camera,software,signal,sky.scene);
  function drawSky(seconds) {
    sky.tick(seconds);
    renderer.render(sky.scene,camera);
  }
  const daylight={sky:0xf6f8fb,floor:0xdad3ca,sun:0xfffaf2,ambientPower:1.8,sunPower:1.9};
  const ambient=new T.HemisphereLight(daylight.sky,daylight.floor,daylight.ambientPower);
  scene.add(ambient);
  const sun=new T.DirectionalLight(daylight.sun,daylight.sunPower);
  sun.position.set(-3,5,-2);
  scene.add(sun);
  // The objects stay in place while the viewer walks round them. Cache
  // the skylight shadow atlas once, independently of the cutaway walls.
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-5,right:5,bottom:-5,top:5,near:.1,far:14});
  sun.shadow.normalBias=.004;
  sun.shadow.bias=-.00028;
  for(const surfaces of [...cabinets,floor])surfaces.traverse(obj=>{
    if(!obj.isMesh || !obj.material.isMeshStandardMaterial)return;
    obj.receiveShadow=true;
    obj.castShadow=!obj.material.transparent;
  });
  const nightAmbient=new T.Color(.51,.7,1), nightSun=new T.Color(.48,.67,.88);
  const fixtures=[];
  const spot=(bay,x,y,z,color,intensity,reach=5)=>{
    const light=new T.PointLight(color,intensity,reach,1.65);
    light.position.copy(local(bay,x,y,z));
    scene.add(light);fixtures.push([light,intensity]);
    return light;
  };
  const lampPower=2.91;
  const lamp=new T.SpotLight(0xffe4bd,lampPower,2.8,.73,.87,1.65);
  lamp.position.copy(local(0,1.27,1.71,.87));
  lamp.target.position.copy(local(0,1.08,.83,1.14));
  scene.add(lamp,lamp.target);
  spot(0,-1.6,2.29,1.44,0xe3e7ee,1.41);
  spot(1,.2,2.31,1.77,0xffedda,2.21);
  spot(2,0,2.64,1.35,0xffe7ce,1.89);
  spot(3,1.74,1.71,.84,0xffce97,1.51,2.12);
  spot(3,-1.32,2.31,1.17,0xffeeda,1.63,3.2);
  const mantelLight=spot(3,.1,1.23,1.42,0xffab61,.186,1.4);
  const pageLight=spot(3,-.6,1.61,1.85,0xffce8c,.401,2.35);
  const ray=new T.Raycaster(), point=new T.Vector3();
  const toWorld=(t)=>local(t.bay,...t.point);
  const lit=new Map();
  let highlighted;
  function highlight(key) {
    if(highlighted===key)return;
    for(const [mesh,original] of highlights.get(highlighted)||[])mesh.material=original;
    highlighted=key;
    for(const [mesh,original] of highlights.get(key)||[]){
      if(!lit.has(original)){
        const copy=original.clone();
        if(copy.emissive)copy.emissive.setHex(0x695139);
        else copy.color.setRGB(2,1.6,1.1);
        reflectWindows(copy);
        lit.set(original,copy);
      }
      mesh.material=lit.get(original);
    }
  }
  function draw({view,width,height,target,progress,fast=false,dim=false,spin=0,skyTime=0,time=1,heat=1,night=0,mood,vinylAngle=0,vinylPlaying=false}) {
    const aspect=width/height;
    const poseNow=pose(view,aspect);
    let {eye,yaw,pitch,fov,pull}=poseNow;
    if(target && progress>0){
      const dest=focusPose(target,aspect);
      // Turn into the bay before the final short approach. In an exterior
      // view, pass over the roof rather than cutting through a bulkhead.
      const turn=smoothstep(progress,0,.83);
      const travel=smoothstep(progress,0,1);
      yaw+=wrap(dest.yaw-yaw)*turn;
      const middle=new T.Vector3(0,Math.max(2.2,eye.y),0);
      const arc=clamp(pull*2,0,1);
      const curve=eye.clone().lerp(middle,travel).lerp(middle.clone().lerp(dest.eye,travel),travel);
      eye.lerp(dest.eye,travel).lerp(curve,arc);
      pitch=lerp(pitch,dest.pitch,travel);
      if(arc) {
        point.copy(toWorld(target)).sub(eye);
        const aim=Math.atan2(point.x,-point.z)/rad;
        yaw+=wrap(aim-yaw)*arc*turn;
        pitch=lerp(pitch,Math.atan2(-point.y,Math.hypot(point.x,point.z))/rad,arc*turn);
      }
      fov=lerp(fov,dest.fov,travel);
      pull*=1-travel;
    }
    camera.position.copy(eye);
    camera.rotation.set(-pitch*rad,-yaw*rad,0,'YXZ');
    // Keep millimetre-thick paper, switches and the rug separated even
    // when the entire diorama is viewed from tens of metres away.
    camera.near=Math.max(.074,eye.length()-6);
    camera.aspect=aspect;camera.fov=fov;
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[9]=-pull*.113*(1-clamp(1-aspect,0,.65));
    if(isLife(target?.key)){
      if(aspect<.93)camera.projectionMatrix.elements[9]-=.46*progress;
      else camera.projectionMatrix.elements[8]+=Math.min(.37,410/width)*progress;
    }
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    // Shallow baked meshes have much tighter boxes than spheres. Keep every
    // caster for the initial shadow atlas, including those behind the eye.
    for(const {obj,bounds} of baked)
      obj.visible=(obj.castShadow && renderer.shadowMap.needsUpdate) || frustum.intersectsBox(bounds);
    roof.visible=eye.y<3;
    sides.forEach(({hull},i)=>{
      const d=eye.dot(forward(i*90));
      hull.visible=d<2.83 && !(eye.y>4 && d>1.05);
    });
    vista(mood);
    // Travel previews a city independently of the visitor's local hour.
    if(mood)night=mood==='night' ? .9 : mood==='sunset' ? .21 : 0;
    tintWalls(night);
    ambient.intensity=lerp(daylight.ambientPower,.32,night);
    ambient.color.setHex(daylight.sky).lerp(nightAmbient,night);
    sun.intensity=lerp(daylight.sunPower,.2,night);
    sun.color.setHex(daylight.sun).lerp(nightSun,night);
    if(mood==='sunset')sun.color.setHex(0xffbf8a);
    if(mood==='rain'||mood==='snow')sun.color.setHex(0xbbd6f2);
    platter?.(vinylAngle,vinylPlaying);
    for (const [light,strength] of fixtures)light.intensity=strength*(1-.45*night);
    pageLight.intensity=.015+night*.29;
    mantelLight.intensity=.17*heat;
    hearth(time,heat);
    bulb.material.color.setHex(dim?0x6b5a42:0xfff3bf);
    lamp.intensity=dim?0:lampPower;
    for(const reel of reels) reel.rotation.z=-spin;
    const budget=fast ? (software?158000:1200000) : (software?1260000:width<750?1750000:2600000);
    const scale=Math.min(devicePixelRatio,Math.sqrt(budget/(width*height)));
    const w=Math.round(width*scale), h=Math.round(height*scale);
    if (w!==lastWidth || h!==lastHeight) {
      renderer.setSize(w,h,false);
      lastWidth=w;lastHeight=h;
    }
    sky.position(camera,night,scale);
    finish(scene,w,h,fast);
    drawSky(skyTime);
    // Only schedule sky-only frames for visible openings or a cutaway.
    return !roof.visible || windows.some(bounds=>frustum.intersectsBox(bounds));
  }
  function project(t) {
    const v=toWorld(t).project(camera);
    if(v.z<0 || v.z>=1 || Math.abs(v.x)>.98 || Math.abs(v.y)>.98) return null;
    return {x:(1+v.x)*.5,y:(1-v.y)*.5};
  }
  function pick(x,y,overview=false) {
    ray.setFromCamera({x:2*x-1,y:1-2*y},camera);
    const solids=[floor,...cabinets];
    if(roof.visible) solids.push(roof);
    for(const {hull} of sides) if(hull.visible) solids.push(hull);
    candidates: for(const {object,point:hit} of ray.intersectObjects(solids,true)) {
      let key;
      for(let node=object;node;node=node.parent) {
        if(!node.visible) continue candidates;
        key??=node.userData.action;
        if(node.userData.bay!==undefined && (key || overview)) {
          return {key:key || 'face',bay:node.userData.bay};
        }
      }
      if(!object.material.transparent) {
        // The two near walls are cut away in the diorama. Their floor
        // sections still lead to the same views as the named buttons.
        if(overview && Math.max(Math.abs(hit.x),Math.abs(hit.z))>1) {
          const bay=Math.abs(hit.x)>Math.abs(hit.z)?(hit.x>0?1:3):(hit.z>0?2:0);
          return {key:'face',bay};
        }
        return null;
      }
    }
    return null;
  }
  signal.addEventListener('abort',()=>{
    highlight(null);
    const resources=new Set(lit.values());
    scene.traverse(obj=>{
      if(obj.geometry) resources.add(obj.geometry);
      if(obj.material) {
        resources.add(obj.material);
        if(obj.material.map) resources.add(obj.material.map);
        if(obj.material.bumpMap) resources.add(obj.material.bumpMap);
      }
    });
    for(const resource of resources) resource.dispose();
    sun.shadow.dispose();
    renderer.dispose();
  },{once:true});
  function instrument() {
    const bed=musicKeys;
    const playable=[...bed.controls,cartridge];
    const sliders=bed.controls.filter(c=>c.userData.play.command==='slider');
    return {
      update:bed.update,
      fraction(name,y) {
        const slider=sliders.find(c=>c.userData.play.value===name);
        const project=height=>(1-new T.Vector3(0,height,.022).applyMatrix4(slider.matrixWorld).project(camera).y)/2;
        const base=project(-.085);
        return clamp((base-y)/(base-project(.085)),0,1);
      },
      controlAt(x,y) {
        ray.setFromCamera({x:2*x-1,y:1-2*y},camera);
        const [closest]=ray.intersectObjects(playable,true);
        for(let obj=closest?.object;obj;obj=obj.parent) {
          if(obj.userData.play) return obj.userData.play;
        }
      },
    };
  }
  return {software,draw,drawSky,highlight,project,pick,updateBoard,instrument,power};
}
