import { brand } from './profile.js';
import * as T from './vendor/three.module.js';

function sleeve(ctx,w,h) {
  ctx.fillStyle='#e3d5b9';
  ctx.fillRect(0,0,w,h);
  ctx.fillStyle='#2d2925';
  ctx.font='900 112px sans-serif';
  ctx.fillText(brand('instrument',document.documentElement.lang.startsWith('zh')),22,126,468);
  ctx.fillStyle='#674435';
  ctx.fillRect(0,165,w,114);
  ctx.fillStyle='#ebddc2';
  // A printed waveform below the instrument wordmark.
  [2,4,3,7,4,6,2,3,5,8,4,2,3,1].forEach((beat,i)=>{
    ctx.fillRect(28+i*24,222-5*beat,12,10*beat);
  });
  // Draw the launch arrow independently of installed glyphs.
  ctx.strokeStyle=ctx.fillStyle;
  ctx.lineWidth=15;
  ctx.beginPath();
  ctx.moveTo(400,251);ctx.lineTo(456,195);
  ctx.moveTo(402,195);ctx.lineTo(456,195);ctx.lineTo(456,249);
  ctx.stroke();
  for(const [i,ink] of ['#996f50','#bd9e72','#302c29'].entries()){
    ctx.fillStyle=ink;
    ctx.fillRect(0,279+i*15,w,15);
  }
  // Bleached fibres and a darker adhesive stain at the label edges.
  const edge=ctx.createLinearGradient(0,0,w,0);
  edge.addColorStop(0,'#68422466');
  edge.addColorStop(.08,'#68422400');
  edge.addColorStop(.95,'#68422400');
  edge.addColorStop(1,'#68422473');
  ctx.fillStyle=edge;ctx.fillRect(0,0,w,h);
  for(let i=1;i<620;i++) {
    ctx.fillStyle=i%2?'#37271620':'#fff6e340';
    ctx.fillRect((i*193.7)%w,(i*i*7.3)%h,2+i%6,1);
  }
}

// One disk standing in the narrow strip between the reel deck and the first key.
export function buildCartridge(parent,k) {
  const {group,mat,box,ball,plane,texture,shadow,hit}=k;
  const holder=group(parent,-.024,.83,1.166);
  holder.scale.x=.94;
  hit(holder,'cartridge');
  holder.userData.dynamic=true;
  holder.userData.play={command:'cartridge'};
  const black=mat(0x1e1b18,.53,.12), bronze=mat(0x6d543e,.4,.43);
  const brass=mat(0xb29567,.32,.52), silver=mat(0xc4bdb0,.28,.51);
  const bakelite=mat(0x38322c,.69,.04), cream=mat(0xeadfca,.34,.05);
  shadow(holder,0,.002,0,.435,.184);
  box(holder,0,.011,0,.339,.022,.132,black,.007);
  box(holder,0,.026,0,.348,.019,.143,bronze,.006);
  box(holder,0,.044,-.039,.33,.049,.048,bronze,.005);
  box(holder,0,.037,.031,.342,.031,.031,bronze,.005);
  box(holder,0,.049,.046,.335,.007,.004,brass);

  const disk=group(holder,0,.034,.003);
  disk.rotation.x=-.20;
  // Clipped corner, side notches and the write-protect / density windows.
  const outline=new T.Shape();
  outline.moveTo(-.153,0);
  for(const [x,y] of [
    [.153,0],[.153,.222],[.146,.222],[.146,.24],[.153,.24],
    [.153,.289],[.126,.316],[-.153,.316],[-.153,.24],
    [-.146,.24],[-.146,.222],[-.153,.222]
  ]) outline.lineTo(x,y);
  outline.closePath();
  for(const x of [-.138,.138]){
    const hole=new T.Path();
    hole.moveTo(x-.011,.022);
    hole.lineTo(x-.011,.051);hole.lineTo(x+.011,.051);
    hole.lineTo(x+.011,.022);hole.closePath();
    outline.holes.push(hole);
  }
  const shell=new T.ExtrudeGeometry(outline,{
    depth:.014,bevelThickness:.003,bevelSize:.003,bevelSegments:2
  });
  const body=new T.Mesh(shell,bakelite);
  body.position.z=-.007;
  disk.add(body);
  box(disk,-.138,.031,.002,.019,.014,.007,black);

  // The sliding metal shutter wraps over the top and exposes the black disk.
  box(disk,0,.264,.011,.227,.105,.004,bronze,.002);
  box(disk,0,.267,0,.19,.105,.03,silver,.004);
  box(disk,.054,.268,.015,.043,.082,.004,black,.002);
  box(disk,-.046,.266,.015,.065,.065,.004,black,.002);
  const notes=group(disk,-.046,.266,.018);
  box(notes,.005,.017,0,.035,.009,.002,cream).rotation.z=.21;
  for(const i of [-1,1]){
    box(notes,.005+.014*i,.002+.003*i,0,.006,.033,.002,cream);
    ball(notes,-.001+.014*i,-.015+.003*i,0,.01,.007,.002,cream).rotation.z=.34;
  }

  box(disk,0,.114,.011,.245,.174,.005,cream,.002);
  const map=texture(512,336,sleeve);
  plane(disk,0,.114,.014,.241,.168,new T.MeshStandardMaterial({map,roughness:.92}));
  return holder;
}
