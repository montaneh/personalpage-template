import * as T from './vendor/three.module.js';
import {batch} from './cabin-kit.js';
import {buildChair} from './cabin-chair.js';

const pi=Math.PI, tau=pi*2;
// Project washes in room units. The plaster stays continuous around an
// opening, including the reveals at the four rounded corners.
function planarUV(geometry,w,h,center=.5){
  const {position,uv}=geometry.attributes;
  for(let i=0;i<position.count;i++)uv.setXY(i,.5+position.getX(i)/w,center+position.getY(i)/h);
}
function windowFrame(p,outer,inner,depth,material,wall=false) {
  const shape=new T.Shape();
  outer(shape);
  const hole=new T.Path();
  inner(hole);
  shape.holes.push(hole);
  const geometry=new T.ExtrudeGeometry(shape,{depth,bevelThickness:.009,bevelSize:.009,bevelSegments:2,curveSegments:12});
  if(wall)planarUV(geometry,6.8,3.25,.6);
  p.add(new T.Mesh(geometry,material));
}
function rect(w,h,r,dy=0) {
  return p=>{
    const x=w/2, bottom=dy-h/2, top=dy+h/2;
    p.moveTo(r-x,bottom);p.lineTo(x-r,bottom);p.quadraticCurveTo(x,bottom,x,bottom+r);
    p.lineTo(x,top-r);p.quadraticCurveTo(x,top,x-r,top);p.lineTo(r-x,top);
    p.quadraticCurveTo(-x,top,-x,top-r);p.lineTo(-x,bottom+r);p.quadraticCurveTo(-x,bottom,r-x,bottom);
  };
}
const circle=r=>p=>p.absarc(0,0,r,0,tau);
// Layered, repeatable noise. The broadest scales simulate wear, the
// smallest leave a paper tooth or a faint pile on the face of a textile.
function dice(seed) {
  return ()=>(seed=seed*16807%2147483647)/2147483647;
}
function patina(ctx,w,h,scales) {
  const noise=document.createElement('canvas');
  const rnd=dice(4533);
  ctx.save();
  ctx.resetTransform();
  ctx.globalCompositeOperation='overlay';
  for(const [cols,rows,intensity] of scales) {
    noise.width=cols;
    noise.height=rows;
    const dc=noise.getContext('2d'), pixels=dc.createImageData(cols,rows);
    for(let j=0;j<pixels.data.length;j+=4) {
      const n=255*rnd();
      pixels.data[j]=pixels.data[j+1]=pixels.data[j+2]=n;
      pixels.data[j+3]=255;
    }
    dc.putImageData(pixels,0,0);
    ctx.globalAlpha=intensity;
    ctx.drawImage(noise,0,0,w,h);
  }
  ctx.restore();
}
function timber(ctx,w,h) {
  const rnd=dice(372), rows=18, step=h/rows, plank=w/2.75;
  // Limed white oak. Keep darker seams and subtle grain under the wash.
  ctx.fillStyle='#bcae99';ctx.fillRect(0,0,w,h);
  for(let row=0;row<rows;row++) {
    const y=step*row;
    for(let x=-rnd()*plank;x<w;x+=plank){
      ctx.fillStyle='hsl('+(34+rnd()*3)+',26%,'+(80+rnd()*6)+'%)';
      ctx.fillRect(x,y,plank-1.35,step-1.35);
      ctx.save();
      ctx.beginPath();ctx.rect(x,y,plank-1.35,step-1.35);ctx.clip();
      const sheen=ctx.createLinearGradient(0,y,0,y+step);
      sheen.addColorStop(0,'#fff8ed8a');sheen.addColorStop(.045,'#fff3de2c');
      sheen.addColorStop(.27,'#fff3de0a');sheen.addColorStop(.90,'#7048230c');sheen.addColorStop(1,'#8065482b');
      ctx.fillStyle=sheen;ctx.fillRect(x,y,plank,step);
      const knot=plank*(.25+rnd()*.53), grain=rnd()*step*.34;
      for(let s=0;s<74;s++) {
        const start=y+rnd()*step;
        ctx.strokeStyle=s%3?'#73492012':'#fffae82b';ctx.lineWidth=.35+rnd()*1.42;
        ctx.beginPath();ctx.moveTo(x,start);
        ctx.bezierCurveTo(x+knot*.5,start+grain*rnd(),x+knot,start-grain,x+plank,start-3+rnd()*8);ctx.stroke();
      }
      if(rnd()<.33) {
        for(let i=0;i<6;i++) {
          ctx.beginPath();ctx.ellipse(x+knot,y+step*.4,i*7+5,i*1.15+2,0,0,tau);
          ctx.fillStyle=i?'#7d56390d':'#6e4d303c';ctx.fill();
        }
      }
      ctx.restore();
    }
  }
  patina(ctx,w,h,[[16,420,.13],[92,980,.15],[500,510,.055]]);
  // Scuff marks from the chair and the paths between cabinets.
  for(let i=0;i<118;i++){
    const a=tau*rnd(),d=w*(.21+.18*rnd()),x=w/2+d*Math.cos(a),y=h/2+d*Math.sin(a);
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+rnd()**2*42,y+14*rnd()-7);
    ctx.strokeStyle=i%3?'#edd4ad24':'#33221815';ctx.lineWidth=.35+1.2*rnd();ctx.stroke();
  }
  for(let edge=0;edge<4;edge++) {
    const shade=ctx.createLinearGradient(0,0,0,h*.29);
    shade.addColorStop(0,'#624f362a');shade.addColorStop(.58,'#7053330d');shade.addColorStop(1,'#70533300');
    ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
    ctx.translate(w,0);ctx.rotate(pi/2);
  }
  // Diffuse light from the two long windows, with a cooler return from
  // the skylight. Keep the parquet visible across the pools of light.
  wash(ctx,.46*w,.27*h,.39*w,.23*h,'#f8faf935');
  wash(ctx,.76*w,.46*h,.19*w,.38*h,'#f2f3f437');
}

