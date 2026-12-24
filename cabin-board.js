import { brand, assets } from './profile.js';
import * as T from './vendor/three.module.js';
import {buildSideboard,paperStock} from './cabin-library.js';

function cork(ctx,w,h) {
  const light=ctx.createRadialGradient(w/2,0,15,w/2,0,w*.6);
  light.addColorStop(0,'#b5a48e');
  light.addColorStop(.5,'#a18b73');
  light.addColorStop(1,'#85715f');
  ctx.fillStyle=light; ctx.fillRect(0,0,w,h);
  let seed=79;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(const color of ['#523c302b','#f8e7cc2c','#39291922','#ead9b924']) {
    ctx.fillStyle=color;
    for(let i=0;i<11500;i++) ctx.fillRect(rand()*w,rand()*h,rand()*4,rand()*3);
  }
  ctx.strokeStyle='#564639';ctx.shadowBlur=22;ctx.shadowColor='#31251d94';ctx.lineWidth=28;
  ctx.strokeRect(-10,-10,w+20,h+20);
}

function lines(ctx,text,x,y,w,limit) {
  const chars=Array.from(text);
  let line='';
  for(let i=0;i<chars.length;i++) {
    const c=chars[i];
    if(c==='\n'||ctx.measureText(line+c).width>w) {
      if(--limit===0) {ctx.fillText(line+'…',x,y,w);return;}
      ctx.fillText(line,x,y,w);
      y+=47;
      line='';
    }
    if(c!=='\n') line+=c;
  }
  ctx.fillText(line,x,y,w);
}

