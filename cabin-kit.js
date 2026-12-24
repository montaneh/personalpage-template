import { assets } from './profile.js';
// World units are metres. All furniture is modelled looking down the -Z axis.
import * as T from './vendor/three.module.js';

function roundedBox(w,h,d,r) {
  if (!r) return new T.BoxGeometry(w,h,d);
  r = Math.min(r,.499*Math.min(w,h,d));
  // Give the broad rolled edges a second bevel. Keep one on tiny keys.
  const segments=r>.017 ? 5 : 3;
  const geom = new T.BoxGeometry(w,h,d,segments,segments,segments);
  const {position, normal,uv} = geom.attributes;
  const half = new T.Vector3(w/2,h/2,d/2);
  const inner = half.clone().addScalar(-r);
  const v = new T.Vector3(), q = new T.Vector3(), min=inner.clone().negate();
  const slope=r/(segments-1);
  for (let i=0; i<position.count; i++) {
    const uAxis=normal.getX(i)?'z':'x',vAxis=normal.getY(i)?'z':'y';
    v.fromBufferAttribute(position,i);
    for (const axis of ['x','y','z']) {
      const step=Math.round(segments*Math.abs(v[axis])/half[axis])-1;
      v[axis] = Math.sign(v[axis])*(inner[axis]+step*slope);
    }
    q.copy(v).clamp(min,inner);
    v.sub(q).normalize();
    normal.setXYZ(i,v.x,v.y,v.z);
    q.addScaledVector(v,r);
    position.setXYZ(i,q.x,q.y,q.z);
    // Project each face again after rounding. Otherwise most of the finish
    // gets compressed into the bevel and the flat panel loses its patina.
    uv.setXY(i,.5+Math.sign(uv.getX(i)-.5)*Math.abs(q[uAxis])/(2*half[uAxis]),
               .5+Math.sign(uv.getY(i)-.5)*Math.abs(q[vAxis])/(2*half[vAxis]));
  }
  return geom;
}

// Cut each board from a stable part of the veneer. Run the fibres along its
// longest dimension and fold them over the edge without stretching them.
function veneerUV(geometry,x,y,z) {
  const {width,height,depth}=geometry.parameters;
  const size=[width,height,depth];
  const [long,wide,thin]=[0,1,2].sort((a,b)=>size[b]-size[a]);
  const span=size[wide]+size[thin];
  const u=1/Math.max(1.52,size[long]);
  const v=1/Math.max(.64,span);
  const seed=x*57.7+y*139.3+z*34.6+width*17.2+height*31.7;
  const offsetU=.5+.48*Math.sin(seed)*(1-u*size[long]);
  const offsetV=.5+.48*Math.cos(seed)*(1-v*span);
  const {position,uv}=geometry.attributes;
  const along=Math.sin(seed*3)>0 ? u : -u;
  for(let i=0;i<position.count;i++){
    uv.setXY(i,offsetU+along*position.getComponent(i,long),
               offsetV+v*(position.getComponent(i,wide)-position.getComponent(i,thin)));
  }
}

// Resolve finishes before revealing a newly built workspace. Browsers cache
// decoded pigment independently of WebGL context lifetimes.
const pigments=new Map();
// Share the index illustrations and OS wallpaper with the physical props.
const prints={
  now:assets.kitten || 'assets/journal-siamese.webp',create:'12.webp',write:'11.webp',research:'02.webp',practice:'03.webp',
  bookshelf:'08.webp',art:'15.webp',music:'07.webp',wallpaper:'sky.jpg',milkyWay:'milky-way.webp',
};