// Trace a single relief field over both colours. Split each grid cell along
// a shared diagonal so even saddle points have unambiguous contour lines.
function contours() {
  const lines=new Path2D(), index=new Path2D();
  function sample(x,y) {
    const u=x+4*Math.sin(y*.17+x*.05)+1.2*Math.sin(x*.34-y*.22);
    const v=y+5*Math.sin(x*.12)+1.7*Math.cos(x*.16+y*.23);
    const peak=(a,b,rx,ry)=>Math.exp(-(((u-a)/rx)**2+((v-b)/ry)**2));
    const z=20*peak(37,45,48,29)+14*peak(96,22,34,37)+19*peak(145,96,62,34)
      +12*peak(198,40,25,39)-8*peak(70,91,35,36)+.025*x-.043*y;
    return {x:x*8,y:y*8,z};
  }
  function triangle(a,b,c) {
    if(a.z>b.z)[a,b]=[b,a];
    if(b.z>c.z)[b,c]=[c,b];
    if(a.z>b.z)[a,b]=[b,a];
    for(let level=Math.ceil(a.z);level<c.z;level++){
      const path=level%5?lines:index;
      const t=(level-a.z)/(c.z-a.z);
      path.moveTo(a.x+t*(c.x-a.x),a.y+t*(c.y-a.y));
      const [p,q]=level<b.z?[a,b]:[b,c], s=(level-p.z)/(q.z-p.z);
      path.lineTo(p.x+s*(q.x-p.x),p.y+s*(q.y-p.y));
    }
  }
  const row=y=>Array.from({length:193},(_,x)=>sample(x,y));
  let prev=row(0);
  for(let y=1;y<=136;y++){
    const next=row(y);
    for(let x=1;x<=192;x++){
      triangle(prev[x-1],prev[x],next[x]);
      triangle(prev[x-1],next[x-1],next[x]);
    }
    prev=next;
  }
  return (ctx,width,ink)=>{
    ctx.lineCap='round';
    ctx.strokeStyle=ink;
    ctx.lineWidth=width;ctx.stroke(lines);
    ctx.lineWidth=width*1.65;ctx.stroke(index);
  };
}

