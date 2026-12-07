export function addTrackside(T, scene, samples, normals, setting, pitWidth = () => 0) {
  const count = samples.length - 1;
  let seed = 7919;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.strokeStyle = 'rgba(202,211,214,.82)';
  ctx.lineWidth = 1.6;
  for (let i=-128; i<=128; i+=16) {
    ctx.beginPath();
    ctx.moveTo(i,0); ctx.lineTo(i+128,128);
    ctx.moveTo(i,0); ctx.lineTo(i-128,128);
    ctx.stroke();
  }
  const net = new T.CanvasTexture(canvas);
  net.wrapS = T.RepeatWrapping;
  net.colorSpace = T.SRGBColorSpace;
  const meshMaterial = new T.MeshBasicMaterial({map:net,transparent:true,alphaTest:.18,side:T.DoubleSide});
  const poles = new T.InstancedMesh(new T.BoxGeometry(.09,2.5,.09),
    new T.MeshStandardMaterial({color:'#85898b'}), Math.ceil(count / 2) * 2);
  const marker = new T.Object3D();
  let instances = 0;
  for (const side of [-1,1]) {
    const positions = [], uv = [], index = [];
    for (let i=0;i<=count;i++) {
      const point=samples[i].clone().addScaledVector(normals[i],side*10.16+(side===1 ? pitWidth(i) : 0));
      positions.push(point.x,point.y+.87,point.z,point.x,point.y+3.18,point.z);
      uv.push(i*2.42,0,i*2.42,1);
      if (i<count) index.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);
      if (i<count && i%2===0) {
        marker.position.copy(point);
        marker.position.y += 2.05;
        marker.updateMatrix();
        poles.setMatrixAt(instances++,marker.matrix);
      }
    }
    const shape=new T.BufferGeometry();
    shape.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    shape.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    shape.setIndex(index);
    scene.add(new T.Mesh(shape,meshMaterial));
  }
  scene.add(poles);

  const candidates = [];
  for (let i=0;i<count;i+=3) {
    for (const side of [-1,1]) {
      if (random() < (setting === 'desert' ? .93 : setting === 'city' ? .70 : .12)) continue;
      const point=samples[i].clone().addScaledVector(normals[i],side*(16+random()*42));
      if (samples.some(other=>other.distanceToSquared(point)<14*14)) continue;
      candidates.push([point,4+random()*8]);
    }
  }
  const trunks=new T.InstancedMesh(new T.CylinderGeometry(.10,.20,1,6),
    new T.MeshStandardMaterial({color:'#5a4732'}),candidates.length);
  const crowns=new T.InstancedMesh(new T.IcosahedronGeometry(1,2),
    new T.MeshStandardMaterial({color:'#ffffff',roughness:1,flatShading:false}),candidates.length*3);
  const tints=['#314c31','#39583b','#446444','#4d693a','#617447'];
  candidates.forEach(([point,height],i)=>{
    marker.position.copy(point).setY(point.y + height*.32);
    marker.rotation.set(0,0,0);
    marker.scale.setScalar(1);
    marker.scale.y=height*.64;
    marker.updateMatrix();
    trunks.setMatrixAt(i,marker.matrix);
    for(let j=0;j<3;j++){
      marker.position.copy(point);
      marker.position.x+=(j-1)*height*.14;
      marker.position.y=point.y+height*(.7+j*.09);
      marker.rotation.y=random()*Math.PI;
      marker.scale.set(height*.28,height*(.26+random()*.12),height*.28);
      marker.updateMatrix();
      crowns.setMatrixAt(i*3+j,marker.matrix);
      crowns.setColorAt(i*3+j,new T.Color(tints[Math.floor(random()*tints.length)]));
    }
  });
  scene.add(trunks,crowns);
  const startDirection = samples[2].clone().sub(samples[0]).setY(0).normalize();
  const stands = new T.Group();
  stands.position.copy(samples[0]).addScaledVector(normals[0], -24);
  stands.rotation.y = Math.atan2(startDirection.x, startDirection.z);
  scene.add(stands);
  const metal = new T.MeshStandardMaterial({color:'#81868b',roughness:.58});
  const seating = new T.MeshStandardMaterial({color:'#444d57',roughness:.95});
  function grandstand(geometry,material,x,y,z) {
    const item=new T.Mesh(geometry,material);
    item.position.set(x,y,z);
    stands.add(item);
  }
  // Straight modules along the start area, with visible stepped seating and a roof.
  for(let i=0;i<7;i++) {
    grandstand(new T.BoxGeometry(1.15,.32,49),seating,-i*.82,.62+i*.53,0);
  }
  grandstand(new T.BoxGeometry(8.5,.22,51),metal,-2.3,6.45,0);
  for(const z of [-24,-12,0,12,24]) {
    grandstand(new T.BoxGeometry(.18,6.4,.18),metal,-5.72,3.2,z);
    grandstand(new T.BoxGeometry(.12,2.2,.13),metal,1.3,5.3,z);
  }

  if (setting === 'city' || setting === 'desert') {
    const buildings = [];
    for (let i=8;i<count;i+=12) {
      const side = i % 5 < 2 ? -1 : 1;
      const point = samples[i].clone().addScaledVector(normals[i], side*(26+random()*45));
      if (samples.some(other=>(other.x-point.x)**2+(other.z-point.z)**2 < 22**2)) continue;
      buildings.push([i, point, 6 + random()*(setting==='city' ? 34 : 7)]);
    }
    const windowPattern=document.createElement('canvas');
    windowPattern.width=96; windowPattern.height=128;
    const paint=windowPattern.getContext('2d');
    paint.fillStyle='#808584'; paint.fillRect(0,0,96,128);
    for(let x=8;x<90;x+=19) for(let y=8;y<122;y+=16) {
      paint.fillStyle=random()<.13?'#b6c8c5':'#303f48'; paint.fillRect(x,y,12,9);
      paint.fillStyle='#657783'; paint.fillRect(x,y,12,2);
    }
    const map=new T.CanvasTexture(windowPattern);
    map.colorSpace=T.SRGBColorSpace;
    const wall=new T.MeshStandardMaterial({map,roughness:.8});
    const roof=new T.MeshStandardMaterial({color:'#646466'});
    const blocks=new T.InstancedMesh(new T.BoxGeometry(1,1,1),[wall,wall,roof,roof,wall,wall],buildings.length);
    buildings.forEach(([i,point,height],index)=>{
      marker.position.copy(point);
      marker.position.y+=height*.5;
      marker.scale.set(9+random()*11,height,8+random()*9);
      marker.rotation.set(0,Math.atan2(-normals[i].z,normals[i].x),0);
      marker.updateMatrix();
      blocks.setMatrixAt(index,marker.matrix);
    });
    scene.add(blocks);
  }

}
