import * as T from './vendor/three.module.js';
import {buildLogs} from './hearth-logs.js';
import {buildFlames} from './hearth-fire.js';

const pi=Math.PI;
function materials(k){
  let seed=49201;
  const random=()=>(seed=seed*16807%2147483647)/2147483647;
  const stone=k.texture(768,512,(c,w,h)=>{
    c.fillStyle='#d2c5ae';c.fillRect(0,0,w,h);
    for(const scale of [80,33,13,4,1]){
      const layer=document.createElement('canvas');
      layer.width=Math.ceil(w/scale);layer.height=Math.ceil(h/scale);
      const cl=layer.getContext('2d'),im=cl.createImageData(layer.width,layer.height);
      for(let i=0;i<im.data.length;i+=4){
        const v=128+110*(random()-.5);
        im.data.set([v,v,v,255],i);
      }
      cl.putImageData(im,0,0);
      c.globalAlpha=scale===1?.165:.095;
      c.globalCompositeOperation='overlay';
      c.drawImage(layer,0,0,w,h);
    }
    c.globalCompositeOperation='source-over';c.globalAlpha=1;
    for(let i=0;i<145;i++){
      let x=random()*w,y=random()*h;
      c.beginPath(); c.moveTo(x,y);
      for(let j=0;j<68;j++){x+=random()*3;y-=.85+Math.sin(.14*j+i)+(random()-.5)*4;c.lineTo(x,y)}
      c.strokeStyle=i%3?'#50321415':'#fffdf42e';c.lineWidth=random()*1.25;c.stroke();
    }
    for(let i=0;i<19000;i++){
      c.fillStyle=i%3?'#231b1121':'#fffef552';
      c.fillRect(w*random(),h*random(),random()*2+.3,random()**3*1.6+.3);
    }
  });
  stone.wrapS=stone.wrapT=T.RepeatWrapping;
  const limestone=new T.MeshStandardMaterial({map:stone,bumpMap:stone,bumpScale:.0013,roughness:.81});
  const darkStone=limestone.clone();darkStone.color.setHex(0x3a3b3d);
  const iron=k.mat(0x252526,.53,.28),black=k.mat(0x151617,.69,.08);
  const brass=k.mat(0xc0a06b,.48,.42),bronze=k.mat(0x7e6146,.54,.38);
  return {limestone,darkStone,iron,black,brass,bronze};
}

