import * as T from './vendor/three.module.js';
import { catalogue, RATE, NIGHT_RATE } from './galaxy.js';

// Day uses the cover's paper print. Night retains the natural colour of
// the star clouds and dust lanes behind a separate layer of nearby stars.
// All sky layers are in display space, independent of the room's lamps.
const diskVertex=`
  varying vec2 paper;
  void main(){
    paper=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const diskFragment=`
  varying vec2 paper;
  uniform sampler2D printMap,midnightMap;
  uniform float clock,night;
  void main(){
    vec2 p=paper-.5;
    float rim=1.-smoothstep(.31,.495,length(p));
    if(rim<=0.) discard;
    vec2 drift=vec2(.009*sin(.21*clock),-.012*cos(.21*clock));
    vec3 sky=vec3(0.);
    // Only the Travel sunset needs both exposures.
    if(night<1.){
      float turn=.058*sin(.145*clock);
      vec3 ink=texture2D(printMap,.5+p*.954+turn*vec2(p.y,-p.x)+drift).rgb;
      float lum=dot(ink,vec3(.30,.59,.11));
      float dust=smoothstep(.62,.96,lum);
      sky=mix(vec3(.64,.746,.865),vec3(.89,.932,.962),dust);
      sky+=vec3(.074,.04,.017)*smoothstep(.96,1.,lum);
    }
    if(night>0.)sky=mix(sky,texture2D(midnightMap,.5+p*.954+drift*.54).rgb,night);
    gl_FragColor=vec4(sky,rim);
  }`;

// A tilted disk in world space. The same seeded catalogue, orbital speed,
// depth projection and twinkle phases animate the cover and the windows.
const starVertex=`
  uniform float clock,night,pixels;
  uniform vec2 orbit;
  attribute vec4 star;
  varying float opacity,flare;
  varying vec3 tint;
  void main(){
    vec2 disk=vec2(dot(position.xy,vec2(orbit.x,-orbit.y)),dot(position.xy,orbit.yx));
    float z=disk.y*.9001+position.z*.4357;
    float depth=1./(1.-.062*z);
    vec2 p=vec2(disk.x,(disk.y-position.z*2.067)*.55)*depth;
    p=mat2(.985,.37,-.081,.985)*p+vec2(0.,.085);
    if(star.w>.5) p=position.xy;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p*.5,0.,1.);
    float flash=.77+.23*sin(star.y+clock*(.83+.09*star.y));
    float fade=1.-smoothstep(.72,1.,length(p));
    flare=step(8.,star.x);
    float heat=fract(star.y*13.7);
    vec3 spectrum=heat<.22 ? vec3(1.,.69,.41) : heat<.57 ? vec3(.56,.78,1.) : vec3(.96,.95,1.);
    tint=mix(vec3(1.,.998,.98),spectrum,night);
    opacity=flash*fade*star.z*mix(1.36,.53,night);
    gl_PointSize=max(min(1.4,pixels*1.6),star.x*pixels*depth*(.84+.29*flash)*mix(1.34,1.,night));
  }`;
const starFragment=`
  varying float opacity,flare;
  varying vec3 tint;
  uniform float night;
  void main(){
    vec2 p=abs(gl_PointCoord*2.-1.);
    float r=length(p);
    float beam=max(0.,1.-min(p.x,p.y)*14.)*max(0.,1.-r);
    float core=1.-smoothstep(.14,1.,r);
    float glow=exp(-4.9*r)+1.26*mix(beam*beam,exp(-86.*r*r),night);
    gl_FragColor=vec4(tint,min(1.,opacity*mix(core,glow,flare)));
  }`;

function particles(list) {
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(list.flatMap(s=>[s.x,s.y,s.z]),3));
  geometry.setAttribute('star',new T.Float32BufferAttribute(list.flatMap(s=>[s.size,s.phase,s.alpha,s.field?1:0]),4));
  return geometry;
}

export function buildSky({wallpaper,milkyWay},signal) {
  const scene=new T.Scene();
  const print=new T.Texture(wallpaper);
  const midnight=new T.Texture(milkyWay);
  if(wallpaper)print.needsUpdate=true;
  if(milkyWay)midnight.needsUpdate=true;
  const uniforms={
    printMap:{value:print},midnightMap:{value:midnight},night:{value:0},clock:{value:0},
    pixels:{value:1},orbit:{value:new T.Vector2(1,0)},
  };
  const sky=new T.Group();
  scene.add(sky);
  function material(vertexShader,fragmentShader) {
    return new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,
      depthWrite:false,depthTest:false,transparent:true,toneMapped:false});
  }
  const haze=material(`
    varying vec3 ray;
    void main(){
      ray=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,`
    varying vec3 ray;
    uniform float night;
    void main(){
      vec3 d=normalize(ray);
      float wash=.5+.5*sin(4.*d.y+2.*d.z-1.6*d.x);
      vec3 day=mix(vec3(.91,.944,.974),vec3(.973,.985,.996),wash);
      vec3 dark=mix(vec3(.011,.023,.065),vec3(.035,.065,.14),wash);
      gl_FragColor=vec4(mix(day,dark,night),1.);
    }`);
  haze.side=T.BackSide;
  const dome=new T.Mesh(new T.SphereGeometry(95,32,20),haze);
  dome.renderOrder=-3;
  sky.add(dome);
  const dust=material(diskVertex,diskFragment);
  const sparkle=material(starVertex,starFragment);
  const paper=new T.PlaneGeometry();
  const field=particles(catalogue(9300).stars);
  // The long panes frame separate stretches of the arms. The library
  // porthole, skylight and cutaway look out in other directions.
  function patch(yaw,pitch,tilt,width,height){
    const frame=new T.Group();
    frame.rotation.set(pitch,-yaw,tilt,'YXZ');
    sky.add(frame);
    const disk=new T.Mesh(paper,dust);
    disk.visible=!!(wallpaper || milkyWay);
    disk.renderOrder=-2;
    disk.position.z=-55;
    disk.scale.set(width*55,height*55,1);
    const points=new T.Points(field,sparkle);
    points.renderOrder=-1;
    points.position.z=-54;
    points.scale.set(width*54,height*54,1);
    frame.add(disk,points);
  }
  patch(.016,.15,.112,1.46,.68);
  patch(1.76,.14,-.36,1.73,.79);
  patch(-1.63,.105,.23,1.14,.56);
  // Portrait screens see the forward edge of the skylight even at rest.
  patch(0,1.23,-.22,2.34,1.48);
  patch(-.38,-1.12,-.05,2.85,1.56);

  signal.addEventListener('abort',()=>{
    for(const item of [dome.geometry,haze,paper,dust,print,midnight,field,sparkle])item.dispose();
  },{once:true});
  return {
    scene,
    position(camera,night,scale) {
      sky.position.copy(camera.position);
      uniforms.night.value=Math.min(1,night/.9);
      uniforms.pixels.value=scale*T.MathUtils.clamp(58/camera.fov,.6,1.7);
    },
    tick(t) {
      uniforms.clock.value=t;
      const angle=t*T.MathUtils.lerp(RATE,NIGHT_RATE,uniforms.night.value);
      uniforms.orbit.value.set(Math.cos(angle),Math.sin(angle));
    },
  };
}