function deskMat(floor,texture) {
  // XY on the cutting pattern becomes X / -Z on the floor. The back edge
  // fits between the drawer pedestals. The front cut clears the yoga mat.
  const shape=new T.Shape();
  shape.moveTo(-.72,2.31);
  shape.lineTo(.76,2.31);
  shape.lineTo(1.44,1.6);
  shape.lineTo(1.44,1.18);
  shape.bezierCurveTo(1.44,.72,1.07,.35,.61,.35);
  shape.lineTo(.2,.35);
  shape.lineTo(-1.26,1.45);
  shape.lineTo(-1.26,1.72);
  shape.closePath();
  const depth=.012,bevelThickness=.0029;
  const geometry=new T.ExtrudeGeometry(shape,{
    depth,bevelEnabled:true,bevelThickness,bevelSize:.003,bevelSegments:3,curveSegments:32,
  });
  const {position,uv}=geometry.attributes;
  for(let i=0;i<position.count;i++){
    uv.setXY(i,(position.getX(i)+1.35)/2.88,(position.getY(i)-.31)/2.04);
  }
  const trace=contours();
  const map=texture(1536,1088,(ctx,w,h)=>{
    ctx.fillStyle='#191919';ctx.fillRect(0,0,w,h);
    ctx.save();
    ctx.transform(1,0,.53,1,392,0);
    ctx.fillStyle='#ebe6dc';ctx.fillRect(-w,0,w,h);
    ctx.fillRect(31,0,10,h);
    ctx.restore();
    // The pile catches light at the crest even in the diffuse render.
    trace(ctx,2.4,'#17151136');
    ctx.translate(-.7,-1.1);
    trace(ctx,1.65,'#fff9e749');
    patina(ctx,w,h,[[w,340,.16],[w,h,.33]]);
  });
  const bumpMap=texture(1536,1088,(ctx,w,h)=>{
    ctx.fillStyle='#555';ctx.fillRect(0,0,w,h);
    trace(ctx,6,'#777');trace(ctx,4,'#aaa');trace(ctx,2,'#ddd');
    patina(ctx,w,h,[[w,h,.08]]);
  });
  bumpMap.colorSpace=T.NoColorSpace;
  const mat=new T.Mesh(geometry,new T.MeshStandardMaterial({
    map,bumpMap,bumpScale:.004,roughness:.94,metalness:0,
  }));
  mat.rotation.x=-pi/2;
  // Match the existing caster plane exactly. Leave 0.2 mm below the hidden cap.
  mat.position.y=.018-depth-bevelThickness;
  floor.add(mat);
}

function wash(ctx,x,y,rx,ry,color){
  ctx.save();
  ctx.translate(x,y);ctx.scale(rx,ry);
  const falloff=ctx.createRadialGradient(0,0,.03,0,0,1);
  falloff.addColorStop(0,color);falloff.addColorStop(1,color.slice(0,7)+'00');
  ctx.fillStyle=falloff;ctx.fillRect(-1,-1,2,2);ctx.restore();
}