// An elliptical segment, with tangent returns to the vertical jambs.
function vault(parent,r,peak,spring,base,outer,z,d,m,top){
  const shape=new T.Shape();
  const arc=(radius,height,rev=false)=>{
    for(let i=0;i<=42;i++){
      const a=(rev?42-i:i)*pi/42;
      shape.lineTo(-radius*Math.cos(a),spring+(height-spring)*Math.sin(a));
    }
  };
  shape.moveTo(-r,base);arc(r,peak);shape.lineTo(r,base);shape.lineTo(outer,base);
  if(top){shape.lineTo(outer,top);shape.lineTo(-outer,top)}
  else arc(outer,peak+outer-r,true);
  shape.lineTo(-outer,base);shape.closePath();
  const geo=new T.ExtrudeGeometry(shape,{depth:d,bevelSize:.0018,bevelThickness:.0018,bevelSegments:2});
  const mesh=new T.Mesh(geo,m);mesh.position.z=z;parent.add(mesh);
}
export function buildHearth(parent,k){
  const {box,cyl,ring,ball,wire,group,shadow,footprint}=k;
  const {limestone:stone,darkStone,iron,black,bronze,brass}=materials(k);
  const root=k.hit(group(parent),'hearth');
  const f=(x,y,z,r,d,m)=>{const a=cyl(root,x,y,z,r,d,m,28);a.rotation.x=pi/2;return a;};
  const line=(x,y,z,w,h,d,m,r=.003)=>box(root,x,y,z,w,h,d,m,r);
  // Cut into the carcass. The partition, reveal and rear wall are all solids.
  line(0,.38,.402,1.435,.71,.3,black);
  line(0,.39,.573,1.18,.62,.046,black);
  line(0,.118,.807,1.112,.095,.524,black);
  line(0,.752,1.03,1.436,.046,.16,stone);
  line(0,.774,1.064,1.458,.035,.196,stone,.007);
  line(0,.745,1.107,1.434,.008,.031,bronze);
  line(0,.710,1.057,1.408,.059,.094,stone);
  // Honed hearth and an inset black landing, clear of the compass rug.
  footprint(root,0,.005,1.264,1.82,.71,.7);
  line(0,.028,1.149,1.55,.051,.621,darkStone,.012);
  line(0,.059,1.17,1.59,.052,.617,stone,.009);
  line(0,.09,1.096,1.43,.024,.47,darkStone,.006);
  line(0,.097,1.176,1.167,.019,.30,iron);
  for(const s of [-1,1]){
    line(s*.631,.389,.855,.176,.676,.49,stone);
    line(s*.635,.408,1.09,.140,.547,.059,stone,.007);
    for(const dz of [-1,1]){
      const y=.406+dz*.271;
      line(s*.633,y,1.089,.171,.048,.097,stone,.006);
      line(s*.633,y+dz*.029,1.085,.178,.014,.114,stone);
      line(s*.634,y-dz*.03,1.103,.139,.009,.03,bronze);
    }
    for(let j=-2;j<=2;j++){
      const x=s*.635+.023*j;
      const col=cyl(root,x,.409,1.117,.009,.452,stone,12);
      col.scale.z=.68;
    }
    line(s*.64,.107,1.073,.16,.055,.12,stone);
    line(s*.639,.709,1.069,.175,.054,.123,stone);
  }
  // Continuous bevels around the arched cast-iron insert.
  vault(root,.529,.637,.478,.116,.576,1.01,.09,stone,.717);
  vault(root,.487,.608,.47,.109,.550,.96,.154,iron);
  vault(root,.519,.640,.47,.134,.528,1.114,.006,bronze);
  vault(root,.493,.614,.47,.135,.498,1.115,.006,brass);
  vault(root,.477,.598,.47,.128,.49,1.068,.036,black);
  for(const s of [-1,1]){
    for(const y of [.19,.45,.52])f(s*.507,y,1.12,.006,.007,brass);
    const x=s*.515;
    line(x,.128,1.094,.099,.05,.074,iron);
    line(x,.155,1.096,.101,.007,.082,bronze);
  }
  line(0,.13,1.082,1.056,.074,.081,iron);
  line(0,.155,1.113,1.056,.015,.048,black);
  for(let j=-19;j<=19;j++){
    line(j*.023,.127,1.123,.011,.027,.004,black,.0019);
  }
  // Compass rose on the keystone, taken from the cabin floor.
  f(0,.684,1.112,.043,.021,iron);
  ring(root,0,.684,1.126,.038,.0025,brass);
  for(let i=0;i<8;i++){
    const a=i*pi/4,r=i%2?.018:.032;
    const point=new T.Mesh(new T.ConeGeometry(.006,r,4),brass);
    point.position.set(Math.sin(a)*r*.5,.684+Math.cos(a)*r*.5,1.127);
    point.rotation.z=-a;root.add(point);
  }
  f(0,.684,1.131,.006,.005,brass);

  // Recessed staggered firebrick vault. The joints catch the light from inside.
  for(const s of [-1,1]){
    line(s*.503,.388,.817,.054,.497,.482,black);
  }
  line(0,.622,.809,1.012,.033,.46,black);
  const bricks=[0x352524,0x3c2b26,0x332422,0x43302a,0x362620].map(c=>k.mat(c,.98,0));
  for(let row=0;row<8;row++){
    const y=.178+row*.062;
    for(let i=0;i<7;i++)line((i-3)*.191+(row%2)*.0955,y,.608,.187,.059,.029,bricks[(i*3+row*2)%5],.004);
    for(const s of [-1,1])for(let j=0;j<4;j++){
      const z=.581+j*.153+(row%2)*.0765;
      if(z<1.04)line(.487*s,y,z,.04,.059,.15,bricks[(j*7+row*3)%5],.004);
    }
  }
  // Brass tipped firedogs and two slender rails.
  for(const s of [-1,1]){
    const x=s*.397;
    line(x,.165,1.045,.044,.06,.135,iron);
    cyl(root,x,.247,1.093,.012,.167,iron,16,.009);
    for(const y of [.174,.19,.285,.302])cyl(root,x,y,1.093,.019,.011,bronze);
    ball(root,x,.327,1.093,.022,.025,.022,brass);
    cyl(root,x,.353,1.093,.008,.013,brass,16,.002);
  }
  for(const y of [.19,.244])wire(root,[[-.4,y,1.094],[-.29,y,1.119],[0,y,1.128],[.29,y,1.119],[.4,y,1.094]],.006,iron);
  for(let q=-6;q<=6;q++)cyl(root,q*.057,.217,1.129-Math.abs(q)**3*.000082,.003,.058,iron,10);
  // Reflections in the protective glass, visible at grazing angles.
  const glass=new T.MeshPhysicalMaterial({color:0x241f19,roughness:.13,metalness:0,transparent:true,opacity:.075,depthWrite:false});
  const screen=box(root,0,.39,1.067,1.008,.478,.003,glass);
  screen.renderOrder=12;
  const wood=group(root,0,.166,.867);
  const coals=buildLogs(wood,k);
  const dance=buildFlames(wood,k);
  const firebox=new T.PointLight(0xff983c,0,1.25,1.6);
  firebox.position.set(0,.384,.906);root.add(firebox);
  const bounce=new T.PointLight(0xff9a49,0,2.3,1.6);
  bounce.position.set(0,.34,1.33);root.add(bounce);
  return (t,heat)=>{
    const flicker=1+.076*Math.sin(t*7.6)+.043*Math.cos(t*11.43)+.035*Math.sin(t*19.7);
    coals(t,heat);dance(t,heat);
    firebox.position.x=.047*Math.sin(3.4*t);
    firebox.intensity=heat*.83*flicker;
    bounce.intensity=heat*.43*flicker;
  };
}
