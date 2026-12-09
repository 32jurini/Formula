import {mountRaceHaptics} from './race-haptics.js?v=3';
import {mountMotionSteering} from './motion-steering.js?v=4';
import {mountRaceController} from './controller.js?v=3';
import {sampleCircuit, circuitClearance} from './circuit-geometry.js?v=1';
import {difficulties, makeSetup, tyreState, gridCars} from './race-session.js?v=2';
import {createRaceScene, shift, clamp, damp} from './babylon-scene.js?v=2';
import {createCockpit} from './cockpit.js?v=7';
import {createWheelControls} from './wheel-controls.js?v=2';
import {createZoneLayout, mountWheelHelp} from './wheel-session.js?v=3';
import {addTrackside} from './trackside.js?v=6';

import {addSky, heightAt, surfaceTexture, trackMap} from './race-visuals.js?v=2';

const status = document.querySelector('#status');

const params = new URLSearchParams(location.search);
const mode = params.get('mode');
const isCampaign = mode === 'team' || mode === 'career';
const track = (isCampaign ? null : trackCatalog.find(item => item.id === params.get('track'))) ?? trackCatalog[0];
document.querySelector('#track-name').textContent = track.name;
const isGrid = !isCampaign && params.get('session') === 'race';
const difficulty = Object.hasOwn(difficulties,params.get('difficulty')) ? params.get('difficulty') : 'Professional';
const raceLaps = 3;
const sessionName = isGrid ? 'Grid Race · ' + difficulty : 'Time Trial';
document.title = track.name + ' ' + (isGrid?'Grid Race':'Time Trial') + ' | FORMULA';
document.querySelector('#session-label').textContent=sessionName;
const campaign = mode === 'team' || mode === 'career' ? progression.read(mode) : null;
const campaignRound = campaign && campaign.round < progression.rounds.length
  ? progression.schedule(mode, campaign) : null;
if (campaignRound) {
  document.querySelector('#session-label').textContent =
    campaignRound.round + ' · Win target ' + campaignRound.target + 's · ' + campaign.driver;
  const back = document.querySelector('#session-back');
  back.href = './#' + mode;
  back.textContent = mode === 'team' ? '‹ My Team' : '‹ Driver Career';
  for (const link of document.querySelectorAll('#pit-back,#result-back')) {
    link.href=back.href;
    link.textContent=mode === 'team' ? 'Back to My Team' : 'Back to Driver Career';
  }
}

async function load() {
  const response = await fetch('./tracks/' + track.id + '.geojson');
  if (!window.BABYLON) throw Error('Babylon.js could not load');
  if (!response.ok) throw Error('Circuit data unavailable');
  const data = await response.json();
  run(window.BABYLON, data.features[0].geometry.coordinates);
}