function plaster(ctx,w,h,wall=false) {
  ctx.fillStyle='#f2efe9';ctx.fillRect(0,0,w,h);
  if(wall){
    const shade=ctx.createLinearGradient(0,0,0,h);
    for(const [at,color] of [[0,'#e6e1d8'],[.09,'#faf8f4'],[.38,'#faf8f442'],
      [.64,'#f2efe900'],[1,'#e6e1d8']])shade.addColorStop(at,color);
    ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
    for(const side of [-1,1]){
      const edge=ctx.createLinearGradient(w*(.5+side*.33),0,w*(.5+side*.49),0);
      edge.addColorStop(0,'#aa9e8c00');edge.addColorStop(1,'#aa9e8c32');
      ctx.fillStyle=edge;ctx.fillRect(0,0,w,h);
      const x=w*(.5+side*2.77/6.8);
      wash(ctx,x,h*.443,w*.097,h*.34,'#fff6e450');
      wash(ctx,x,h*.443,w*.032,h*.19,'#ffde9f61');
      wash(ctx,x,h*.29,w*.048,h*.174,'#fff0cf37');
      wash(ctx,x,h*.62,w*.056,h*.207,'#ffeac32c');
    }
  }
  patina(ctx,w,h,[[11,7,.038],[54,34,.04],[256,196,.066],[740,370,.15]]);
  const random=dice(702);
  for(let i=0;i<5400;i++){
    ctx.fillStyle=i%4?'#685d4e12':'#fffefa88';
    ctx.fillRect(random()*w,random()*h,1.25,.8);
  }
}
// The glass is a single sheet recessed inside the rubber bead. Feathered
// reflections on its edges let the illustrated sky show through.
function glazing(ctx,w,h) {
  const edge=ctx.createLinearGradient(0,0,0,h);
  edge.addColorStop(0,'#2d43697c');edge.addColorStop(.021,'#4a5c7842');
  edge.addColorStop(.09,'#738eb013');edge.addColorStop(.41,'#6784a800');
  edge.addColorStop(.93,'#d9efff10');edge.addColorStop(.99,'#eefaff50');
  edge.addColorStop(1,'#354b7088');
  ctx.fillStyle=edge;ctx.fillRect(0,0,w,h);
  const light=ctx.createLinearGradient(w*.09,0,w*.9,h);
  for (const [at,opacity] of [[0,0],[.045,.12],[.048,.015],[.077,.02],[.081,.15],[.31,0],[.8,0],[.854,.11],[.861,.01],[.91,.1],[1,0]])
    light.addColorStop(at,'rgba(252,255,249,'+opacity+')');
  ctx.fillStyle=light;ctx.fillRect(0,0,w,h);
}
function leaf(ctx,w,h) {
  const shade=ctx.createLinearGradient(0,0,w,0);
  shade.addColorStop(0,'#d6c48b');shade.addColorStop(.065,'#96b566');
  shade.addColorStop(.489,'#789457');shade.addColorStop(.5,'#d1c480');
  shade.addColorStop(.519,'#628366');shade.addColorStop(.93,'#adc67c');shade.addColorStop(1,'#c29c51');
  ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
  for(let y=-h*.20;y<h;y+=h/25){
    for(const side of [-1,1]){
      ctx.strokeStyle='#f9f4b84f';ctx.lineWidth=1.8;
      ctx.beginPath();ctx.moveTo(w/2,y);
      ctx.quadraticCurveTo((.5+side*.3)*w,y+h*.08,(.5+side*.51)*w,y+h*.18);ctx.stroke();
    }
  }
  const fade=ctx.createLinearGradient(0,0,0,h);
  fade.addColorStop(0,'#101e11c0');fade.addColorStop(.72,'#37442113');fade.addColorStop(1,'#c2aa5d66');
  ctx.fillStyle=fade;ctx.fillRect(0,0,w,h);
  patina(ctx,w,h,[[22,60,.15],[128,200,.16]]);
}
export async function buildShell(scene,k,yieldIfBusy) {
  const {group,mat,glow,box,wire,ring,cyl,shadow,plane,texture}=k;
  const leafMap=texture(192,384,leaf);
  const leafTints=[0x94d8cb,0x60939a,0xbec89b].map(color=>
    new T.MeshStandardMaterial({map:leafMap,color,roughness:.76,side:T.DoubleSide}));
  const finish=texture(384,384,plaster);
  finish.wrapS=finish.wrapT=T.MirroredRepeatWrapping;
  const ceiling=new T.MeshStandardMaterial({map:finish,roughness:.89});
  const porcelain=new T.MeshStandardMaterial({map:texture(1024,512,(ctx,w,h)=>plaster(ctx,w,h,true)),roughness:.92});
  const glass=new T.MeshBasicMaterial({map:texture(512,256,glazing),transparent:true,depthWrite:false,toneMapped:false});
  const windows=[];
  function glaze(frame,outline,w,h,action){
    const shape=new T.Shape();
    outline(shape);
    const geometry=new T.ShapeGeometry(shape,24);
    planarUV(geometry,w,h);
    const pane=new T.Mesh(geometry,glass);
    pane.position.z=.096;
    if (action) k.hit(pane,action);
    else pane.raycast=()=>{};
    frame.add(pane);
    pane.updateWorldMatrix(true,false);
    windows.push(new T.Box3().setFromObject(pane));
  }
  const oak=k.oak;
  const trim=new T.MeshStandardMaterial({color:0xeae2d4,roughness:.77});
  const bead=new T.MeshStandardMaterial({color:0xd8cbb6,roughness:.62});
  const bronze=mat(0xb39a76,.53,.24),brass=mat(0xe3c99e,.46,.25);
  const nickel=mat(0xe2d9c8,.49,.23);
  // Unglazed stoneware, with throwing lines and iron speckles in the clay.
  const slip=texture(512,192,(ctx,w,h)=>{
    const random=dice(1847);
    ctx.fillStyle='#c6b9a4';ctx.fillRect(0,0,w,h);
    for(let y=1;y<h;y+=2+random()*3){
      ctx.fillStyle=y%4<2?'#614c3722':'#fff9de42';ctx.fillRect(0,y,w,1);
    }
    for(let i=0;i<770;i++){
      ctx.fillStyle=i%3?'#46352a64':'#ffedd2ad';
      const size=.5+random()**4*1.7;
      ctx.fillRect(random()*w,random()*h,size,size);
    }
    patina(ctx,w,h,[[68,35,.07],[w,h,.17]]);
  });
  const pottery=new T.MeshStandardMaterial({map:slip,roughness:.92});
  const warm=glow(0xffeed2);
  const linen=new T.MeshBasicMaterial({map:texture(96,192,(ctx,w,h)=>{
    const fade=ctx.createLinearGradient(0,0,0,h);
    fade.addColorStop(0,'#cb9e64');fade.addColorStop(.17,'#ffeac0');
    fade.addColorStop(.5,'#fff7dd');fade.addColorStop(.83,'#ffeac0');fade.addColorStop(1,'#cb9e64');
    ctx.fillStyle=fade;ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#7e4b242b';
    for(let y=0;y<h;y+=4)ctx.fillRect(0,y,w,1);
    patina(ctx,w,h,[[96,192,.5]]);
  }),toneMapped:false});
  const halo=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:texture(96,128,(ctx,w,h)=>{
    const glow=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
    glow.addColorStop(0,'#ffe3afd0');glow.addColorStop(.55,'#ffdbab50');glow.addColorStop(1,'#ffdaaa00');
    ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
  })});
  const floor=group(scene), roof=group(scene);
  await yieldIfBusy();
  const boards=new T.MeshStandardMaterial({map:texture(1536,1536,timber),roughness:.72});
  box(floor,0,-.141,0,6.9,.28,6.9,bead,.045);
  box(floor,0,-.16,0,6.912,.035,6.912,brass,.011);
  plane(floor,0,0,0,6.8,6.8,boards).rotation.x=-pi/2;
  await yieldIfBusy();
  deskMat(floor,texture);
  // Inset underlay at the existing yoga support plane (library bay, -Z in
  // plan maps to local X). Keep the original Life geometry and hit area.
  box(floor,-.7,.0091,.24,.648,.0178,1.808,k.suede(0x265956),.003);
  await yieldIfBusy();

  // Swivelled away from the keyboard, clear of both the desk and yoga mat.
  const chair=group(floor,.565,.018,-1.045);
  chair.rotation.y=-1.025;
  buildChair(chair,k);
  await yieldIfBusy();

  const skylight=group(roof,0,3.24,0);
  skylight.rotation.x=pi/2;
  windows.push(new T.Box3().setFromCenterAndSize(skylight.position,new T.Vector3(2.06,.064,2.06)));
  windowFrame(skylight,rect(6.8,6.8,.02),circle(1.03),.064,ceiling);
  ring(skylight,0,0,.09,1.04,.07,nickel);
  for(const r of [1.12,1.44]) ring(skylight,0,0,.095,r,r===1.44?.029:.015,r===1.44?warm:brass);

  function fern(x,z) {
    const iron=mat(0x3b3835,.64,.09),bronze=mat(0x7f6850,.54,.38),brass=mat(0xaf9368,.45,.37);
    const pot=group(floor,x,0,z);
    shadow(pot,0,.003,0,.98,.88,.94);
    cyl(pot,0,.248,0,.183,.49,pottery,32,.254);
    cyl(pot,0,.04,0,.203,.05,bronze,32);
    cyl(pot,0,.367,0,.238,.06,iron,32,.247);
    for(const y of [.09,.11,.33,.41]) {
      ring(pot,0,y,0,.184+y*.145,.006,bronze).rotation.x=pi/2;
    }
    cyl(pot,0,.472,0,.264,.088,brass,28);
    cyl(pot,0,.52,0,.247,.018,iron);
    for(let i=1;i<=15;i++) {
      const sprig=group(pot,0,.52,0);
      sprig.rotation.y=i*2.4;
      // Leaves fold either side of the central rib and curl at the tip.
      const h=.51+(i%7)*.132,reach=.76-h*.36;
      const root=reach*.31, start=.42*h;
      wire(sprig,[[0,0,0],[root*.25,start*.58,0],[root,start,0]],.008,0x4d6c45);
      const blade=new T.PlaneGeometry(1,1,6,14);
      const vein=[];
      for(let j=0;j<=14;j++){
        const t=j/14, swell=Math.sin(Math.PI*t)**.75;
        const x=root+reach*t, y=start+(h-start)*(1.55*t-.59*t*t)+swell*(.29-h*.16);
        vein.push([x,y+.004,0]);
        for(let n=-3;n<=3;n++){
          const u=n/3, z=u*.119*swell*(1+.065*Math.sin(31*t+i+u));
          blade.attributes.position.setXYZ(j*7+n+3,x-.037*swell*Math.abs(u),
            y+swell*(.085*Math.abs(u)-.058*u*u)+z*(.72*Math.sin(i)+t*.37),z);
        }
      }
      blade.computeVertexNormals();
      sprig.add(new T.Mesh(blade,leafTints[i%3]));
      wire(sprig,vein,.002,0xabaa64);
    }
  }
  fern(-2.49,-2.37);fern(2.47,-2.48);
  const sides=[];
  for(let i=0;i<4;i++) {
    await yieldIfBusy();
    const bay=group(scene);
    bay.rotation.y=-i*pi/2;
    bay.translateZ(-3.4);
    const hull=group(bay);
    sides.push({bay,hull});
    const frame=group(hull,0,1.95,0);
    const outside=rect(6.77,3.22,.034,-.325);
    if(i<2) {
      // A broad, unbroken reveal lets the curved glass read as a single aperture.
      windowFrame(frame,outside,rect(4.72,1.79,.36),.09,porcelain,true);
      glaze(frame,rect(4.72,1.79,.36),4.72,1.79);
      windowFrame(group(frame,0,0,.091),rect(4.95,2.00,.45),rect(4.70,1.77,.35),.045,bronze);
      windowFrame(group(frame,0,0,.138),rect(4.935,1.985,.442),rect(4.80,1.87,.39),.007,trim);
      windowFrame(group(frame,0,0,.132),rect(4.80,1.87,.39),rect(4.672,1.74,.34),.023,bead);
      windowFrame(group(frame,0,0,.153),rect(4.82,1.89,.4),rect(4.797,1.867,.388),.007,brass);
      box(frame,0,-1.035,.152,4.1,.05,.178,oak,.016);
      box(frame,0,-1.032,.24,4.076,.006,.006,brass,.002);
    } else if(i===3) {
      windowFrame(frame,outside,circle(.776),.135,porcelain,true);
      glaze(frame,circle(.776),1.552,1.552,"travel");
      ring(frame,0,0,.153,.789,.06,bronze);
      ring(frame,0,0,.186,.802,.034,oak);
      for(let j=0;j<20;j++){
        const a=j*tau/20;
        cyl(frame,.8*Math.cos(a),.8*Math.sin(a),.22,.015,.009,nickel,8).rotation.x=pi/2;
      }
      ring(frame,0,0,.177,.734,.023,brass);
    } else box(hull,0,1.625,.062,6.8,3.25,.134,porcelain);
    if(i===2) k.footprint(hull,.024,1.833,.132,3.6,1.78,.41,true);
    if(i===3) k.footprint(hull,-1.56,1.659,.149,1.41,1.98,.32,true);
    box(hull,0,.092,.178,6.79,.185,.132,oak,.017);
    box(hull,0,.029,.231,6.79,.058,.038,bead,.007);
    box(hull,0,.185,.178,6.79,.012,.137,brass);
    box(hull,0,3.117,.15,6.77,.184,.17,trim,.025);
    box(hull,0,3.189,.2,6.77,.057,.122,trim,.012);
    box(hull,0,3.151,.23,6.77,.016,.044,brass,.004);
    box(hull,0,3.074,.22,6.77,.026,.064,oak,.006);
    box(hull,0,3.04,.217,6.77,.025,.11,warm,.01);
    for(const sign of [-1,1]) {
      // Light oak fluting over a continuous warm-white core.
      const column=group(hull,sign*3.16,0,.177);
      cyl(column,0,1.61,0,.138,3.21,trim,24);
      for(let j=0;j<14;j++){
        const a=j*pi/13;
        cyl(column,.135*Math.cos(a),1.61,.135*Math.sin(a),.015,2.76,oak,8);
      }
      for(const y of [.23,3.005]) {
        cyl(column,0,y,0,.16,.075,bronze,24);
        for(const dy of [-.033,.033])cyl(column,0,y+dy,0,.165,.018,brass,24);
      }
      const lamp=group(hull,sign*2.77,1.81,.167);
      box(lamp,0,0,0,.131,.32,.11,bronze,.049);
      plane(hull,sign*2.77,1.81,.155,.59,1.49,halo).raycast=()=>{};
      cyl(lamp,0,0,.082,.059,.58,linen,24);
      for(const y of [-.292,.292]){
        cyl(lamp,0,y,.082,.069,.045,bronze);
        cyl(lamp,0,y*.91,.082,.064,.012,brass);
      }
    }
    batch(hull);
  }
  await yieldIfBusy();
  batch(roof);batch(floor);
  // Keep the texture and wear of the plaster as the reflected sky cools.
  const midnight=new T.Color(0x627fb4);
  function tintWalls(night) {
    porcelain.color.setHex(0xffffff).lerp(midnight,night);
    ceiling.color.copy(porcelain.color);
  }
  return {sides,roof,floor,tintWalls,windows};
}
