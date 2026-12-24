// The library kitten. The sculpt uses millimetres, with zero at the book cover.
// Each patch has its own comb direction. Guard hairs follow the surface normal
// at their roots and turn with the coat, including at the outline of the face.
import * as T from './vendor/three.module.js';

const {sin,cos,sqrt,abs,exp,PI,max,min}=Math;
const TAU=2*PI;
const {smoothstep,lerp}=T.MathUtils;
const vec=(x,y,z)=>new T.Vector3(x,y,z);
const bell=(x,y)=>exp(-x*x-y*y);
const ink=new T.Color(0x141921), graphite=new T.Color(0x696b72), rose=new T.Color(0xe3a798);
const smoke=v=>ink.clone().lerp(graphite,v*v);

function coat(parent,random){
  const positions=[],tones=[],indices=[];
  const hair=[],shades=[],slopes=[];
  // Join the patches into a single indexed skin. b goes from the base to the
  // crown. At the seam, the first and last column share vertices and normals.
  function patch(cols,rows,shape,shade,groom,density=0) {
    const base=positions.length/3;
    const pts=[],colors=[];
    for(let j=0;j<=rows;j++){
      for(let i=0;i<cols;i++){
        const a=i*TAU/cols,b=j/rows;
        const p=shape(a,b),color=shade(p,a,b);
        pts.push(p);colors.push(color);
        positions.push(p.x,p.y,p.z);tones.push(color.r,color.g,color.b);
      }
    }
    const u=vec(),v=vec(),n=vec(),root=vec(),tip=vec(),side=vec();
    for(let j=0;j<rows;j++) for(let i=0;i<cols;i++){
      const l=j*cols+i,r=j*cols+(i+1)%cols;
      indices.push(base+l,base+r,base+l+cols,base+l+cols,base+r,base+r+cols);
      if(!groom)continue;
      u.subVectors(pts[r],pts[l]);
      v.subVectors(pts[l+cols],pts[l]);
      n.crossVectors(u,v);
      const amount=n.length()*density;
      if(amount<.001)continue;
      n.normalize();
      for(let h=Math.floor(amount+random());h>0;h--){
        const x=random(),y=random();
        root.lerpVectors(pts[l],pts[r],x).lerp(tip.lerpVectors(pts[l+cols],pts[r+cols],x),y);
        const d=groom(root,TAU*(i+x)/cols,(j+y)/rows);
        if(!d)continue;
        const length=d.length()*(.54+random()*.77);
        d.addScaledVector(n,-d.dot(n)).normalize();
        side.crossVectors(n,d);
        const bright=random();
        const w=bright>.89 ? .28 : .86;
        root.addScaledVector(n,-.28);
        tip.copy(root).addScaledVector(d,length).addScaledVector(n,length*(.055+.135*random())+1.1)
          .addScaledVector(side,length*(random()-.5)*.42);
        side.multiplyScalar(-w);
        hair.push(root.x-side.x,root.y-side.y,root.z-side.z,root.x+side.x,root.y+side.y,root.z+side.z,tip.x,tip.y,tip.z);
        const c=colors[l],value=.48+bright**3*2.35;
        for(let step=0;step<3;step++){
          const k=step===2 ? value*1.3 : value;
          shades.push(c.r*k,c.g*k,c.b*k);
          slopes.push(n.x,n.y,n.z);
        }
      }
    }
  }
  function finish(){
    for(const [ps,cs,ns] of [[positions,tones,null],[hair,shades,slopes]]){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(ps,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(cs,3));
      if(ns)geo.setAttribute('normal',new T.Float32BufferAttribute(ns,3));
      else {geo.setIndex(indices);geo.computeVertexNormals();}
      const mesh=new T.Mesh(geo,ns ? new T.MeshLambertMaterial({vertexColors:true}) : new T.MeshStandardMaterial({vertexColors:true,roughness:1}));
      if(ns)mesh.raycast=()=>{};
      parent.add(mesh);
    }
  }
  return {patch,finish};
}

function sphere(a,b) {
  const t=PI*(b-.5);
  return vec(sin(a)*cos(t),sin(t),cos(a)*cos(t));
}