function run(B, coordinates) {
  const {length,count,samples,normals}=sampleCircuit(B,coordinates,fraction=>heightAt(track.id,fraction));
  const blocksRoad=circuitClearance(samples);
  const renderMap = trackMap(samples);
  const segmentLength = length / count;
  const zones = createZoneLayout(normals, segmentLength);

  const canvas = document.createElement('canvas');
  document.querySelector('#view').append(canvas);
  const graphics = createRaceScene(B, canvas);
  const {engine,scene,camera,material,texture,box,panel,cylinder,vertexMesh,instances,node} = graphics;
  addSky(graphics);

  const dry = track.setting === 'desert';
  const ground = panel('terrain',8000,8000,material('terrain', '#fff', {
    map:surfaceTexture(graphics,dry ? ['#a18b68','#ac9673','#927c5d'] :
      ['#525d37','#596841','#4b5632','#626940'],400)
  }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -.22;

  function strip(inner, outer, height, color, falloff = 0, levelOuter = null) {
    const positions = [];
    const indices = [];
    const uv = [];
    for (let i = 0; i <= count; i++) {
      const edges = [inner, outer].map(edge => typeof edge === 'function' ? edge(i) : edge);
      for (const [side, offset] of edges.entries()) {
        const point = shift(samples[i],normals[i],offset);
        positions.push(point.x, side && levelOuter !== null ? levelOuter : point.y + height - falloff * side, point.z);
        uv.push(offset * .8, i * 4.5);
      }
      if (i < count) {
        const j = i * 2;
        indices.push(j, j + 2, j + 1, j + 1, j + 2, j + 3);
      }
    }
    return vertexMesh('track ribbon',positions,indices,uv,material('road surface',color));
  }

  const vergeTexture = surfaceTexture(graphics, dry ? ['#ab9878','#99876b','#b19d7a'] :
    ['#52663b','#5f7144','#485b33','#626b41']);
  for (const side of [-1, 1]) {
    const bankWidths=samples.slice(0,count).map((sample,i)=>{
      // Avoid wrapping an elevated embankment over an adjacent hairpin or lower deck.
      for(let width=12;width<=56;width+=4){
        const point=shift(sample,normals[i],side*width);
        if(blocksRoad(point,10,-.4,sample.y+1,i)) return width-4;
      }
      return 56;
    });
    // A continuous verge uses the narrowest bank in the local window.
    const outer=i=>side*Math.min(...[-2,-1,0,1,2].map(d=>bankWidths[(i+d+count)%count]));
    const bank=strip(side*10, i=>side*Math.max(10,Math.abs(outer(i))), -.085, '#fff',0,-.21);
    bank.material.diffuseTexture=vergeTexture;
  }

  const road = strip(-7.2, 7.2, 0, '#949496');
  const asphalt = document.createElement('canvas');
  asphalt.width = asphalt.height = 256;
  const surface = asphalt.getContext('2d');
  const grit = surface.createImageData(256, 256);
  for (let i=0;i<grit.data.length;i+=4) {
    const tone=67+Math.random()*43+(Math.sin(i/61)*4);
    grit.data.set([tone,tone,tone,255],i);
  }
  surface.putImageData(grit,0,0);
  const grain=texture('asphalt',asphalt);
  road.material.diffuseTexture=grain;
  strip(-6.25, -6.1, .018, '#f0eee7');
  strip(6.1, 6.25, .018, '#f0eee7');
  strip(-10, -7.2, -.03, '#666765');
  strip(7.2, 10, -.03, '#666765');
  const pitRoad = strip(7.2, i => 7.2 + zones.pitWidth(i) * 1.29, -.012, '#949496');
  pitRoad.material.diffuseTexture = grain;
  strip(i => 7.2 + Math.max(0,zones.pitWidth(i)*1.29-.13), i => 7.2 + zones.pitWidth(i)*1.29, .014, '#e1e6ed');
  strip(i => zones.signedDistance(i)>10 && zones.signedDistance(i)<28 ? 12.4 : 14.6, 14.6, .019, '#e6e4da');
  strip(-5.45, i => zones.drs(i) ? -5.32 : -5.45, .020, '#56be9d');

  const barriers=box('barriers',.44,.87,segmentLength+.12,material('galvanized barriers','#90989a',{gloss:.24}));
  const barrierPoses=[];
  for (let i=0;i<count;i++) {
    for (const side of [-1,1]) {
      const pos=shift(samples[i],normals[i],side*10+(side===1 ? zones.pitWidth(i):0));
      if(blocksRoad(pos,8.3,pos.y-3,pos.y+1,i)) continue;
      pos.y+=.43;
      barrierPoses.push([pos,new B.Vector3(0,Math.atan2(-normals[i].z,normals[i].x),0),B.Vector3.One()]);
    }
  }
  instances(barriers,barrierPoses);
  addTrackside(graphics,samples,normals,track.setting,zones.pitWidth,blocksRoad);

  const curb=box('curb segments',.84,.07,segmentLength,material('curb paint'));
  const curbPoses=[], curbColors=[];
  const curbSide = new Int8Array(count);
  for(let i=0;i<count;i++) {
    const before=normals[(i+count-2)%count], after=normals[(i+2)%count];
    const turn=before.x*after.z-before.z*after.x;
    if(Math.abs(turn)<.052) continue;
    curbSide[i]=-Math.sign(turn);
    const pos=shift(samples[i],normals[i],curbSide[i]*6.65);
    pos.y+=.028;
    curbPoses.push([pos,new B.Vector3(0,Math.atan2(-normals[i].z,normals[i].x),0),B.Vector3.One()]);
    curbColors.push(i%2?'#ebedea':'#e22614');
  }
  instances(curb,curbPoses,curbColors);
  const line=box('start line',12.3,.027,.26,material('line paint','#f2f2f2'));
  line.rotation.y=Math.atan2(-normals[0].z,normals[0].x);
  line.position.copyFrom(samples[0]);
  line.position.y+=.026;

  const shadowTile = document.createElement('canvas');
  shadowTile.width = shadowTile.height = 64;
  const shadowContext = shadowTile.getContext('2d');
  const shadowGradient = shadowContext.createRadialGradient(32, 32, 7, 32, 32, 31);
  shadowGradient.addColorStop(0, '#000b'); shadowGradient.addColorStop(1, '#0000');
  shadowContext.fillStyle = shadowGradient; shadowContext.fillRect(0, 0, 64, 64);
  const shadowMap=texture('contact shadow',shadowTile);
  const shadowFinish=material('contact shadow','#fff',{map:shadowMap,alpha:true});
  shadowFinish.disableDepthWrite=true;
  const shadow=panel('car shadow',2.9,6.1,shadowFinish);
  const car=node('Formula chassis');
  box('front wing',1.85,.11,.49,material('front carbon','#202124'),car,0,.24,2.28);
  box('rear wing',1.55,.11,.38,material('rear carbon','#202124'),car,0,.83,-1.96);
  box('floor',1.34,.25,1.8,material('floor carbon','#28282b'),car,0,.32,-.37);
  const wingHinge=node('DRS hinge');
  wingHinge.parent=car;
  wingHinge.position.set(0,.94,-2.015);
  box('DRS flap',1.48,.04,.27,material('flap carbon','#1e2227'),wingHinge,0,0,.1);
  const driverView=createCockpit(graphics,car);
  const tireFinish=material('slick compound','#1b1b1b',{gloss:.08});
  for (const side of [-1,1]) {
    for (const z of [-1.35,1.32]) {
      const tire=cylinder('slick tire',.34,.34,.32,tireFinish,car,side*.83,.34,z,30);
      tire.rotation.z=Math.PI/2;
    }
  }

  const tyreBand=material('compound shoulder color','#eec743');
  for (const side of [-1,1]) for (const z of [-1.35,1.32]) {
    const ring=B.MeshBuilder.CreateTorus('compound shoulder stripe',{diameter:.59,thickness:.011,tessellation:32},scene);
    graphics.place(ring,tyreBand,car,side*1.001,.34,z);
    ring.rotation.z=Math.PI/2;
  }
  const pitForm=document.querySelector('#pit-form');
  const pitDialog=document.querySelector('#pit-setup');
  const endDialog=document.querySelector('#race-result');
  for(const dialog of [pitDialog,endDialog]) dialog.addEventListener('cancel',event=>event.preventDefault());
  const standing=document.querySelector('#race-standing');
  const racePosition=document.querySelector('#race-position');
  const raceDistance=document.querySelector('#race-distance');
  const pitAt=16;
  const launchAt=Math.ceil(152/segmentLength)*segmentLength;
  const ai=isGrid ? gridCars(graphics,samples,normals,length,difficulty,launchAt) : null;
  const raceTotal=length*raceLaps;
  let setup=makeSetup(pitForm), tires=tyreState(setup);
  let phase='setup', exitDistance=pitAt, raceClock=0, progress=0, lastStation=launchAt, contactDelay=0;
  document.querySelector('#setup-description').textContent=isGrid
    ? 'Three laps · ' + difficulty + ' AI · 7 opponents. Set up the car before the rolling start.'
    : 'Set up the car for your out-lap. The first timed lap starts at the timing line.';
  document.querySelector('#race-retry').addEventListener('click',()=>{endDialog.close();reset();});

  const controlMap = {
    KeyW: 'throttle', ArrowUp: 'throttle', KeyS: 'brake', ArrowDown: 'brake',
    KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right'
  };
  const keys = new Set();
  const touches = new Map();
  const position = new B.Vector3();
  const look = new B.Vector3();
  let speed = 0, yaw = 0, steering = 0, elapsed = 0, lapStart = null, sector = 0;
  let lastIndex = count - 4, invalid = false, cockpit = true;
  const bestKey = 'formula-' + track.id + '-best';
  let best = null;
  let roundRecorded = false;
  try { best = Number(localStorage.getItem(bestKey)) || null; } catch {}
  const speedOutput = document.querySelector('#speed');
  const lapOutput = document.querySelector('#lap');
  const bestOutput = document.querySelector('#best');
  const raceGear = document.querySelector('#race-gear');
  const raceEnergy = document.querySelector('#race-energy');
  const raceFlags = document.querySelector('#race-flags');
  const engineer = document.querySelector('#engineer-message');
  let hideMessage;
  function tell(message) {
    clearTimeout(hideMessage);
    engineer.textContent = message;
    if (message) hideMessage = setTimeout(() => { engineer.textContent = ''; }, 6300);
  }
  function radio(message, volume) {
    if (!volume || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
    const voice = new SpeechSynthesisUtterance(message);
    voice.volume = volume / 100;
    voice.rate = 1.07;
    speechSynthesis.cancel();
    speechSynthesis.speak(voice);
  }
  const systems = createWheelControls(tell, driverView.animate, radio);
  const guide = mountWheelHelp(systems);
  document.querySelector('#wheel-guide-open').addEventListener('click', () => {
    keys.clear(); touches.clear(); systems.releaseAll(); haptics.stop();
  });
  guide.dialog.addEventListener('close', () => { keys.clear(); touches.clear(); });

  const pointerControls = new Map();
  canvas.addEventListener('pointerdown', event => {
    if (phase!=='active' || !cockpit || event.button !== 0) return;
    const id = driverView.pick(event, camera, canvas);
    if (!id) return;
    pointerControls.set(event.pointerId, id);
    canvas.setPointerCapture(event.pointerId);
    systems.press(id);
  });
  for (const event of ['pointerup','pointercancel','lostpointercapture']) {
    canvas.addEventListener(event, pointer => {
      systems.release(pointerControls.get(pointer.pointerId));
      pointerControls.delete(pointer.pointerId);
    });
  }
  function format(seconds) {
    if (seconds === null) return '—';
    const ms = Math.floor(seconds * 1000);
    return Math.floor(ms / 60000) + ':' + ((ms % 60000) / 1000).toFixed(3).padStart(6, '0');
  }

  function placeAtPits(distance,lateral) {
    const exact=distance/segmentLength;
    const i=Math.floor(exact);
    lastIndex=Math.round(exact);
    position.copyFrom(B.Vector3.Lerp(samples[i],samples[i+1],exact-i));
    position.addInPlace(normals[lastIndex].scale(lateral));
    yaw=Math.atan2(-normals[lastIndex].z,normals[lastIndex].x);
  }

  function reset() {
    haptics.stop();
    previousGear=1; previousDRS=false;
    phase='setup';
    exitDistance=pitAt;
    placeAtPits(pitAt,13);
    speed=steering=elapsed=raceClock=progress=contactDelay=0;
    lapStart=null;
    sector=0;
    invalid=false;
    racePosition.hidden=true;
    roundRecorded=campaignRound ? progression.read(mode)?.round !== campaign.round : false;
    keys.clear(); touches.clear(); systems.reset(); ai?.reset();
    status.textContent='';
    if(!pitDialog.open) pitDialog.showModal();
  }

  pitForm.addEventListener('submit',event=>{
    event.preventDefault();
    if(phase!=='setup') return;
    setup=makeSetup(pitForm);
    tires=tyreState(setup);
    tyreBand.diffuseColor.copyFrom(B.Color3.FromHexString(setup.tyre.color));
    systems.data.values.bb=setup.bias;
    systems.data.values.diff=setup.differential;
    systems.data.limiter=true;
    pitDialog.close();
    phase='release';
    status.textContent='Pit exit · speed limited';
  });
  document.querySelector('#wheel-return-pits').addEventListener('click',()=>{
    guide.dialog.close();
    reset();
  });
  const motion=mountMotionSteering();
  const haptics=mountRaceHaptics(motion);
  let padActuator=null,previousGear=1,previousDRS=false;
  const pollController=mountRaceController({
    systems,guide,pitDialog,endDialog,phase:()=>phase,toggleCamera,recenterMotion:motion.center,
    onActuator:actuator=>{padActuator=actuator;}
  });
  reset();

  function endSession(title, reason) {
    phase='ended';
    speed=steering=0;
    keys.clear(); touches.clear(); systems.releaseAll();
    status.textContent='';
    document.querySelector('#race-result-title').textContent=title;
    document.querySelector('#race-result-copy').textContent=reason;
    endDialog.showModal();
  }

  function stepRelease(dt) {
    speed=damp(speed,80/3.6,1.8,dt);
    exitDistance=Math.min(launchAt,exitDistance+speed*dt);
    const taper=clamp((launchAt-exitDistance)/85,0,1);
    const lateral=13*taper*taper*(3-2*taper);
    placeAtPits(exitDistance,lateral);
    if(exitDistance<launchAt) return;
    phase='active';
    lastStation=launchAt;
    systems.data.limiter=false;
    racePosition.hidden=!isGrid;
    status.textContent=isGrid ? 'Green flag · race underway' : 'Out-lap · cross the timing line to begin';
  }

  function updateRace(dt, closest, lateral) {
    const offset=(position.x-samples[closest].x)*-normals[closest].z+(position.z-samples[closest].z)*normals[closest].x;
    const station=closest*segmentLength+offset;
    let delta=station-lastStation;
    if(delta>length/2) delta-=length;
    if(delta<-length/2) delta+=length;
    progress += clamp(delta,-speed*dt*2-.4,speed*dt*2+.4);
    lastStation=station;
    raceClock+=dt;
    ai.update(dt,progress,lateral,speed,raceClock,raceTotal);
    contactDelay=Math.max(0,contactDelay-dt);
    if(contactDelay===0) {
      const impact=ai.contact(position,speed,yaw);
      if(impact) {
        haptics.queue(impact.heavy?'crash':'tap',impact.heavy?1:clamp(.42+impact.closing/11,.42,1));
        if(impact.heavy){endSession('DNF · Collision','A heavy impact with another car ended your race.');return;}
        speed=Math.max(0,speed-Math.min(2.3,impact.closing*.19));
        position.x-=impact.normalX*.16;
        position.z-=impact.normalZ*.16;
        contactDelay=.30;
      }
    }
    if(progress>=raceTotal){
      endSession('Race complete · P'+ai.place(progress),'Three laps completed in '+format(raceClock)+' against '+difficulty+' AI.');
    }
  }

  function toggleCamera() {
    cockpit = !cockpit;
    document.querySelector('#camera').textContent = cockpit ? 'Cockpit' : 'Chase';
  }
  document.querySelector('#camera').textContent = 'Cockpit';
  document.querySelector('#camera').addEventListener('click', toggleCamera);
  document.querySelector('#reset').addEventListener('click', reset);
  window.addEventListener('keydown', event => {
    if (event.defaultPrevented || phase!=='active' || guide.dialog.open || event.ctrlKey || event.metaKey || event.altKey) return;
    const wheelControl = guide.bindings.get(event.code);
    if (wheelControl) {
      event.preventDefault();
      if (!event.repeat) systems.press(wheelControl);
      return;
    }
    if (event.code in controlMap) {
      event.preventDefault();
      keys.add(event.code);
    }
    if (event.repeat) return;
    if (event.code === 'KeyC') toggleCamera();
    if (event.code === 'KeyV') motion.center();
    if (event.code === 'KeyR') reset();
  });
  window.addEventListener('keyup', event => {
    keys.delete(event.code);
    systems.release(guide.bindings.get(event.code));
  });
  window.addEventListener('blur', () => { keys.clear(); touches.clear(); systems.releaseAll(); });
  for (const button of document.querySelectorAll('[data-control]')) {
    button.addEventListener('pointerdown', event => {
      if(phase!=='active') return;
      button.setPointerCapture(event.pointerId);
      touches.set(event.pointerId, button.dataset.control);
    });
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(event, pointer => touches.delete(pointer.pointerId));
    }
  }

  function distanceAlongGround(point) {
    return (position.x - point.x) ** 2 + (position.z - point.z) ** 2;
  }

  function roadHeight(index) {
    const origin = samples[index];
    const along = (position.x - origin.x) * -normals[index].z + (position.z - origin.z) * normals[index].x;
    const neighbor = samples[(index + (along >= 0 ? 1 : -1) + count) % count];
    return origin.y + (neighbor.y-origin.y)*Math.min(1, Math.abs(along)/segmentLength);
  }

  function step(dt, input) {
    if(phase==='release'){stepRelease(dt);return;}
    if(phase!=='active') return;
    elapsed += dt;
    const origin = samples[lastIndex], normal = normals[lastIndex];
    const lateral = (position.x-origin.x)*normal.x + (position.z-origin.z)*normal.z;
    const inPit = lateral > 8.2 && lateral < 7.2 + zones.pitWidth(lastIndex)*1.29;
    const pitPosition = zones.signedDistance(lastIndex);
    const dynamics = systems.update(dt, {
      ...input, speed, lap: lapStart === null ? null : elapsed - lapStart,
      zone: zones.drs(lastIndex), inPit,
      inBox: inPit && lateral > 11.9 && pitPosition > 8 && pitPosition < 31,
      serviceTime:setup.crew.service
    });
    const offTrack = !inPit && distanceAlongGround(origin) > 49;
    const power = Math.max(2.6, 13 - .105 * speed) * dynamics.power + dynamics.boost;
    const tyreGrip=tires.update(dt,speed,input.brake,steering);
    const aerodynamicDrag=(systems.data.drs ? .00074 : .0011)*(1+.12*setup.wing);
    const drag=.23+speed*speed*aerodynamicDrag+(offTrack?3.4:0);
    const cap = systems.data.limiter ? 80/3.6 : 98;
    speed = clamp(speed + (input.throttle * power - input.brake * 18 * dynamics.brake * tyreGrip - drag) * dt, 0, cap);
    steering = damp(steering, input.steer, 7, dt);
    const grip=(offTrack?5.4:(14+.0028*speed*speed*(1+.19*setup.wing))*tyreGrip) *
      (1-.16*input.brake);
    const yawLimit = grip / Math.max(speed, 1);
    const steeringDemand=steering*speed*.091*dynamics.rotation;
    yaw -= clamp(steeringDemand,-yawLimit,yawLimit)*dt;
    position.x += speed * Math.sin(yaw) * dt;
    position.z += speed * Math.cos(yaw) * dt;

    let closest = lastIndex;
    let distance = Infinity;
    // Search locally to keep progress on the current section at nearby corners.
    for (let shift = -12; shift <= 12; shift++) {
      const i = (lastIndex + shift + count) % count;
      const candidate = distanceAlongGround(samples[i]);
      if (candidate < distance) { distance = candidate; closest = i; }
    }
    const newNormal = normals[closest];
    const newSide = (position.x-samples[closest].x)*newNormal.x + (position.z-samples[closest].z)*newNormal.z;
    const boundary = 9.7 + (newSide > 0 ? zones.pitWidth(closest) : 0);
    const curb=curbSide[closest]===Math.sign(newSide) && Math.abs(Math.abs(newSide)-6.65)<1.03;
    haptics.onSurface({speed,curb,rough:!inPit&&Math.abs(newSide)>7.5,
      scrub:(Math.abs(steeringDemand)/yawLimit-.76)*1.2,elapsed});
    if (Math.abs(newSide) > boundary) {
      const normalImpact=Math.abs(Math.sin(yaw)*newNormal.x+Math.cos(yaw)*newNormal.z)*speed;
      if(normalImpact>9 || (normalImpact>5.3 && speed>43)){
        haptics.queue('crash');
        endSession(isGrid?'DNF · Barrier impact':'Session ended · Barrier impact',
          'You hit the barrier at '+Math.round(speed*3.6)+' km/h. Return to the pits to start a new session.');
        return;
      }
      if(normalImpact>1.5) haptics.queue('barrier',clamp(normalImpact/7,.24,.8));
      position.addInPlace(newNormal.scale(Math.sign(newSide)*(boundary-.2)-newSide));
      speed *= .65;
    }
    if (lapStart !== null && distance > 8.5 * 8.5 && !invalid) {
      invalid = true;
      status.textContent = 'Track limits · lap invalid';
    }

    const facingForward = Math.cos(yaw - Math.atan2(-normals[closest].z, normals[closest].x)) > .2;
    if (facingForward && sector < 3 && closest >= (sector + 1) * count / 4 && closest < (sector + 1) * count / 4 + 28) sector++;
    if (facingForward && lastIndex > count - 20 && closest < 20) {
      if (lapStart !== null && sector === 3 && !invalid) {
        const time = elapsed - lapStart;
        if (best === null || time < best) {
          best = time;
          try { localStorage.setItem(bestKey, String(best)); } catch {}
        }
        status.textContent = 'Lap complete · ' + format(time);
        if (campaignRound && !roundRecorded) {
          try {
            const result = progression.record(mode, campaign.season, campaign.round, time);
            roundRecorded = true;
            status.textContent += result
              ? ' · Round scored: ' + result.points + ' points'
              : ' · Round already closed';
          } catch {
            status.textContent += ' · Progress could not be saved';
          }
        }
      } else {
        status.textContent = '';
      }
      lapStart = elapsed;
      sector = 0;
      invalid = false;
    }
    lastIndex = closest;
    position.y = roadHeight(closest);
    if(ai) updateRace(dt,closest,newSide);
  }

  function resize() {
    engine.resize();
  }
  window.addEventListener('resize', resize);
  resize();
  let last = performance.now(), remainder = 0;
  engine.runRenderLoop(() => {
    const now=performance.now();
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    const active = new Set([...Array.from(keys, key => controlMap[key]), ...touches.values()]);
    const pad=pollController(now);
    const tilt=motion.poll(now);
    const keySteer=Number(active.has('right'))-Number(active.has('left'));
    const driving=phase==='active'&&!guide.dialog.open;
    const input = {
      throttle: Math.max(Number(active.has('throttle')), pad?.throttle ?? (driving?tilt?.throttle??0:0)),
      brake: Math.max(Number(active.has('brake')), pad?.brake ?? (driving?tilt?.brake??0:0)),
      steer: keySteer || (tilt?.steer ?? pad?.steer ?? 0)
    };
    if (!guide.dialog.open && (phase==='active'||phase==='release')) remainder += dt;
    while (remainder >= 1 / 120) {
      step(1 / 120, input);
      remainder -= 1 / 120;
    }
    car.position.copyFrom(position);
    const next = samples[(lastIndex + 1) % count];
    const prev = samples[(lastIndex + count - 1) % count];
    const facing = Math.cos(yaw - Math.atan2(-normals[lastIndex].z, normals[lastIndex].x));
    const pitch = Math.atan2(next.y - prev.y, 2 * segmentLength) * facing;
    car.rotation.set(-pitch,yaw,0);
    shadow.position.copyFrom(shift(position,normals[lastIndex],.22));
    shadow.position.y += .028;
    shadow.rotation.set(-Math.PI/2-pitch,yaw,0);
    const currentLap = lapStart === null ? null : elapsed - lapStart;
    const data = systems.data;
    const racing=phase==='active'&&!guide.dialog.open;
    if(racing && previousGear!==data.gear && previousGear>0 && data.gear>0) haptics.queue('shift',clamp(speed/42,.4,1),now);
    if(racing && previousDRS!==data.drs) haptics.queue('drs',.8,now);
    previousGear=data.gear; previousDRS=data.drs;
    haptics.update(now,padActuator,racing);
    const wheelAngle=phase==='release'||phase==='ended'||keySteer ? null : tilt?.angle;
    driverView.update(speed, steering, data, currentLap, format,wheelAngle);
    wingHinge.rotation.x = damp(wingHinge.rotation.x, data.drs ? -.65 : 0, 10, dt);
    if(ai && (phase==='active'||phase==='ended')) {
      ai.render();
      standing.textContent='P'+ai.place(progress)+' / '+ai.count;
      raceDistance.textContent='LAP '+clamp(Math.floor(progress/length)+1,1,raceLaps)+' / '+raceLaps;
    }
    raceGear.textContent = phase==='setup' ? 'N' : data.gear || 'N';
    raceEnergy.textContent = 'ERS ' + Math.round(data.battery) + '%';
    raceFlags.textContent = [data.drs ? 'DRS OPEN' : data.eligible ? 'DRS READY' : '', data.limiter ? 'PLS' : '',
      data.boost ? 'OT' : '', data.pit ? 'BOX' : '', data.clutch > .2 ? 'CL' : ''].filter(Boolean).join(' · ') ||
      (data.manual ? 'MANUAL' : 'AUTO')+' · '+tires.temperature+'° / '+tires.wear+'% wear';
    const forwardX = Math.sin(yaw), forwardZ = Math.cos(yaw);
    const offset = cockpit ? -.82 : -6.2;
    camera.position.set(position.x + offset * forwardX, position.y + (cockpit ? 1.125 : 2.8) + offset * Math.sin(pitch), position.z + offset * forwardZ);
    look.set(position.x + 13 * forwardX, position.y + (cockpit ? .52 : .9) + 13 * Math.sin(pitch), position.z + 13 * forwardZ);
    camera.setTarget(look);
    speedOutput.textContent = Math.round(speed * 3.6);
    lapOutput.textContent = format(lapStart === null ? null : elapsed - lapStart);
    bestOutput.textContent = format(best);
    renderMap(position);
    scene.render();
  });
}

load().catch(error => {
  status.textContent = track.name + ' could not load. Check WebGL and refresh to try again.';
  console.error(error);
});
