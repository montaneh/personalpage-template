import { brand, brandPair } from './profile.js';
import {lifeTitle,isLife} from './life.js';
import { createPianoAudio } from './desk-audio.js?v=harp2';
import { mountWall } from './desk-wall.js';

const labels = [['Desk','书桌'], ['Sound Lab','声音实验室'], ['Gallery','展廊与留言'], ['Library','阅读角']];
const icons = [
  'M3 4h18v13H3z M8 21h8m-4-4v4',
  'M3 10v4m4-8v12M12 3v18m5-14v10m4-7v4',
  'M3 4h18v12h-9l-5 4v-4H3zM7 9h10m-10 3h6',
  'M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14',
];
const icon = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const arrow = icon('M15 5l-7 7 7 7');

// Each marker is anchored to a point on its model, in bay-local metres.
// The same points are used for both keyboard access and camera destinations.
const targets = [
  [
    ['computer',[0,1.415,.99],brand('osTitle'),brand('osTitle',true)+' 电脑'],
    ['notes',[1.126,.899,1.137],'Field notes','翻阅手记',true],
    ['sea',[-1.21,1.49,.8],brand('broadcastName')+' ↗',brand('broadcastName',true)+' ↗',true],
    ['lamp',[1.32,1.785,.81],'Desk lamp','台灯'],
    ['reboot',[.424,1.039,1.038],'Power switch','电脑电源'],
  ],[
    ['tape',[-1.05,1.47,.84],'Play tape','播放磁带',true],
    ['cartridge',[-.024,1.128,1.13],'Open '+brand('instrument'),'打开 '+brand('instrument',true),true],
    ['music',[1.956,1.201,.832],'Sound Lab','声音实验室',true],
    ['synth',[.80,1.22,.79],'Play synthesizer','演奏合成器',true],
  ],[
    ['write',[-1.718,1.094,.80],'Write','写作',true],
    ['create',[-.952,1.14,.89],'Create','创造',true],
    ['practice',[1,1.12,.81],...brandPair('practiceName'),true],
    ['art',[1.807,1.097,.74],'Art','艺术',true],
    ['wall',[.36,1.235,.37],'Leave a note','写张留言',true],
    ...Array.from({length:6},(_,i)=>['note'+i,[[0,-.72,.72][i%3],i<3?2.28:1.745,.35]]),
  ],[
    ['hearth',[0,.355,1.12],'Fireplace · Listen','壁炉 · 听炉火',true],
    ...Object.entries({
      bookshelf:[-1.48,1.34,.69], travel:[0,2.03,.096], vinyl:[-1.47,2.018,.705],
      yoga:[-.24,.032,2.70], tennis:[-1.53,.55,1.27], skiing:[-1.915,1.09,1.48], golf:[-1.93,.49,1.93],
      hiking:[1.262,.39,1.55],
    }).map(([key,point])=>[key,point,lifeTitle(key,false),lifeTitle(key,true),true]),
    ['about',[-.59,1.197,.834],'Meet '+brand('name'),'关于我',true],
    ['manuscript',[.69,.91,.89],'Read manuscript','阅读手稿',true],
    ['research',[-1.55,2.556,.22],'Research','研究',true],
    ['explore',[1.18,1.33,.70],'Explore','探索',true],
  ],
];
export function getMarkers(desk) {
  return [...desk.querySelectorAll('.desk-object')].map(el=>{
    const bay=+el.parentElement.dataset.station,key=el.dataset.desk;
    const [,point]=targets[bay].find(([name])=>name===key);
    return {el,bay,key,point};
  });
}
export function cabinMarkup(zh, live) {
  const t = (en,cn) => zh ? cn : en;
  const sea = brand('broadcastName',zh);
  const join = `href="${live}" target="_blank" draggable="false" rel="noopener noreferrer"`;
  const markers=targets.map((list,i)=>`<div class="cabin-${['front','music','wall','library'][i]}" data-station="${i}">
    ${list.filter(([key,,en])=>en && (key!=='sea' || live)).map(([key,,en,cn,pin])=>{
      const attr=key==='sea'?join:['about','research','explore','create','write','practice','art','music'].includes(key)?`href="#${key}" draggable="false"`:'';
      const tag=attr?'a':'button';
      return `<${tag} ${isLife(key)?'data-life-object':attr} class="desk-object ${pin?'desk-pin':''} ${key==='computer'?'desk-enter':key==='wall'?'cabin-write':''}"
        data-desk="${key}" ${['create','write','practice','art','research','bookshelf','music','computer'].includes(key)?'data-chapter-object':''} aria-label="${t(en,cn)}" hidden><span>${t(en,cn)}</span></${tag}>`;
    }).join('')}</div>`).join('');
  const mobile = [
    [...(live?[['sea',sea,sea]]:[]),['notes','Field Notes','研究手记'],['computer',brand('osTitle'),'电脑']],
    [['tape','Tape','磁带机'],['synth','Synth','合成器'],['cartridge',...brandPair('instrument')],['music','Sound Lab','声音实验室']],
    [['write','Write','写作'],['create','Create','创造'],['wall','Wall','留言'],['practice',...brandPair('practiceName')],['art','Art','艺术']],
    [['bookshelf','Bookshelf','书架'],['research','Research','研究'],['#about','About','关于我'],['manuscript','Manuscript','手稿'],['hearth','Fire','壁炉']]
  ];
  return `<div class="cabin-markers">${markers}</div>
    <div class="desk-mobile">${mobile.map((group,i)=>`<nav data-tools="${i}" ${i?'hidden':''}>
      ${group.map(([key,en,cn])=>key==='sea' ? `<a ${join}>${sea} ↗</a>` : key[0]==='#' ?
      `<a href="${key}">${t(en,cn)}</a>` : `<button data-desk="${key}">${t(en,cn)}</button>`).join('')}</nav>`).join('')}</div>
    <div class="cabin-guidance" aria-hidden="true">${icon('M1 12h22M6 7l-5 5 5 5m12-10 5 5-5 5')}
      <span>${t('Drag to look · Scroll to zoom · 1–4 walls · L eye level','拖动环顾 · 滚轮缩放 · 1–4 切墙 · L 平视')}</span>
      <span>${t('Drag to look around · Pinch to zoom','拖动环顾 · 双指缩放')}</span>
      <span class="guide-overview">${t('Tap a wall or choose a view below','点墙面或下方名称进入')}</span></div>
    <nav class="cabin-nav" aria-label="${t('Look around the room','环顾工作室')}">
      <button data-step-bay="-1" aria-keyshortcuts="ArrowLeft Q" title="${t('Look left','向左转')} (← / Q)" aria-label="${t('Look left','向左转')}">${arrow}</button>
      ${labels.map((pair,i)=>`<button data-bay="${i}" aria-pressed="${!i}" aria-keyshortcuts="${i+1}" title="${t(...pair)} (${i+1})">${icon(icons[i])}${t(...pair)}</button>`).join('')}
      <button data-step-bay="1" aria-keyshortcuts="ArrowRight E" title="${t('Look right','向右转')} (→ / E)" aria-label="${t('Look right','向右转')}">${arrow}</button>
    </nav>`;
}

