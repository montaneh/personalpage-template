// Two independently looping stereo beds. One carries the air moving through
// the grate, the other the uneven clusters of cracks from splitting wood.
function bed(context, seconds, crackles) {
  const rate=24000, length=rate*seconds;
  const buffer=context.createBuffer(2,length,rate);
  const channels=[buffer.getChannelData(0),buffer.getChannelData(1)];
  const rand=Math.random, noise=()=>rand()*2-1;
  if (!crackles) {
    let low=0,mid=0,motion=0,air=0;
    for (let i=0;i<length;i++) {
      motion+=.00023*(noise()-motion);
      const n=noise();
      low+=.033*(n-low);
      mid+=.13*(n-mid);
      air+=.45*(noise()-air);
      const fade=Math.min(1,i/450,(length-i-1)/450);
      const level=fade*(.93+.34*Math.tanh(motion*103));
      const body=(low*.48+mid*.079+air*.019)*level;
      channels[0][i]=body+noise()*.004*level;
      channels[1][i]=body+noise()*.004*level;
    }
    // Overlap the ends of the bed so the draught is continuous.
    const span=rate/2;
    for(const samples of channels) {
      for(let i=0;i<span;i++) {
        const phase=i/span*Math.PI/2;
        samples[i]=samples[i]*Math.sin(phase)+samples[length-span+i]*Math.cos(phase);
      }
    }
  } else {
    function pop(offset,strength) {
      const pan=.12+.76*rand(),tone=190+1100*rand(),decay=.004+.022*rand();
      const gL=Math.sqrt(1-pan)*strength, gR=Math.sqrt(pan)*strength;
      let wood=0;
      for(let j=0;j<rate*decay*7;j++) {
        const t=j/rate, at=(Math.floor(offset*rate)+j)%length;
        const grain=noise();
        wood+=.32*(grain-wood);
        const impulse=(grain*.8+wood)*Math.exp(-t*5/decay);
        const ring=(wood*.56+.26*Math.sin(2*Math.PI*tone*t))*Math.exp(-t/decay);
        const value=(impulse+ring)*Math.min(1,j/4);
        channels[0][at]+=gL*value;
        channels[1][at]+=gR*value;
      }
    }
    for(let start=.06;start<seconds;start+=.05+rand()**2*.59){
      const strength=.08+rand()**3*.42;
      pop(start,strength);
      for(let k=0;k<rand()*7;k++) pop(start+.008+rand()**2*.23,strength*(.13+.45*rand()));
    }
    for(let i=0;i<seconds*44;i++)pop(rand()*seconds,.018+.055*rand());
  }
  const source=context.createBufferSource();
  source.buffer=buffer;
  source.loop=true;
  source.loopEnd=seconds-(crackles?0:.5);
  return source;
}

export function fireplaceSound(signal) {
  let context, gain, timer;
  function stop() {
    if(!context)return;
    clearTimeout(timer);
    const old=context;
    context=gain=null;
    old.close().catch(()=>{});
  }
  signal.addEventListener('abort',stop,{once:true});
  return function volume(level,onError) {
    if(signal.aborted || (!context && !level))return;
    clearTimeout(timer);
    try {
      if(!context) {
        context=new AudioContext();
        gain=context.createGain();
        gain.gain.value=0;
        gain.connect(context.destination);
        for(const source of [bed(context,9,false),bed(context,19,true)]){
          source.connect(gain);
          source.start();
        }
      }
      const current=context;
      if(level && current.state==='suspended')current.resume().catch(()=>{
        if(context===current){stop();onError();}
      });
      gain.gain.setTargetAtTime(level,current.currentTime,.095);
      if(!level)timer=setTimeout(stop,600);
    } catch {
      stop();onError();
    }
  };
}
