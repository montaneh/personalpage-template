import { filmPrints, filmDemo, locatePrint, projectFilm } from './film-portrait.js?v=soft6';

// All landmarks are in the original transparent portrait's coordinate space.
// The hit area stays fixed while the pose and the foreground move together.
const WIDTH = 1085, HEIGHT = 1449;
const TAU = Math.PI * 2;
const beads = [[382,778],[373,795],[373,814],[386,836],[397,854],[420,863],
  [438,868],[460,872],[485,874],[511,873],[533,865],[556,861],[580,851],[602,839],[619,824],[630,810]];
const demos = [[475,406],[637,523],[510,593],[253,745],[681,629],[511,873],
  [519,510],[553,292],[863,996],[537,1215],[651,456]];

const clamp = x => Math.min(1, Math.max(0, x));
const ease = x => clamp(x) ** 2 * (3 - 2 * clamp(x));
const pulse = (t, rise, fall) => ease(t / rise) * ease((1 - t) / fall);
const spring = t => Math.sin(t * 10.5) * Math.exp(-3.8 * t) * (1 - t);

function locate(x, y) {
  const near = (cx, cy, rx, ry) => ((x - cx)/rx)**2 + ((y - cy)/ry)**2 <= 1;
  if (near(473,402,79,57)) return 'wink-left';
  if (near(648,450,78,55)) return 'wink-right';
  if (near(351,538,54,65) || near(687,620,56,70)) return 'hoop';
  if (near(511,594,92,50)) return 'song';
  if (near(531,508,49,61)) return 'nose';
  if (near(550,465,184,231)) return y < 405 ? 'brow' : 'cheek';
  if (near(504,836,164,97) || (y >= 678 && y < 838 && x > 395 && x < 621)) return 'necklace';
  if (y < 815 || (x > 149 && x < 382 && y < 1230) || (x < 374 && y >= 1230)
      || (x > 280 && x < 427 && y > 950) || (x > 930 && y < 980)) return 'hair';
  if (y > 1132 && x >= 409 && x < 780) return 'constellation';
  return 'shoulder';
}

