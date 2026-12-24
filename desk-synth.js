import { brand, brandPair } from './profile.js';
import { createPianoAudio } from './desk-audio.js?v=harp2';
import { mountSequencer, sequencerMarkup } from './desk-sequencer.js?v=harp2';

// The eight planets are the natural notes. Each moon sits in a gap of two semitones.
const letters = 'AWSEDFTGYHUJK';
const names = ['Do','Do♯','Re','Re♯','Mi','Fa','Fa♯','Sol','Sol♯','La','La♯','Si','Do'];
const planets = [
  ['Mercury','水星',.69,'#f4e3cd'], ['Venus','金星',.89,'#ffcb84'],
  ['Earth','地球',.96,'#70daff'], ['Mars','火星',.77,'#ff9d7a'],
  ['Jupiter','木星',1.09,'#ffcc9b'], ['Saturn','土星',1.68,'#ffdd94'],
  ['Uranus','天王星',1.3,'#8de8de'], ['Neptune','海王星',.94,'#80bfff'],
];
const tones = [['harp',...brandPair('instrument')],['piano','Piano','钢琴'],['bell','Music box','音乐盒'],['organ','Organ','风琴']];
const phrase = [4,4,5,7, 7,5,4,2, 0,0,2,4, 4,2,2]; // Ode to Joy
const demoLabel = (zh, playing) => playing ? (zh ? '停止示范' : 'Stop demo') : (zh ? '听示范' : 'Demo');
const replayLabel = (zh, playing) => playing ? (zh ? '停止' : 'Stop') : (zh ? '回放' : 'Replay');

function chart() {
  return `<svg class="star-chart" viewBox="0 0 800 300" preserveAspectRatio="none" fill="none" aria-hidden="true">
    <g stroke="currentColor" opacity=".42">
      <ellipse cx="400" cy="160" rx="480" ry="125" transform="rotate(-10 400 160)" stroke-dasharray="2 6"/>
      <ellipse cx="400" cy="160" rx="460" ry="144" transform="rotate(-10 400 160)" opacity=".36"/>
      <path d="M-15 5Q290 293 833 246 M31 283 Q364 -6 788 8" opacity=".33"/>
    </g>
    <g stroke="#efd09a">
      <path d="M0 180C267 180 533 132 800 132" opacity=".65"/>
      <path d="M0 189C280 191 520 144 800 139" opacity=".55" stroke-dasharray="1 6"/>
      <path d="M0 172C270 174 523 123 800 125" opacity=".3"/>
    </g>
    <path d="M7 101l18-30 31-6 11-44M664 64l37-23 27 26 53-17 M267 76l36-12 20-37 28 33" stroke="#a4d6ec" opacity=".32" stroke-dasharray="3 2"/>
    ${[[25,71],[56,65],[701,41],[728,67],[781,50],[303,64],[323,27],[351,60]].map(([x,y])=>
      `<path transform="translate(${x} ${y})" d="M0 -6L1 -1 5 0 1 1 0 6 -1 1 -5 0 -1 -1Z" fill="#ffe6b3"/>`).join('')}
  </svg>`;
}

