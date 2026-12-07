import {createCockpit} from './cockpit.js?v=4';
import {createWheelControls} from './wheel-controls.js?v=1';
import {createZoneLayout, mountWheelHelp} from './wheel-session.js?v=1';
import {addTrackside} from './trackside.js?v=3';

import {addSky, heightAt, surfaceTexture, trackMap} from './race-visuals.js?v=1';

const status = document.querySelector('#status');

const params = new URLSearchParams(location.search);
const mode = params.get('mode');
const isCampaign = mode === 'team' || mode === 'career';
const track = (isCampaign ? null : trackCatalog.find(item => item.id === params.get('track'))) ?? trackCatalog[0];
document.querySelector('#track-name').textContent = track.name;
document.title = track.name + ' Time Trial | FORMULA';
const campaign = mode === 'team' || mode === 'career' ? progression.read(mode) : null;
const campaignRound = campaign && campaign.round < progression.rounds.length
  ? progression.schedule(mode, campaign) : null;
if (campaignRound) {
  document.querySelector('#session-label').textContent =
    campaignRound.round + ' · Win target ' + campaignRound.target + 's · ' + campaign.driver;
  const back = document.querySelector('#session-back');
  back.href = './#' + mode;
  back.textContent = mode === 'team' ? '‹ My Team' : '‹ Driver Career';
}

async function load() {
  const [THREE, response] = await Promise.all([
    import('https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js'),
    fetch('./tracks/' + track.id + '.geojson')
  ]);
  if (!response.ok) throw Error('Circuit data unavailable');
  const data = await response.json();
  run(THREE, data.features[0].geometry.coordinates);
}