function wash(c, x, y, rx, ry, color) {
  c.save();
  c.translate(x, y);
  c.scale(rx, ry);
  const fill = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  fill.addColorStop(0, color);
  fill.addColorStop(1, color.slice(0,7) + '00');
  c.fillStyle = fill;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

function star(c, x, y, r, angle = 0, color = '#fff8d0') {
  if (r < .45) return;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  wash(c, 0, 0, r * 1.8, r * 1.8, color + '77');
  c.beginPath();
  for (let i = 0; i < 4; i++) {
    c.moveTo(0, -r);
    c.quadraticCurveTo(0, 0, r, 0);
    c.lineTo(0, 0);
    c.closePath();
    c.rotate(TAU / 4);
  }
  c.fillStyle = color;
  c.fill();
  c.restore();
}

function disc(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}

// Two tiny, softly feathered brushes for the lit and shaded sides of the face.
// Their fine grain stays fixed through a blink, like the paper of the portrait.
const brushes = new Map();
function lidBrush(right) {
  if (brushes.has(right)) return brushes.get(right);
  const swatch = document.createElement('canvas');
  swatch.width = 116;
  swatch.height = 68;
  const ctx = swatch.getContext('2d');
  const paint = ctx.createImageData(swatch.width, swatch.height);
  let seed = 73;
  for (let i = 0; i < paint.data.length; i += 4) {
    const x = i / 4 % swatch.width - 18;
    const y = Math.floor(i / 4 / swatch.width) - 44;
    const u = (x - 38) / 46;
    const d = Math.hypot(u, (y+3)/34);
    const shade = 24*u*u + 19*Math.exp(-((y + 15 - 9*u*u)**2)/53);
    const light = Math.exp(-((y + 2)**2)/86 - 3*u*u)*12;
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    const tone = light - shade + (seed/4294967296 - .5) * 15;
    paint.data[i]   = (right ? 223 : 240) + tone;
    paint.data[i+1] = (right ? 149 : 166) + tone;
    paint.data[i+2] = (right ? 117 : 134) + tone;
    paint.data[i+3] = 255 * ease((1.18 - d)/.38);
  }
  ctx.putImageData(paint,0,0);
  brushes.set(right,swatch);
  return swatch;
}

// The two eyes have different inclinations. Each lid pivots between its
// own canthi. The crease, lash line and individual lashes move with it.
function lid(c, right, close) {
  if (close <= .001) return;
  c.save();
  if (right) c.transform(-.985, -.2, -.2, .985, 679, 471);
  else c.transform(.94, .37, -.37, .94, 438, 395);
  c.globalAlpha *= ease(close * 4);
  const arch = -27 + 44 * close;
  c.save();
  c.beginPath();
  c.moveTo(-18, 12);
  c.lineTo(-4, 1);
  c.bezierCurveTo(15, arch + 2, 62, arch + 3, 81, 1);
  c.lineTo(98, 10);
  c.lineTo(98,-44);
  c.lineTo(-18,-44);
  c.clip();
  c.drawImage(lidBrush(right), -18, -44);
  c.restore();
  c.lineCap = 'round';
  c.strokeStyle = '#813c242d';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(2, -5);
  c.bezierCurveTo(24, -30 + close*12, 62, -22 + close*12, 78, -4);
  c.stroke();
  c.shadowColor = '#80371f8c';
  c.shadowBlur = 4;
  c.fillStyle = '#391e18';
  c.beginPath();
  c.moveTo(-9, -3 + close * 7);
  c.bezierCurveTo(11, arch-4, 62, arch-2, 80, 0);
  c.bezierCurveTo(54, arch+2, 13, arch+4, -9, -3 + close * 7);
  c.fill();
  c.shadowBlur = 0;
  for (let i = 0; i < 16; i++) {
    const u = (i + .8) / 18;
    const x = 79 * u - 3, y = 3 * u * (1-u) * arch;
    const l = (1-u) * (11 + 4*Math.cos(4.8*i));
    c.lineWidth = 1.9 - u;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x-3, y+l*(close-.45), x-l, y+l*(close*1.37-.5));
    c.strokeStyle = '#49251dcc';
    c.stroke();
  }
  c.restore();
}

function blink(c, amount) {
  lid(c, false, amount);
  lid(c, true, amount);
}

function blush(c, right, strength) {
  c.save();
  c.translate(right ? 632 : 429, right ? 528 : 471);
  c.rotate(.28);
  c.globalAlpha *= strength;
  wash(c, 0, 0, 75, 51, '#ea526794');
  wash(c, 0, 0, 48, 26, '#ed5d6459');
  c.restore();
}

// A pearl of sound leaves the lips and drifts up alongside the face.
function song(c, t) {
  const p = 1 - (1 - t) ** 2;
  const x = 563 + 286 * p, y = 600 + 85 * Math.sin(t * Math.PI) - 228 * t*t;
  const r = 9 + 45 * ease(t/.45);
  c.save();
  c.translate(x, y);
  const film = c.createRadialGradient(-r*.25, -r*.28, 1, 0, 0, r);
  film.addColorStop(0, '#ffffffeb');
  film.addColorStop(.56, '#d8fff4d6');
  film.addColorStop(.83, '#beb7f6b8');
  film.addColorStop(.94, '#ffd7dbeb');
  film.addColorStop(1, '#ffffffe8');
  disc(c, 0, 0, r, film);
  c.strokeStyle = 'white';
  c.lineWidth = 3;
  c.beginPath();
  c.arc(0,0,r*.87,3.44,4.48);
  c.stroke();
  c.rotate(-.13 + .15*Math.sin(6*t));
  c.scale(r/50, r/50);
  c.fillStyle = '#183630';
  c.fill(new Path2D('M-12 10V-17L19 -24V10C19 20 3 22 3 14C3 9 11 6 15 7V-13L-8 -8V17C-8 27 -25 29 -25 21C-25 15 -18 11 -12 12Z'));
  c.restore();
  star(c, x+r*.65, y-r*.65, r*.36, t);
  disc(c, x-r*1.37, y+r*.44, r*.19, '#ebfffbce');
  disc(c, x-r*1.15, y+r*.89, r*.09, '#fff4c8e6');
}