// Only the six live print surfaces change when a visitor leaves a message.
// Keep the camera, pins and the rest of the room intact during a refresh.
export function buildBoard(parent,k,zh,invalidate,mount,signal) {
  const {group,box,cyl,ball,wire,plane,mat,glow,texture,shadow,hit,walnut,vintageOak:oak}=k;
  const bench=group(parent);
  const {linen,brass}=buildSideboard(bench,k,4.58,.864,1.088);
  const bronze=mat(0x947451,.47,.35), ink=mat(0x302c28,.44,.19);
  const ivory=mat(0xf0e7d6,.82), steel=mat(0x827e77,.48,.35),pewter=mat(0x88857f,.55,.28);
  const umber=mat(0x76503d),ochre=mat(0xb49768);
  const pins=[bronze,ink,brass,steel];
  const pigments=[umber,ink,ochre,pewter];
  const board=hit(group(mount),'wall');
  const litho=map=>new T.MeshStandardMaterial({map,roughness:.86});
  function load(src,paint) {
    const image=new Image();
    image.addEventListener('load',()=>{paint(image);invalidate();},{once:true,signal});
    image.src=src;
  }
  function print(p,x,y,z,w,h,tw,th,draw) {
    const map=texture(tw,th,draw);
    plane(p,x,y,z,w,h,litho(map));
    return map;
  }
  function facing(p,x,y,z,r,d,m) {
    const mesh=cyl(p,x,y,z,r,d,m);
    mesh.rotation.x=Math.PI/2;
    return mesh;
  }
  function pin(p,x,y,z,m) {
    facing(p,x,y,z,.016,.021,brass);
    ball(p,x,y,z+.026,.024,.024,.026,m);
  }

  // An oak surround and a slim enamel picture light.
  box(board,0,1.88,.21,3.49,1.68,.145,walnut,.032);
  box(board,0,1.88,.294,3.51,1.7,.086,oak,.023);
  print(board,0,1.88,.338,3.36,1.55,1024,512,cork);
  for(const s of [-1,1]) {
    const x=s*.73;
    facing(board,x,2.846,.18,.056,.062,brass);
    facing(board,x,2.846,.327,.014,.267,brass);
    box(board,s*1.02,2.85,.475,.036,.085,.126,brass,.017);
  }
  box(board,0,2.85,.475,2.024,.081,.126,ink,.028);
  box(board,0,2.813,.475,1.986,.021,.107,glow(0xffeed4,1.12),.009);

  // Instant prints on the side margins leave a clear area for real notes.
  function photo(name,x,y,rotation,caption,art=false) {
    const p=group(board,x,y,.351);
    p.rotation.z=rotation;
    box(p,.007,-.013,-.009,.414,.444,.005,bronze);
    box(p,0,0,0,.416,.445,.011,ivory);
    const map=print(p,0,0,.006,.415,.444,384,408,ctx=>{
      paperStock(ctx,384,408,'#eee5d3');
      ctx.fillStyle='#443d35';ctx.textAlign='center';
      ctx.font='italic 29px Georgia,serif';
      ctx.fillText(caption,192,384,348);
    });
    const source=art?'assets/'+name+'.webp':assets[name];
    if (!source) return;
    load(source,image=>{
      const ctx=map.image.getContext('2d');
      const ratio=(art?Math.min:Math.max)(348/image.width,326/image.height);
      const w=image.width*ratio,h=image.height*ratio;
      ctx.save();ctx.beginPath();ctx.rect(18,18,348,326);ctx.clip();
      ctx.drawImage(image,192-w/2,181-h/2,w,h);
      if(!art) {
        const fade=ctx.createRadialGradient(192,181,110,192,181,241);
        fade.addColorStop(0,'#eee6d31c');fade.addColorStop(1,'#2e211773');
        ctx.fillStyle=fade;ctx.fillRect(18,18,348,326);
      }
      ctx.restore();
      map.needsUpdate=true;
    });
    pin(p,0,.20,.013,art?pins[0]:pins[1]);
  }
  photo('journal-siamese',-1.345,2.312,.116,zh?'小小探险家':'Little explorer',true);
  photo('music',-1.35,1.755,-.077,zh?'声音实验室':'Sound Lab');
  photo('library',1.348,2.305,-.139,zh?'阅读角':'Library');
  photo('journal-flower',1.35,1.741,.103,zh?'压花':'Pressed daisy',true);
  // Black enamel keeps the invitation legible in warm light.
  box(board,0,1.235,.357,.878,.174,.038,brass,.013);
  print(board,0,1.235,.377,.85,.147,640,112,ctx=>{
    const enamel=ctx.createLinearGradient(0,0,0,112);
    enamel.addColorStop(0,'#57504a');enamel.addColorStop(.13,'#37332f');enamel.addColorStop(1,'#292621');
    ctx.fillStyle=enamel;ctx.fillRect(0,0,640,112);
    ctx.strokeStyle='#a08b68';ctx.lineWidth=2;ctx.strokeRect(7,7,626,98);
    ctx.fillStyle='#f4e5c8';ctx.textAlign='center';
    ctx.font='bold 65px Georgia,serif';
    ctx.fillText(zh?'写 张 留 言':'Leave a note',320,78,490);
    for(const x of [35,605]) {
      ctx.fillStyle='#c9ad7e';ctx.beginPath();ctx.arc(x,56,9,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle='#4e3d2f';ctx.lineWidth=3;
      ctx.beginPath();ctx.moveTo(x-5,51);ctx.lineTo(x+5,61);ctx.stroke();
    }
  });

  const dynamic=group(mount);
  dynamic.userData.dynamic=true;
  const invite=hit(group(dynamic,0,2,.355),'wall');
  invite.rotation.z=.045;
  box(invite,0,0,0,1.22,.711,.018,ivory,.007);
  print(invite,0,0,.01,1.22,.71,860,500,(ctx,w,h)=>{
    paperStock(ctx,w,h,'#f3e9d7');
    ctx.strokeStyle='#ad997b';ctx.lineWidth=2;ctx.strokeRect(21,20,w-42,h-40);
    ctx.fillStyle='#493626';ctx.textAlign='center';
    ctx.font='bold italic 72px Georgia,serif';ctx.fillText(zh?'给下一位访客':'To the next visitor',430,167,750);
    ctx.fillStyle='#3b3530';ctx.font='49px Georgia,serif';
    if(zh) ctx.fillText('留下一句话、一张照片，或一枚贴纸。',430,277,730);
    else {ctx.fillText('Leave a few words, a picture',430,255);ctx.fillText('or a sticker.',430,312);}
    ctx.font='italic 48px Georgia,serif';ctx.fillText('— '+brand('name',zh),635,414);
  });
  pin(invite,0,.32,.018,pins[0]);

  const notes=Array.from({length:6},(_,i)=>{
    const p=hit(group(dynamic,[0,-.72,.72][i%3],i<3?2.28:1.745,.35),'note'+i);
    p.rotation.z=[-.052,.071,-.092,.044,-.096,.08][i];
    box(p,0,0,0,.564,.42,.011,ivory);
    const map=print(p,0,0,.006,.564,.42,512,384,()=>{});
    pin(p,0,.184,.012,pins[i%4]);
    const ctx=map.image.getContext('2d');
    let current;
    return note=>{
      p.visible=!!note;
      if(note===current) return;
      current=note;
      if(!note) return;
      const photo=note.photo?.startsWith('data:image/jpeg;base64,') && note.photo;
      const sticker=/^assets\/journal-(siamese|camera|music|flower|book|pc)\.webp$/.test(note.sticker) && note.sticker;
      paperStock(ctx,512,384,['#f3ead7','#e2ddd3','#e7d7c4'][i%3]);
      ctx.textAlign='left';ctx.fillStyle='#302e2b';ctx.font='36px Georgia,serif';
      if(note.text) lines(ctx,note.text,25,89,(photo||sticker)?218:460,5);
      ctx.textAlign='right';ctx.fillStyle='#6a513c';ctx.font='italic 29px Georgia,serif';
      ctx.fillText('— '+(note.author||(zh?'访客':'Guest')),484,352,456);
      function draw(image,x,y,max) {
        if(note!==current) return;
        const size=max/Math.max(image.width,image.height);
        const w=image.width*size,h=image.height*size;
        ctx.drawImage(image,x-w/2,y-h/2,w,h);map.needsUpdate=true;
      }
      const size=note.text?220:280, center=note.text?372:256;
      // The cached sticker can finish before the photo. Keep it on top.
      let decal;
      const overlay=()=>draw(decal,photo?438:center,photo?273:175,photo?100:size);
      if(photo) load(photo,img=>{
        draw(img,center,175,size);
        if(decal) overlay();
      });
      if(sticker) load(sticker,img=>{decal=img;overlay();});
      map.needsUpdate=true;
    };
  });
  function update(entries=[]) {
    invite.visible=!entries.length;
    notes.forEach((set,i)=>set(entries[i]));
  }
  update();

  // The four chapter objects share the counter, clear of the guest pins.
  // A leather journal on a sloping walnut rest. The pen and both covers
  // share one hit target, including from the back in the room overview.
  const stand=hit(group(bench,-1.743,.864,.715),'write');
  stand.rotation.y=.306;
  k.footprint(stand,0,.002,0,.57,.405,.7);
  box(stand,0,.024,0,.552,.048,.38,walnut,.012);
  box(stand,0,.061,.168,.526,.043,.032,oak,.006);
  box(stand,0,.076,.186,.506,.007,.006,brass);
  box(stand,0,.189,-.124,.154,.303,.036,oak,.008).rotation.x=.31;
  const journal=group(stand,0,.36,-.01);
  journal.rotation.x=-.28;
  const cover=k.suede(0x633c2d);
  box(journal,0,0,0,.436,.591,.072,ivory,.006);
  for(const z of [-.047,.047])box(journal,0,0,z,.465,.616,.024,cover,.01);
  cyl(journal,-.211,0,0,.06,.616,cover,20).scale.x=.59;
  for(const y of [-.247,-.215,.215,.247])
    cyl(journal,-.211,y,0,.062,.009,brass,20).scale.x=.59;
  k.stitch(journal,[[-.176,-.284,.06],[.211,-.284,.06],[.211,.284,.06],[-.176,.284,.06],[-.176,-.284,.06]]);
  box(journal,.081,.312,0,.038,.055,.004,mat(0x73553e),.001);
  print(journal,-.021,.094,.061,.253,.219,320,276,(ctx,w,h)=>{
    paperStock(ctx,w,h,'#e3d1ae');
    ctx.strokeStyle='#866d4c';ctx.lineWidth=5;ctx.strokeRect(10,10,w-20,h-20);
    k.emblem(ctx,'write',160,92,130);
    ctx.fillStyle='#432e26';ctx.font='bold 68px Georgia,serif';ctx.textAlign='center';
    ctx.fillText(zh?'写作':'WRITE',160,231,268);
  });
  // Fountain pen with a tapered nib, two cap bands and a brass pocket clip.
  const pen=group(journal,.168,0,.086);
  const lacquer=mat(0x22211f,.38,.24);
  cyl(pen,0,-.054,0,.018,.252,lacquer,12,.023);
  cyl(pen,0,-.218,0,.001,.076,brass,12,.017);
  cyl(pen,0,.16,0,.026,.187,lacquer);
  for(const y of [-.172,.071,.089,.237])cyl(pen,0,y,0,y<0?.02:.027,.011,brass);
  box(pen,0,.18,.027,.011,.118,.009,brass,.004);
  box(pen,0,-.204,.012,.003,.042,.002,ink).rotation.x=.2;

  // Paper tabs, folded envelopes and stamped brass card holder.
  const tray=hit(group(bench,-.946,.864,.661),'create');
  tray.rotation.y=-.055;
  k.footprint(tray,0,.002,0,.706,.49,.62);
  box(tray,0,.15,0,.653,.30,.433,pewter,.02);
  box(tray,0,.27,0,.668,.046,.454,pewter,.009);
  box(tray,0,.302,0,.628,.006,.399,steel);
  box(tray,0,.159,.221,.456,.128,.017,brass,.006);
  print(tray,0,.159,.231,.394,.09,490,112,(ctx,w,h)=>{
    paperStock(ctx,w,h,'#e8d9bc');
    ctx.fillStyle='#383226';ctx.font='bold 79px monospace';ctx.textAlign='center';
    k.emblem(ctx,'create',63,56,101);
    ctx.fillText(zh?'创造':'CREATE',294,83,345);
  });
  for (const x of [-.211,.211]) facing(tray,x,.16,.23,.007,.005,bronze);
  for(let i=0;i<5;i++) {
    const file=group(tray,.01*Math.sin(i),.37-.019*i,.077*(i-2));
    file.rotation.z=.03*Math.sin(i);
    const card=i%2?ivory:linen;
    box(file,0,0,0,.54,.194,.026,card,.005);
    box(file,-.17+(i%3)*.167,.11,0,.151,.049,.017,pigments[i%4],.006);
    box(file,-.17+(i%3)*.167,.11,.009,.108,.018,.003,card);
  }

  // A coiled, ribbed yoga mat, leather carry straps and metal buckles.
  const roll=hit(group(bench,.976,1.063,.689),'practice');
  roll.rotation.y=.405;
  const seam=mat(0x315d62,.94,0),leather=k.suede(0x946847);
  // Staggered grip dimples run around the roll. Use one continuous surface
  // so the narrow ribs and small pores resolve to a matte finish at distance.
  const grip=texture(640,496,(ctx,w,h)=>{
    const tile=document.createElement('canvas');
    tile.width=4;tile.height=16;
    const dot=tile.getContext('2d');
    dot.fillStyle='#558488';dot.fillRect(0,0,4,16);
    for(let y=0;y<16;y+=4) {
      const x0=(y/4%2)*2;
      dot.fillStyle='#183f4557';dot.fillRect(x0,y,2,1.8);
      dot.fillStyle='#c0d8d43d';dot.fillRect(x0,y+2,2,1);
    }
    dot.fillStyle='#1532374d';dot.fillRect(0,0,4,1);
    dot.fillStyle='#abcac529';dot.fillRect(0,1,4,1);
    ctx.fillStyle=ctx.createPattern(tile,'repeat');ctx.fillRect(0,0,w,h);
    // A little compression where the two leather straps meet the foam.
    for(const t of [.193,.807]){
      const shade=ctx.createLinearGradient(0,h*(t-.066),0,h*(t+.066));
      shade.addColorStop(0,'#0c262900');shade.addColorStop(.5,'#0c2629d9');shade.addColorStop(1,'#0c262900');
      ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
    }
  });
  const rubber=new T.MeshStandardMaterial({map:grip,bumpMap:grip,bumpScale:.0015,roughness:.98});
  const along=(x,r,d,m)=>{cyl(roll,x,0,0,r,d,m,36).rotation.z=Math.PI/2;};
  shadow(roll,0,-.196,0,1.29,.493);
  along(0,.187,.914,rubber);
  const coil=texture(336,336,(ctx,w,h)=>{
    const foam=ctx.createRadialGradient(168,168,20,168,168,168);
    foam.addColorStop(0,'#405f62');foam.addColorStop(.43,'#71999a');foam.addColorStop(.95,'#678a8d');foam.addColorStop(1,'#426366');
    ctx.fillStyle=foam;ctx.fillRect(0,0,w,h);
    let seed=193;
    const rand=()=>(seed=seed*16807%2147483647)/2147483647;
    ctx.fillStyle='#183f4545';
    for(let i=0;i<4600;i++)ctx.fillRect(rand()*w,rand()*h,1.5,1.4);
    ctx.beginPath();
    for(let a=0;a<12*Math.PI;a+=.07) {
      const r=19+a*4.13;
      ctx.lineTo(168+r*Math.cos(a),168+r*Math.sin(a));
    }
    for(const [width,color] of [[11,'#c5dfd554'],[8,'#25494ed9'],[4,'#0f3035']]){
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
    }
    ctx.fillStyle='#102e32';ctx.beginPath();ctx.arc(168,168,22,0,Math.PI*2);ctx.fill();
  });
  const ends=litho(coil);
  ends.roughness=.98;
  for (const s of [-1,1]) {
    const cut=new T.Mesh(new T.CircleGeometry(.186,36),ends);
    cut.position.x=s*.46;cut.rotation.y=s*Math.PI/2;roll.add(cut);
    along(s*.455,.19,.007,seam);
    along(s*.281,.199,.079,leather);
    for(const side of [-1,1])along(s*.281+side*.032,.2,.005,bronze);
    box(roll,s*.281,.041,.198,.102,.083,.016,brass,.006);
    box(roll,s*.281,.041,.207,.066,.052,.009,leather,.002);
    facing(roll,s*.281,.041,.211,.009,.006,brass);
  }
  wire(roll,[[-.28,.175,.05],[-.199,.301,.05],[0,.337,.05],[.199,.301,.05],[.28,.175,.05]],.016,leather);
  // Follow the roll with the stitched patch, including when viewed edge-on.
  const cloth=texture(192,192,(ctx,w,h)=>{
    ctx.translate(0,h);ctx.rotate(-Math.PI/2);
    ctx.fillStyle='#e8ddc7';ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#6b523b';ctx.lineWidth=2;ctx.setLineDash([6,5]);ctx.strokeRect(6,6,w-12,h-12);
    k.emblem(ctx,'practice',96,96,159);
  });
  const patch=new T.Mesh(new T.CylinderGeometry(.19,.19,.175,12,1,true,-.66,.92),litho(cloth));
  patch.rotation.z=-Math.PI/2;roll.add(patch);

  // Glazed brush pot and the artist's oval mixing palette.
  const cup=hit(group(bench,1.807,.864,.604),'art');
  shadow(cup,0,.002,0,.56,.53);
  cyl(cup,0,.172,0,.133,.344,ivory,32,.161);
  cyl(cup,0,.346,0,.146,.004,ink,32);
  for(const y of [.044,.078,.307,.343])cyl(cup,0,y,0,.138+.078*y,.012,steel,32);
  const glaze=litho(texture(192,192,ctx=>k.emblem(ctx,'art',96,96,186)));
  glaze.alphaTest=.4;
  const camera=new T.Mesh(new T.CylinderGeometry(.158,.142,.19,14,1,true,-.72,1.32),glaze);
  camera.position.y=.19;cup.add(camera);
  for(let i=0;i<5;i++) {
    const brush=group(cup,(i-2)*.032,.247,.069*Math.sin(i*4));
    brush.rotation.x=Math.cos(i*3)*.205;brush.rotation.z=(2-i)*.173;
    const h=.215+.051*Math.sin(i*4), r=i%2?.029:.023;
    cyl(brush,0,h/2,0,.012,h,[walnut,oak,ink,steel,bronze][i],9,.017);
    cyl(brush,0,h+.042,0,r*.64,.089,brass,10,r);
    cyl(brush,0,h+.086,0,r+.001,.009,bronze,10);
    ball(brush,0,h+.133,0,r,.062,r*.75,oak);
    cyl(brush,0,h+.183,0,r*.9,.068,pigments[i%4],10,.003);
  }
  const palette=group(cup,-.096,.023,.299);
  palette.rotation.y=-.26;
  shadow(palette,0,-.02,0,.711,.371);
  cyl(palette,0,0,0,.171,.031,walnut,32).scale.x=1.74;
  cyl(palette,-.146,.016,-.008,.041,.003,ink,20);
  for (let i=0;i<7;i++) {
    const a=2.08-i*.673;
    ball(palette,.223*Math.cos(a),.021,.117*Math.sin(a),.043,.018,.031,[umber,ivory,bronze,pewter,ink,linen,ochre][i]);
  }

  // A trailing plant wraps past the front edge of its little wall shelf.
  const plant=group(mount,2.06,2.191,.394);
  box(plant,0,-.031,0,.533,.062,.486,oak,.012);
  for(const x of [-.175,.175]) {
    box(plant,x,-.184,-.215,.039,.304,.043,bronze);
    box(plant,x,-.184,-.053,.032,.036,.433,brass).rotation.x=-.705;
  }
  cyl(plant,0,.126,0,.125,.252,linen,32,.179);
  cyl(plant,0,.252,0,.182,.044,linen,32);
  cyl(plant,0,.275,0,.168,.009,bronze,32);
  const greens=[0x73936b,0x527764,0xa0b382];
  for(let i=0;i<5;i++) {
    const angle=i*2.4,reach=.225+.06*Math.cos(i*4);
    const x=Math.sin(angle)*reach,z=Math.cos(angle)*reach+.094;
    const height=.604+.098*Math.sin(i), length=.232+.19*i;
    const vine=new T.CatmullRomCurve3([
      new T.Vector3(0,.27,0),new T.Vector3(x*.72,height,z*.6),
      new T.Vector3(x,.36,z),new T.Vector3(x*.93,.086-length*.25,z),
      new T.Vector3(x-.096,-length*.78,z+.057),
    ]);
    wire(plant,vine.getPoints(7).map(pt=>pt.toArray()),.008,greens[1]);
    for(let j=1;j<=8;j++) {
      const {x,y,z}=vine.getPoint(j/8);
      const sign=j%2?1:-1;
      const leaf=ball(plant,x+sign*.044,y-.063,z+.03,.063,.116,.019,greens[(i+j)%3]);
      leaf.rotation.set(-.367,Math.sin(i+j)*.75,sign*.724);
    }
  }
  return update;
}
