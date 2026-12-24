// Soft occlusion at the scale of paper edges, feet and the gaps between keys.
// One scene draw supplies both the image and depth. Reconstruct view positions
// using the actual off-centre projection (also used by the chapter close-ups).
import * as T from './vendor/three.module.js';

const vertexShader = `
  varying vec2 p;
  void main() {
    p=uv;
    gl_Position=vec4(position.xy,0.,1.);
  }`;
const estimate = `
  uniform sampler2D zBuffer;
  uniform mat4 unproject;
  uniform vec2 texel;
  uniform float focal;
  varying vec2 p;
  vec3 positionAt(vec2 at) {
    float z=texture2D(zBuffer,at).x;
    vec4 pos=unproject*vec4(vec3(at,z)*2.-1.,1.);
    return pos.xyz/pos.w;
  }
  // Use the nearer neighbour to avoid dark fringes at foreground silhouettes.
  vec3 tangentAt(vec2 pixel,vec3 c,vec2 stepUV) {
    vec3 a=positionAt(pixel+stepUV)-c, b=c-positionAt(pixel-stepUV);
    return abs(a.z)<abs(b.z)?a:b;
  }
  void main(){
    // The reduced occlusion pass can land between depth texels. Reconstruct
    // all three points at pixel centres to avoid stripes on curved leather.
    vec2 pixel=(floor(p/texel)+.5)*texel;
    vec3 c=positionAt(pixel);
    if(c.z < -52.) { gl_FragColor=vec4(1.); return; }
    vec3 n=normalize(cross(tangentAt(pixel,c,vec2(texel.x,0.)),tangentAt(pixel,c,vec2(0.,texel.y))));
    float turn=6.2831853*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    vec2 dir=vec2(cos(turn),sin(turn));
    float radius=clamp(-focal*.31/c.z,6.,85.);
    float occ=0.;
    for(int i=0;i<16;i++) {
      float t=(float(i)+.5)/16.;
      vec2 at=pixel+dir*texel*(1.7+t*t*radius);
      vec3 v=positionAt(at)-c;
      float d2=dot(v,v);
      float cosine=dot(n,v)*inversesqrt(max(d2,.0000001));
      occ+=max(cosine-.105,0.)*(1.-smoothstep(.0002,.115,d2));
      dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
    }
    gl_FragColor=vec4(clamp(1.-occ*.16,.23,1.),0.,0.,1.);
  }`;
const compose = `
  #include <tonemapping_pars_fragment>
  uniform sampler2D colorBuffer;
  uniform sampler2D zBuffer;
  uniform sampler2D shade;
  uniform vec2 stepUV;
  uniform float nearPlane;
  uniform bool moving;
  varying vec2 p;
  void main(){
    vec4 sampleColor=texture2D(colorBuffer,p);
    float coverage=sampleColor.a;
    vec3 light=sampleColor.rgb/max(coverage,.0001);
    float z=texture2D(zBuffer,p).r;
    if(!moving && z < 1.) {
      float sum=0., weights=0.;
      // A small depth-aware filter smooths the penumbra without smudging
      // printed matter or bleeding silhouettes into the view outside.
      for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) {
        vec2 delta=vec2(float(x),float(y));
        vec2 at=p+delta*stepUV;
        float jump=abs(texture2D(zBuffer,at).r-z);
        float w=(1.-.23*dot(delta,delta))/(1.+jump*170.*nearPlane/max(1.-z,.0001));
        sum+=w*texture2D(shade,at).r;
        weights+=w;
      }
      float ao=sum/weights;
      light*=mix(vec3(.22,.19,.16),vec3(1.),ao);
    }
    gl_FragColor=vec4(NeutralToneMapping(light),coverage);
    // Retain detail in charcoal cloth and ink through the tone mapper's toe.
    gl_FragColor.rgb+=light*.30*(1.-smoothstep(.0,.097,max(light.x,max(light.y,light.z))));
    gl_FragColor=sRGBTransferOETF(gl_FragColor);
    gl_FragColor.rgb*=coverage;
  }`;

