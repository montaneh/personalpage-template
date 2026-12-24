import * as T from './vendor/three.module.js';

export function buildLogs(parent,k) {
  let seed=93491;
  const rand=()=>(seed=seed*16807%2147483647)/2147483647;
  const field=Float32Array.from({length:65536},rand);
  const at=(x,y)=>field[(x&255)+((y&255)<<8)];
  function noise(x,y) {
    const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
    return (at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v;
  }
  const clamp=x=>Math.max(0,Math.min(1,x)),tau=2*Math.PI;
  const pulses=[];
  // Char flakes and their fissures share coordinates in the relief and heat maps.
  function surface(w,h,end) {
    let glow;
    const map=k.texture(w,h,c=>{
      const ash=c.createImageData(w,h); glow=c.createImageData(w,h);
      const a=ash.data,b=glow.data;
      for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
        const coarse=noise(x/74,y/50),fine=noise(x/8,y/5),dust=rand();
        let value,fire;
        if(!end) {
          const t=(y+coarse*27+noise(x/25,y/27)*9+fine*3+dust*1.2)/12;
          const s=(x+noise(x/18,y/17)*16+fine*5+dust*2)/34;
          const row=Math.floor(t),col=Math.floor(s);
          let nearest=9,second=9,key=0;
          for(let v=row-1;v<=row+1;v++)for(let u=col-1;u<=col+1;u++){
            const dx=u+.09+at(u,v)*.82-s,dy=v+.09+at(u+43,v)*.82-t;
            const d=dx*dx+dy*dy;
            if (d<nearest){second=nearest;nearest=d;key=at(u,v+27);}
            else if(d<second)second=d;
          }
          const gap=(Math.sqrt(second)-Math.sqrt(nearest))*7;
          const cut=clamp(1.22-gap/(.32+key*1.4));
          const heat=clamp((coarse-.5)*2.6+.12*Math.cos(y/h*tau)+.56*(fine-.5)+.44*(key-.5));
          value=(15+key*26+noise(x/16,y/1.8)*17+fine*9+dust*21+Math.max(0,key+coarse-1.18)*95)*(1-.87*cut);
          fire=heat*(cut*(.47+dust*.65)+.24*Math.exp(-gap*.58)+.036*key);
        } else {
          const dx=x-w*.47,dy=y-h*.55;
          const r=Math.hypot(dx,dy)+3.2*coarse+1.7*fine;
          const angle=Math.atan2(dy,dx)/tau;
          const grain=Math.sin(r*1.37+noise(r/12,0)*5);
          const t=angle*15+noise(dx/41,dy/43)*.52+fine*.08+dust*.025;
          const cut=clamp(1-Math.abs(t-Math.round(t))*10)*clamp((r/w-at(Math.round(t),23)*.46)*17);
          value=(76+grain*19+fine*21+dust*32)*(1-.74*clamp((r/w-.21)*3.9))*(1-.92*cut);
          fire=clamp((coarse-.42)*2)*(cut+.47*clamp(1-Math.abs(r/w-.415)*39));
        }
        a[i]=value;a[i+1]=value*(end ? .78 : .91);a[i+2]=value*(end ? .59 : .85);a[i+3]=255;
        b[i]=fire*380;b[i+1]=fire*106;b[i+2]=fire*17;b[i+3]=255;
      }
      c.putImageData(ash,0,0);
    });
    const emissiveMap=k.texture(w,h,c=>c.putImageData(glow,0,0));
    const m=new T.MeshStandardMaterial({map,emissiveMap,emissive:0xffffff,bumpMap:map,bumpScale:.0026,roughness:.95});
    pulses.push(m);
    return m;
  }
  const bark=surface(896,360,false),cut=surface(224,224,true);
  function piece(points,uv,indices,m){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(indices);g.computeVertexNormals();
    parent.add(new T.Mesh(g,m));
  }
  function log(a,b,r,split,offset) {
    const start=new T.Vector3(...a),end=new T.Vector3(...b),axis=end.clone().sub(start);
    const z=new T.Vector3().crossVectors(axis,new T.Vector3(0,1,0)).normalize();
    const y=new T.Vector3().crossVectors(z,axis).normalize();
    const length=axis.length();
    const n=36,steps=Math.ceil(length*90),pos=[],uv=[],index=[];
    const angle=rand()*tau;
    for(let j=0;j<=steps;j++){
      const f=j/steps;
      const center=start.clone().lerp(end,f).addScaledVector(y,Math.sin(f*Math.PI)*.006);
      const cap=[],coords=[],tri=[];
      const edge=!j||j===steps;
      if(edge){cap.push(...center.toArray());coords.push(.5,.5);}
      for(let i=0;i<=n;i++){
        const p=(i%n)*tau/n,u=Math.sin(p),v=-Math.cos(p),face=Math.cos(p-split);
        const rad=r*Math.min(face>0 ? .62/face : 2,1+.07*Math.sin(3*p+angle)+.047*Math.sin(8*p+f*3)+.056*Math.sin(17*p+angle)+.07*noise(j*.24,i%n))*(1-.115*f-(edge ? .055 : 0));
        const point=center.clone().addScaledVector(y,rad*v).addScaledVector(z,rad*u);
        const skew=.008*Math.cos(p+angle)+(f>.5?-1:1)*u*r*.47;
        const chip=edge?(at(i%n,Math.floor(angle*19)+j)-.5)*.006:0;
        point.addScaledVector(axis,(skew*clamp(1-Math.min(f,1-f)*length/.05)+chip)/length);
        const l=pos.length/3;
        pos.push(...point.toArray());uv.push(offset+(offset>.1?1-f:f)*length*1.34,i/n);
        if(i<n&&j<steps)index.push(l,l+n+1,l+1,l+1,l+n+1,l+n+2);
        if(edge){
          cap.push(...point.toArray());coords.push(.5+.49*Math.cos(p+angle),.5+.49*Math.sin(p+angle));
          if(i<n)tri.push(0,i+(j?2:1),i+(j?1:2));
        }
      }
      if(edge)piece(cap,coords,tri,cut);
    }
    piece(pos,uv,index,bark);
  }
  log([-.33,.062,-.079],[.357,.068,-.072],.055,3.54,0);
  log([-.426,.063,-.046],[-.076,.076,.089],.051,2.82,.39);
  log([.03,.066,.087],[.416,.054,-.041],.046,4.75,.08);
  log([-.228,.15,.052],[.231,.108,-.049],.05,.54,.2);

  const coal=[0x090300,0x440902,0x941201,0xff4007,0xff8c18].map(emissive=>{
    const m=new T.MeshStandardMaterial({color:0x908680,roughness:.99,map:bark.map,bumpMap:bark.map,bumpScale:.0026,emissive});
    pulses.push(m);return m;
  });
  // A broken, hotter core behind a cooler scatter of cinders at the lip.
  for(let i=0;i<540;i++){
    const x=(rand()-.5)*.865,z=(rand()-.5)*.238;
    const power=clamp(1.55-3.05*Math.abs(x)-3.6*Math.abs(z));
    const size=(i<230 ? .012 : .002)+rand()*.012;
    const g=new T.IcosahedronGeometry(1,0);
    const p=g.attributes.position;
    for(let j=0;j<p.count;j++){
      const u=p.getX(j),v=p.getY(j),w=p.getZ(j),s=.73+.43*noise(u*5+w,v*5+i);
      p.setXYZ(j,u*s,v*s,w*s);
    }
    g.computeVertexNormals();
    const chip=new T.Mesh(g,coal[Math.floor((rand()**1.4)*4.95*(.18+.82*power))]);
    chip.scale.set(size*1.27,size*(.43+rand()*.41),size*.79);
    chip.rotation.set(.3*rand(),tau*rand(),.27*rand());
    chip.position.set(x,0,z);
    chip.position.y=-new T.Box3().setFromObject(chip,true).min.y+power*(i<230 ? .006 : rand()*.029);
    parent.add(chip);
  }
  function update(time,heat){
    pulses.forEach((m,i)=>{
      m.emissiveIntensity=heat*(1+.12*Math.sin(time*2.6+i*4)+.06*Math.sin(time*6.4+i*2));
    });
  }
  update(0,1);
  return update;
}
