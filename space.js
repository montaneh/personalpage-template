// Paint the distant field once per resize. The moving orbital points live in the SVG.
function starfield(host) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  host.append(canvas);
  function paint() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    const scale = Math.min(2,devicePixelRatio);
    canvas.width = w*scale;
    canvas.height = h*scale;
    ctx.scale(scale,scale);
    let seed = 962;
    const rand = () => (seed=seed*16807%2147483647)/2147483647;
    for (let i=0;i<w*h/500;i++) {
      const u=rand(), v=rand(), x=u*w, y=v*h;
      const d=Math.hypot((u-.779)*1.6,v-1.88)-1.602;
      const k=rand()**5;
      ctx.globalAlpha=(.22+.75*k)*(d<0?.19:1);
      ctx.fillStyle=rand()<.15?'#ffdfb5':'#d2e7ff';
      const r=.4+rand()*.6+k*.7;
      ctx.fillRect(x,y,r,r);
      if (k>.91 && d>0) {
        const halo=ctx.createRadialGradient(x,y,0,x,y,7);
        halo.addColorStop(0,'#e6f6ff');
        halo.addColorStop(.25,'#97c8ff55');
        halo.addColorStop(1,'#618bc600');
        ctx.fillStyle=halo;
        ctx.fillRect(x-7,y-7,14,14);
      }
    }
    ctx.strokeStyle='#bedaff';
    ctx.lineWidth=.75;
    for(let x=w*.045;x<w;x+=w*.13) for(let y=h*.235;y<h;y+=h*.26){
      ctx.globalAlpha=.38;
      ctx.beginPath();
      ctx.moveTo(x-3,y);ctx.lineTo(x+3,y);
      ctx.moveTo(x,y-3);ctx.lineTo(x,y+3);ctx.stroke();
    }
  }
  new ResizeObserver(paint).observe(host);
  paint();
}

export function createPortraitMotion(home) {
  const portrait=home.querySelector('.portrait');
  let enabled=false;
  function position(event) {
    if (!enabled || event.pointerType!=='mouse') return;
    portrait.style.setProperty('--dx', (event.clientX/innerWidth-.5)*14+'px');
    portrait.style.setProperty('--dy', (event.clientY/innerHeight-.5)*9+'px');
  }
  function center() {
    portrait.style.removeProperty('--dx');
    portrait.style.removeProperty('--dy');
  }
  home.addEventListener('pointermove',position,{passive:true});
  home.addEventListener('pointerleave',center);
  return {
    setEnabled(value) {
      enabled=value;
      if (!enabled) center();
    }
  };
}

export function createSpace(home,t,toggleMotion) {
  const find=s=>home.querySelector(s);
  const moon=find('#now-cat'), detail=find('#now-detail'), pause=find('.sky-pause');
  starfield(find('#sky'));
  pause.onclick=toggleMotion;
  function setNow(open){
    detail.hidden=!open;
    moon.setAttribute('aria-expanded',String(open));
  }
  moon.onclick=()=>setNow(detail.hidden);
  function outside(e){

    if (!e.target.closest('.cat-orbit')) setNow(false);
  }
  home.addEventListener('pointerdown',outside);
  home.addEventListener('focusin',outside);
  return {
    setEnabled(){},
    setPaused(value){home.classList.toggle('still',value);},
    refresh(label){
      pause.title=label;
      pause.setAttribute('aria-label',label);

    },
    orbit:{
      sync(){},measure(){},
      active:()=>!detail.hidden,
      escape(){ if(!detail.hidden)moon.focus(); setNow(false);},
      reset(){setNow(false);}
    }
  };
}
