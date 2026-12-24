// Each key remains a separate hinged object. The lettering is a decal on its
// upper face, so key travel, the contact surface and the glyph stay together.
const shortcuts=['Z','','X','','C','V','','B','','N','','M','A','W','S','E','D','F','T','G','Y','H','U','J','K','O','L','P',';'];
const pitch=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
export const noteName=midi=>pitch[midi%12]+(Math.floor(midi/12)-1);
export const codeToNote=code=>{
  const char=code==='Semicolon'?';':code.replace(/^Key/,'');
  if(!char)return null;
  const index=shortcuts.indexOf(char);
  return index>=0?index+48:null;
};

export function makeKeyboard(synth,k,white,black) {
  const {group,box,plane,texture}=k;
  const bed=group(synth);
  bed.userData.dynamic=true;
  const count=21, width=.063, controls=[];
  const keys=new Map();
  function addControl(mesh,command,value) {
    mesh.userData.play={command,value};
    controls.push(mesh);
    return mesh;
  }
  function addKey(i,midi,sharp) {
    const w=width*(sharp?.56:.94);
    const d=sharp?.144:.239;
    const h=sharp?.048:.058;
    const z=sharp?.187:.234;
    const y=sharp?.212:.166;
    const x=(i-(count-1)/2)*width;
    const pivot=group(bed,x,y,z-d/2);
    const enamel=(sharp?black:white).clone();
    // Uneven yellowing on the old keytops, preserved after key release.
    if(!sharp) {
      const age=.5+.5*Math.sin(midi*46.7);
      enamel.color.g*=1-.049*age;
      enamel.color.b*=1-.147*age;
    }
    const key=box(pivot,0,0,d/2,w,h,d,enamel,.003);
    const char=shortcuts[midi-48];
    const ink=texture(96,96,(ctx,w,h)=>{
      ctx.fillStyle=sharp?'#dfd6c2':midi===60?'#894a34':'#38312a';
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font='bold 65px monospace';
      ctx.fillText(char||noteName(midi),w/2,h/2,92);
    });
    const label=plane(pivot,0,h/2+.0007,d-w*.64,w*.84,w*.81,
      Object.assign(k.glow(0xffffff).clone(),{map:ink,transparent:true,depthWrite:false}));
    label.rotation.x=-Math.PI/2;
    label.raycast=()=>{};
    addControl(key,'key',midi);
    keys.set(midi,{pivot,enamel,sharp,rest:enamel.color.clone()});
  }
  for(let i=0;i<count;i++) {
    const midi=48+Math.floor(i/7)*12+[0,2,4,5,7,9,11][i%7];
    addKey(i,midi,false);
    if(i!==count-1 && ![2,6].includes(i%7)) addKey(i+.5,midi+1,true);
  }
  // Editable controls are excluded from the furniture bake too. Keep their
  // parent under the same instrument for normal room picking.
  function control(parent,x,y,z,command,value) {
    const knob=group(parent,x,y,z);
    knob.userData.dynamic=true;
    addControl(knob,command,value);
    return knob;
  }
  function update({held,hover,voice,patch,loop,pedal,steps,beat}) {
    for(const [note,{pivot,enamel,sharp,rest}] of keys) {
      const down=held.has(note);
      pivot.rotation.x=down?(sharp?.085:.061):0;
      enamel.emissive.setHex(down?0xa05e21:hover===note?0x715430:0);
      if(down) enamel.color.setHex(0xe7b66b);
      else enamel.color.copy(rest);
    }
    for(const node of controls) {
      const {command,value}=node.userData.play;
      if(command==='key')continue;
      if(command==='dial') {
        node.rotation[node.userData.upright?'y':'z']=(.5-patch[value])*4.7;
      }
      let lit=false;
      if(command==='slider'){
        node.children.find(c=>c.userData.cap).position.y=(patch[value]-.5)*.17;
        lit=patch[value]>.5;
      } else if(command==='select') {
        lit=voice===value;
        node.rotation.z=lit?-.72:.55;
      } else if(command==='step') lit=steps[value];
      else if(command==='loop' || command==='sustain'){
        lit=command==='loop'?loop:pedal;
        if(value>0)node.position.y=value-(lit?.01:0);
      }
      const lamp=node.children.find(child=>child.userData.lamp);
      if(lamp) lamp.material.emissive.setHex(command==='step' && beat===value ? 0xffe5ad : lit ? 0xc8792e : 0);
    }
  }
  return {keys,controls,control,update};
}