function run(T, coordinates) {
  const [lon, lat] = coordinates[0];
  const raw = coordinates.map(([x, z]) => new T.Vector3(
    (x - lon) * 111320 * Math.cos(lat * Math.PI / 180), 0, (lat - z) * 111132
  ));
  if (raw[0].distanceTo(raw.at(-1)) < 1) raw.pop();
  const route = new T.CatmullRomCurve3(raw, true, 'centripetal');
  route.arcLengthDivisions = 4096;
  const samples = route.getSpacedPoints(Math.ceil(route.getLength() / 5));
  const count = samples.length - 1;
  const normals = samples.map((_, i) => {
    const direction = samples[(i + 1) % count].clone().sub(samples[(i + count - 1) % count]).normalize();
    return new T.Vector3(direction.z, 0, -direction.x);
  });
  samples.forEach((point, i) => { point.y = heightAt(track.id, i / count); });
  const renderMap = trackMap(samples);
  const segmentLength = route.getLength() / count;
  const zones = createZoneLayout(normals, segmentLength);

  const renderer = new T.WebGLRenderer({antialias: true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  document.querySelector('#view').append(renderer.domElement);
  const scene = new T.Scene();
  scene.background = new T.Color('#9db8cf');
  scene.fog = new T.FogExp2('#aabed1', .00094);
  const sky = addSky(T, scene);
  const camera = new T.PerspectiveCamera(58, 1, .055, 2230);
  scene.add(new T.HemisphereLight(0xdceaff, 0x666153, 1.5));
  const sunlight = new T.DirectionalLight(0xfff4df, 2.75);
  sunlight.position.set(-220, 350, 80);
  scene.add(sunlight);

  function mesh(geometry, color, parent = scene) {
    const item = new T.Mesh(geometry, new T.MeshStandardMaterial({color, roughness: .92, side: T.DoubleSide}));
    parent.add(item);
    return item;
  }

  const dry = track.setting === 'desert';
  const ground = mesh(new T.PlaneGeometry(8000, 8000), '#fff');
  ground.material.map = surfaceTexture(T, dry ? ['#a18b68','#ac9673','#927c5d'] :
    ['#525d37','#596841','#4b5632','#626940'], 400);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -.22;

  function strip(inner, outer, height, color, falloff = 0) {
    const positions = [];
    const indices = [];
    const uv = [];
    for (let i = 0; i <= count; i++) {
      const edges = [inner, outer].map(edge => typeof edge === 'function' ? edge(i) : edge);
      for (const [side, offset] of edges.entries()) {
        const point = samples[i].clone().addScaledVector(normals[i], offset);
        positions.push(point.x, point.y + height - falloff * side, point.z);
        uv.push(offset * .8, i * 4.5);
      }
      if (i < count) {
        const j = i * 2;
        indices.push(j, j + 2, j + 1, j + 1, j + 2, j + 3);
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geometry.computeVertexNormals();
    return mesh(geometry, color);
  }

  const vergeTexture = surfaceTexture(T, dry ? ['#ab9878','#99876b','#b19d7a'] :
    ['#52663b','#5f7144','#485b33','#626b41']);
  for (const side of [-1, 1]) {
    const verge = strip(side * 10, side * 19, -.085, '#fff', .06);
    verge.material.map = vergeTexture;
    if (track.id !== 'suzuka') {
      const slope = strip(side * 19, side * 64, -.15, '#fff', 0);
      const meshPosition = slope.geometry.attributes.position;
      for (let i=1;i<meshPosition.count;i+=2) meshPosition.setY(i,-.21);
      meshPosition.needsUpdate=true;
      slope.geometry.computeVertexNormals();
      slope.material.map = vergeTexture;
    }
  }

  const road = strip(-7.2, 7.2, 0, '#949496');
  const asphalt = document.createElement('canvas');
  asphalt.width = asphalt.height = 128;
  const surface = asphalt.getContext('2d');
  const grit = surface.createImageData(128, 128);
  for (let i=0;i<grit.data.length;i+=4) {
    const tone=73+Math.random()*42;
    grit.data.set([tone,tone,tone,255],i);
  }
  surface.putImageData(grit,0,0);
  const grain = new T.CanvasTexture(asphalt);
  grain.colorSpace = T.SRGBColorSpace;
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  road.material.map = grain;
  strip(-6.25, -6.1, .018, '#f0eee7');
  strip(6.1, 6.25, .018, '#f0eee7');
  strip(-10, -7.2, -.03, '#666765');
  strip(7.2, 10, -.03, '#666765');
  const pitRoad = strip(7.2, i => 7.2 + zones.pitWidth(i) * 1.29, -.012, '#949496');
  pitRoad.material.map = grain;
  strip(i => 7.2 + Math.max(0,zones.pitWidth(i)*1.29-.13), i => 7.2 + zones.pitWidth(i)*1.29, .014, '#e1e6ed');
  strip(i => zones.signedDistance(i)>10 && zones.signedDistance(i)<28 ? 12.4 : 14.6, 14.6, .019, '#e6e4da');
  strip(-5.45, i => zones.drs(i) ? -5.32 : -5.45, .020, '#56be9d');

  const barrierGeometry = new T.BoxGeometry(.44, .87, segmentLength + .12);
  const barriers = new T.InstancedMesh(barrierGeometry, new T.MeshStandardMaterial({color: '#90989a', roughness: .61}), count * 2);
  const instance = new T.Object3D();
  for (let i = 0; i < count; i++) {
    for (const [side, offset] of [[0, -10], [1, 10]]) {
      instance.position.copy(samples[i]).addScaledVector(normals[i], offset + (side === 1 ? zones.pitWidth(i) : 0));
      instance.position.y += .43;
      instance.rotation.y = Math.atan2(-normals[i].z, normals[i].x);
      instance.updateMatrix();
      barriers.setMatrixAt(i * 2 + side, instance.matrix);
    }
  }
  scene.add(barriers);
  addTrackside(T, scene, samples, normals, track.setting, zones.pitWidth);

  const curbs = new T.InstancedMesh(new T.BoxGeometry(.84, .07, segmentLength), new T.MeshStandardMaterial({color: '#ffffff'}), count);
  let curbCount = 0;
  for (let i = 0; i < count; i++) {
    const before = normals[(i + count - 2) % count];
    const after = normals[(i + 2) % count];
    const turn = before.x * after.z - before.z * after.x;
    if (Math.abs(turn) < .052) continue;
    instance.position.copy(samples[i]).addScaledVector(normals[i], -Math.sign(turn) * 6.65);
    instance.position.y += .028;
    instance.rotation.y = Math.atan2(-normals[i].z, normals[i].x);
    instance.updateMatrix();
    curbs.setMatrixAt(curbCount, instance.matrix);
    curbs.setColorAt(curbCount++, new T.Color(i % 2 ? '#ebedea' : '#e22614'));
  }
  curbs.count = curbCount;
  scene.add(curbs);

  const line = mesh(new T.BoxGeometry(12.3, .027, .26), '#f2f2f2');
  line.rotation.y = Math.atan2(-normals[0].z, normals[0].x);
  line.position.copy(samples[0]);
  line.position.y += .026;

  const shadowTile = document.createElement('canvas');
  shadowTile.width = shadowTile.height = 64;
  const shadowContext = shadowTile.getContext('2d');
  const shadowGradient = shadowContext.createRadialGradient(32, 32, 7, 32, 32, 31);
  shadowGradient.addColorStop(0, '#000b'); shadowGradient.addColorStop(1, '#0000');
  shadowContext.fillStyle = shadowGradient; shadowContext.fillRect(0, 0, 64, 64);
  const shadow = new T.Mesh(new T.PlaneGeometry(2.9, 6.1),new T.MeshBasicMaterial({
    map: new T.CanvasTexture(shadowTile), transparent: true, depthWrite: false
  }));
  scene.add(shadow);

  const car = new T.Group();
  scene.add(car);
  function part(w, h, l, x, y, z, tint) {
    const item = mesh(new T.BoxGeometry(w, h, l), tint, car);
    item.position.set(x, y, z);
    return item;
  }
  part(1.85, .11, .49, 0, .24, 2.28, '#202124');
  part(1.55, .11, .38, 0, .83, -1.96, '#202124');
  const wingHinge = new T.Group();
  car.add(wingHinge);
  wingHinge.position.set(0,.94,-2.015);
  const wingFlap = mesh(new T.BoxGeometry(1.48,.04,.27),'#1e2227',wingHinge);
  wingFlap.position.z=.1;
  part(1.34, .25, 1.8, 0, .32, -.37, '#28282b');
  const driverView = createCockpit(T, car);
  for (const side of [-1, 1]) {
    for (const z of [-1.35, 1.32]) {
      const wheel = mesh(new T.CylinderGeometry(.34, .34, .32, 26), '#151515', car);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(side * .83, .34, z);
    }
  }

  const controlMap = {
    KeyW: 'throttle', ArrowUp: 'throttle', KeyS: 'brake', ArrowDown: 'brake',
    KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right'
  };
  const keys = new Set();
  const touches = new Map();
  const position = new T.Vector3();
  const look = new T.Vector3();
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
    keys.clear(); touches.clear(); systems.releaseAll();
  });
  guide.dialog.addEventListener('close', () => { keys.clear(); touches.clear(); });

  const pointerControls = new Map();
  renderer.domElement.addEventListener('pointerdown', event => {
    if (!cockpit || event.button !== 0) return;
    const id = driverView.pick(event, camera, renderer.domElement);
    if (!id) return;
    pointerControls.set(event.pointerId, id);
    renderer.domElement.setPointerCapture(event.pointerId);
    systems.press(id);
  });
  for (const event of ['pointerup','pointercancel','lostpointercapture']) {
    renderer.domElement.addEventListener(event, pointer => {
      systems.release(pointerControls.get(pointer.pointerId));
      pointerControls.delete(pointer.pointerId);
    });
  }
  function format(seconds) {
    if (seconds === null) return '—';
    const ms = Math.floor(seconds * 1000);
    return Math.floor(ms / 60000) + ':' + ((ms % 60000) / 1000).toFixed(3).padStart(6, '0');
  }

  function reset() {
    lastIndex = count - 4;
    position.copy(samples[lastIndex]);
    yaw = Math.atan2(-normals[lastIndex].z, normals[lastIndex].x);
    speed = steering = 0;
    lapStart = null;
    sector = 0;
    invalid = false;
    systems.reset();
    status.textContent = 'Cross the line to start your lap';
  }
  reset();

  function toggleCamera() {
    cockpit = !cockpit;
    document.querySelector('#camera').textContent = cockpit ? 'Cockpit' : 'Chase';
  }
  document.querySelector('#camera').textContent = 'Cockpit';
  document.querySelector('#camera').addEventListener('click', toggleCamera);
  document.querySelector('#reset').addEventListener('click', reset);
  window.addEventListener('keydown', event => {
    if (event.defaultPrevented || guide.dialog.open || event.ctrlKey || event.metaKey || event.altKey) return;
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
    if (event.code === 'KeyR') reset();
  });
  window.addEventListener('keyup', event => {
    keys.delete(event.code);
    systems.release(guide.bindings.get(event.code));
  });
  window.addEventListener('blur', () => { keys.clear(); touches.clear(); systems.releaseAll(); });
  for (const button of document.querySelectorAll('[data-control]')) {
    button.addEventListener('pointerdown', event => {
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
    return T.MathUtils.lerp(origin.y, neighbor.y, Math.min(1, Math.abs(along)/segmentLength));
  }

  function step(dt, input) {
    elapsed += dt;
    const origin = samples[lastIndex], normal = normals[lastIndex];
    const lateral = (position.x-origin.x)*normal.x + (position.z-origin.z)*normal.z;
    const inPit = lateral > 8.2 && lateral < 7.2 + zones.pitWidth(lastIndex)*1.29;
    const pitPosition = zones.signedDistance(lastIndex);
    const dynamics = systems.update(dt, {
      ...input, speed, lap: lapStart === null ? null : elapsed - lapStart,
      zone: zones.drs(lastIndex), inPit,
      inBox: inPit && lateral > 11.9 && pitPosition > 8 && pitPosition < 31
    });
    const offTrack = !inPit && distanceAlongGround(origin) > 49;
    const power = Math.max(2.6, 13 - .105 * speed) * dynamics.power + dynamics.boost;
    const drag = .23 + speed * speed * (systems.data.drs ? .00074 : .0011) + (offTrack ? 3.4 : 0);
    const cap = systems.data.limiter ? 80/3.6 : 98;
    speed = T.MathUtils.clamp(speed + (input.throttle * power - input.brake * 18 * dynamics.brake - drag) * dt, 0, cap);
    steering = T.MathUtils.damp(steering, input.steer, 7, dt);
    const grip = (offTrack ? 5.4 : 14 + .0028 * speed * speed);
    const yawLimit = grip / Math.max(speed, 1);
    yaw -= T.MathUtils.clamp(steering * speed * .091 * dynamics.rotation, -yawLimit, yawLimit) * dt;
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
    const boundary = 11 + (newSide > 0 ? zones.pitWidth(closest) : 0);
    if (distance > boundary * boundary) {
      const inward = samples[closest].clone().sub(position).setY(0).normalize();
      position.addScaledVector(inward, Math.sqrt(distance) - (boundary - .2));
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
  }

  function resize() {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();
  let last = performance.now(), remainder = 0;
  renderer.setAnimationLoop(now => {
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    const active = new Set([...Array.from(keys, key => controlMap[key]), ...touches.values()]);
    const gamepad = Array.from(navigator.getGamepads?.() ?? []).find(Boolean);
    const axis = gamepad?.axes[0] ?? 0;
    const input = {
      throttle: Math.max(Number(active.has('throttle')), gamepad?.buttons[7]?.value ?? 0),
      brake: Math.max(Number(active.has('brake')), gamepad?.buttons[6]?.value ?? 0),
      steer: Number(active.has('right')) - Number(active.has('left')) || (Math.abs(axis) > .08 ? axis : 0)
    };
    if (!guide.dialog.open) remainder += dt;
    while (remainder >= 1 / 120) {
      step(1 / 120, input);
      remainder -= 1 / 120;
    }
    car.position.copy(position);
    const next = samples[(lastIndex + 1) % count];
    const prev = samples[(lastIndex + count - 1) % count];
    const facing = Math.cos(yaw - Math.atan2(-normals[lastIndex].z, normals[lastIndex].x));
    const pitch = Math.atan2(next.y - prev.y, 2 * segmentLength) * facing;
    car.rotation.set(-pitch, yaw, 0, 'YXZ');
    shadow.position.copy(position).addScaledVector(normals[lastIndex], .22);
    shadow.position.y += .028;
    shadow.quaternion.copy(car.quaternion);
    shadow.rotateX(-Math.PI / 2);
    const currentLap = lapStart === null ? null : elapsed - lapStart;
    const data = systems.data;
    driverView.update(speed, steering, data, currentLap, format);
    wingHinge.rotation.x = T.MathUtils.damp(wingHinge.rotation.x, data.drs ? -.65 : 0, 10, dt);
    raceGear.textContent = data.gear || 'N';
    raceEnergy.textContent = 'ERS ' + Math.round(data.battery) + '%';
    raceFlags.textContent = [data.drs ? 'DRS OPEN' : data.eligible ? 'DRS READY' : '', data.limiter ? 'PLS' : '',
      data.boost ? 'OT' : '', data.pit ? 'BOX' : '', data.clutch > .2 ? 'CL' : ''].filter(Boolean).join(' · ') ||
      (data.manual ? 'MANUAL' : 'AUTO');
    const forwardX = Math.sin(yaw), forwardZ = Math.cos(yaw);
    const offset = cockpit ? -.82 : -6.2;
    camera.position.set(position.x + offset * forwardX, position.y + (cockpit ? 1.125 : 2.8) + offset * Math.sin(pitch), position.z + offset * forwardZ);
    look.set(position.x + 13 * forwardX, position.y + (cockpit ? .94 : .9) + 13 * Math.sin(pitch), position.z + 13 * forwardZ);
    camera.lookAt(look);
    speedOutput.textContent = Math.round(speed * 3.6);
    lapOutput.textContent = format(lapStart === null ? null : elapsed - lapStart);
    bestOutput.textContent = format(best);
    sky.position.copy(camera.position);
    renderMap(position);
    renderer.render(scene, camera);
  });
}

load().catch(error => {
  status.textContent = track.name + ' could not load. Check WebGL and refresh to try again.';
  console.error(error);
});