// Polar pupil and iris, drawn once for both corneas. Light enters through
// the window above the bookcase. The pupil sits high inside the amber ring.
function eyePaint(c,w,h,rand) {
  c.translate(w/2,h/2);
  c.scale(w/2,h/2);
  const gradient=(g,...colors)=>{
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    return g;
  };
  const disk=(x,y,r,fill)=>{
    c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
  };
  disk(0,0,1.6,'#100f16');
  disk(0,0,.942,gradient(c.createLinearGradient(0,-.85,0,.95),'#39211a','#b56220','#ffc240','#ffdc7d','#ffc359'));
  for(let i=0;i<440;i++){
    const a=rand()*TAU,d=.66+rand()*.23;
    c.beginPath();c.lineWidth=rand()*.012+.002;
    c.strokeStyle=i%2?'#ffefa847':'#70320a43';
    c.moveTo(d*sin(a),d*cos(a));c.lineTo(.93*sin(a+.015),.93*cos(a+.015));c.stroke();
  }
  disk(0,0,.945,gradient(c.createRadialGradient(0,0,.73,0,0,.95),'#45160300','#6f351709','#43200f88'));
  disk(.074,-.121,.745,gradient(c.createLinearGradient(0,-.86,0,.63),'#35303b','#0e101b','#060916','#191524'));
  disk(-.255,-.426,.263,gradient(c.createRadialGradient(-.255,-.426,.02,-.255,-.426,.263),'#fffbe8ab','#f8dcad00'));
  disk(-.255,-.426,.138,'#fffcf0');disk(-.04,-.494,.046,'#fff9de');
  disk(.389,.391,.042,'#fff9e8ad');
}

// Position the muzzle, eye rims and whisker follicles on the same curved face.
function cheekWidth(y){
  return 184 + 17*bell((y+43)/46,0) - 8*bell((y-90)/47,0);
}
function relief(x,y) {
  const a=abs(x);
  return 18*bell((a-30)/36,(y+55)/31)+10*bell(x/25,(y+27)/39)
    -10*bell((a-77)/58,(y-1)/47)+5*bell((a-82)/51,(y-51)/18);
}
function faceZ(x,y) {
  return 151*sqrt(max(0,1-(x/cheekWidth(y))**2-(y/154)**2))+relief(x,y);
}

function features(head,k,random) {
  const {glow,texture,ball,wire}=k;
  const black=glow(0x100e17), shine=glow(0xe7d6b1);
  const eyes=new T.MeshBasicMaterial({map:texture(384,384,(c,w,h)=>eyePaint(c,w,h,random))});
  for(const s of [-1,1]){
    const disk=new T.BufferGeometry();
    const pos=[],tex=[],faces=[];
    // The eyelid slopes gently upward at the outside corner. The lens is
    // shallowest at its edge so its entire rim meets the eye socket.
    for(let j=0;j<=10;j++) for(let i=1;i<=48;i++) {
      const r=j/10,a0=(i-1)*TAU/48,u=cos(a0)*r,v=sin(a0)*r;
      const x=s*77+u*49,y=-4+v*(v>0?50:44)+s*u*5;
      pos.push(x,y,faceZ(x,y)+2+17*(1-r*r));
      tex.push(.5+.5*u,.5+.5*v);
      if(j) {
        const a=j*48+i-1,b=j*48+i%48;
        faces.push(a-48,a,b,b,b-48,a-48);
      }
    }
    disk.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    disk.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
    disk.setIndex(faces);disk.computeVertexNormals();
    head.add(new T.Mesh(disk,eyes));
    const points=[];
    for(let i=0;i<=14;i++){
      const a=PI*i/14,x=s*(77+49*cos(a)),y=-4+50*sin(a)+5*cos(a);
      points.push([x,y,faceZ(x,y)+1]);
    }
    wire(head,points,2.7,black);
    const lip=[[0,-39],[0,-53],[9,-62],[20,-64],[29,-59],[32,-55]];
    wire(head,lip.map(([x,y])=>[s*x,y,faceZ(x,y)+1.6]),1.9,black);
    for(let i=0;i<3;i++){
      const y=-48-i*9,x=53-(i===1?6:0),z=faceZ(x,y);
      ball(head,s*x,y,z+1,1.8,1.5,1.6,black);
      const path=new T.CatmullRomCurve3([vec(s*x,y,z),vec(110*s,-40-i*14,161),
        vec(171*s,-28-i*27,159),vec(s*(238-6*i),-25-i*39,139)]);
      const whisker=new T.TubeGeometry(path,14,1,4);
      const p=whisker.attributes.position;
      for(let j=0;j<=14;j++){
        const t=j/14,center=path.getPointAt(t);
        for(let a=j*5;a<j*5+5;a++){
          const v=vec().fromBufferAttribute(p,a).lerp(center,.34+.59*t);
          p.setXYZ(a,v.x,v.y,v.z);
        }
      }
      head.add(new T.Mesh(whisker,shine));
    }
  }
  const nose=new T.SphereGeometry(1,24,14);
  const p=nose.attributes.position;
  for(let i=0;i<p.count;i++)p.setXYZ(i,p.getX(i)*(13+6*p.getY(i)),p.getY(i)*9,p.getZ(i)*7);
  const snout=new T.Mesh(nose,glow(0x442833));
  snout.position.set(0,-36,faceZ(0,-36)+3);
  head.add(snout);
  ball(head,-3,-32.7,snout.position.z+6.35,4,1.5,1,glow(0xc59282));
}

