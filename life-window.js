import * as T from './vendor/three.module.js';

// A painted panorama behind the original glass. Only redraw when a city
// changes. The other windows and the orbital sky remain intact.
const palettes={
  sunset:['#554669','#ed8869','#ffda91','#7a4650','#ef9c76'],
  snow:['#667996','#acc9db','#f8fbff','#57708a','#e4eef4'],
  rain:['#465c62','#819696','#cec7ae','#3a4b4a','#879a99'],
  night:['#0e1936','#243768','#946480','#121d36','#344369'],
};
function landscape(ctx,mood){
  const [top,mid,light,dark,water]=palettes[mood];
  let seed=771;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const gradient=ctx.createLinearGradient(0,0,0,460);
  for(const [p,c] of [[0,top],[.68,mid],[1,light]])gradient.addColorStop(p,c);
  ctx.fillStyle=gradient;ctx.fillRect(0,0,768,768);
  function dot(x,y,r,c){
    ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
  }
  if(mood==='sunset'||mood==='night'){
    if(mood==='night')for(let i=0;i<210;i++)dot(rand()*768,rand()*378,rand()*1.2,'#fff7e3ab');
    dot(490,256,mood==='night'?30:57,'#fff2cd');
    if(mood==='night')dot(502,244,27,mid);
  }
  for(let layer=0;layer<3;layer++){
    ctx.globalAlpha=.26+layer*.19;
    ctx.fillStyle=dark;ctx.beginPath();ctx.moveTo(0,480);
    let dy=0;
    for(let x=0;x<=768;x+=3){
      dy=dy*.95+rand()*5-2.5;
      ctx.lineTo(x,339+layer*42+dy+40*Math.sin(x*.012+layer)+12*Math.sin(x*.023));
    }
    ctx.lineTo(768,480);ctx.fill();
  }
  ctx.globalAlpha=1;
  if(mood==='sunset'){
    ctx.fillStyle=dark;ctx.fillRect(0,403,768,5);
    for(const x of [172,367]){
      ctx.fillRect(x,326,7,158);
      for(let i=-95;i<99;i+=5)ctx.fillRect(x+i,329+68*(1-(1-Math.abs(i)/100)**2),1,75-68*(1-(1-Math.abs(i)/100)**2));
    }
  }
  if(mood==='rain'){
    ctx.fillStyle=dark;
    ctx.fillRect(270,248,3,192);
    for(let i=0;i<5;i++){
      const y=295+28*i,w=36+8*i;
      ctx.fillRect(247,y,49,31);
      ctx.beginPath();ctx.moveTo(271,y-29);ctx.quadraticCurveTo(305,y,271+w,y-6);
      ctx.lineTo(271+w*.73,y+4);ctx.lineTo(271-w*.73,y+4);
      ctx.lineTo(271-w,y-6);ctx.quadraticCurveTo(240,y,271,y-29);ctx.fill();
    }
  }
  for(let x=0;x<768;){
    const w=13+Math.floor(rand()*24),h=18+rand()**2*(mood==='night'?212:49);
    ctx.fillStyle=rand()<.55?dark:top;
    ctx.fillRect(x,480-h,w,h);
    if(mood==='snow'){ctx.fillStyle=light;ctx.fillRect(x,477-h,w,4);}
    for(let j=0;j<h-7;j+=7)for(let i=4;i<w-3;i+=5)if(rand()>.72){
      ctx.fillStyle=rand()>.6?'#ffe5a5':'#ffcf8a77';ctx.fillRect(x+i,477-h+j+9,2,3);
    }
    x+=w;
  }
  ctx.fillStyle=water;ctx.fillRect(0,480,768,288);
  for(let i=0;i<1400;i++){
    const x=rand()*768, y=rand()*288;
    ctx.fillStyle=Math.abs(x-490)<rand()*(48+y*.14)?'#fff2ca99':rand()<.4?'#efffff33':'#122b4126';
    ctx.fillRect(x,y+480,rand()*29,rand()*2);
  }
  for(let i=0;i<570;i++){
    const x=rand()*768,y=rand()*768;
    if(mood==='snow')dot(x,y,rand()**2*3+.6,'#ffffffdf');
    if(mood==='rain'){
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-3,y+rand()*23);ctx.strokeStyle='#d9f5ff6b';ctx.stroke();
    }
  }
}
export function buildVista(hull,k){
  const map=k.texture(768,768,()=>{});
  const view=new T.Mesh(new T.CircleGeometry(.775,80),new T.MeshBasicMaterial({map,toneMapped:false}));
  view.position.set(0,1.95,.079);
  view.visible=false;
  view.raycast=()=>{};
  hull.add(view);
  let previous;
  return mood=>{
    view.visible=!!palettes[mood];
    if(!view.visible || previous===mood)return;
    landscape(map.image.getContext('2d'),mood);
    map.needsUpdate=true;previous=mood;
  };
}
