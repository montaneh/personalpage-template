import * as T from './vendor/three.module.js';
import { buildKitten } from './cabin-kitten.js';

// Warm rag stock. The edges of each print pick up more oxidation than the
// centre. Keep the marks fixed to the paper, even on a guest wall refresh.
export function paperStock(ctx,w,h,color) {
  ctx.fillStyle=color;
  ctx.fillRect(0,0,w,h);
  const rim=ctx.createRadialGradient(.46*w,.45*h,.21*h,.49*w,.5*h,.56*Math.hypot(w,h));
  rim.addColorStop(0,'#fff7e91c');
  rim.addColorStop(.72,'#96623509');
  rim.addColorStop(1,'#6f44154d');
  ctx.fillStyle=rim;
  ctx.fillRect(0,0,w,h);
  let seed=w+h;
  const rand=()=>(seed=seed*16807%2147483647)/2147483647;
  ctx.fillStyle='#74522b26';
  for(let i=0;i<w;i++)ctx.fillRect(w*rand(),h*rand(),1+4*rand(),.45+rand());
  ctx.fillStyle='#76492821';
  for(let i=0;i<w/10;i++){
    const x=w*rand(),y=h*rand()**3*.19;
    ctx.beginPath();ctx.arc(x,i%2?y:h-y,.4+rand()**3*2,0,Math.PI*2);ctx.fill();
  }
}

// The book spines share a single print run. Foils, labels and paper are
// painted on the geometry so they remain registered from oblique views.
const bindings = [0x4b4742,0x997a62,0xc4b49c,0x755143,0xd8cbb4,0x605c56];
function foil(ctx) {
  let seed=3917;
  const random=()=>(seed=seed*16807%2147483647)/2147483647;
  ctx.textAlign='center';
  for (let n=0; n<12; n++) {
    const color = new T.Color(bindings[n%6]);
    ctx.save();
    ctx.translate(n*128+64,0);
    ctx.fillStyle='#'+color.getHexString();
    ctx.fillRect(-64,0,128,576);
    const grad=ctx.createLinearGradient(-64,0,64,0);
    ['#18181161','#fff2','#fff0','#0001','#18181159'].forEach((s,i)=>grad.addColorStop(i/4,s));
    ctx.fillStyle=grad;
    ctx.fillRect(-64,0,128,576);
    // Woven bookcloth, shallow raised bands, then the stamped lettering.
    ctx.fillStyle='#45362215';
    for(let y=1;y<576;y+=4) ctx.fillRect(-64,y,128,1);
    ctx.fillStyle='#fff6dc1f';
    for(let x=-63;x<64;x+=3) ctx.fillRect(x,0,1,576);
    for(const y of [67,451]) {
      ctx.fillStyle='#fffae04a';ctx.fillRect(-63,y,126,3);
      ctx.fillStyle='#36261242';ctx.fillRect(-63,y+5,126,3);
    }
    const ink=[2,4].includes(n%6)?'#46392e':'#ead1a6';
    if(n%3===0){
      ctx.fillStyle='#1e130c73';
      ctx.fillRect(-62,95,124,132);
      ctx.fillStyle=ink;
      for(const y of [101,219])ctx.fillRect(-60,y,120,2);
    }
    ctx.fillStyle=ink;
    for (const y of [38,481]) ctx.fillRect(-42,y,84,2);
    ctx.font='23px Georgia,serif';
    ctx.fillText(['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'][n],0,540);
    ctx.font='21px Georgia,serif';
    ctx.fillText(['TIDAL','LIGHT','AURAL','LUNAR','STARS','ORBIT','BRAIN','OCEAN','MIND','SOLAR','ATLAS','TIME'][n],0,143,88);
    ctx.fillRect(-24,166,48,2);
    ctx.font='16px Georgia,serif';
    ctx.fillText('M   ·   H',0,196);
    ctx.save();
    ctx.translate(0,355);
    ctx.strokeStyle=ink;
    ctx.lineWidth=2;
    for (let i=0;i<2;i++){
      ctx.beginPath(); ctx.ellipse(0,0,31,11,Math.PI*(i/2+n/9),0,Math.PI*2); ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0,0,7,0,Math.PI*2); ctx.fill();
    ctx.restore();
    // Worn corners and small flecks sit over the foil as well as the cloth.
    for(let i=0;i<640;i++) {
      const x=(random()-.5)*122;
      const y=i<420 ? random()*576 : (i%2 ? 576 : 0)+(i%2 ? -1 : 1)*random()**2*20;
      ctx.fillStyle=i%3?'#fff4d43f':'#58402e33';
      ctx.fillRect(x,y,1+random()*3,1+random()*2);
    }
    ctx.restore();
  }
}

