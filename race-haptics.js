const limit=value=>Math.max(0,Math.min(1,value));

const patterns={
  shift:[.13,.34,90,1],
  drs:[.12,.22,100,1],
  tap:[.36,.49,130,2],
  barrier:[.62,.52,185,3],
  crash:[.94,.82,350,4],
  test:[1,.96,720,5]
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
    pulse={name,strong:pattern[0]*scale,weak:pattern[1]*scale,end:now+pattern[2],rank:pattern[3],reported:false};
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
    const testing=pulse?.name==='test' ? pulse : null;
    if(motion.canRumble()){
      if(lastActuator){
        Promise.resolve(lastActuator.reset?.()).catch(()=>{});
        lastActuator=null;
      }
      const tell=testing&&!testing.reported ? (error,transport)=>{
        if(pulse!==testing)return;
        if(error){
          testing.reported=false;
          message.textContent='Direct vibration was rejected. Trying browser vibration if available.';
        }else{
          message.textContent=transport+' vibration command accepted. A physical response depends on the controller.';
        }
      } : null;
      if(tell)testing.reported=true;
      // Use the same direct connection as motion steering. A browser actuator can
      // accept commands on some setups without driving the DualSense motors.
      hidActive=motion.rumble(strong,weak,tell);
    }else if(actuator?.playEffect && nativeFailed!==actuator){
      if(hidActive){motion.rumble(0,0);hidActive=false;}
      const output=actuator;
      lastActuator=output;
      const report=testing&&!testing.reported;
      if(report)testing.reported=true;
      Promise.resolve().then(()=>output.playEffect('dual-rumble',{
        startDelay:0,duration:report?650:90,strongMagnitude:strong,weakMagnitude:weak
      })).then(result=>{
        if(report && result==='complete'){
          message.textContent='Browser vibration command completed. Enable motion steering to test the direct Bluetooth connection.';
        }
      }).catch(()=>{
        nativeFailed=output;
        if(report)message.textContent='Browser vibration failed. Enable DualSense motion steering to use its direct connection.';
      });
      // Give the browser test time to finish instead of replacing its pulse every frame.
      if(report)lastSend=testing.end;
    }else if(testing){
      message.textContent='No vibration output available. Enable DualSense motion steering and wait for Bluetooth or USB to appear.';
    }
    sentStrong=strong;sentWeak=weak;
  }

  test.addEventListener('click',()=>{
    if(!intensity){message.textContent='Choose an intensity first.';return;}
    if(!actuator?.playEffect && !motion.canRumble()){
      message.textContent='Enable DualSense motion steering and wait for Bluetooth or USB to appear, then try again.';
      return;
    }
    message.textContent='Sending a vibration test…';
    queue('test',1/intensity);
    update(performance.now(),actuator,false);
  });
  window.addEventListener('blur',stop);
  window.addEventListener('pagehide',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  return {queue,onSurface,update,stop};
}