// Follow the sweep of the painted locks, with a travelling crest of light.
const curls = [
  [[426,223],[195,419],[393,543],[152,738]],
  [[223,655],[-37,932],[489,1116],[202,1319]],
  [[729,296],[824,477],[1068,572],[710,790]],
  [[960,590],[593,791],[961,810],[1038,944]],
];

function traceCurl(c, index, t) {
  const control = curls[index];
  const point = u => {
    const v = 1-u;
    return [0,1].map(i => v**3 * control[0][i] + 3*v*v*u*control[1][i] +
      3*v*u*u*control[2][i] + u**3 * control[3][i]);
  };
  for (let j=0; j<3; j++) {
    const phase = clamp(t * 1.37 - .075*j);
    const crest = 1 - (1-phase)**1.5;
    c.beginPath();
    let x, y;
    for (let i=0; i<=42; i++) {
      const u = clamp(crest - (1-i/42)*.52);
      [x,y] = point(u);
      x += (j-1) * 22 + 14 * Math.sin(7*u - 6*t);
      y += j*7;
      c.lineTo(x, y);
    }
    c.strokeStyle = ['#66f8ffb0','#a5fffed6','#fff9cc80'][j];
    c.lineWidth = j === 1 ? 3.4 : 1.6;
    c.lineCap = 'round';
    c.stroke();
    star(c, x, y, [13,27,9][j]*pulse(phase,.19,.31), t+j*.12, j===1 ? '#fffbd5' : '#aeffff');
  }
}

function necklace(c, x, t, strand = beads) {
  const closest = strand.reduce((best, [px], i) => Math.abs(px-x) < Math.abs(strand[best][0]-x) ? i : best, 0);
  strand.forEach(([px,py], i) => {
    const delay = Math.abs(i-closest) * .034;
    const light = pulse((t-delay)/.33, .26, .74);
    if (!light) return;
    c.save();
    c.globalAlpha *= Math.sqrt(light);
    wash(c, px, py, 27, 29, '#ffcd6b88');
    star(c, px-2, py-4, light*(i%2 ? 24 : 9), -.4+t*.9);
    c.restore();
  });
}

// A point of reflected light moves around the hoop, then rings out.
function hoop(c, right, t) {
  c.save();
  c.translate(right ? 685 : 357, right ? 621 : 538);
  c.rotate(right ? .18 : .34);
  c.save();
  const angle = -1.55 + (right ? 1 : -1) * (1 - (1-t)**2) * 5.4;
  const x=29*Math.cos(angle), y=37*Math.sin(angle);
  for (let j=0; j<2; j++) {
    const age = clamp(t*1.32 - .26*j);
    c.globalAlpha = .9*pulse(age,.23,.7);
    c.strokeStyle = '#fff3bc';
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(0,0,29+age*53,37+age*57,0, right ? -1.4 : 1.5, right ? 1.6 : 4.6);
    c.stroke();
  }
  c.restore();
  star(c,x,y,28,t*2);
  star(c,-x,-y,10,t);
  c.restore();
}

