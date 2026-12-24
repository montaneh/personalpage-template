import { brand } from './profile.js';
import * as T from './vendor/three.module.js';

// Stable wear on the actual contact surfaces, independent of view and zoom.
function flecks(count,seed,place) {
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<count;i++)place(random);
}

function rub(ctx,x,y,r,tint) {
  const wash=ctx.createRadialGradient(x,y,0,x,y,r);
  wash.addColorStop(0,tint);wash.addColorStop(1,tint.slice(0,7)+'00');
  ctx.fillStyle=wash;ctx.fillRect(x-r,y-r,2*r,2*r);
}

// Shell UVs are a front elevation. The dial gets polished by fingers while
// oxidised dust collects underneath the metal rim and around the fasteners.
function cabinet(ctx,w,h) {
  ctx.fillStyle='#f5f2e9';ctx.fillRect(0,0,w,h);
  const edge=ctx.createLinearGradient(0,0,0,h);
  for(const [p,c] of [[0,'#9f825534'],[.03,'#fff7e740'],[.1,'#c4a57018'],[.9,'#8e705132'],[.95,'#f2ebdc11'],[1,'#83684855']])
    edge.addColorStop(p,c);
  ctx.fillStyle=edge;ctx.fillRect(0,0,w,h);
  for(const x of [.039,.961])for(const y of [.055,.945])rub(ctx,x*w,y*h,29,'#5f4323aa');
  rub(ctx,.73*w,.951*h,50,'#fffbeeac');
  rub(ctx,.73*w,.951*h,21,'#694e2eb0');
  rub(ctx,.853*w,.951*h,74,'#78522f48');
  flecks(285,137,rand=>{
    const x=rand()*w,y=rand()*h;
    rub(ctx,x,y,4+rand()*35,rand()<.5?'#5f3a1818':'#fff7eb20');
  });
  flecks(1500,149,rand=>{
    const y=(rand()<.5 ? .023 : .968)*h+(rand()-.5)*17;
    ctx.fillStyle=rand()<.35?'#64472964':'#fff8de86';
    ctx.fillRect(rand()*w,y,rand()**5*10+.5,rand()*1.3+.3);
  });
}

// The lamp's turned lip has lost small slivers of black enamel, with a
// warm undercoat showing through at the rolled edges of the bell.
function blackEnamel(ctx,w,h) {
  const paint=ctx.createLinearGradient(0,0,0,h);
  for(const [p,c] of [[0,'#252321'],[.24,'#373330'],[.53,'#292725'],[.82,'#393630'],[1,'#524537']])
    paint.addColorStop(p,c);
  ctx.fillStyle=paint;ctx.fillRect(0,0,w,h);
  flecks(160,119,rand=>{
    rub(ctx,rand()*w,rand()*h,3+rand()*23,rand()<.5?'#09090431':'#b39d8012');
  });
  flecks(320,164,rand=>{
    const y=(rand()<.22 ? .31 : .8)*h+(rand()-.5)*rand()*16;
    ctx.fillStyle=rand()<.68?'#93755399':'#d9bf8f9c';
    ctx.fillRect(rand()*w,y,rand()**4*12+.5,rand()*1.4+.5);
  });
}

