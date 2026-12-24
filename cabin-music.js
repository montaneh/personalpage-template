import { brand } from './profile.js';
import {makeKeyboard} from './cabin-keys.js';
import {deskFinishes} from './cabin-desk.js';
import * as T from './vendor/three.module.js';

const pi = Math.PI;
const tau = 2 * pi;

// Real cut-outs in the spoked aluminium reel expose the tape stock as
// the motor turns. The outward side of the recorder points along +Z.
function reelGeometry() {
  const plate = new T.Shape();
  plate.absarc(0,0,.282,0,tau,false);
  for (let i = 0; i < 3; ++i) {
    const theta = i * tau / 3 + .25;
    const hole = new T.Path();
    hole.absarc(0,0,.236,theta+.90,theta,true);
    hole.quadraticCurveTo(.207*Math.cos(theta-.10),.207*Math.sin(theta-.10),
                          .131*Math.cos(theta+.04),.131*Math.sin(theta+.04));
    hole.absarc(0,0,.125,theta+.07,theta+.83,false);
    hole.quadraticCurveTo(.215*Math.cos(theta+.97),.215*Math.sin(theta+.97),
                          .236*Math.cos(theta+.90),.236*Math.sin(theta+.90));
    plate.holes.push(hole);
  }
  const shape=new T.ExtrudeGeometry(plate,{depth:.006,curveSegments:12,bevelThickness:.002,
    bevelSize:.002,bevelSegments:1});
  const {uv,position}=shape.attributes;
  for(let i=0;i<uv.count;i++)uv.setXY(i,.5+position.getX(i)/.58,.5+position.getY(i)/.58);
  return shape;
}

// Circular tooling marks stay concentric with the spindle when the reels
// turn. Keep the shared brushed-metal bump and roughness under this finish.
function reelFinish(ctx,w,h) {
  ctx.translate(w/2,h/2);
  ctx.scale(w/.58,h/.58);
  const metal=ctx.createRadialGradient(0,0,.079,0,0,.283);
  for(const [p,c] of [[0,'#82786a'],[.16,'#d6d1c9'],[.72,'#cdc8c1'],[.91,'#e0dcd4'],[1,'#978d80']])
    metal.addColorStop(p,c);
  ctx.fillStyle=metal;
  ctx.fillRect(-.29,-.29,.58,.58);
  const arc=(r,start,end,color,width)=>{
    ctx.strokeStyle=color;ctx.lineWidth=width;
    ctx.beginPath();ctx.arc(0,0,r,start,end);ctx.stroke();
  };
  for(let i=0;i<175;i++){
    const start=i*2.4;
    arc(.083+i*.00112,start,start+1.5+Math.sin(i),i%2?'#fffced4a':'#36291830',.001);
  }
  for(const r of [.105,.114,.256,.27]){
    arc(r,0,tau,'#4f463d9c',.0023);
    arc(r+.002,0,tau,'#fff8e6ab',.0015);
  }
}

// Calibrated scales are painted in panel coordinates, behind the knobs.
function scales(ctx,x,y,spacing,count,r) {
  for(let i=0;i<count;i++) {
    ctx.save();
    ctx.translate(x+i*spacing,y);
    // Discoloured enamel just outside the skirt and a polished sweep
    // where fingertips brush the scale. The shadow follows each dial.
    const patina=ctx.createRadialGradient(0,0,r*.85,0,0,r*1.42);
    patina.addColorStop(0,'#291a10a6');
    patina.addColorStop(.43,'#50301c40');
    patina.addColorStop(1,'#50301c00');
    ctx.save();
    ctx.fillStyle=patina;
    ctx.fillRect(-r*1.5,-r*1.5,r*3,r*3);
    ctx.beginPath();
    ctx.arc(0,0,r+.008,.15+i*.17,2.62);
    ctx.strokeStyle='#ffecd452';ctx.lineWidth=.004;
    ctx.stroke();
    ctx.restore();
    ctx.rotate(-2.35);
    for(let j=0;j<=12;j++) {
      ctx.fillRect(-.0015,r,.003,j%3===0?.011:.005);
      ctx.rotate(4.7/12);
    }
    ctx.restore();
  }
}