export function mountBoard(desk, zh, signal, update, onClose) {
  const pins = desk.querySelector('.cabin-wall');
  function show(notes) {
    pins.querySelectorAll('.cabin-pin').forEach(el=>el.remove());
    for (const [i,note] of notes.slice(0,6).entries()) {
      const card = document.createElement('button');
      card.className = 'desk-object cabin-pin';
      card.dataset.desk = 'note'+i;
      card.dataset.note = note.id;
      card.hidden = true;
      const label = note.text || note.author || (zh?'查看留言':'View note');
      card.setAttribute('aria-label',label);
      const span=document.createElement('span');
      span.textContent=label;
      card.append(span);
      pins.append(card);
    }
    update(notes);
  }
  return mountWall(desk.querySelector('.desk-wall-host'), {zh, signal, onChange:show,onClose});
}

// Schedule short interlocking parts on the same instruments as the desktop.
// No audio is loaded or played before the visitor presses the tape deck.
export function mountTape(desk, zh, signal) {
  const buttons = desk.querySelectorAll('[data-desk=tape]');
  const audio = createPianoAudio(stop);
  const phrase = [50,57,64,69,74,69,64,57,48,55,62,67,72,67,62,55,
                  53,60,65,69,76,72,69,60,55,62,69,72,76,74,69,62];
  let timer, beat, next, track;
  function state(on) {
    desk.toggleAttribute('data-tape',on);
    for (const button of buttons) {
      button.setAttribute('aria-pressed',String(on));
      const text = zh ? (on?'暂停磁带':'播放磁带') : (on?'Pause tape':'Play tape');
      button.setAttribute('aria-label',text);
      const label = button.querySelector('span');
      if (label) label.textContent = text;
      else button.textContent = zh ? (on?'暂停':'磁带机') : (on?'Pause':'Tape');
    }
  }
  function stop() {
    clearInterval(timer);
    timer = null;
    track=null;
    audio.stop();
    state(false);
    desk.dispatchEvent(new Event('tapechange'));
  }
  function schedule() {
    const notes=track?.notes||phrase;
    const now = audio.now();
    if (next < now-.29) next = now;
    while (next < now+.17) {
      const delay = Math.max(next-now,0);
      audio.play(notes[beat],'harp',{delay,level:.62})(1.65);
      if (beat%8===0) audio.play(notes[beat]+19,'bell',{delay,level:.28})(2.5);
      beat = (beat+1)%notes.length;
      next += track?.step??.29;
    }
  }
  state(false);
  signal.addEventListener('abort',()=>{stop();audio.dispose();},{once:true});
  document.addEventListener('visibilitychange',()=>{if (document.hidden) stop();},{signal});
  return {stop, track:()=>track, toggle(selection) {
    if(timer && selection===track)return stop();
    if(timer)stop();
    if (!audio.ready()) return;
    track=selection;
    beat = 0;
    next = audio.now();
    schedule();
    timer = setInterval(schedule,65);
    state(true);
    desk.dispatchEvent(new Event('tapechange'));
  }};
}
