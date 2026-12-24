import { brand, brandPair } from './profile.js';
import {createPianoAudio,defaults} from './desk-audio.js?v=analog2';
import {noteName,codeToNote} from './cabin-keys.js';

const voices=[
  ['sine','Sine','正弦'],['triangle','Triangle','三角波'],['square','Pulse','脉冲'],
  ['bell','Bell','电铃'],['organ','Organ','风琴'],['harp',...brandPair('instrument')],
];
const pattern=[60,64,69,74,72,67,62,67,57,60,64,71,69,64,62,59];
const initial=()=>({...defaults,tempo:3/7,mix:.55,gate:.6,octave:.5});
const labels={
  volume:['Volume','音量'],cutoff:['Filter','滤波截止'],attack:['Attack','起音'],release:['Release','释音'],
  resonance:['Resonance','共振'],drive:['Drive','过载'],pan:['Pan','左右声像'],tempo:['Tempo','速度'],
  tremolo:['Tremolo','颤音深度'],rate:['Tremolo rate','颤音速度'],vibrato:['Vibrato','颤振深度'],vibratoRate:['Vibrato rate','颤振速度'],
  bass:['Bass','低音'],mid:['Mid','中音'],treble:['Treble','高音'],detune:['Fine tune','微调音高'],octave:['Octave','八度'],mix:['Loop volume','伴奏音量'],
  reverb:['Reverb','混响'],room:['Room size','混响空间'],gate:['Note length','伴奏音长'],echo:['Echo','回声'],delayTime:['Delay time','回声间隔'],feedback:['Feedback','回声反馈'],
};
const adjustable=command=>command==='dial'||command==='slider';
const clamp=n=>Math.max(0,Math.min(1,n));

export function liveMarkup(zh) {
  const t=(en,cn)=>zh?cn:en;
  return `<section class="live-console" aria-label="${t('Play synthesizer','演奏合成器')}" hidden>
    <button data-live="back">← ${t('Back','返回')}</button>
    <div class="live-hint">${t('Play keys · Drag knobs and sliders','滑过琴键演奏 · 上下拖动旋钮和推子')}</div>
    <output data-note aria-label="${t('Notes','音符')}"></output>
    <div class="live-controls">
      <button data-live="voice"></button>
      <button data-live="sustain" aria-pressed="false">${t('Sustain','延音')}</button>
      <button data-live="loop" aria-pressed="false">${t('Loop','伴奏')}</button>
      <button data-live="minus" aria-label="${t('Slower','减速')}">−</button>
      <output data-tempo></output>
      <button data-live="plus" aria-label="${t('Faster','加速')}">+</button>
      <button data-live="reset" title="${t('Reset sound','恢复初始音色及节拍')}">${t('Reset','还原')}</button>
    </div>
  </section>`;
}

