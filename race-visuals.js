const profiles = {
  spa: [[0,18],[.04,3],[.077,0],[.12,34],[.23,49],[.38,39],[.52,15],[.64,6],[.74,16],[.88,25],[1,18]],
  suzuka: [[0,9],[.14,5],[.28,22],[.39,15],[.50,30],[.65,24],[.80,22],[.88,14],[1,9]],
  austin: [[0,4],[.075,34],[.11,25],[.33,12],[.48,25],[.64,4],[.82,12],[1,4]],
  'red-bull-ring': [[0,1],[.12,22],[.30,61],[.41,57],[.57,44],[.75,23],[.9,12],[1,1]],
  monaco: [[0,3],[.06,5],[.23,32],[.33,38],[.46,13],[.55,5],[.67,3],[1,3]],
  interlagos: [[0,21],[.15,4],[.35,15],[.45,24],[.66,10],[.81,11],[1,21]]
};

export function heightAt(id, fraction) {
  const profile = profiles[id];
  if (!profile) return 0;
  const end = profile.findIndex(([x]) => x >= fraction);
  if (end <= 0) return profile[0][1];
  const [x0,y0] = profile[end-1];
  const [x1,y1] = profile[end];
  const blend = .5 - .5 * Math.cos(Math.PI * (fraction-x0)/(x1-x0));
  return y0 + (y1-y0)*blend;
}

export function addSky(T, scene) {
  const dome = new T.Mesh(new T.SphereGeometry(1850,32,16),new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false,
    vertexShader:`varying vec3 direction; void main(){
      direction=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec3 direction; void main(){
      vec3 ray=normalize(direction);
      float h=max(0.,ray.y);
      vec3 sky=mix(vec3(.59,.75,.88),vec3(.16,.40,.72),pow(h,.55));
      float sun=pow(max(0.,dot(ray,normalize(vec3(-.52,.63,.3)))),48.);
      gl_FragColor=vec4(sky+vec3(.25,.17,.08)*sun,1.);
      #include <colorspace_fragment>
    }`
  }));
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  scene.add(dome);
  return dome;
}

export function surfaceTexture(T, colors, repeat = 1) {
  const tile=document.createElement('canvas');
  tile.width=tile.height=128;
  const ctx=tile.getContext('2d');
  ctx.fillStyle=colors[0];
  ctx.fillRect(0,0,128,128);
  for(let i=0;i<3900;i++){
    ctx.fillStyle=colors[1+i%(colors.length-1)];
    ctx.fillRect(Math.random()*128,Math.random()*128,1+Math.random()*3,1+Math.random()*2);
  }
  const map=new T.CanvasTexture(tile);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.repeat.setScalar(repeat);
  return map;
}

export function trackMap(samples) {
  const canvas=document.querySelector('#track-map');
  const ctx=canvas.getContext('2d');
  const minX=Math.min(...samples.map(v=>v.x)), maxX=Math.max(...samples.map(v=>v.x));
  const minZ=Math.min(...samples.map(v=>v.z)), maxZ=Math.max(...samples.map(v=>v.z));
  const scale = 132/Math.max(maxX-minX,maxZ-minZ);
  const x=v=>80+(v.x-(minX+maxX)/2)*scale;
  const y=v=>80+(v.z-(minZ+maxZ)/2)*scale;
  const map=new Path2D();
  samples.forEach((sample,i)=>map[i?'lineTo':'moveTo'](x(sample),y(sample)));
  return position=>{
    ctx.clearRect(0,0,160,160);
    ctx.lineJoin='round';
    ctx.strokeStyle='#111'; ctx.lineWidth=6; ctx.stroke(map);
    ctx.strokeStyle='#f1f1f1'; ctx.lineWidth=2.2; ctx.stroke(map);
    ctx.fillStyle='#ff260e'; ctx.beginPath(); ctx.arc(x(position),y(position),4.2,0,Math.PI*2); ctx.fill();
  };
}