// A near-side lunar study. Keep the surface markings fixed between views.
// Radii and positions below are illustrative, in units of the printed disc.
function lunarDisc(ctx,r) {
  let seed=9241;
  const random=()=>(seed=seed*16807%2147483647)/2147483647;
  const tau=Math.PI*2;
  ctx.save();
  ctx.beginPath();ctx.arc(0,0,r,0,tau);ctx.clip();
  const relief=ctx.createRadialGradient(-40,-45,8,-20,-15,r+30);
  relief.addColorStop(0,'#f5f8f9');relief.addColorStop(.68,'#dce2e5');relief.addColorStop(1,'#72859a');
  ctx.fillStyle=relief;ctx.fill();

  // Overlapping, irregular basalt plains, with lighter highlands to the south.
  for(const [u,v,rx,ry] of [
    [-.68,-.11,.24,.42],[-.32,-.51,.37,.30],[.16,-.46,.19,.18],
    [.45,-.16,.22,.2],[.76,.15,.13,.21],[.82,-.29,.1,.1],
    [-.29,-.13,.24,.14],[-.37,.32,.14,.13],[.49,.27,.1,.09],
  ]) {
    for(let i=0;i<8;i++) {
      ctx.beginPath();
      for(let j=0;j<84;j++) {
        const a=tau*j/84,f=.67+.47*random()+.13*Math.sin(5*a+u*17)+.09*Math.cos(8*a);
        ctx.lineTo(r*(u+rx*f*Math.cos(a)),r*(v+ry*f*Math.sin(a)));
      }
      ctx.fillStyle='#162c4616';ctx.fill();
    }
  }
  // Crater rims compress at the limb. The rays converge on Tycho.
  ctx.strokeStyle='#ffffff43';ctx.lineWidth=1;
  for(let i=0;i<91;i++){
    const a=tau*random(),d=r*random()**3;
    ctx.beginPath();ctx.moveTo(-.14*r,.69*r);
    ctx.lineTo(r*-.14+d*Math.cos(a),r*.69+d*Math.sin(a));ctx.stroke();
  }
  for(let i=0;i<1050;i++){
    const a=random()*tau,d=Math.sqrt(random()),size=.55+4.9*random()**6;
    const x=r*d*Math.cos(a),y=r*d*Math.sin(a),rx=size*Math.sqrt(1-d*d);
    ctx.beginPath();ctx.ellipse(x,y,rx,size,a,0,tau);
    ctx.fillStyle='#18314942';ctx.fill();
    ctx.beginPath();ctx.ellipse(x+.31*rx,y+.32*size,rx,size,a,0,tau);
    ctx.fillStyle='#fafcff64';ctx.fill();
  }
  ctx.fillStyle='#10294325';
  for(let i=0;i<12500;i++)ctx.fillRect((random()*2-1)*r,(random()*2-1)*r,1+random()*2,1.5);
  const dusk=ctx.createLinearGradient(-r,0,r,0);
  dusk.addColorStop(0,'#01132800');dusk.addColorStop(.4,'#0113280a');
  dusk.addColorStop(.72,'#01132850');dusk.addColorStop(1,'#011328ea');
  ctx.fillStyle=dusk;ctx.fillRect(-r,-r,2*r,2*r);
  ctx.restore();
}

