import {dualSenseRumbleReport,dualSenseTriggerReport} from './race-haptics.js?v=5';

// DualSense reports are the same extended USB and Bluetooth reports used by Prestiege.
const filters=[0x0ce6,0x0df2].map(productId=>({vendorId:0x054c,productId}));
const deg=180/Math.PI;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const fullTurn=360;
const steeringRanges=[36,52,70,fullTurn];

export function readSteeringReport(reportId,data) {
  const offset=reportId===0x01&&data.byteLength===63 ? 0 : reportId===0x31&&data.byteLength===77 ? 1 : -1;
  if(offset<0) return null;
  const accel=[21,23,25].map(index=>data.getInt16(offset+index,true));
  const gyro=[15,17,19].map(index=>data.getInt16(offset+index,true)/16);
  return {accel,gyro,
    brake:data.getUint8(offset+4)/255,
    throttle:data.getUint8(offset+5)/255,
    time:data.getUint32(offset+27,true)};
}

export function steeringAngle(center, current) {
  const cross=center[0]*current[1]-center[1]*current[0];
  const dot=center[0]*current[0]+center[1]*current[1];
  return Math.atan2(cross,dot)*deg;
}

export function steeringInput(angle, range=52, invert=false) {
  const travel=Math.max(0,Math.abs(angle)-2.5)/(range-2.5);
  return (invert?-1:1)*Math.sign(angle)*clamp(travel,0,1)**1.18;
}

export function createTiltFilter() {
  let center=null, sum=[0,0,0], stableTime=0, angle=0, measured=0, previousGravity=null;
  function recenter(){
    center=null;sum=[0,0,0];stableTime=0;angle=0;measured=0;previousGravity=null;
  }
  function sample({accel,gyro},dt) {
    const strength=Math.hypot(...accel);
    const vertical=Math.hypot(accel[0],accel[1]);
    if(strength<256||vertical<strength*.43){
      if(!center) {stableTime=0;sum.fill(0);}
      return center ? {angle} : null;
    }
    if(!center){
      if(Math.hypot(...gyro)>16){stableTime=0;sum.fill(0);return null;}
      stableTime+=dt;
      accel.forEach((a,i)=>sum[i]+=a*dt);
      if(stableTime>=.26){
        center=sum.map(a=>a/stableTime);
        previousGravity=center;
      }
      return center ? {angle:0} : null;
    }
    const g=Math.hypot(...center);
    // Reject brief jolts, then settle back onto gravity without integrating drift.
    if(strength<g*.72||strength>g*1.28) return {angle};
    // Accumulate the small signed change between samples across the ±180° seam.
    measured+=steeringAngle(previousGravity,accel);
    previousGravity=accel;
    angle+=(measured-angle)*(1-Math.exp(-dt/.049));
    return {angle};
  }
  return {sample,recenter};
}

