import * as T from './vendor/three.module.js';
// Separate flame fronts wind between the fuel, with higher temperatures near
// the mixing boundary. Turbulence is advected upwards as each front narrows.
const flame=`
  uniform sampler2D turbulence;
  uniform float time,heat,seed;
  varying vec2 p;
  vec2 flow(vec2 q){return texture2D(turbulence,q*.0078125).xy-.5;}
  void main(){
    float x=p.x, y=p.y;
    float t=time*1.33+seed*83.6;
    float height=(.72+.09*sin(t*2.3+seed)+.08*sin(t*4.7+1.2))*(.46+heat*.62);
    float v=y/height;
    vec2 q=vec2(8.8*x+seed*41.,v*2.5-t*1.7);
    vec2 wind=flow(q*.88)+.42*flow(q*2.09+vec2(2.1,-t))+.19*flow(q*5.34+vec2(0.,-t*.87));
    float u=x+.115*wind.x*(v+.14)+.028*sin(v*5.-t)*v;
    vec2 curl=flow(vec2(u*14.+seed*41.,v*4.6-t*3.65)+wind*.75);
    float stretch=v+(.56*wind.y+.18*curl.y)*smoothstep(0.,.72,v);
    float ridges=abs(fract(7.1*u+.41*wind.y+.17*curl.x+.2*seed)-.5)*2.;
    float mound=1.-smoothstep(.08,.49,abs(u-.5));
    float envelope=.22+.54*mound+.18*sin(16.8*u+seed*8.)+.096*cos(41.*u+t*3.);
    float field=.87*(envelope-stretch) - ridges*(.44+.36*v)+.105*curl.y;
    float burn=smoothstep(-.105,.125,field);
    float halo=exp(-4.8*abs(field));
    float edge=(1.-smoothstep(.37,.5,abs(x-.5)))*smoothstep(.0,.12,y)*(1.-smoothstep(.81,.99,y));
    float hot=clamp(1.22-1.15*v+.26*wind.y-.33*ridges,0.,1.);
    vec3 amber=vec3(1.65,.186,.001);
    vec3 core=vec3(3.1,2.22,.32);
    vec3 radiance=mix(amber,core,hot*hot)*burn*(.81+.43*curl.y+.24*wind.x+.18*sin(23.*v+19.*wind.y)) + halo*vec3(.34,.068,.002);
    gl_FragColor=vec4(radiance,edge*heat*(.9-.25*y));
  }
`;
export function buildFlames(root,k){
  let seed=1893;
  const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  const data=new Uint8Array(128*128*4);
  for(let i=0;i<data.length;i++)data[i]=rnd()*255;
  const noise=new T.DataTexture(data,128,128);
  noise.magFilter=noise.minFilter=T.LinearFilter;noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.needsUpdate=true;
  const time={value:0},heat={value:1};
  const fire=k.group(root);fire.userData.dynamic=true;
  for (const [i,w,h,z] of [[0,.92,.382,-.107],[1,.88,.362,-.015],[2,.67,.249,.066]]){
    const geo=new T.PlaneGeometry(w,h,48,12);
    const a=geo.attributes.position;
    for(let j=0;j<a.count;j++){
      const x=a.getX(j),y=a.getY(j)+h*.5;
      a.setXYZ(j,x,y+.038,z+Math.sin(x*24+3*i+y*12)*.021+y*.03);
    }
    const material=new T.ShaderMaterial({
      uniforms:{time,heat,turbulence:{value:noise},seed:{value:i*.873+1.}},
      vertexShader:'varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:flame,transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false,
    });
    material.forceSinglePass=true;
    const mesh=new T.Mesh(geo,material);mesh.renderOrder=5+i;fire.add(mesh);
  }
  const points=new Float32Array(22*3),colors=points.slice();
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(points,3));
  geo.setAttribute('color',new T.BufferAttribute(colors,3));
  const dust=new T.Points(geo,new T.PointsMaterial({size:.0026,vertexColors:true,blending:T.AdditiveBlending,depthWrite:false,transparent:true}));
  dust.renderOrder=8;dust.frustumCulled=false;dust.raycast=()=>{};fire.add(dust);
  const sparks=Array.from({length:22},()=>[rnd(),rnd(),rnd(),rnd()]);
  return (t,power)=>{
    time.value=t;heat.value=power;fire.visible=power>.015;
    sparks.forEach(([a,b,c,d],i)=>{
      const life=(a+t*(.28+.26*b))%1;
      const light=power*Math.sin(life*Math.PI)**2*(.2+1.7*d);
      points.set([.56*(c-.5)+life*.03*Math.sin(t*5+i),.113+life*.305,.11*(b-.35)],3*i);
      colors.set([1.8*light,.56*light,.046*light],3*i);
    });
    geo.attributes.position.needsUpdate=geo.attributes.color.needsUpdate=true;
  }
}
