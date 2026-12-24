import * as T from './vendor/three.module.js';

// Origins are the support surfaces in library coordinates. Front is +Z.
// A replacement builder may attach an already loaded glTF scene to root.
// Mark moving subtrees dynamic to exclude them from the static mesh batch.
const bases={
  vinyl:[-1.47,1.97,.51,0],
  yoga:[-.24,.018,2.70,0],
  tennis:[-1.52,0,1.30,.38],
  skiing:[-1.94,0,1.45,.7],
  golf:[-2.045,0,1.87,1.18],
  hiking:[1.32,0,1.40,-.38],
};
const pi=Math.PI;

function turntable(root,k,m){
  const {box,cyl,ring,group,wire}=k;
  for(const x of [-.196,.196])for(const z of [-.14,.14])cyl(root,x,.009,z,.023,.018,m.black);
  box(root,0,.044,0,.49,.056,.384,k.walnut,.012);
  box(root,0,.072,0,.476,.008,.37,m.bronze,.004);
  box(root,0,.077,0,.47,.006,.364,m.ink,.003);
  box(root,-.116,.044,.192,.187,.025,.003,m.gold,.002);
  for(let n=0;n<12;n++)box(root,-.192+n*.014,.045,.194,.004,.01,.001,m.black);
  const disc=group(root,-.053,.089,0);
  disc.userData.dynamic=true;
  cyl(disc,0,0,0,.161,.017,m.steel,64);
  cyl(disc,0,.011,0,.154,.006,m.black,64);
  for(const r of [.067,.095,.112,.146]){
    ring(disc,0,.014,0,r,.00065,m.ink).rotation.x=pi/2;
  }
  cyl(disc,0,.015,0,.048,.002,m.red,40);
  box(disc,0,.0165,.022,.051,.001,.01,m.linen);
  cyl(disc,0,.02,0,.005,.009,m.gold);
  cyl(root,.179,.09,-.109,.033,.021,m.steel);
  wire(root,[[.18,.106,-.14],[.18,.106,-.106],[.121,.107,.065],[.069,.104,.093]],.005,m.steel);
  box(root,.07,.102,.092,.046,.014,.022,m.gold,.003).rotation.y=.5;
  cyl(root,.191,.089,.128,.019,.018,m.gold);
  const light=k.ball(root,.164,.044,.193,.008,.008,.003,k.glow(0x543933));
  light.userData.dynamic=true;
  return (angle,on)=>{disc.rotation.y=-angle; light.material=k.glow(on?0xffbc56:0x543933);};
}

function yogaMat(root,k,m){
  const {box,ring}=k;
  box(root,0,.006,0,1.82,.012,.66,k.suede(0x265956),.006);
  const thread=k.mat(0xbba476);
  for(const sign of [-1,1]){
    for(const x of [.813,.84])box(root,sign*x,.0123,0,.005,.0005,.594,thread);
    box(root,0,.0123,sign*.299,1.686,.0005,.004,thread);
    box(root,sign*.36,.0123,0,.29,.0005,.003,thread);
    for(const x of [-.65,.65]) box(root,x,.0124,sign*.145,.11,.0005,.004,thread).rotation.y=sign*.48;
  }
  for(const r of [.077,.081,.122]){
    ring(root,0,.013,0,r,.001,thread).rotation.x=pi/2;
  }
  for(let i=0;i<8;i++) {
    const petal=ring(root,.055*Math.cos(i*pi/4),.013,Math.sin(i*pi/4)*.055,.047,.001,thread);
    petal.rotation.set(-pi/2,0,-i*pi/4);petal.scale.y=.39;
  }
}

