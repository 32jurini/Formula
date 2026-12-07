import {clamp, damp} from './babylon-scene.js?v=2';

export const difficulties = {
  Rookie: {grip:11, power:8, braking:12, precision:.83},
  Club: {grip:14, power:10, braking:14, precision:.91},
  Professional: {grip:17, power:12, braking:17, precision:.98},
  Elite: {grip:19.5, power:14, braking:19, precision:1.02}
};

const tyres = {
  soft: {grip:1.06, heating:1.30, wear:.021, color:'#e93d44'},
  medium: {grip:1, heating:1, wear:.013, color:'#eec743'},
  hard: {grip:.96, heating:.76, wear:.008, color:'#eee'}
};
const crews = {
  standard:{warmth:69, service:2.5}, tyre:{warmth:78, service:2.7}, stop:{warmth:67, service:2.0}
};

export function makeSetup(form) {
  const values=new FormData(form);
  return {
    tyre: tyres[values.get('tyre')] ?? tyres.medium,
    crew: crews[values.get('crew')] ?? crews.standard,
    wing: clamp(Number(values.get('wing')) || 0,-1,1),
    bias: clamp(Number(values.get('bias')) || 58,50,66),
    differential: clamp(Number(values.get('differential')) || 55,20,100)
  };
}

export function tyreState(setup) {
  let temperature=setup.crew.warmth, wear=0;
  return {
    update(dt,speed,brake,steer) {
      const work=clamp(speed/65+brake*.37+Math.abs(steer)*speed/145,0,1.6);
      temperature=damp(temperature,66+work*41*setup.tyre.heating,.09,dt);
      wear=clamp(wear+setup.tyre.wear*work*dt/6,0,.85);
      const tempGrip=1-Math.max(0,Math.abs(temperature-91)-9)*.0038;
      return setup.tyre.grip*tempGrip*(1-wear*.23);
    },
    get temperature(){return Math.round(temperature);},
    get wear(){return Math.round(wear*100);}
  };
}

