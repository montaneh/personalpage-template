import {lifeData} from './life-data.js';

const topics=Object.keys(lifeData);
const local=(pair,zh)=>pair[zh?1:0];
const label=(key,zh)=>local(lifeData[key].label,zh);
export const lifeLabels=[false,true].map(zh=>topics.map(key=>label(key,zh)).join(' · '));
export const lifeView={yaw:-94,pitch:11,zoom:0,life:1};
export const isLife=key=>topics.includes(key);
export const lifeTitle=(key,zh)=>label(key,zh)+' · '+label(key,!zh);

// The desktop chapter, Lite and the physical drawer share the same set of
// entries. Only the room has a record player and a window to operate.
function contents(key,{zh,records,localized,escape,entryLabel},physical){
  const item=lifeData[key], t=pair=>escape(local(pair,zh));
  const row=(a,b)=>`<strong>${a}</strong><small>${b}</small>`;
  let html=`<p>${t(physical && item.hint ? item.hint : item.intro)}</p>`;
  if(item.books){
    const active=[...records.values()].filter(b=>b.type==='reading' && ['reading','rereading'].includes(b.readingStatus));
    const ids=new Set([...active.map(b=>b.id),...item.books]);
    for(const id of ids){
      const b=records.get(id);
      if(b?.type==='reading')html+=`<a class="life-row" href="#entry/${encodeURIComponent(id)}">${row(escape(localized(b,'title')),escape(entryLabel(b)))}</a>`;
    }
  }
  if(item.gear)html+=`<div class="life-row">${row(zh?'装备':'Kit',t(item.gear))}</div>`;
  for(const [title,body] of item.notes||[])html+=`<div class="life-row">${row(t(title),t(body))}</div>`;
  const options=item.tracks||item.cities||[];
  for(const [i,opt] of options.entries()){
    const text=row(t(opt.name),opt.scene?t(opt.scene):`♩ ${Math.round(60/opt.step)} BPM`);
    if(physical)html+=`<button type="button" class="life-row" data-choice="${i}" aria-pressed="false">${text}<span></span></button>`;
    else html+=`<div class="life-row">${text}</div>`;
  }
  if(item.link){
    const [href,en,cn]=item.link;
    html+=`<a class="life-link" href="${escape(href)}">${t([en,cn])} ↗</a>`;
  }
  return html;
}

export function lifeChapter(options,spatial){
  const {zh}=options;
  return `<div class="life-list" data-page-interactive>`+topics.map(key=>`
    <details><summary>${lifeTitle(key,zh)}</summary>
    ${spatial?`<a class="life-link" href="#now/life/${key}">${zh?'在房间里打开':'Open in the room'} ↗</a>`:''}
    ${contents(key,options,false)}</details>`).join('')+'</div>';
}

// Library-local eye, aim, vertical angle. The off-centre projection in
// desk-room.js reserves space for the drawer without cropping the subject.
const shots={
  bookshelf:[-1.45,1.51,2.48,-1.56,1.40,.56,53],
  travel:[.24,1.87,2.46,0,1.95,.10,48],
  vinyl:[-1.22,2.45,1.08,-1.47,2.025,.51,38],
  yoga:[-.26,1.84,4.05,-.24,.018,2.7,48],
  tennis:[-1.21,.56,2.40,-1.52,.37,1.30,48],
  skiing:[-.74,1.06,3.09,-1.94,.86,1.45,55],
  hiking:[.79,.68,2.58,1.32,.38,1.40,46],
  golf:[-.56,1.03,2.87,-2.045,.68,1.87,55],
};
export function lifePose(key,aspect){
  const pose=shots[key].slice();
  const required={vinyl:1.42,yoga:1.64,bookshelf:1.2,travel:1.18}[key]||.72;
  const fit=aspect<.93?Math.max(1.94,required/(aspect*1.5)):Math.max(1,required/(aspect*.68));
  pose[6]=Math.min(112,2*Math.atan(Math.tan(pose[6]*Math.PI/360)*fit)*180/Math.PI);
  return pose;
}

export function mountLife(desk,options,{signal,focus,exit,tape,paint}){
  const {zh}=options;
  const panel=document.createElement('aside');
  panel.className='life-drawer';
  panel.dataset.pageInteractive='';
  panel.setAttribute('aria-label',zh?'生活':'Life');
  panel.inert=true;
  const tabs=document.createElement('nav');
  tabs.className='life-tabs';
  tabs.setAttribute('aria-label',zh?'生活主题':'Life topics');
  tabs.innerHTML=topics.map(key=>`<button data-life-topic="${key}">${label(key,zh)}</button>`).join('');
  desk.append(tabs,panel);
  const state={mood:null};
  let current, opener, city=0;
  const select=s=>panel.querySelector(s);
  function sync(){
    if(!current)return;
    for(const b of panel.querySelectorAll('[data-choice]')){
      const song=current==='vinyl';
      const on=song?tape.track()===lifeData.vinyl.tracks[+b.dataset.choice]:+b.dataset.choice===city;
      b.setAttribute('aria-pressed',String(on));
      b.querySelector('span').textContent=song?(on?(zh?'暂停':'Pause'):(zh?'播放':'Play')):on?'✓':'';
    }
  }
  tabs.addEventListener('click',e=>{
    const key=e.target.dataset.lifeTopic;
    if(key && key!==current)focus(key);
  },{signal});
  panel.addEventListener('click',e=>{
    const b=e.target.closest('button[data-choice],button[data-dismiss]');
    if(!b)return;
    if(b.hasAttribute('data-dismiss'))return exit();
    const i=+b.dataset.choice;
    if(current==='travel'){
      city=i;state.mood=lifeData.travel.cities[i].windowMood;
    } else tape.toggle(lifeData.vinyl.tracks[i]);
    sync();paint();
  },{signal});
  desk.addEventListener('tapechange',sync,{signal});
  signal.addEventListener('abort',()=>{tabs.remove();panel.remove();},{once:true});
  return {
    state,
    open(key){
      if(!current)opener=document.activeElement;
      current=key;
      state.mood=key==='travel'?lifeData.travel.cities[city].windowMood:null;
      for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.lifeTopic===key));
      panel.innerHTML=`<header><a href="#life">${zh?'生活 · Life':'Life'} ↗</a>
        <button data-dismiss aria-label="${zh?'关闭':'Close'}">×</button></header>
        <h2>${label(key,zh)}</h2>${contents(key,options,true)}`;
      sync();panel.inert=false;panel.scrollTop=0;
      select('[data-dismiss]').focus({preventScroll:true});
    },
    close(){
      current=null;panel.inert=true;state.mood=null;tape.stop();
      for(const b of tabs.children)b.setAttribute('aria-pressed','false');
      if(opener?.isConnected)opener.focus({preventScroll:true});
    },
  };
}