export function mountLive(root,{zh,canvas,signal,invalidate,exit,studio}) {
  const t=(en,cn)=>zh?cn:en;
  const button=id=>root.querySelector('[data-live='+id+']');
  const pitch=root.querySelector('[data-note]'), tempo=root.querySelector('[data-tempo]');
  const hint=root.querySelector('.live-hint'), guide=hint.textContent;
  const audio=createPianoAudio(()=>{hint.textContent=t('Audio unavailable','当前无法播放声音');});
  const strokes=new Map(), pointers=new Map(), sustained=new Map();
  const voiceName=idx=>voices[idx][zh?2:1];
  let bed,hover,voice=0,bpm=96,pedal=false,loop=false,timer,light,beat=-1;
  let patch=initial(),notice;
  const steps=pattern.map(()=>true);
  const transpose=midi=>midi+24*(patch.octave-.5);
  const play=(midi,options)=>audio.play(transpose(midi),voices[voice][0],options);
  const backing=new Set();
  audio.setPatch(patch);
  function message(text,keep=false) {
    clearTimeout(notice);
    hint.textContent=text;
    if(!keep)notice=setTimeout(()=>{hint.textContent=guide;},1850);
  }
  function reading(name){
    const n=patch[name];
    switch(name) {
      case 'tempo':return bpm+' BPM';
      case 'octave':return ['−1','0','+1'][n*2];
      case 'cutoff':return Math.round(80*190**n)+' Hz';
      case 'rate':return (.5+14*n).toFixed(1)+' Hz';
      case 'vibratoRate':return (1+11*n).toFixed(1)+' Hz';
      case 'detune':return Math.round((n-.5)*100)+' ct';
      case 'delayTime':return Math.round(55+660*n)+' ms';
      case 'bass':case 'mid':case 'treble':return ((n-.5)*(name==='mid'?20:22)).toFixed(1)+' dB';
      case 'pan':return n===.5?t('Center','居中'):(n<.5?t('L ','左 '):t('R ','右 '))+Math.round(Math.abs(n-.5)*200)+'%';
      default:return Math.round(n*100)+'%';
    }
  }
  const describe=name=>t(...labels[name])+' · '+reading(name);

  function paint() {
    if(!bed) return;
    const held=new Set([...strokes.values()].map(n=>n.midi));
    pitch.textContent=Array.from(held,m=>noteName(transpose(m))).join(' · ') || (hover!=null?noteName(transpose(hover)):'');
    bed.update({held,hover,voice,patch,loop,pedal,steps,beat});
    invalidate();
  }
  function controls() {
    button('voice').textContent=t('Tone · ','音色 · ')+voiceName(voice);
    button('sustain').setAttribute('aria-pressed',pedal);
    button('loop').setAttribute('aria-pressed',loop);
    button('loop').textContent=loop?t('Pause','暂停'):t('Loop','伴奏');
    tempo.textContent=bpm+' BPM';
    button('minus').disabled=bpm<=48;
    button('plus').disabled=bpm>=160;
    paint();
  }
  // Key lifetimes belong to fingers, including a second finger on the same pitch.
  function strike(id,midi) {
    const old=strokes.get(id);
    if(old?.midi===midi) return;
    if(old) {
      strokes.delete(id);
      if(pedal) {
        sustained.get(old.midi)?.();
        sustained.set(old.midi,old.release);
      } else old.release();
    }
    if(midi!=null) {
      sustained.get(midi)?.();
      sustained.delete(midi);
      strokes.set(id,{midi,release:play(midi)});
    }
    paint();
  }
  function damp() {
    for(const release of sustained.values()) release();
    sustained.clear();
  }
  function stopLoop() {
    clearTimeout(timer);clearTimeout(light);
    for(const release of backing)release();
    backing.clear();beat=-1;loop=false;
  }
  function step(i,at) {
    const now=audio.now();
    if(!loop || now==null)return;
    const delay=Math.max(0,at-now),length=30/bpm;
    if(steps[i]) {
      const release=play(pattern[i],{level:patch.mix*(i%2?.64:.88),delay});
      release(length*(.1+.88*patch.gate));
      backing.add(release);
      if(backing.size>2)backing.delete(backing.values().next().value);
    }
    light=setTimeout(()=>{beat=i;paint();},delay*1000);
    const next=now+delay+length;
    timer=setTimeout(()=>step((i+1)%pattern.length,next),(next-now)*1000-55);
  }
  function audition(name) {
    if(loop||strokes.size)return;
    const rhythm=['tempo','gate','mix'].includes(name);
    if(rhythm) {
      for(let i=0;i<3;i++)play(pattern[i],{level:patch.mix*.54,delay:i*30/bpm})(30/bpm*(.1+.88*patch.gate));
    } else play(name==='bass'?48:name==='treble'?79:64,{level:.54})(.46+.7*patch.attack**2);
  }
  function setParameter(name,value) {
    const n=clamp(value);
    if(name==='tempo'){
      bpm=48+4*Math.round(n*28);
      patch.tempo=(bpm-48)/112;
    } else patch[name]=name==='octave'?Math.round(n*2)/2:n;
    // A rate dial should be audible even before depth has been set.
    if(name==='rate' && !patch.tremolo)patch.tremolo=.35;
    if(name==='vibratoRate' && !patch.vibrato)patch.vibrato=.28;
    if(name==='room' && !patch.reverb)patch.reverb=.25;
    if(['feedback','delayTime'].includes(name) && !patch.echo)patch.echo=.23;
    audio.setPatch(patch);
    controls();
    message(describe(name));
  }
  function bump(name,dir,cycle) {
    const step=name==='octave'?.5:name==='tempo'?1/28:.1;
    const current=patch[name];
    const end=dir>0?1:0;
    setParameter(name,cycle && current===end?1-end:current+dir*step);
  }
  function adjust(command,value=1) {
    if(command==='sustain') {
      pedal=!pedal;
      if(!pedal)damp();
      message(t('Sustain','延音')+' · '+(pedal?t('On','开'):t('Off','关')));
    } else if(command==='loop') {
      if(loop)stopLoop();
      else if(audio.ready()){loop=true;step(0,audio.now());}
      message(loop?t('Playing 16 steps','正在播放 16 步伴奏'):t('Loop paused','伴奏已暂停'));
    } else if(command==='tempo') {
      bump('tempo',value,false);
    } else if(command==='voice'||command==='select') {
      voice=command==='select'?value:(voice+1)%voices.length;
      message(t('Tone','音色')+' · '+voiceName(voice));
      if(!loop)play(64,{level:.58})(.45);
    } else if(command==='step') {
      steps[value]=!steps[value];
      if(!loop)play(pattern[value],{level:steps[value]?.58:.22})(steps[value]?.32:.08);
      message(stepLabel(value));
    } else if(command==='reset'){
      silence();patch=initial();bpm=96;voice=0;steps.fill(true);
      audio.setPatch(patch);
      message(t('Sound & pattern reset','已还原音色和节拍'));
    }
    controls();
  }
  function stepLabel(i){
    return t('Step ','第 ')+(i+1)+t('',' 步')+' · '+noteName(transpose(pattern[i]))+' · '+
      (steps[i]?t('On','开'):t('Rest','休止'));
  }
  root.addEventListener('click',e=>{
    const action=e.target.closest('button')?.dataset.live;
    if(!bed || !action) return;
    if(action==='back') return exit();
    if(action==='minus'||action==='plus') adjust('tempo',action==='minus'?-1:1);
    else adjust(action);
  },{signal});

  function hit(x,y) {
    const r=canvas.getBoundingClientRect();
    return bed.controlAt((x-r.x)/r.width,(y-r.y)/r.height);
  }
  function over(item) {
    const command=item?.command;
    const next=command==='key'?item.value:undefined;
    if(hover!==next) {hover=next;paint();}
    canvas.style.cursor=adjustable(command)?'ns-resize':item?'pointer':'';
    if(adjustable(command))return message(describe(item.value),true);
    if(command==='step')return message(stepLabel(item.value),true);
    message(({
      cartridge:t('Open ','打开 ')+brand('instrument',zh),
      select:command==='select'?voiceName(item.value):'',
      loop:t('Play or pause loop','播放或暂停伴奏'),sustain:t('Sustain','延音'),
      key:t('Glide or type the letters','滑过琴键，或按对应字母演奏'),
    })[command]||guide,true);
  }
  function sliderPosition(name,clientY) {
    const r=canvas.getBoundingClientRect();
    return bed.fraction(name,(clientY-r.y)/r.height);
  }
  canvas.addEventListener('wheel',e=>{
    if(!bed||!e.deltaY)return;
    const item=hit(e.clientX,e.clientY);
    if(!adjustable(item?.command))return;
    e.preventDefault();
    bump(item.value,-Math.sign(e.deltaY),false);
  },{signal,passive:false});
  canvas.addEventListener('pointerdown',e=>{
    if(!bed||e.button!==0) return;
    const item=hit(e.clientX,e.clientY);
    if(!item)return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{...item,x:e.clientX,y:e.clientY,base:patch[item.value],turned:false});
    if(item.command==='key') strike(e.pointerId,item.value);
    else if(adjustable(item.command))message(describe(item.value),true);
    else if(item.command!=='cartridge')adjust(item.command,item.value);
  },{signal});
  canvas.addEventListener('pointermove',e=>{
    if(!bed)return;
    const drag=pointers.get(e.pointerId);
    if(!drag) return over(hit(e.clientX,e.clientY));
    if(drag.command==='key') {
      // Fill in notes between sparse pointer events on fast slides.
      const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
      const count=Math.min(40,Math.max(1,Math.ceil(Math.abs(dx)/Math.min(16,canvas.clientWidth/38))));
      for(let i=1;i<=count;i++) {
        const item=hit(drag.x+dx*i/count,drag.y+dy*i/count);
        if(item?.command==='key') strike(e.pointerId,item.value);
        else if(i===count) strike(e.pointerId);
      }
      drag.x=e.clientX;drag.y=e.clientY;
    } else if(adjustable(drag.command)) {
      const dy=drag.y-e.clientY;
      if(!drag.turned && Math.abs(dy)<3)return;
      drag.turned=true;
      const next=drag.command==='slider'?sliderPosition(drag.value,e.clientY):drag.base+dy/(e.shiftKey?540:146);
      setParameter(drag.value,next);
    }
  },{signal});
  function release(e) {
    const drag=pointers.get(e.pointerId);
    if(!drag)return;
    pointers.delete(e.pointerId);
    if(drag.command==='cartridge' && e.type==='pointerup' && hit(e.clientX,e.clientY)?.command==='cartridge') {
      studio();
      return;
    }
    if(adjustable(drag.command)&&e.type==='pointerup') {
      if(!drag.turned) {
        const n=drag.value;
        const pos=drag.command==='slider'?sliderPosition(n,e.clientY):drag.base;
        if(Math.abs(drag.base-pos)>(n==='octave'?.25:.07))setParameter(n,pos);
        else bump(n,e.shiftKey?-1:1,true);
      }
      audition(drag.value);
    }
    if(drag.command==='key'){
      hover=undefined;
      strike(e.pointerId);
    }
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,release,{signal});
  canvas.addEventListener('pointerleave',e=>{if(bed&&e.pointerType==='mouse'&&!pointers.size)over();},{signal});
  document.addEventListener('keydown',e=>{
    if(!bed||e.metaKey||e.ctrlKey||e.altKey||!document.getElementById('chapters').inert)return;
    const midi=codeToNote(e.code);
    if(midi==null)return;
    e.preventDefault();
    if(!e.repeat)strike(e.code,midi);
  },{signal,capture:true});
  document.addEventListener('keyup',e=>{if(strokes.has(e.code)) strike(e.code);},{signal});

  function silence() {
    if(!bed)return;
    strokes.clear();pointers.clear();damp();
    pedal=false;hover=undefined;
    stopLoop();audio.stop();controls();
    canvas.style.cursor='';
  }
  window.addEventListener('blur',silence,{signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)silence();},{signal});
  signal.addEventListener('abort',()=>{clearTimeout(notice);stopLoop();audio.dispose();},{once:true});
  return {
    open(instrument) {
      bed=instrument;root.hidden=false;
      hint.textContent=guide;
      button('back').focus({preventScroll:true});
      controls();
    },
    close() {silence();root.hidden=true;bed=null;},
  };
}