export function gridCars(graphics, samples, normals, length, difficulty, launchAt) {
  const {B,box,cylinder,oval,node,material}=graphics;
  const {grip,power,braking,precision}=difficulties[difficulty] ?? difficulties.Professional;
  const count=samples.length-1, segment=length/count;
  const palette=['#3065a8','#d16226','#edeef0','#197965','#52376e','#b28325','#3487a0'];
  const tyre=material('opponent rubber','#181b20');
  const carbon=material('opponent carbon','#23262a',{gloss:.15});
  const angleAt=i=>Math.atan2(-normals[i].z,normals[i].x);
  function sample(distance, lane, target) {
    const wrapped=((distance%length)+length)%length/segment;
    const i=Math.floor(wrapped), a=samples[i], b=samples[i+1], t=wrapped-i;
    target.set(a.x+(b.x-a.x)*t+normals[i].x*lane,a.y+(b.y-a.y)*t,a.z+(b.z-a.z)*t+normals[i].z*lane);
    return {yaw:angleAt(i),pitch:Math.atan2(b.y-a.y,segment)};
  }

  const target=samples.slice(0,-1).map((_,i)=>{
    const a=normals[(i+count-2)%count],mid=normals[i],b=normals[(i+2)%count];
    const bend=Math.max(Math.abs(a.x*mid.z-a.z*mid.x),Math.abs(b.x*mid.z-b.z*mid.x))/(segment*2);
    return clamp(Math.sqrt(grip/Math.max(bend,.002)),22,92);
  });
  for(let pass=0;pass<2;pass++) {
    for(let j=count-1;j>=0;j--) target[j]=Math.min(target[j],Math.sqrt(target[(j+1)%count]**2+2*braking*segment));
  }
  const rivals=palette.map((tint,i)=>{
    const chassis=node('AI car '+(i+1));
    const paint=material('AI livery '+i,tint,{gloss:.54});
    oval('engine cover',.37,.31,1.30,paint,chassis,0,.48,-.44);
    oval('nose cone',.19,.16,1.31,paint,chassis,0,.38,.94);
    box('front wing',1.88,.09,.42,carbon,chassis,0,.25,2.08);
    box('rear wing',1.45,.13,.35,paint,chassis,0,.91,-1.98);
    box('undertray',1.30,.20,1.66,carbon,chassis,0,.33,-.27);
    oval('driver helmet',.123,.145,.128,carbon,chassis,0,.79,.02);
    for(const side of [-1,1]) for(const z of [-1.30,1.26]){
      const wheel=cylinder('slick',.34,.34,.32,tyre,chassis,side*.78,.34,z,16);
      wheel.rotation.z=Math.PI/2;
    }
    const progress=25-i*9;
    const lane=i%2 ? -2.65 : 2.65;
    const facing=sample(launchAt+progress,lane,chassis.position);
    chassis.rotation.set(-facing.pitch,facing.yaw,0);
    chassis.setEnabled(false);
    return {chassis,progress,lane,speed:80/3.6,skill:precision*(.975+((i*17)%13)/240), finish:null};
  });

  function reset() {
    rivals.forEach((r,i)=>{
      r.progress=25-i*9;r.lane=i%2 ? -2.65 : 2.65;r.speed=80/3.6;r.finish=null;
      r.chassis.setEnabled(false);
    });
  }
  function update(dt, playerProgress, playerLane, playerSpeed, clock, distance) {
    for (let index=0;index<rivals.length;index++) {
      const car=rivals[index];
      const absolute=launchAt+car.progress;
      const point=Math.floor(((absolute%length)+length)%length/segment);
      let desired=target[point]*car.skill;
      let lane=(index%2 ? -1 : 1)*(1.85+.4*Math.sin(absolute/220+index));
      for(const other of rivals){
        if(other===car) continue;
        const gap=other.progress-car.progress;
        if(gap>0 && gap<14 && Math.abs(other.lane-car.lane)<2.1) {
          lane=other.lane>0 ? -2.3 : 2.3;
          if(gap<7) desired=Math.min(desired,other.speed+1.5);
        }
      }
      const playerGap=playerProgress-car.progress;
      if(playerGap>0 && playerGap<18 && Math.abs(playerLane-car.lane)<2.3) {
        lane=playerLane>0 ? -2.7 : 2.7;
        if(playerGap<8) desired=Math.min(desired,playerSpeed+2);
      }
      car.lane=damp(car.lane,lane,1.6,dt);
      car.speed+=clamp(desired-car.speed,-braking*dt,power*dt*Math.max(.23,1-car.speed/106));
      car.progress+=car.speed*dt;
      if(car.finish===null && car.progress>=distance) car.finish=clock;
    }
  }
  function render() {
    for(const r of rivals){
      r.chassis.setEnabled(true);
      const facing=sample(launchAt+r.progress,r.lane,r.chassis.position);
      r.chassis.rotation.set(-facing.pitch,facing.yaw,0);
    }
  }

  function contact(position,playerSpeed,yaw) {
    const forwardX=Math.sin(yaw),forwardZ=Math.cos(yaw);
    const sideX=forwardZ,sideZ=-forwardX;
    for(const rival of rivals){
      const dx=rival.chassis.position.x-position.x,dz=rival.chassis.position.z-position.z;
      const side=dx*sideX+dz*sideZ, ahead=dx*forwardX+dz*forwardZ;
      if(Math.abs(rival.chassis.position.y-position.y)>1.5 || Math.abs(side)>=1.78 ||
          Math.abs(ahead)>=4.05) continue;

      // Classify shallow overlaps by the surface the cars actually contacted.
      const sideHit=1.78-Math.abs(side)<4.05-Math.abs(ahead);
      const sign=(sideHit?side:ahead)<0?-1:1;
      const normalX=sign*(sideHit?sideX:forwardX),normalZ=sign*(sideHit?sideZ:forwardZ);
      const rivalYaw=rival.chassis.rotation.y;
      const relativeX=playerSpeed*forwardX-rival.speed*Math.sin(rivalYaw);
      const relativeZ=playerSpeed*forwardZ-rival.speed*Math.cos(rivalYaw);
      const closing=Math.max(0,relativeX*normalX+relativeZ*normalZ);
      return {closing,normalX,normalZ,heavy:closing>=(sideHit?10.5:15)};
    }
    return null;
  }
  const place=progress=>1+rivals.filter(r=>r.progress>progress).length;
  return {update,render,contact,place,reset,count:rivals.length+1};
}
