import {shift} from './babylon-scene.js?v=1';

export function addTrackside(graphics,samples,normals,setting,pitWidth,blocksRoad) {
  const {B,material,texture,box,oval,cylinder,vertexMesh,instances,node}=graphics;
  const count=samples.length-1;
  let seed=7919;
  function random() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }

  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.strokeStyle='rgba(202,211,214,.82)';
  ctx.lineWidth=1.6;
  for(let i=-128;i<=128;i+=16) {
    ctx.beginPath();
    ctx.moveTo(i,0); ctx.lineTo(i+128,128);
    ctx.moveTo(i,0); ctx.lineTo(i-128,128);
    ctx.stroke();
  }
  const fence=material('wire fence','#c9d2d3',{map:texture('wire mesh',canvas),alpha:true});
  const pole=box('fence posts',.09,2.5,.09,material('fence posts','#85898b'));
  const polePoses=[];
  const pose=(point,angle=0,scale=B.Vector3.One())=>[point,new B.Vector3(0,angle,0),scale];
  for(const side of [-1,1]){
    const vertices=[],uv=[],indices=[];
    let previousBlocked=false;
    for(let i=0;i<=count;i++){
      const point=shift(samples[i],normals[i],side*10.16+(side===1?pitWidth(i):0));
      vertices.push(point.x,point.y+.87,point.z,point.x,point.y+3.18,point.z);
      uv.push(i*2.42,0,i*2.42,1);
      const blocked=blocksRoad(point,8.5,point.y-2,point.y+3.5,i%count);
      if(i>0&&!previousBlocked&&!blocked) {
        const offset=(i-1)*2;
        indices.push(offset,offset+1,offset+2,offset+1,offset+3,offset+2);
      }
      previousBlocked=blocked;
      if(i<count&&i%2===0&&!blocked) polePoses.push(pose(new B.Vector3(point.x,point.y+2.05,point.z)));
    }
    vertexMesh('wire fencing',vertices,indices,uv,fence);
  }
  instances(pole,polePoses);

  const trunks=[],crowns=[],tints=[];
  const trunk=cylinder('tree trunks',.10,.20,1,material('tree bark','#5a4732'),null,0,0,0,6);
  const leaves=oval('tree canopies',1,1,1,material('tree foliage'));
  const colors=['#314c31','#39583b','#446444','#4d693a','#617447'];
  for(let i=0;i<count;i+=3){
    for(const side of [-1,1]){
      if(random()<(setting==='desert'?.93:setting==='city'?.70:.12)) continue;
      const point=shift(samples[i],normals[i],side*(16+random()*42));
      if(blocksRoad(point,13,point.y-1,point.y+14)) continue;
      const h=4+random()*8;
      trunks.push(pose(new B.Vector3(point.x,point.y+h*.32,point.z),0,new B.Vector3(1,h*.64,1)));
      for(let j=0;j<3;j++){
        crowns.push(pose(new B.Vector3(point.x+(j-1)*h*.14,point.y+h*(.7+j*.09),point.z),
          random()*Math.PI,new B.Vector3(h*.28,h*(.26+random()*.12),h*.28)));
        tints.push(colors[Math.floor(random()*colors.length)]);
      }
    }
  }
  instances(trunk,trunks);
  instances(leaves,crowns,tints);

  const metal=material('structure metal','#81868b',{gloss:.25});
  const seating=material('grandstand seats','#444d57');
  const wallMat=material('pit wall cladding','#555c64',{gloss:.22});
  const bayDoor=material('garage doors','#171e25',{gloss:.24});
  const pitRed=material('pit fascia','#c32119',{gloss:.36});
  const pitGlass=material('pit suite glazing','#496776',{gloss:.68});

  // Short bays follow the local road instead of cutting across a bend near the line.
  for (const offset of [-12,-8,-4,0,4,8,12]) {
    const i=(offset+count)%count;
    const angle=Math.atan2(-normals[i].z,normals[i].x);
    const stand=shift(samples[i],normals[i],-27);
    if (!blocksRoad(stand,15,stand.y-1,stand.y+7)) {
      const unit=node('grandstand bay');
      unit.position.copyFrom(stand);
      unit.rotation.y=angle;
      for(let row=0;row<6;row++) box('seat row',1.1,.32,11,seating,unit,-row*.82,.62+row*.53,0);
      box('stand roof',7.5,.22,11.5,metal,unit,-1.9,5.65,0);
      for(const z of [-5,5]) box('stand support',.18,5.6,.18,metal,unit,-4.8,2.8,z);
    }
    const garage=shift(samples[i],normals[i],26);
    if (!blocksRoad(garage,15,garage.y-1,garage.y+7)) {
      const unit=node('pit garage bay');
      unit.position.copyFrom(garage);
      unit.rotation.y=angle;
      box('garage wall',9,4.25,11,wallMat,unit,4,2.12,0);
      box('garage door',.27,2.75,8.8,bayDoor,unit,-.65,1.41,0);
      box('pit fascia',.35,.36,11,pitRed,unit,-.55,3.79,0);
      box('suite glass',.3,1.68,10.4,pitGlass,unit,-.52,5.2,0);
      box('pit roof',9.45,.26,11.4,wallMat,unit,4,6.15,0);
    }
  }

  if(setting==='city'||setting==='desert'){
    const tile=document.createElement('canvas');
    tile.width=96;tile.height=128;
    const paint=tile.getContext('2d');
    paint.fillStyle='#808584';paint.fillRect(0,0,96,128);
    for(let x=8;x<90;x+=19) for(let y=8;y<122;y+=16){
      paint.fillStyle=random()<.13?'#b6c8c5':'#303f48';paint.fillRect(x,y,12,9);
      paint.fillStyle='#657783';paint.fillRect(x,y,12,2);
    }
    const building=box('trackside buildings',1,1,1,material('windowed facades','#fff',{map:texture('window pattern',tile)}));
    const poses=[];
    for(let i=8;i<count;i+=12){
      const side=i%5<2?-1:1;
      const point=shift(samples[i],normals[i],side*(26+random()*45));
      const h=6+random()*(setting==='city'?34:7);
      if(blocksRoad(point,23,point.y-1,point.y+h+1)) continue;
      point.y+=h*.5;
      poses.push(pose(point,Math.atan2(-normals[i].z,normals[i].x),new B.Vector3(9+random()*11,h,8+random()*9)));
    }
    instances(building,poses);
  }
}
