import {controls} from './wheel-controls.js?v=1';

export function makeSteeringWheel(T, car, {carbon, rubber, glove, cuff}) {
  const wheel = new T.Group();
  wheel.position.set(0,.867,-.095);
  car.add(wheel);

  const shell = new T.MeshStandardMaterial({color:'#26282b',roughness:.38,metalness:.18});
  const silver = new T.MeshStandardMaterial({color:'#889096',roughness:.47,metalness:.62});
  const plate = new T.Shape();
  plate.moveTo(-.231,.078);
  plate.quadraticCurveTo(-.204,.119,-.108,.121);
  plate.quadraticCurveTo(0,.133,.108,.121);
  plate.quadraticCurveTo(.204,.119,.231,.078);
  plate.lineTo(.215,.028);
  plate.quadraticCurveTo(.192,.012,.213,-.065);
  plate.lineTo(.173,-.114);
  plate.quadraticCurveTo(.112,-.130,0,-.123);
  plate.quadraticCurveTo(-.112,-.130,-.173,-.114);
  plate.lineTo(-.213,-.065);
  plate.quadraticCurveTo(-.192,.012,-.215,.028);
  plate.closePath();

  function add(geometry, material, parent, x=0,y=0,z=0) {
    const mesh = new T.Mesh(geometry,material);
    mesh.position.set(x,y,z);
    parent.add(mesh);
    return mesh;
  }

  function lens(parent, material, x,y,z,sx,sy,sz) {
    const mesh=add(new T.SphereGeometry(1,16,10),material,parent,x,y,z);
    mesh.scale.set(sx,sy,sz);
    return mesh;
  }

  function pipe(parent, points, radius, material) {
    const path = new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    return add(new T.TubeGeometry(path,20,radius,8,false),material,parent);
  }

  add(new T.ExtrudeGeometry(plate,{depth:.024,bevelThickness:.006,bevelSize:.005,bevelSegments:2}),
    shell,wheel,0,0,-.010);
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width=256; faceCanvas.height=128;
  const faceContext=faceCanvas.getContext('2d');
  for(let y=0;y<128;y+=4) for(let x=0;x<256;x+=4) {
    faceContext.fillStyle=(x+y)%16<8?'#232629':'#181a1c';
    faceContext.fillRect(x,y,4,4);
    faceContext.fillStyle='#303235';
    faceContext.fillRect(x,y,4,1);
  }
  const faceTexture=new T.CanvasTexture(faceCanvas);
  faceTexture.colorSpace=T.SRGBColorSpace;
  const surface=new T.ShapeGeometry(plate);
  const positions=surface.attributes.position;
  for(let i=0;i<positions.count;i++) surface.attributes.uv.setXY(i,positions.getX(i)/.48+.5,positions.getY(i)/.27+.5);
  add(surface, new T.MeshStandardMaterial({map:faceTexture,roughness:.69,side:T.DoubleSide}),
    wheel,0,0,-.016);

  const hitMeshes=[];
  const buttons=new Map();
  for(const control of controls) {
    const {x,y,label,id,dial,paddle, color = '#343b44'}=control;
    const radius=dial ? .024 : paddle ? .017 : .016;
    const z=paddle ? .035 : -.029;
    const housing=add(paddle ? new T.BoxGeometry(.033,.044,.008) :
      new T.CylinderGeometry(radius+.003,radius+.003,.009,20),paddle?carbon:silver,wheel,x,y,z);
    if (!paddle) housing.rotation.x=Math.PI/2;
    const center=add(new T.CircleGeometry(radius,20),new T.MeshBasicMaterial({color}),wheel,x,y,z-.006);
    center.rotation.y=Math.PI;
    center.userData.control=id;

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
    const map=new T.CanvasTexture(tile);
    map.colorSpace=T.SRGBColorSpace;
    center.material.map=map; center.material.color.set('#fff');
    hitMeshes.push(center);
    buttons.set(id,{control,center,base:z-.006});
  }

  const dash = document.createElement('canvas');
  dash.width=448; dash.height=224;
  const ctx=dash.getContext('2d');
  const texture=new T.CanvasTexture(dash);
  texture.colorSpace=T.SRGBColorSpace;
  const glass=add(new T.PlaneGeometry(.205,.103),new T.MeshBasicMaterial({map:texture}),
    wheel,0,.021,-.026);
  glass.rotation.y=Math.PI;
  const leds=Array.from({length:13},(_,i)=>lens(wheel,new T.MeshBasicMaterial({color:'#404047'}),
    -.100+i*.0167,.099,-.023,.0044,.0037,.0031));
  for (const x of [-.116,.116]) {
    lens(wheel,silver,x,.109,-.022,.004,.004,.0015);
    lens(wheel,silver,x,-.116,-.022,.004,.004,.0015);
  }

  const hands=new Map();
  for(const side of [-1,1]){
    pipe(wheel,[[side*.195,.096,0],[side*.238,.060,0],[side*.252,.006,-.004],
      [side*.239,-.075,-.008],[side*.216,-.135,-.006]], .027,rubber);
    const hand=new T.Group(); hand.position.set(side*.239,-.016,-.048); wheel.add(hand);
    const palm=lens(hand,glove,0,-.020,0,.037,.054,.029);
    palm.rotation.z=side*.25;
    lens(hand,cuff,side*.015,-.069,.009,.048,.032,.034);
    lens(hand,carbon,.005,-.026,-.026,.027,.031,.005);
    for(let i=0;i<3;i++) {
      const finger=lens(hand,glove,-side*.017,.011-i*.013,.014,.022,.008,.027);
      finger.rotation.y=side*.32;
    }
    const thumb=lens(hand,glove,-side*.036,.022,-.012,.026,.013,.014);
    const index=lens(hand,glove,-side*.017,.025,.009,.022,.008,.027);
    const sleeve=pipe(wheel,[[side*.262,-.094,-.040],[side*.294,-.161,-.104],
      [side*.318,-.26,-.23]],.047,cuff);
    hands.set(side,{hand,thumb,index,sleeve,action:null,since:0});
  }

  function animate(id) {
    const button=buttons.get(id);
    if (!button) return;
    const hand=hands.get(Math.sign(button.control.x));
    hand.action=button;
    hand.since=performance.now();
  }

  let lastDisplay='';
  function update(speed, steering, data, lap, formatLap) {
    wheel.rotation.z=steering*.77;
    const now=performance.now();
    for(const button of buttons.values()) {
      const hand=hands.get(Math.sign(button.control.x));
      const pulse=hand.action===button ? Math.max(0,1-(now-hand.since)/300) : 0;
      button.center.position.z=button.base+.004*pulse;
    }
    for(const [side,part] of hands){
      const t=(now-part.since)/390;
      const control=part.action?.control;
      const pinned = (control?.id === 'clutchLeft' || control?.id === 'clutchRight') && data.clutch > .15
        || control?.id === 'ot' && data.boost;
      const reach=control && t<1 ? Math.max(pinned ? Math.min(t*5,.8) : 0, Math.sin(Math.PI*t)**1.55)
        : pinned ? .8 : 0;
      const destination=control?.x ?? side*.239;
      const thumbReach=Math.min(.048,Math.abs(side*.203-destination));
      part.hand.position.set(side*.239+(destination-side*.203)*reach*.7,
        -.016+((control?.y ?? .006)-.006)*reach*.82,-.048);
      part.hand.rotation.z=(control?.dial ? -side*.27 : side*.10)*reach;
      part.thumb.position.set(-side*(.036+thumbReach*reach),.022+((control?.y ?? .006)-.006)*.18*reach,-.012+.022*reach);
      part.index.rotation.x=control?.paddle ? -1.05*reach : 0;
      part.sleeve.rotation.z=side*.08*reach;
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
    glass.material.color.setScalar(brightness);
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
    texture.needsUpdate=true;
    leds.forEach((led,i)=>led.material.color.set((i+1)/leds.length < data.revs
      ? i<5?'#67ff88':i<9?'#ffdc55':'#ff4b43':'#404047'));
  }

  const ray=new T.Raycaster();
  const ndc=new T.Vector2();
  function pick(event, camera, element) {
    const rect=element.getBoundingClientRect();
    ndc.set(2*(event.clientX-rect.left)/rect.width-1,1-2*(event.clientY-rect.top)/rect.height);
    ray.setFromCamera(ndc,camera);
    return ray.intersectObjects(hitMeshes,false)[0]?.object.userData.control;
  }
  return {update,animate,pick};
}
