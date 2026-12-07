export function sampleCircuit(B, coordinates, elevation) {
  const [lon,lat]=coordinates[0];
  const lonScale=111320*Math.cos(lat*Math.PI/180);
  const knots=[];
  for(const [x,z] of coordinates) {
    const point=new B.Vector3((x-lon)*lonScale,0,(lat-z)*111132);
    if(!knots.length || B.Vector3.DistanceSquared(point,knots.at(-1))>.01) knots.push(point);
  }
  if(knots.length>2 && B.Vector3.DistanceSquared(knots[0],knots.at(-1))<1) knots.pop();
  if(knots.length<3) throw Error('A circuit needs at least three distinct points');

  const n=knots.length;
  const handles=knots.map((point,i)=>{
    const incoming=point.subtract(knots[(i+n-1)%n]),outgoing=knots[(i+1)%n].subtract(point);
    const a=incoming.length(),b=outgoing.length();
    return incoming.scale(1/a).add(outgoing.scale(1/b)).normalize().scale(Math.min(a,b)/3);
  });
  const path=[knots[0]],stations=[0];
  for(let i=0;i<n;i++){
    const end=(i+1)%n;
    const a=knots[i],b=a.add(handles[i]),d=knots[end],c=d.subtract(handles[end]);
    const steps=Math.max(8,Math.ceil(B.Vector3.Distance(a,d)/3));
    for(let j=1;j<=steps;j++){
      const t=j/steps,u=1-t;
      const point=j===steps ? d : new B.Vector3(
        u*u*u*a.x+3*u*u*t*b.x+3*u*t*t*c.x+t*t*t*d.x,
        0,
        u*u*u*a.z+3*u*u*t*b.z+3*u*t*t*c.z+t*t*t*d.z
      );
      stations.push(stations.at(-1)+B.Vector3.Distance(path.at(-1),point));
      path.push(point);
    }
  }
  const length=stations.at(-1), count=Math.ceil(length/4);
  let segment=1;
  const samples=[];
  for(let i=0;i<count;i++){
    const at=i/count*length;
    while(segment<stations.length-1 && stations[segment]<at) segment++;
    const span=stations[segment]-stations[segment-1];
    const point=B.Vector3.Lerp(path[segment-1],path[segment],(at-stations[segment-1])/span);
    point.y=elevation(i/count);
    samples.push(point);
  }
  const normals=samples.map((_,i)=>{
    const direction=samples[(i+1)%count].subtract(samples[(i+count-1)%count]);
    const scale=1/Math.hypot(direction.x,direction.z);
    return new B.Vector3(direction.z*scale,0,-direction.x*scale);
  });
  samples.push(samples[0].clone());
  normals.push(normals[0].clone());
  return {length,count,samples,normals};
}

// Use a spatial index for clearance checks against nearby sections, including overpasses.
export function circuitClearance(samples) {
  const size=24,count=samples.length-1, buckets=new Map();
  const key=(x,z)=>x+':'+z;
  for(let i=0;i<count;i++){
    const a=samples[i],b=samples[i+1];
    const x0=Math.floor(Math.min(a.x,b.x)/size),x1=Math.floor(Math.max(a.x,b.x)/size);
    const z0=Math.floor(Math.min(a.z,b.z)/size),z1=Math.floor(Math.max(a.z,b.z)/size);
    for(let x=x0;x<=x1;x++) for(let z=z0;z<=z1;z++){
      const id=key(x,z);
      if(!buckets.has(id)) buckets.set(id,[]);
      buckets.get(id).push(i);
    }
  }
  return function blocked(point,radius,bottom,top,skip=-1){
    const x0=Math.floor((point.x-radius)/size),x1=Math.floor((point.x+radius)/size);
    const z0=Math.floor((point.z-radius)/size),z1=Math.floor((point.z+radius)/size);
    for(let x=x0;x<=x1;x++) for(let z=z0;z<=z1;z++){
      for(const i of buckets.get(key(x,z))??[]){
        const gap=Math.abs(i-skip);
        if(skip>=0 && Math.min(gap,count-gap)<=6) continue;
        const a=samples[i],b=samples[i+1],dx=b.x-a.x,dz=b.z-a.z;
        const t=Math.max(0,Math.min(1,((point.x-a.x)*dx+(point.z-a.z)*dz)/(dx*dx+dz*dz)));
        const height=a.y+(b.y-a.y)*t;
        if(height<bottom || height>top) continue;
        if((point.x-a.x-dx*t)**2+(point.z-a.z-dz*t)**2<radius*radius) return true;
      }
    }
    return false;
  };
}
