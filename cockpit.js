export function createCockpit(T, car) {
  const red = new T.MeshPhysicalMaterial({color: '#b90e0a', roughness: .21, clearcoat: 1, clearcoatRoughness: .16});
  const dark = new T.MeshStandardMaterial({color: '#17191d', roughness: .42});
  const weave = document.createElement('canvas');
  weave.width = weave.height = 32;
  const cloth = weave.getContext('2d');
  cloth.fillStyle = '#202328'; cloth.fillRect(0,0,32,32);
  for(let y=0;y<8;y++) for(let x=0;x<8;x++){
    cloth.fillStyle = (x+y)%4 < 2 ? '#383c41' : '#15171b';
    cloth.fillRect(x*4,y*4,4,4);
    cloth.fillStyle='#45474a'; cloth.fillRect(x*4,y*4,4,.7);
  }
  const fiber = new T.CanvasTexture(weave);
  fiber.colorSpace=T.SRGBColorSpace;
  fiber.wrapS=fiber.wrapT=T.RepeatWrapping;
  fiber.repeat.set(6,34);
  const carbon = new T.MeshStandardMaterial({map:fiber,roughness:.47,metalness:.20});
  const rubber = new T.MeshStandardMaterial({color: '#202020', roughness: .96});
  const glove = new T.MeshStandardMaterial({color: '#333638', roughness: .95});
  const cuff = new T.MeshStandardMaterial({color: '#16191d', roughness: .93});

  function add(geometry, material, parent, x = 0, y = 0, z = 0) {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  function tube(parent, points, radius, material) {
    const path = new T.CatmullRomCurve3(points.map(point => new T.Vector3(...point)));
    return add(new T.TubeGeometry(path, 32, radius, 10, false), material, parent);
  }

  function oval(parent, material, x, y, z, sx, sy, sz) {
    const item = add(new T.SphereGeometry(1, 22, 12), material, parent, x, y, z);
    item.scale.set(sx, sy, sz);
    return item;
  }

  function bodyPanel(sections) {
    const points = [], faces = [];
    for (const [z, width, upper, lower] of sections) {
      points.push(-width, lower, z, -width * .91, upper, z,
        width * .91, upper, z, width, lower, z);
    }
    for (let i = 0; i < sections.length - 1; i++) {
      for (let edge = 0; edge < 4; edge++) {
        const a = i * 4 + edge, b = i * 4 + (edge + 1) % 4;
        faces.push(a, b, a + 4, b, b + 4, a + 4);
      }
    }
    const shape = new T.BufferGeometry();
    shape.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    shape.setIndex(faces);
    shape.computeVertexNormals();
    const finish = red.clone();
    finish.side = T.DoubleSide;
    return add(shape, finish, car);
  }

  bodyPanel([[-2.06,.34,.65,.24],[-1.62,.64,.71,.22],[-.72,.71,.69,.22],
    [.14,.57,.70,.24],[.57,.44,.65,.25],[1.1,.24,.57,.26],
    [1.65,.16,.46,.24],[2.17,.105,.35,.23],[2.43,.09,.32,.23]]);

  const halo = [
    [-.52,.91,-.8],[-.56,1.25,-.44],[-.49,1.36,.16],
    [-.32,1.37,.62],[0,1.32,.96],[.32,1.37,.62],
    [.49,1.36,.16],[.56,1.25,-.44],[.52,.91,-.8]
  ];
  tube(car, halo, .052, carbon);
  tube(car, [[0,1.33,.96],[0,1.15,1.12],[0,.70,1.35],[0,.56,1.45]], .037, carbon);

  for (const side of [-1, 1]) {
    tube(car, [[side*.43,.67,.37],[side*.63,.83,.46],[side*.79,.84,.49]], .021, dark);
    oval(car, red, side*.79,.85,.47,.126,.043,.075);
    const mirror = add(new T.PlaneGeometry(.19,.059), new T.MeshPhysicalMaterial({
      color: '#7d929e', metalness: .58, roughness: .2, side: T.DoubleSide
    }), car, side*.79,.854,.411);
    mirror.rotation.y = side * .26;
    tube(car, [[side*.32,.38,1.01],[side*.76,.32,1.35]], .022, dark);
    tube(car, [[side*.25,.58,1.12],[side*.76,.38,1.31]], .016, dark);
  }

  const wheel = new T.Group();
  wheel.position.set(0,.84,-.03);
  car.add(wheel);
  const face = new T.Shape();
  face.moveTo(-.20,.077);
  face.quadraticCurveTo(-.15,.112,-.095,.106);
  face.lineTo(.095,.106);
  face.quadraticCurveTo(.15,.112,.20,.077);
  face.lineTo(.164,-.071);
  face.quadraticCurveTo(.12,-.112,0,-.104);
  face.quadraticCurveTo(-.12,-.112,-.164,-.071);
  face.closePath();
  add(new T.ExtrudeGeometry(face,{depth:.021,bevelEnabled:true,bevelThickness:.006,bevelSize:.005,bevelSegments:2}), dark, wheel,0,0,-.01);

  const screen = document.createElement('canvas');
  screen.width = 512;
  screen.height = 240;
  const ctx = screen.getContext('2d');
  const texture = new T.CanvasTexture(screen);
  texture.colorSpace = T.SRGBColorSpace;
  const display = add(new T.PlaneGeometry(.19,.089), new T.MeshBasicMaterial({map:texture}), wheel,0,.029,-.017);
  display.rotation.y = Math.PI;
  const leds = [];
  for (let i = 0; i < 11; i++) {
    leds.push(oval(wheel,new T.MeshBasicMaterial({color:'#262d2a'}),-.086+i*.0172,.087,-.021,.005,.004,.003));
  }

  for (const side of [-1,1]) {
    tube(wheel, [[side*.155,.086,.006],[side*.202,.067,0],[side*.208,-.006,-.006],
      [side*.177,-.061,0],[side*.146,-.083,.009]], .024, rubber);
    for (let i=0;i<4;i++) {
      const button = oval(wheel,new T.MeshStandardMaterial({color:['#ce231c','#3184b8','#e5bf36','#57a666'][i]}),
        side*(.122+i%2*.026), .059-Math.floor(i/2)*.034,-.018,.009,.009,.006);
      button.rotation.z = side * .07;
    }
    for (let i=0;i<2;i++) {
      oval(wheel,dark,side*(.055+i*.065),-.065,-.027,.020,.020,.009);
      oval(wheel,new T.MeshStandardMaterial({color:i ? '#d1a63e':'#ab2a22'}),
        side*(.055+i*.065),-.065,-.035,.014,.014,.005);
    }

    const hand = oval(wheel, glove, side*.205,-.022,-.025,.033,.073,.039);
    hand.rotation.z = side * .27;
    for (let finger=0;finger<3;finger++) {
      const pad = oval(wheel,glove,side*(.181+finger*.007),.030-finger*.020,-.045,
        .023,.009,.014);
      pad.rotation.z = side * .33;
    }
    oval(wheel,rubber,side*.215,-.044,-.055,.018,.023,.004);
    oval(wheel,cuff,side*.240,-.092,-.012,.042,.037,.045);
    tube(wheel, [[side*.242,-.101,-.014],[side*.275,-.161,-.095],
      [side*.30,-.255,-.20]],.042,cuff);
  }

  let lastSpeed = -1;
  function update(speed, steering) {
    wheel.rotation.z = steering * .68;
    const kph = Math.round(speed * 3.6);
    if (kph === lastSpeed) return;
    lastSpeed = kph;
    const shifts = [90,129,162,196,228,263,298];
    const gear = 1 + shifts.filter(at => kph >= at).length;
    const floor = shifts[gear-2] ?? 0;
    const ceiling = shifts[gear-1] ?? 338;
    const rpm = T.MathUtils.clamp((kph-floor)/(ceiling-floor),0,1);
    ctx.fillStyle='#101b1e';
    ctx.fillRect(0,0,512,240);
    ctx.fillStyle='#9cb1b5';
    ctx.font='24px monospace';
    ctx.fillText('GEAR',34,42);
    ctx.fillText('KM/H',311,42);
    ctx.fillStyle='#f4f7f7';
    ctx.font='bold 97px monospace';
    ctx.fillText(String(gear),44,148);
    ctx.font='bold 76px monospace';
    ctx.fillText(String(kph).padStart(3,'0'),299,142);
    ctx.fillStyle='#2c3437';
    ctx.fillRect(32,177,448,27);
    ctx.fillStyle='#5fc88f';
    ctx.fillRect(32,177,448*rpm,27);
    texture.needsUpdate=true;
    leds.forEach((led,index)=>led.material.color.set(index / leds.length < rpm
      ? index < 5 ? '#4cff85' : index < 8 ? '#ffd047' : '#ff3b32'
      : '#262d2a'));
  }
  return {update};
}