// The same luminosity blend, drafting grid and paper bar as .os-shell.
function phosphor(ctx,w,h,zh,{emblem,wallpaper}) {
  const sky=ctx.createRadialGradient(w*.52,h*.45,0,w*.52,h*.45,w*.61);
  sky.addColorStop(0,'#deeaf4');
  sky.addColorStop(1,'#a9c8ea');
  ctx.fillStyle=sky;
  ctx.fillRect(0,0,w,h);
  if(wallpaper) {
    ctx.save();
    const blue=getComputedStyle(document.documentElement).getPropertyValue('--sky-blue').trim();
    ctx.fillStyle=blue ? 'rgb('+blue+')' : '#80a4ca';
    ctx.fillRect(0,0,w,h);
    ctx.globalCompositeOperation='luminosity';
    ctx.drawImage(wallpaper,0,0,w,h);
    ctx.restore();
  }
  ctx.globalAlpha=.18;
  ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
  ctx.globalAlpha=1;
  ctx.fillStyle='#35497018';
  for(let x=w/2%88;x<w;x+=88)ctx.fillRect(x,0,1,h);
  for(let y=h/2%88;y<h;y+=88)ctx.fillRect(0,y,w,1);
  ctx.strokeStyle='#425b7a4d';
  for(const [rx,ry,angle] of [[465,106,-23],[449,168,11]]){
    ctx.beginPath();ctx.ellipse(w*.53,h*.5,rx,ry,angle*Math.PI/180,0,Math.PI*2);ctx.stroke();
  }
  for (let i=0;i<260;i++) {
    ctx.fillStyle=i%6?'#ffffff9c':'#fffef7';
    const s=i%6?1.6:3;
    ctx.fillRect( (i*293)%w, (i*i*31+i*47)%(h*.71),s,s );
  }
  const start=.72, rows=17;
  for (let i=0;i<rows;i++) {
    ctx.beginPath(); ctx.moveTo(0,h);
    for (let x=0;x<=w;x+=2) {
      const t = 12*x/w + i*.16;
      const drift = .064*Math.sin(t*.64-.15*i);
      const y = start + (1-start)*i/(rows-1) + drift + .021*Math.cos(t*1.6) + .015*Math.sin(t*3.4);
      ctx.lineTo(x,h*y);
    }
    ctx.lineTo(w,h);
    ctx.fillStyle='#c3def3'; ctx.fill();
    ctx.strokeStyle=(i===0?'#193f63':'#425b7aa1');
    ctx.lineWidth=1.75;ctx.stroke();
  }
  ctx.fillStyle='#fffef7';ctx.fillRect(0,0,w,96);
  ctx.fillStyle='#132339'; ctx.font='bold 26px monospace';
  ctx.fillText('02 / EXPLORE',62,72);ctx.fillText('• ONLINE',w-185,72);
  ctx.strokeStyle='#273648'; ctx.beginPath();ctx.moveTo(0,96);ctx.lineTo(w,96);ctx.stroke();
  ctx.textAlign='center';
  ctx.fillStyle='#132339';ctx.shadowBlur=12;ctx.shadowColor='#fffef7';
  ctx.font='bold 112px monospace';ctx.fillText(brand('osTitle',zh),w/2,h*.43);
  ctx.shadowBlur=0;
  ctx.fillStyle='#193f63';ctx.font='bold 62px monospace';ctx.fillText(zh?'[ 探索 ]':'[ EXPLORE ]',w/2,h*.58);
  emblem(ctx,'now',w*.82,h*.72,156);
  const gleam = ctx.createRadialGradient(w*.2,h*.06,0,w*.2,h*.06,.34*w);
  gleam.addColorStop(0,'#fffef71f');gleam.addColorStop(1,'#ffffff00');
  ctx.fillStyle=gleam;ctx.fillRect(0,0,w,h);
  // Rounded phosphor falloff at the edge of the tube, streak of window light.
  ctx.save();
  ctx.scale(w,h);
  const fade=ctx.createRadialGradient(.5,.49,.26,.5,.49,.65);
  fade.addColorStop(0,'#13233900');fade.addColorStop(.64,'#13233912');fade.addColorStop(1,'#132339ba');
  ctx.fillStyle=fade;ctx.fillRect(0,0,1,1);
  const reflection=ctx.createLinearGradient(.08,0,.45,.24);
  reflection.addColorStop(0,'#fffef705');reflection.addColorStop(.16,'#fffef725');
  reflection.addColorStop(.19,'#fffef70b');reflection.addColorStop(1,'#fffef700');
  ctx.fillStyle=reflection;ctx.fillRect(0,0,1,1);ctx.restore();
  ctx.fillStyle='#13233925';
  for(let y=0;y<h;y+=4)ctx.fillRect(0,y,w,1);
}

