import { siteConfig } from './profile.js';
// Step lengths are eighth notes.
const figure = siteConfig.sequence;
const shapes = [
  ['sine','Sine','正弦','M1 10C6 -3 10 -3 15 10S24 23 29 10'],
  ['triangle','Tri','三角','M1 10L8 1 22 19 29 10'],
  ['square','Pulse','脉冲','M1 10V2H15V18H29V10'],
];
const noteNames = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
const noteName = midi => noteNames[midi % 12] + (Math.floor(midi / 12)-1);

export function sequencerMarkup(zh) {
  return `<div class="synth-console" role="group" aria-label="${zh?'合成器':'Synthesizer'}" hidden>
    <div class="wave-switch" role="group" aria-label="${zh?'选择波形':'Waveform'}">
      ${shapes.map(([id,en,cn,d],i)=>`<button type="button" data-wave="${id}" aria-pressed="${!i}">
        <svg viewBox="0 0 30 20" aria-hidden="true"><path d="${d}"/></svg>${zh?cn:en}
      </button>`).join('')}
    </div>
    <div class="synth-scope">
      <svg viewBox="0 0 240 44" preserveAspectRatio="none" aria-hidden="true"><polyline vector-effect="non-scaling-stroke"/></svg>
      <span class="synth-pitch"></span>
    </div>
    <div class="synth-transport">
      <button type="button" data-beat aria-pressed="false">${zh?'伴奏':'Loop'}</button>
      <div class="synth-steps" role="group" aria-label="${zh?'点击各拍切换静音':'Toggle individual notes in the loop'}">
        ${figure.map((midi,i)=>{
          const title = zh ? `第 ${i+1} 步 · ${noteName(midi)} · 点击切换休止` : `Step ${i+1} · ${noteName(midi)} · Toggle rest`;
          return `<button type="button" data-step="${i}" title="${title}" aria-label="${title}" aria-pressed="true"></button>`;
        }).join('')}
      </div>
      <div class="synth-tempo">
        <button type="button" data-tempo-shift="-1" aria-label="${zh?'减速':'Slower'}">−</button>
        <output>96 BPM</output>
        <button type="button" data-tempo-shift="1" aria-label="${zh?'加速':'Faster'}">+</button>
      </div>
    </div>
  </div>`;
}

export function mountSequencer(panel, { audio, zh, on, onStart }) {
  const controls = panel.querySelector('.synth-console');
  const waves = [...controls.querySelectorAll('[data-wave]')];
  const steps = [...controls.querySelectorAll('[data-step]')];
  const beat = controls.querySelector('[data-beat]');
  const tempo = controls.querySelector('output');
  const shifts = controls.querySelectorAll('[data-tempo-shift]');
  const trace = controls.querySelector('polyline');
  const pitch = controls.querySelector('.synth-pitch');
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  let wave = 'sine', bpm = 96, running = false, step = 0;
  let tickTimer, lightTimer, frame, lastNote, current, queued;
  const enabled = el => el.getAttribute('aria-pressed') === 'true';
  const set = (el,value) => el.setAttribute('aria-pressed',String(value));

  function rest() {
    cancelAnimationFrame(frame);
    frame = 0;
    pitch.textContent = '';
    const points = [];
    for (let x=0; x<=240; x++) {
      const y = Math.sin(x*Math.PI/30);
      const h = wave === 'sine' ? y : wave === 'triangle' ? Math.asin(y)*2/Math.PI : Math.tanh(19*y);
      points.push(x+','+(22-12*h).toFixed(1));
    }
    trace.setAttribute('points',points.join(' '));
  }

  // Display the post-mix signal while sounding. Don't animate an idle or hidden scope.
  function draw() {
    frame = 0;
    if (controls.hidden || reduced.matches || document.documentElement.dataset.motion === 'paused' || !trace.ownerSVGElement.clientWidth) return;
    const samples = audio.waveform();
    if (!samples) return;
    const points = [];
    let peak = 0;
    for (let x=0; x<240; x++) {
      const value = samples[x*4];
      peak = Math.max(peak,Math.abs(value));
      points.push(x+','+(22-20*Math.tanh(value*10)).toFixed(1));
    }
    if (peak < .001 && performance.now()-lastNote > 330) return rest();
    trace.setAttribute('points',points.join(' '));
    frame = requestAnimationFrame(draw);
  }

  function showNote(midi) {
    if (controls.hidden) return;
    const hz = Math.round(440 * 2 ** ((midi-69)/12));
    pitch.textContent = `${noteName(midi)} · ${hz} Hz`;
    lastNote = performance.now();
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function pause() {
    running = false;
    clearTimeout(tickTimer);
    clearTimeout(lightTimer);
    queued?.();
    current?.();
    current = queued = null;
    for (const el of steps) el.removeAttribute('data-current');
    set(beat,false);
    beat.textContent = zh?'伴奏':'Loop';
    rest();
  }

  // Sound and release are scheduled on the audio clock. The UI follows the
  // attack, independently of live fingers, the demo and the recorded phrase.
  function schedule(at) {
    const now = audio.now();
    if (now == null) return pause();
    at = Math.max(now,at);
    const length = 30/bpm;
    const delay = at-now;
    const midi = figure[step];
    const el = steps[step];
    queued = enabled(el) ? audio.play(midi,wave,{delay,level:step%2 ? .38 : .52}) : null;
    if (!running) return;
    queued?.(length*.62);
    lightTimer = setTimeout(()=>{
      current = queued;
      queued = null;
      for (const button of steps) button.toggleAttribute('data-current',button === el);
      if (current) showNote(midi);
      step = (step+1) % steps.length;
    },delay*1000);
    const next = at+length;
    tickTimer = setTimeout(()=>schedule(next),Math.max(0,(next-now)*1000-40));
  }

  function selectWave(id) {
    wave = id;
    for (const button of waves) set(button,button.dataset.wave === id);
    if (!frame) rest();
  }
  function setTempo(next) {
    bpm = Math.min(160,Math.max(48,next));
    tempo.textContent = bpm+' BPM';
    shifts[0].disabled = bpm === 48;
    shifts[1].disabled = bpm === 160;
  }
  for (const button of waves) on(button,'click',()=>selectWave(button.dataset.wave));
  for (const button of shifts) on(button,'click',()=>setTempo(bpm+Number(button.dataset.tempoShift)*4));
  for (const button of steps) on(button,'click',()=>set(button,!enabled(button)));
  on(beat,'click',()=>{
    if (running) return pause();
    if (!audio.ready()) return;
    onStart();
    running = true;
    set(beat,true);
    beat.textContent = zh?'暂停':'Pause';
    schedule(audio.now());
  });

  function snapshot() {
    return {wave,bpm,pattern:steps.map(enabled)};
  }
  function restore(state) {
    if (!state) return;
    selectWave(state.wave);
    setTempo(state.bpm);
    steps.forEach((el,i)=>set(el,state.pattern[i]));
  }
  function open(value) {
    if (value === !controls.hidden) return;
    controls.hidden = !value;
    if (value) rest();
    else pause();
  }
  return { open, pause, showNote, snapshot, restore, get voice(){ return wave; } };
}