export function synthMarkup(zh) {
  let planet = 0, moon = 8;
  const keys = names.map((name,i) => {
    const sharp = name.endsWith('♯');
    const pos = planet + (sharp ? 0 : .5);
    const sprite = sharp ? moon++ : planet++;
    const [en,cn,scale,tint] = planets[sprite] || ['Moon','月亮',.38,'#dceafb'];
    const label = sharp ? (zh ? `比 ${names[i-1]} 高半音` : `Half a step above ${names[i-1]}`)
      : i === 12 ? (zh ? '高音 Do' : 'High Do') : name;
    const hint = `${zh?cn:en} · ${label} · ${zh?'键盘':'Key'} ${letters[i]}`;
    const t = pos / 8, arc = (180 - 48*t*t*(3-2*t))/3;
    return `<button type="button" class="piano-key ${sharp?'moon':'planet'}"
      style="--slot:${pos*12.5}%;--arc:${arc}%;--tile:${sprite*100/12}%;--size:${scale};--tint:${tint}"
      data-key="${letters[i]}" aria-keyshortcuts="${letters[i]}" aria-label="${hint}" title="${hint}">
      <span class="orb" aria-hidden="true"><i></i></span>
      <span class="note">${name}${i===12?'<sup>↑</sup>':''}<kbd>${letters[i]}</kbd></span>
    </button>`;
  }).join('');
  const title = `<div class="harp-title" aria-hidden="true"><i></i>${brand('instrument',zh)}<i></i></div>`;
  return `<div class="synth-panel" tabindex="-1" role="group" aria-label="${brand('instrument',zh)}" data-page-interactive>
    <div class="synth-core">
      <div class="instrument-bar">
        <div class="tones" role="group" aria-label="${zh?'选择音色':'Choose an instrument'}">
          ${tones.map(([id,en,cn],i)=>`<button type="button" data-tone="${id}" aria-pressed="${!i}">${zh?cn:en}</button>`).join('')}
          <button type="button" data-tone="synth" aria-pressed="false">
            <svg viewBox="0 0 30 22" aria-hidden="true"><path d="M1 12h4l3-8 4 16 4-19 5 15 3-6h5"/></svg>${zh?'合成器':'Synth'}
          </button>
        </div>
        ${title}
        <button type="button" class="synth-play" aria-pressed="false">${demoLabel(zh,false)}</button>
      </div>
      ${title}
      ${sequencerMarkup(zh)}
      <div class="piano-keys" role="group" aria-label="${zh?'行星与月亮':'Planets and moons'}">
        ${chart()}${keys}
      </div>
      <div class="instrument-foot">
        <div class="piano-tip">
          <span class="pointer-tip">${zh?'拨动星球，或按字母键弹奏':'Slide across planets or type the letters'}</span>
          <span class="touch-tip">${zh?'点按星球，滑动连奏':'Tap a planet or slide to play'}</span>
          <span class="synth-tip">${zh?'拨动星球演奏，点亮或熄灭节拍':'Play the planets · Tap a beat to mute it'}</span>
          <span class="demo-tip">${zh?'《欢乐颂》· 触碰星球接着弹':'Ode to Joy · Touch a planet to take over'}</span>
        </div>
        <div class="melody" hidden>
          <button type="button" data-replay aria-pressed="false" title="${zh?'回放最近 16 个音':'Replay the last 16 notes'}">${replayLabel(zh,false)}</button>
          <svg viewBox="0 0 320 38" preserveAspectRatio="none" aria-hidden="true"></svg>
          <button type="button" data-clear aria-label="${zh?'清除旋律':'Clear melody'}" title="${zh?'清除旋律':'Clear melody'}">×</button>
        </div>
        <span class="piano-error" role="status" hidden>${zh?'浏览器无法播放声音':'Audio unavailable'}</span>
        <div class="piano-octave">
          <button type="button" data-shift="-1" aria-label="${zh?'降低八度':'Octave down'}">−</button>
          <output>${zh?'中音':'Mid'}</output>
          <button type="button" data-shift="1" aria-label="${zh?'升高八度':'Octave up'}">+</button>
        </div>
      </div>
    </div>
  </div>`;
}

