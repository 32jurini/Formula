export function createRaceScene(B, canvas) {
  const engine = new B.Engine(canvas, true, {stencil:false, preserveDrawingBuffer:false});
  engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 1.6));
  const scene = new B.Scene(engine);
  scene.useRightHandedSystem = true;
  scene.clearColor = new B.Color4(.61,.74,.85,1);
  scene.fogMode = B.Scene.FOGMODE_EXP2;
  scene.fogDensity = .00078;
  scene.imageProcessingConfiguration.contrast = 1.12;
  scene.fogColor = B.Color3.FromHexString('#aabed1');
  const camera = new B.FreeCamera('race-camera',new B.Vector3(),scene);
  camera.fov = 58*Math.PI/180;
  camera.minZ = .055;
  camera.maxZ = 2230;
  const ambient = new B.HemisphericLight('sky-light',B.Vector3.Up(),scene);
  ambient.intensity = .88;
  ambient.groundColor = B.Color3.FromHexString('#69685c');
  const sun = new B.DirectionalLight('sunlight',new B.Vector3(.45,-.8,-.18),scene);
  sun.diffuse = B.Color3.FromHexString('#fff4df');
  sun.intensity = 1.45;

  function material(name, color='#ffffff', {gloss=0, map=null, flat=false, alpha=false}={}) {
    const result = new B.StandardMaterial(name,scene);
    result.diffuseColor=B.Color3.FromHexString(color.length===4?'#'+Array.from(color.slice(1),x=>x+x).join(''):color);
    result.backFaceCulling=false;
    result.specularColor=new B.Color3(gloss,gloss,gloss);
    result.specularPower=22+gloss*95;
    result.disableLighting=flat;
    if(flat) result.emissiveColor=result.diffuseColor.clone();
    if(map) {
      result.diffuseTexture=map;
      if(alpha) {map.hasAlpha=true; result.useAlphaFromDiffuseTexture=true;}
    }
    return result;
  }

  function texture(name, source, repeat=1) {
    const result=new B.DynamicTexture(name,source,scene,true);
    result.uScale=result.vScale=repeat;
    result.anisotropicFilteringLevel=Math.min(8,engine.getCaps().maxAnisotropy || 1);
    result.update(true);
    return result;
  }

  function place(mesh, finish, parent=null, x=0, y=0, z=0) {
    mesh.material=finish;
    mesh.parent=parent;
    mesh.position.set(x,y,z);
    mesh.isPickable=false;
    return mesh;
  }

  function box(name,w,h,d,finish,parent,x,y,z) {
    return place(B.MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene),finish,parent,x,y,z);
  }
  function oval(name,sx,sy,sz,finish,parent,x,y,z) {
    return place(B.MeshBuilder.CreateSphere(name,{diameterX:sx*2,diameterY:sy*2,diameterZ:sz*2,segments:12},scene),finish,parent,x,y,z);
  }
  function panel(name,w,h,finish,parent,x,y,z) {
    return place(B.MeshBuilder.CreatePlane(name,{width:w,height:h},scene),finish,parent,x,y,z);
  }
  function cylinder(name,top,bottom,length,finish,parent,x,y,z,segments=20) {
    return place(B.MeshBuilder.CreateCylinder(name,{diameterTop:top*2,diameterBottom:bottom*2,height:length,tessellation:segments},scene),finish,parent,x,y,z);
  }
  function tube(name,points,radius,finish,parent,radiusFunction) {
    const path=B.Curve3.CreateCatmullRomSpline(points.map(point=>new B.Vector3(...point)),4).getPoints();
    return place(B.MeshBuilder.CreateTube(name,{path,radius,radiusFunction,tessellation:10,cap:B.Mesh.CAP_ALL},scene),finish,parent);
  }
  function vertexMesh(name, positions, indices, uv, finish, parent=null) {
    const mesh=new B.Mesh(name,scene);
    const data=new B.VertexData();
    const normals=[];
    B.VertexData.ComputeNormals(positions,indices,normals,{useRightHandedSystem:true});
    Object.assign(data,{positions,indices,normals});
    if(uv) data.uvs=uv;
    data.applyToMesh(mesh);
    return place(mesh,finish,parent);
  }
  function instances(mesh, transforms, colors) {
    if (!transforms.length) { mesh.dispose(); return; }
    const matrices = new Float32Array(transforms.length*16);
    transforms.forEach(([pos,rot,scale],i)=>{
      B.Matrix.Compose(scale,B.Quaternion.FromEulerAngles(rot.x,rot.y,rot.z),pos).copyToArray(matrices,i*16);
    });
    mesh.thinInstanceSetBuffer('matrix',matrices,16,true);
    if(colors) {
      const values=new Float32Array(colors.length*4);
      colors.forEach((hex,i)=>{
        const c=B.Color3.FromHexString(hex);
        values.set([c.r,c.g,c.b,1],i*4);
      });
      mesh.thinInstanceSetBuffer('color',values,4,true);
    }
  }
  const node = name=>new B.TransformNode(name,scene);
  return {B,engine,scene,camera, material,texture,place,box,oval,panel,cylinder,tube,vertexMesh,instances,node};
}

export function shift(point, direction, distance) {
  return point.add(direction.scale(distance));
}

export const clamp=(value,low,high)=>Math.max(low,Math.min(high,value));
export const damp=(current,destination,strength,dt)=>destination+(current-destination)*Math.exp(-strength*dt);
