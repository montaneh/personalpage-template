// In the sky plane, positive angles travel counterclockwise. The scene and its
// foreground share a clock; the inclined disk's long axis rises 10° to the right.
const TAU = 2 * Math.PI;
export const RATE = .05;
export const NIGHT_RATE = .009;
const TILT = TAU / 36;
const INCLINATION = 1.12;
const DEPTH = Math.sin(INCLINATION);
const FLATNESS = Math.cos(INCLINATION);

// In addition to the broad arms, narrower, curving dust lanes are shared by
// stars and gas. Their different orbital radii and elevations give them depth.
export function catalogue(count) {
  let seed = 41735;
  const random = () => ((seed = Math.imul(seed,1664525) + 1013904223 >>> 0) / 4294967296);
  const scatter = () => random() + random() + random() - 1.5;
  function particle(gas, i) {
    const phase = random() * TAU;
    if (!gas && i % 11 === 0) {
      return {x:random()*2.2-1.1, y:random()*2.2-1.1, z:0, phase, size:.7+random()**3*1.7, alpha:.54, field:true};
    }
    const arm = Math.floor(random()*3);
    const filament = Math.floor(random()*7);
    const radial = .022 + 1.09 * random() ** .79;
    const haze = random() < .19;
    const spread = (.26 + radial) * (haze ? .163 : .011 + random() ** 2 * .065);
    const arc = 3.8 * Math.log(.19 + radial) + arm * TAU / 3;
    const strand = .047 * Math.sin(13 * radial + arm) + .017 * Math.cos(28 * radial - filament);
    const r = radial + strand + .022 * (filament - 3) + scatter() * spread;
    const theta = arc + .13 * Math.sin(5 * radial - filament) + scatter() * spread;
    const density = .58 + .42 * Math.sin(radial * 26 + 2 * arm + filament * .4);
    const sparkle = !gas && random() < .0013;
    const fade = Math.min(1, (1.12 - radial) * 5);
    return {
      x: r * Math.cos(theta), y: r * Math.sin(theta),
      z: scatter() * spread * .66 + .022 * Math.sin(.83 * arc + arm),
      phase,
      size: gas ? .015 + random() ** 2 * .102 : sparkle ? 11 + random() * 19 : .72 + random() ** 3 * 2.16,
      alpha: fade * (gas ? .022 + .061 * density : sparkle ? 1 : .24 + random() * .73),
    };
  }
  return {
    stars: Array.from({length:count},(_,i)=>particle(false,i)),
    gas: Array.from({length:Math.ceil(count*.15)},(_,i)=>particle(true,i)),
  };
}

function canvas() {
  return document.createElement('canvas');
}

