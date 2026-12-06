export function addTrackside(T, scene, samples, normals) {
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
      const point=samples[i].clone().addScaledVector(normals[i],side*10.16);
      positions.push(point.x,.90,point.z,point.x,3.26,point.z);
      uv.push(i*2.42,0,i*2.42,1);
      if (i<count) index.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);
      if (i<count && i%2===0) {
        marker.position.copy(point).setY(2.05);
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
      if (random()<.22) continue;
      const point=samples[i].clone().addScaledVector(normals[i],side*(16+random()*42));
      if (samples.some(other=>other.distanceToSquared(point)<14*14)) continue;
      candidates.push([point,4+random()*8]);
    }
  }
  const trunks=new T.InstancedMesh(new T.CylinderGeometry(.10,.20,1,6),
    new T.MeshStandardMaterial({color:'#5a4732'}),candidates.length);
  const crowns=new T.InstancedMesh(new T.IcosahedronGeometry(1,2),
    new T.MeshStandardMaterial({color:'#ffffff',roughness:1,flatShading:true}),candidates.length*3);
  const tints=['#314c31','#39583b','#446444','#4d693a','#617447'];
  candidates.forEach(([point,height],i)=>{
    marker.position.copy(point).setY(height*.32);
    marker.rotation.set(0,0,0);
    marker.scale.setScalar(1);
    marker.scale.y=height*.64;
    marker.updateMatrix();
    trunks.setMatrixAt(i,marker.matrix);
    for(let j=0;j<3;j++){
      marker.position.copy(point);
      marker.position.x+=(j-1)*height*.14;
      marker.position.y=height*(.7+j*.09);
      marker.rotation.y=random()*Math.PI;
      marker.scale.set(height*.28,height*(.26+random()*.12),height*.28);
      marker.updateMatrix();
      crowns.setMatrixAt(i*3+j,marker.matrix);
      crowns.setColorAt(i*3+j,new T.Color(tints[Math.floor(random()*tints.length)]));
    }
  });
  scene.add(trunks,crowns);
}