// One layer of printed legends per panel. The ink stays on the faceplate
// while the indicators on the knobs turn independently.
function panelLegends(k,parent,x,y,z,width,height,rows,color,markings){
  const map=k.texture(Math.round(width*1400),Math.round(height*1400),(ctx,w,h)=>{
    ctx.fillStyle=color;
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    for(const [start,step,line,size,labels] of rows){
      ctx.font='bold '+Math.round(size*1400)+'px monospace';
      labels.forEach((label,i)=>ctx.fillText(label,w*(.5+(start+i*step-x)/width),
        h*(.5-(line-y)/height),step*1240));
    }
    ctx.translate(w/2,h/2);
    ctx.scale(w/width,-h/height);
    ctx.translate(-x,-y);
    markings(ctx);
  });
  const ink=Object.assign(k.glow(0xffffff).clone(),{map,transparent:true,depthWrite:false});
  k.plane(parent,x,y,z,width,height,ink).raycast=()=>{};
}

function meters(ctx,w,h) {
  const light = ctx.createLinearGradient(0,0,0,h);
  light.addColorStop(0,'#7e5831');
  light.addColorStop(.3,'#dfaf6b');
  light.addColorStop(.78,'#f8e4b4');
  light.addColorStop(1,'#a07744');
  ctx.fillStyle = light;
  ctx.fillRect(0,0,w,h);
  ctx.textAlign = 'center';
  for (let i=0; i<2; i++) {
    ctx.save();
    ctx.translate((i+.5)*w/2,h*1.14);
    for (let n=0; n<=28; ++n) {
      ctx.save();
      ctx.rotate((n-14)*.062);
      ctx.fillStyle = n<22?'#432212':'#8b3926';
      ctx.fillRect(-2,-h*.88,4,n%4===0?h*.10:h*.045);
      if (!(n%4)) {
        ctx.font='bold 20px monospace';
        ctx.fillText(['20','10','7','5','2','0','1','3'][n/4],0,-h*.94);
      }
      ctx.restore();
    }
    ctx.fillStyle='#764121';
    ctx.font='bold 32px serif';
    ctx.fillText('VU',0,-h*.37);
    ctx.rotate(i ? .08 : -.33);
    ctx.fillRect(-3,-h*1.05,6,h*1.05);
    ctx.restore();
  }
  // Reflection along the bevel of the recessed meter glass.
  const glass=ctx.createLinearGradient(0,0,0,h);
  glass.addColorStop(0,'#261809bf');
  glass.addColorStop(.16,'#3f291127');
  glass.addColorStop(.35,'#fff4d13e');
  glass.addColorStop(.37,'#fff4d100');
  glass.addColorStop(.93,'#fff4d100');
  glass.addColorStop(1,'#26180970');
  ctx.fillStyle=glass;ctx.fillRect(0,0,w,h);
}

function scope(ctx,w,h) {
  const shade=ctx.createRadialGradient(w*.5,h*.5,5,w*.5,h*.5,w*.56);
  shade.addColorStop(0,'#41372a');
  shade.addColorStop(1,'#171512');
  ctx.fillStyle=shade;
  ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='#66533d';
  ctx.lineWidth=1.6;
  for (let i=1;i<14;i++) {
    ctx.beginPath();
    ctx.moveTo(w*i/14,0); ctx.lineTo(w*i/14,h);
    ctx.moveTo(0,h*i/14); ctx.lineTo(w,h*i/14); ctx.stroke();
  }
  ctx.strokeStyle='#efcd8a';
  ctx.shadowColor='#db9849'; ctx.shadowBlur=12; ctx.lineWidth=4;
  ctx.beginPath();
  for(let i=0;i<=w;i+=2) {
    const u=i/w;
    ctx.lineTo(i,h*(.5+.32*Math.sin(u*6*pi)*Math.sin(u*pi)**.6));
  }
  ctx.stroke();
}

