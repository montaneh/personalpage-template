import * as T from './vendor/three.module.js';

const tau=2*Math.PI;

// Loft rounded sections from the underside to the crown. Project the hide
// and veneer across the whole face so neither has a radial seam at the top.
function cushion(parent,material,shape,profile,exponent) {
  const positions=[],uv=[],indices=[],n=72;
  // Subdivide broad sections so the wood follows the leather even on
  // the inside of the bend. Each pole is shared by the whole ring.
  function ring([width,height,depth]){
    const start=positions.length/3;
    const count=width?n:1;
    for(let i=0;i<count;i++){
      const c=Math.cos(tau*i/n),s=Math.sin(tau*i/n);
      const r=(Math.abs(c)**exponent+Math.abs(s)**exponent)**(-1/exponent);
      const u=c*r*width,v=s*r*height;
      positions.push(...shape(u,v,depth));
      uv.push(.5+.49*u,.5+.49*v);
    }
    if(!start)return;
    for(let i=0;i<n;i++){
      const next=(i+1)%n;
      if(start===1) indices.push(0,start+next,start+i);
      else if(count===1) indices.push(start-n+i,start-n+next,start);
      else indices.push(start-n+i,start-n+next,start+i,start-n+next,start+next,start+i);
    }
  }
  ring(profile[0]);
  for(let i=1;i<profile.length;i++){
    const before=profile[i-1],after=profile[i];
    const steps=Math.ceil(Math.abs(after[0]-before[0])/.1);
    for(let j=1;j<steps;j++)ring(before.map((a,k)=>a+(after[k]-a)*j/steps));
    ring(after);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  g.computeVertexNormals();
  parent.add(new T.Mesh(g,material));
}

// A single bent walnut shell carries the back. Its ends turn forward and
// fall away at the elbows. The seat and back share a rolled leather edge.
export function buildChair(root,k) {
  const {group,box,mat,cyl,shadow,walnut}=k;
  const brass=mat(0xbd955f,.45,.44),rubber=mat(0x211c18,.69,.04);
  const leather=k.leather(0xc2231a);
  function back(u,v,d) {
    const a=1.26*u,r=.369+.006*v-d;
    return [r*Math.sin(a),.775+.194*v-u*u*(.059+.025*v),.064-r*Math.cos(a)-.022*v];
  }
  function seat(u,v,d) {
    return [(.341-.012*v)*u,.381+d*.81+.016*(u*u+v*v),.022-.311*v];
  }
  // A small reveal of wood around the leather, with a softly radiused lip.
  const shell=[[0,0,-.021],[.36,.36,-.021],[.69,.69,-.021],[.975,.96,-.021],
    [1,1,-.013],[1,1,0],[.985,.975,.005],[.78,.78,.005],[0,0,.005]];
  cushion(root,walnut,back,shell,3.8);
  cushion(root,walnut,seat,shell,2.86);
  cushion(root,leather,back,[
    [0,0,0],[.91,.88,0],[.972,.93,.009],[.973,.938,.024],[.96,.92,.04],
    [.949,.901,.046],[.942,.889,.044],[.94,.887,.05],
    [.928,.87,.053],[.87,.79,.059],[.72,.64,.062],[.53,.46,.064],
    [.35,.31,.064],[.18,.16,.064],[0,0,.064],
  ],3.8);
  cushion(root,leather,seat,[
    [0,0,0],[.91,.91,0],[.976,.976,.015],[1.005,1.005,.044],[1.01,1.01,.073],
    [1.005,1.005,.087],[.997,.997,.088],[1.002,1.002,.093],
    [.995,.995,.098],[.956,.956,.116],[.873,.873,.126],[.71,.71,.13],
    [.5,.5,.128],[.24,.24,.121],[0,0,.12],
  ],2.86);
  for(const side of [-1,1]){
    const stay=box(root,side*.194,.51,-.213,.028,.273,.019,brass,.007);
    stay.rotation.set(-.22,-side*.59,0);
  }

  // Swivel and five low, tapering brass feet. The casters rest on the rug.
  shadow(root,0,.003,0,1.06,1.06,.62);
  cyl(root,0,.352,0,.104,.028,rubber,32,.144);
  cyl(root,0,.245,0,.032,.206,brass);
  cyl(root,0,.154,0,.056,.106,brass,24,.048);
  for(let i=0;i<5;i++){
    const foot=group(root);
    foot.rotation.y=i*tau/5+.24;
    const spoke=box(foot,.175,.116,0,.334,.043,.054,brass,.014);
    const p=spoke.geometry.attributes.position;
    for(let j=0;j<p.count;j++){
      const taper=1-p.getX(j)*1.38;
      p.setXYZ(j,p.getX(j),p.getY(j)*taper,p.getZ(j)*taper);
    }
    spoke.geometry.computeVertexNormals();
    spoke.rotation.z=-.195;
    cyl(foot,.322,.077,0,.018,.038,brass,16);
    const wheel=group(foot,.322,.035,0);
    wheel.rotation.y=.52;
    cyl(wheel,0,0,0,.035,.044,rubber,24).rotation.x=Math.PI/2;
    cyl(wheel,0,0,0,.019,.048,brass,20).rotation.x=Math.PI/2;
    shadow(foot,.322,.004,0,.146,.14,.81);
  }
}