function buildSpace(THREE, surface, gl, sky) {
  const renderer = new THREE.WebGLRenderer({canvas:surface, context:gl, alpha:true});
  renderer.setClearColor(0,0);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1,1,1,-1,.1,20);
  camera.position.z = 5;
  const uniforms = {
    clock:{value:0}, night:{value:false}, density:{value:1}, pixels:{value:1}, aspect:{value:1},
    orbit:{value:new THREE.Vector2()}, tilt:{value:new THREE.Vector2(Math.cos(TILT), Math.sin(TILT))},
    incline:{value:new THREE.Vector2(FLATNESS, DEPTH)},
  };
  // Tilt an orbiting 3D cloud, then fit the projected ellipse to the viewport.
  // z influences perspective, point size and the brightness of the gas.
  const vertexShader = `
    attribute vec4 star;
    uniform float clock, density, pixels, aspect;
    uniform vec2 orbit, tilt, incline;
    varying float opacity, large, front;
    vec2 rotate(vec2 p, vec2 v) {return vec2(v.x*p.x - v.y*p.y, v.y*p.x + v.x*p.y);}
    void main() {
      vec3 p = position;
      float phase = star.y;
      float phaseFlow = phase * .2 + p.x * 8. + p.y * 9.;
      #ifdef MIST
        p.z += .027 * sin(.32 * clock + phaseFlow);
        p.xy += .012 * vec2(cos(.28 * clock + phaseFlow),sin(.23 * clock + phaseFlow));
      #endif
      vec2 disk = rotate(p.xy, orbit);
      vec2 yz = rotate(vec2(disk.y,p.z), incline);
      float z = yz.y;
      vec2 plane = vec2(disk.x * aspect, yz.x * .55 / incline.x);
      plane = rotate(plane, tilt);
      float perspective = 1. / (1. - z * .062);
      vec2 projected = vec2(plane.x / aspect,plane.y) * perspective + vec2(0.,.10);
      if(star.w > .5) {projected=p.xy;z=-1.;perspective=1.;}
      gl_Position = projectionMatrix * modelViewMatrix * vec4(projected,z,1.);
      front = .5 + .43 * z;
      float flash = .79 + .21 * sin(phase + clock * (.83 + .09 * phase));
      #ifdef MIST
        gl_PointSize = max(2.,star.x * pixels * perspective);
        opacity = star.z * (.86 + .14 * sin(clock * .28 + phaseFlow));
        large = 0.;
      #else
        gl_PointSize = max(1.,star.x * density * perspective * (.82 + flash * .26));
        opacity = flash * star.z;
        large = step(8.,star.x);
      #endif
    }`;
  const fragmentShader = `
    varying float opacity, large, front;
    uniform bool night;
    void main() {
      vec2 p = abs(gl_PointCoord * 2. - 1.);
      float r2 = dot(p,p);
      #ifdef MIST
        float dust = max(0.,exp(-4.8 * r2) - .008);
        gl_FragColor = vec4(mix(vec3(.55,1.,.84),vec3(1.,.78,.97),front), dust*opacity);
      #else
        float r = sqrt(r2);
        float beam = max(0.,1.-min(p.x,p.y)*12.) * max(0.,1.-r);
        float a = mix(1. - smoothstep(.14,1.,r),exp(-5.7*r)+1.74*beam*beam,large);
        vec3 tint = vec3(.96+.04*front,.97,1.);
        if (night) {
          tint = mix(vec3(.53,.77,1.),vec3(1.,.79,.54),smoothstep(.37,.77,front));
          if(large>.5) a=exp(-5.7*r)+exp(-94.*r2);
        }
        gl_FragColor = vec4(tint,min(1.,a*opacity));
      #endif
    }`;
  function layer(particles, gas) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(particles.flatMap(s=>[s.x,s.y,s.z]),3));
    geo.setAttribute('star',new THREE.Float32BufferAttribute(particles.flatMap(s=>[s.size,s.phase,s.alpha,s.field?1:0]),4));
    const material = new THREE.ShaderMaterial({
      uniforms, vertexShader, fragmentShader, defines:gas?{MIST:1}:{},
      transparent:true, depthWrite:false, depthTest:false,
    });
    const cloud = new THREE.Points(geo,material);
    cloud.frustumCulled = false;
    cloud.renderOrder = gas ? 0 : 1;
    scene.add(cloud);
    return cloud;
  }
  const layers = [layer(sky.gas,true),layer(sky.stars,false)];
  return {
    surface,
    resize(v) {
      renderer.setPixelRatio(v.ratio);
      renderer.setSize(v.width,v.height,false);
      uniforms.density.value = v.ratio;
      uniforms.pixels.value = v.scale * v.ratio;
      uniforms.aspect.value = v.width / v.height;
    },
    draw(v) {
      uniforms.clock.value = v.time;
      const angle = v.time * (v.night ? NIGHT_RATE : RATE);
      uniforms.orbit.value.set(Math.cos(angle),Math.sin(angle));
      uniforms.night.value = v.night;
      layers[0].visible = !v.night;
      renderer.render(scene,camera);
    },
    dispose() {
      for (const layer of layers) {
        layer.geometry.dispose();
        layer.material.dispose();
      }
      renderer.dispose();
    },
  };
}

// Immediate, low-power renderer using the same seeded particles and projection.
function buildPoster(sky, compact) {
  const surface = canvas();
  const c = surface.getContext('2d');
  const stars = sky.stars.slice(0,compact ? 1950 : 4600);
  const gas = sky.gas.slice(0,compact ? 425 : 860);
  const fog = canvas();
  fog.width = fog.height = 96;
  const brush = fog.getContext('2d');
  const gradient = brush.createRadialGradient(48,48,0,48,48,48);
  for (let i=0;i<=12;i++) gradient.addColorStop(i/12,(i<4?'rgba(255,205,247,':'rgba(148,255,216,')+Math.max(0,Math.exp(-4.8*(i/12)**2)-.008)+')');
  brush.fillStyle=gradient;
  brush.fillRect(0,0,96,96);
  const t = Math.cos(TILT), u = Math.sin(TILT);
  return {
    surface,
    resize(v) {
      surface.width = v.width * v.ratio;
      surface.height = v.height * v.ratio;
      c.setTransform(v.ratio,0,0,v.ratio,0,0);
    },
    draw(v) {
      const {width,height,time} = v;
      c.clearRect(0,0,width,height);
      c.fillStyle = '#fff8ff';
      const angle = time * (v.night ? NIGHT_RATE : RATE);
      const a = Math.cos(angle), b = Math.sin(angle);
      function paint(s, mist) {
        let x = s.x, y = s.y, z = s.z;
        let alpha = s.alpha;
        if (mist) {
          const flow = s.phase*.2 + x*8 + y*9;
          z += .027*Math.sin(.32*time+flow);
          x += .012*Math.cos(.28*time+flow);
          y += .012*Math.sin(.23*time+flow);
          alpha *= .86+.14*Math.sin(time*.28+flow);
        }
        const arc = x*b + y*a;
        const dx = (x*a - y*b) * width * .5;
        const dy = (arc*FLATNESS - z*DEPTH) * height * .275 / FLATNESS;
        const factor = 1/(1 - .062*(arc*DEPTH + z*FLATNESS));
        const px = width*.5 + (s.field ? x*width*.5 : (dx*t-dy*u)*factor);
        const py = height*.5 - (s.field ? y*height*.5 : (dx*u+dy*t)*factor+.05*height);
        if (mist) {
          const size = s.size*v.scale*factor*1.24;
          c.globalAlpha = alpha*2.15;
          c.drawImage(fog,px-size*.5,py-size*.5,size,size);
          return;
        }
        const flash = .79+.21*Math.sin(s.phase+time*(.83+.09*s.phase));
        const size = (v.night && s.size>8 ? 3 : s.size)*factor*(.82+flash*.26);
        if (v.night) c.fillStyle = arc>.48 ? '#ffcb90' : '#bedcff';
        c.globalAlpha = alpha*flash;
        if (size > 8) {
          c.beginPath();
          for (let k=0;k<8;k++) {
            const r = size*(k%2 ? .064 : .5);
            c.lineTo(px+Math.cos(k*Math.PI/4)*r,py+Math.sin(k*Math.PI/4)*r);
          }
          c.closePath();
          c.fill();
        } else c.fillRect(px,py,size*.72,size*.72);
      }
      if (!v.night) for (const puff of gas) paint(puff,true);
      for (const star of stars) paint(star,false);
      c.globalAlpha = 1;
    },
  };
}