// A circular height field and a curved bowl of deep water inside the globe.
function waveGeometry(radius) {
  const vertices = [], colors = [], faces = [];
  const N=96, R=32;
  const trough = new T.Color(0x092944), crest = new T.Color(0x89afbd);
  for(let j=0;j<=R;j++) {
    const f=j/R;
    for(let i=0;i<N;i++) {
      const a=tau*i/N, x=f*Math.cos(a), z=f*Math.sin(a);
      // Let the swell die out where the surface meets the glass.
      const swell=(.035*Math.sin(8*x+5*z)+.016*Math.sin(14*x-17*z)+.009*Math.sin(36*x+21*z))*(1-f**6);
      vertices.push(x*radius,swell*radius,z*radius);
      const colour=trough.clone().lerp(crest,(.38+swell*6)**3);
      colors.push(colour.r,colour.g,colour.b);
      if (!j) continue;
      const l=(j-1)*N+i, r=(j-1)*N+(i+1)%N;
      faces.push(l,r,r+N,l,r+N,l+N);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  return geo;
}

export function buildMusic(parent,k,deskParent) {
  const {group,box,cyl,ring,wire,plane,mat,glow,texture,shadow,hit} = k;
  const {board,oak,cream,ivory,putty,sage:taupe,spruce:umber,ink:black,brass,bronze,silver,clay}=deskFinishes(k);
  const graphite=mat(0x393634,.54,.18), rubber=mat(0x211f1d,.74,.03);
  const leather=k.suede(0xaf1925), copper=mat(0xa88262,.48,.33), tapeStock=mat(0x54382c,.57,.06);
  const oxblood=mat(0x951e25), cherry=mat(0xc82b31);
  const amber=glow(0xe9bb76);
  const forward=(p,x,y,z,r,d,m,n=20)=> {
    const obj=cyl(p,x,y,z,r,d,m,n);
    obj.rotation.x=pi/2;
    return obj;
  };
  const display=(p,x,y,z,w,h,draw,tw=512,th=256)=>{
    const map=texture(tw,th,draw);
    return plane(p,x,y,z,w,h,new T.MeshBasicMaterial({map}));
  };
  function dial(p,x,y,z,r,tone=black,turn=0) {
    forward(p,x,y,z+.005,r*1.14,.011,bronze,16);
    forward(p,x,y,z+.027,r,.047,tone,16);
    const selector=tone===oxblood;
    const face=forward(p,x,y,z+.051,r*.82,.004,selector?cherry:tone===black?silver:brass,16);
    const mark=box(p,x+Math.sin(turn)*r*.47,y+Math.cos(turn)*r*.47,z+.054,r*.14,r*.55,.002,selector?cream:black);
    mark.rotation.z=-turn;
    return face;
  }
  function lamp(mesh){
    mesh.material=mesh.material.clone();
    mesh.userData.lamp=true;
  }

  // The music console uses the same oak top and painted drawer fronts.
  k.footprint(parent,0,.009,.78,4.26,1.07,.57);
  box(parent,0,.094,.728,3.95,.188,.82,umber);
  box(parent,0,.436,.715,4.15,.652,.93,taupe,.026);
  board(parent,0,.763,.745,4.24,.102,1.01,oak,.026);
  board(parent,0,.807,.745,4.236,.046,1.014,oak,.01);
  board(parent,0,.747,1.254,4.21,.012,.009,oak);
  for(let i=-2;i<=2;i++){
    const x=i*.819;
    for (let j=0;j<2;j++) {
      const y=.27+j*.298;
      box(parent,x,y,1.185,.803,.279,.038,ivory,.012);
      box(parent,x,y,1.204,.773,.25,.014,cream,.008);
      box(parent,x,y+.024,1.214,.307,.075,.014,ivory,.006);
      box(parent,x,y+.024,1.222,.287,.059,.016,putty,.006);
      box(parent,x,y+.041,1.238,.268,.017,.03,brass,.006);
      for(const s of [-1,1]) forward(parent,x+s*.364,y+.105,1.213,.008,.006,ivory,8);
    }
    box(parent,x,.707,1.203,.24,.01,.024,putty);
  }

  const player=group(parent,-1.05,.83,.66);
  hit(player,'tape');
  k.footprint(player,0,.003,.014,1.31,.61,.58);
  for(const x of [-.505,.505]) box(player,x,.032,0,.129,.064,.327,black,.019);
  board(player,0,.556,0,1.22,1.01,.402,k.vintageOak,.044);
  box(player,0,.556,.162,1.199,1.008,.148,ivory,.033);
  box(player,0,.356,.236,1.132,.016,.007,putty);
  for(const s of [-1,1]) {
    board(player,s*.612,.545,.006,.018,.95,.354,k.vintageOak,.007);
    for(const y of [.101,.394,.973]) forward(player,s*.551,y,.238,.011,.009,silver,12);
    for(let j=0;j<6;j++) box(player,s*.623,.702+j*.032,0,.006,.013,.212,black);
  }
  const reels=[], cutMetal=reelGeometry();
  const aluminum=silver.clone();
  aluminum.color.setHex(0xffffff);
  aluminum.map=texture(512,512,reelFinish);
  for(const s of [-1,1]) {
    const reel=group(player,s*.307,.865,.242);
    reels.push(reel);
    forward(reel,0,0,.014,.279,.022,bronze,48);
    forward(reel,0,0,.039,.249,.036,black,48);
    forward(reel,0,0,.056,s<0?.223:.176,.014,tapeStock,48);
    const plate=new T.Mesh(cutMetal,aluminum);
    plate.position.z=.064;
    reel.add(plate);
    ring(reel,0,0,.075,.279,.004,silver);
    forward(reel,0,0,.077,.084,.016,graphite,28);
    forward(reel,0,0,.089,.058,.025,black,28);
    forward(reel,0,0,.111,.032,.025,silver);
    forward(reel,0,0,.127,.014,.008,graphite);
    for(let i=0;i<3;i++){
      const a=i*tau/3;
      forward(reel,.071*Math.cos(a),.071*Math.sin(a),.087,.006,.005,brass,8);
    }
    reel.rotation.z=s*.77;
    for (let i=0;i<2;i++) {
      const x=s*(.275+.18*i),y=.483+i*.039;
      forward(player,x,y,.253,.057,.032,black);
      forward(player,x,y,.28,.041,.036,silver);
      forward(player,x,y,.304,.018,.017,bronze);
    }
    const tape=box(player,s*.491,.618,.286,.009,.235,.027,tapeStock);
    tape.rotation.z=s*.32;
  }
  box(player,0,.446,.256,.585,.009,.048,black);
  box(player,0,.505,.272,.392,.142,.094,umber,.026);
  box(player,0,.51,.321,.364,.106,.018,brass,.007);
  display(player,0,.514,.332,.29,.071,(ctx,w,h)=>{
    ctx.fillStyle='#d3c1a1';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#322c26';ctx.textAlign='center';ctx.font='bold 56px monospace';
    ctx.fillText('STEREO  •  02',w/2,h*.65);
  },512,128);
  box(player,0,.245,.249,.491,.176,.039,black,.014);
  display(player,0,.245,.27,.456,.138,meters,784,240);
  box(player,0,.245,.276,.018,.15,.021,graphite);
  for(const s of [-1,1]) dial(player,s*.343,.224,.237,.071,black,s*1.37);
  panelLegends(k,player,0,.223,.237,1.076,.242,[
    [-.343,.686,.332,.018,['INPUT','OUTPUT']],
    [-.484,.18,.169,.016,['POWER']]
  ],'#42392f',ctx=>scales(ctx,-.343,.224,.686,2,.085));
  box(player,-.484,.238,.252,.068,.08,.039,graphite,.005);
  box(player,-.484,.238,.275,.041,.056,.017,amber,.004);
  for(let j=0;j<2;j++) forward(player,.478,.204+.064*j,.249,.022,.028,black);
  for(let j=-3;j<=3;j++) box(player,j*.067,.121,.258,.06,.039,.05,j===-3?clay:silver,.005);

  // A snow globe for the live station. The waterline remains a genuinely
  // horizontal surface, even viewed from the ceiling in the room overview.
  const sea=group(deskParent,-1.21,.82,.80);
  sea.scale.setScalar(1.18);
  sea.rotation.y=.255;
  hit(sea,'sea');
  shadow(sea,0,.003,0,.88,.8);
  const lacquer=mat(0x22252a,.41,.31),ebony=mat(0x1d1e21,.69,.04),edge=mat(0x4a4e52,.38,.4);
  for (const [y,r,h,m] of [[.018,.293,.036,ebony],[.049,.282,.036,lacquer],
                            [.066,.282,.003,edge],[.126,.267,.128,ebony],
                            [.199,.284,.028,lacquer],[.212,.284,.003,edge],
                            [.221,.249,.026,ebony],[.242,.231,.019,lacquer],
                            [.26,.219,.02,ebony]]) {
    cyl(sea,0,y,0,r,h,m,64);
  }
  for(let i=0;i<40;i++){
    const a=i*tau/40;
    if(Math.cos(a)>.73) continue;
    box(sea,.267*Math.sin(a),.123,.267*Math.cos(a),.014,.078,.006,lacquer).rotation.y=a;
  }
  box(sea,0,.123,.252,.37,.1,.05,edge,.009);
  display(sea,0,.123,.278,.351,.085,(ctx,w,h)=>{
    ctx.fillStyle='#101114'; ctx.fillRect(0,0,w,h);
    ctx.font='bold 42px sans-serif'; ctx.fillStyle='#d0d2d1';ctx.textAlign='center';
    ctx.letterSpacing='8px';
    ctx.fillText(brand('broadcastName').toUpperCase(),w/2,h*.62);
  },512,128);
  const globe=group(sea,0,.565,0);
  const bowl=new T.SphereGeometry(.332,96,48,0,tau,pi*.5,pi*.5);
  // Short wavelengths penetrate farther. The coloured light falls off
  // with depth, with narrow shafts under the ridges of the surface.
  const tones=[],v=bowl.attributes.position;
  for(let i=0;i<v.count;i++){
    const d=-v.getY(i)/.332,u=v.getX(i)/.332-.36*d,z=v.getZ(i)/.332;
    const light=.82-.28*u+.11*Math.sin(18*u+8*z)+.05*Math.sin(57*u-12*z);
    tones.push(.0015+.014*Math.exp(-10*d)*light,
               .004+.18*Math.exp(-6*d)*light,
               .015+.28*Math.exp(-3.8*d)*light);
  }
  bowl.setAttribute('color',new T.Float32BufferAttribute(tones,3));
  globe.add(new T.Mesh(bowl,new T.MeshBasicMaterial({vertexColors:true})));
  globe.add(new T.Mesh(waveGeometry(.332),new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));
  const glaze=new T.ShaderMaterial({
    transparent:true, depthWrite:false,
    vertexShader:`
      varying vec3 n;
      varying vec3 eye;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        eye=-p.xyz;
        n=normalMatrix*normal;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 n;
      varying vec3 eye;
      void main(){
        vec3 N=normalize(n);
        vec3 V=normalize(eye);
        float edge=1.-clamp(dot(N,V),0.,1.);
        float rim=pow(edge,4.);
        vec3 R=reflect(-V,N);
        vec2 q=abs(R.yz-vec2(.42,.28))-vec2(.065,.31);
        float pane=(1.-smoothstep(.0,.1,length(max(q,0.))))*max(0.,-R.x);
        float light=pow(max(dot(R,normalize(vec3(.82,.54,-.08))),0.),170.);
        float sky=smoothstep(.0,.86,N.y);
        vec3 glass=vec3(.003,.014,.038)+sky*vec3(.018,.087,.19)+rim*vec3(.36,.46,.52);
        glass+=.68*pane*vec3(.76,.89,1.)+light*vec3(1.,.88,.71);
        gl_FragColor=vec4(glass,clamp(.32+sky*.13+edge*.55+.38*pane+.36*light,0.,1.));
        #include <colorspace_fragment>
      }`,
  });
  const shell=new T.Mesh(new T.SphereGeometry(.342,48,32),glaze);
  shell.renderOrder=2;
  globe.add(shell);

  const synth=group(parent,.8,.83,.65);
  hit(synth,'synth');
  const keyboard=makeKeyboard(synth,k,cream,black);
  k.footprint(synth,0,.002,.066,1.56,.76,.55);
  board(synth,0,.063,.035,1.47,.099,.672,k.vintageOak,.024);
  box(synth,0,.124,.051,1.407,.054,.608,graphite,.013);
  box(synth,0,.19,.105,1.335,.014,.018,k.suede(0x6c382f));
  box(synth,0,.079,.37,1.4,.018,.009,brass);
  const rack=group(synth,0,.434,-.05);
  rack.rotation.x=-.425;
  box(rack,0,0,0,1.455,.673,.139,graphite,.026);
  for(const s of [-1,1]) {
    board(rack,s*.71,0,.005,.059,.69,.184,k.vintageOak,.022);
    board(synth,s*.713,.105,.058,.055,.158,.598,k.vintageOak,.014);
  }
  box(rack,0,0,.066,1.348,.649,.04,ivory,.007);
  box(rack,.449,0,.09,.414,.617,.014,graphite,.007);
  for(const x of [-.65,.65]) for(const y of [-.3,.3]) forward(rack,x,y,.099,.011,.012,silver,8);
  panelLegends(k,rack,0,0,.087,1.346,.645,[
    [-.477,.3,.281,.023,['LOOP']],
    [-.211,.123,.279,.023,['VOLUME','CUTOFF','ATTACK','RELEASE']],
    [-.211,.123,.131,.023,['RES','DRIVE','PAN','TEMPO']],
    [-.589,.128,-.022,.018,['1','2','3']],
    [-.589,.128,-.149,.018,['4','5','6']],
    [-.248,.078,-.282,.018,['BASS','MID','TREB','TUNE','OCT','MIX']]
  ],'#39332b',ctx=>{
    for(const y of [.203,.056]) scales(ctx,-.211,y,.123,4,.046);
    for(let i=0;i<6;i++)for(let j=0;j<=10;j++) {
      const length=j%5===0?.015:.008;
      ctx.fillRect(-.258+.078*i-length,-.245+.017*j,length,.0025);
    }
  });
  panelLegends(k,rack,.449,0,.098,.412,.615,[
    [.304,.091,.272,.019,['TREM','RATE','VIB','RATE']]
  ],'#ede2cb',ctx=>scales(ctx,.304,.211,.091,4,.035));
  const monitor=keyboard.control(rack,-.477,.124,.108,'loop',0);
  box(monitor,0,0,0,.341,.253,.067,bronze,.024);
  box(monitor,0,0,.033,.302,.216,.024,black,.012);
  display(monitor,0,0,.047,.269,.183,scope);
  const dials=['volume','cutoff','attack','release','resonance','drive','pan','tempo'];
  for(let j=0;j<2;j++) {
    for(let i=0;i<4;i++) {
      const knob=keyboard.control(rack,-.211+i*.123,.203-j*.147,.087,'dial',dials[4*j+i]);
      dial(knob,0,0,0,.038,j===0&&i===2?clay:black);
    }
  }
  for(let i=0;i<3;i++){
    for(let j=0;j<2;j++) {
      const knob=keyboard.control(rack,-.589+i*.128,-.076-j*.13,.087,'select',i+j*3);
      lamp(dial(knob,0,0,0,.032,oxblood));
    }
  }
  // The full track can be dragged, including the space beside the thin rail.
  const sliders=['bass','mid','treble','detune','octave','mix'];
  for(let i=0;i<sliders.length;i++){
    const fader=keyboard.control(rack,-.248+.078*i,-.159,.1,'slider',sliders[i]);
    plane(fader,0,0,-.012,.069,.21,black).visible=false;
    box(fader,0,0,-.011,.009,.19,.008,black);
    const cap=box(fader,0,0,.01,.049,.028,.045,i===5?clay:umber,.005);
    cap.userData.cap=true;
    lamp(forward(fader,0,.128,-.011,.007,.009,bronze,8));
  }
  const modulation=['tremolo','rate','vibrato','vibratoRate'];
  for(let j=0;j<4;j++) for(let i=0;i<4;i++) {
    const x=.304+i*.091,y=.067-.092*j;
    const jack=keyboard.control(rack,x,y,.104,'step',4*j+i);
    plane(jack,0,0,-.005,.076,.076,black).visible=false;
    forward(jack,0,0,0,.025,.027,brass,12);
    forward(jack,0,0,.016,.016,.007,black,12);
    lamp(forward(jack,0,0,.02,.012,.004,umber,12));
    if(j===0) {
      const knob=keyboard.control(rack,x,.211,.102,'dial',modulation[i]);
      dial(knob,0,0,0,.027);
    }
  }
  // Route short patch leads down the gaps between step buttons.
  for(const [i,tone] of [clay,putty,taupe,rubber].entries()){
    const x=.3495+i*.091, bottom=-.062-i%2*.092;
    wire(rack,[[x,.137,.097],[x,.119,.127],[x,.036,.139],
      [x,bottom+.019,.125],[x,bottom,.097]],.006,tone);
  }
  for(const s of [-1,1]) {
    const pedal=keyboard.control(synth,s*.416,.056,.488,s<0?'sustain':'loop',.056);
    pedal.rotation.y=-s*.15;
    shadow(pedal,0,-.052,0,.35,.29);
    box(pedal,0,0,0,.233,.095,.187,s<0?putty:graphite,.014);
    const effects=s<0?['reverb','room','gate']:['echo','delayTime','feedback'];
    for(let j=0;j<3;j++){
      const knob=keyboard.control(pedal,(j-1)*.061,.061,-.044,'dial',effects[j]);
      knob.userData.upright=true;
      cyl(knob,0,0,0,.021,.033,black,12);
      box(knob,0,.017,-.01,.004,.002,.014,cream);
    }
    cyl(pedal,0,.065,.046,.019,.038,silver,12);
    lamp(cyl(pedal,.058,.047,.046,.008,.009,clay,8));
    wire(synth,[[s*.308,.041,.506],[s*.181,.025,.532],[s*.102,.031,.41],[s*.213,.062,.329]],.011,rubber);
  }

  const phones=group(parent,1.822,.83,.707);
  hit(phones,'music');
  phones.rotation.y=-.58;
  shadow(phones,0,.004,0,.69,.78);
  cyl(phones,0,.029,0,.222,.056,graphite,30);
  cyl(phones,0,.059,0,.209,.023,brass,30);
  cyl(phones,0,.446,-.094,.022,.798,copper);
  box(phones,0,.823,.005,.107,.045,.26,bronze,.014);
  const arc=Array.from({length:13},(_,i)=>{
    const a=pi*(i/12-.5);
    return [.211*Math.sin(a),.506+.354*Math.cos(a),.03];
  });
  wire(phones,arc,.046,leather);
  k.stitch(phones,arc.map(([x,y,z])=>[x,y,z+.047]));
  const vinyl=new T.MeshStandardMaterial({roughness:.68,map:texture(192,192,(ctx,w,h)=>{
    ctx.fillStyle='#d9cdb5';ctx.fillRect(0,0,w,h);
    k.emblem(ctx,'music',96,96,179);
  })});
  for(const s of [-1,1]) {
    wire(phones,arc.map(([x,y,z])=>[x,y+.024,z+s*.05]),.008,brass);
    const cup=group(phones,s*.18,.371,.031);
    cup.rotation.z=-s*.119;
    cup.rotation.y=s*pi/2;
    box(cup,0,.153,.068,.046,.157,.023,silver,.005);
    forward(cup,0,0,.011,.151,.093,cherry,32);
    ring(cup,0,0,-.055,.116,.032,leather);
    k.stitch(cup,Array.from({length:65},(_,i)=>{
      const a=pi*i/32;
      return [.129*Math.cos(a),.129*Math.sin(a),-.085];
    }));
    forward(cup,0,0,.062,.135,.014,copper,32);
    forward(cup,0,0,.076,.114,.024,oxblood,32);
    for(let i=0;i<16;i++){
      const a=pi*i/8;
      forward(cup,.096*Math.cos(a),.096*Math.sin(a),.088,.005,.002,graphite,8);
    }
    ring(cup,0,0,.09,.079,.005,brass);
    const disc=new T.Mesh(new T.CircleGeometry(.077,32),vinyl);
    disc.position.z=.09;cup.add(disc);
  }
  wire(parent,[[1.562,1.171,.61],[1.584,.914,.82],[1.798,.857,.953],[1.81,.848,1.097],
               [1.603,.858,1.114],[1.476,.865,.94],[1.495,.89,.534]],.011,rubber);
  return {reels,keyboard};
}
