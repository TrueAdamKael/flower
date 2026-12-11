import * as THREE from "three";

const sceneElement = document.querySelector("#scene");
const loadingElement = document.querySelector("#loading");
const motionButton = document.querySelector("#motion-toggle");
const toggleIcon = motionButton.querySelector(".toggle-icon");
const toggleLabel = motionButton.querySelector(".toggle-label");

let renderer;
let flower;
let isPaused = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let isDragging = false;
let previousPointerX = 0;
let previousPointerY = 0;
let targetRotation = 0;
let targetTilt = 0;
let frameId = 0;
const clock = new THREE.Clock();

function smoothStep(edge0, edge1, value) {
  const x = THREE.MathUtils.clamp((value-edge0)/(edge1-edge0),0,1);
  return x*x*(3-2*x);
}

function makePetalGeometry() {
  const lengthSteps=42, widthSteps=14, positions=[], colors=[], indices=[];
  const deepRed=new THREE.Color("#690b1d"), ruby=new THREE.Color("#c81732");
  const scarlet=new THREE.Color("#f0444d"), highlight=new THREE.Color("#ff7770");

  for(let i=0;i<=lengthSteps;i++){
    const u=i/lengthSteps;
    const width=Math.pow(Math.sin(Math.PI*u),.72)*(.115+.075*Math.sin(Math.PI*u));
    const curl=smoothStep(.68,1,u);
    const z=1.72*u-.42*curl;
    const y=.035+.35*u+.42*curl+.035*Math.sin(u*Math.PI*3);
    for(let j=0;j<=widthSteps;j++){
      const v=(j/widthSteps)*2-1;
      const wavyEdge=1+.075*Math.sin(u*29+v*2.4)*Math.abs(v);
      const x=v*width*wavyEdge;
      const ridge=(1-Math.abs(v))*.055;
      const edgeDip=Math.pow(Math.abs(v),2)*.025;
      positions.push(x,y+ridge-edgeDip,z);
      const centerGlow=1-Math.min(1,Math.abs(v)*1.3);
      const along=smoothStep(.03,.75,u);
      const color=deepRed.clone().lerp(ruby,along*.78);
      color.lerp(scarlet,centerGlow*.34+curl*.12);
      color.lerp(highlight,Math.pow(centerGlow,5)*.24);
      colors.push(color.r,color.g,color.b);
    }
  }
  for(let i=0;i<lengthSteps;i++) for(let j=0;j<widthSteps;j++){
    const a=i*(widthSteps+1)+j, b=a+widthSteps+1;
    indices.push(a,b,a+1,b,b+1,a+1);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  return geometry;
}

function addPetals(parent) {
  const geometry=makePetalGeometry();
  const material=new THREE.MeshPhysicalMaterial({
    vertexColors:true,side:THREE.DoubleSide,roughness:.34,metalness:.04,
    clearcoat:.8,clearcoatRoughness:.24
  });
  for(let i=0;i<6;i++){
    const petal=new THREE.Mesh(geometry,material);
    petal.rotation.y=(i/6)*Math.PI*2+.12;
    petal.rotation.z=(i%2===0?1:-1)*.025;
    petal.castShadow=true; petal.receiveShadow=true; parent.add(petal);

    const points=[];
    for(let step=0;step<=20;step++){
      const u=step/20, curl=smoothStep(.68,1,u);
      points.push(new THREE.Vector3(0,.095+.35*u+.42*curl,1.72*u-.42*curl));
    }
    const veinCurve=new THREE.CatmullRomCurve3(points);
    const vein=new THREE.Mesh(
      new THREE.TubeGeometry(veinCurve,24,.006,5,false),
      new THREE.MeshBasicMaterial({color:"#ff7775",transparent:true,opacity:.42})
    );
    vein.rotation.copy(petal.rotation); parent.add(vein);
  }
}

function addStamens(parent) {
  const filamentMaterial=new THREE.MeshStandardMaterial({
    color:"#e9a34b",roughness:.36,metalness:.2,emissive:"#6d260b",emissiveIntensity:.12
  });
  const antherMaterial=new THREE.MeshStandardMaterial({
    color:"#ffc46b",roughness:.3,metalness:.12,emissive:"#8b3c10",emissiveIntensity:.18
  });
  for(let i=0;i<12;i++){
    const angle=(i/12)*Math.PI*2+.18, reach=.72+(i%3)*.095;
    const points=[
      new THREE.Vector3(0,.06,0),
      new THREE.Vector3(Math.cos(angle)*.16,.2,Math.sin(angle)*.16),
      new THREE.Vector3(Math.cos(angle)*reach*.72,.62+(i%2)*.07,Math.sin(angle)*reach*.72),
      new THREE.Vector3(Math.cos(angle)*reach,.48+(i%3)*.045,Math.sin(angle)*reach)
    ];
    const curve=new THREE.CatmullRomCurve3(points);
    parent.add(new THREE.Mesh(new THREE.TubeGeometry(curve,24,.012,7,false),filamentMaterial));
    const anther=new THREE.Mesh(new THREE.SphereGeometry(.043,12,10),antherMaterial);
    anther.position.copy(points[3]); anther.scale.set(.72,1.65,.72); parent.add(anther);
  }
  const center=new THREE.Mesh(
    new THREE.SphereGeometry(.12,20,16),
    new THREE.MeshStandardMaterial({color:"#a90f27",roughness:.42})
  );
  center.position.y=.08; parent.add(center);
}

function addStemAndLeaves(parent) {
  const stemMaterial=new THREE.MeshStandardMaterial({color:"#315c3c",roughness:.72,metalness:.02});
  const stem=new THREE.Mesh(new THREE.CylinderGeometry(.045,.075,2.9,16),stemMaterial);
  stem.position.set(0,-1.42,0); stem.castShadow=true; parent.add(stem);
  const leafMaterial=new THREE.MeshStandardMaterial({color:"#426d42",roughness:.58,side:THREE.DoubleSide});
  for(let i=0;i<2;i++){
    const direction=i===0?-1:1;
    const curve=new THREE.CatmullRomCurve3([
      new THREE.Vector3(0,-2.35,0),
      new THREE.Vector3(direction*.22,-2.05,.02),
      new THREE.Vector3(direction*.48,-1.72,.04),
      new THREE.Vector3(direction*.72,-1.3,.02)
    ]);
    parent.add(new THREE.Mesh(new THREE.TubeGeometry(curve,28,.035,8,false),leafMaterial));
  }
}

function createFlower() {
  const group=new THREE.Group();
  group.position.set(.7,2.8,0);
  addPetals(group); addStamens(group); addStemAndLeaves(group);
  return group;
}

function addLights(scene) {
  scene.add(new THREE.HemisphereLight("#ffd6d0","#17080d",1.65));
  const key=new THREE.DirectionalLight("#ffe3d8",3.2);
  key.position.set(-3.5,6,5); key.castShadow=true;
  key.shadow.mapSize.set(1024,1024); scene.add(key);
  const redRim=new THREE.PointLight("#ed243f",34,9,2);
  redRim.position.set(2.8,3.8,-2.6); scene.add(redRim);
  const softFill=new THREE.PointLight("#ffb0a2",16,8,2);
  softFill.position.set(-4,1.5,3); scene.add(softFill);
}

function init() {
  const scene=new THREE.Scene();
  scene.background=new THREE.Color("#090607");
  scene.fog=new THREE.FogExp2("#090607",.045);
  const camera=new THREE.PerspectiveCamera(34,window.innerWidth/window.innerHeight,.1,60);
  camera.position.set(.15,3.9,8.9); camera.lookAt(.35,1.65,0);

  renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:"high-performance"});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.8));
  renderer.setSize(window.innerWidth,window.innerHeight);
  renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.12;
  sceneElement.appendChild(renderer.domElement);
  addLights(scene);

  const floor=new THREE.Mesh(
    new THREE.CircleGeometry(5,64),
    new THREE.MeshStandardMaterial({color:"#10090b",roughness:.94,metalness:0})
  );
  floor.rotation.x=-Math.PI/2; floor.position.y=-.02; floor.receiveShadow=true; scene.add(floor);
  flower=createFlower(); scene.add(flower);

  const fill=new THREE.Mesh(
    new THREE.CircleGeometry(1.7,48),
    new THREE.MeshBasicMaterial({color:"#6f0d20",transparent:true,opacity:.07})
  );
  fill.rotation.x=-Math.PI/2; fill.position.set(.7,.005,0); scene.add(fill);

  const resize=()=>{
    const width=window.innerWidth,height=window.innerHeight;
    camera.aspect=width/height;
    camera.position.z=width<700?10.8:8.9;
    camera.position.x=width<700?.25:.15;
    camera.fov=width<700?39:34;
    camera.updateProjectionMatrix(); renderer.setSize(width,height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,width<700?1.5:1.8));
  };
  window.addEventListener("resize",resize,{passive:true}); resize();

  sceneElement.addEventListener("pointerdown",event=>{
    isDragging=true; previousPointerX=event.clientX; previousPointerY=event.clientY;
    sceneElement.setPointerCapture(event.pointerId);
  });
  sceneElement.addEventListener("pointermove",event=>{
    if(!isDragging)return;
    const dx=event.clientX-previousPointerX,dy=event.clientY-previousPointerY;
    targetRotation+=dx*.006;
    targetTilt=THREE.MathUtils.clamp(targetTilt+dy*.002,-.22,.22);
    previousPointerX=event.clientX; previousPointerY=event.clientY;
  });
  const stopDragging=()=>{isDragging=false;};
  sceneElement.addEventListener("pointerup",stopDragging);
  sceneElement.addEventListener("pointercancel",stopDragging);
  sceneElement.addEventListener("lostpointercapture",stopDragging);

  motionButton.addEventListener("click",()=>{
    isPaused=!isPaused;
    motionButton.setAttribute("aria-pressed",String(isPaused));
    toggleIcon.textContent=isPaused?"▶":"Ⅱ";
    toggleLabel.textContent=isPaused?"RESUME ROTATION":"PAUSE ROTATION";
  });

  const animate=()=>{
    frameId=requestAnimationFrame(animate);
    const delta=Math.min(clock.getDelta(),.04),elapsed=clock.elapsedTime;
    if(!isPaused&&!isDragging)targetRotation+=delta*.12;
    flower.rotation.y+=(targetRotation-flower.rotation.y)*.045;
    flower.rotation.x+=(targetTilt-flower.rotation.x)*.045;
    flower.position.y=2.8+Math.sin(elapsed*.65)*.035;
    renderer.render(scene,camera);
  };
  animate();
  loadingElement.style.opacity="0";
  window.setTimeout(()=>loadingElement.remove(),600);
}

try { init(); }
catch(error) {
  console.error("Could not start the 3D flower:",error);
  loadingElement.textContent="This browser could not start the 3D flower.";
  loadingElement.style.color="#f08a8e";
}
window.addEventListener("pagehide",()=>{
  if(frameId)cancelAnimationFrame(frameId);
  if(renderer)renderer.dispose();
});