function moonChart(ctx,w,h) {
  const tau=Math.PI*2,ice='#b6dfee',white='#f3f6f8',ink='#102536';
  const line=(x,y,u,v)=>{
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
  };
  const circle=(x,y,r)=>{ctx.beginPath();ctx.arc(x,y,r,0,tau);};
  ctx.fillStyle=ink;ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='#8dacbf1c';ctx.lineWidth=1;
  for(let x=0;x<w;x+=64)line(x,0,x,h);
  for(let y=28;y<h;y+=64)line(0,y,w,y);
  ctx.fillStyle=white;ctx.font='bold 44px sans-serif';
  ctx.letterSpacing='5px';ctx.fillText('RESEARCH',40,62);
  ctx.textAlign='right';ctx.font='24px monospace';ctx.fillStyle=ice;
  ctx.letterSpacing='2px';ctx.fillText('LUNAR PHASES',w-40,58);
  ctx.letterSpacing='0px';
  ctx.strokeStyle='#92b5cf99';ctx.lineWidth=1.5;
  line(40,84,w-40,84);line(40,494,w-40,494);

  ctx.save();
  ctx.translate(w/2,289);
  circle(0,0,181);ctx.stroke();
  for(let i=0;i<120;i++){
    const a=i*tau/120,d=i%5?186:193;
    line(181*Math.cos(a),181*Math.sin(a),d*Math.cos(a),d*Math.sin(a));
  }
  lunarDisc(ctx,168);
  ctx.font='22px monospace';ctx.lineWidth=1.5;
  for(const [label,x,y,dy] of [
    ['Mare Imbrium',-55,-83,-119],['Tycho',-24,116,139],
    ['Mare Crisium',138,-49,-90],['Mare Fecunditatis',129,24,104],
  ]) {
    const s=Math.sign(x);
    ctx.strokeStyle=ice;ctx.fillStyle=white;
    line(x,y,204*s,dy);line(204*s,dy,464*s,dy);
    circle(x,y,4);ctx.fillStyle=ink;ctx.fill();ctx.stroke();
    ctx.textAlign=s<0?'left':'right';ctx.fillStyle=white;
    ctx.fillText(label,464*s,dy-10);
  }
  ctx.restore();

  // Sample a full synodic month from new moon to the waning crescent.
  ctx.strokeStyle=ice;ctx.lineWidth=1.6;
  for(let i=0;i<8;i++) {
    const x=93+i*(w-186)/7,y=564,t=tau*i/8;
    circle(x,y,37);ctx.fillStyle=white;ctx.fill();
    ctx.beginPath();
    ctx.arc(x,y,37,Math.PI/2,Math.PI*1.5,i>4);
    ctx.ellipse(x,y,37*Math.abs(Math.cos(t)),37,0,-Math.PI/2,Math.PI/2,(i>4)!==(Math.cos(t)<0));
    ctx.fillStyle=ink;ctx.fill();
    circle(x,y,37);ctx.stroke();
  }
}

function fieldPages(ctx,w,h) {
  paperStock(ctx,w,h,'#f2e7cd');
  const fold=ctx.createLinearGradient(0,0,w,0);
  for(const i of [0,.44,.5,.56,1])fold.addColorStop(i,i===.5?'#40291a66':'#40291a00');
  ctx.fillStyle=fold;ctx.fillRect(0,0,w,h);
  ctx.fillStyle=ctx.strokeStyle='#423d37';
  ctx.font='italic 42px Georgia,serif';
  ctx.fillText('Notes on perception',64,94);
  ctx.lineWidth=2;
  for(let i=0;i<18;i++){
    const y=148+24*i;
    if (i<6||i>12) {
      ctx.beginPath();
      for(let x=64;x<420+40*Math.sin(10*i);x+=2)
        ctx.lineTo(x,y+Math.sin(x*.27+i)*3+Math.sin(x*.61)*2-10*Math.pow(Math.cos(i+x*.21),18));
      ctx.stroke();
    } else {
      ctx.beginPath();
      for(let x=72;x<445;x++)
        ctx.lineTo(x,365+3*(i-9)+Math.sin(x*.06+i*.23)*60*Math.sin(x*.02));
      ctx.stroke();
    }
  }
  ctx.translate(765,316);
  ctx.font='24px Georgia,serif';ctx.textAlign='center';
  ctx.fillText('II.   O R B I T A L   M A P',0,-226);
  for (let i=0;i<8;i++) {
    const t=i/8*Math.PI;
    ctx.beginPath();ctx.ellipse(0,0,189,52,t,0,Math.PI*2);ctx.stroke();
    ctx.beginPath();ctx.arc(189*Math.cos(t),189*Math.sin(t),7,0,Math.PI*2);ctx.fill();
  }
  ctx.beginPath();ctx.arc(0,0,23,0,Math.PI*2);ctx.fill();
  ctx.font='italic 22px Georgia,serif';
  ctx.fillText('Fig. 8      Resonance',0,241);
}