export function mountSynth(element, { zh, signal, activate }) {
  const panel = element.querySelector('.synth-panel');
  const studio = panel.closest('[data-app=studio]');
  const bed = panel.querySelector('.piano-keys');
  const keys = [...bed.querySelectorAll('[data-key]')];
  const demo = panel.querySelector('.synth-play');
  const replay = panel.querySelector('[data-replay]');
  const strip = panel.querySelector('.melody');
  const tip = panel.querySelector('.piano-tip');
  const error = panel.querySelector('.piano-error');
  const audio = createPianoAudio(()=>{
    sequencer.pause();
    tip.hidden = strip.hidden = true;
    error.hidden = false;
  });
  const strikes = new Map(), fingers = new Map();
  const melody = [], timers = [];
  let tone = 'harp', octave = 0, playback;
  const on = (node,type,handler) => node.addEventListener(type,handler,{signal});
  const sequencer = mountSequencer(panel,{audio,zh,on,onStart:()=>{
    if (playback === demo) endPlayback();
  }});

  function showStrip() {
    if (!error.hidden) return;
    tip.hidden = melody.length > 0 && playback !== demo;
    strip.hidden = !tip.hidden;
  }
  // Keep just the last phrase locally. The stars show pitch in playing order.
  function plot() {
    const points = melody.map(({midi}, i)=>[10+i*20, 19 - (midi-66)*.8]);
    strip.querySelector('svg').innerHTML = `
      <path d="M10 19H310" stroke="currentColor" opacity=".25" stroke-dasharray="1 5"/>
      <polyline points="${points.join(' ')}" fill="none" stroke="currentColor"/>
      ${points.map(([x,y])=>`<path transform="translate(${x} ${y})" fill="currentColor" d="M0 -5L1.5 -1.5 5 0 1.5 1.5 0 5 -1.5 1.5 -5 0 -1.5 -1.5Z"/>`).join('')}`;
    showStrip();
  }
  function lift(source) {
    const current = strikes.get(source);
    if (!current) return;
    strikes.delete(source);
    current.release();
    if (current.note) current.note.duration = performance.now()-current.note.at;
    if (![...strikes.values()].some(s => s.key === current.key)) current.key.removeAttribute('data-down');
  }
  function play(source, key, recorded) {
    if (strikes.get(source)?.key === key) return;
    lift(source);
    if (!key) return;
    if (!recorded) endPlayback();
    key.setAttribute('data-down','');
    const midi = recorded?.midi ?? 60 + 12*octave + keys.indexOf(key);
    const voice = recorded?.tone ?? (tone === 'synth' ? sequencer.voice : tone);
    const release = audio.play(midi,voice);
    sequencer.showNote(midi);
    const strike = {key,release};
    strikes.set(source,strike);
    if (!recorded) {
      strike.note = {key,midi,tone:voice,at:performance.now()};
      melody.push(strike.note);
      if (melody.length > 16) melody.shift();
      plot();
    }
  }
  function endPlayback() {
    if (!playback) return;
    for (const timer of timers) clearTimeout(timer);
    timers.length = 0;
    for (const source of strikes.keys()) if (typeof source === 'object') lift(source);
    playback.textContent = playback === demo ? demoLabel(zh,false) : replayLabel(zh,false);
    playback.setAttribute('aria-pressed','false');
    playback = null;
    panel.removeAttribute('data-demo');
    strip.querySelectorAll('.current').forEach(el=>el.classList.remove('current'));
    showStrip();
  }
  function stop() {
    endPlayback();
    sequencer.pause();
    fingers.clear();
    for (const source of strikes.keys()) lift(source);
    audio.stop();
  }
  function listen(button) {
    const cancel = playback === button;
    endPlayback();
    if (cancel) return;
    playback = button;
    const example = button === demo;
    if (example) sequencer.pause();
    panel.toggleAttribute('data-demo',example);
    button.textContent = example ? demoLabel(zh,true) : replayLabel(zh,true);
    button.setAttribute('aria-pressed','true');
    showStrip();
    let beatStart = 0;
    const sequence = example ? phrase.map((index,i)=>{
      const duration = ([1.5,.5,2][i-12] || 1)*385;
      const at = beatStart;
      beatStart += duration;
      return {key:keys[index],at,duration:duration-65};
    }) : melody;
    // Preserve simultaneous notes and releases. Skip long pauses between phrases.
    let start = 0, finish = 0;
    const stars = strip.querySelectorAll('path[transform]');
    sequence.forEach((note,i)=>{
      if (i) start+=Math.min(1450,note.at-sequence[i-1].at);
      const duration = Math.min(4500,Math.max(70,note.duration ?? performance.now()-note.at));
      const star = !example && stars[i];
      function strike() {
        play(note,note.key,note);
        if (star) star.classList.add('current');
      }
      // Trigger the first note within the user gesture for mobile audio.
      if (start === 0) strike();
      else timers.push(setTimeout(strike,start));
      timers.push(setTimeout(()=>{
        lift(note);
        if (star) star.classList.remove('current');
      },start+duration));
      finish = Math.max(finish,start+duration);
    });
    timers.push(setTimeout(endPlayback,finish+200));
  }
  on(demo,'click',()=>listen(demo));
  on(replay,'click',()=>listen(replay));
  on(panel.querySelector('[data-clear]'),'click',()=>{
    endPlayback();
    melody.length = 0;
    plot();
    panel.focus({preventScroll:true});
  });
  const voices = panel.querySelectorAll('[data-tone]');
  function selectTone(id) {
    tone = id;
    for (const voice of voices) voice.setAttribute('aria-pressed',String(voice.dataset.tone === id));
    panel.toggleAttribute('data-synth',tone === 'synth');
    sequencer.open(tone === 'synth');
  }
  for (const button of voices) on(button,'click',()=>selectTone(button.dataset.tone));
  const shifts = panel.querySelectorAll('[data-shift]');
  for (const button of shifts) on(button,'click',()=>{
    octave += Number(button.dataset.shift);
    panel.querySelector('.piano-octave output').textContent = (zh?['低音','中音','高音']:['Low','Mid','High'])[octave+1];
    for (const shift of shifts) shift.disabled = octave === Number(shift.dataset.shift);
  });

  on(bed,'pointerdown',event=>{
    const key = event.target.closest('[data-key]');
    if (event.button !== 0 || !key) return;
    event.preventDefault();
    bed.setPointerCapture(event.pointerId);
    fingers.set(event.pointerId, {x:event.clientX, y:event.clientY});
    play(event.pointerId,key);
  });
  on(bed,'pointermove',event=>{
    const last = fingers.get(event.pointerId);
    if (!last) return;
    // Hit-test the path, not just the final point of a fast swipe.
    const dx = event.clientX-last.x, dy = event.clientY-last.y;
    const steps = Math.min(40,Math.ceil(Math.hypot(dx,dy) / (Math.max(bed.clientWidth,bed.clientHeight)/32)));
    for (let i=1; i<=steps; i++) {
      const target = document.elementFromPoint(last.x+dx*i/steps,last.y+dy*i/steps);
      const key = target?.closest('[data-key]');
      play(event.pointerId, key && bed.contains(key) ? key : null);
    }
    last.x = event.clientX;
    last.y = event.clientY;
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) on(bed,type,event=>{
    fingers.delete(event.pointerId);
    lift(event.pointerId);
  });
  on(bed,'contextmenu',e=>e.preventDefault());
  // Assistive technologies can activate a key without a pointer or keyboard event.
  on(bed,'click',event=>{
    const key = event.target.closest('[data-key]');
    if (event.detail || !key) return;
    const tap = Symbol();
    play(tap,key);
    setTimeout(()=>lift(tap),240);
  });
  on(document,'keydown',event=>{
    if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || event.isComposing ||
        event.target.closest('input,textarea,select,[contenteditable]') || panel.closest('[inert],[hidden]') ||
        !document.getElementById('chapters').inert) return;
    const native = event.code === 'Space' || event.code === 'Enter';
    if ((!native && !/^Key[A-Z]$/.test(event.code)) || document.querySelector('dialog[open]')) return;
    const key = native ? event.target.closest('[data-key]') : keys[letters.indexOf(event.code[3])];
    if (!key || !panel.contains(key) || !panel.offsetWidth) return;
    if (studio && !studio.hasAttribute('data-front')) {
      if (element.querySelector('[data-front]:is([data-wide],[data-app=projects],[data-app=chapter])')) return;
      activate();
    }
    event.preventDefault();
    if (!event.repeat) play(event.code,key);
  });
  on(document,'keyup',event=>lift(event.code));
  on(window,'blur',stop);
  on(document,'visibilitychange',()=>{ if (document.hidden) stop(); });
  const resize = new ResizeObserver(()=>{ if (!panel.offsetWidth) stop(); });
  resize.observe(panel);
  signal.addEventListener('abort',()=>{
    resize.disconnect();
    stop();
    audio.dispose();
  },{once:true});
  return {
    stop,
    snapshot:()=>({tone,sequence:sequencer.snapshot()}),
    restore(state) {
      if (!state) return;
      selectTone(state.tone);
      sequencer.restore(state.sequence);
    },
  };
}