// Work in the material's own coordinates. The fine abrasions stay fixed to
// the grain when the camera moves and feed the same roughness and bump maps.
function wornFinish(image,name) {
  const sheet=document.createElement('canvas'),w=sheet.width=image.width,h=sheet.height=image.height;
  const ctx=sheet.getContext('2d');
  ctx.drawImage(image,0,0);
  const oak=name==='oak',metal=name==='brushed',wood=oak||name==='walnut',paint=name==='aged-enamel';
  if(oak) {
    // Lift the grain of the same veneer into a neutral, limed finish. The
    // furniture stain supplies the colour, independently of vintage walnut.
    const pixels=ctx.getImageData(0,0,w,h), p=pixels.data;
    for(let i=0;i<p.length;i+=4){
      const value=130+.76*(.25*p[i]+.6*p[i+1]+.15*p[i+2]);
      p[i]=p[i+1]=p[i+2]=value;
    }
    ctx.putImageData(pixels,0,0);
  }
  let seed=98353;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  if(paint) {
    // Enamel darkens at the seam and chips at the turns of the rolled lip.
    for(const vertical of [true,false]) {
      const gradient=ctx.createLinearGradient(0,0,vertical?w:0,vertical?0:h);
      for(const t of [0,1]){
        const d=t?-1:1;
        gradient.addColorStop(t,'#422d2073');
        gradient.addColorStop(t+d*.012,'#8e715533');
        gradient.addColorStop(t+d*.063,'#82664900');
      }
      ctx.fillStyle=gradient;
      ctx.fillRect(0,0,w,h);
      for(let i=0;i<118;i++){
        const u=rand(),v=rand()**4*.025,edge=i%2?v:1-v;
        ctx.fillStyle=i%3?'#402f2244':'#fff6d996';
        ctx.fillRect((vertical?edge:u)*w,(vertical?u:edge)*h,vertical?1.5:rand()*6,vertical?rand()*5:1.4);
      }
    }
  }
  const strokes=metal?710:oak?310:wood?930:160;
  for(let i=0;i<strokes;i++){
    const x=w*rand(),y=h*rand(),width=rand()**3*(metal?170:wood?117:32)+2;
    const dy=(rand()-.5)*width*(metal ? .024 : wood ? .13 : .65);
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+width,y+dy);
    ctx.lineWidth=.36+.83*rand();
    ctx.strokeStyle=i%3 ? (oak?'#2b1a1219':wood?'#2b1a1263':'#34292135') : (metal?'#fffcf1c7':'#fff4d734');
    ctx.stroke();
  }
  return sheet;
}

export async function prepareSurfaces(){
  const names=['walnut','aged-enamel','brushed','suede',...Object.keys(prints)];
  await Promise.all(names.map(async name=>{
    if(pigments.has(name))return;
    const image=new Image();
    const path=name==='now'?prints.now:prints[name]?'./assets/'+prints[name]:'./cabin-stills/'+name+'.webp';
    image.src=new URL(path,import.meta.url).href;
    try {
      await image.decode();
      if(name==='walnut')pigments.set('oak',wornFinish(image,'oak'));
      pigments.set(name,prints[name] ? image : wornFinish(image,name));
    } catch { /* An absent print leaves the base material intact. */ }
  }));
}

function emblem(ctx,key,x,y,size) {
  const image=pigments.get(key);
  if(!image)return;
  const scale=size/Math.max(image.width,image.height);
  const w=image.width*scale,h=image.height*scale;
  ctx.save();
  ctx.filter='grayscale(88%) sepia(34%) contrast(92%)';
  ctx.drawImage(image,x-w/2,y-h/2,w,h);
  ctx.restore();
}