function pageEdges(ctx,w,h) {
  paperStock(ctx,w,h,'#dfcfb2');
  // Small differences in the cut of successive signatures catch the light.
  for(let y=0;y<h;y+=2){
    const x=w*(.5+.49*Math.sin(y*1.67));
    ctx.fillStyle=y%8?'#64452928':'#58391e4a';
    ctx.fillRect(x,y,y%4?w-x:-x,1);
    ctx.fillStyle='#fff6de4a';
    ctx.fillRect(x,y+1,y%4?w-x:-x,1);
  }
  const lip=ctx.createLinearGradient(0,0,0,h);
  lip.addColorStop(0,'#331d0a75');lip.addColorStop(.21,'#331d0a00');
  lip.addColorStop(.86,'#331d0a00');lip.addColorStop(1,'#331d0a57');
  ctx.fillStyle=lip;ctx.fillRect(0,0,w,h);
}

function photograph(ctx,w,h) {
  for (let i=0;i<3;i++) {
    ctx.save();ctx.translate(i*320,0);
    ctx.beginPath();ctx.rect(0,0,320,h);ctx.clip();
    const sky=ctx.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#454443');sky.addColorStop(1,['#cfc4ad','#e6c6a7','#d3d0c9'][i]);
    ctx.fillStyle=sky;ctx.fillRect(0,0,320,h);
    ctx.fillStyle='#fff5dd';
    for(let n=0;n<95;n++)ctx.fillRect(154+152*Math.cos(34*n),114+110*Math.cos(4*n),2,2);
    ctx.beginPath();ctx.arc(94+62*i,103-i*15,33+15*i,0,2*Math.PI);ctx.fill();
    if (i===2) {
      ctx.lineWidth=6;ctx.strokeStyle='#fff5dd';ctx.beginPath();ctx.ellipse(218,73,102,20,-.41,0,Math.PI*2);ctx.stroke();
    }
    for(let j=0;j<3;j++){
      ctx.beginPath();ctx.moveTo(0,h);
      for(let x=0;x<=320;x+=2)ctx.lineTo(x,142+j*29+Math.sin(i+j*2+x*.04)*20+Math.cos(x*.18)*4+Math.cos(x*.75+j)*2);
      ctx.lineTo(320,h);ctx.fillStyle=['#999082','#645e56','#353431'][j];ctx.fill();
    }
    const edge=ctx.createRadialGradient(164,117,62,160,124,205);
    edge.addColorStop(0,'#f6e4c317');edge.addColorStop(1,'#2417118f');
    ctx.fillStyle=edge;ctx.fillRect(0,0,320,h);
    ctx.fillStyle='#f5e6c73d';
    for(let n=0;n<820;n++)ctx.fillRect((n*67.2)%320,(n*n*17.62)%h,1,1.4);
    ctx.restore();
  }
}