function tennis(root,k,m){
  const {box,cyl,ring,wire,group,ball}=k;
  // A low walnut cradle supports the handle and fork.
  for(const sign of [-1,1]){
    box(root,-.012+sign*.052,.012,0,.026,.024,.177,k.walnut,.005);
    cyl(root,-.012+sign*.052,.168,-.029,.009,.302,m.bronze);
    cyl(root,-.012+sign*.052,.323,-.012,.01,.057,m.black).rotation.x=pi/2;
  }
  box(root,-.012,.017,-.029,.11,.025,.032,k.walnut,.004);
  const p=group(root,-.012,.006,.047);
  p.rotation.x=-.15;
  cyl(p,0,.103,0,.017,.206,m.cream);
  cyl(p,0,.009,0,.022,.017,m.red);
  for(let i=0;i<11;i++)ring(p,0,.02+i*.016,0,.017,.001,m.bronze).rotation.set(pi/2,0,.2);
  cyl(p,0,.24,0,.016,.091,m.ink);
  for(const s of [-1,1])wire(p,[[0,.252,0],[s*.029,.329,0],[s*.086,.431,0]],.011,m.ink);
  for(const [r,z,finish] of [[.125,0,m.red],[.118,.007,m.cream],[.132,.006,m.ink]]){
    ring(p,0,.555,z,r,r===.125?.011:.002,finish).scale.y=1.31;
  }
  for(let i=-7;i<=7;i++){
    const a=i/8, span=Math.sqrt(1-a*a);
    box(p,a*.12,.555,0,.0016,.316*span,.0016,m.cream);
    box(p,0,.555+a*.158,.001,.24*span,.0016,.0016,m.cream);
  }
  const tin=group(root,.082,.001,.097);
  cyl(tin,0,.103,0,.038,.206,m.ink);
  for(const y of [.007,.192,.204])cyl(tin,0,y,0,.04,.006,m.gold);
  cyl(tin,0,.118,0,.039,.084,m.cream);
  for(const y of [.103,.119,.135])cyl(tin,0,y,0,.0395,.006,m.red);
  for(const [x,y,z] of [[0,.209,0],[-.083,.034,.04]]){
    ball(tin,x,y,z,.034,.034,.034,k.suede(0xc7bd51));
    ring(tin,x,y,z,.033,.0015,m.cream).rotation.y=.8;
  }
  k.shadow(root,0,.002,.089,.32,.23);
}

function skis(root,k,m){
  const {box,cyl,group,ring,wire}=k;
  box(root,0,.617,-.004,.302,.04,.033,k.walnut,.009);
  for(const sign of [-1,1]){
    box(root,sign*.137,.014,0,.024,.028,.239,k.walnut,.005);
    cyl(root,sign*.137,.326,-.004,.011,.604,m.bronze);
    const ski=group(root,sign*.051,.001,.085);
    ski.rotation.set(-.111,0,-sign*.018);
    // Tapered tip, waist and upturned shovel, with a laminated edge.
    const profile=new T.Shape();
    profile.moveTo(-.051,0);profile.lineTo(.051,0);
    profile.quadraticCurveTo(.023,.76,.057,1.55);
    profile.bezierCurveTo(.066,1.72,-.066,1.72,-.057,1.55);
    profile.quadraticCurveTo(-.023,.76,-.051,0);
    for(const [z,finish] of [[0,m.steel],[.009,m.ink]]){
      const geo=new T.ExtrudeGeometry(profile,{depth:.009,bevelEnabled:false,curveSegments:16});
      const pos=geo.attributes.position;
      for(let i=0;i<pos.count;i++)pos.setZ(i,pos.getZ(i)+z+Math.max(0,pos.getY(i)-1.5)**2*2);
      geo.computeVertexNormals();ski.add(new T.Mesh(geo,finish));
    }
    box(ski,0,.766,.019,.012,1.46,.002,m.linen);
    for(const y of [.19,1.208,1.263,1.318])box(ski,0,y,.021,.081,.032,.003,m.red).rotation.z=sign*.38;
    for(const y of [.57,.896]){
      box(ski,0,y,.034,.071,.172,.024,m.black,.009);
      box(ski,0,y,.068,.063,.097,.06,m.steel,.012);
      box(ski,0,y,.099,.04,.056,.005,m.ink);
      for(const x of [-.032,.032])cyl(ski,x,y,.078,.008,.08,m.bronze);
    }
  }
  const goggles=group(root,0,1.092,.044);
  goggles.rotation.z=-.18;
  box(goggles,0,0,-.058,.263,.052,.028,m.red,.01);
  box(goggles,0,0,0,.238,.105,.06,m.black,.029);
  box(goggles,0,.004,.024,.221,.082,.036,k.mat(0xab6031,.32,.55),.017);
  wire(goggles,[[-.04,-.043,.04],[0,-.022,.04],[.04,-.043,.04]],.009,m.ink);
  wire(goggles,[[-.093,.026,.042],[-.069,.031,.042],[.048,.031,.042]],.002,m.linen);
  k.shadow(root,0,.002,.086,.37,.18);
}

