import { brand, storageKey } from './profile.js';
import { serviceURL } from './public-data.js';
const original = {
  tempo: 84,
  steps: [
    [true, false, false, true, true, false, false, false],
    [false, false, true, false, false, false, true, false],
    [true, false, false, false, false, true, false, false],
  ],
};
const spacingExamples = {
  even: { title: 'spacingEven', play: 'playEven', hits: [0, 2, 4, 6] },
  paired: { title: 'spacingPaired', play: 'playPaired', hits: [0, 1, 4, 5] },
};
const spacingTempo = 84;
for (const example of Object.values(spacingExamples)) {
  const low = Array.from({ length: 8 }, (_, step) => example.hits.includes(step));
  example.pattern = { tempo: spacingTempo, steps: [low, Array(8).fill(false), Array(8).fill(false)] };
}
const trackKeys = ['kick', 'hat', 'tone'];
const validPattern = value => Number.isInteger(value?.tempo) && value.tempo >= 48 && value.tempo <= 144 &&
  Array.isArray(value.steps) && value.steps.length === 3 &&
  value.steps.every(row => Array.isArray(row) && row.length === 8 && row.every(bit => typeof bit === 'boolean'));
const patternClone = value => ({ tempo: value.tempo, steps: value.steps.map(row => row.slice()) });
const storeKey = storageKey('rhythm.v1');
let pattern = patternClone(original);
let baseVersion = null;
let hasPersonalCopy = false;
let formDraft = {};
let receipt = '';
let pending = false;
let lastRequest;
let activeStudio;
let context;
let noise;
let timer;
let nextTime;
let nextStep;
let visuals = [];
let playSession = 0;
let playing = '';

try {
  const local = JSON.parse(localStorage.getItem(storeKey));
  if (validPattern(local)) {
    pattern = patternClone(local);
    baseVersion = typeof local.baseVersion === 'string' ? local.baseVersion : null;
    hasPersonalCopy = true;
  }
} catch { /* A fresh copy is still available. */ }

function remember() {
  hasPersonalCopy = true;
  try { localStorage.setItem(storeKey, JSON.stringify({ ...pattern, baseVersion })); } catch { /* In-memory copy remains usable. */ }
}

export function downloadFile(filename, text, type = 'text/plain;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function fetchVersions() {
  if (document.documentElement.hasAttribute('data-static')) return null;
  try {
    const response = await fetch(serviceURL('api/remixes'), { cache: 'no-store' });
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return null;
    const data = await response.json();
    if (!Array.isArray(data.versions)) return null;
    return { versions: data.versions.filter(row => validPattern(row) && typeof row.id === 'string'), current: data.current?.id };
  } catch { return null; }
}

export function stopRhythm() {
  playSession += 1;
  playing = '';
  clearInterval(timer);
  timer = undefined;
  visuals.forEach(clearTimeout);
  visuals = [];
  activeStudio?.querySelectorAll('.is-playing').forEach(step => step.classList.remove('is-playing'));
  if (context && context.state !== 'closed') context.close().catch(() => {});
  context = undefined;
  activeStudio?.syncPlay?.();
}

function output(time, duration, peak) {
  const volume = context.createGain();
  volume.gain.setValueAtTime(0.001, time);
  volume.gain.exponentialRampToValueAtTime(peak, time + 0.011);
  volume.gain.exponentialRampToValueAtTime(0.001, time + duration);
  volume.connect(context.destination);
  return volume;
}

function sound(track, beat, time) {
  if (track === 1) {
    const tick = context.createBufferSource();
    tick.buffer = noise;
    const highpass = context.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 4700;
    tick.connect(highpass).connect(output(time, 0.075, 0.11));
    tick.start(time);
    tick.stop(time + 0.08);
    return;
  }
  const oscillator = context.createOscillator();
  const low = track === 0;
  oscillator.type = low ? 'sine' : 'triangle';
  oscillator.frequency.setValueAtTime(low ? 105 : [220, 264, 330, 396][beat % 4], time);
  if (low) oscillator.frequency.exponentialRampToValueAtTime(40, time + 0.15);
  oscillator.connect(output(time, low ? 0.21 : 0.24, low ? 0.28 : 0.085));
  oscillator.start(time);
  oscillator.stop(time + 0.25);
}

