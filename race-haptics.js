const limit=value=>Math.max(0,Math.min(1,value));

const patterns={
  shift:[.13,.34,90,1],
  drs:[.12,.22,100,1],
  tap:[.36,.49,130,2],
  barrier:[.62,.52,185,3],
  crash:[.94,.82,350,4],
  test:[.52,.85,260,5]
};

export function dualSenseRumbleReport(transport,sequence,strong,weak) {
  const bluetooth=transport==='Bluetooth';
  const reportId=bluetooth?0x31:0x02;
  const bytes=new Uint8Array(bluetooth?77:62);
  const offset=bluetooth?2:0;
  if(bluetooth){
    bytes[0]=(sequence&15)<<4;
    bytes[1]=0x10;
  }
  bytes[offset]=0x03; // Select compatibility vibration and enable both motors.
  bytes[offset+2]=Math.round(limit(weak)*255);
  bytes[offset+3]=Math.round(limit(strong)*255);
  if(bluetooth){
    // Bluetooth CRC covers the HID output prefix, report ID, and payload before the CRC.
    let crc=0xffffffff;
    for(const value of [0xa2,reportId,...bytes.subarray(0,73)]){
      crc^=value;
      for(let bit=0;bit<8;bit++) crc=(crc>>>1)^((crc&1)?0xedb88320:0);
    }
    new DataView(bytes.buffer).setUint32(73,(~crc)>>>0,true);
  }
  return {reportId,bytes};
}

export function mountRaceHaptics(motion) {
  const panel=document.querySelector('#haptics-controls');
  const selector=panel.querySelector('select');
  const test=panel.querySelector('button');
  const message=panel.querySelector('small');
  let intensity=.65;
  try{
    const stored=localStorage.getItem('formula-haptics');
    if(stored!==null && ['0','0.35','0.65','1'].includes(stored)) intensity=Number(stored);
  }catch{}
  selector.value=String(intensity);

  let actuator=null,nativeFailed=null,hidActive=false,lastSend=0,lastActuator=null;
  let pulse=null,surface={strong:0,weak:0}, sentStrong=0,sentWeak=0;
  function stop(){
    pulse=null;
    surface={strong:0,weak:0};
    if(lastActuator){
      const ongoing=lastActuator;
      lastActuator=null;
      Promise.resolve(ongoing.reset?.()).catch(()=>{});
    }
    if(hidActive) motion.rumble(0,0);
    hidActive=false;sentStrong=sentWeak=0;lastSend=0;
  }

  selector.addEventListener('change',()=>{
    intensity=Number(selector.value);
    try{localStorage.setItem('formula-haptics',selector.value);}catch{}
    if(!intensity)stop();
  });

  function queue(name, scale=1, now=performance.now()){
    const pattern=patterns[name];
    if(!intensity || !pattern || pulse && pulse.end>now && pulse.rank>pattern[3])return;
    pulse={strong:pattern[0]*scale,weak:pattern[1]*scale,end:now+pattern[2],rank:pattern[3]};
    lastSend=0;
  }

  function onSurface({speed,curb,rough,scrub,elapsed}){
    const pace=limit((speed-4)/50);
    const strip=curb ? .55+.45*Math.sin(elapsed*(45+speed*1.5)) : 0;
    surface={
      strong:pace*(rough ? .29 : curb ? .11 : 0),
      weak:pace*(rough ? .42 : curb ? .20+.51*strip : 0)+limit(scrub)*pace*.19
    };
  }

  function update(now, padActuator, driving){
    if(actuator!==padActuator){
      if(lastActuator && lastActuator!==padActuator) {
        Promise.resolve(lastActuator.reset?.()).catch(()=>{});
        lastActuator=null;
      }
      actuator=padActuator;
      lastSend=0;
    }
    if(document.hidden || !document.hasFocus() || !intensity){if(pulse||sentStrong||sentWeak) stop();return;}
    if(pulse && pulse.end<=now) pulse=null;
    const strong=limit(Math.max(pulse?.strong??0,driving?surface.strong:0)*intensity);
    const weak=limit(Math.max(pulse?.weak??0,driving?surface.weak:0)*intensity);
    if(!strong&&!weak){
      if(sentStrong||sentWeak)stop();
      return;
    }
    if(now-lastSend<55)return;
    lastSend=now;
    if(actuator?.playEffect && nativeFailed!==actuator){
      if(hidActive){motion.rumble(0,0);hidActive=false;}
      const output=actuator;
      lastActuator=output;
      Promise.resolve().then(()=>output.playEffect('dual-rumble',{
        startDelay:0,duration:90,strongMagnitude:strong,weakMagnitude:weak
      })).catch(()=>{nativeFailed=output;});
    }else{
      hidActive=motion.rumble(strong,weak);
    }
    sentStrong=strong;sentWeak=weak;
  }

  test.addEventListener('click',()=>{
    if(!intensity){message.textContent='Choose an intensity first.';return;}
    if(!actuator?.playEffect && !motion.canRumble()){
      message.textContent='Connect a vibration-capable controller or enable DualSense motion steering.';
      return;
    }
    message.textContent='Test pulse sent. Controller and browser support can vary.';
    queue('test');
    update(performance.now(),actuator,false);
  });
  window.addEventListener('blur',stop);
  window.addEventListener('pagehide',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  return {queue,onSurface,update,stop};
}
