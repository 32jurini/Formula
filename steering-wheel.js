import {controls} from './wheel-controls.js?v=1';
import {createDriverGlove} from './driver-gloves.js?v=1';

export function makeSteeringWheel(graphics, car, {carbon, rubber, glove, cuff}) {
  const {B,scene,node,material,texture,box,panel,oval,cylinder,tube,vertexMesh}=graphics;
  const wheel=node('steering wheel');
  wheel.parent=car;
  wheel.position.set(0,.867,-.095);
  const shell=material('machined wheel housing','#282b30',{gloss:.28});
  const silver=material('anodized collars','#8a9399',{gloss:.53});
  const plate=[[-.231,.078],[-.211,.105],[-.162,.119],[-.108,.124],[-.053,.130],[0,.131],
    [.053,.130],[.108,.124],[.162,.119],[.211,.105],[.231,.078],[.215,.028],[.204,.008],
    [.209,-.040],[.213,-.065],[.173,-.114],[.135,-.121],[.065,-.126],[0,-.123],
    [-.065,-.126],[-.135,-.121],[-.173,-.114],[-.213,-.065],[-.209,-.040],[-.204,.008],[-.215,.028]];
  const positions=[], faces=[], uv=[];
  for(const z of [-.017,.016]) {
    plate.forEach(([x,y])=>{positions.push(x,y,z);uv.push(x/.48+.5,y/.27+.5);});
  }
  for(let i=0;i<plate.length;i++){
    const a=i,b=(i+1)%plate.length,n=plate.length;
    faces.push(a,b,a+n,b,b+n,a+n);
  }
  vertexMesh('wheel outer case',positions,faces,uv,shell,wheel);
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width=256; faceCanvas.height=128;
  const faceContext=faceCanvas.getContext('2d');
  for(let y=0;y<128;y+=4) for(let x=0;x<256;x+=4) {
    faceContext.fillStyle=(x+y)%16<8?'#232629':'#181a1c';
    faceContext.fillRect(x,y,4,4);
    faceContext.fillStyle='#303235';
    faceContext.fillRect(x,y,4,1);
  }
  const faceTexture=texture('wheel carbon weave',faceCanvas);
  const front=[0,0,-.018], frontUV=[.5,.5], frontTriangles=[];
  plate.forEach(([x,y],i)=>{
    front.push(x,y,-.018);
    frontUV.push(x/.48+.5,y/.27+.5);
    frontTriangles.push(0,i+1,(i+1)%plate.length+1);
  });
  vertexMesh('carbon wheel face',front,frontTriangles,frontUV,
    material('carbon face','#fff',{map:faceTexture,gloss:.11}),wheel);

  const hitMeshes=[];
  const buttons=new Map();
  for(const control of controls) {
    const {x,y,label,id,dial,paddle, color = '#343b44'}=control;
    const radius=dial ? .024 : paddle ? .017 : .016;
    const z=paddle ? .035 : -.029;
    if(paddle) box('paddle '+label,.033,.044,.008,carbon,wheel,x,y,z);
    else {
      const bezel=cylinder(label+' bezel',radius+.003,radius+.003,.009,silver,wheel,x,y,z);
      bezel.rotation.x=Math.PI/2;
    }
    const tile=document.createElement('canvas');
    tile.width=tile.height=128;
    const ctx=tile.getContext('2d');
    ctx.fillStyle=color; ctx.fillRect(0,0,128,128);
    const ring=ctx.createRadialGradient(52,45,1,64,64,68);
    ring.addColorStop(0,'#ffffff30'); ring.addColorStop(1,'#000000a0');
    ctx.fillStyle=ring; ctx.fillRect(0,0,128,128);
    ctx.strokeStyle='#ffffff60'; ctx.lineWidth=4;
    ctx.beginPath(); ctx.arc(64,64,56,0,Math.PI*2); ctx.stroke();
    ctx.fillStyle='#fff';
    ctx.font='bold '+(label.length>4?22:label.length>3?27:label.length>2?31:46)+'px sans-serif';
    ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(label,64,65);
    if(dial){
      ctx.fillStyle='#eee';
      ctx.fillRect(61,11,6,14);
      ctx.fillRect(61,103,6,14);
    }
    const map=texture('wheel label '+label,tile);
    const disc=cylinder(label+' control',radius,radius,.005,material(label+' control',color,{gloss:.15}),wheel,x,y,z-.006);
    disc.rotation.x=Math.PI/2;
    const labelPlate=panel(label+' label',radius*1.55,radius*1.55,
      material(label+' lettering','#fff',{map,flat:true}),wheel,x,y,z-.009);
    labelPlate.rotation.y=Math.PI;
    labelPlate.isPickable=true;
    labelPlate.metadata={control:id};
    hitMeshes.push(labelPlate);
    buttons.set(id,{control,center:labelPlate,base:z-.009,disc,discBase:z-.006});
  }

  const dash=document.createElement('canvas');
  dash.width=448;dash.height=224;
  const ctx=dash.getContext('2d');
  const screen=texture('steering dash',dash);
  const glass=panel('instrument glass',.205,.103,
    material('instrument display','#fff',{map:screen,flat:true}),wheel,0,.021,-.026);
  glass.rotation.y=Math.PI;
  const leds=Array.from({length:13},(_,i)=>oval('shift light',.0044,.0037,.0031,
    material('shift light','#404047',{flat:true}),wheel,-.100+i*.0167,.099,-.023));
  for(const x of [-.116,.116]){
    oval('face fastener',.004,.004,.0015,silver,wheel,x,.109,-.022);
    oval('face fastener',.004,.004,.0015,silver,wheel,x,-.116,-.022);
  }

  const hands=new Map();
  for(const side of [-1,1]){
    tube('rubber wheel grip',[[side*.195,.096,0],[side*.238,.060,0],[side*.252,.006,-.004],
      [side*.239,-.075,-.008],[side*.216,-.135,-.006]],.027,rubber,wheel);
    const rig=createDriverGlove(graphics,wheel,side,glove,cuff);
    hands.set(side,{...rig,action:null,since:0});
  }

  function animate(id) {
    const button=buttons.get(id);
    if (!button) return;
    const hand=hands.get(Math.sign(button.control.x));
    hand.action=button;
    hand.since=performance.now();
  }

  let lastDisplay='';
  function update(speed, steering, data, lap, formatLap, motionAngle) {
    wheel.rotation.z=motionAngle ?? steering*.77;
    const now=performance.now();
    for(const button of buttons.values()) {
      const hand=hands.get(Math.sign(button.control.x));
      const pulse=hand.action===button ? Math.max(0,1-(now-hand.since)/300) : 0;
      button.center.position.z=button.base+.004*pulse;
      button.disc.position.z=button.discBase+.004*pulse;
    }
    for(const [side,part] of hands){
      const t=(now-part.since)/390;
      const control=part.action?.control;
      const pinned = (control?.id === 'clutchLeft' || control?.id === 'clutchRight') && data.clutch > .15
        || control?.id === 'ot' && data.boost;
      const reach=control && t<1 ? Math.max(pinned ? Math.min(t*5,.8) : 0, Math.sin(Math.PI*t)**1.55)
        : pinned ? .8 : 0;
      const destination=control?.x ?? side*.239;
      part.hand.position.set(side*.239+(destination-side*.203)*reach*.7,
        -.016+((control?.y ?? .006)-.006)*reach*.82,-.048);
      part.hand.rotation.z=(control?.dial ? -side*.27 : side*.10)*reach;
      part.pose(reach,control);
    }

    const kph=Math.round(speed*3.6);
    const lapLabel=formatLap(lap);
    const editing=data.editing ?? '';
    const flags=[data.limiter?'PLS':'',data.drs?'DRS OPEN':data.eligible?'DRS READY':'',
      data.boost?'OT':'',data.pit?'BOX':'',data.clutch>.2?'CL':''].filter(Boolean).join('  ');
    const signature=[kph,data.gear,Math.round(data.battery),flags,data.values.page,
      editing,data.draft,data.values.brightness,data.values.bb,data.values.diff,data.markers,data.drinks,data.revs.toFixed(2),lapLabel.slice(0,-2)].join('|');
    if(signature===lastDisplay) return;
    lastDisplay=signature;
    const brightness=data.values.brightness/100;
    glass.material.diffuseColor.set(brightness,brightness,brightness);
    glass.material.emissiveColor.set(brightness,brightness,brightness);
    const text=(value,x,y,size,color='#f2f4f6')=>{
      ctx.fillStyle=color;
      ctx.font='bold '+size+'px monospace'; ctx.fillText(value,x,y);
    };
    ctx.fillStyle='#10161b'; ctx.fillRect(0,0,448,224);
    text(flags || (data.manual?'MANUAL':'AUTO'),15,25,20,flags?'#8effbd':'#91a5b3');
    text('LAP',15,55,17,'#91a5b3');
    text(lapLabel,15,79,24);
    text(data.gear || 'N',199,128,88,data.gear?'#e8f2ff':'#6ee0ff');
    text('KM/H',317,59,18,'#91a5b3');
    text(String(kph).padStart(3,'0'),309,107,50);
    if(editing) text(editing.toUpperCase()+' · '+data.draft+'   MARK / X',15,155,20,'#ffcf70');
    else if(data.values.page===2) text(data.lastMark ? 'MARK '+data.markers+' · '+data.lastMark.speed+' KM/H · G'+data.lastMark.gear : 'NO TELEMETRY MARKS',15,155,19);
    else if(data.values.page===1) text('ENERGY '+Math.round(data.battery)+'%   STRAT '+(data.values.strat+1),15,155,20);
    else text('BB '+data.values.bb+'%  DIFF '+data.values.diff+'%  DRINK '+data.drinks,15,155,19);
    ctx.fillStyle='#2b352f'; ctx.fillRect(15,175,418,20);
    ctx.fillStyle=data.battery<25?'#ef8357':'#65c078';
    ctx.fillRect(15,175,418*data.battery/100,20);
    text('ERS '+Math.round(data.battery)+'%',15,216,17,'#adbac5');
    screen.update(true);
    leds.forEach((led,i)=>{
      const value=B.Color3.FromHexString((i+1)/leds.length<data.revs
        ? i<5?'#67ff88':i<9?'#ffdc55':'#ff4b43':'#404047');
      led.material.emissiveColor.copyFrom(value);
      led.material.diffuseColor.copyFrom(value);
    });
  }

  function pick(event,camera,element) {
    const rect=element.getBoundingClientRect();
    const result=scene.pick(event.clientX-rect.left,event.clientY-rect.top,
      mesh=>hitMeshes.includes(mesh),false,camera);
    return result?.pickedMesh?.metadata?.control;
  }
  return {update,animate,pick};
}
