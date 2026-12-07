import {shift} from './babylon-scene.js?v=1';

export function addTrackside(graphics,samples,normals,setting,pitWidth=()=>0) {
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
    for(let i=0;i<=count;i++){
      const point=shift(samples[i],normals[i],side*10.16+(side===1?pitWidth(i):0));
      vertices.push(point.x,point.y+.87,point.z,point.x,point.y+3.18,point.z);
      uv.push(i*2.42,0,i*2.42,1);
      if(i<count) indices.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);
      if(i<count&&i%2===0) polePoses.push(pose(new B.Vector3(point.x,point.y+2.05,point.z)));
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
      if(samples.some(other=>B.Vector3.DistanceSquared(other,point)<14*14)) continue;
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

  const startDirection=samples[2].subtract(samples[0]).normalize();
  const stands=node('grandstand');
  stands.position.copyFrom(shift(samples[0],normals[0],-24));
  stands.rotation.y=Math.atan2(startDirection.x,startDirection.z);
  const metal=material('grandstand metal','#81868b',{gloss:.25});
  const seating=material('grandstand seats','#444d57');
  for(let i=0;i<7;i++) box('seat row',1.15,.32,49,seating,stands,-i*.82,.62+i*.53,0);
  box('stand roof',8.5,.22,51,metal,stands,-2.3,6.45,0);
  for(const z of [-24,-12,0,12,24]){
    box('stand support',.18,6.4,.18,metal,stands,-5.72,3.2,z);
    box('roof bracket',.12,2.2,.13,metal,stands,1.3,5.3,z);
  }

  const garages=node('pit building');
  garages.position.copyFrom(shift(samples[0],normals[0],25));
  garages.rotation.y=Math.atan2(startDirection.x,startDirection.z);
  const wallMat=material('pit wall cladding','#555c64',{gloss:.22});
  const bayDoor=material('garage doors','#171e25',{gloss:.24});
  const pitRed=material('pit fascia','#c32119',{gloss:.36});
  const pitGlass=material('pit suite glazing','#496776',{gloss:.68});
  box('pit garage building',11.6,4.25,90,wallMat,garages,5.7,2.12,10);
  box('pit lane fascia',.35,.36,90,pitRed,garages,-.15,3.79,10);
  box('hospitality glazing',.3,1.68,89,pitGlass,garages,-.10,5.20,10);
  box('pit building roof',12.2,.26,91,wallMat,garages,5.6,6.15,10);
  for(let i=0;i<10;i++){
    box('garage bay',.27,2.75,6.7,bayDoor,garages,-.14,1.41,-29+i*8.7);
    box('pit canopy rib',1.65,.14,.12,metal,garages,-.72,3.66,-33+i*8.7);
    box('pit suite mullion',.33,1.69,.10,metal,garages,-.25,5.2,-33+i*8.7);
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
      if(samples.some(other=>(other.x-point.x)**2+(other.z-point.z)**2<22**2)) continue;
      const h=6+random()*(setting==='city'?34:7);
      point.y+=h*.5;
      poses.push(pose(point,Math.atan2(-normals[i].z,normals[i].x),new B.Vector3(9+random()*11,h,8+random()*9)));
    }
    instances(building,poses);
  }
}