export function mountMotionSteering() {
  const hid=navigator.hid;
  const widgets=[...document.querySelectorAll('.motion-steering')];
  const rangeControls=widgets.flatMap(widget=>[...widget.querySelectorAll('[data-motion-range]')]);
  const tilt=createTiltFilter();
  let device=null,pending=false,calibrated=false,angle=0,lastTime=null,lastReport=0,connectedAt=0;
  let throttle=0,brake=0,transport='',range=52,inverted=false;
  let sequence=0, outputFlight=null, rumbleNext=null, motorOn=false, motorMode='enhanced';
  let triggerNext=null, triggersOn=false, triggerFailed=false;
  const failedModes=new Set();
  let emptyMessage='Pair your DualSense over Bluetooth, then hold it upright like a wheel.';
  try {
    const saved=JSON.parse(localStorage.getItem('formula-motion-steering')??'null');
    if(steeringRanges.includes(saved?.range)) range=saved.range;
    inverted=saved?.inverted===true;
  } catch {}
  function preferences() {
    try {localStorage.setItem('formula-motion-steering',JSON.stringify({range,inverted}));} catch {}
  }

  function center() {
    if(!device) return;
    tilt.recenter(); calibrated=false; angle=0; lastTime=null;
  }

  function receive({reportId,data}) {
    const sample=readSteeringReport(reportId,data);
    if(!sample) return;
    transport=reportId===0x31?'Bluetooth':'USB';
    lastReport=performance.now();
    const dt=lastTime===null?0:((sample.time-lastTime)>>>0)/3e6;
    lastTime=sample.time;
    throttle=sample.throttle; brake=sample.brake;
    if(document.hidden || !document.hasFocus() || !(dt>0 && dt<.12)) return;
    const pose=tilt.sample(sample,dt);
    calibrated=pose!==null;
    if(pose) angle=pose.angle;
  }

  function canRumble(mode=motorMode){
    return Boolean(device?.opened && transport && !failedModes.has(mode));
  }

  function flushOutput(){
    if(outputFlight)return;
    if(triggerNext){
      const {enabled,onResult}=triggerNext;
      const owner=device, connection=transport;
      triggerNext=null;
      const {reportId,bytes}=dualSenseTriggerReport(connection,sequence++,enabled);
      triggersOn=enabled;
      outputFlight=Promise.resolve().then(()=>owner.sendReport(reportId,bytes)).then(()=>{
        onResult?.(false,connection);
      },()=>{
        if(owner===device){
          triggerFailed=true;
          if(enabled)triggerNext={enabled:false};
        }
        onResult?.(true,connection);
      }).finally(()=>{
        outputFlight=null;
        flushOutput();
      });
      return;
    }
    if(!rumbleNext || !canRumble(rumbleNext[3]))return;
    const [strong,weak,onResult,mode]=rumbleNext;
    const owner=device;
    rumbleNext=null;
    const begin=!motorOn&&Boolean(strong||weak)&&mode==='enhanced'
      ? dualSenseRumbleReport(transport,sequence++,0,0,mode,true) : null;
    const {reportId,bytes}=dualSenseRumbleReport(transport,sequence++,strong,weak,mode);
    motorMode=mode;
    motorOn=Boolean(strong||weak);
    const connection=transport;
    outputFlight=Promise.resolve().then(async()=>{
      if(begin) await owner.sendReport(begin.reportId,begin.bytes);
      await owner.sendReport(reportId,bytes);
    }).then(()=>{
      onResult?.(false,connection);
    }).catch(()=>{
      if(owner===device)failedModes.add(mode);
      onResult?.(true,connection);
    }).finally(()=>{
      outputFlight=null;
      flushOutput();
    });
  }

  function rumble(strong,weak,onResult,mode=motorMode){
    if(!canRumble(mode))return false;
    if(!strong && !weak && !motorOn && !rumbleNext)return true;
    rumbleNext=[strong,weak,onResult??((strong||weak)?rumbleNext?.[2]:null),mode];
    flushOutput();
    return true;
  }

  function setTriggers(enabled,onResult){
    if(!device?.opened || !transport || (enabled && triggerFailed))return false;
    if(!onResult && enabled===(triggerNext?.enabled??triggersOn))return true;
    triggerNext={enabled,onResult};
    flushOutput();
    return true;
  }

  async function disconnect(message) {
    const old=device;
    const off=old?.opened&&transport&&(motorOn||rumbleNext)
      ? dualSenseRumbleReport(transport,sequence++,0,0,motorMode) : null;
    const release=old?.opened&&transport&&triggersOn
      ? dualSenseTriggerReport(transport,sequence++,false) : null;
    center();
    device=null; lastReport=0; transport=''; throttle=brake=0;
    motorOn=false;rumbleNext=null;failedModes.clear();
    triggerNext=null;triggersOn=false;triggerFailed=false;
    old?.removeEventListener('inputreport',receive);
    await outputFlight;
    for(const packet of [off,release]){
      if(packet){
        try{await old.sendReport(packet.reportId,packet.bytes);}catch{}
      }
    }
    emptyMessage=message;
    if(old?.opened) await old.close().catch(()=>{});
    render(performance.now());
  }

  async function connect() {
    if(pending) return;
    if(device){
      pending=true;
      render(performance.now());
      try{await disconnect('Motion steering off. The left stick still works.');}
      finally{pending=false;render(performance.now());}
      return;
    }
    if(!hid){
      emptyMessage='Use desktop Chrome or Edge for DualSense motion. The left stick still works.';
      render(performance.now());
      return;
    }
    pending=true;
    render(performance.now());
    try {
      // Request from the button click so the browser can show its device chooser.
      const [picked]=await hid.requestDevice({filters});
      if(!picked) {emptyMessage='No DualSense selected. Pair it in Bluetooth settings, then retry.';return;}
      if(!picked.opened) await picked.open();
      device=picked; failedModes.clear(); connectedAt=performance.now(); center();
      device.addEventListener('inputreport',receive);
      // Bluetooth initially sends basic button reports. This enables the sensor stream.
      void picked.receiveFeatureReport(0x05).catch(()=>{});
      // Firmware info also enables the controller's extended Bluetooth reports.
      void picked.receiveFeatureReport(0x20).catch(()=>{});
    } catch {
      emptyMessage='The controller could not connect. Check Bluetooth, then retry.';
    } finally {
      pending=false; render(performance.now());
    }
  }

  const wheelDegrees=()=>clamp(angle,-fullTurn,fullTurn)*(inverted?-1:1);
  function currentMotion() {
    return {steer:calibrated?steeringInput(angle,range,inverted):null,
      angle:calibrated?wheelDegrees()/deg:null,throttle,brake};
  }

  function render(now) {
    const recent=Boolean(device&&lastReport&&now-lastReport<320);
    const stale=device&&now-(lastReport||connectedAt)>1500;
    const value=recent&&calibrated?steeringInput(angle,range,inverted):0;
    const degrees=wheelDegrees();
    const message=!device?emptyMessage:stale?'No motion data. Reconnect your DualSense or use the left stick.':
      calibrated&&recent?transport+' · '+(Math.abs(degrees)<2.5?'Centered':Math.round(Math.abs(degrees))+'° '+(degrees<0?'left':'right')):
      'Hold the controller upright and still to center the wheel.';
    for(const widget of widgets){
      const button=widget.querySelector('[data-motion-connect]');
      const recenter=widget.querySelector('[data-motion-center]');
      const line=widget.querySelector('[data-motion-status]');
      const meter=widget.querySelector('meter');
      button.disabled=pending;
      button.textContent=device?'Disable motion steering':'Enable motion steering';
      button.setAttribute('aria-pressed',String(Boolean(device)));
      recenter.disabled=!device;
      if(line.textContent!==message) line.textContent=message;
      meter.value=Math.round(value*100);
    }
    return recent&&document.hasFocus()&&!document.hidden
      ? currentMotion() : null;
  }

  for(const select of rangeControls){
    select.value=String(range);
    select.addEventListener('change',()=>{
      range=Number(select.value);
      for(const control of rangeControls)control.value=select.value;
      preferences();
    });
  }

  for(const widget of widgets){
    widget.querySelector('[data-motion-connect]').addEventListener('click',connect);
    widget.querySelector('[data-motion-center]').addEventListener('click',center);
    const invert=widget.querySelector('[data-motion-invert]');
    if(invert){
      invert.checked=inverted;
      invert.addEventListener('change',()=>{inverted=invert.checked;preferences();});
    }
  }
  hid?.addEventListener('disconnect',event=>{
    if(event.device===device) void disconnect('DualSense disconnected. The left stick still works.');
  });
  let lastUI=0;
  return {
    center,rumble,canRumble,setTriggers,
    poll(now){
      if(now-lastUI>90){lastUI=now;return render(now);}
      if(!device || !lastReport || now-lastReport>=320 || document.hidden || !document.hasFocus()) return null;
      return currentMotion();
    }
  };
}