function constellation(c, points, t) {
  const tip = clamp(t * 1.68) * (points.length - 1);
  c.strokeStyle = '#fff8ceb5';
  c.lineWidth = 1.9;
  for (let i=0; i<=tip; i++) {
    const [x,y,r] = points[i];
    if (i < points.length - 1) {
      const next = points[i+1], f=clamp(tip-i);
      c.beginPath();
      c.moveTo(x,y);
      c.lineTo(x+f*(next[0]-x),y+f*(next[1]-y));
      c.stroke();
    }
    star(c,x,y,r*(.88+.12*Math.sin(t*11+i*2)),.26*Math.sin(t*6+i));
  }
}

function draw(c, part, x, y, t, print) {
  const right = part === 'wink-right' || (part !== 'wink-left' && x > 538);
  const wink = pulse((t-.025)/.63, .21, .34);
  const flicker = pulse(t/.38, .36, .54);
  let lean = 0, lift = 0;
  c.globalAlpha = pulse(t,.11,.30);
  switch (part) {
    case 'wink-left':
    case 'wink-right':
      lid(c,right,wink);
      blush(c,right,.36*wink);
      star(c, right ? 716 : 394, (right ? 445 : 383)-27*t, 24*pulse(t,.26,.62), t*.7);
      star(c, right ? 736 : 382, (right ? 464 : 405)-10*t, 10*pulse(t,.38,.53), -t);
      lean = 1.55;
      break;
    case 'nose':
      if (!print) blink(c, flicker + pulse((t-.39)/.35,.36,.58));
      star(c,...(print?.nose || [522,505]),18+7*Math.sin(t*16),t);
      lift = -1.45;
      break;
    case 'cheek':
      c.save();
      if (print) {
        c.translate(x,y);
        wash(c,0,0,64,48,'#ff837869');
      } else {
        blush(c,right,1);
        blush(c,!right,.68);
        c.translate(right ? 630 : 427, right ? 523 : 473);
      }
      constellation(c,[[-31,-8,5],[-9,7,10],[9,-4,4],[31,5,7]],t);
      c.restore();
      lean = 2.6;
      break;
    case 'brow':
      if (!print) blink(c, flicker);
      constellation(c,[[396,230,10],[453,138,15],[530,151,8],[598,89,28],[676,152,10],[750,148,18],[778,243,8]],t);
      lift = 1.6;
      break;
    case 'song':
      if (print) c.translate(print.mouth[0]-563, print.mouth[1]-600);
      song(c,t);
      if (!print) {
        blush(c,true,.38);
        blush(c,false,.38);
      }
      lean = -1.8;
      break;
    case 'hair':
      if (print === filmPrints.film) wash(c, x, y, 38, 55, '#bfeeff75');
      else traceCurl(c, right ? (y < 610 ? 2 : 3) : (y < 650 ? 0 : 1), t);
      star(c,x,y-32*t, 20*flicker, -t, '#c5ffff');
      lean = 3.3;
      break;
    case 'hoop':
      if (print?.rim) {
        const phase = (1 - (1-t)**1.35)*(print.rim.length-1);
        star(c,734,522,22*flicker,t);
        for (let j=0; j<3; j++) {
          const u = Math.max(0, phase - j*.82);
          const i = Math.min(Math.floor(u),print.rim.length - 2);
          const [ax,ay] = print.rim[i], [bx,by] = print.rim[i+1];
          star(c,ax+(bx-ax)*(u-i),ay+(by-ay)*(u-i),[33,13,7][j],t,'#fff6c4');
        }
        lean = -1.8;
        break;
      }
      if (print) {
        const [px,py] = print.hoop;
        c.translate(px-(right ? 685 : 357),py-(right ? 621 : 538));
      }
      hoop(c,right,t);
      lean = -2.65;
      break;
    case 'necklace':
      necklace(c,x,t,print?.beads);
      break;
    case 'neck':
    case 'shoulder':
      if (!print) blink(c, flicker);
      star(c,x,y-90*t,28,1.3*t);
      star(c,x+(right ? -41 : 41),y+25-68*t,14,-t);
      lean = 4;
      lift = 2;
      break;
    case 'constellation':
      if (print) c.translate(print === filmPrints.blue ? 225 : 164, print === filmPrints.blue ? 164 : 68);
      constellation(c,[[426,1227,11],[482,1177,21],[536,1229,9],[596,1199,14],[651,1241,23],[708,1207,13]],t);
      break;
  }
  return [lean * (right ? 1 : -1), lift];
}

