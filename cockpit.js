import {makeSteeringWheel} from './steering-wheel.js?v=3';

export function createCockpit(graphics, car) {
  const {material,texture,tube,oval,vertexMesh}=graphics;
  const red = material('body lacquer','#b90e0a',{gloss:.64});
  const dark = material('cockpit hardware','#17191d',{gloss:.26});
  const weave = document.createElement('canvas');
  weave.width = weave.height = 32;
  const cloth = weave.getContext('2d');
  cloth.fillStyle = '#202328'; cloth.fillRect(0,0,32,32);
  for(let y=0;y<8;y++) for(let x=0;x<8;x++){
    cloth.fillStyle = (x+y)%4 < 2 ? '#383c41' : '#15171b';
    cloth.fillRect(x*4,y*4,4,4);
    cloth.fillStyle='#45474a'; cloth.fillRect(x*4,y*4,4,.7);
  }
  const fiber=texture('carbon weave',weave);
  fiber.uScale=6;
  fiber.vScale=34;
  const carbon=material('carbon fiber','#fff',{map:fiber,gloss:.27});
  const rubber=material('rim rubber','#292a2b');
  const glove=material('glove textile','#242a30',{gloss:.11});
  const cuff=material('suit sleeve','#171b22');
  const pipe=(points,radius,finish)=>tube('cockpit structure',points,radius,finish,car);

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
    return vertexMesh('painted chassis',points,faces,null,red,car);
  }

  bodyPanel([[-2.06,.34,.65,.24],[-1.62,.64,.71,.22],[-.72,.71,.69,.22],
    [.14,.57,.70,.24],[.57,.44,.65,.25],[1.1,.24,.57,.26],
    [1.65,.16,.46,.24],[2.17,.105,.35,.23],[2.43,.09,.32,.23]]);

  const halo = [
    [-.52,.91,-.8],[-.56,1.25,-.44],[-.49,1.36,.16],
    [-.32,1.37,.62],[0,1.32,.96],[.32,1.37,.62],
    [.49,1.36,.16],[.56,1.25,-.44],[.52,.91,-.8]
  ];
  pipe(halo, .052, carbon);
  pipe([[0,1.33,.96],[0,1.15,1.12],[0,.70,1.35],[0,.56,1.45]], .037, carbon);

  for (const side of [-1, 1]) {
    pipe([[side*.43,.67,.37],[side*.63,.83,.46],[side*.79,.84,.49]], .021, dark);
    oval("mirror housing",.126,.043,.075,red,car,side*.79,.85,.47);
    const glass=[0,0,0], faces=[];
    for(let i=0;i<24;i++){
      const angle=i*Math.PI/12;
      glass.push(Math.cos(angle)*.086,Math.sin(angle)*.024,0);
      faces.push(0,i+1,1+(i+1)%24);
    }
    const mirror=vertexMesh('rounded mirror glass',glass,faces,null,
      material('mirror surface','#7d929e',{gloss:.74}),car);
    mirror.position.set(side*.79,.854,.412);
    mirror.rotation.y=side*.26;
    pipe([[side*.32,.38,1.01],[side*.76,.32,1.35]], .022, dark);
    pipe([[side*.25,.58,1.12],[side*.76,.38,1.31]], .016, dark);
  }

  return makeSteeringWheel(graphics, car, {carbon, rubber, glove, cuff});
}
