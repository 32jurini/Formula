import {controls} from './wheel-controls.js?v=1';

export function createZoneLayout(normals, metresPerPoint) {
  const count = normals.length - 1;
  const run = [];
  const probe = Math.max(2, Math.round(34/metresPerPoint));
  const range = Array.from({length:count},(_,i) => {
    const before = normals[(i+count-probe)%count];
    const middle = normals[i];
    const after = normals[(i+probe)%count];
    return before.x*middle.x + before.z*middle.z > .998 && after.x*middle.x + after.z*middle.z > .998;
  });
  let start = -1;
  for (let i=0; i<=count; i++) {
    if (range[i] && start < 0) start = i;
    if (!range[i] && start >= 0) {
      run.push({start,end:i,length:i-start});
      start=-1;
    }
  }
  if (run.length>1 && run[0].start===0 && run.at(-1).end===count) {
    const head=run.shift(), tail=run.pop();
    run.push({start:tail.start,end:count+head.end,length:tail.length+head.length});
  }
  const zones=run.sort((a,b)=>b.length-a.length).slice(0,2)
    .filter(zone=>zone.length*metresPerPoint>65);
  const signedDistance=index=>{
    const wrapped=index%count;
    return (wrapped>count/2 ? wrapped-count : wrapped)*metresPerPoint;
  };
  function pitWidth(index) {
    const d=signedDistance(index);
    return 7*Math.max(0,Math.min(1,(d+128)/45,(142-d)/42));
  }
  function drs(index) {
    return zones.some(zone=>(index>=zone.start && index<zone.end) ||
      (index+count>=zone.start && index+count<zone.end));
  }
  return {pitWidth, signedDistance, drs};
}

const hold = new Set(['ot', 'clutchLeft', 'clutchRight']);
const codes = {'Space':'Space','=':'Equal','-':'Minus','0':'Digit0','[':'BracketLeft',']':'BracketRight'};

export function mountWheelHelp(controller) {
  const dialog=document.querySelector('#wheel-guide');
  const list=document.querySelector('#wheel-list');
  document.querySelector('#wheel-guide-open').addEventListener('click',()=>dialog.showModal());
  document.querySelector('#wheel-guide-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',controller.releaseAll);
  for(const control of controls){
    const button=document.createElement('button');
    button.type='button';
    button.className='wheel-help-control';
    button.dataset.wheelAction=control.id;
    button.setAttribute('aria-label',control.name+' ('+control.key+')');
    const name=document.createElement('strong');
    name.textContent=control.name;
    const key=document.createElement('kbd');
    key.textContent=control.key;
    const use=document.createElement('small');
    use.textContent=control.use;
    button.append(name,key,use);
    list.append(button);
    if(hold.has(control.id)) {
      button.addEventListener('pointerdown',event=>{
        button.setPointerCapture(event.pointerId);
        controller.press(control.id);
      });
      for(const event of ['pointerup','pointercancel','lostpointercapture','blur']) {
        button.addEventListener(event,()=>controller.release(control.id));
      }
      button.addEventListener('keydown',event=>{
        if(event.code!=='Enter' && event.code!=='Space') return;
        event.preventDefault();
        if(!event.repeat) controller.press(control.id);
      });
      button.addEventListener('keyup',event=>{
        if(event.code==='Enter' || event.code==='Space') controller.release(control.id);
      });
    } else button.addEventListener('click',()=>controller.press(control.id));
  }
  const bindings=new Map(controls.map(control=>[codes[control.key] ?? 'Key'+control.key,control.id]));
  return {dialog,bindings};
}
