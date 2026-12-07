export function createDriverGlove(graphics,wheel,side,cloth,cuff) {
  const {node,tube,oval,material,vertexMesh}=graphics;
  const hand=node(side>0?'left glove':'right glove');
  hand.parent=wheel;
  hand.position.set(side*.239,-.016,-.048);
  const seam=material('glove stitch','#aab2ba');
  const pad=material('knuckle reinforcement','#3b454f',{gloss:.15});
  const insert=material('glove grip','#191d21');

  const positions=[], indices=[];
  const rings=[
    [-.069,.027,.017,.010],[-.051,.035,.024,.002],[-.024,.043,.028,-.002],
    [.006,.040,.025,-.001],[.027,.032,.019,.004],[.039,.024,.012,.008]
  ];
  for(const [y,width,depth,z] of rings){
    for(let i=0;i<12;i++){
      const angle=i*Math.PI/6;
      positions.push(side*(Math.cos(angle)*width+.006),y,z+Math.sin(angle)*depth);
    }
  }
  for(let row=0;row<rings.length-1;row++){
    for(let i=0;i<12;i++){
      const a=row*12+i,b=row*12+(i+1)%12;
      indices.push(a,a+12,b,b,a+12,b+12);
    }
  }
  for(let i=1;i<11;i++) indices.push(0,i,i+1,60,60+i+1,60+i);
  vertexMesh('shaped glove palm',positions,indices,null,cloth,hand);
  oval('cuff gauntlet',.044,.036,.031,cuff,hand,side*.011,-.067,.008);
  tube('gauntlet piping',[[side*.044,-.056,-.008],[side*.033,-.059,-.025],
    [-side*.015,-.058,-.028],[-side*.030,-.057,-.016]],.0026,seam,hand);
  tube('back of hand seam',[[side*.030,-.046,-.018],[side*.017,-.018,-.028],
    [-side*.009,.008,-.028],[-side*.028,.026,-.017]],.0015,seam,hand);

  function makeFinger(i,y,length,radius){
    const finger=node(['index','middle','ring','little'][i]+' knuckle');
    finger.parent=hand;
    finger.position.set(-side*.020,y,.004);
    const end=-side*length;
    tube('proximal finger',[[0,0,0],[end*.43,.002,.007],[end*.61,0,.013]],radius,cloth,finger);
    oval('knuckle pad',radius*1.21,radius*.84,radius*.45,pad,finger,end*.28,.002,-radius*.56);
    const tip=node('distal finger');
    tip.parent=finger;
    tip.position.set(end*.56,0,.012);
    tube('distal finger',[[0,0,0],[end*.22,-.002,.009],
      [end*.38,-.006,.018],[end*.38,-.010,.024]],radius*.70,cloth,tip,
      index=>radius*(.88-.32*index/12));
    oval('finger grip insert',radius*.86,radius*.57,radius*.42,insert,tip,end*.29,-.002,.005);
    return {finger,tip};
  }
  const fingers=[
    makeFinger(0,.033,.060,.012),makeFinger(1,.011,.064,.013),
    makeFinger(2,-.011,.057,.0115),makeFinger(3,-.032,.043,.009)
  ];

  const thumb=node('thumb saddle');
  thumb.parent=hand;
  thumb.position.set(-side*.028,-.030,-.017);
  tube('thumb',[[0,0,0],[-side*.018,.011,-.009],[-side*.029,.028,-.007],
    [-side*.033,.038,.003]],.013,cloth,thumb,index=>.014-.006*index/12);
  oval('thumb grip inset',.010,.014,.004,insert,thumb,-side*.022,.022,-.016);
  const sleeve=tube('driver sleeve',[[side*.262,-.094,-.040],[side*.294,-.175,-.104],
    [side*.319,-.273,-.238]],.045,cuff,wheel);
  return {
    hand,
    pose(amount,control) {
      const paddle=Boolean(control?.paddle);
      thumb.rotation.set(-.42*amount,side*.21*amount,side*(paddle?-.18:.61)*amount);
      fingers.forEach(({finger,tip},i)=>{
        finger.rotation.set(0,side*(.20+i*.039+(paddle && i===0 ? .72*amount : 0)),0);
        tip.rotation.set(.10,side*(.37+(paddle && i===0 ? .65*amount : .12*amount)),0);
      });
      sleeve.rotation.z=side*.08*amount;
    }
  };
}
