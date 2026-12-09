const layout = {
  playstation:['✕','○','□','△','L1','R1','L2','R2','Create','Options','L3','R3','↑','↓','←','→'],
  xbox:['A','B','X','Y','LB','RB','LT','RT','View','Menu','LS','RS','↑','↓','←','→'],
  nintendo:['B','A','Y','X','L','R','ZL','ZR','−','+','L Stick','R Stick','↑','↓','←','→']
};

export const raceBindings = new Map([
  [0,'drs'],[1,'cancel'],[2,'pls'],[4,'down'],[5,'up'],
  [10,'clutchLeft'],[11,'ot'],[13,'pit'],[14,'radio']
]);
const holdActions=new Set(['clutchLeft','ot']);
const actionTitles={drs:'DRS',cancel:'Cancel',pls:'Pit limiter',down:'Downshift',up:'Upshift',
  clutchLeft:'Clutch (hold)',ot:'Overtake (hold)',pit:'Pit confirm',radio:'Radio'};

export function padStyle(id) {
  if (/dual(?:sense|shock)|playstation|^wireless controller|054c|sony/i.test(id)) return 'playstation';
  if (/nintendo|switch|057e|joy-con/i.test(id)) return 'nintendo';
  return 'xbox';
}

export function axisValue(value=0, deadZone=.16) {
  return Math.abs(value)<=deadZone ? 0 : Math.sign(value)*(Math.min(1,Math.abs(value))-deadZone)/(1-deadZone);
}

export function createController() {
  const status=document.querySelector('#controller-status');
  const hints=document.querySelector('#keyboard-controls');
  const padHints=document.querySelector('#gamepad-controls');
  let padIndex=null, style='xbox', using=false, connected=false, previous=[], stickDirection=0, nextRepeat=0;

  function updateDisplay() {
    if(status) {
      status.hidden=!connected;
      status.textContent='Controller connected';
    }
    if(hints) hints.hidden=using;
    if(padHints) {
      padHints.hidden=!using;
      const key=i=>layout[style][i];
      padHints.textContent=document.querySelector('#pit-setup')
        ? 'Left stick Steer · '+key(7)+' Throttle · '+key(6)+' Brake · '+key(9)+' Wheel controls'
        : 'D-pad / left stick Navigate · ←/→ Change options · '+key(0)+' Select · '+key(1)+' Back';
    }
    document.documentElement.dataset.input=using?'controller':'keyboard';
    for(const key of document.querySelectorAll('[data-pad-key]')) key.textContent=layout[style][Number(key.dataset.padKey)] ?? '';
  }

  function keyboard(event) {
    if (!event.isTrusted || !using) return;
    using=false;
    updateDisplay();
  }
  window.addEventListener('keydown',keyboard);
  window.addEventListener('pointerdown',keyboard);

  function poll(now) {
    let pads=[];
    if(!document.hidden && document.hasFocus()) {
      try {pads=Array.from(navigator.getGamepads?.() ?? []);} catch {}
    }
    const supported=pad=>pad?.connected && pad.mapping==='standard';
    const pad=supported(pads[padIndex]) ? pads[padIndex] : pads.find(supported);
    if(!pad) {
      if(connected) {
        connected=using=false;padIndex=null;previous=[];stickDirection=0;
        updateDisplay();
      }
      return null;
    }
    const buttons=pad.buttons.map(button=>button.pressed || button.value>.55);
    const switched=pad.index!==padIndex;
    if(switched){
      padIndex=pad.index;previous=buttons;stickDirection=0;style=padStyle(pad.id);
    }
    const pressed=i=>Boolean(buttons[i]&&!previous[i]);
    const released=i=>Boolean(!buttons[i]&&previous[i]);
    const lx=axisValue(pad.axes[0]),ly=axisValue(pad.axes[1]);
    const active=buttons.some(Boolean)||Math.abs(lx)>.09||Math.abs(ly)>.09;
    if(switched || !connected || active&&!using){
      connected=true;
      if(active) using=true;
      updateDisplay();
    }
    const direction=ly<-.46?-1:ly>.46?1:0;
    let vertical=pressed(12)?-1:pressed(13)?1:0;
    if(direction && (direction!==stickDirection || now>=nextRepeat)) {
      if(!vertical) vertical=direction;
      nextRepeat=now+(direction!==stickDirection?325:145);
    }
    stickDirection=direction;
    const frame={pressed:pressedMemo(pressed,buttons.length),released:pressedMemo(released,previous.length),
      actuator:pad.vibrationActuator??null,vertical,horizontal:pressed(14)?-1:pressed(15)?1:0,
      steer:lx || Number(buttons[15]??false)-Number(buttons[14]??false),
      throttle:pad.buttons[7]?.value??0,brake:pad.buttons[6]?.value??0};
    previous=buttons;
    return frame;
  }
  return {poll,updateDisplay};
}