export function roomLight(renderer,camera,software,signal,sky) {
  // The room is drawn on demand. Keep the buffers across frames, and give
  // interactive drags a smaller pixel budget in the caller.
  const hdr=renderer.extensions.has('EXT_color_buffer_float');
  const gl=renderer.getContext();
  const counts=gl.getInternalformatParameter(gl.RENDERBUFFER,hdr?gl.RGBA16F:gl.RGBA8,gl.SAMPLES);
  const type=hdr?T.HalfFloatType:T.UnsignedByteType;
  const image=new T.WebGLRenderTarget(1,1,{
    type,samples:Math.min(counts[0]||0,4),
    depthTexture:new T.DepthTexture(1,1),
  });
  const draft=new T.WebGLRenderTarget(1,1,{type});
  const shade=new T.WebGLRenderTarget(1,1,{depthBuffer:false,format:T.RedFormat});
  // Cache the lit foreground in premultiplied display colour. Only the
  // moving sky and one quad need to draw between room interactions.
  const foreground=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  const uniforms={
    toneMappingExposure:{value:renderer.toneMappingExposure},
    zBuffer:{value:image.depthTexture},colorBuffer:{value:image.texture},shade:{value:shade.texture},
    texel:{value:new T.Vector2()},stepUV:{value:new T.Vector2()},
    unproject:{value:camera.projectionMatrixInverse},focal:{value:0},nearPlane:{value:0},moving:{value:false},
  };
  const shader=fragmentShader=>new T.ShaderMaterial({
    vertexShader,fragmentShader,uniforms,toneMapped:false,depthWrite:false,depthTest:false,
  });
  const ambient=shader(estimate),finish=shader(compose);
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),ambient);
  quad.frustumCulled=false;
  const screen=new T.OrthographicCamera();
  const overlay=new T.ShaderMaterial({
    uniforms:{room:{value:foreground.texture}},vertexShader,
    fragmentShader:`uniform sampler2D room; varying vec2 p;
      void main(){gl_FragColor=texture2D(room,p);}`,
    depthWrite:false,depthTest:false,toneMapped:false,transparent:true,premultipliedAlpha:true,
  });
  const layer=new T.Mesh(quad.geometry,overlay);
  layer.frustumCulled=false;
  layer.renderOrder=1;
  sky.add(layer);
  signal.addEventListener('abort',()=>{
    for(const resource of [image,draft,shade,ambient,finish,quad.geometry,overlay,foreground])resource.dispose();
  },{once:true});
  return (scene,w,h,fast)=>{
    // Keep the full-resolution attachments allocated during interaction.
    // The draft path needs neither multisampling nor the occlusion pass.
    const buffer=fast?draft:image;
    buffer.setSize(w,h);
    uniforms.moving.value=fast;
    uniforms.colorBuffer.value=buffer.texture;
    renderer.setRenderTarget(buffer);
    renderer.render(scene,camera);
    if(!fast){
      const factor=software ? .5 : .67;
      shade.setSize(Math.ceil(w*factor),Math.ceil(h*factor));
      uniforms.texel.value.set(1/w,1/h);
      uniforms.stepUV.value.set(1/shade.width,1/shade.height);
      uniforms.focal.value=h*.5*camera.projectionMatrix.elements[5];
      uniforms.nearPlane.value=camera.near;
      renderer.setRenderTarget(shade);
      quad.material=ambient;
      renderer.render(quad,screen);
    }
    foreground.setSize(w,h);
    renderer.setRenderTarget(foreground);
    quad.material=finish;
    renderer.render(quad,screen);
    renderer.setRenderTarget(null);
  };
}

// Broad window reflections and a narrow warm ceiling strip. Evaluate only for
// exposed metal; painted surfaces and suede keep their own diffuse response.
export function reflectWindows(material) {
  if(!material.isMeshStandardMaterial || material.metalness<.2)return;
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 reflected=inverseTransformDirection(reflect(-normalize(vViewPosition), normal),viewMatrix);
      float blur=material.roughness;
      float panes=smoothstep(.5-blur*.6,.92,max(abs(reflected.x),-reflected.z));
      float glass=panes*(1.-smoothstep(.12,.14+blur,abs(reflected.y-.15)));
      float trim=1.-smoothstep(.005,.035+.24*blur,abs(reflected.y-.61));
      float glint=1.-smoothstep(.006,.016+.11*blur,abs(reflected.y-.35));
      vec3 bounced=vec3(.047,.038,.03)+glass*vec3(.59,.618,.65)+trim*vec3(.89,.73,.53)
        +glint*panes*vec3(.96,.96,.92);
      outgoingLight+=material.specularColor*bounced;
      #include <opaque_fragment>`);
  };
}