// Geometry is rotated in its own coordinates before being put in a frame.
// v runs from the bottom of the print to its top.
function patch(parent,material,segments,uStart,uEnd,point) {
  const pos=[],uv=[],faces=[];
  for(let i=0;i<=segments;i++) {
    const u=i/segments;
    for(const v of [0,1]) {
      pos.push(...point(u,v));uv.push(uStart+u*(uEnd-uStart),v);
    }
    const j=2*i;
    if (i) faces.push(j-2,j,j-1,j-1,j,j+1);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(faces);geometry.computeVertexNormals();
  parent.add(new T.Mesh(geometry,material));
}

// Matching built-ins on the reading and guest walls. The recessed plinth
// gives the long pale drawers a little lift above the floor.
export function buildSideboard(p,k,w,h,d,opening=false) {
  const {box,cyl,mat,oak}=k;
  const linen=mat(0xe9dfcc,.71,.04);
  const brass=mat(0xb08f66,.50,.44);
  const front=d-.063, interval=(w-.18)/3, row=(h-.205)/2;
  k.footprint(p,0,.009,.624,w,.98,.58);
  for(const x of opening?[-interval,interval]:[0]){
    box(p,x,.067,.54,opening?interval-.1:w-.32,.13,.706,mat(0x4f4134),.022);
    box(p,x,(h+.044)/2,(.17+front)/2,opening?interval+.038:w-.105,h-.192,front-.17,oak,.024);
  }
  for(const x of [-interval,0,interval]) for(const n of [0,1]) {
    if(opening && x===0)continue;
    const y=.13+(n+.5)*row;
    box(p,x,y,front+.011,interval-.016,row-.014,.043,mat(0x9c8c79,.72),.01);
    box(p,x,y,front+.031,interval-.042,row-.038,.008,linen,.004);
    box(p,x,y,front+.036,interval-.103,row-.088,.006,mat(0xdcd2bf,.74),.003);
    k.footprint(p,x,y-.013,front+.04,.301,.07,.48,true);
    for(const dx of [-.082,.082]) {
      cyl(p,x+dx,y,front+.056,.013,.05,brass,12).rotation.x=Math.PI/2;
    }
    box(p,x,y,front+.079,.212,.031,.029,brass,.011);
    for(const dx of [-.082,.082]){
      cyl(p,x+dx,y,front+.043,.025,.009,brass,16).rotation.x=Math.PI/2;
      cyl(p,x+dx,y,front+.078,.021,.025,brass,16).rotation.x=Math.PI/2;
    }
  }
  box(p,0,h-.037,(.16+d)/2,w,.074,d-.16,oak,.022);
  return {linen,brass};
}

export function buildLibrary(parent,k) {
  const {group,box,cyl,ball,ring,wire,plane,mat,glow,texture,shadow,hit,oak}=k;
  const {brass}=buildSideboard(parent,k,4.5,.8,1.05,true);
  const gold=mat(0xd0b17e,.36,.36),dark=mat(0x382b24);
  const pages=mat(0xe6d6b7),white=mat(0xf8f0df);
  const enamel=mat(0x3c3937,.46,.14);
  const lit=glow(0xffecd1,1.18);
  const print=(w,h,paint)=>new T.MeshStandardMaterial({map:texture(w,h,paint),roughness:.74});
  const spines=print(1536,576,foil),photos=print(960,240,photograph);
  const edges=print(512,64,pageEdges);
  const label=(p,key,x,y,z)=>{
    const target=group(p,x,y,z);hit(target,key);return target;
  };

  // Each binding has a bowed foil spine. The bindings vary in height,
  // thickness and setback, with real pages inside the covers.
  const library=label(parent,'bookshelf',-1.565,.8,.16);
  k.footprint(library,0,.003,.277,1.38,.584,.5);
  box(library,0,.59,.04,1.31,1.18,.08,oak,.016);
  for (const dx of [-.634,.634]) {
    box(library,dx,.59,.28,.052,1.18,.54,oak,.008);
  }
  function row(p,start,base,front,length,count,seed) {
    let edge=start;
    for(let i=0;i<count;i++){
      const n=(i+seed)%12, m=mat(bindings[n%6]);
      const w=length/count*(1+.135*Math.cos(i*4*Math.PI/count));
      const h=.411+.045*Math.sin(n*4.5+.5);
      const book=group(p,edge+w/2,base,front+.022*Math.sin(n*19));
      box(book,0,h/2,-.167,w-.006,h,.325,m,.004);
      box(book,0,h-.006,-.166,w-.021,.014,.29,pages);
      patch(book,spines,6,(n+.02)/12,(n+.98)/12,(u,v)=>[
        (u-.5)*(w-.004),v*h,-.003+.014*Math.sin(u*Math.PI),
      ]);
      edge+=w;
    }
  }
  for(const base of [.037,.612,1.17]) {
    box(library,0,base-.027,.292,1.333,.054,.61,oak,.013);
  }
  row(library,-.595,.037,.535,1.16,10,2);
  row(library,-.19,.612,.525,.77,6,5);
  // Clip a small bookplate over the shelf edge, clear of the trailing plant.
  const tag=group(library,.396,.527,.602);
  box(tag,0,0,0,.19,.184,.006,pages,.002);
  plane(tag,0,0,.004,.188,.182,print(192,184,(ctx,w,h)=>{
    paperStock(ctx,w,h,'#e7d7b8');
    ctx.strokeStyle='#8b5c3c';ctx.lineWidth=3;ctx.strokeRect(7,7,w-14,h-14);
    k.emblem(ctx,'bookshelf',96,96,151);
  }));
  box(tag,0,.084,.006,.079,.028,.009,brass,.003);

  const chart=label(parent,'research',-1.55,2.52,.195);
  box(chart,0,0,-.01,1.258,.814,.063,k.vintageOak,.011);
  plane(chart,0,0,.024,1.2,.756,print(1024,640,moonChart));
  const postcards=group(parent,1.36,2.31,.175);
  [[-.18,.16,-.06],[.36,.124,.08],[.022,-.186,.042]].forEach(([x,y,rot],n)=>{
    const card=group(postcards,x,y,n*.024);
    card.rotation.z=rot;
    box(card,0,0,0,.473,.365,.013,pages);
    patch(card,photos,1,(n+.004)/3,(n+.996)/3,(u,v)=>[(u-.5)*.43,(v-.5)*.313+.006,.008]);
    ball(card,0,.158,.016,.016,.016,.013,gold);
  });

  // Ceramic planter with curved trailing stems and folded leaves.
  const pot=group(library,-.43,.613,.355);
  shadow(pot,0,.002,0,.44,.43);
  cyl(pot,0,.106,0,.118,.21,white,30,.155);
  cyl(pot,0,.21,0,.164,.032,white);
  cyl(pot,0,.198,0,.165,.005,brass);
  cyl(pot,0,.23,0,.15,.013,dark);
  const foliage=[0x73936b,0xa0b382,0x527764].map(c=>mat(c,.49,0));
  function leaf(p,x,y,z,rot,length,i) {
    const blade=group(p,x,y,z);
    blade.rotation.set(.23*Math.sin(i),.34*Math.cos(i*4),rot);
    ball(blade,0,-length*.43,0,length*.338,length*.55,length*.10,foliage[i%3]);
    ball(blade,0,-length*.38,length*.092,.002,length*.37,.002,foliage[(i+1)%3]);
  }
  for(let i=0;i<14;i++) {
    const t=i*2.4;
    leaf(pot,.122*Math.sin(t),.232+(i%4)*.041,.124*Math.cos(t),Math.sin(t)*1.2+Math.PI,.177,i);
  }
  for(const s of [-1,1]){
    wire(pot,[[0,.27,0],[s*.105,.272,.19],[s*.122,.21,.31],[s*.117,-.17,.345],[s*.145,-.39,.352]],.005,foliage[0]);
    for(let i=0;i<7;i++)leaf(pot,s*.125,.20-i*.086,.336,.815*(i%2?1:-1),.144-i*.008,i);
  }

  // An actual armillary with a brass gimbal, axis and inclined ecliptic.
  const globe=label(parent,'explore',1.168,.802,.494);
  shadow(globe,0,.002,0,.77,.59);
  cyl(globe,0,.033,0,.206,.06,k.vintageOak,40,.19);
  cyl(globe,0,.071,0,.191,.025,brass,36,.173);
  cyl(globe,0,.134,0,.095,.123,brass,24,.04);
  ball(globe,0,.184,0,.055,.065,.055,gold);
  const frame=group(globe,0,.526,0);
  ring(frame,0,0,0,.341,.019,brass);
  frame.rotation.z=-.29;
  ring(frame,0,0,0,.355,.015,gold).rotation.x=1.44;
  ring(frame,0,0,0,.274,.012,brass).rotation.y=1.16;
  const orbit=ring(frame,0,0,0,.26,.012,gold);
  orbit.rotation.set(1.22,.55,.22);
  cyl(frame,0,0,0,.012,.745,brass);
  ball(frame,0,.372,0,.022,.022,.022,gold);
  ball(frame,0,0,0,.106,.106,.106,enamel);
  ring(frame,0,0,0,.107,.003,gold).rotation.x=Math.PI/2;
  ball(frame,-.205,.045,.18,.031,.031,.031,gold);

  // Reading light and coffee cup.
  const lamp=group(parent,1.745,1.755,.56);
  wire(lamp,[[.31,.424,-.38],[.31,.46,-.14],[.12,.31,.01],[.03,.211,.004]],.023,brass);
  ball(lamp,.31,.424,-.383,.073,.073,.047,brass);
  lamp.rotation.z=-.14;
  cyl(lamp,0,.179,0,.079,.112,brass,24,.057);
  cyl(lamp,0,.065,0,.223,.193,enamel,32,.087);
  cyl(lamp,0,-.029,0,.223,.016,brass,36);
  cyl(lamp,0,-.039,0,.214,.008,lit,36);
  ball(lamp,0,-.043,0,.091,.042,.091,lit);
  const mug=group(parent,1.757,.801,.804);
  shadow(mug,0,.001,0,.45,.31);
  cyl(mug,0,.119,0,.087,.229,white,28,.104);
  ring(mug,0,.235,0,.1,.007,white).rotation.x=Math.PI/2;
  ring(mug,0,.221,0,.103,.002,enamel).rotation.x=Math.PI/2;
  cyl(mug,0,.234,0,.094,.002,dark,28);
  ring(mug,.101,.117,0,.061,.016,white).scale.y=1.17;

  const manuscript=label(parent,'manuscript',.656,.902,.777);
  shadow(parent,.656,.802,.778,1.12,.668);
  manuscript.rotation.order='YXZ';
  manuscript.rotation.y=-.127;
  manuscript.rotation.x=-Math.PI/2+.25;
  const paper=print(1024,640,fieldPages);
  for (let side of [-1,1]) {
    const half=group(manuscript,0,0,0);
    half.rotation.y=side*.04;
    box(half,side*.224,0,0,.449,.553,.035,mat(bindings[1]),.008);
    box(half,side*.215,0,.03,.43,.52,.033,pages,.006);
    const start=side===1?.5:0;
    patch(half,paper,28,start,start+.5,(u,v)=>[(u+side*.5-.5)*.43,(v-.5)*.519,.048+.032*Math.sin(Math.PI*u)]);
  }
  box(manuscript,.021,-.269,.058,.024,.113,.003,mat(0x764432));

  // Three clothbound journals with aged page blocks and gilt ruling.
  const kitten=label(parent,'about',-.428,.802,.667);
  shadow(kitten,0,.001,0,1.17,.753);
  const cloth=[0x704a3b,0xd8c8ac,0x77736c],trimGold=mat(0xd7b882,.5,.39);
  for(let i=0;i<cloth.length;i++){
    const book=group(kitten,0,.041+i*.077,0);
    book.rotation.y=.065-.066*i;
    const cover=mat(cloth[i],.92,0);
    box(book,0,0,0,.903,.058,.51,edges);
    for(const y of [-.033,.033])box(book,0,y,0,.917,.011,.531,cover,.005);
    box(book,-.449,0,0,.024,.075,.531,cover,.006);
    for(const d of [.222,.23]) {
      box(book,0,.0386,d,.85,.0004,.002,trimGold);
      for(const s of [-1,1])box(book,s*(d+.195),.0386,0,.002,.0004,d*2,trimGold);
    }
  }
  buildKitten(kitten,k);
}