function pressedMemo(test,length) {
  const flags=Array.from({length},(_,i)=>test(i));
  return i=>Boolean(flags[i]);
}

export function navigateController(frame, root, back) {
  if(!frame || !root) return;
  const candidates=[...root.querySelectorAll('button, a[href], select, input, summary')]
    .filter(control=>!control.disabled && control.getClientRects().length && !control.closest('[inert]'));
  if(frame.pressed(1)){
    back?.();
    return;
  }
  const current=candidates.indexOf(document.activeElement);
  const focused=candidates[current];
  if(frame.horizontal && focused?.matches('select, input[type="range"]')){
    if(focused.matches('select')){
      focused.selectedIndex=Math.max(0,Math.min(focused.options.length-1,focused.selectedIndex+frame.horizontal));
    } else if(frame.horizontal<0) focused.stepDown();
    else focused.stepUp();
    focused.dispatchEvent(new Event('input',{bubbles:true}));
    focused.dispatchEvent(new Event('change',{bubbles:true}));
    return;
  }
  const direction=frame.vertical||frame.horizontal;
  if(direction&&candidates.length){
    candidates[current<0?(direction>0?0:candidates.length-1):(current+direction+candidates.length)%candidates.length].focus();
  } else if(frame.pressed(0)){
    const action=focused??candidates[0];
    if(action?.matches('button, a, summary, input[type=checkbox]')) action.click();
    else action?.focus();
  }
}

export function mountMenuController() {
  const pad=createController();
  function update(now) {
    const frame=pad.poll(now);
    if(frame){
      const modal=document.querySelector('dialog[open]');
      if(modal) navigateController(frame,modal,()=>modal.querySelector('#skip-intro')?.click());
      else if(location.hash==='' || location.hash==='#home') {
        const region=document.querySelector('#home .mode-list');
        const active=document.activeElement.closest('header, footer');
        if(frame.pressed(4)||frame.pressed(5)){
          const destination=frame.pressed(4)?document.querySelector('header'):document.querySelector('footer');
          (active===destination?region.querySelector('.mode.current'):destination.querySelector('button:not([hidden] button)'))?.focus();
        } else navigateController(frame,active || region,()=>region.querySelector('.mode.current')?.focus());
        if(frame.pressed(9)) document.querySelector('footer [data-page="settings"]')?.click();
      } else navigateController(frame,document.querySelector('#detail'),()=>{location.hash='home';});
    }
    requestAnimationFrame(update);
  }
  requestAnimationFrame(update);
}

export function mountRaceController({systems,guide,pitDialog,endDialog,phase,toggleCamera,recenterMotion,onActuator}) {
  const pad=createController();
  const panel=document.querySelector('#wheel-list');
  const legend=document.querySelector('#race-pad-legend');
  const guideLabels=new Map([...raceBindings].map(([index,id])=>[id,index]));
  for(const button of panel.querySelectorAll('[data-wheel-action]')){
    const id=button.dataset.wheelAction;
    if(!guideLabels.has(id)) continue;
    const hint=document.createElement('kbd');
    hint.className='pad-glyph';
    hint.dataset.padKey=guideLabels.get(id);
    button.querySelector('kbd').after(hint);
  }
  for(const [index,title] of [[7,'Throttle'],[6,'Brake'],...Array.from(raceBindings,([index,id])=>[index,actionTitles[id]]),[3,'Camera'],[8,'Recenter motion'],[9,'Open controls']]){
    const row=document.createElement('span'),key=document.createElement('kbd');
    key.dataset.padKey=index;
    row.append(key,document.createTextNode(' '+title));
    legend.append(row);
  }
  const owned=new Set();
  function release(){
    for(const id of owned) systems.release(id);
    owned.clear();
  }
  return now=>{
    const frame=pad.poll(now);
    onActuator?.(frame?.actuator??null);
    if(!frame) {release();return null;}
    if(guide.dialog.open || pitDialog.open || endDialog.open){
      release();
      const dialog=guide.dialog.open?guide.dialog:pitDialog.open?pitDialog:endDialog;
      const back=()=>{ if(dialog===guide.dialog) dialog.close(); else dialog.querySelector('a[href]')?.click(); };
      if(frame.pressed(9) && dialog===guide.dialog) dialog.close();
      else navigateController(frame,dialog,back);
      return null;
    }
    if(phase()!=='active'){release();return null;}
    for(const [button,id] of raceBindings){
      if(frame.released(button) && owned.delete(id)) systems.release(id);
      if(frame.pressed(button)){
        systems.press(id);
        if(holdActions.has(id)) owned.add(id);
      }
    }
    if(frame.pressed(3)) toggleCamera();
    if(frame.pressed(8)) recenterMotion?.();
    if(frame.pressed(9) || frame.pressed(12)){
      release();
      document.querySelector('#wheel-guide-open').click();
      return null;
    }
    return frame;
  };
}
