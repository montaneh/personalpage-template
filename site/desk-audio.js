// Only the physical keyboard opts into these controls. Its effects run once
// on the sum of the voices, including the accompaniment.
export const defaults = {
  volume: .72, cutoff: .85, attack: .02, release: .25, drive: 0, reverb: .08,
  echo: .04, resonance: .1, tremolo: 0, rate: .38, pan: .5, detune: .5,
  delayTime: .34, feedback: .27, bass: .5, mid: .5, treble: .5,
  vibrato: 0, vibratoRate: .4, room: .45,
};

function createEffects(ctx, output, patch) {
  function filter(type, frequency) {
    const node = ctx.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    return node;
  }
  function lfo(target) {
    const source = ctx.createOscillator(), depth = ctx.createGain();
    source.connect(depth).connect(target);
    source.start();
    return {source, depth};
  }

  const input = filter('lowpass', 6000);
  const bass = filter('lowshelf', 330), mid = filter('peaking', 720), treble = filter('highshelf', 1400);
  mid.Q.value = .72;
  const drive = ctx.createWaveShaper(), clean = ctx.createGain(), grit = ctx.createGain();
  drive.curve = Float32Array.from({length: 2049}, (_, i) => Math.tanh((i - 1024) / 64));
  drive.oversample = '2x';
  input.connect(clean).connect(bass);
  input.connect(drive).connect(grit).connect(bass);

  const amp = ctx.createGain(), pan = ctx.createStereoPanner(), volume = ctx.createGain();
  bass.connect(mid).connect(treble).connect(amp).connect(pan).connect(volume).connect(output);
  const tremolo = lfo(amp.gain);
  const pitch = ctx.createConstantSource();
  const vibrato = lfo(pitch.offset);
  pitch.start();

  // Only the damped delay recirculates. The feedback path is always below unity.
  const delay = ctx.createDelay(1), feedback = ctx.createGain(), echo = ctx.createGain();
  amp.connect(delay).connect(echo).connect(pan);
  const damp = filter('lowpass', 3800);
  damp.Q.value = -5;
  delay.connect(damp).connect(feedback).connect(delay);

  // Three short, differently spaced reflections diffuse into one room.
  // Changing the room size changes decay without rebuilding impulse buffers.
  const reverb = ctx.createGain();
  reverb.connect(pan);
  const diffuse = filter('allpass', 910);
  amp.connect(filter('allpass', 430)).connect(diffuse);
  const reflections = [.0297, .0371, .0437].map(seconds => {
    const line = ctx.createDelay(.06), returnGain = ctx.createGain();
    const absorb = filter('lowpass', 2900);
    absorb.Q.value = -6;
    line.delayTime.value = seconds;
    diffuse.connect(line).connect(reverb);
    line.connect(absorb).connect(returnGain).connect(line);
    return returnGain;
  });

  let initial = true;
  function update() {
    function set(param, value, speed = .014) {
      if (initial) param.value = value;
      else param.setTargetAtTime(value, ctx.currentTime, speed);
    }
    set(volume.gain, patch.volume * 1.25);
    set(pan.pan, 2 * patch.pan - 1);
    set(input.frequency, Math.min(ctx.sampleRate * .46, 80 * 190 ** patch.cutoff));
    set(input.Q, -5 + 18 * patch.resonance);
    set(clean.gain, 1 - patch.drive);
    set(grit.gain, .21 * patch.drive);
    set(bass.gain, (patch.bass - .5) * 22);
    set(mid.gain, (patch.mid - .5) * 20);
    set(treble.gain, (patch.treble - .5) * 22);
    set(amp.gain, 1 - patch.tremolo * .5);
    set(tremolo.depth.gain, patch.tremolo * .5);
    set(tremolo.source.frequency, .5 + 14 * patch.rate);
    set(pitch.offset, (patch.detune - .5) * 100);
    set(vibrato.depth.gain, patch.vibrato * 75);
    set(vibrato.source.frequency, 1 + patch.vibratoRate * 11);
    set(delay.delayTime, .055 + patch.delayTime * .66, .06);
    set(feedback.gain, .68 * patch.feedback);
    set(echo.gain, .65 * patch.echo);
    set(reverb.gain, .185 * patch.reverb);
    for (const reflection of reflections) set(reflection.gain, .19 + patch.room * .66);
    initial = false;
  }
  update();

  function stop() {
    // Retire this graph, so a new key immediately after blur cannot reopen
    // an old echo. Fade first, then break feedback cycles and free the LFOs.
    const now = ctx.currentTime;
    volume.gain.cancelScheduledValues(now);
    volume.gain.setTargetAtTime(0, now, .006);
    for (const node of [pitch, tremolo.source, vibrato.source]) node.stop(now + .05);
    setTimeout(() => {
      volume.disconnect();
      feedback.disconnect();
      for (const reflection of reflections) reflection.disconnect();
    }, 60);
  }
  return {input, pitch, update, stop};
}

