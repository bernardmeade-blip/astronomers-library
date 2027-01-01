import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
const scene=new T.Scene(), camera=new T.PerspectiveCamera(67,1,.035,60), rig=new T.Group(), renderer=new T.WebGLRenderer({antialias:true})
document.body.append(renderer.domElement)
renderer.xr.enabled=true
renderer.xr.setReferenceSpaceType('local-floor')
scene.add(rig);rig.add(camera);rig.position.z=6.9;camera.position.y=1.62
function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()}
onresize=resize;resize()
const pi=Math.PI, tau=pi*2, rnd=Math.random, stone=0xa89989,oak=0x572d20,gold=0xe9ad55,ink=0x231827
const batches=new Map()
function mesh(g,m,x,y,z,parent){
 if(typeof m==='number')m=new T.MeshPhongMaterial({color:m,shininess:18})
 const o=new T.Mesh(g,m);o.position.set(x,y,z)
 if(parent)parent.add(o)
 else{const k=m.map?m:m.color.getHex();if(!batches.has(k))batches.set(k,[m,[]]);batches.get(k)[1].push(o)}
 return o
}
const box=(x,y,z,w,h,d,m,p)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,p)
const ring=(x,y,z,r,t,m,p)=>mesh(new T.TorusGeometry(r,t,6,64),m,x,y,z,p)
function rod(a,b,r,m,p){
 const u=new T.Vector3(...a),v=new T.Vector3(...b),mid=u.clone().lerp(v,.5)
 const obj=mesh(new T.CylinderGeometry(r,r,u.distanceTo(v),10),m,...mid.toArray(),p)
 obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.sub(u).normalize());return obj
}
function paint(draw,lit=false){
 const c=document.createElement('canvas');c.width=c.height=1024;const a=c.getContext('2d');draw(a)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return lit?new T.MeshBasicMaterial({map}):new T.MeshPhongMaterial({map})
}
const windowMat=paint(a=>{
 const g=a.createRadialGradient(512,370,80,512,370,700)
 ;['#ffecac','#578ad4','#193974','#0a102c'].forEach((c,i)=>g.addColorStop([0,.16,.53,1][i],c))
 a.fillStyle=g;a.fillRect(0,0,1024,1024)
 for(let i=0;i<2600;i++){a.fillStyle='rgba(210,232,255,'+rnd()+')';a.fillRect(rnd()*1024,rnd()*1024,2,2)}
 a.translate(512,370);a.strokeStyle='#ffda86';a.lineWidth=3
 for(let r of [98,107,215,227,345,351,465]){a.beginPath();a.arc(0,0,r,0,tau);a.stroke()}
 for(let i=0;i<96;i++){a.rotate(tau/96);a.beginPath();a.moveTo(101,0);a.lineTo(i%2?145:205,0);a.stroke();if(i%8===0){a.beginPath();a.arc(286,0,57,0,tau);a.stroke()}}
 a.fillStyle='#080e2a';a.beginPath();a.arc(0,0,96,0,tau);a.fill()
},true)
const tiles=paint(a=>{
 a.fillStyle='#1a1520';a.fillRect(0,0,1024,1024)
 for(let i=0;i<8;i++)for(let j=0;j<8;j++){a.fillStyle='hsl(242,9%,'+(32+rnd()*12)+'%)';a.fillRect(i*128,j*128,126,126)}
 for(let i=0;i<90000;i++){a.fillStyle='#ffffff0b';a.fillRect(rnd()*1024,rnd()*1024,3,2)}
})
const rug=paint(a=>{
 a.fillStyle='#751d27';a.fillRect(0,0,1024,1024)
 for(let i of [12,24,75,85,105]){a.strokeStyle='#e7ac61';a.lineWidth=6;a.strokeRect(i,i,1024-2*i,1024-2*i)}
 a.translate(512,512);for(let i=0;i<32;i++){a.rotate(pi/16);a.strokeRect(-210,-210,420,420);a.strokeRect(-75,-75,150,150)}
})
box(0,-.11,0,12,.2,16,tiles);box(0,5,8,12,10,.3,oak);box(0,10,0,12,.2,16,ink)
for(let z=-6;z<=6;z+=3)box(0,0,z,3,.012,3,rug)
box(0,.012,0,.026,.01,15,gold)
box(0,5,-8,12,10,.2,stone);box(0,4.65,-7.85,7.6,.1+7.5,.04,windowMat)
for(let i=-4;i<=4;i++)box(i*.95,4.65,-7.8,.07,7.7,.12,ink)
for(let i=0;i<=5;i++)box(0,.85+i*1.52,-7.77,7.8,.08,.11,ink)
for(let s of [-1,1]){
 box(s*6,5,0,.3,10,16,oak)
 box(s*5,4,0,2,.32,16,oak)
 for(let y of [3.8,4.2,5.1])box(s*4,y,0,.12,.09,16,gold)
 for(let z=-7.9;z<8;z+=.32)box(s*4,4.6,z,.048,1,.048,oak)
 for(let z=-8;z<=8;z+=4){
 box(s*5.36,4,z,.54,8,.55,stone)
 for(let y of [.3,3.7,7])box(s*5.36,y,z,.74,.31,.73,gold)
 for(let i=0;i<12;i++){
 const pt=j=>[s*5.36*Math.cos(j*pi/24),7+2.85*Math.sin(j*pi/24),z]
 rod(pt(i),pt(i+1),.19,stone)
 }
 }
 for(let z=-6;z<=6;z+=4)for(let row=0;row<16;row++){
 if(s===1&&z===2&&row<8)continue
 const y=.08+row*.46+(row>=8?.54:0)
 box(s*5.54,y,z,.62,.07,3.75,oak)
 for(let b=-1.68;b<1.68;b+=.124){
 const h=.27+rnd()*.14
 box(s*5.57,y+h/2+.03,z+b,.48,h,.114,[0x315052,0x852d26,0x392339,0x995631,0x533829,0x253457][Math.floor(rnd()*6)])
 box(s*5.32,y+.115,z+b,.02,.024,.105,gold)
 }
 }
}
// Hearth and reading table
box(5.65,1.6,2,.4,3.2,3.6,ink)
for(let z of [.55,3.45])box(5,1.3,z,1,2.6,.58,stone)
for(let y of [.13,2.55,2.87])box(5,y,2,1.45,.26,3.7,y===2.55?gold:stone)
ring(5.4,1.18,2,1.13,.09,gold).rotation.y=pi/2
const fire=new T.PointLight(0xff7b27,18,8);fire.position.set(4,1.1,2);scene.add(fire)
const flames=[]
for(let i=0;i<24;i++){
 let o=mesh(new T.ConeGeometry(.145,.9,6),new T.MeshBasicMaterial({color:i%2?0xff7223:0xffdf78}),4.86+rnd()*.46,.6,1+rnd()*2,scene);flames.push(o)
}
for(let z of [.65,3.35]){
 box(3,.42,z,1,.45,.92,0x812234);box(3,.84,z+Math.sign(z-2)*.4,1,1,.22,0x812234)
 for(let x of [2.56,3.44])box(x,.65,z,.15,.47,.91,oak)
}
rod([3,0,2],[3,.78,2],.14,gold);rod([3,.74,2],[3,.82,2],.64,oak)
rod([3,.82,2],[3,1.3,2],.07,gold)
const orb=new T.Group();scene.add(orb);orb.position.set(3,1.33,2)
for(let i=0;i<5;i++){const r=ring(0,0,0,.45-i*.035,.015,gold,orb);r.rotation.set(i*.63,i*.42,0)}
mesh(new T.SphereGeometry(.12),new T.MeshBasicMaterial({color:0xffcf76}),0,0,0,orb)
const candles=[]
for(let i=0;i<22;i++){
 const c=new T.Group();scene.add(c);c.position.set(3*Math.sin(i*2.4),4,-7+i*.63)
 rod([0,0,0],[0,.32,0],.045,0xffdfa3,c)
 mesh(new T.SphereGeometry(.05,8,6),new T.MeshBasicMaterial({color:0xffc357}),0,.4,0,c).scale.y=1.8
 candles.push(c)
}
box(0,.92,-6,4.6,.14,1.1,oak)
for(let x of [-2,2])box(x,.45,-6,.55,.9,.94,oak)
for(let i=0;i<6;i++)box(-1.45,1+i*.084,-6,.56,.08,.37,i%2?ink:oak).rotation.y=i*.28
for(let i=0;i<3;i++)rod([1.4,1.62,-6],[1.4+.35*Math.sin(i*tau/3),1,-6+.35*Math.cos(i*tau/3)],.034,gold)
rod([.9,1.4,-5.8],[1.95,1.9,-6.2],.11,gold)
for(let s of [-1,1]){
 box(s*3.92,3.1,-7.5,.34,6.2,.47,oak)
 for(let i=0;i<24;i++){
 const arch=j=>[s*3.92*Math.cos(j*pi/48),6+3.45*Math.sin(j*pi/48),-7.5]
 rod(arch(i),arch(i+1),.18,oak)
 }
 for(let y of [.85,6])box(s*3.92,y,-7.5,.6,.18,.66,gold)
}
rod([-3,0,1],[-3,5,1],.1,gold)
for(let i=0;i<26;i++){
 const a=i*.24+pi+.28,y=.16*(i+1)
 const point=(angle,r,h)=>[-3+r*Math.cos(angle),h,1+r*Math.sin(angle)]
 box(...point(a,.64,y),1.24,.13,.33,oak).rotation.y=-a
 rod(point(a,1.19,y),point(a,1.19,y+1),.023,gold)
 rod(point(a,1.19,y+1),point(a+.24,1.19,y+1.16),.045,gold)
}
const glow=paint(a=>{
 const grad=a.createRadialGradient(512,512,0,512,512,512)
 grad.addColorStop(0,'#ffdd91');grad.addColorStop(.18,'#ff913440');grad.addColorStop(1,'#ff922000')
 a.fillStyle=grad;a.fillRect(0,0,1024,1024)
}).map
const halo=new T.SpriteMaterial({map:glow,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
candles.forEach(c=>{const s=new T.Sprite(halo);s.position.y=.4;c.add(s)})
const blaze=new T.Sprite(halo);blaze.position.set(4.6,.84,2);blaze.scale.set(4,3,1);scene.add(blaze)
for(const [m,objects] of batches.values()){
 const gs=objects.map(o=>{o.updateMatrix();return o.geometry.applyMatrix4(o.matrix)})
 scene.add(new T.Mesh(mergeGeometries(gs),m))
}
batches.clear()
scene.add(new T.HemisphereLight(0xffe3cf,0x907a93,.73))
const moon=new T.PointLight(0x79afff,112,18);moon.position.set(0,5,-6);scene.add(moon)
const ray=new T.Raycaster(),floor=new T.Plane(new T.Vector3(0,1,0),0)
let spinning=false
function target(){
 if(ray.ray.intersectsSphere(new T.Sphere(orb.position,.48))&&ray.ray.origin.distanceTo(orb.position)<5)return orb
 const v=ray.ray.intersectPlane(floor,new T.Vector3())
 return v&&Math.hypot(v.x+3,v.z-1)>1.55&&Math.abs(v.x)<4.75&&Math.abs(v.z)<7.25&&!(v.x>2&&v.z>-.1&&v.z<4.1)?v:null
}
function act(v){
 if(v===orb){spinning=!spinning;orb.rotation.y+=.4}
 else if(v){const eye=(renderer.xr.isPresenting?renderer.xr.getCamera():camera).getWorldPosition(new T.Vector3());rig.position.x+=v.x-eye.x;rig.position.z+=v.z-eye.z}
}
const hands=[0,1].map(i=>{
 const c=renderer.xr.getController(i);rig.add(c)
 const line=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3(0,0,-1)]),new T.LineBasicMaterial({color:0xffda85}))
 c.add(line)
 const mark=ring(0,0,0,.18,.016,new T.MeshBasicMaterial({color:0xffda85}),scene);mark.rotation.x=pi/2;mark.visible=false
 function aim(){ray.setFromXRController(c);return target()}
 c.addEventListener('selectstart',()=>act(aim()))
 return ()=>{mark.visible=false;if(!c.visible||!renderer.xr.isPresenting)return
 const v=aim();line.visible=!!v
 if(v){line.scale.z=ray.ray.origin.distanceTo(v===orb?orb.position:v);if(v!==orb){mark.visible=true;mark.position.copy(v);mark.position.y=.03}}}
})
const screen=renderer.domElement
let drag
screen.onpointerdown=e=>{drag=[e.clientX,e.clientY,camera.rotation.y,camera.rotation.x];screen.setPointerCapture(e.pointerId)}
camera.rotation.order='YXZ'
screen.onpointermove=e=>{if(drag){camera.rotation.y=drag[2]-(e.clientX-drag[0])*.004;camera.rotation.x=T.MathUtils.clamp(drag[3]-(e.clientY-drag[1])*.004,-1.4,1.4)}}
screen.onpointerup=e=>{if(drag&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<5){ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera);act(target())}drag=null}
const enter=document.querySelector('button')
navigator.xr?.isSessionSupported('immersive-vr').then(ok=>{if(ok){enter.disabled=false;enter.textContent='Enter VR'}}).catch(()=>{})
enter.onclick=async()=>{try{
 const session=await navigator.xr.requestSession('immersive-vr',{requiredFeatures:['local-floor']})
 session.addEventListener('end',()=>{camera.position.set(0,1.62,0);camera.rotation.set(0,0,0);rig.position.set(0,0,6.9)})
 await renderer.xr.setSession(session)
}catch(e){enter.textContent='Retry VR · '+e.name}}
let last=0
renderer.setAnimationLoop(ms=>{
 const t=ms*.001
 if(spinning)orb.rotation.y+=Math.min(.05,t-last)
 last=t
 flames.forEach((o,i)=>{o.scale.y=.8+.35*Math.sin(i*17+t*9)+.25*Math.cos(t*14+i);o.position.y=.26+.45*o.scale.y})
 fire.intensity=21+2*Math.sin(t*12)+Math.sin(t*21)
 candles.forEach((o,i)=>o.position.y=4+.7*Math.sin(i)+.13*Math.sin(t+i))
 hands.forEach(f=>f());renderer.render(scene,camera)
})