function portrait(head,k,random) {
  const {patch,finish}=coat(head,random);
  const eyeDist=(x,y)=>((abs(x)-77)/49)**2+((y+4)/48)**2;
  patch(72,48,(a,b)=>{
    const p=sphere(a,b),y=p.y*154,x=p.x*cheekWidth(y);
    return vec(x,y,p.z*151+relief(x,y)*smoothstep(p.z,0,.34));
  },({x,y,z})=>{
    const light=.46+.20*y/154;
    if(z<0)return smoke(light);
    const cheek=abs(x);
    const stripes=.15*bell((cheek-26-y*.45)/12,(y-98)/63)+.15*bell((cheek-16)/10,(y-127)/41);
    const brow=.26*bell((cheek-78)/44,(y-58)/16);
    const chin=.31*bell(x/70,(y+80)/45);
    const bridge=.18*bell(x/30,(y+2)/49);
    const pad=.50*bell((cheek-29)/43,(y+53)/29);
    const rim=.22*bell((cheek-154)/34,(y+34)/40);
    const sockets=.35*bell(eyeDist(x,y)/1.1,0);
    return smoke(max(.05,light+brow+chin+bridge+pad+rim-sockets-stripes));
  },({x,y,z})=>{
    if(z<0)return vec(x*.04,-14,-5);
    const side=abs(x);
    if(eyeDist(x,y)<1.04 || (side<41 && y<0 && y>-78))return;
    const r=side/180;
    const lift=smoothstep(y,-28,64);
    return vec((x>0?1:-1)*(3+14*r),lerp(-8-10*r,12-11*r,lift),-8*r);
  },.050);
  // Both ears are closed shells with a recessed concha, a rolled rim and
  // pale down. The left tip folds forward over the outside of the ear.
  for(const s of [-1,1]){
    patch(40,26,(a,b)=>{
      const fold=s<0?smoothstep(b,.56,1):0;
      const w=(1-b)**.65*(.82+.38*sin(b*PI));
      if(s<0)a=-a;
      const x=83+62*b+34*fold+sin(a)*w*82;
      const y=32+202*b-112*fold+11*sin(a)*w;
      const z=9-28*b+83*fold+cos(a)*w*59
        -w*41*max(0,cos(a))**4+sin(a)*w*10;
      return vec(s*x,y,z);
    },(p,a,b)=>{
      const t=smoothstep(cos(a),.42,.84)*smoothstep(b,.27,.51)*(1-smoothstep(b,.72,.94))*(1-smoothstep(b,.53,.71)*(s<0));
      return smoke(.48+.24*b).lerp(rose,t*(.17+.64*b));
    },(p,a,b)=>vec(3*s,7-4*b,2),.021);
  }
  finish();
  features(head,k,random);
}

