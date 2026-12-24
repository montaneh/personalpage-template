// Registration in each print's own coordinate system. Each tuple
// describes the inside of a single exposure, excluding the perforated rails.
const yellow = {
  width: 1122, height: 1402,
  color: '#fbc707',
  eyes: [[366,501],[535,452]],
  frames: [
    [[331,528,55,77],[325,612,61,99],[324,720,64,83],[325,810,64,87],
      [326,905,64,120],[326,1033,65,87],[327,1127,64,89],[327,1226,64,116]],
    [[524,470,57,76],[527,553,64,93],[530,656,66,78],[531,743,67,107],
      [534,857,68,101],[535,965,70,98],[536,1069,70,97],[537,1174,71,128]],
  ],
  // Track the front of the wrapped hoop down to the lowest point, then the
  // foreshortened back edge up to the lobe. The open centre stays interactive.
  rim: [[734,522],[721,543],[710,568],[702,596],[698,626],[698,656],
    [700,689],[706,721],[716,751],[727,778],[741,795],[756,805],
    [772,798],[787,778],[794,753],[798,723],[800,692],[797,660],
    [792,630],[787,601],[780,571],[768,545],[753,524]],
  nose: [450,574], mouth: [471,647],
};
const blue = {
  width: 1086, height: 1448,
  color: '#b8edff',
  eyes: [[327,578], [529,521]],
  frames: [
    [[292,595,70,101],[290,701,74,126],[288,834,78,95],[288,935,78,96],
      [288,1037,78,104],[288,1147,78,73],[288,1225,78,74],[288,1306,78,132]],
    [[505,550,78,87],[504,644,83,103],[504,753,83,99],[504,860,85,109],
      [504,976,85,100],[504,1082,85,90],[504,1178,85,102],[504,1289,85,148]],
  ],
  hoop: [794,570],
  nose: [434,677], mouth: [451,771],
};
export const filmPrints = { film: yellow, blue };

export function filmDemo(print, step) {
  // Alternate reels so both are easy to reach from the keyboard.
  const i = step % 16;
  const [x,y,w,h] = print.frames[i%2][i>>1];
  return [x+w/2,y+h/2];
}

export function locatePrint(print,x,y) {
  const near = ([cx,cy],rx,ry) => ((x-cx)/rx)**2+((y-cy)/ry)**2 <= 1;
  for (const side of [0,1]) {
    if (near(print.eyes[side],78,44)) return {part:'reel', side};
    const frames = print.frames[side];
    const index = frames.findIndex(([fx,fy,w,h], i) =>
      x >= fx-23 && x <= fx+w+23 &&
      y >= (i === 0 ? print.eyes[side][1]+10 : fy-6) && y <= (i === frames.length-1 ? print.height : fy+h+6));
    if (index >= 0) return {part:'film-frame', side, index};
  }
  if (near(print.nose,50,42)) return {part:'nose'};
  if (near(print.mouth,71,50)) return {part:'song'};
  if (print.rim ? print.rim.some(p=>near(p,30,30)) : near(print.hoop,50,67)) return {part:'hoop'};
  const shortHair = print === yellow;
  if (shortHair && near([603,948],224,94)) return {part:'neck'};
  if (shortHair) {
    const fringe = y < 431 - .18 * (x - 300);
    const sideLocks = (x < 315 && y < 690) || (x > 633 && x < 718 && y < 625) ||
      (x > 795 && y < 690);
    if (fringe || sideLocks) return {part:'hair'};
  }
  const [mx,my] = print.mouth;
  if (near([mx,my-186],232,273)) return {part: y < print.eyes[1][1] ? 'brow' : 'cheek'};
  if (shortHair) {
    if (y < 690) return {part:'hair'};
  } else if (y<845 || (x<490 && y<1180 && (x>113 || y<973)) || (x<487 && x>124) || (x>910 && y<911)) {
    return {part:'hair'};
  }
  if (y>(print===yellow ? 1168 : 1330) && x>550 && x<(print===yellow ? 853 : 888)) return {part:'constellation'};
  return {part:'shoulder'};
}

function illuminate(c,frame,color,amount) {
  const [x,y,w,h] = frame;
  c.save();
  c.globalAlpha *= amount;
  c.shadowColor = color;
  c.shadowBlur = 13;
  c.lineWidth = 4;
  c.strokeStyle = '#fffef3';
  c.strokeRect(x,y,w,h);
  c.globalAlpha *= .3;
  c.fillStyle = color;
  c.fillRect(x,y,w,h);
  c.restore();
}

// Project the selected exposure beside its strip, using the actual photograph
// from the artwork. No extra media loads and no interactive layer over the face.
export function projectFilm(c,image,print,hit,t) {
  const reel = print.frames[hit.side];
  const color = print.color;
  c.save();
  c.globalAlpha = Math.min(1,t*9,(1-t)*6);
  if (hit.part === 'reel') {
    const peak = t * 9.6 - .9;
    reel.forEach((frame,i) => illuminate(c,frame,color,Math.max(0,1-Math.abs(i-peak)/1.45)));
  } else {
    const frame = reel[hit.index];
    const [x,y,w,h] = frame;
    illuminate(c,frame,color,.94);
    const k = 1 - (1 - Math.min(1,t*5,(1-t)*5))**3;
    const scale = 1 + k * (Math.min(243/w,285/h)-1);
    const cx = x+w/2, cy = y+h/2;
    const dx = hit.side ? 879 : 196;
    const dy = Math.min(cy-28,1215);
    c.translate(cx+(dx-cx)*k,cy+(dy-cy)*k);
    c.rotate((hit.side ? 1 : -1)*k*.084);
    c.scale(scale,scale);
    c.shadowColor = '#0a0b17a6';
    c.shadowBlur = 21;
    c.shadowOffsetY = 9;
    c.fillStyle = '#fbfaf2';
    c.fillRect(-w/2-3,-h/2-3,w+6,h+6);
    c.shadowColor = 'transparent';
    c.drawImage(image,x,y,w,h,-w/2,-h/2,w,h);
    const ray = (t-.28)*3;
    if (ray>0 && ray<1) {
      const x0 = (ray-.5)*(w+80);
      const light = c.createLinearGradient(x0-24,12,x0+24,-12);
      light.addColorStop(0,'#fff0');
      light.addColorStop(.5,'#fff6');
      light.addColorStop(1,'#fff0');
      c.fillStyle = light;
      c.fillRect(-w/2,-h/2,w,h);
    }
  }
  c.restore();
}
