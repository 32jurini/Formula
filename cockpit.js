import {makeSteeringWheel} from './steering-wheel.js?v=1';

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

  return makeSteeringWheel(T, car, {carbon, rubber, glove, cuff});
}