export function createPortrait(button, reduced, translate) {
  const art = button.querySelector('.portrait-art');
  const canvas = art.querySelector('canvas');
  const image = art.querySelector('img');
  const source = {original:image.dataset.original, film:image.dataset.film, blue:image.dataset.blue};
  const mode = document.documentElement.dataset.portraitMode || new URLSearchParams(location.search).get('portrait');
  const template = document.querySelector('#portrait-versions');
  const available = Object.keys(source).filter(key => source[key]);
  if (!available.length) {
    button.hidden = true;
    return {reset() {}};
  }
  if (mode === 'compare' && available.length > 1) {
    for (const option of template.content.querySelectorAll('[data-version]')) {
      if (!source[option.dataset.version]) option.remove();
    }
    template.replaceWith(template.content);
  }
  const group = document.querySelector('#portrait-switch');
  let print, width, height;
  let frame, timer, cycle = 0;
  function reset() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    canvas.hidden = true;
    art.style.removeProperty('transform');
    delete button.dataset.reaction;
  }

  function select(version) {
    reset();
    cycle = 0;
    print = filmPrints[version];
    width = print?.width ?? WIDTH;
    height = print?.height ?? HEIGHT;
    image.width = width;
    image.height = height;
    if (image.src !== source[version]) image.src = source[version];
    button.dataset.version = version;
    button.dataset.i18nLabel = print ? 'playFilm' : 'playPortrait';
    button.setAttribute('aria-label',translate(button.dataset.i18nLabel));
    group?.querySelectorAll('button').forEach(option => {
      option.setAttribute('aria-pressed',String(option.dataset.version===version));
    });
  }
  select(available.includes(mode) ? mode : source.film ? 'film' : available[0]);
  group?.addEventListener('click', event => {
    const option = event.target.closest('button[data-version]');
    if (option) select(option.dataset.version);
  });

  function react(x,y) {
    reset();
    if (!image.complete || !image.naturalWidth) return;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const c = canvas.getContext('2d');
    if (!c) return;
    const hit = print && locatePrint(print,x,y);
    const part = hit?.part || locate(x,y);
    const projection = part === 'film-frame' || part === 'reel';
    button.dataset.reaction = part;
    canvas.hidden = false;
    const still = reduced();
    const stillTime = part.startsWith('wink') || part === 'nose' || part === 'necklace' ? .2 : .55;
    const start = performance.now();
    const duration = projection ? 1850 : part === 'song' || part === 'constellation' ? 1360 : 1040;
    function paint(now) {
      const t = still ? stillTime : clamp((now-start)/duration);
      if (t >= 1) { reset(); return; }
      c.clearRect(0,0,width,height);
      c.save();
      let lean = 0, lift = 0;
      if (projection) projectFilm(c,image,print,hit,t);
      else [lean,lift] = draw(c,part,x,y,t,print);
      c.restore();
      if (still) {
        timer = setTimeout(reset,projection ? 1300 : 540);
        return;
      }
      const k = spring(t);
      art.style.transform = `translateY(${-k*lift}%) rotate(${k*lean}deg)`;
      frame = requestAnimationFrame(paint);
    }
    paint(start);
  }
  button.addEventListener('click', event => {
    if (event.detail === 0) {
      react(...(print ? filmDemo(print,cycle++) : demos[cycle++ % demos.length]));
      return;
    }
    const b = button.getBoundingClientRect();
    react((event.clientX-b.left)*width/b.width, (event.clientY-b.top)*height/b.height);
  });
  document.addEventListener('visibilitychange', reset);
  return { reset };
}