function golf(root,k,m){
  const {box,cyl,ring,group,wire}=k;
  const leather=k.suede(0x754330);
  cyl(root,0,.401,0,.109,.799,leather,28,.133);
  cyl(root,0,.038,0,.118,.076,m.ink);
  cyl(root,0,.818,0,.125,.042,m.black);
  for(const [y,r] of [[.081,.111],[.674,.132],[.725,.135],[.804,.136]]){
    cyl(root,0,y,0,r,.029,m.ink);
    ring(root,0,y+.014,0,r,.003,m.gold).rotation.x=pi/2;
  }
  box(root,0,.297,.117,.163,.392,.077,m.ink,.026);
  box(root,0,.301,.152,.147,.371,.022,leather,.011);
  box(root,0,.406,.167,.142,.042,.01,m.cream,.004);
  wire(root,[[-.12,.716,0],[-.17,.615,.016],[-.164,.336,.036],[-.1,.21,0]],.018,m.ink);
  for(let i=0;i<6;i++){
    const club=group(root, (i%3-1)*.057,.834,i<3?-.05:.051);
    const h=[.416,.49,.448,.243,.331,.296][i];
    club.rotation.z=(1-i%3)*.136;
    cyl(club,0,h/2,0,.006,h,m.steel);
    cyl(club,0,h-.018,0,.009,.045,m.black);
    const head=group(club,0,h,0);
    head.rotation.y=i*.85;
    box(head,.029,.008,0,.085,.042,.025,m.steel,.009).rotation.z=.21;
    box(head,.038,.009,.013,.046,.013,.003,m.ink);
  }
  k.shadow(root,0,.002,0,.45,.38);
}

function hiking(root,k,m){
  const {box,cyl,ring,wire,group}=k;
  const canvas=k.suede(0x5a6046), trim=k.suede(0x83452b), roll=k.suede(0xb79369);
  box(root,0,.275,0,.359,.53,.251,canvas,.067);
  box(root,0,.052,0,.365,.104,.26,trim,.037);
  box(root,0,.415,.059,.372,.172,.197,canvas,.047);
  box(root,0,.207,.14,.256,.178,.091,canvas,.032);
  box(root,0,.249,.184,.256,.02,.012,trim,.005);
  box(root,0,.184,.188,.052,.039,.008,m.linen,.003).rotation.z=pi/4;
  wire(root,[[-.061,.477,-.089],[-.04,.591,-.14],[.04,.591,-.14],[.061,.477,-.089]],.011,trim);
  cyl(root,0,.562,.036,.075,.47,roll,32).rotation.z=pi/2;
  for(const sign of [-1,1]){
    for(const r of [.025,.043,.061])ring(root,.235*sign,.562,.036,r,.003,trim).rotation.y=pi/2;
    cyl(root,sign*.115,.562,.036,.078,.03,trim).rotation.z=pi/2;
    box(root,sign*.115,.415,.158,.028,.194,.011,trim,.005);
    box(root,sign*.115,.372,.169,.039,.036,.01,m.gold,.004);
    box(root,sign*.115,.372,.175,.027,.024,.004,trim);
    wire(root,[[sign*.115,.446,.156],[sign*.115,.487,.125],[sign*.115,.519,.102]],.014,trim);
    const pole=group(root,.2,.004,sign*.04);
    pole.rotation.z=-.057;
    cyl(pole,0,.345,0,.008,.684,m.steel);
    cyl(pole,0,.697,0,.016,.148,m.ink);
    cyl(pole,0,.767,0,.017,.021,trim);
    cyl(pole,0,.035,0,.024,.008,m.black);
    for(const y of [.22,.43])cyl(pole,0,y,0,.011,.037,m.red);
    wire(pole,[[0,.755,0],[.048,.721,0],[.044,.651,0],[0,.67,0]],.004,m.black);
  }
  for(const y of [.166,.388])box(root,.193,y,0,.09,.033,.114,trim,.012);
  k.shadow(root,0,.002,.02,.58,.405);
}

export const lifeBuilders={vinyl:turntable,yoga:yogaMat,tennis,skiing:skis,golf,hiking};

export function buildLife(parent,k,builders=lifeBuilders){
  const m={bronze:k.mat(0x856744,.48,.45),gold:k.mat(0xc59e63,.42,.45),
    steel:k.mat(0xc4c0b6,.41,.59),cream:k.mat(0xe7dabb),linen:k.mat(0xc5ad85),
    red:k.mat(0x953a2c),black:k.mat(0x181716),ink:k.mat(0x273237)};
  let play;
  for(const [key,[x,y,z,rotation]] of Object.entries(bases)){
    const root=k.hit(k.group(parent,x,y,z),key);
    root.rotation.y=rotation;
    root.name='life-'+key;
    const update=builders[key](root,k,m);
    if(key==='vinyl')play=update;
  }
  return play;
}