async function play(mode, showError) {
  const wasPlaying = playing === mode;
  stopRhythm();
  if (wasPlaying) return;
  const session = playSession;
  playing = mode;
  activeStudio.syncPlay();
  const example = spacingExamples[mode];
  const markerSelector = example ? `[data-spacing-row="${mode}"] [data-beat]` : '.step';
  try {
    if (!context || context.state === 'closed') {
      const Audio = window.AudioContext || window.webkitAudioContext;
      context = new Audio();
      noise = context.createBuffer(1, Math.ceil(context.sampleRate * 0.09), context.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    await context.resume();
    if (session !== playSession || !activeStudio?.isConnected) return;
    nextTime = context.currentTime + 0.035;
    nextStep = 0;
    const schedule = () => {
      if (nextTime < context.currentTime) nextTime = context.currentTime + 0.015;
      while (nextTime < context.currentTime + 0.09) {
        const step = nextStep;
        const current = example?.pattern || pattern;
        current.steps.forEach((row, index) => { if (row[step]) sound(index, step, nextTime); });
        const marker = setTimeout(() => {
          visuals = visuals.filter(value => value !== marker);
          activeStudio?.querySelectorAll(markerSelector).forEach(cell => cell.classList.toggle('is-playing', Number(cell.dataset.beat) === step));
        }, Math.max(0, (nextTime - context.currentTime) * 1000));
        visuals.push(marker);
        nextStep = (nextStep + 1) % 8;
        nextTime += 30 / current.tempo;
      }
    };
    timer = setInterval(schedule, 30);
    schedule();
    activeStudio.syncPlay();
  } catch {
    if (session === playSession) {
      stopRhythm();
      showError();
    }
  }
}

function spacingStudy(t) {
  const rows = Object.entries(spacingExamples).map(([mode, example]) => {
    const intervals = example.hits.map((beat, index) => (example.hits[index + 1] ?? example.hits[0] + 8) - beat);
    const track = example.pattern.steps[0].map((hit, beat) =>
      `<span class="spacing-step${hit ? ' has-hit' : ''}" data-beat="${beat}"></span>`).join('');
    return `<div class="spacing-example" data-spacing-row="${mode}">
      <h3>${t(example.title)}</h3><div class="spacing-track" aria-hidden="true">${track}</div>
      <p class="spacing-intervals">${t('spacingIntervals')} <strong>${intervals.join(' · ')}</strong></p>
      <button class="button subtle" type="button" data-playback="${mode}">${t(example.play)}</button>
    </div>`;
  }).join('');
  return `<details class="rhythm-spacing" data-spacing>
    <summary>${t('spacingTitle')}</summary>
    <p class="spacing-intro">${t('spacingIntro').replace('{tempo}', spacingTempo)}</p>
    <div class="spacing-examples">${rows}</div>
    <p class="feedback" data-spacing-audio-status role="status" hidden></p>
  </details>`;
}

export function mountRhythm(container, t, escape, { preview = false } = {}) {
  container.innerHTML = `
    <h2>${t('lab')}</h2><p class="feedback">${t('personalCopy')}</p>
    ${spacingStudy(t)}
    <div class="studio-top">
      <button class="button" data-playback="loop" type="button">${t('play')}</button>
      <label>${t('tempo')} <input data-tempo type="range" min="48" max="144" value="${pattern.tempo}"><output data-bpm>${pattern.tempo} BPM</output></label>
    </div>
    <div class="sequencer" role="group" aria-label="${t('lab')}" data-steps></div>
    <div class="cta-row">
      <button class="button subtle" data-rhythm-action="clear" type="button">${t('clearLoop')}</button>
      <button class="button subtle" data-rhythm-action="reset" type="button">${t('resetLoop')}</button>
      <button class="button subtle" data-rhythm-action="download" type="button">${t('downloadLoop')}</button>
    </div>
    <p class="feedback" data-audio-status role="status" hidden></p>
    <label class="version-control" data-version-control hidden>${t('remixVersions')}<select data-version></select></label>
    <form class="proposal" hidden>
      <h3>${t('proposal')}</h3><p>${t('proposalIntro')}</p>
      <label>${t('proposalTitle')} <input required maxlength="80" name="title" value="${escape(formDraft.title)}"></label>
      <label>${t('proposalReason')} <textarea name="reason" required maxlength="1200">${escape(formDraft.reason)}</textarea></label>
      <label>${t('proposalAuthor')} (${t('optional')}) <input maxlength="80" autocomplete="nickname" name="author" value="${escape(formDraft.author)}"></label>
      <label class="credit-control"><input type="checkbox" name="credit" ${formDraft.credit ? 'checked' : ''}> ${t('consent')}</label>
      <button class="button" type="submit">${t('submit')}</button>
      <p data-submit-status class="feedback" role="status" hidden></p>
    </form>
    <p data-save-only class="feedback" hidden>${t('saveOnly')}</p>`;
  const select = container.querySelector('[data-version]');
  const board = container.querySelector('[data-steps]');
  const range = container.querySelector('[data-tempo]');
  const form = container.querySelector('form');
  const submit = form.querySelector('button[type=submit]');
  const status = container.querySelector('[data-submit-status]');
  const spacing = container.querySelector('[data-spacing]');
  const playbackButtons = [...container.querySelectorAll('[data-playback]')];
  let versions = [];

  board.innerHTML = '<span></span>' + Array.from({ length: 8 }, (_, i) => `<span class="beat" aria-hidden="true">${i + 1}</span>`).join('') +
    trackKeys.map((track, row) => `<strong class="track-label">${t(track)}</strong>` + Array.from({ length: 8 }, (_, column) => {
      const number = column + 1;
      const beat = t('step');
      const label = beat.includes('{n}') ? beat.replace('{n}', number) : `${beat} ${number}`;
      return `<button type="button" class="step" data-track="${row}" data-beat="${column}" aria-label="${escape(t(track))}, ${label}"></button>`;
    }).join('')).join('');

  function sync() {
    board.querySelectorAll('.step').forEach(button => {
      button.setAttribute('aria-pressed', String(pattern.steps[button.dataset.track][button.dataset.beat]));
    });
    range.value = pattern.tempo;
    container.querySelector('[data-bpm]').value = `${pattern.tempo} BPM`;
    select.value = baseVersion || '';
  }

  // A dragged page shows the pattern but must not own audio, events or requests.
  if (preview) return sync();
  activeStudio = container;

  function syncForm() {
    for (const input of form.elements) input.disabled = pending;
    submit.textContent = t(pending ? 'submitting' : 'submit');
    status.hidden = !receipt;
    status.textContent = receipt ? t(receipt) : '';
    if (receipt === 'submitted' && !Object.keys(formDraft).length) {
      form.elements.title.value = '';
      form.elements.reason.value = '';
      form.elements.author.value = '';
      form.elements.credit.checked = false;
    }
  }

  container.syncPlay = () => {
    for (const button of playbackButtons) {
      const mode = button.dataset.playback;
      button.textContent = t(playing === mode ? 'stop' : spacingExamples[mode]?.play || 'play');
    }
  };
  spacing.addEventListener('toggle', () => {
    if (!spacing.open && spacingExamples[playing]) stopRhythm();
  });
  container.addEventListener('click', event => {
    const step = event.target.closest('.step');
    if (step) {
      const { track, beat } = step.dataset;
      pattern.steps[track][beat] = !pattern.steps[track][beat];
      step.setAttribute('aria-pressed', String(pattern.steps[track][beat]));
      remember();
      return;
    }
    const playback = event.target.closest('[data-playback]');
    if (playback) {
      const mode = playback.dataset.playback;
      const selector = spacingExamples[mode] ? '[data-spacing-audio-status]' : '[data-audio-status]';
      const audioStatus = container.querySelector(selector);
      audioStatus.hidden = true;
      play(mode, () => {
        audioStatus.hidden = false;
        audioStatus.textContent = t('audioFailed');
      });
      return;
    }
    switch (event.target.closest('[data-rhythm-action]')?.dataset.rhythmAction) {
      case 'clear':
        pattern.steps.forEach(row => row.fill(false));
        break;
      case 'reset':
        pattern = patternClone(original);
        baseVersion = null;
        break;
      case 'download':
        downloadFile(brand('practiceName').toLowerCase().replaceAll(' ','-')+'-rhythm.json', JSON.stringify({ ...pattern, baseVersion }, null, 2), 'application/json');
        return;
      default:
        return;
    }
    sync();
    remember();
  });

  range.addEventListener('input', () => {
    pattern.tempo = Number(range.value);
    container.querySelector('[data-bpm]').value = `${pattern.tempo} BPM`;
    remember();
  });
  select.addEventListener('change', () => {
    const selected = versions.find(version => version.id === select.value);
    pattern = patternClone(selected || original);
    baseVersion = selected?.id || null;
    sync();
    remember();
  });
  form.addEventListener('input', () => {
    formDraft = { ...Object.fromEntries(new FormData(form)), credit: form.elements.credit.checked };
    if (!pending) { receipt = ''; syncForm(); }
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending) return;
    const { title = '', reason = '', author = '', credit = false } = formDraft;
    if (credit && !author.trim()) {
      receipt = 'missingAuthor';
      syncForm();
      form.elements.author.focus();
      return;
    }
    const draft = { title: title.trim(), reason: reason.trim(), author: author.trim(), credit, ...patternClone(pattern), baseVersion };
    const signature = JSON.stringify(draft);
    if (lastRequest?.signature !== signature) lastRequest = { signature, id: crypto.randomUUID() };
    pending = true;
    receipt = '';
    syncForm();
    try {
      const response = await fetch(serviceURL('api/proposals'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...draft, requestId: lastRequest.id }),
      });
      if (!response.ok) throw Error('Submission failed');
      formDraft = {};
      lastRequest = undefined;
      receipt = 'submitted';
    } catch {
      receipt = 'submitFailed';
    } finally {
      pending = false;
      activeStudio?.syncForm?.();
    }
  });
  container.syncForm = syncForm;
  sync();
  syncForm();

  fetchVersions().then(data => {
    if (!container.isConnected) return;
    form.hidden = !data;
    container.querySelector('[data-save-only]').hidden = Boolean(data);
    if (!data) return;
    versions = data.versions;
    if (!hasPersonalCopy) {
      const selected = versions.find(version => version.id === data.current);
      pattern = patternClone(selected || original);
      baseVersion = selected?.id || null;
      sync();
    }
    if (versions.length) {
      select.replaceChildren(new Option(t('originalLoop') + (data.current ? '' : ` (${t('current')})`), ''));
      versions.forEach(version => {
        const author = version.attribution ? ` · ${t('by')} ${version.attribution}` : '';
        const current = version.id === data.current ? ` (${t('current')})` : '';
        select.add(new Option(version.title + author + current, version.id));
      });
      select.value = baseVersion || '';
      container.querySelector('[data-version-control]').hidden = false;
    }
  });
}

document.addEventListener('visibilitychange', () => { if (document.hidden) stopRhythm(); });