// Each strike owns its own damper. Releasing a previous strike never
// cuts off a newer note at the same pitch, even during a fast glissando.
export function createPianoAudio(unavailable = () => {}) {
  const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
  const silent = () => {};
  const voices = new Set();
  let context, output, string, hammer, drawbars, pluck, resonance, disposed = false;
  let analyser, samples, patch, effects;

  function setPatch(values = {}) {
    if (disposed) return;
    patch ??= {...defaults};
    for (const [key, value] of Object.entries(values)) {
      if (Object.hasOwn(defaults, key) && Number.isFinite(value)) {
        patch[key] = Math.max(0, Math.min(1, value));
      }
    }
    effects?.update();
  }

  function setup() {
    context = new Audio({ latencyHint: 'interactive' });
    output = context.createDynamicsCompressor();
    output.threshold.value = -13;
    output.knee.value = 12;
    output.ratio.value = 5;
    output.attack.value = .002;
    output.release.value = .14;
    analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    samples = new Float32Array(analyser.fftSize);
    output.connect(analyser).connect(context.destination);

    const wave = (...partials) => context.createPeriodicWave(
      new Float32Array(partials.length + 1), new Float32Array([0, ...partials]),
    );
    string = wave(1, .39, .16, .07, .026, .02);
    hammer = wave(.08, .39, .56, .42, .28, .23, .09, .12, .04, .03);
    drawbars = wave(1, .61, .43, .24, .09, .13, .04, .08);
    pluck = wave(.2, .88, .56, .21, -.05, -.18, -.14, -.06, .012, .032);
    resonance = wave(1, .27, .43, .13);
  }

  function strike(midi, tone, { delay = 0, level = 1 } = {}) {
    const now = context.currentTime + Math.max(0, delay);
    const frequency = 440 * 2 ** ((midi - 69) / 12);
    if (patch && !effects) effects = createEffects(context, output, patch);
    const bus = effects?.input ?? output;
    const pitch = effects?.pitch;
    const damper = context.createGain();
    const sources = [];
    damper.gain.value = .18 * Math.max(0, level);
    if (context.createStereoPanner) {
      const pan = context.createStereoPanner();
      pan.pan.value = (midi - 66) / 90;
      damper.connect(pan).connect(bus);
    } else damper.connect(bus);

    function layer(wave, ratio, level, attack, decay, position = 0, sustain = 0) {
      const source = context.createOscillator();
      if (typeof wave === 'string') source.type = wave;
      else if (wave) source.setPeriodicWave(wave);
      source.frequency.value = frequency * ratio;
      if (pitch) {
        pitch.connect(source.detune);
        attack += .7 * patch.attack ** 2;
      }
      const envelope = context.createGain();
      envelope.gain.setValueAtTime(0, now);
      envelope.gain.linearRampToValueAtTime(level, now + attack);
      if (decay) envelope.gain.setTargetAtTime(sustain * level, now + attack, decay);
      if (wave === 'square') {
        // Round off the very top of the pulse, especially for high chords.
        const filter = context.createBiquadFilter();
        filter.frequency.value = 5200;
        filter.Q.value = -3;
        source.connect(filter).connect(envelope);
      } else source.connect(envelope);
      if (position && context.createStereoPanner) {
        const side = context.createStereoPanner();
        side.pan.value = position;
        envelope.connect(side).connect(damper);
      } else envelope.connect(damper);
      source.start(now);
      sources.push(source);
    }

    let tail;
    if (tone === 'sine' || tone === 'triangle' || tone === 'square') {
      const peak = tone === 'square' ? .57 : tone === 'triangle' ? 1.1 : .9;
      layer(tone, 1, peak, .008, .095, 0, .52);
      if (pitch && tone === 'sine') layer('sine', 2, peak * .075, .008, .095, 0, .52);
      tail = .052;
    } else if (tone === 'harp') {
      // A short finger attack gives way to the string and its slower,
      // slightly detuned sympathetic resonance across the soundboard.
      const sustain = (262 / frequency) ** .32;
      layer(null, 1, .65, .003, 1.66 * sustain);
      layer(pluck, 1, .48 * sustain, .0015, .079 * sustain);
      layer(null, 2.001, .16, .008, .47 * sustain);
      layer(resonance, 1.0026, .19, .072, 1.04 * sustain, midi < 66 ? .62 : -.62);
      tail = .145 * sustain;
    } else if (tone === 'organ') {
      layer(drawbars, 1, .60, .009);
      layer(drawbars, 1.0023, .24, .018);
      tail = .032;
    } else if (tone === 'bell') {
      // A struck tine rings above the fundamental at noninteger multiples.
      layer(null, 1, .71, .003, .79);
      layer(null, 2.004, .19, .002, .45);
      layer(null, 4.02, .12, .002, .20);
      layer(null, 5.41, .085, .002, .075);
      tail = .105;
    } else {
      // The two strings beat gently. Upper partials die out much faster.
      const sustain = (262 / frequency) ** .42;
      layer(string, 1, .77, .004, 1.42 * sustain);
      layer(string, 1.0017, .33, .006, .56 * sustain);
      layer(hammer, 1.004, .29, .002, .103 * sustain);
      tail = .052;
    }

    let releasedAt = Infinity;
    function release(immediate, gate) {
      if (!voices.has(release)) return;
      const current = context.currentTime;
      // A note queued by the sequencer can be cancelled before its attack.
      if (current < now && (immediate || gate === undefined)) {
        for (const source of sources) source.stop(current);
        voices.delete(release);
        return;
      }
      const at = immediate ? current : Math.max(now + (gate ?? .046), current);
      if (!immediate && at >= releasedAt) return;
      releasedAt = at;
      const duration = immediate ? .006 : tail + (pitch ? .32 * (patch.release ** 2 - .0625) : 0);
      damper.gain.cancelScheduledValues(at);
      damper.gain.setTargetAtTime(0, at, duration);
      for (const source of sources) source.stop(at + duration * 8);
      if (immediate) voices.delete(release);
    }
    sources[0].onended = () => {
      if (pitch) for (const source of sources) pitch.disconnect(source.detune);
      voices.delete(release);
    };
    voices.add(release);
    // A scheduled gate is measured in seconds from this note's attack.
    return gate => release(false, gate);
  }

  function ready() {
    if (disposed) return false;
    try {
      if (!context) setup();
      if (context.state !== 'running') context.resume().catch(unavailable);
      return true;
    } catch {
      unavailable();
      dispose();
      return false;
    }
  }

  function play(midi, tone = 'harp', options) {
    if (!Number.isFinite(midi) || midi < (patch ? 36 : 48) || midi > (patch ? 96 : 84) || !ready()) return silent;
    try {
      if (voices.size >= 32) voices.values().next().value(true);
      return strike(midi, tone, options);
    } catch {
      unavailable();
      dispose();
      return silent;
    }
  }

  function waveform() {
    if (disposed || !analyser) return null;
    analyser.getFloatTimeDomainData(samples);
    return samples;
  }

  function stop() {
    for (const release of voices) release(true);
    effects?.stop();
    effects = null;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    stop();
    // Let the final fade reach silence before tearing down the audio graph.
    if (context) setTimeout(() => context.close().catch(silent), 70);
  }

  return { ready, play, stop, dispose, waveform, setPatch, now: () => disposed ? null : context?.currentTime ?? null };
}