// Loft rounded rings along Z from the back to the lip of the CRT, narrowing
// into a deep reveal. A separate domed mesh carries the actual display.
function shell(parent, profiles, material, cap=false) {
  const vertices=[], uv=[], indices=[];
  const width=Math.max(...profiles.map(row=>row[0]));
  const height=Math.max(...profiles.map(row=>row[1]));
  for (const [w,h,r,z] of profiles) {
    for (let corner=0;corner<4;corner++) {
      const cx = (corner===0||corner===3?1:-1)*(w/2-r);
      const cy = (corner<2?1:-1)*(h/2-r);
      for (let i=0;i<=8;i++) {
        const a=(corner+i/8)*Math.PI*.5;
        const x = cx+r*Math.cos(a), y = cy+r*Math.sin(a);
        vertices.push(x,y,z);
        uv.push(.5+x/width,.5+y/height);
      }
    }
  }
  const stride=36;
  for (let i=0;i<(profiles.length-1)*stride;i++) {
    const next=i%stride===stride-1?i-stride+1:i+1;
    indices.push(i,next,i+stride,next,next+stride,i+stride);
  }
  const last=(profiles.length-1)*stride;
  for(let i=1;i<stride-1;i++) {
    if (cap==='front') indices.push(last,last+i,last+i+1);
    else if(cap==='back') indices.push(0,i+1,i);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();
  const mesh=new T.Mesh(g,material);
  parent.add(mesh);
  return mesh;
}

function paper(ctx,w,h) {
  const wash=ctx.createLinearGradient(0,0,w,0);
  for (const [x,c] of [[0,'#d7bb91'],[.22,'#f8efd9'],[.47,'#e7d5b9'],[.5,'#8c765e'],[.54,'#e8d6b9'],[.82,'#f8efd9'],[1,'#d7bb91']])
    wash.addColorStop(x,c);
  ctx.fillStyle=wash;ctx.fillRect(0,0,w,h);
  // A few spots of foxing along the fore-edge of the old rag paper.
  flecks(180,829,rand=>{
    const edge=rand()**4*.5;
    const x=w*(rand()<.5 ? edge : 1-edge);
    rub(ctx,x,rand()*h,1+rand()**3*8,'#97632e38');
  });
  rub(ctx,w*.96,h*.88,110,'#a8754241');
  ctx.strokeStyle='#74695860';
  for (let i=0;i<18;i++) {
    ctx.beginPath();ctx.moveTo(0,30+i*26);ctx.lineTo(w,30+i*26);ctx.stroke();
  }
  ctx.fillStyle='#554536';ctx.font='italic bold 33px serif';ctx.fillText('Field notes',38,64);
  ctx.strokeStyle='#8f79577a';ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(405,228);ctx.lineTo(741,228);ctx.moveTo(573,60);ctx.lineTo(573,396);
  for(let i=-8;i<=8;i++){
    const tick=i%4 ? 3 : 6;
    ctx.moveTo(573+i*20,228-tick);ctx.lineTo(573+i*20,228+tick);
    ctx.moveTo(573-tick,228+i*20);ctx.lineTo(573+tick,228+i*20);
  }
  ctx.stroke();
  ctx.strokeStyle='#5b5147'; ctx.lineWidth=2.4;
  for (let i=0;i<7;i++) {
    ctx.beginPath();
    for(let x=0;x<292;x++)ctx.lineTo(36+x,113+i*47+Math.sin(.086*x+i*.8)*12+Math.cos(.239*x)*4);
    ctx.stroke();
  }
  for(let i=0;i<5;i++){
    ctx.beginPath();ctx.ellipse(573,228,151,58,i*.63,0,Math.PI*2);ctx.stroke();
  }
  ctx.fillStyle='#865538';ctx.beginPath();ctx.arc(573,228,13,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#614c3d';ctx.font='italic 23px serif';ctx.fillText('II.  Resonance',474,442);
}

export function deskFinishes(k) {
  const {mat,box,oak}=k;
  return {
    board:box,oak,
    ivory:mat(0xeadfca,.52,.04),cream:mat(0xf4e9d3,.43,.03),putty:mat(0xb5a58f,.61,.02),
    sage:mat(0x9a8e7b,.48,.07),spruce:mat(0x433a32,.51,.08),ink:mat(0x272523,.55,.08),
    brass:mat(0xb29567,.46,.39),bronze:mat(0x80684d,.51,.31),silver:mat(0xc4bdb0,.44,.36),
    clay:mat(0x875539,.47,.07)
  };
}

export function buildDesk(parent,k,zh) {
  const {group,box,cyl,wire,ring,plane,mat,glow,texture,shadow,hit}=k;
  const {board,oak,ivory,cream,putty,sage,spruce,ink,brass,bronze,silver,clay}=deskFinishes(k);
  const alloy=mat(0x736d64,.52,.28),leather=k.suede(0x603c29),amber=glow(0xe5b776);
  const print=(w,h,draw,lit=false)=>{
    const map=texture(w,h,draw);
    return lit ? new T.MeshBasicMaterial({map,toneMapped:false}) : new T.MeshStandardMaterial({map,roughness:.76});
  };
  const object=(action,x,y,z,yaw=0)=>{
    const obj=group(parent,x,y,z);
    obj.rotation.y=yaw;
    hit(obj,action);
    return obj;
  };
  const knob=(p,x,y,z,r,d,m)=> {
    const mesh=cyl(p,x,y,z,r,d,m);
    mesh.rotation.x=Math.PI/2;
    return mesh;
  };
  const post=(p,start,stop,r,m)=>{
    const a = new T.Vector3(...start), b=new T.Vector3(...stop);
    const center=a.clone().lerp(b,.5);
    const mesh=cyl(p,center.x,center.y,center.z,r,a.distanceTo(b),m,12);
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.sub(a).normalize());
    return mesh;
  };

  // Countersunk steel slotted screws and their recessed washers.
  function screw(p,x,y,z,r,angle) {
    knob(p,x,y,z,r*1.26,.004,ink);
    knob(p,x,y,z+.003,r,.005,alloy);
    box(p,x,y,z+.006,1.64*r,.21*r,.001,ink).rotation.z=angle;
  }

  // Bullnose edge with brass stringing above an oak lip.
  board(parent,0,.762,.81,3.96,.116,1.14,oak,.028);
  board(parent,0,.754,1.38,3.91,.047,.02,oak,.009);
  board(parent,0,.717,1.369,3.897,.017,.023,oak,.006);
  box(parent,0,.763,1.39,3.872,.004,.002,brass);
  box(parent,0,.74,1.39,3.872,.003,.002,bronze);
  for(const s of [-1,1]) {
    box(parent,s*1.934,.756,1.378,.066,.085,.029,bronze,.012);
    screw(parent,s*1.934,.757,1.394,.008,.87*s);
  }
  box(parent,0,.496,.339,3.46,.418,.052,oak);
  for(const x of [-1.49,1.49]) {
    k.footprint(parent,x,.006,.889,.94,1.07,.63);
    box(parent,x,.049,.831,.72,.098,.853,spruce,.022);
    box(parent,x,.384,.827,.817,.64,.959,oak,.025);
    for(const y of [.184,.389,.594]) {
      // Recessed drawer bead and aged brass bridge handles.
      box(parent,x,y,1.315,.776,.189,.043,oak,.01);
      box(parent,x,y,1.335,.758,.169,.018,putty,.006);
      box(parent,x,y,1.343,.714,.134,.011,sage,.004);
      box(parent,x,y,1.349,.706,.126,.011,ivory,.004);
      k.footprint(parent,x,y-.009,1.355,.329,.053,.45,true);
      for(const s of [-1,1]) {
        knob(parent,x+s*.129,y+.009,1.359,.032,.009,bronze);
        knob(parent,x+s*.129,y+.009,1.38,.015,.04,brass);
        knob(parent,x+s*.129,y+.009,1.402,.023,.013,brass);
        screw(parent,x+s*.129,y+.009,1.41,.011,5*y+s);
      }
      box(parent,x,y+.009,1.401,.248,.026,.028,brass,.009);
      box(parent,x,y+.009,1.414,.194,.006,.004,bronze,.002);
    }
    for(let i=0;i<7;i++)box(parent,x+Math.sign(x)*.411,.543,.567+i*.059,.006,.162,.023,spruce);
  }

  k.footprint(parent,0,.822,.692,1.24,.65,.64);
  const crt=object('computer',0,1.415,1);
  box(crt,0,-.533,-.305,1.054,.123,.594,putty,.026);
  box(crt,0,-.504,-.302,1.084,.098,.61,ivory,.024);
  box(crt,0,-.45,-.295,.873,.045,.517,ink,.012);
  const caseFinish=ivory.clone();
  caseFinish.map=texture(896,664,cabinet);
  shell(crt,[
    [.832,.675,.056,-.675],[.89,.728,.069,-.639],[1.16,.865,.074,-.266],
    [1.181,.874,.075,-.228],[1.181,.874,.075,-.027],[1.174,.866,.071,-.011],
    [1.158,.85,.069,0],[1.125,.818,.061,.005],[1.072,.741,.067,.005],
    [1.048,.717,.076,.001],[1.016,.685,.084,-.016],[.979,.648,.091,-.046],
  ],caseFinish,'back');
  // Nested metal bezel and gasket follow the continuous radii of the CRT.
  shell(crt,[[1.067,.738,.068,.006],[1.062,.733,.069,.008],
    [1.052,.723,.072,.007],[1.048,.719,.073,.004]],bronze);
  shell(crt,[[1.049,.72,.073,.0045],[1.047,.718,.073,.005],
    [1.04,.711,.075,.002],[1.038,.709,.075,-.004]],brass);
  shell(crt,[[.982,.65,.09,-.047],[.961,.623,.092,-.043],[.946,.611,.09,-.048]],ink);
  const phosphorGlass=print(1024,640,(ctx,w,h)=>phosphor(ctx,w,h,zh,k),true);
  shell(crt,[[.948,.614,.09,-.047],[.917,.59,.088,-.034],[.833,.526,.072,-.025],
    [.691,.431,.067,-.016],[.491,.309,.058,-.009],[.283,.18,.039,-.004]],
    phosphorGlass,'front');
  for(const x of [-.545,.545]) {
    for (const y of [-.389,.389]) screw(crt,x,y,.006,.012,x*7+y*3);
    for (let j=0;j<11;j++)box(crt,Math.sign(x)*.591,.121,-.207+j*.015,.003,.36,.007,ink);
  }
  for(let i=0;i<13;i++){
    const x=-.163+i*.026;
    box(crt,x,-.397,.006,.018,.044,.003,putty,.001);
    box(crt,x,-.396,.008,.012,.04,.003,ink,.001);
  }
  // Factory badge belongs to the monitor. The physical project files
  // live across the room on the gallery counter.
  box(crt,-.342,-.393,.007,.284,.051,.006,brass,.003);
  plane(crt,-.342,-.393,.011,.271,.042,print(434,76,(c,w,h)=>{
    c.fillStyle='#2f2923'; c.fillRect(0,0,w,h);
    c.strokeStyle='#bc9f79';c.lineWidth=3;c.strokeRect(6,6,w-12,h-12);
    c.fillStyle='#e8cba3';c.font='bold 52px monospace';c.fillText('MH · 02',115,56);
    for(const x of [25,w-25]){c.beginPath();c.arc(x,38,7,0,Math.PI*2);c.fill();}
  }));
  const reboot=object('reboot',.424,1.039,1.015);
  box(reboot,0,-.008,-.007,.18,.072,.021,alloy,.005);
  for(const x of [-.049,.049]) {
    box(reboot,x,-.008,0,.069,.062,.026,ink,.004);
    box(reboot,x,-.008,.014,.051,.049,.012,clay,.003);
    box(reboot,x,-.008,.022,.03,.029,.007,amber,.002);
  }
  knob(crt,.268,-.395,.011,.025,.019,alloy);
  knob(crt,.268,-.395,.028,.013,.038,silver);
  knob(crt,.268,-.395,.047,.013,.007,ink);
  box(crt,.268,-.388,.051,.004,.011,.002,cream);
  // The dial has engraved divisions with longer marks at the extremes.
  for(let i=-5;i<=5;i++) {
    const a=i*.431;
    box(crt,.268+.031*Math.sin(a),-.395+.031*Math.cos(a),.012,.003,i%5?.005:.008,.002,alloy).rotation.z=-a;
  }

  // Five staggered rows on their own elevated keybed, plus numeric pad.
  const keyboard=group(crt,0,-.595,.194);
  shadow(keyboard,0,.003,0,1.43,.448,.85);
  box(keyboard,0,.009,0,1.11,.018,.301,alloy,.006);
  box(keyboard,0,.028,0,1.112,.031,.306,ivory,.008);
  box(keyboard,0,.02,.151,1.084,.003,.004,bronze);
  // Taper each keycap into a narrower, worn top. Legends sit just above
  // the key plane so they stay legible right up to the monitor.
  function keycap(x,row,w,finish){
    const key=box(keyboard,x,.059-.001*row,(row-2)*.05,w,.033,.046,finish,.004);
    const attr=key.geometry.attributes.position;
    for(let i=0;i<attr.count;i++){
      const t=.5+attr.getY(i)/.033;
      attr.setX(i,attr.getX(i)*(1-.007*t/w));
      attr.setZ(i,attr.getZ(i)*(1-.164*t));
    }
    key.geometry.computeVertexNormals();
  }
  box(keyboard,-.107,.041,0,.839,.01,.263,ink,.004);
  box(keyboard,.424,.041,0,.173,.01,.263,ink,.004);
  const rows=[
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,2],
    [1.5,1,1,1,1,1,1,1,1,1,1,1,1,1,1.5],
    [1.85,1,1,1,1,1,1,1,1,1,1,1,1,2.15],
    [2.5,1,1,1,1,1,1,1,1,1,1,1,2.5],
    [1.5,1,1.5,6.5,1.5,1,1,1,1]
  ];
  rows.forEach((widths,row)=>{
    let x=-.515;
    for(const [i,length] of widths.entries()){
      const m = !row&&!i||row===2&&length>2 ? clay : length>1&&length<4 ? sage : cream;
      keycap(x+length*.0255,row,length*.051-.004,m);
      x+=length*.051;
    }
    for(let c=0;c<3;c++) keycap(.424+(c-1)*.054,row,.048,row?ivory:putty);
  });

  const legends = new T.MeshBasicMaterial({
    map:texture(1880,440,c=>{
      c.font='bold 30px monospace'; c.textAlign='center';
      const lines=['~1234567890-=+←',' QWERTYUIOP[]| ',' ASDFGHJKL;’↵',' ZXCVBNM,./ ','       ←↓→'];
      for(const [r,widths] of rows.entries()){
        let x=.041;
        for(const [i,key] of widths.entries()){
          const u=(x+.0255*key)*1690, v=61+r*84;
          const letter=lines[r][i]||' ';
          // Frequent keys and the thumb end of the space bar are burnished.
          const worn='AESTNIO↵'.includes(letter);
          if(worn||key>6)rub(c,u+(key>6?98:0),v-10,29,'#fffaf07c');
          c.fillStyle=(!r&&!i||letter==='↵')?'#fff0d3':worn?'#574535c0':'#372c22';
          c.fillText(letter,u,v);
          x+=.051*key;
        }
        c.fillStyle='#372c22';
        for(let j=0;j<3;j++)c.fillText(['-+/','789','456','123','0.='][r][j],(j-1)*91+1658,61+r*84);
      }
    }),transparent:true,depthWrite:false
  });
  const glyphs=plane(keyboard,0,.0744,0,1.112,.262,legends);
  glyphs.rotation.x=-Math.PI/2+.02;

  // A shallow paper arch across each half of the open journal.
  const notes=object('notes',1.126,.82,1.137,-.096);
  shadow(notes,0,.003,0,1.126,.631,.75);
  box(notes,0,.016,0,.839,.028,.427,leather,.01);
  // Bound leather edge, offset folios and a cloth ribbon.
  box(notes,0,.015,.211,.816,.008,.005,k.vintageOak,.002);
  box(notes,-.066,.036,.209,.046,.005,.131,clay,.002).rotation.y=-.161;
  for(const side of [-1,1]){
    for(let n=0;n<3;n++) box(notes,side*.203,.032+.007*n,.202,.385,.002,.005,putty);
  }
  for(const s of [-1,1])box(notes,s*.201,.038,0,.396,.028,.399,ivory,.008);
  const pages=new T.PlaneGeometry(.806,.403,32,1);
  const positions=pages.attributes.position;
  for(let i=0;i<positions.count;i++){
    const x = Math.abs(positions.getX(i))/.403;
    positions.setZ(i,.008+.042*Math.pow(Math.sin(Math.PI*x),.8));
  }
  pages.computeVertexNormals();
  const leaves=new T.Mesh(pages,print(768,480,paper));
  leaves.rotation.x=-Math.PI/2; leaves.position.y=.045; notes.add(leaves);
  post(notes,[.159,.104,-.046],[.43,.097,.076],.012,ink);
  post(notes,[.311,.1,.022],[.43,.097,.076],.015,brass);
  post(notes,[.141,.101,-.055],[.166,.104,-.044],.009,brass);

  // Articulated task lamp, built around a tilted bell and two pin joints.
  const lamp=object('lamp',1.665,.82,.52);
  shadow(lamp,0,.003,0,.643,.546);
  cyl(lamp,0,.027,0,.192,.052,bronze,36);
  cyl(lamp,0,.058,0,.196,.055,ink,36,.165);
  cyl(lamp,0,.095,0,.11,.05,brass,32,.066);
  const shade=group(lamp,-.345,.965,.29);
  shade.rotation.set(-.37,0,-.55,'ZXY');
  const profile=[[.196,0],[.202,.012],[.201,.023],[.191,.052],[.178,.088],
    [.143,.146],[.087,.182],[.054,.195],[.053,.23],[.047,.25],[0,.25]];
  const shadeFinish=ink.clone();
  shadeFinish.map=texture(640,192,blackEnamel);
  shadeFinish.roughness=.48;
  shadeFinish.color.setHex(0xffffff);
  const dome=new T.Mesh(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),40),shadeFinish);
  shade.add(dome);
  cyl(shade,0,.01,0,.202,.02,brass,40);
  ring(shade,0,.039,0,.196,.003,bronze).rotation.x=Math.PI/2;
  ring(shade,0,.196,0,.057,.004,brass).rotation.x=Math.PI/2;
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8;
    box(shade,.053*Math.sin(a),.214,.053*Math.cos(a),.008,.019,.002,ink,.001).rotation.y=a;
  }
  const bulb=cyl(shade,0,-.004,0,.189,.015,new T.MeshBasicMaterial({color:0xfff3bf,toneMapped:false}),40);
  cyl(shade,0,.249,0,.061,.103,brass);
  cyl(shade,0,.299,0,.044,.036,ink);
  const joints=[[0,.179,0],[.218,.731,-.083],
    new T.Vector3(0,.292,0).applyQuaternion(shade.quaternion).add(shade.position).toArray()];
  post(lamp,[0,.09,0],joints[0],.035,alloy);
  for(const [x,y,z] of joints){
    knob(lamp,x,y,z,.057,.108,bronze);
    knob(lamp,x,y,z+.055,.038,.027,brass);
    screw(lamp,x,y,z+.069,.015,.93+y);
  }
  for(let i=0;i<2;i++) {
    const a=joints[i],b=joints[i+1];
    for(const s of [-1,1]){
      const dx=i?.005:.035,dy=i?.036:-.008;
      post(lamp,[a[0]+s*dx,a[1]+s*dy,a[2]],[b[0]+s*dx,b[1]+s*dy,b[2]],.017,brass);
    }
  }
  wire(lamp,[[0,.055,0],[.049,.17,-.037],[.231,.606,-.104],[.203,.735,-.105],[-.059,.89,.035],joints[2]],.009,ink);
  return {bulb,power(on){
    phosphorGlass.color.setHex(on?0xffffff:0x201e1a);
    amber.color.setHex(on?0xe5b776:0x463322);
  }};
}