export function makeKit(invalidate=()=>{},software=false,signal) {
  const cache = new Map();
  function cached(id,make) {
    if (!cache.has(id)) cache.set(id,make());
    return cache.get(id);
  }
  function add(parent,obj,x,y,z) {
    parent.add(obj);
    obj.position.set(x,y,z);
    return obj;
  }
  const group = (p,x=0,y=0,z=0)=>add(p,new T.Group(),x,y,z);
  // Cycles-baked finishes carry no directional lighting. Reuse them as
  // height and roughness variation so grazing light reveals scratches.
  function surface(name) {
    if(pigments.has(name)){
      const map=new T.Texture(pigments.get(name));
      map.colorSpace=T.SRGBColorSpace;
      map.anisotropy=4;map.needsUpdate=true;
      return map;
    }
    const image=new Image();
    const map=texture(1,1,c=>{c.fillStyle='white';c.fillRect(0,0,1,1);});
    image.addEventListener('load',()=>{
      map.image=name==='oak'?wornFinish(image,name):image;
      map.needsUpdate=true;
      invalidate();
    },{once:true,signal});
    image.src=new URL('./cabin-stills/'+(name==='oak'?'walnut':name)+'.webp',import.meta.url).href;
    return map;
  }
  const veneer=surface('walnut'), enamel=surface('aged-enamel'), metal=surface('brushed');
  // On software WebGL keep the baked colour detail but avoid repeated
  // high-cost anisotropic reads of each texel for height and roughness.
  function finish(map,depth,polished=false) {
    if(software) {
      map.anisotropy=1;
      return {map};
    }
    return {map,roughnessMap:polished?map:null,bumpMap:map,bumpScale:depth};
  }
  const hide=surface('suede');
  // The pigmented finish softens broad mottling while retaining the grain.
  const leather=color=>cached('leather'+color,()=>{
    const map=texture(512,512,(ctx,w,h)=>{
      ctx.fillStyle='#fff7ec';ctx.fillRect(0,0,w,h);
      ctx.globalAlpha=.37;
      ctx.drawImage(hide.image,0,0,w,h);
      const grain=ctx.getImageData(0,0,w,h);
      let seed=2781;
      for(let i=0;i<grain.data.length;i+=4){
        seed=seed*16807%2147483647;
        const pore=32*(seed/2147483647-.5);
        for(let j=i;j<i+3;j++)grain.data[j]+=pore;
      }
      ctx.putImageData(grain,0,0);
    });
    return new T.MeshStandardMaterial({color,roughness:.43,...finish(map,.00065)});
  });
  const suede=color=>cached('hide'+color,()=>{
    const dye=new T.Color(color).lerp(new T.Color(0x907864),.14);
    const options={color:dye,roughness:.97,metalness:0,...finish(hide,.0026)};
    // Use a broad cloth lobe for grazing light, no clearcoat.
    return software?new T.MeshStandardMaterial(options):new T.MeshPhysicalMaterial({
      ...options,sheen:.53,sheenColor:dye.clone().lerp(new T.Color(0xf7dcc1),.42),
      sheenRoughness:.92,specularIntensity:.16,
    });
  });
  const timber=(color)=>new T.MeshStandardMaterial({
    color,roughness:.57,...finish(veneer,.0024),
  });
  const walnut=timber(0x8b93a2),vintageOak=timber(0xabb6c3);
  const oak=new T.MeshStandardMaterial({
    color:0xe7d9c1,roughness:.68,...finish(surface('oak'),.0013),
  });
  const mat = (color,roughness=.53,metalness=.12)=>cached('paint'+[color,roughness,metalness],()=>{
    const alloy=metalness>=.23;
    const map=alloy?metal:enamel;
    return new T.MeshStandardMaterial({
      color:new T.Color(color).multiplyScalar(alloy?1.08:1),
      roughness:alloy?Math.max(.39,roughness):Math.max(.61,roughness),
      metalness:alloy?Math.min(.76,metalness*1.34):.018,...finish(map,alloy?.00065:.0011,alloy),
    });
  });
  const glow = (color,power=1)=>cached('lit'+[color,power],()=>new T.MeshBasicMaterial({
    color:new T.Color(color).multiplyScalar(power),toneMapped:false
  }));
  const create = (p,x,y,z,g,m)=>add(p,new T.Mesh(g,m.isMaterial?m:mat(m)),x,y,z);
  const box = (p,x,y,z,w,h,d,m,r=0)=>{
    const geometry=roundedBox(w,h,d,r);
    if(m===walnut || m===vintageOak || m===oak) veneerUV(geometry,x,y,z);
    return create(p,x,y,z,geometry,m);
  };
  // Reuse immutable primitives for fasteners, knobs and repeated trim.
  // Boxes stay unique because keycaps and veneer reshape their attributes.
  const cyl = (p,x,y,z,r,h,m,n=24,top=r)=>create(p,x,y,z,cached('cyl'+[top,r,h,n],
    ()=>new T.CylinderGeometry(top,r,h,Math.max(top,r)<.04?Math.min(12,n):n)),m);
  const ball = (p,x,y,z,rx,ry,rz,m)=>create(p,x,y,z,cached('ball'+[rx,ry,rz],
    ()=>new T.SphereGeometry(1,rx<.08?10:16,ry<.08?6:10).scale(rx,ry,rz)),m);
  const plane = (p,x,y,z,w,h,m)=>create(p,x,y,z,cached('plane'+[w,h],()=>new T.PlaneGeometry(w,h)),m);
  const ring = (p,x,y,z,r,t,m)=>create(p,x,y,z,cached('ring'+[r,t],
    ()=>new T.TorusGeometry(r,t,t<.012?5:8,r>.45?72:r<.08?20:32)),m);
  function wire(p,points,r,m) {
    const path = new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
    return create(p,0,0,0,new T.TubeGeometry(path,points.length*3,r,r>.03?12:5),m);
  }
  function stitch(parent,points) {
    const thread=cached('thread',()=>new T.LineDashedMaterial({color:0xc3ab88,dashSize:.011,gapSize:.008}));
    const path=new T.BufferGeometry().setFromPoints(points.map(v=>new T.Vector3(...v)));
    const seam=new T.Line(path,thread).computeLineDistances();
    seam.raycast=()=>{};
    parent.add(seam);
  }
  function texture(w,h,draw) {
    const canvas = document.createElement('canvas');
    canvas.width=w; canvas.height=h;
    draw(canvas.getContext('2d'),w,h);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=4;
    return map;
  }
  function shadow(p,x,y,z,w,d,opacity=.68) {
    const map=cached('blur',()=>texture(128,128,ctx=>{
      const g=ctx.createRadialGradient(64,64,0,64,64,64);
      g.addColorStop(0,'#000');g.addColorStop(.44,'#000b');g.addColorStop(1,'#0000');
      ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
    }));
    const m=cached('ao'+opacity,()=>new T.MeshBasicMaterial({map,transparent:true,opacity,depthWrite:false}));
    const obj=plane(p,x,y,z,w,d,m);
    obj.rotation.x=-Math.PI/2;
    obj.raycast=()=>{};
    return obj;
  }
  // A soft footprint for rectangular furniture and wall frames. Baking the
  // penumbra into one texture avoids a full shadow pass for every lamp.
  function footprint(p,x,y,z,w,d,opacity=.52,vertical=false) {
    const map=cached('footprint',()=>texture(256,128,ctx=>{
      ctx.shadowColor='#382411';
      ctx.shadowBlur=14;
      ctx.shadowOffsetX=256;
      ctx.fillRect(-237,22,218,84);
    }));
    const m=cached('footprint'+opacity,()=>new T.MeshBasicMaterial({map,transparent:true,opacity,depthWrite:false}));
    const obj=plane(p,x,y,z,w*1.18,d*1.52,m);
    if(!vertical)obj.rotation.x=-Math.PI/2;
    obj.raycast=()=>{};
  }
  const hit=(obj,key)=>{obj.userData.action=key;return obj;};
  return {group,suede,leather,walnut,vintageOak,oak,mat,glow,box,cyl,ball,plane,ring,wire,stitch,texture,emblem,
    wallpaper:pigments.get('wallpaper'),milkyWay:pigments.get('milkyWay'),shadow,footprint,hit};
}