function curledTail(patch) {
  const curve=new T.CatmullRomCurve3([
    vec(-183,128,-80),vec(-307,100,-66),vec(-365,81,52),vec(-307,63,151),
    vec(-168,56,183),vec(-62,63,191),vec(-23,106,191),vec(-44,145,187),vec(-87,141,189)
  ]);
  const frames=curve.computeFrenetFrames(52,false);
  const spine=curve.getSpacedPoints(52);
  patch(22,52,(a,b)=>{
    const i=Math.round(b*52),r=(57+6*sin(b*PI)-9*b)*sqrt(1-smoothstep(b,.912,1));
    return spine[i].clone().addScaledVector(frames.normals[i],r*cos(a))
      .addScaledVector(frames.binormals[i],r*sin(a));
  },(p,a,b)=>smoke(.5+.082*cos(b*52)+.21*smoothstep(b,.86,1)),
  (p,a,b)=>frames.tangents[Math.round(b*52)].clone().multiplyScalar(16),.022);
}

function body(cat,k,random) {
  const {patch,finish}=coat(cat,random);
  // Horizontal sections: the high haunch tapers into the shoulder blades.
  patch(36,38,(a,b)=>{
    const p=sphere(a,b),x=-54+309*p.y,h=bell((x+221)/126,0),chest=bell((x-155)/110,0);
    return vec(x,max(3,152+22*h+34*chest-p.x*(142+65*h+63*chest)),
      -33+77*chest+p.z*(168+48*h+32*chest));
  },({y,z})=>smoke(.29+.38*smoothstep(y,30,325)+.1*z/185),
  ()=>vec(-14,-9,2),.015);
  patch(40,28,(a,b)=>{
    const p=sphere(a,b);
    return vec(133+p.x*143,180+p.y*181,63+p.z*131);
  },({x,y,z})=>smoke(.32+.45*bell((x-149)/82,(z-192)/42)-.16*smoothstep(y,174,270)),
  p=>vec((p.x-135)*.05,-21,2),.033);
  for(const s of [-1,1]){
    // The wrist recedes into the bib, the three toes spread at the front.
    const x=147+s*74;
    patch(44,26,(a,b)=>{
      const p=sphere(a,b),t=p.x;
      const toe=bell((abs(t)-.345)/.09,0)*smoothstep(p.z,.31,.86);
      return vec(x+t*71+s*10*p.z,max(3,38+47*p.y-13*toe-5*p.z),
        133+109*p.z-13*toe-26*p.y);
    },(p,a,b)=>smoke(.40+.32*b-.27*bell((abs(sin(a))-.35)/.10,0)),
    ()=>vec(1,-8,7),.032);
  }
  curledTail(patch);
  finish();
  // A tiny brass planet on a dark brown velvet collar.
  const band=k.group(cat,134,212,64);
  band.rotation.set(-.14,.15,-.03);
  const collar=k.cyl(band,0,0,0,144,21,k.suede(0x4d3830),48,144);
  collar.scale.z=.98;
  const brass=k.mat(0xe0bc88,.43,.46);
  for(const y of [-10,10])k.ring(band,0,y,0,145,2.3,brass).rotation.x=PI/2;
  const pendant=k.group(band,0,-35,151);
  k.ring(pendant,0,25,0,7,2.7,brass);
  k.ball(pendant,0,0,0,19,19,19,brass);
  const orbit=k.ring(pendant,0,0,0,29,2.6,k.mat(0xffde99,.5,.39));
  orbit.rotation.order='ZXY';
  orbit.rotation.set(1.22,.1,.38);
}

export function buildKitten(stack,k) {
  const cat=k.group(stack,0,.236,0);
  cat.scale.setScalar(.001);
  let seed=317;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  k.shadow(stack,-.033,.237,0,.97,.71,.83);
  k.shadow(stack,.154,.238,.14,.43,.31,.68);
  body(cat,k,random);
  const head=k.group(cat,128,351,65);
  head.rotation.order='YXZ';
  head.rotation.set(-.114,.234,.158);
  portrait(head,k,random);
}