export function createGalaxy(host, onTime = () => {}) {
  const compact = innerWidth < 670;
  const economical = navigator.connection?.saveData || navigator.deviceMemory <= 2 || navigator.hardwareConcurrency <= 2;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const sky = catalogue(compact ? 8500 : 21500);
  const poster = buildPoster(sky,compact);
  let painter = poster;
  let enabled = !motion.matches, paused = false, visible = true;
  let frame = 0, lastFrame = 0, started = false, disposed = false, section = 'home';
  const view = {time:0,night:document.documentElement.dataset.period==='night'};
  const canRun = () => enabled && !paused && visible && !document.hidden && !disposed;

  function resize() {
    view.width = Math.max(1,host.clientWidth);
    view.height = Math.max(1,host.clientHeight);
    view.scale = Math.sqrt(view.width * view.height);
    view.ratio = Math.min(devicePixelRatio,economical ? 1 : 1.5);
    painter.resize(view);
    painter.draw(view);
  }
  function mount(next) {
    const surface = next.surface;
    surface.setAttribute('aria-hidden','true');
    surface.style.cssText = 'width:100%;height:100%;pointer-events:none;display:block;position:absolute;inset:0';
    if (painter !== next) painter.dispose?.();
    painter.surface.remove();
    painter = next;
    host.appendChild(surface);
    resize();
  }
  async function enhance() {
    if (economical || started || !canRun()) return;
    started = true;
    try {
      const surface = canvas();
      const gl = surface.getContext('webgl2',{alpha:true,antialias:false,powerPreference:'low-power',failIfMajorPerformanceCaveat:true});
      if (!gl) return;
      const THREE = await import('./vendor/three.module.js');
      if (!canRun()) {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        started = false;
        return;
      }
      surface.addEventListener('webglcontextlost', () => {
        if (!disposed) mount(poster);
      }, {once:true});
      mount(buildSpace(THREE,surface,gl,sky));
    } catch {
      if (!disposed && painter !== poster) mount(poster);
    }
  }
  function animate(now) {
    frame = 0;
    if (!canRun()) return;
    frame = requestAnimationFrame(animate);
    const fps = section !== 'home' ? 18 : painter === poster ? 30 : 60;
    if (now - lastFrame < 1000/fps - 1) return;
    const dt = Math.min(.12,(now-lastFrame)/1000);
    lastFrame = now;
    view.time += dt;
    painter.draw(view);
    onTime(view.time);
  }
  function sync() {
    if (!canRun()) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else if (!frame) {
      lastFrame = performance.now();
      frame = requestAnimationFrame(animate);
      enhance();
    }
  }
  function preference() {
    enabled = !motion.matches;
    sync();
  }
  function daylight() {
    view.night = document.documentElement.dataset.period==='night';
    if (visible) painter.draw(view);
  }
  const bounds = new ResizeObserver(resize);
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  bounds.observe(host);
  observer.observe(host);
  document.addEventListener('visibilitychange',sync);
  document.addEventListener('daylightchange',daylight);
  motion.addEventListener('change',preference);
  mount(poster);
  onTime(0);
  sync();
  return {
    setEnabled(value) { enabled = Boolean(value); sync(); },
    setPaused(value) { paused = Boolean(value); sync(); },
    setPage(id) { section = id; },
    destroy() {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      bounds.disconnect();
      document.removeEventListener('visibilitychange',sync);
      document.removeEventListener('daylightchange',daylight);
      motion.removeEventListener('change',preference);
      painter.dispose?.();
      painter.surface.remove();
    },
  };
}