// Bake the static assemblies once per bay. Picking and moving parts (reels,
// the guest's cards) remain independent of the draw-call optimisation.
export function batch(root) {
  const sets=new Map();
  root.updateWorldMatrix(true,true);
  const inverse=root.matrixWorld.clone().invert();
  const transform=new T.Matrix4(),normalMatrix=new T.Matrix3(),v=new T.Vector3();
  function collect(obj,key) {
    if (obj.userData.dynamic) return;
    key=obj.userData.action ?? key;
    const g=obj.geometry, m=obj.material;
    if (obj.isMesh && !m.transparent && !m.vertexColors && g.attributes.normal && g.attributes.uv) {
      const id=m.id+'/'+key;
      if (!sets.has(id)) sets.set(id,{key,m,parts:[]});
      sets.get(id).parts.push(obj);
    }
    for (const child of obj.children) collect(child,key);
  }
  collect(root);
  for (const {key,m,parts} of sets.values()) {
    if (parts.length===1) continue;
    const merged=new T.BufferGeometry();
    const size=parts.reduce((sum,o)=>sum+o.geometry.attributes.position.count,0);
    const length=parts.reduce((sum,{geometry:g})=>sum+(g.index?.count??g.attributes.position.count),0);
    const index=size>65535?new Uint32Array(length):new Uint16Array(length);
    for (const [attr,n] of [['position',3],['normal',3],['uv',2]])
      merged.setAttribute(attr,new T.BufferAttribute(new Float32Array(size*n),n));
    const {position,normal,uv}=merged.attributes;
    let offset=0,cursor=0;
    for (const part of parts) {
      // Transform directly into the final arrays. Cloning a Three.js primitive
      // rebuilds it before copying the source buffers, even for tiny screws.
      const {attributes,index:source}=part.geometry;
      const count=attributes.position.count;
      transform.multiplyMatrices(inverse,part.matrixWorld);
      normalMatrix.getNormalMatrix(transform);
      for(let i=0;i<count;i++){
        v.fromBufferAttribute(attributes.position,i).applyMatrix4(transform);
        position.setXYZ(offset+i,v.x,v.y,v.z);
        v.fromBufferAttribute(attributes.normal,i).applyNormalMatrix(normalMatrix);
        normal.setXYZ(offset+i,v.x,v.y,v.z);
      }
      uv.array.set(attributes.uv.array,offset*2);
      if(source) for(let i=0;i<source.count;i++) index[cursor++]=offset+source.array[i];
      else for(let i=0;i<count;i++) index[cursor++]=offset+i;
      offset+=count;
      part.removeFromParent();
    }
    merged.setIndex(new T.BufferAttribute(index,1));
    const obj=new T.Mesh(merged,m);
    obj.userData.action=key;
    obj.userData.baked=true;
    root.add(obj);
  }
}
