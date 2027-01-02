import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries,mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
const scene=new T.Scene(), camera=new T.PerspectiveCamera(67,1,.035,60), rig=new T.Group(), renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
document.body.append(renderer.domElement)
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2))
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.08
renderer.xr.enabled=true
renderer.xr.setReferenceSpaceType('local-floor')
scene.add(rig);rig.add(camera);rig.position.z=6.9;camera.position.y=1.62
function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()}
onresize=resize;resize()
const maxAniso=Math.min(8,renderer.capabilities.getMaxAnisotropy()||4)
// Procedural indoor library PMREM environment for realistic brass, iron, wood and leather reflections (zero per-frame cost).
;(function buildLibraryEnvironment(){
 const pmrem=new T.PMREMGenerator(renderer),env=new T.Scene()
 env.background=new T.Color(0x161422)
 const addPanel=(x,y,z,w,h,d,col)=>{
  const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color:col}))
  m.position.set(x,y,z);env.add(m)
 }
 addPanel(0,5,0,14,.2,16,0x221b2c)      // vaulted ceiling ambient
 addPanel(0,-3,0,14,.2,16,0x1d1614)     // warm wood/stone floor bounce
 addPanel(6,1.2,1.5,.2,3.4,4.5,0xff9640)// glowing hearth bounce
 addPanel(0,3,-7.5,7.5,5.5,.2,0x5a89d6) // moonlit storm window
 addPanel(-5.5,2.8,0,.2,5,12,0x5c3c22)  // warm lantern-lit bookcases
 addPanel(5.5,2.8,-4,.2,5,6,0x5c3c22)
 for(const [x,y,z] of [[-4,3.5,-4],[4,3.5,-4],[-4,3.5,4],[4,3.5,5],[0,4.5,1]]){
  addPanel(x,y,z,.55,.55,.55,0xffd78a)  // candle & lantern highlights
 }
 const rt=pmrem.fromScene(env,0.04)
 scene.environment=rt.texture
 pmrem.dispose()
})()
const pi=Math.PI, tau=pi*2, rnd=Math.random, stone=0xa89989,oak=0x572d20,gold=0xe9ad55,ink=0x160f15
const loader=new T.TextureLoader()
function surface(file,repeat,colour,bump,rough=.62,metal=.04){
 const map=loader.load(file+'.jpg')
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=maxAniso
 map.wrapS=map.wrapT=T.MirroredRepeatWrapping
 map.repeat.set(...repeat)
 return new T.MeshStandardMaterial({map,color:colour,bumpMap:map,bumpScale:bump,roughness:rough,metalness:metal,envMapIntensity:.85})
}
const wood=surface('m0',[1,1],0xffffff,.022,.50,.05)
const ashlar=surface('m1',[3,3],0xbdb6ac,.058,.86,.02)
// One atlas for 64 individually tooled spines. Keep the original leather grain.
const bookCanvas=document.createElement('canvas')
bookCanvas.width=bookCanvas.height=2048
const bindingMap=new T.CanvasTexture(bookCanvas)
bindingMap.colorSpace=T.SRGBColorSpace;bindingMap.anisotropy=maxAniso
const spines=new T.MeshPhongMaterial({map:bindingMap,bumpMap:bindingMap,bumpScale:.005,shininess:16})
const titles=['LUNAR ATLAS','STAR LORE','ORBITAL TABLES','THE MERIDIAN','ECLIPSES','NIGHT SKIES','THE AETHER','ASTROLABES','SOLAR WINDS','THE ZODIAC','OPTICS','MAGNETISM','THE TIDES','COMETS','THE CELESTIAL SEA','ALCHEMY','NOVA','ASTROMETRY','THE EQUINOX','VESPERS','SPECTRA','NEBULAE','ASTRONOMIA','THE EPHEMERIS','PHASES','THE ORRERY','SIDEREAL TIME','COSMOGRAPHY','TRANSITS','THE SOUTHERN SKY','AURORAE','OBSERVATIONS']
loader.load('m3.jpg',tex=>{
 const a=bookCanvas.getContext('2d'),im=tex.image
 for(let n=0;n<64;n++){
  a.save();a.translate(128*(n%16),512*Math.floor(n/16))
  a.drawImage(im,(n%9)*im.width/9,im.height*.1,im.width/9,im.height*.87,0,0,128,512)
  a.fillStyle=['#57142088','#0c343c99','#381a1380','#20234e88','#58442788','#072b1e80','#46214488'][n%7];a.fillRect(0,0,128,512)
  const shade=a.createLinearGradient(0,0,128,0)
  ;['#090200e6','#fff1aa33','#00000000','#100500cc'].forEach((c,i)=>shade.addColorStop([0,.21,.6,1][i],c))
  a.fillStyle=shade;a.fillRect(0,0,128,512)
  a.strokeStyle='#d5ae67';a.fillStyle='#fce39f';a.lineWidth=2
  a.strokeRect(13,13,102,486)
  // Gilding, raised cords, different label layouts, and a separate page-edge strip.
  const cord=a.createLinearGradient(0,0,0,12)
  cord.addColorStop(0,'#140700');cord.addColorStop(.3,'#dcb372');cord.addColorStop(.6,'#855125');cord.addColorStop(1,'#140902')
  const variant=n%5
  for(const h of [36,77,361,448]){
   a.save();a.translate(0,h);a.fillStyle=cord;a.fillRect(0,0,128,12);a.restore()
  }
  a.fillStyle=['#170f0ce0','#3a1116e6','#0b2929dc','#0b1527df','#341c10cc'][variant]
  a.fillRect(22,100,84,243)
  a.strokeStyle='#ceaa69';a.strokeRect(22,100,84,243)
  if(variant%2===0)a.strokeRect(28,106,72,231)
  a.fillStyle='#f7d890';a.textAlign='center';a.font='bold 24px Georgia'
  a.fillText(['I','II','III','IV','V','VI','VII','VIII'][n%8],64,430)
  a.save();a.translate(64,219);a.rotate(-pi/2)
  const title=titles[(n*7+Math.floor(n/16))%titles.length]
  a.font=(variant===1?'italic ':'bold ')+(variant===3?21:25)+'px Georgia'
  a.fillText(title,0,7,209)
  a.restore()
  a.font='30px Georgia';a.fillText(['✦','☾','☼','✧','✶'][variant],64,401)
  for(const y of [62,476]){
   a.save();a.translate(64,y);a.beginPath()
   for(let i=0;i<=16;i++){const r=i%2?5:11;a.lineTo(Math.cos(i*pi/8)*r*2,Math.sin(i*pi/8)*r)}
   a.stroke();a.restore()
  }
  for(let j=0;j<440;j++){
   a.fillStyle=j%2?'#fbe3aa27':'#13080155';a.fillRect(128*rnd(),485*rnd(),rnd()*3+1,1)
  }
  for(let y=487;y<512;y++){
   a.fillStyle='hsl(38,39%,'+(52+23*rnd())+'%)';a.fillRect(0,y,128,1)
  }
  a.restore()
 }
 bindingMap.needsUpdate=true;tex.dispose()
})
// A bowed spine with a hinge on each side. Only the outward face carries type.
function shelfBook(x,y,z,w,h,d){
 const lateral=d<w
 const geom=new T.BoxGeometry(w,h,d,lateral?1:4,1,lateral?4:1)
 const pos=geom.attributes.position,normal=geom.attributes.normal
 const outward=lateral?-Math.sign(x):-1
 const book=mesh(geom,spines,x,y,z)

 const uv=book.geometry.attributes.uv,n=Math.floor(rnd()*64)
 for(let i=0;i<uv.count;i++){
  const horizontal=Math.abs(normal.getY(i))>.9
  const front=(lateral?normal.getX(i):normal.getZ(i))*outward>.9
  const u=uv.getX(i)
  const onSpine=outward*(lateral?pos.getX(i):pos.getZ(i))>0
  if(front||(horizontal&&onSpine)){
   const across=.5+(lateral?pos.getZ(i)/d:pos.getX(i)/w)
   const bow=outward*.009*Math.sin(pi*across)
   if(lateral)pos.setX(i,pos.getX(i)+bow)
   else pos.setZ(i,pos.getZ(i)+bow)
  }
  const v=horizontal ? .005+.038*uv.getY(i) : .057+.935*uv.getY(i)
  uv.setXY(i,((n%16)+(front||horizontal ? .012+.976*u : .025+.05*u))/16,(3-Math.floor(n/16)+v)/4)
 }
}
const rug=surface('m2',[1,1],0xd6b090,.014,.92,0)
// The upper glass is the only retained section of the old window illustration.
const weather={time:{value:0},flash:{value:0},strike:{value:.54},shape:{value:new T.Vector4(.06,97,1,.4)}}
const glassArt=loader.load('eclipse.jpg')
glassArt.colorSpace=T.SRGBColorSpace
glassArt.repeat.y=.251
glassArt.offset.y=.749
const windowMat=new T.MeshBasicMaterial({map:glassArt,toneMapped:false})
const rainMat=new T.ShaderMaterial({
 transparent:true,depthWrite:false,uniforms:weather,
 vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 p;uniform float time,flash;
 void main(){
 float lane=floor(p.x*215.);
 float seed=fract(sin(lane*12.33)*3421.);
 float streak=fract(p.y*1.5+seed*7.+time*(.65+seed));
 float rain=smoothstep(.96,1.,streak)*smoothstep(.34,.49,fract(p.x*215.))*step(.45,seed);
 gl_FragColor=vec4(.54,.76,1.,.019+rain*(.38+flash*.28));
 }`
})
const valley=loader.load('valley.jpg')
valley.colorSpace=T.SRGBColorSpace
valley.wrapS=T.MirroredRepeatWrapping
const skyMat=new T.MeshBasicMaterial({map:valley,side:T.BackSide,toneMapped:false})
skyMat.onBeforeCompile=shader=>{
 Object.assign(shader.uniforms,weather)
 shader.vertexShader='varying vec3 skyPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n skyPos=position;')
 shader.fragmentShader='varying vec3 skyPos;uniform float time,flash,strike;uniform vec4 shape;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
 vec3 d=normalize(skyPos);
 vec2 p=vec2(.5+atan(d.x,-d.z)/2.15,.26+asin(d.y)/.96);
 float cloud=smoothstep(.39,.59,p.y);
 vec2 uvSky=p+vec2(.035*sin(.056*time)*cloud,0.);
 vec3 sky=texture2D(map,uvSky).rgb;
 float width=max(.00055,fwidth(p.x)*1.22);
 if(flash>.0001){
  float y=p.y, bend=shape.x;
  float path=strike+bend*(y-.44)+.008*sin(y*shape.y+shape.z)+.003*sin(y*239.+shape.z*3.)+.001*sin(y*571.+shape.z);
  float dist=abs(p.x-path);
  float bolt=(1.-smoothstep(0.,width,dist))*smoothstep(.311,.35,y)*(1.-smoothstep(.53,.63,y));
  float split=.44+.047*sin(shape.z);
  float fork=path+(split-y)*shape.w+.003*sin((split-y)*174.);
  float branch=(1.-smoothstep(0.,width*.82,abs(p.x-fork)))*smoothstep(split-.091,split-.015,y)*step(y,split);
  if(abs(shape.w)>.1)bolt+=.57*branch;
  sky+=flash*vec3(.66,.82,1.)*(bolt*3.+.36*exp(-39.*dist)+sky.b*.6);
 }
 diffuseColor.rgb=sky;
 `)
}
meshOutside()
function meshOutside(){
 const shell=new T.Mesh(new T.SphereGeometry(39,64,40),skyMat)
 shell.position.set(0,2,-8);scene.add(shell)
}
let nextFlash=4+rnd()*4,age=10,elapsed=0
let peak=1,attack=.09,decay=4
function storm(dt){
 elapsed+=dt;age+=dt
 if(elapsed>=nextFlash){
  nextFlash=elapsed+7+9*rnd();age=0
  const previous=weather.strike.value
  let position=.403+.194*rnd()
  if(Math.abs(previous-position)<.023)position+=position>.5?-.064:.064
  weather.strike.value=position
  const fork=rnd()<.55?(rnd()<.5?-1:1)*(.24+.36*rnd()):0
  weather.shape.value.set((rnd()-.5)*.32,58+95*rnd(),tau*rnd(),fork)
  peak=.52+.55*rnd();attack=.06+.09*rnd();decay=3+4*rnd()
 }
 const pulse=lightning&&age<1.6?peak*Math.min(1,age/attack)*Math.exp(-Math.max(0,age-attack)*decay):0
 weather.time.value=elapsed;weather.flash.value=pulse
 moon.intensity=130+430*pulse
 moon.position.x=(weather.strike.value-.5)*30*pulse
}
const brass=new T.MeshStandardMaterial({color:0xd8a358,metalness:.86,roughness:.27,envMapIntensity:1.3})
const leather=new T.MeshStandardMaterial({color:0x662721,metalness:.05,roughness:.44,envMapIntensity:.95})
const swatches=new Map([[oak,wood],[stone,ashlar],[gold,brass]])
const batches=new Map()
let doorCapture=null
function mesh(g,m,x,y,z,parent){
 m=swatches.get(m)||m
 if(typeof m==='number'){const key=m;m=new T.MeshStandardMaterial({color:m,roughness:.62,metalness:.08});swatches.set(key,m)}
 const o=new T.Mesh(g,m);o.position.set(x,y,z)
 if(parent||doorCapture)(parent||doorCapture).add(o)
 else{const k=m;if(!batches.has(k))batches.set(k,[m,[]]);batches.get(k)[1].push(o)}
 return o
}
const box=(x,y,z,w,h,d,m,p)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,p)
const ring=(x,y,z,r,t,m,p)=>mesh(new T.TorusGeometry(r,t,6,64),m,x,y,z,p)
function rod(a,b,r,m,p){
 const u=new T.Vector3(...a),v=new T.Vector3(...b),mid=u.clone().lerp(v,.5)
 const obj=mesh(new T.CylinderGeometry(r,r,u.distanceTo(v),p===undefined&&a[2]<-5&&a[1]<2&&r>.026?24:10),m,...mid.toArray(),p)
 obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.sub(u).normalize());return obj
}
function paint(draw,lit=false){
 const c=document.createElement('canvas');c.width=c.height=1024;const a=c.getContext('2d');draw(a)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=maxAniso
 return lit?new T.MeshBasicMaterial({map}):new T.MeshStandardMaterial({map,roughness:.58,metalness:.06,envMapIntensity:.85})
}
// High-detail inlaid dark slate & warm marble flagstone floor with mortar joints and veining.
const tileRoughCanvas=document.createElement('canvas');tileRoughCanvas.width=tileRoughCanvas.height=512
const tileRoughCtx=tileRoughCanvas.getContext('2d')
tileRoughCtx.fillStyle='#dadada';tileRoughCtx.fillRect(0,0,512,512)
const tiles=paint(a=>{
 a.fillStyle='#131018';a.fillRect(0,0,1024,1024)
 for(let i=0;i<8;i++)for(let j=0;j<8;j++){
  const checker=(i+j)%2===0
  const x=i*128,y=j*128
  const baseL=checker?26+rnd()*6:35+rnd()*7
  const hue=checker?235:32
  const sat=checker?13:14
  a.fillStyle=`hsl(${hue},${sat}%,${baseL}%)`
  a.fillRect(x+3,y+3,122,122)
  // Subtle bevel highlight & shadow
  a.strokeStyle='rgba(255,240,210,0.09)';a.lineWidth=2;a.strokeRect(x+4,y+4,120,120)
  a.strokeStyle='rgba(0,0,0,0.34)';a.strokeRect(x+2,y+2,124,124)
  // Fine stone veining
  a.strokeStyle=checker?'rgba(180,195,220,0.07)':'rgba(255,232,190,0.09)';a.lineWidth=1.4
  for(let v=0;v<3;v++){
   a.beginPath();let vx=x+10+rnd()*108,vy=y+10+rnd()*108;a.moveTo(vx,vy)
   for(let s=0;s<4;s++){vx+=(rnd()-.5)*42;vy+=(rnd()-.5)*42;a.lineTo(Math.max(x+5,Math.min(x+123,vx)),Math.max(y+5,Math.min(y+123,vy)))}
   a.stroke()
  }
  // Worn glossy centre in roughness map, matte mortar edges
  const rg=tileRoughCtx.createRadialGradient(i*64+32,j*64+32,4,i*64+32,j*64+32,34)
  rg.addColorStop(0,checker?'#6e6e6e':'#5e5e5e');rg.addColorStop(1,'#a8a8a8')
  tileRoughCtx.fillStyle=rg;tileRoughCtx.fillRect(i*64+2,j*64+2,60,60)
 }
 for(let i=0;i<60000;i++){a.fillStyle=i%2?'#ffffff0a':'#00000010';a.fillRect(rnd()*1024,rnd()*1024,2,2)}
})
const tileRoughMap=new T.CanvasTexture(tileRoughCanvas);tileRoughMap.anisotropy=maxAniso
tiles.roughness=.78;tiles.roughnessMap=tileRoughMap;tiles.metalness=.08;tiles.envMapIntensity=1.0
// Shared tileable grain maps for polished metal, hide, blackened iron and paper.
function grain(kind){
 const size=256,c=document.createElement('canvas');c.width=c.height=size
 const a=c.getContext('2d'),pixels=a.createImageData(size,size)
 for(let y=0;y<size;y++){
  const stripe=rnd()*16
  for(let x=0;x<size;x++){
   const i=4*(y*size+x),n=rnd()
   const value=kind==='paper'?194+stripe*2+18*Math.sin(y*2.7)+10*n:
    kind==='metal'?212+stripe+21*n+6*Math.sin(x*.15+y*.06):
    158+69*n+12*Math.sin(x*.29)*Math.cos(y*.43)
   pixels.data.set([value,value,value,255],i)
  }
 }
 a.putImageData(pixels,0,0)
 const map=new T.CanvasTexture(c);map.wrapS=map.wrapT=T.RepeatWrapping
 map.colorSpace=T.SRGBColorSpace;map.repeat.set(2,2);map.anisotropy=maxAniso
 return map
}
const patina=grain('metal'),hide=grain('hide'),paper=grain('paper')
function textured(material,map,relief){
 material.map=map;material.bumpMap=map;material.bumpScale=relief
 return material
}
textured(brass,patina,.0022);brass.roughnessMap=patina;brass.color.setHex(0xe2ab5e)
textured(leather,hide,.0032);leather.roughnessMap=hide;leather.color.setHex(0x6d2b23)
textured(tiles,tiles.map,.018)
const parchment=textured(new T.MeshPhongMaterial({color:0xf3dba5,shininess:4}),paper,.0014)
for(const id of [0xb3996a,0xbfa277,0xc29a62,0xb99863,0xe6cd98])swatches.set(id,parchment)
for(const id of [ink,0x211d1e,0x2c1d19,0x36231e,0x251e1b,0x4d1d17,0x132c30,0x33223d,0x631f14,0x243537,0x422518]){
 const isIron=(id===ink||id===0x211d1e)
 swatches.set(id,textured(new T.MeshStandardMaterial({
  color:new T.Color(id).multiplyScalar(isIron?1.35:1.55),
  metalness:isIron?.74:.06,
  roughness:isIron?.48:.62,
  envMapIntensity:isIron?1.15:.85
 }),isIron?patina:hide,.0035))
}
const shade=paint(a=>{
 const g=a.createRadialGradient(512,512,0,512,512,512)
 g.addColorStop(0,'#000000ef');g.addColorStop(.48,'#0000009c');g.addColorStop(1,'#00000000')
 a.fillStyle=g;a.fillRect(0,0,1024,1024)
}).map
const contact=new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false})
for(const [x,z,w,d] of [[3,.65,2,2],[3,3.35,2,2],[3,2,1.6,1.6],[-3,1,4,4],[0,-6,7,2.8],[5,2,4,6],[-5.6,0,4,26],[5.6,0,4,26]]){
 mesh(new T.PlaneGeometry(w,d),contact,x,.022,z,scene).rotation.x=-pi/2
}

box(0,-.11,0,12,.2,16,tiles);for(const side of [-1,1])box(side*3.84,5,8,4.32,10,.3,oak);box(0,6.725,8,3.36,6.55,.3,oak);box(0,10,0,12,.2,16,ink)
// Coffered oak ceiling beams & gilded bosses so looking up in VR reveals architectural structure.
for(let z=-6;z<=6;z+=4){
 box(0,9.78,z,11.4,.28,.34,oak)
 for(const x of [-2.6,0,2.6])mesh(new T.SphereGeometry(.12,10,8),gold,x,9.63,z)
}
for(const x of [-2.6,2.6])box(x,9.84,0,.22,.18,15.6,oak)
for(let z of [-4,0,4])box(0,0,z,3,.012,4,rug)

// Cut an opening through the end wall, with deep stone reveals and real mullions.
for(const s of [-1,1])box(s*4.9,5,-8,2.2,10,.36,stone)
box(0,.425,-8,7.6,.85,.36,stone)
box(0,9.225,-8,7.6,1.55,.36,stone)
box(0,.83,-7.94,7.85,.13,.62,stone)
const upperGlass=mesh(new T.PlaneGeometry(7.6,1.91),windowMat,0,7.495,-7.94,scene)
const glass=mesh(new T.PlaneGeometry(7.6,5.7),rainMat,0,3.7,-7.94,scene)
box(0,6.55,-7.93,7.65,.095,.19,ink)
for(let i=0;i<=7;i++){
 const x=(i/7-.5)*7.6
 rod([x,.85,-7.93],[x,5.72,-7.93],.083,ink)
 for(const y of [1,5.61,5.72])rod([x,y,-7.93],[x,y+.067,-7.93],.112,gold)
 if(i===7)continue
 for(const side of [-1,1])for(let j=0;j<8;j++){
  const pt=k=>[x+3.8/7+side*3.8/7*(1-(k/8)**2),5.7+.86*k/8,-7.93]
  rod(pt(j),pt(j+1),.069,ink)
 }
}
// Nearby towers have separate silhouettes, rooflines and warm slit windows.
const lit=new T.MeshBasicMaterial({color:0xffbd6a})
for(const [x,z,y,r] of [[-5.4,-17,2.75,1.05],[-7.5,-20,2.4,.73],[-4.2,-18,1.3,.5],[6.9,-24,3.1,1.3],[5.3,-23,2,.68],[8.4,-21,2.6,.84]]){
 const masonry=new T.MeshBasicMaterial({color:z<-21?0x35496a:0x263657,map:ashlar.map})
 const roof=new T.MeshBasicMaterial({color:0x142945,map:wood.map})
 rod([x,-15,z],[x,y,z],r,masonry)
 for(const h of [y-.25,y-2.2])rod([x,h,z],[x,h+.13,z],r*1.11,roof)
 mesh(new T.ConeGeometry(r*1.14,r*2.65,10),roof,x,y+r*1.325,z)
 rod([x,y+2*r,z],[x,y+3.12*r,z],.024,roof)
 for(let k=0;k<10;k++)for(let j=0;j<4;j++){
  const a=k*tau/10
  box(x+r*Math.sin(a),y-.94-j*1.79,z+r*Math.cos(a),.105,.43,.05,(k+j*7)%4===0?lit:roof).rotation.y=a
 }
}



for(let s of [-1,1]){
 box(s*6,5,0,.3,10,16,oak)
 box(s*5,4,0,2,.32,16,oak)
 for(const [lo,hi] of s<0?[[-8,-.48],[.72,6.15]]:[[-8,6.15]]){
  for(const y of [3.8,4.2,5.1])box(s*4,y,(lo+hi)/2,.12,.09,hi-lo,gold)
  for(let z=lo;z<hi;z+=.32)box(s*4,4.6,z,.048,1,.048,oak)
  box(s*3.96,5.14,(lo+hi)/2,.18,.055,hi-lo,oak)
 }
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
 for(let b=-1.71;b<1.69;){
 const w=.072+rnd()*.065
 const h=.3+rnd()*.105
 shelfBook(s*(5.54+rnd()*.05),y+h/2+.03,z+b+w/2,.48,h,w)
 b+=w+.004
 


 }
 }
}
// Hearth and reading table
box(5.65,1.6,2,.4,3.2,3.6,ink)
for(let z of [.55,3.45])box(5,1.3,z,1,2.6,.58,stone)
for(let y of [.13,2.55,2.87])box(5,y,2,1.45,.26,3.7,stone)
// Moulded stone opening, firebrick lining, iron basket and glowing coal bed.
const iron=0x211d1e
for(let j=0;j<10;j++)for(let i=0;i<7;i++){
 const z=.82+.37*i+(j%2)*.185
 box(5.386,.374+j*.205,z,.1,.197,.36,[0x2c1d19,0x36231e,0x251e1b][(i+j*j)%3])
}
for(let i=0;i<17;i++){
 const angle=(i+.5)*pi/17
 const key=i===8
 box(4.69,1.22+1.134*Math.sin(angle),2+1.134*Math.cos(angle),key?.71:.6,key?.245:.194,key?.36:.225,stone).rotation.x=-angle
}
for(const r of [1.025,1.245]){
 mesh(new T.TorusGeometry(r,.032,8,48,pi),gold,4.365,1.22,2).rotation.y=-pi/2
 for(const s of [-1,1])rod([4.365,.28,2+s*r],[4.365,1.24,2+s*r],.032,gold)
}
for(const [y,w,d,m] of [[.275,3.84,1.64,iron],[2.47,3.84,1.54,stone],[2.685,3.88,1.62,stone],[3.015,3.94,1.68,oak],[3.08,4,1.72,oak]]){
 box(5,y,2,d,.06,w,m)
}
for(let j=-5;j<=5;j++){
 const z=2+j*.306
 ring(4.26,2.866,z,.108,.013,gold).rotation.y=-pi/2
 bead(4.244,2.866,z,.032)
 for(let k=0;k<4;k++){
  const a=k*pi/4
  rod([4.25,2.866-.096*Math.cos(a),z-.096*Math.sin(a)],[4.25,2.866+.096*Math.cos(a),z+.096*Math.sin(a)],.009,gold)
 }
}
for(let i=0;i<16;i++){
 const z=1.1+i*.12
 rod([5.32,.43,z],[4.67,.43,z],.026,iron)
 rod([4.67,.43,z],[4.57,.63,z],.018,iron)
}
for(const z of [1.1,2.9]){
 rod([4.57,.29,z],[4.57,.84,z],.037,iron)
 bead(4.57,.845,z,.069,gold)
}
for(const y of [.43,.585])rod([4.61,y,1.065],[4.61,y,2.935],.03,iron)
const coal=[0xb42b0c,0xff720d,0x571408].map(color=>new T.MeshBasicMaterial({color}))
for(let i=0;i<70;i++){
 mesh(new T.SphereGeometry(.052+rnd()*.042,6,4),coal[i%3],4.69+rnd()*.53,.349,1.15+rnd()*1.7).scale.y=.52
}
const fire=new T.PointLight(0xff7b27,18,8);fire.position.set(4,1.1,2);scene.add(fire)
const flames=new T.ShaderMaterial({
 uniforms:{clock:{value:0},blue:{value:false}},transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec2 v;uniform float clock;uniform bool blue;
 float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.54);}
 float noise(vec2 p){vec2 f=fract(p);vec2 i=floor(p);p=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),p.x),mix(hash(i+vec2(0,1)),hash(i+1.),p.x),p.y);}
 void main(){vec2 p=v*vec2(12.,4.)-vec2(0.,clock*2.6);
 float n=noise(p)*.6+noise(p*2.2)*.3+noise(p*5.)*.1;
 float f=1.65*n-v.y*1.28-.9*pow(abs(v.x*2.-1.),3.)-.14;
 gl_FragColor=vec4(blue?vec3(.08+f*f,.41+f*.7,1.):vec3(1.,.14+f*.82,.025+f*f*.53),smoothstep(.0,.31,f)*smoothstep(0.,.15,v.y));}`
})
for(let x of [4.86,5.17])mesh(new T.PlaneGeometry(2.2,1.64),flames,x,1.09,2,scene).rotation.y=-pi/2




function cushion(x,y,z,w,h,d){
 const geo=new RoundedBoxGeometry(w,h,d,3,.09)
 mesh(mergeVertices(geo),leather,x,y,z)
}
for(let s of [-1,1]){
 const z=2+s*1.35
 cushion(3,.32,z,1.04,.24,.94)
 cushion(3,.51,z,.85,.19,.84)
 cushion(3,.82,z+s*.39,1.02,1.05,.21)
 // Continuous leather with recessed diamond seams. The button centres use
 // the same depth function as the surface so they intersect the leather.
 const skin=new T.PlaneGeometry(.9,.72,90,72)
 const pos=skin.attributes.position
 function loft(x,y){
  const u=pi*x/.18,v=pi*y/.18
  const puff=Math.abs(Math.sin(u+v)*Math.sin(u-v))
  const rim=Math.min(1,(.45-Math.abs(x))/.062,(.36-Math.abs(y))/.062)
  return -.018+Math.max(0,rim)*(.034+.066*Math.pow(puff,.56))
 }
 for(let i=0;i<pos.count;i++)pos.setZ(i,loft(pos.getX(i),pos.getY(i)))
 skin.computeVertexNormals()
 mesh(skin,leather,3,.94,z+s*.285).rotation.y=s>0?pi:0
 for(let j=-3;j<=3;j++)for(let k=-4;k<=4;k++){
  if((j+k)%2)continue
  const x=k*.09,y=j*.09
  mesh(new T.SphereGeometry(.016,10,8),gold,3+x,.94+y,z+s*(.285-loft(x,y)-.004)).scale.z=.8
 }
 const welt=0x692f21
 for(const sign of [-1,1]){
  rod([2.67,.535,z+sign*.413],[3.33,.535,z+sign*.413],.007,welt)
  rod([3+sign*.411,.535,z-.33],[3+sign*.411,.535,z+.33],.007,welt)
 }
 for(let x of [2.53,3.47]){
  cushion(x,.59,z,.2,.52,.94)
  rod([x,.817,z-.47],[x,.817,z+.47],.118,leather)
  ring(x,.817,z-s*.47,.105,.009,welt)
  for(let t of [-1,1]){
   const foot=z+t*.35
   rod([x,0,foot],[x,.28,foot],.057,oak)
   rod([x,.01,foot],[x,.05,foot],.061,gold)
   bead(x,.15,foot,.075,oak)
  }
  for(let j=0;j<6;j++)bead(x,.455+j*.044,z-s*.47,.011)
  for(let j=0;j<12;j++)bead(x+.081*Math.cos(j*tau/12),.817+.081*Math.sin(j*tau/12),z-s*.47,.009)
 }
}
// Turned walnut pedestal and an engraved compass rose.
function turn(y,h,r1,r2,m){
 mesh(new T.CylinderGeometry(r2,r1,h,48),m,3,y+h/2,2)
}
for(const part of [[0,.055,.38,.38,oak],[.055,.025,.36,.36,gold],[.08,.12,.34,.122,oak],[.2,.34,.12,.082,oak],[.54,.16,.082,.29,oak],[.7,.05,.45,.6,oak],[.75,.067,.64,.64,oak],[.817,.008,.632,.632,gold],[.825,.01,.61,.61,oak],[.835,.038,.19,.15,gold],[.873,.027,.15,.134,ink],[.90,.17,.064,.033,gold]]){
 turn(...part)
}
for(const [y,r] of [[.21,.14],[.25,.134],[.54,.103],[.74,.59],[.77,.647],[.804,.647]]){
 turn(y,.012,r,r,gold)
}
for(const r of [.21,.28,.49,.54,.555])ring(3,.838,2,r,.0035,gold).rotation.x=pi/2
for(let i=0;i<72;i++){
 const a=tau*i/72,pt=(r,t)=>[3+r*Math.cos(t),.839,2+r*Math.sin(t)]
 rod(pt(.536,a),pt(i%3?.52:.49,a),.0027,gold)
 if(i%6===0)for(const s of [-1,1])rod(pt(i%18?.405:.489,a),pt(.213,a+s*.18),.0036,gold)
}
for(const s of [-1,1]){
 const z=2+s*.47
 rod([3,.84,z],[3,1.33,z],.018,gold)
 bead(3,1.33,z,.036)
}
turn(.98,.017,.06,.06,gold)
ring(3,1.33,2,.475,.012,gold).rotation.y=pi/2
const orb=new T.Group();scene.add(orb);orb.position.set(3,1.33,2)
for(let i=0;i<5;i++){const r=ring(0,0,0,.45-i*.035,.015,gold,orb);r.rotation.set(i*.63,i*.42,0)}
mesh(new T.SphereGeometry(.12),new T.MeshBasicMaterial({color:0xffcf76}),0,0,0,orb)
const candles=[]
const wax=new T.MeshBasicMaterial({vertexColors:true})
const wick=new T.MeshBasicMaterial({color:0x352016})
const fireTip=new T.ShaderMaterial({
 vertexShader:`varying float h;void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying float h;void main(){
 vec3 c=mix(vec3(.35,.42,1.),vec3(1.,.98,.72),smoothstep(0.,.29,h));
 gl_FragColor=vec4(mix(c,vec3(1.,.41,.04),smoothstep(.32,1.,h)),1.);
 }`
})
const teardrop=new T.LatheGeometry([[0,0],[.014,.008],[.023,.021],[.024,.041],[.02,.064],[.012,.09],[.007,.111],[.003,.127],[0,.15]].map(v=>new T.Vector2(...v)),12)
const waxBody=new T.LatheGeometry([[0,0],[.042,0],[.046,.008],[.046,.311],[.043,.323],[.038,.325],[.029,.314],[0,.311]].map(v=>new T.Vector2(...v)),16)
// Baked wax shading keeps the nearby moonlight from clipping the surface.
const waxTint=[]
for(let i=0;i<waxBody.attributes.position.count;i++){
 const y=waxBody.attributes.position.getY(i)/.325
 const n=waxBody.attributes.normal
 const c=new T.Color(0xc59863).lerp(new T.Color(0xffe6ab),y**4)
 c.multiplyScalar(.66+.21*n.getX(i)+.10*n.getZ(i)+.22*y)
 waxTint.push(c.r,c.g,c.b)
}
waxBody.setAttribute('color',new T.Float32BufferAttribute(waxTint,3))
const thread=new T.CylinderGeometry(.003,.004,.038,6)
for(let i=0;i<22;i++){
 const c=new T.Group();scene.add(c);c.position.set(3*Math.sin(i*2.4),4,-7+i*.63)
 mesh(waxBody,wax,0,0,0,c)
 mesh(thread,wick,0,.33,0,c)
 c.userData.tip=mesh(teardrop,fireTip,0,.34,0,c)
 candles.push(c)
}
box(0,.92,-6,4.6,.14,1.1,oak)
for(let x of [-2,2])box(x,.45,-6,.55,.9,.94,oak)
// Engraved star atlas and brass instruments on the observing desk.
for(const [x,z,w,d,y] of [[-1.45,-6,1.02,.76,.993],[1.4,-6,1.42,1.04,.993],[-.653,-6.21,.255,.24,1.008],[3,2,.53,.53,.837]]){
 mesh(new T.PlaneGeometry(w,d),contact,x,y,z,scene).rotation.x=-pi/2
}
const atlas=paint(a=>{
 const g=a.createRadialGradient(512,512,0,512,512,690)
 g.addColorStop(0,'#28415a');g.addColorStop(1,'#081522')
 a.fillStyle=g;a.fillRect(0,0,1024,1024)
 a.strokeStyle='#e2be76';a.lineWidth=3
 for(const n of [14,25,48])a.strokeRect(n,n,1024-n*2,1024-n*2)
 a.translate(512,512)
 for(const r of [80,160,240,320,385,400,448]){
  a.lineWidth=r>=385?3:1;a.beginPath();a.arc(0,0,r,0,tau);a.stroke()
 }
 a.font='23px Georgia';a.fillStyle='#ffe6a7';a.textAlign='center'
 for(let j=0;j<144;j++){
  a.rotate(tau/144);a.beginPath();a.moveTo(400,0);a.lineTo(j%6?411:444,0);a.stroke()
  if(j%6===0){a.fillText(j/6+'h',0,-417);a.beginPath();a.moveTo(0,0);a.lineTo(385,0);a.stroke()}
 }
 let seed=73
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let j=0;j<920;j++){
  const r=380*Math.sqrt(rand()),q=tau*rand()
  a.beginPath();a.arc(r*Math.cos(q),r*Math.sin(q),.7+3.3*rand()**4,0,tau);a.fill()
 }
})
box(0,.996,-5.98,1.68,.012,.93,0x18312d)
for(const s of [-1,1]){
 box(0,1.004,-5.98+s*.43,1.61,.004,.006,gold)
 box(s*.804,1.004,-5.98,.006,.004,.86,gold)
 for(let j=0;j<4;j++){
  const y=.126+j*.213
  box(s*2,y,-5.506,.508,.19,.058,oak)
  framePanel(s*2,y,-5.47,.448,.14,.012,ink)
  bead(s*2,y,-5.437,.028)
 }
}
box(0,.96,-5.446,4.55,.009,.009,gold)
box(0,.79,-5.61,3.48,.124,.13,oak)
for(let i=0;i<3;i++)box((i-1)*.34,1.005+i*.002,-5.98,.32,.003,.64,0xc29a62).rotation.y=.09*i
box(-.1,1.016,-5.98,.76,.007,.76,atlas).rotation.y=-.105
// Dividers and ink bottle
for(const s of [-1,1])rod([.44,1.032,-6.18],[.47+s*.124,1.032,-5.82],.009,gold)
bead(.44,1.034,-6.18,.028)
const bottle=0x081c29
for(const [h,r,m] of [[0,.079,bottle],[.068,.062,bottle],[.1,.036,gold]]){
 rod([-.653,1.003+h,-6.21],[-.653,1.003+h+(h===0?.068:.033),-6.21],r,m)
}
rod([-.65,1.12,-6.21],[-.79,1.51,-6.28],.007,gold)
const feather=mesh(new T.SphereGeometry(.05,12,10),0xe8ce9b,-.773,1.455,-6.27)
feather.scale.set(.82,3,.2);feather.rotation.set(-.17,0,.345)
// Brass hourglass and rolled celestial charts on the desk.
for(const y of [1.012,1.258])mesh(new T.CylinderGeometry(.078,.078,.018,16),gold,.66,y,-6.18)
for(let k=0;k<3;k++){
 const a=k*tau/3+.4
 rod([.66+.06*Math.cos(a),1.02,-6.18+.06*Math.sin(a)],[.66+.06*Math.cos(a),1.25,-6.18+.06*Math.sin(a)],.008,gold)
}
mesh(new T.ConeGeometry(.05,.105,14),0xe6cd98,.66,1.072,-6.18)
mesh(new T.ConeGeometry(.042,.085,14),0xe6cd98,.66,1.195,-6.18).rotation.x=pi
for(let k=0;k<2;k++){
 const rz=-5.76-k*.095
 rod([.48,1.022+k*.012,rz],[.88,1.022+k*.012,rz-.04],.028,parchment)
 rod([.67,1.022+k*.012,rz-.019],[.69,1.022+k*.012,rz-.021],.031,gold)
}
 // Raised leather covers, recessed page blocks and ribbed spines.
for(let i=0;i<6;i++){
 const x=-1.45+.025*Math.sin(2*i),y=1.035+i*.09,z=-6+.018*Math.cos(i)
 const w=.65-i*.034,m=[0x4d1d17,0x132c30,0x33223d][i%3]
 box(x,y,z,w-.03,.064,.393,0xbfa277)
 for(const s of [-1,1])box(x,y+s*.038,z,w,.012,.43,m)
 rod([x-w/2,y,z+.196],[x+w/2,y,z+.196],.044,m)
 for(const k of [-.42,-.32,.32,.42])rod([x+w*k,y,z+.196],[x+w*k+.012,y,z+.196],.046,gold)
 box(x,y,z+.241,.19,.049,.005,ink)
 for(const s of [-1,1])box(x,y+.022*s,z+.245,.187,.003,.004,gold)
}
// Tripod with ferrules, pivot and a stepped optical tube.
for(let i=0;i<3;i++){
 const leg=t=>[1.4+.41*t*Math.sin(i*tau/3),1.55-.55*t,-6+.41*t*Math.cos(i*tau/3)]
 rod(leg(0),leg(1),.032,oak)
 for(const k of [0,.58,.93])rod(leg(k),leg(k+.07),.036,gold)
 rod(leg(.58),[1.4,1.21,-6],.011,gold)
}
rod([1.4,1.49,-6],[1.4,1.65,-6],.067,gold)
rod([1.4,1.64,-6.15],[1.4,1.64,-5.85],.059,ink)
bead(1.4,1.64,-5.84,.067)
const axis=t=>[1.4+t,1.64+t*.43,-6-t*.38]
for(const [a,b,r,m] of [[-.76,-.62,.041,ink],[-.65,-.38,.055,gold],[-.4,.34,.088,0x422518],[.32,.62,.11,gold],[.615,.664,.128,ink],[.664,.669,.108,0x184861]]){
 rod(axis(a),axis(b),r,m)
}
for(const t of [-.75,-.68,-.405,-.36,-.06,.052,.25,.31,.58,.625]){
 rod(axis(t),axis(t+.022),t<-.5?.05:t<.26?.099:t>.6?.131:.115,gold)
}
rod([1.15,1.68,-5.91],[1.64,1.89,-6.096],.028,gold)
for(const k of [-.17,.17]){const v=axis(k);rod(v,[v[0],v[1]+.15,v[2]],.017,ink)}
for(let s of [-1,1]){
 box(s*3.92,3.1,-7.5,.34,6.2,.47,oak)
 for(let i=0;i<24;i++){
 const arch=j=>[s*3.92*Math.cos(j*pi/48),6+3.45*Math.sin(j*pi/48),-7.5]
 rod(arch(i),arch(i+1),.18,oak)
 }
 for(let y of [.85,6])box(s*3.92,y,-7.5,.6,.18,.66,gold)
}
const deck=4.16, cx=-2.5, radius=.88, sweep=2.5*pi, count=32
const point=(a,r,y)=>[cx+r*Math.cos(a),y,1-r*Math.sin(a)]
rod([cx,0,1],[cx,5.14,1],.105,gold)
for(let i=0;i<count;i++){
 const a=i*sweep/count,b=(i+1)*sweep/count,y=deck*(i+1)/count
 box(...point((a+b)/2,.68,y-.065),1.2,.13,.32,oak).rotation.y=(a+b)/2
 // Rounded nosing, brass wear strip and turned iron balusters.
 rod(point(a,.16,y-.014),point(a,1.26,y-.014),.019,gold)
 rod(point(a,1.245,y),point(a,1.245,y+1),.021,iron)
 for(const h of [.105,.75,.89])rod(point(a,1.245,y+h),point(a,1.245,y+h+.046),.039,gold)
 bead(...point(a,1.245,y+.82),.055,oak)
 rod(point(a,1.245,y+.18),point(b,1.245,y+.31),.018,gold)
 rod(point(a,1.245,y+1),point(b,1.245,y+1.13),.052,oak)
 rod(point(a,1.245,y+.944),point(b,1.245,y+1.074),.012,gold)
 if(i===0){
  rod(point(a,1.245,0),point(a,1.245,1.19),.071,oak)
  bead(...point(a,1.245,1.216),.103,gold)
 }
 if(i%4===0)rod([cx,y,1],[cx,y+.038,1],.127,gold)
}
// Landing and rear crossover
box(-3.25,4,.12,1.5,.32,1.24,oak)
box(0,4,7,8,.32,1.7,oak)
function rail(x,z,X,Z){
 const n=Math.ceil(Math.hypot(X-x,Z-z)/.28)
 for(let i=0;i<=n;i++)box(x+(X-x)*i/n,4.66,z+(Z-z)*i/n,.055,1,.055,oak)
 for(const h of [4.23,5.15])rod([x,h,z],[X,h,Z],.052,gold)
}
for(const z of [-.48,.72])rail(-4,z,-2.5,z)
rail(-4,6.15,4,6.15)
const ends=[new T.Vector3(-1.62,0,2.55),new T.Vector3(-4.44,deck,.12)]
// Distinctive newel lanterns at the stair entrances double as travel controls.
const lamps=[new T.Vector3(-1.255,1.37,1),new T.Vector3(-3.94,deck+1.26,.72)]
// Each lantern owns its bulb material, switch and (where present) point light.
const fixtures=[],globes=[]
function fixture(x,y,z,light,color,cord=0){
 const bulb=new T.MeshBasicMaterial({color})
 const centre=new T.Vector3(x,y,z)
 const pull=centre.clone()
 if(cord){
  pull.y=cord
  rod([x,y-.24,z],[x,cord,z],.006,gold)
  ring(x,cord,z,.048,.009,gold).rotation.y=Math.abs(x)>4?pi/2:0
  bead(x,cord-.061,z,.024,gold)
 }
 const lampState={centre,pull,bulb,light,color,power:light?.intensity,on:true}
 fixtures.push(lampState)
 if(light){
  const aura=new T.Sprite(halo.clone());aura.position.copy(centre);aura.scale.setScalar(1.1)
  aura.material.opacity=.55;scene.add(aura);lampState.aura=aura
 }
 return bulb
}
function switchLamp(f,announce=true){
 f.on=!f.on
 if(f.aura)f.aura.visible=f.on
 f.bulb.color.setHex(f.on?f.color:0x302920)
 if(f.light)f.light.intensity=f.on?f.power:0
 if(announce)libraryMP?.publish('lamp:'+fixtures.indexOf(f),f.on)
}
function makeGlobe(x,sky){
 const material=paint(a=>{
  a.fillStyle=sky?'#0c2051':'#124352';a.fillRect(0,0,1024,1024)
  let seed=112
  const random=()=>((seed=seed*16807%2147483647)/2147483647)
  if(sky){
   for(let i=0;i<1800;i++){
    a.fillStyle=random()>.5?'#fcdf96':'#bae5ff'
    a.beginPath();a.arc(random()*1024,random()*1024,.6+random()**6*3,0,tau);a.fill()
   }
   for(let j=0;j<12;j++){
    a.strokeStyle='#ffe69e';a.lineWidth=2;a.beginPath()
    for(let i=0;i<7;i++){
     const X=j*85+i*13,Y=500+150*Math.sin(j)+random()*120
     a.lineTo(X,Y);a.fillStyle='#ffe9ad';a.fillRect(X-4,Y-4,8,8)
    }
    a.stroke()
   }
  }else{
   // Fictional archipelago, with contour bands and engraved coastlines.
   for(let i=0;i<38;i++){
    const x=random()*1024,y=100+random()*820,r=8+random()*101
    a.beginPath()
    for(let k=0;k<96;k++){
     const t=k*tau/96,q=r*(.8+.17*Math.sin(5*t+i)+.14*Math.sin(9*t)+random()*.14)
     a.lineTo(x+q*Math.sin(t),y+1.32*q*Math.cos(t))
    }
    a.closePath();a.fillStyle=['#8d6c42','#ba9459','#a78b55'][i%3];a.fill()
    a.strokeStyle='#ecd48b';a.lineWidth=2;a.stroke()
   }
  }
  a.strokeStyle='#eac68199';a.lineWidth=1.6
  for(let k=0;k<24;k++){a.beginPath();a.moveTo(k*1024/24,0);a.lineTo(k*1024/24,1024);a.stroke()}
  for(let k=0;k<12;k++){a.beginPath();a.moveTo(0,k*1024/12);a.lineTo(1024,k*1024/12);a.stroke()}
 })
 material.emissiveMap=material.map;material.emissive.setHex(0xffffff);material.emissiveIntensity=.29
 material.bumpMap=material.map;material.bumpScale=.004
 const ball=mesh(new T.SphereGeometry(.203,40,24),material,x,1.16,7.28,scene)
 ball.rotation.order='ZXY';ball.rotation.z=sky?.32:-.32
 const globe={ball,centre:ball.position,baseRate:sky?.65:-.65,rate:sky?.65:-.65,active:false,lit:false,reversed:false}
 ball.userData.globe=globe;globes.push(globe)
 for(let k=0;k<36;k++){
  const t=k*tau/36,r=k%3?.245:.231
  rod([x+r*Math.cos(t),1.16+r*Math.sin(t),7.28],[x+.255*Math.cos(t),1.16+.255*Math.sin(t),7.28],.003,gold)
 }
}
function globeMask(g){return (g.active?1:0)|(g.lit?2:0)|(g.reversed?4:0)}
function applyGlobe(g,mask){
 g.active=!!(mask&1);g.lit=!!(mask&2);g.reversed=!!(mask&4)
 g.rate=g.reversed?-g.baseRate:g.baseRate
 g.ball.material.emissiveIntensity=g.lit?1.65:.29
}
function setOrbSpin(active,announce=true){
 spinning=active
 if(announce)libraryMP?.publish('orb',spinning)
}
function setHearthBlue(blue,announce=true){
 flames.uniforms.blue.value=blue
 fire.color.setHex(blue?0x35bbff:0xff7b27)
 blaze.material.color.setHex(blue?0x47cfff:0xffffff)
 if(announce)libraryMP?.publish('hearth',blue)
}
function setDrawerOpen(d,open,announce=true){
 d.open=open
 if(announce)libraryMP?.publish('drawer:'+drawers.indexOf(d),d.open)
}
function toggleObject(obj,spell=false){
 if(obj===orb){setOrbSpin(!spinning);return}
 if(obj.bulb){switchLamp(obj);return}
 if(obj.ball){
  if(spell){
   obj.lit=!obj.lit;obj.reversed=!obj.reversed;obj.active=true
   applyGlobe(obj,globeMask(obj))
  }else obj.active=!obj.active
  libraryMP?.publish('globe:'+globes.indexOf(obj),globeMask(obj))
  return
 }
 setDrawerOpen(obj,!obj.open)
}
function nearby(p,spell){
 for(const f of fixtures){
  if(p.distanceTo(f.centre)<(spell?.365:.32)||p.distanceTo(f.pull)<.145)return f
 }
 for(const g of globes)if(p.distanceTo(g.centre)<.289)return g
 return null
}

for(const v of lamps){
 const {x,y,z}=v
 const lanternGlass=fixture(x,y,z,null,0xffdc86)
 rod([x,y-.34,z],[x,y-.12,z],.038,gold)
 rod([x,y-.12,z],[x,y+.12,z],.078,lanternGlass)
 for(const h of [-.14,.12])rod([x,y+h,z],[x,y+h+.025,z],.104,gold)
 mesh(new T.ConeGeometry(.112,.122,8),oak,x,y+.201,z)
 bead(x,y+.27,z,.026)
 for(let j=0;j<6;j++){
  const X=x+.083*Math.sin(j*tau/6),Z=z+.083*Math.cos(j*tau/6)
  rod([X,y-.12,Z],[X,y+.12,Z],.008,iron)
 }
}
const glow=paint(a=>{
 const grad=a.createRadialGradient(512,512,0,512,512,512)
 grad.addColorStop(0,'#ffdd91');grad.addColorStop(.18,'#ff913440');grad.addColorStop(1,'#ff922000')
 a.fillStyle=grad;a.fillRect(0,0,1024,1024)
}).map
const halo=new T.SpriteMaterial({map:glow,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
for(const f of fixtures){
 const aura=new T.Sprite(new T.SpriteMaterial({map:glow,color:0xffc474,transparent:true,opacity:.55,depthWrite:false,blending:T.AdditiveBlending}))
 aura.position.copy(f.centre);aura.scale.setScalar(f.light?1.1:.93);scene.add(aura);f.aura=aura
}

candles.forEach(c=>{const s=new T.Sprite(halo);s.position.y=.397;s.scale.setScalar(.72);c.add(s);c.userData.glow=s})
const blaze=new T.Sprite(halo.clone());blaze.position.set(4.6,.84,2);blaze.scale.set(4,3,1);scene.add(blaze)
// Gallery mouldings, recessed panels and clustered stone shafts
for(let s of [-1,1]){
 for(let z=-8;z<=8;z+=4){
  for(let dz of [-.26,0,.26]){
   const x=s*(dz?5.05:4.96)
   rod([x,0,z+dz],[x,7,z+dz],.135,stone)
   for(let h of [.14,.32,3.55,6.85,7.04])rod([x,h,z+dz],[x,h+.085,z+dz],.19,gold)
  }
  for(let k=0;k<2;k++)for(let i=0;i<16;i++){
   const p=j=>[s*5.36*Math.cos(j*pi/32),7+2.85*Math.sin(j*pi/32),z+(k?1:-1)*.19]
   rod(p(i),p(i+1),.038,gold)
  }
 }
 for(let y of [3.63,3.74,4.07])box(3.96*s,y,0,.18,.055,16,oak)
 for(let z=-7.68;z<5.95;z+=.64){
  if(s<0&&z>-.78&&z<1)continue
  ring(s*4,4.65,z,.273,.018,gold).rotation.y=pi/2
  box(s*4,4.62,z,.079,.95,.078,oak)
 }
 for(let z=-6;z<=6;z+=4){
  if(s===1&&z===2)continue
  const l=new T.PointLight(0xffae60,3.7,4)
  l.position.set(s*4.25,2.9,z);scene.add(l)
  rod([s*4.39,2.55,z],[s*4.39,2.96,z],.086,fixture(s*4.39,2.75,z,l,0xffdf9a,1.55))
  for(let y of [2.5,2.96])rod([s*4.39,y,z],[s*4.39,y+.06,z],.139,gold)
  for(let i=0;i<6;i++){
   const dx=.105*Math.cos(tau*i/6),dz=.105*Math.sin(tau*i/6)
   rod([s*4.39+dx,2.55,z+dz],[s*4.39+dx,2.96,z+dz],.009,iron)
  }
  mesh(new T.ConeGeometry(.146,.147,8),gold,s*4.39,3.083,z)
  bead(s*4.39,3.166,z,.032)
  rod([s*4.39,2.48,z],[s*5.28,2.03,z],.023,gold)
  rod([s*5.32,2.48,z],[s*4.39,2.48,z],.042,gold)
 }
}
for(let z of [.52,3.48])for(let dz of [-.15,.15]){
 rod([4.46,.25,z+dz],[4.46,2.47,z+dz],.13,stone)
 for(let h of [.31,.45,2.16,2.34])rod([4.46,h,z+dz],[4.46,h+.09,z+dz],.175,gold)
}
for(let i=0;i<9;i++)rod([4.75,.51,1.1+i*.18],[5.22,.67,1.43+i*.18],.095,oak)

for(let i=0;i<48;i++){
 const a=i*tau/48
 rod([.42*Math.sin(a),.42*Math.cos(a),0],[.456*Math.sin(a),.456*Math.cos(a),0],.004,gold,orb)
}
// Entrance beneath the crossover. The two leaves share a brass celestial dial.
function bead(x,y,z,r,m=gold){
 mesh(new T.SphereGeometry(r,12,8),m,x,y,z)
}
function framePanel(x,y,z,w,h,b,m){
 for(const s of [-1,1]){
  box(x+s*w/2,y,z,b,h+b,b,m)
  box(x,y+s*h/2,z,w,b,b,m)
 }
}
// Pull-out catalogue drawers with parchment cards and inset pulls.
const drawers=[]
function drawer(x,y){
 const g=new T.Group();scene.add(g);g.position.set(x,y,7.128)
 box(0,0,0,.575,.21,.081,oak,g)
 box(0,.028,-.048,.18,.072,.019,brass,g)
 box(0,.028,-.064,.144,.046,.018,0xceae7c,g)
 mesh(new T.SphereGeometry(.032,10,8),brass,0,-.048,-.081,g)
 box(0,-.084,.18,.54,.025,.31,oak,g)
 for(const s of [-1,1])box(s*.26,-.01,.18,.022,.16,.3,oak,g)
 for(let k=0;k<5;k++)box(0,.007,.067+k*.052,.46,.14,.012,k%2?0xb99863:0xe6cd98,g)
 drawers.push({g,open:false})
}
const aged=surface('m0',[1,2],0x996e56,.009)

const doorLeaves=[],doorDial=new T.Group();
let doorElapsed=-1,doorUnlocked=false;
function compactDoor(group){
 const parts=new Map();
 for(const obj of [...group.children]){
  obj.updateMatrix();const g=obj.geometry.clone().applyMatrix4(obj.matrix);
  if(!parts.has(obj.material))parts.set(obj.material,[]);
  parts.get(obj.material).push(g);group.remove(obj);
 }
 for(const [mat,geos] of parts)group.add(new T.Mesh(mergeGeometries(geos),mat));
}
function finishDoorLeaf(side,leaf){
 compactDoor(leaf);
 for(const obj of leaf.children)obj.position.set(-side*1.55,0,-7.57);
 leaf.position.set(side*1.55,0,7.57);
 scene.add(leaf);doorLeaves.push({side,leaf});
}
for(const side of [-1,1]){
 const leaf=new T.Group();doorCapture=leaf;
 const x=side*.782
 box(x,1.72,7.57,1.54,3.44,.16,oak)
 for(const [h,y] of [[.72,.54],[1.85,2.18]]){
  box(x,y,7.485,1.21,h,.04,aged)
  framePanel(x,y,7.44,1.265,h+.065,.079,oak)
  framePanel(x,y,7.396,1.19,h,.016,gold)
  framePanel(x,y,7.45,1.035,h-.15,.044,oak)
 }
 for(const y of [.22,1.07,3.16]){
  box(side*1.285,y,7.35,.52,.08,.044,ink)
  for(let j=0;j<3;j++)bead(side*(1.1+j*.164),y,7.318,.018)
 }
 box(side*.047,1.71,7.428,.019,3.4,.032,gold)
 box(side*.206,1.31,7.405,.14,.335,.06,ink)
 bead(side*.206,1.39,7.327,.065)
 ring(side*.206,1.28,7.29,.112,.021,gold)
 doorCapture=null;finishDoorLeaf(side,leaf);
 for(const dx of [-.084,.084]){
  const px=side*1.765+dx
  rod([px,0,7.45],[px,3.45,7.45],.113,oak)
  for(const h of [.2,.29,3.15,3.25])rod([px,h,7.45],[px,h+.038,7.45],.134,gold)
 }
 // Tall bookcases with low catalogue drawers and a display shelf.
 const centre=side*3.57
 box(centre,1.85,7.79,3.13,3.7,.085,ink)
 for(const u of [-1.54,0,1.54])box(centre+u,1.84,7.51,.095,3.68,.59,oak)
 for(let row=0;row<6;row++){
  const y=1.46+row*.433
  box(centre,y,7.5,3.15,.065,.63,oak)
  if(row===5)continue
  for(const bay of [-1,1]){
   let u=.075
   while(u<1.4){
    const w=.055+rnd()*.072,h=.26+rnd()*.126
    shelfBook(centre+bay*(u+w/2),y+.034+h/2,7.477+rnd()*.06,w,h,.415)
    
    u+=w+.005
   }
  }
 }
 box(centre,.4,7.49,3.12,.8,.67,aged)
 for(let i=-2;i<=2;i++)for(let j=0;j<3;j++){
  const px=centre+i*.596,y=.18+j*.23
  drawer(px,y)
 }
 box(centre,.8,7.38,3.19,.075,.87,oak)
 const gx=side*2.83
 rod([gx,.84,7.28],[gx,1.07,7.28],.041,gold)
 rod([gx,.84,7.28],[gx,.88,7.28],.16,oak)
 makeGlobe(gx,side<0)
 ring(gx,1.16,7.28,.255,.015,gold)

 ring(gx,1.16,7.28,.211,.009,gold).rotation.x=1.25
 for(let j=0;j<5;j++){
  const bx=side*4.22,y=.879+j*.083
  const w=.59-j*.03,m=[0x631f14,0x243537,oak][j%3]
  box(bx,y,7.27,w-.025,.057,.36,0xb3996a)
  for(const t of [-1,1])box(bx,y+t*.033,7.27,w,.009,.39,m)
  rod([bx-w/2,y,7.094],[bx+w/2,y,7.094],.038,m)
  for(const t of [-.42,-.33,.33,.42])rod([bx+w*t,y,7.094],[bx+w*t+.012,y,7.094],.04,gold)
 }
 // Bracket lanterns flank the doorway.
 const lx=side*1.76
 rod([lx,2.58,7.41],[lx,2.58,7.01],.026,gold)
 const lamp=new T.PointLight(0xffb56c,4,4.6)
 const glowGlass=fixture(lx,2.29,7.01,lamp,0xffe1a2,1.48)
 rod([lx,2.08,7.01],[lx,2.5,7.01],.109,glowGlass)
 for(const y of [2.04,2.5])rod([lx,y,7.01],[lx,y+.049,7.01],.15,gold)
 for(let j=0;j<6;j++){
  const dx=.12*Math.sin(j*pi/3),dz=.12*Math.cos(j*pi/3)
  rod([lx+dx,2.07,7.01+dz],[lx+dx,2.52,7.01+dz],.013,ink)
 }
 lamp.position.set(lx,2.29,6.66);scene.add(lamp)
}
for(const [y,w] of [[3.44,3.92],[3.61,4.05],[3.73,4.18]])box(0,y,7.52,w,.14,.61,oak)
doorCapture=doorDial;
for(const r of [.38,.43,.635,.665])ring(0,2.32,7.323,r,.013,gold)
for(let i=0;i<32;i++){
 const a=tau*i/32,pt=(r,t)=>[r*Math.cos(t),2.32+r*Math.sin(t),7.315]
 rod(pt(.63,a),pt(i%4?.575:.45,a),.01,gold)
 if(i%4===0)for(const k of [-1,1])rod(pt(.37,a),pt(.092,a+k*pi/8),.013,gold)
}
bead(0,2.32,7.307,.088)
doorCapture=null;compactDoor(doorDial);scene.add(doorDial);
// Brass forks on a velvet-lined wand rest, clear of the star atlas.
const rest=new T.Vector3(-.285,1.15,-5.505)
box(-.1,1.016,rest.z,.74,.048,.126,aged)
box(-.1,1.043,rest.z,.72,.009,.119,gold)
box(-.1,1.052,rest.z,.70,.013,.105,0x163b42)
for(const x of [-.286,.075]){
 rod([x,1.055,rest.z],[x,1.118,rest.z],.015,gold)
 ring(x,1.146,rest.z,.032,.005,gold).rotation.y=pi/2
 for(const z of [-.038,.038])bead(x,1.062,rest.z+z,.008)
}
// Recessed stone panelling and gilded quatrefoils below the window.
for(let i=-3;i<=3;i++){
 const x=i*7.6/7
 framePanel(x,.42,-7.79,.98,.61,.062,stone)
 framePanel(x,.42,-7.75,.87,.50,.014,gold)
 for(let j=0;j<4;j++)ring(x+.105*Math.cos(j*pi/2),.42+.105*Math.sin(j*pi/2),-7.725,.106,.013,gold)
 bead(x,.42,-7.706,.041)
}
for(let i=0;i<=7;i++){
 const x=(i/7-.5)*7.6
 for(const y of [1.12,5.49])rod([x,y,-7.94],[x,y+.025,-7.94],.103,gold)
 for(const side of [-1,1]){
  const a=x+side*.09
  rod([a,1.13,-7.94],[a,1.37,-7.94],.012,gold)
  bead(a,1.376,-7.94,.021)
 }
}
// Reuse one instanced mesh per drawer component across both banks.
const drawerParts=drawers[0].g.children.map((part,j)=>{
 const batch=new T.InstancedMesh(part.geometry,part.material,drawers.length)
 batch.frustumCulled=false;scene.add(batch)
 return batch
})
for(const d of drawers){scene.remove(d.g);d.dirty=true}
function slideCards(dt){
 let changed=false
 drawers.forEach((d,i)=>{
  const goal=d.open?6.89:7.128
  if(!d.dirty&&d.g.position.z===goal)return
  const z=d.g.position.z
  d.g.position.z=Math.abs(goal-z)<.001?goal:T.MathUtils.damp(z,goal,13,dt)
  d.dirty=false;changed=true;d.g.updateMatrixWorld(true)
  drawerParts.forEach((batch,j)=>batch.setMatrixAt(i,d.g.children[j].matrixWorld))
 })
 if(changed)drawerParts.forEach(b=>{b.instanceMatrix.needsUpdate=true;b.boundingSphere=null})
}
slideCards(0)
const dialStars=new T.Group();dialStars.position.set(0,2.32,7.24);scene.add(dialStars)
const starlight=new T.MeshBasicMaterial({color:0x8dfaff})
for(let j=0;j<12;j++){
 const a=j*tau/12
 mesh(new T.OctahedronGeometry(j%3?.03:.054),starlight,.615*Math.cos(a),.615*Math.sin(a),0,dialStars)
}
for(const r of [.395,.67])ring(0,0,0,r,.006,starlight,dialStars)
dialStars.visible=false
doorStarsInit();
function doorStarsInit(){
 doorDial.add(dialStars);
 doorLeaves[0].leaf.updateMatrixWorld(true);doorDial.updateMatrixWorld(true);
 doorLeaves[0].leaf.attach(doorDial);
}
function animateDoor(dt){
 if(doorElapsed<0||doorUnlocked)return;
 doorElapsed+=dt;
 const spin=Math.min(1,doorElapsed/3);
 dialStars.rotation.z=tau*spin;
 const p=Math.min(1,Math.max(0,(doorElapsed-3)/2)),ease=p*p*(3-2*p);
 for(const {side,leaf} of doorLeaves)leaf.rotation.y=side*pi*.5*ease;
 if(p>=1)doorUnlocked=true;
}
function doorRoomUpdate(){
 const z=camera.getWorldPosition(new T.Vector3()).z;
 const id=!upper&&!stair&&z>=10.25?'observatory':'library';
 if(document.body.dataset.room!==id){document.body.dataset.room=id;window.dispatchEvent(new CustomEvent('library-room-change',{detail:{roomId:id}}));}
}

function enchant(p,drawer){
 if(drawer){toggleObject(drawer,true);return}
 const item=nearby(p,true)
 if(item){toggleObject(item,true);return}
 if(p.z>7.17&&Math.hypot(p.x,p.y-2.32)<.76){
  if(doorElapsed<0){doorElapsed=0;dialStars.visible=true;libraryMP?.publish('door',true);for(const c of candles)if(!c.visible)c.userData.cooldown=0}
 }
 if(p.x>4.23&&Math.abs(p.z-2)<1.91&&p.y<3.13){
  setHearthBlue(!flames.uniforms.blue.value)
 }
}
function touchAt(p){
 const item=nearby(p,false);if(item)return item
 if(p.distanceTo(orb.position)<.505)return orb
 if(p.z>6.66)for(const d of drawers){
  const v=d.g.position
  if(Math.abs(v.x-p.x)<.245&&Math.abs(v.y-p.y)<.102&&Math.abs(v.z-.07-p.z)<.1)return d
 }
 return null
}

// Passage and circular Observatory with arched brass dome ribs, great refractor and keeper's table.
box(0,-.11,10.05,3.36,.2,4.3,tiles);
for(const side of [-1,1])box(side*1.66,1.73,10.05,.32,3.48,4.3,stone);
box(0,3.55,10.05,3.65,.3,4.3,stone);
// Passage arched stone ribs & brass trim.
for(const pz of [8.5,10.05,11.6]){
 for(const side of [-1,1])rod([side*1.48,0,pz],[side*1.48,3.38,pz],.08,gold);
 box(0,3.38,pz,3.02,.11,.14,oak);
}
mesh(new T.CylinderGeometry(5,5,.2,64),tiles,0,-.11,16);
// Brass compass-rose inlay across the Observatory floor.
for(const r of [1.05,2.25,3.45,4.45])ring(0,.008,16,r,.014,gold).rotation.x=pi/2;
for(let k=0;k<16;k++){
 const a=k*tau/16,r0=k%4===0?.35:2.25,r1=k%2===0?4.45:3.45;
 rod([r0*Math.cos(a),.008,16+r0*Math.sin(a)],[r1*Math.cos(a),.008,16+r1*Math.sin(a)],k%4===0?.012:.007,gold);
}
const dome=new T.MeshStandardMaterial({color:0x132642,side:T.BackSide,emissive:0x0a162c,roughness:.72,metalness:.14});
mesh(new T.SphereGeometry(5,48,24,0,tau,0,pi/2),dome,0,4.25,16);
// Brass cornice ring, 12 arched dome ribs and apex oculus ring.
ring(0,4.24,16,4.82,.075,gold).rotation.x=pi/2;
ring(0,9.12,16,.78,.055,gold).rotation.x=pi/2;
for(let j=0;j<12;j++){
 const a=j*tau/12;
 for(let s=0;s<10;s++){
  const e0=s/10*(pi/2-.16),e1=(s+1)/10*(pi/2-.16);
  const p0=[4.84*Math.cos(e0)*Math.cos(a),4.25+4.84*Math.sin(e0),16+4.84*Math.cos(e0)*Math.sin(a)];
  const p1=[4.84*Math.cos(e1)*Math.cos(a),4.25+4.84*Math.sin(e1),16+4.84*Math.cos(e1)*Math.sin(a)];
  rod(p0,p1,.034,gold);
 }
}
for(let j=0;j<48;j++){
 const a=j*tau/48,x=5*Math.cos(a),z=16+5*Math.sin(a);
 if(z<16&&Math.abs(x)<1.78)continue;
 const wall=box(x,2.12,z,.75,4.25,.28,stone);wall.rotation.y=pi/2-a;
 if(j%4===0){
  rod([x*.95,0,16+(z-16)*.95],[x*.95,4.25,16+(z-16)*.95],.09,gold);
  for(const y of [.22,3.95])rod([x*.95,y,16+(z-16)*.95],[x*.95,y+.12,16+(z-16)*.95],.135,gold);
 }
}
// Four ornamental brass observatory wall sconces (halo-lit, zero extra PointLights for Quest 3).
const obsSconceGlass=new T.MeshBasicMaterial({color:0xffe2a4});
for(const a of [.55,2.55,3.73,5.73]){
 const sx=4.52*Math.cos(a),sz=16+4.52*Math.sin(a);
 rod([sx,2.25,sz],[4.86*Math.cos(a),2.15,16+4.86*Math.sin(a)],.028,gold);
 rod([sx,2.12,sz],[sx,2.46,sz],.078,obsSconceGlass);
 for(const y of [2.09,2.46])rod([sx,y,sz],[sx,y+.04,sz],.11,gold);
 const sAura=new T.Sprite(halo.clone());sAura.position.set(sx,2.29,sz);sAura.scale.setScalar(1.05);sAura.material.opacity=.48;scene.add(sAura);
}
const observatorySky=new T.MeshBasicMaterial({color:0xb8dfff});
for(let j=0;j<112;j++){
 const a=j*2.39996323,h=(j+.5)/112,r=Math.sqrt(1-h*h)*4.94;
 mesh(new T.SphereGeometry(.018+(j%5)*.005,6,4),observatorySky,r*Math.cos(a),4.25+4.94*h,16+r*Math.sin(a));
}
const obsLight=new T.PointLight(0x88afff,43,14);obsLight.position.set(0,5.4,16);scene.add(obsLight);
const passageLight=new T.PointLight(0xffbb77,12,8);passageLight.position.set(0,2.9,9.8);scene.add(passageLight);
// Great Victorian Brass Refractor Telescope on equatorial pier & dais.
mesh(new T.CylinderGeometry(.92,1.02,.12,24),oak,1.6,.06,16.2);
ring(1.6,.122,16.2,.93,.018,gold).rotation.x=pi/2;
mesh(new T.CylinderGeometry(.24,.36,.52,16),ink,1.6,.38,16.2);
mesh(new T.CylinderGeometry(.15,.22,.96,16),oak,1.6,1.08,16.2);
for(const [y,r] of [[.14,.39],[.63,.26],[1.22,.19],[1.54,.17]])mesh(new T.CylinderGeometry(r,r,.045,16),gold,1.6,y,16.2);
for(let j=0;j<3;j++){const a=j*tau/3+.35;rod([1.6+.64*Math.cos(a),.12,16.2+.64*Math.sin(a)],[1.6,1.42,16.2],.042,oak);rod([1.6+.52*Math.cos(a),.38,16.2+.52*Math.sin(a)],[1.6,.38,16.2],.018,gold);}
// Equatorial head, setting circles and counterweight rod.
rod([1.6,1.52,16.2],[1.6,1.82,16.2],.095,gold);
ring(1.6,1.72,16.2,.24,.014,gold).rotation.y=pi/2;
rod([1.34,1.72,16.2],[1.86,1.72,16.2],.042,ink);
rod([1.6,1.72,16.2],[1.14,1.32,16.58],.022,iron);
mesh(new T.CylinderGeometry(.10,.10,.12,14),iron,1.22,1.39,16.51);
// Stepped main brass optical tube, finder scope, focus knobs and Meridian Lens mounting collar.
const telePt=t=>[1.6,1.72+t*.74,16.2-t*.98];
for(const [a,b,r,m] of [[-1.08,-.88,.048,ink],[-.88,-.62,.072,gold],[-.62,.15,.142,brass],[.15,.82,.162,0x422518],[.82,1.06,.176,brass],[1.06,1.15,.192,gold],[1.15,1.17,.158,0x1a5170]]){
 rod(telePt(a),telePt(b),r,m);
}
for(const t of [-.62,-.15,.15,.52,.82,1.04])rod(telePt(t),telePt(t+.03),t<.16?.155:.184,gold);
// Open brass Meridian Lens collar at the front dew shield.
const collar=ring(...telePt(1.09),.205,.014,gold);collar.rotation.x=-.65;
// Parallel finder scope & focus wheel.
const findPt=t=>[1.82,1.90+t*.74,16.2-t*.98];
rod(findPt(-.45),findPt(.48),.032,gold);
for(const t of [-.28,.32])rod(telePt(t),findPt(t),.014,ink);
for(const s of [-1,1])mesh(new T.CylinderGeometry(.042,.042,.018,12),gold,1.6+s*.11,1.18,16.92).rotation.z=pi/2;
// Keeper's worktable on the west side of the Observatory (with Maintenance Logbook & desk lamp).
box(-2.85,.88,16.0,1.05,.09,1.85,oak);
for(const dx of [-.42,.42])for(const dz of [-.78,.78]){
 rod([-2.85+dx,0,16+dz],[-2.85+dx,.85,16+dz],.042,oak);
 rod([-2.85+dx,.02,16+dz],[-2.85+dx,.08,16+dz],.048,gold);
}
// Open leather-bound Maintenance Logbook & brass lamp on the Keeper's table.
box(-2.78,.94,16.12,.46,.024,.64,0x4d1d17);
for(const dz of [-.14,.14])box(-2.78,.958,16.12+dz,.41,.014,.26,parchment);
rod([-2.92,.93,15.38],[-2.92,1.34,15.38],.022,gold);
mesh(new T.CylinderGeometry(.11,.13,.04,14),gold,-2.92,.94,15.38);
mesh(new T.ConeGeometry(.15,.12,14),0x164638,-2.92,1.38,15.38);
mesh(new T.SphereGeometry(.045,8,6),obsSconceGlass,-2.92,1.31,15.38);
const deskLampHalo=new T.Sprite(halo.clone());deskLampHalo.position.set(-2.92,1.29,15.38);deskLampHalo.scale.setScalar(.85);deskLampHalo.material.opacity=.46;scene.add(deskLampHalo);

// Lightweight floating golden dust motes in moonlight and firelight (1 draw call).
const moteCount=140,motePos=new Float32Array(moteCount*3),moteSeed=new Float32Array(moteCount);
for(let i=0;i<moteCount;i++){
 const inObs=i>=104;
 motePos[i*3]=inObs?(rnd()-.5)*7.2:(rnd()-.5)*9.2;
 motePos[i*3+1]=.6+rnd()*6.2;
 motePos[i*3+2]=inObs?12.8+rnd()*6.4:(rnd()-.5)*13.2;
 moteSeed[i]=rnd()*tau;
}
const moteGeo=new T.BufferGeometry();
moteGeo.setAttribute('position',new T.BufferAttribute(motePos,3));
const moteMat=new T.PointsMaterial({map:glow,color:0xffe4aa,size:.09,transparent:true,opacity:.36,depthWrite:false,blending:T.AdditiveBlending});
const motes=new T.Points(moteGeo,moteMat);
scene.add(motes);

const solids=[]
for(const [m,objects] of batches.values()){
 const gs=objects.map(o=>{o.updateMatrix();return o.geometry.applyMatrix4(o.matrix)})
 const part=new T.Mesh(mergeGeometries(gs),m);scene.add(part);solids.push(part)
}
batches.clear()
scene.add(new T.HemisphereLight(0xffe6d2,0x7e6b85,.62))
const moon=new T.PointLight(0x79afff,130,18);moon.position.set(0,5,-6);scene.add(moon)
const ray=new T.Raycaster(),floor=new T.Plane(new T.Vector3(0,1,0),0)
let upper=false, stair=null
const lead=1.55, arc=radius*sweep, total=lead+arc+1.94
function clearance(x,z){
 if(upper)return Math.min(4.59-Math.abs(x),7.33-Math.abs(z),Math.max(Math.abs(x)-4.22,z-6.42))
 const base=Math.min(4.72-Math.abs(x),7.37-Math.abs(z),Math.max(1.36-Math.abs(x),6.57-z),6.98-z,
  Math.hypot(x-cx,z-1)-1.48,
  Math.max(Math.abs(x)-2.56,Math.abs(z+6)-.83),
  Math.max(2.05-x,Math.abs(z-2)-2.08))
 const obsClear=Math.min(
  4.58-Math.hypot(x,z-16),
  Math.hypot(x-1.6,z-16.2)-1.05,
  Math.max(Math.abs(x+2.85)-.84,Math.abs(z-16.0)-1.22)
 )
 return doorUnlocked?Math.max(base,Math.min(1.23-Math.abs(x),z-6.43,12.25-z),obsClear):base
}
function place(x,y,z){
 camera.getWorldPosition(eyePos)
 rig.position.x+=x-eyePos.x
 rig.position.z+=z-eyePos.z
 rig.position.y=y
}
function traverse(distance){
 const s=stair
 s.d=T.MathUtils.clamp(s.d+s.sign*distance,0,total)
 const d=s.d, u=T.MathUtils.clamp((d-lead)/arc,0,1)
 let [x,y,z]=point(sweep*u,radius,deck*u)
 if(d<lead)z+=lead-d
 if(d>lead+arc)x-=d-lead-arc
 const blend=Math.max(0,1-Math.abs(d-s.start)/.95)
 // Apply only the path delta so natural head movement is preserved.
 const nextX=x+s.offsetX*blend,nextZ=z+s.offsetZ*blend
 rig.position.x+=nextX-s.x
 rig.position.z+=nextZ-s.z
 rig.position.y=y
 s.x=nextX;s.z=nextZ
 if(d===0||d===total){upper=d===total;stair=null}
}
function move(dx,dz,advance){
 if(stair){traverse(advance);return}
 let {x,z}=eyePos
 const v=ends[Number(upper)]
 const entering=upper?dx>Math.abs(dz): -dz>Math.abs(dx)
 if(advance>0&&entering&&Math.abs(x-v.x)<(upper?.36:.56)&&Math.abs(z-v.z)<(upper?.55:.44)){
  const start=upper?total:0
  stair={x,z,d:start,start,sign:upper?-1:1,offsetX:x-v.x,offsetZ:z-v.z}
  traverse(advance)
  return
 }
 if(clearance(x+dx,z)>=Math.min(0,clearance(x,z))){rig.position.x+=dx;x+=dx}
 if(clearance(x,z+dz)>=Math.min(0,clearance(x,z)))rig.position.z+=dz
}
const keys=new Set(),eyePos=new T.Vector3(),forward=new T.Vector3()
let running=false,stickDown=false,turnReady=true
function uiBlocksInput(target){
 if(libraryMP?.isLobbyOpen?.())return true
 const el=target||document.activeElement
 return !!(el&&(/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)||el.isContentEditable))
}
window.addEventListener('keydown',e=>{if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&!uiBlocksInput(e.target))keys.add(e.code)})
window.addEventListener('keyup',e=>keys.delete(e.code))
window.addEventListener('blur',()=>keys.clear())
function walk(dt,session){
 let side=0,ahead=0,turn=0,pressed=false
 if(session){
  if(session.visibilityState!=='visible')return
  for(const src of session.inputSources){
   const axes=src.gamepad?.axes
   if(!axes||axes.length<2)continue
   const i=axes.length>=4?2:0
   if(src.handedness==='left'){side=axes[i];ahead=-axes[i+1];pressed=!!src.gamepad.buttons?.[3]?.pressed}
   if(src.handedness==='right')turn=axes[i]
  }
 }else{
  side=keys.has('KeyD')-keys.has('KeyA')
  ahead=keys.has('KeyW')-keys.has('KeyS')
 }
 if(Math.abs(turn)<.35)turnReady=true
 const snap=turnReady&&Math.abs(turn)>.72
 const length=Math.hypot(side,ahead)
 if(!session)running=keys.has('ShiftLeft')||keys.has('ShiftRight')
 else if(pressed&&!stickDown&&length>.16)running=true
 stickDown=pressed
 if(length<=.16||mode==='Teleport'||stair)running=false
 if(!snap&&length<=.16)return
 // The application camera is parented to the rig and tracks the headset in XR.
 camera.getWorldPosition(eyePos)
 if(snap){
  turnReady=false
  rig.rotation.y-=Math.sign(turn)*Math.PI/6
  camera.getWorldPosition(forward)
  rig.position.x+=eyePos.x-forward.x
  rig.position.z+=eyePos.z-forward.z
 }
 if(mode==="Teleport"||length<=.16)return
 camera.getWorldDirection(forward)
 forward.y=0
 if(forward.lengthSq()<.001)return
 forward.normalize()
 const step=(stair?1.35:running?3.15:1.6)*dt*(Math.min(length,1)-.16)/(.84*length)
 const dx=step*(ahead*forward.x-side*forward.z)
 const dz=step*(ahead*forward.z+side*forward.x)
 move(dx,dz,step*ahead*.72)
}
// Settings are local to this browser. Each row owns its action.
const modes=['Both','Walk','Teleport']
let sound=true
let mode='Both', lightning=true, held=false
try{
 const saved=JSON.parse(localStorage.getItem('library.settings')||'{}')
 if(modes.includes(saved.mode))mode=saved.mode
 sound=saved.sound!==false
 lightning=saved.lightning!==false
}catch{}
const canvas=document.createElement('canvas')
canvas.width=900;canvas.height=950
const ctx=canvas.getContext('2d'),ui=new T.CanvasTexture(canvas)
ui.colorSpace=T.SRGBColorSpace
const panel=mesh(new T.PlaneGeometry(1.05,1.11),new T.MeshBasicMaterial({map:ui,depthTest:false,depthWrite:false,transparent:true,toneMapped:false}),0,0,0,scene)
panel.visible=false;panel.renderOrder=100
const rows=[
 ...modes.map((name,i)=>({label:['Walk + teleport','Walk only','Teleport only'][i],active:()=>mode===name,run(){
  if(name==='Teleport'&&stair){
   upper=stair.d>total/2;stair=null
   const v=ends[Number(upper)];place(v.x,v.y,v.z)
  }
  mode=name;toggle(false)
 }})),
 {label:'Lightning',active:()=>lightning,run(){lightning=!lightning}},
 {label:'Spell sounds',active:()=>sound,run(){sound=!sound;if(sound)unlock()}},
 {
  label:()=>{
   const s=libraryMP?.getSummary?.()
   if(!s)return 'Multiplayer'
   if(s.connecting)return 'Connecting…'
   if(s.connected)return (s.transport==='photon'?'Photon':'Local')+' · '+s.room+' ('+s.count+'/'+s.maxPlayers+')'
   return 'Session · Solo'
  },
  tag:()=>{
   const s=libraryMP?.getSummary?.()
   if(!s)return ''
   if(renderer.xr.isPresenting)return s.connected?'Leave':'Join'
   return 'Avatar / Room'
  },
  active:()=>!!libraryMP?.connected,
  run(){
   if(!libraryMP)return
   const s=libraryMP.getSummary()
   if(renderer.xr.isPresenting){
    if(s.connected||s.connecting)libraryMP.stop()
    else libraryMP.connect()
   }else{
    toggle(false)
    libraryMP.openLobby?.()
   }
  }
 },
 {label:'Resume',run:()=>toggle(false)}
]
function drawPanel(){
 ctx.fillStyle='#101a26';ctx.fillRect(0,0,900,950)
 ctx.strokeStyle='#bf9354';ctx.lineWidth=3;ctx.strokeRect(14,14,872,922)
 ctx.fillStyle='#ffdfaa';ctx.font='58px Georgia';ctx.fillText('Library settings',65,96)
 ctx.textAlign='right';ctx.font='30px Georgia';ctx.fillText(document.title.split(' · ').pop(),840,88);ctx.textAlign='left'
 ctx.font='bold 25px sans-serif';ctx.fillStyle='#b0c7da';ctx.fillText('LOCOMOTION & SESSION',66,161)
 rows.forEach((row,i)=>{
  const y=192+i*101,active=row.active?.()
  const text=typeof row.label==='function'?row.label():row.label
  const right=row.tag?row.tag():(i===3||i===4)?(active?'On':'Off'):active?'Selected':''
  ctx.fillStyle=active?'#654929':'#203247';ctx.fillRect(60,y,780,87)
  ctx.font='36px sans-serif';ctx.fillStyle='#fff2d8';ctx.fillText(text,95,y+56,520)
  ctx.textAlign='right';ctx.fillText(right,805,y+56);ctx.textAlign='left'
 })
 ui.needsUpdate=true
}
function toggle(show=!panel.visible){
 running=false;panel.visible=show;keys.clear();drag=null
 const aside=document.querySelector('aside')
 if(aside)aside.hidden=show||!!libraryMP
 libraryMP?.setOverlayVisible?.(!show&&!renderer.xr.isPresenting)
 if(!show)return
 camera.getWorldPosition(panel.position)
 camera.getWorldQuaternion(panel.quaternion)
 panel.translateZ(-1.32);panel.updateMatrixWorld();drawPanel()
}
function menuInput(session){
 let down=false
 if(session?.visibilityState==='visible')for(const s of session.inputSources){
  if(s.handedness==='left'&&s.gamepad?.buttons?.[5]?.pressed)down=true
 }
 if(down&&!held)toggle()
 held=down
}
window.addEventListener('keydown',e=>{
 if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||uiBlocksInput(e.target))return
 if(e.code==='KeyM')toggle()
 if(e.code==='Escape'&&panel.visible)toggle(false)
})
function selectRow(hit){
 if(!hit?.uv)return
 const x=hit.uv.x*900,y=(1-hit.uv.y)*950-192
 const row=rows[Math.floor(y/101)]
 if(x<60||x>840||!row||y<0||y%101>87)return
 row.run();drawPanel()
 try{localStorage.setItem('library.settings',JSON.stringify({mode,lightning,sound}))}catch{}
}
let spinning=false
function roomTeleportAllowed(origin,dest){
 if(upper)return true;
 for(const z of [7.85,11.25]){
  if((origin.z-z)*(dest.z-z)<0){
   const x=origin.x+(dest.x-origin.x)*(z-origin.z)/(dest.z-origin.z);
   if(!doorUnlocked||Math.abs(x)>1.25)return false;
  }
 }
 return true;
}
function target(){
 if(panel.visible)return ray.intersectObject(panel,false)[0]||null
 if(stair)return null
 floor.constant=upper?-deck:0
 const gate=ends[Number(upper)]
 if(mode!=="Walk"&&ray.ray.intersectsSphere(new T.Sphere(lamps[Number(upper)],.24)))return gate
 if(ray.ray.intersectsSphere(new T.Sphere(orb.position,.48))&&ray.ray.origin.distanceTo(orb.position)<5)return orb
 if(mode==="Walk")return null
 const v=ray.ray.intersectPlane(floor,new T.Vector3())
 return v&&clearance(v.x,v.z)>=0&&roomTeleportAllowed(ray.ray.origin,v)?v:null
}
function act(v){
 if(panel.visible){selectRow(v);return}
 if(v===ends[Number(upper)]){
  upper=!upper
  const dest=ends[Number(upper)]
  place(dest.x,dest.y,dest.z)
  return
 }
 if(v===orb){setOrbSpin(!spinning);orb.rotation.y+=.4}
 else if(v){const eye=(renderer.xr.isPresenting?renderer.xr.getCamera():camera).getWorldPosition(new T.Vector3());rig.position.x+=v.x-eye.x;rig.position.z+=v.z-eye.z}
}
// Articulated controller hands. The three joints of each digit rotate in sequence.
const handMat=new T.MeshPhongMaterial({color:0xa8daff,emissive:0x225979,transparent:true,opacity:.68,depthWrite:false,shininess:28})
const skinBall=new T.SphereGeometry(1,12,9)
function anatomy(root){
 const palm=new T.Group(),pieces=[]
 function tissue(parent,x,y,z,w,h,d){
  const m=mesh(skinBall,handMat,x,y,z,parent);m.scale.set(w,h,d);pieces.push(m);return m
 }
 tissue(palm,.023,0,.008,.018,.044,.053)
 tissue(palm,.015,.018,.028,.019,.025,.034).rotation.x=.25
 tissue(palm,.022,-.004,.055,.021,.032,.037)
 const fingers=[]
 for(let i=0;i<4;i++){
  let parent=palm
  const chain=[],size=[.95,1,.94,.76][i]
  for(const [j,len] of [.039,.026,.021].entries()){
   const joint=new T.Group();parent.add(joint)
   if(!j)joint.position.set(.023,.03-i*.019,-.029+[0,-.006,-.003,.007][i])
   else joint.position.z=-chain[j-1].userData.len
   const r=(.0105-j*.001)*Math.sqrt(size),l=len*size
   joint.userData.len=l
   tissue(joint,0,0,-l*.5,r,r,l*.5+.009)
   tissue(joint,0,0,0,r,r,r)
   chain.push(joint);parent=joint
  }
  fingers.push(chain)
 }
 const thumb=new T.Group(),tip=new T.Group()
 palm.add(thumb);thumb.position.set(.012,.024,.029);thumb.add(tip);tip.position.z=-.036
 tissue(thumb,0,0,-.018,.014,.014,.026)
 tissue(tip,0,0,-.016,.011,.012,.022)
 const skin=new T.InstancedMesh(skinBall,handMat,pieces.length)
 skin.frustumCulled=false;root.add(skin)
 // Only blend the outer surface, avoiding bright overlapping joints.
 const depth=new T.InstancedMesh(skinBall,new T.MeshBasicMaterial({colorWrite:false,transparent:true,depthWrite:true}),pieces.length)
 depth.instanceMatrix=skin.instanceMatrix;depth.frustumCulled=false
 depth.renderOrder=70;skin.renderOrder=71;root.add(depth)
 let index=0,grip=0
 return (side,trigger,squeeze,holding,dt)=>{
  skin.scale.x=depth.scale.x=side
  const k=1-Math.exp(-22*dt)
  index+=((holding?.64+.36*trigger:trigger)-index)*k
  grip+=((holding?.81+.19*squeeze:squeeze)-grip)*k
  fingers.forEach((chain,i)=>{
   const curl=i?grip:index
   chain[0].rotation.x=(1.3-i)*.105*(1-curl)
   chain[0].rotation.y=.08+i*.045+curl*.95
   chain[1].rotation.y=.14+curl*1.36
   chain[2].rotation.y=.09+curl*.85
  })
  thumb.rotation.set(.68-.47*grip,.78+.21*grip,0)
  tip.rotation.y=-.25-.86*grip
  palm.updateMatrixWorld(true)
  pieces.forEach((m,j)=>skin.setMatrixAt(j,m.matrixWorld))
  skin.instanceMatrix.needsUpdate=true
 }
}
const wand=new T.Group()
const crystal=new T.MeshBasicMaterial({color:0x98faff})
function shaft(start,end,r1,r2,mat){
 const g=new T.CylinderGeometry(r2,r1,end-start,16)
 g.rotateX(-pi/2)
 mesh(g,mat,0,0,-(start+end)/2,wand)
}
shaft(-.095,.115,.017,.021,leather)
shaft(.115,.504,.021,.006,wood)
for(let i=0;i<10;i++)shaft(-.084+i*.019,-.081+i*.019,.0205,.0205,brass)
for(const t of [-.103,.102,.132,.451,.475])shaft(t,t+.012,t>.4?.012:.025,t>.4?.012:.025,brass)
for(let i=0;i<3;i++){
 const points=[]
 for(let j=0;j<36;j++){
  const a=tau*(i/3+j/22),r=.020-j*.00032
  points.push(new T.Vector3(r*Math.sin(a),r*Math.cos(a),-.14-j*.009))
 }
 mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),36,.0018,4,false),brass,0,0,0,wand)
}
mesh(new T.OctahedronGeometry(.022),crystal,0,0,-.51,wand).scale.z=1.85
mesh(new T.IcosahedronGeometry(.021),crystal,0,0,.109,wand)
// A fluted gold setting holds the luminous crystal.
for(let i=0;i<5;i++){
 const x=Math.cos(i*tau/5),y=Math.sin(i*tau/5)
 rod([x*.009,y*.009,-.464],[x*.024,y*.024,-.505],.003,brass,wand)
 rod([x*.024,y*.024,-.505],[x*.012,y*.012,-.53],.002,brass,wand)
}
const gleam=new T.Sprite(new T.SpriteMaterial({map:glow,color:0x48eaff,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
gleam.position.z=-.51;wand.add(gleam)
let owner=null
const gripZone=new T.Box3(new T.Vector3(-.52,1.015,-5.66),new T.Vector3(.38,1.31,-5.34))
let flight=null
function summon(hand){
 if(owner||flight||panel.visible)return
 flight={hand,start:wand.position.clone(),q:wand.quaternion.clone(),time:0,duration:.38+Math.min(.52,hand.getWorldPosition(new T.Vector3()).distanceTo(rest)*.045)}
}
const destination=new T.Vector3(),rotation=new T.Quaternion()
function fly(dt){
 const f=flight
 if(!f||panel.visible)return
 f.time+=dt
 const u=Math.min(1,f.time/f.duration),t=u*u*(3-2*u)
 f.hand.getWorldPosition(destination);f.hand.getWorldQuaternion(rotation)
 if(f.hand===camera){
  destination.add(new T.Vector3(.14,-.135,-.29).applyQuaternion(rotation))
  rotation.multiply(new T.Quaternion().setFromEuler(new T.Euler(.09,.12,0)))
 }
 wand.position.lerpVectors(f.start,destination,t)
 wand.position.y+=Math.sin(pi*t)*Math.min(.75,.12*f.start.distanceTo(destination))
 wand.quaternion.slerpQuaternions(f.q,rotation,t)
 if(rnd()<dt*42)scatter(wand.position,1,.26)
 if(u===1)equip(f.hand)
}
function equip(holder){
 flight=null
 owner=holder
 if(!holder){
  scene.add(wand);wand.position.copy(rest);wand.rotation.set(0,-pi/2,0)
 }else{
  holder.add(wand)
  if(holder===camera){
   wand.position.set(.14,-.135,-.29);wand.rotation.set(.09,.12,0)
  }else{
   wand.position.set(0,0,0);wand.rotation.set(0,0,0)
  }
 }
 wand.updateWorldMatrix(true,true)
}
equip(null)
function aimedAtWand(r){
 return !owner&&!flight&&!panel.visible&&!stair&&r.origin.distanceTo(rest)<17&&r.intersectsBox(gripZone)
}
const shots=[],sparks=[],bursts=[]
const starGeo=new T.IcosahedronGeometry(1,0)
const burstMat=new T.SpriteMaterial({map:glow,color:0x69cdff,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
const shockGeo=new T.RingGeometry(.94,1,48)
const tailGeo=new T.ConeGeometry(.035,1,8)
tailGeo.rotateX(-pi/2);tailGeo.translate(0,0,.5)
const trailMat=new T.MeshBasicMaterial({color:0x65abff,transparent:true,opacity:.65,blending:T.AdditiveBlending,depthWrite:false})
const impactLight=new T.PointLight(0x87bbff,0,4.2)
scene.add(impactLight)
const debris=new T.InstancedMesh(starGeo,new T.MeshBasicMaterial(),320)
debris.frustumCulled=false;debris.count=0;scene.add(debris)
const particle=new T.Object3D(),tone=new T.Color()
const axisZ=new T.Vector3(0,0,1)
let audio,noiseBuffer
function unlock(){
 if(!sound||!window.AudioContext)return
 try{
  if(!audio){
   audio=new AudioContext()
   noiseBuffer=audio.createBuffer(1,audio.sampleRate*.6,audio.sampleRate)
   const a=noiseBuffer.getChannelData(0)
   for(let i=0;i<a.length;i++)a[i]=rnd()*2-1
  }
  if(audio.state==='suspended')audio.resume().catch(()=>{})
 }catch{}
}
window.addEventListener('pointerdown',unlock)
window.addEventListener('keydown',unlock)
function effect(hit,distance=0){
 if(!sound||audio?.state!=='running'||!noiseBuffer)return
 const now=audio.currentTime,span=hit?.46:.17
 const gain=audio.createGain(),filter=audio.createBiquadFilter(),noise=audio.createBufferSource()
 noise.buffer=noiseBuffer;filter.type='lowpass'
 filter.frequency.setValueAtTime(hit?4600:7200,now)
 filter.frequency.exponentialRampToValueAtTime(hit?120:630,now+span)
 gain.gain.setValueAtTime(0,now)
 gain.gain.linearRampToValueAtTime((hit?.37:.14)/(1+.1*distance),now+.005)
 gain.gain.exponentialRampToValueAtTime(.0001,now+span)
 noise.connect(filter).connect(gain).connect(audio.destination)
 const thud=audio.createOscillator()
 thud.frequency.setValueAtTime(hit?155:830,now)
 thud.frequency.exponentialRampToValueAtTime(hit?36:96,now+span*.58)
 thud.connect(gain);thud.start();noise.start();thud.stop(now+span);noise.stop(now+span)
}
function scatter(p,n,speed,normal=null,waxChip=false){
 for(let i=0;i<n&&sparks.length<320;i++){
  const v=new T.Vector3().randomDirection()
  if(normal&&v.dot(normal)<0)v.reflect(normal)
  v.multiplyScalar(speed*(.22+rnd()))
  const life=(waxChip?.6:.22)+rnd()*.47
  sparks.push({p:p.clone(),v,life,max:life,waxChip,size:waxChip?.018+rnd()*.022:.006+rnd()*.012,
   color:waxChip?0xffdda1:i%3===0?0xff9834:i%2?0xf2fbff:0x63bcff})
 }
}
function hitCandle(index,cooldown=20,announce=true){
 const c=candles[index]
 if(!c)return
 if(cooldown<=0){
  if(!c.visible){c.visible=true;c.userData.cooldown=0;scatter(c.position,8,.44)}
  return
 }
 const wasVisible=c.visible
 c.visible=false;c.userData.cooldown=cooldown
 if(wasVisible)scatter(c.position.clone().setY(c.position.y+.2),17,2.2,null,true)
 if(announce)libraryMP?.sendCandle(index,cooldown)
}
function explode(b,candle){
 const p=b.ball.position,normal=candle?b.dir.clone().negate():b.normal
 if(!b.remote){
  if(!candle)enchant(p,b.drawer)
  if(candle){
   hitCandle(candles.indexOf(candle),20,true)
  }else if(b.spin){setOrbSpin(true);orb.rotation.y+=.6}
 }else{
  if(candle&&candle.visible)scatter(p,17,2.2,null,true)
  else if(b.spin)orb.rotation.y+=.6
 }
 const flare=new T.Sprite(burstMat.clone())
 flare.position.copy(p).addScaledVector(normal,.045);scene.add(flare)
 const wave=mesh(shockGeo,new T.MeshBasicMaterial({color:candle?0xffbc51:0x92dcff,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}),...flare.position.toArray(),scene)
 wave.quaternion.setFromUnitVectors(axisZ,normal)
 if(candle)flare.material.color.setHex(0xffad36)
 bursts.push({wave,flare,age:0})
 impactLight.position.copy(p).addScaledVector(normal,.34)
 impactLight.color.setHex(candle?0xff9130:0x72bbff)
 scatter(p,52,4.8,candle?null:normal)
 effect(true,camera.getWorldPosition(new T.Vector3()).distanceTo(p))
}
const speed=21
let lastCast=-Infinity
let spellColliders=null
function getSpellColliders(){
 if(!spellColliders)spellColliders=[glass,upperGlass,...drawerParts,...globes.map(g=>g.ball),...doorLeaves.flatMap(d=>d.leaf.children.filter(o=>o.isMesh)),...doorDial.children.filter(o=>o.isMesh),...solids]
 return spellColliders
}
function spawnBolt(origin,dir,remote=false){
 if(shots.length>=16)return
 const colliders=getSpellColliders()
 // Static surfaces use the actual room meshes, including both panes.
 const trace=new T.Raycaster(origin,dir,0,23)
 const hit=trace.intersectObjects(colliders,false)[0]
 const sphereHit=trace.ray.intersectSphere(new T.Sphere(orb.position,.47),new T.Vector3())
 const dist=hit?.distance??23
 const spin=!!sphereHit&&sphereHit.distanceTo(origin)<dist
 const normal=spin?sphereHit.clone().sub(orb.position).normalize():hit?hit.face.normal.clone().transformDirection(hit.object.matrixWorld):dir.clone().negate()
 if(normal.dot(dir)>0)normal.negate()
 const ball=mesh(starGeo,crystal,...origin.toArray(),scene)
 ball.scale.setScalar(.053)
 const aura=new T.Sprite(burstMat);aura.scale.setScalar(15);ball.add(aura)
 const tail=mesh(tailGeo,trailMat,...origin.toArray(),scene)
 tail.quaternion.setFromUnitVectors(axisZ,dir.clone().negate());tail.scale.z=.01
 shots.push({ball,tail,dir:dir.clone(),drawer:!spin&&hit?.instanceId!=null?drawers[hit.instanceId]:null,left:spin?sphereHit.distanceTo(origin):dist,spin,normal,travel:0,remote})
 scatter(origin,10,.95)
 effect(false,remote?camera.getWorldPosition(new T.Vector3()).distanceTo(origin):0)
}
function cast(aim){
 const now=performance.now()
 if(panel.visible||!owner||now-lastCast<225||shots.length>=16)return
 lastCast=now
 wand.updateWorldMatrix(true,true)
 const origin=wand.localToWorld(new T.Vector3(0,0,-.544))
 // The tracked arm can reach through the glass. Start on the inside even at full reach.
 if(origin.z<=-7.94&&Math.abs(origin.x)<=3.8&&origin.y>=.85&&origin.y<=8.45)origin.z=-7.93
 const colliders=getSpellColliders()
 const targetPoint=aim?new T.Raycaster(aim.origin,aim.direction,0,23).intersectObjects(colliders,false)[0]?.point:null
 const dir=aim?(targetPoint||aim.at(12,new T.Vector3())).sub(origin).normalize():wand.getWorldDirection(new T.Vector3()).negate()
 if(aim){
  for(const c of candles){
   if(!c.visible)continue
   const mid=c.position.clone();mid.y+=.2
   if(aim.distanceToPoint(mid)<.24){dir.copy(mid).sub(origin).normalize();break}
  }
 }
 spawnBolt(origin,dir,false)
 libraryMP?.sendSpell(origin,dir)
 const motor=owner.userData.pad?.hapticActuators?.[0]
 if(motor?.pulse)motor.pulse(.62,65)?.catch?.(()=>{})
}
// Sweep each frame segment against the moving candles, even at low frame rates.
const sweepRay=new T.Ray(),bounds=new T.Box3(),contactPoint=new T.Vector3()
function animateMagic(t,dt){
 gleam.scale.setScalar(.20+.035*Math.sin(t*4)+Math.max(0,1-(performance.now()-lastCast)/150)*.46)
 for(const c of candles)if(!c.visible){
  c.userData.cooldown-=dt
  if(c.userData.cooldown<=0){c.visible=true;scatter(c.position,8,.44)}
 }
 for(let i=shots.length-1;i>=0;i--){
  const b=shots[i],p=b.ball.position
  let step=Math.min(b.left,dt*speed),victim=null
  sweepRay.set(p,b.dir)
  for(const c of candles){
   if(!c.visible)continue
   const {x,y,z}=c.position
   bounds.min.set(x-.105,y-.05,z-.105);bounds.max.set(x+.105,y+.49,z+.105)
   if(sweepRay.intersectBox(bounds,contactPoint)){
    const d=bounds.containsPoint(p)?0:contactPoint.distanceTo(p)
    if(d<=step){step=d;victim=c}
   }
  }
  p.addScaledVector(b.dir,step);b.left-=step;b.travel+=step
  b.tail.position.copy(p);b.tail.scale.z=Math.min(1.04,b.travel)
  if(victim||b.left<=0){
   explode(b,victim);scene.remove(b.ball,b.tail);shots.splice(i,1)
  }else scatter(p,2,.33)
 }
 impactLight.intensity=0
 for(let i=bursts.length-1;i>=0;i--){
  const b=bursts[i],u=b.age/.38;b.age+=dt
  if(u>=1){
   scene.remove(b.flare,b.wave);b.flare.material.dispose();b.wave.material.dispose();bursts.splice(i,1);continue
  }
  b.flare.scale.setScalar(1.3+2.4*u);b.flare.material.opacity=(1-u)**3
  b.wave.scale.setScalar(.07+.61*(1-(1-u)**3));b.wave.material.opacity=.76*(1-u)**2
  if(i===bursts.length-1)impactLight.intensity=10*(1-u)**4
 }
 for(let i=0;i<sparks.length;i++){
  const s=sparks[i];s.life-=dt
  if(s.life<=0){sparks.splice(i--,1);continue}
  s.v.multiplyScalar(Math.exp(-dt*(s.waxChip?.4:2.1)));s.v.y-=dt*9.81;s.p.addScaledVector(s.v,dt)
  if(s.p.y<.035){s.p.y=.035;s.v.y=Math.abs(s.v.y)*.31}
  const f=s.life/s.max,r=s.size*Math.min(1,f*4)
  particle.position.copy(s.p);particle.scale.set(r,r,s.waxChip?r*1.5:r*(1+s.v.length()*1.6))
  if(s.waxChip)particle.rotation.set(s.life*11,s.life*17,0)
  else particle.quaternion.setFromUnitVectors(axisZ,contactPoint.copy(s.v).normalize())
  particle.updateMatrix();debris.setMatrixAt(i,particle.matrix)
  debris.setColorAt(i,tone.setHex(s.color).multiplyScalar(f))
 }
 debris.count=sparks.length;debris.instanceMatrix.needsUpdate=true
 if(debris.instanceColor)debris.instanceColor.needsUpdate=true
}
window.addEventListener('keydown',e=>{
 if(!e.repeat&&!panel.visible&&!renderer.xr.isPresenting&&!uiBlocksInput(e.target)&&e.code==='KeyE')(owner||flight?equip(null):summon(camera))
})
let libraryMP=null;const libraryTrackedHands=[];
const hands=[0,1].map(i=>{
 const c=renderer.xr.getController(i);rig.add(c)
 const line=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3(0,0,-1)]),new T.LineBasicMaterial({color:0xffda85}))
 line.material.transparent=true;line.renderOrder=101
 c.add(line)
 const mark=ring(0,0,0,.18,.016,new T.MeshBasicMaterial({color:0xffda85}),scene);mark.rotation.x=pi/2;mark.visible=false
 function aim(){c.updateWorldMatrix(true,false);ray.setFromXRController(c);return target()}
 const grip=renderer.xr.getControllerGrip(i);rig.add(grip)
 const hand=new T.Group();rig.add(hand);hand.visible=false;libraryTrackedHands[i]=hand
 const pose=anatomy(hand),probe=new T.Vector3()
 let previous=performance.now(),touching=null
 const cuff=ring(.024,-.005,.062,.030,.0025,crystal,hand);cuff.scale.y=1.13
 let side=i===0?-1:1
 c.addEventListener('connected',e=>{hand.userData.pad=e.data.gamepad;side=e.data.handedness==='left'?-1:1})
 c.addEventListener('disconnected',()=>{if(owner===hand||flight?.hand===hand)equip(null);hand.visible=false})
 function follow(){
  hand.visible=c.visible&&renderer.xr.isPresenting
  hand.position.copy(grip.visible?grip.position:c.position)
  hand.quaternion.copy(c.quaternion)
  cuff.position.x=side*.022
  const now=performance.now(),buttons=hand.userData.pad?.buttons
  pose(side,buttons?.[0]?.value||0,buttons?.[1]?.value||0,owner===hand,(now-previous)*.001)
  previous=now
  hand.updateWorldMatrix(true,true)
 }
 c.addEventListener('squeezestart',()=>{
  if(panel.visible)return
  follow()
  if(owner===hand){equip(null);return}
  c.updateWorldMatrix(true,false);ray.setFromXRController(c)
  if(aimedAtWand(ray.ray)||hand.getWorldPosition(new T.Vector3()).distanceTo(rest)<.85)summon(hand)
 })
 c.addEventListener('selectstart',()=>{
  follow()
  if(!panel.visible&&owner===hand){cast();return}
  const hit=aim()
  if(flight?.hand===hand&&!panel.visible)return
  if(aimedAtWand(ray.ray)){summon(hand);return}
  act(hit)
 })
 return ()=>{
  follow();mark.visible=false;line.visible=false
  if(!hand.visible||(!panel.visible&&owner===hand))return
  if(!panel.visible&&!stair&&!flight){
   probe.set(side*.018,.022,-.098).applyMatrix4(hand.matrixWorld)
   const touched=touchAt(probe)
   if(!touching&&touched){
    toggleObject(touched)
    hand.userData.pad?.hapticActuators?.[0]?.pulse?.(.27,42)?.catch?.(()=>{})
   }
   if(touched)touching=touched
   else if(!touching?.g||probe.z<6.63||Math.abs(probe.x-touching.g.position.x)>.31)touching=null
  }
  const v=aim()
  line.material.depthTest=!panel.visible
  const pickup=aimedAtWand(ray.ray)
  line.material.color.setHex(pickup?0x66eeff:0xffda85)
  line.visible=!!v||pickup
  if(pickup){line.scale.z=ray.ray.origin.distanceTo(rest);return}
  if(panel.visible){if(v)line.scale.z=v.distance;return}
  if(v){line.scale.z=ray.ray.origin.distanceTo(v===orb?orb.position:v===ends[Number(upper)]?lamps[Number(upper)]:v);if(v!==orb&&!ends.includes(v)){mark.visible=true;mark.position.copy(v);mark.position.y=v.y+.03}}
 }
})
const screen=renderer.domElement
let drag
screen.onpointerdown=e=>{if(libraryMP?.isLobbyOpen?.())return;drag=[e.clientX,e.clientY,camera.rotation.y,camera.rotation.x];screen.setPointerCapture(e.pointerId)}
camera.rotation.order='YXZ'
screen.onpointermove=e=>{if(drag&&!panel.visible&&!libraryMP?.isLobbyOpen?.()){camera.rotation.y=drag[2]-(e.clientX-drag[0])*.004;camera.rotation.x=T.MathUtils.clamp(drag[3]-(e.clientY-drag[1])*.004,-1.4,1.4)}}
screen.onpointerup=e=>{if(drag&&!libraryMP?.isLobbyOpen?.()&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<5){ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera);if(!panel.visible&&owner===camera)cast(ray.ray);else if(aimedAtWand(ray.ray))summon(camera);else if(!flight||panel.visible)act(target())}drag=null}
const enter=document.querySelector('aside button')
async function startVrSession(){
 try{
  const session=await navigator.xr.requestSession('immersive-vr',{requiredFeatures:['local-floor']})
  session.addEventListener('end',()=>{equip(null);toggle(false);held=false;upper=false;stair=null;rig.rotation.y=0;turnReady=true;keys.clear();camera.position.set(0,1.62,0);camera.rotation.set(0,0,0);rig.position.set(0,0,6.9);libraryMP?.setOverlayVisible?.(true)})
  equip(null);toggle(false);libraryMP?.setOverlayVisible?.(false);await renderer.xr.setSession(session)
 }catch(e){if(enter)enter.textContent='Retry VR · '+e.name}
}
if(enter)enter.onclick=startVrSession
navigator.xr?.isSessionSupported('immersive-vr').then(ok=>{
 if(ok&&enter){enter.disabled=false;enter.textContent='Enter VR'}
 libraryMP?.setVrSupport?.(!!ok,startVrSession)
}).catch(()=>{})

function makeLibraryAdapter(){
 const avatars=new Map();
 const scratchPos=new T.Vector3(),scratchQuat=new T.Quaternion();
 const spellOrigin=new T.Vector3(),spellDir=new T.Vector3();
 const partBufs=[[0,0,0,0,0,0,1],[0,0,0,0,0,0,1],[0,0,0,0,0,0,1],[0,0,0,0,0,0,1]];
 const captureOut={roomId:'library',parts:[null,null,null,null]};
 const archetypeCache=new Map();
 let sharedLimbs=null;
 const catalog=window.LibraryMultiplayer?.AVATARS||[];
 const specOf=id=>catalog.find(a=>a.id===id)||catalog[0]||{id:'astronomer',color:'#24447e',trim:'#f0c76e',glow:'#9cd8ff',hat:'pointed',eye:'none'};

 function partGeo(geo,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0){
  if(rx)geo.rotateX(rx);
  if(ry)geo.rotateY(ry);
  if(rz)geo.rotateZ(rz);
  if(sx!==1||sy!==1||sz!==1)geo.scale(sx,sy,sz);
  if(x||y||z)geo.translate(x,y,z);
  return geo;
 }
 function getSharedLimbs(){
  if(sharedLimbs)return sharedLimbs;
  const handParts=[
   partGeo(new T.SphereGeometry(.045,12,8),0,0,-.02,.8,1,.95),
   partGeo(new T.SphereGeometry(.024,8,6),.014,.032,.005,.7,.9,1.2)
  ];
  for(let i=0;i<4;i++)handParts.push(partGeo(new T.SphereGeometry(.022,8,6),0,.026-i*.017,-.068,.48,.47,1.15));
  const handGeo=mergeGeometries(handParts);
  const wandShaft=partGeo(new T.CylinderGeometry(.011,.019,.48,10),0,0,-.24,1,1,1,Math.PI/2);
  const wandTip=partGeo(new T.OctahedronGeometry(.024),0,0,-.50,1,1,1.8);
  sharedLimbs={handGeo,wandShaft,wandTip};
  return sharedLimbs;
 }
 // Build cached, merged geometries for each of the 10 thematic scholar archetypes (3 draw calls per head+mantle).
 function getArchetypeGeos(spec){
  const cached=archetypeCache.get(spec.id);
  if(cached)return cached;
  const body=[
   partGeo(new T.SphereGeometry(.132,16,12),0,0,0,.92,1.12,.97),            // head
   partGeo(new T.SphereGeometry(.025,8,6),0,-.018,-.122,1,.8,1.25),         // nose
   partGeo(new T.SphereGeometry(.22,14,10),0,-.27,.01,1.08,.56,.78),        // draped cloak shoulders
   partGeo(new T.CylinderGeometry(.125,.16,.11,14),0,-.17,.01)              // high scholar collar
  ];
  const trim=[
   partGeo(new T.TorusGeometry(.128,.012,6,24),0,-.14,.01,1,1,1,pi/2),      // gilded collar ring
   partGeo(new T.SphereGeometry(.022,8,6),0,-.19,-.135,1.2,1.2,.6)          // cloak clasp brooch
  ];
  const glowParts=[
   partGeo(new T.SphereGeometry(.014,8,6),-.045,.024,-.118),                // left eye
   partGeo(new T.SphereGeometry(.014,8,6),.045,.024,-.118)                  // right eye
  ];
  // Signature headwear per scholar archetype
  if(spec.hat==='pointed'){
   body.push(partGeo(new T.CylinderGeometry(.24,.25,.018,20),0,.12,0));
   body.push(partGeo(new T.ConeGeometry(.135,.32,16),0,.285,.02,1,1,1,-.12));
   trim.push(partGeo(new T.TorusGeometry(.135,.012,6,24),0,.135,.004,1,1,1,pi/2));
   glowParts.push(partGeo(new T.SphereGeometry(.018,8,6),0,.44,.04));
  }else if(spec.hat==='widebrim'){
   body.push(partGeo(new T.CylinderGeometry(.27,.28,.02,22),0,.115,0));
   body.push(partGeo(new T.CylinderGeometry(.095,.13,.19,16),0,.21,0));
   trim.push(partGeo(new T.TorusGeometry(.13,.014,6,24),0,.135,0,1,1,1,pi/2));
   trim.push(partGeo(new T.BoxGeometry(.05,.045,.02),0,.145,-.135));
  }else if(spec.hat==='beret'){
   body.push(partGeo(new T.SphereGeometry(.16,16,10),-.02,.15,.01,1.12,.45,1.06,0,0,.18));
   trim.push(partGeo(new T.TorusGeometry(.132,.011,6,24),0,.105,0,1,1,1,pi/2));
   trim.push(partGeo(new T.SphereGeometry(.018,8,6),-.03,.225,.01));
  }else if(spec.hat==='tricorn'){
   body.push(partGeo(new T.CylinderGeometry(.11,.135,.12,16),0,.15,0));
   for(let k=0;k<3;k++){
    const a=k*tau/3+pi/6;
    body.push(partGeo(new T.BoxGeometry(.22,.075,.026),.09*Math.sin(a),.14,.09*Math.cos(a),1,1,1,.2,a));
   }
   trim.push(partGeo(new T.SphereGeometry(.022,8,6),0,.15,-.13));
  }else if(spec.hat==='hood'||spec.hat==='cowl'){
   body.push(partGeo(new T.SphereGeometry(.175,16,12),0,.03,.035,1.04,1.18,1.12));
   trim.push(partGeo(new T.TorusGeometry(.155,.013,6,24),0,.02,-.075,.95,1.1,1));
   if(spec.hat==='cowl')trim.push(partGeo(new T.TorusGeometry(.185,.022,6,24),0,-.21,.01,1.06,1,.88,pi/2));
  }else if(spec.hat==='circlet'){
   trim.push(partGeo(new T.TorusGeometry(.136,.011,6,24),0,.085,0,1,1,1,pi/2));
   glowParts.push(partGeo(new T.TorusGeometry(.038,.009,6,16),0,.145,-.128));
   glowParts.push(partGeo(new T.SphereGeometry(.016,8,6),0,.145,-.132));
  }else if(spec.hat==='scholar'){
   body.push(partGeo(new T.CylinderGeometry(.12,.13,.08,14),0,.12,0));
   body.push(partGeo(new T.BoxGeometry(.28,.018,.28),0,.17,0,1,1,1,0,pi/4));
   trim.push(partGeo(new T.CylinderGeometry(.007,.007,.12,6),.15,.11,-.02));
   trim.push(partGeo(new T.SphereGeometry(.016,8,6),.15,.05,-.02));
  }else if(spec.hat==='astrolabe'){
   trim.push(partGeo(new T.TorusGeometry(.142,.011,6,24),0,.08,0,1,1,1,pi/2));
   trim.push(partGeo(new T.TorusGeometry(.095,.009,6,20),0,.21,-.04,.95,1,1,.35));
   trim.push(partGeo(new T.TorusGeometry(.095,.009,6,20),0,.21,-.04,.95,1,1,-.35,pi/2));
   glowParts.push(partGeo(new T.SphereGeometry(.022,8,6),0,.21,-.04));
  }else{
   body.push(partGeo(new T.SphereGeometry(.14,14,10),0,.11,0,1.02,.52,1.04));
   trim.push(partGeo(new T.TorusGeometry(.134,.011,6,24),0,.095,0,1,1,1,pi/2));
  }
  // Eyewear accessories
  if(spec.eye==='spectacles'){
   for(const x of [-.045,.045])trim.push(partGeo(new T.TorusGeometry(.027,.0045,6,16),x,.024,-.126));
   trim.push(partGeo(new T.CylinderGeometry(.004,.004,.034,6),0,.024,-.126,1,1,1,0,0,pi/2));
  }else if(spec.eye==='goggles'){
   for(const x of [-.048,.048]){
    trim.push(partGeo(new T.CylinderGeometry(.032,.032,.024,14),x,.072,-.122,1,1,1,pi/2));
    glowParts.push(partGeo(new T.SphereGeometry(.022,8,6),x,.072,-.132,1,1,.35));
   }
   trim.push(partGeo(new T.TorusGeometry(.134,.011,6,24),0,.072,0,1,1,1,pi/2));
  }else if(spec.eye==='monocle'){
   trim.push(partGeo(new T.TorusGeometry(.029,.005,6,16),.045,.024,-.127));
   trim.push(partGeo(new T.CylinderGeometry(.003,.003,.11,6),.074,-.035,-.125));
  }
  const bundle={
   bodyGeo:mergeGeometries(body),
   trimGeo:mergeGeometries(trim),
   glowGeo:mergeGeometries(glowParts)
  };
  archetypeCache.set(spec.id,bundle);
  return bundle;
 }

 function transform(obj,out){
  if(!obj)return null;
  obj.updateWorldMatrix(true,false);
  obj.getWorldPosition(scratchPos);
  obj.getWorldQuaternion(scratchQuat);
  out[0]=scratchPos.x;out[1]=scratchPos.y;out[2]=scratchPos.z;
  out[3]=scratchQuat.x;out[4]=scratchQuat.y;out[5]=scratchQuat.z;out[6]=scratchQuat.w;
  return out;
 }
 function isTransform(p){return Array.isArray(p)&&p.length===7&&p.every(Number.isFinite)&&p.slice(0,3).every(n=>Math.abs(n)<100)&&p.slice(3).every(n=>Math.abs(n)<=1.01)}
 function makeBadge(label,trimHex='#c99b56'){
  const c=document.createElement('canvas');c.width=256;c.height=64;
  const g=c.getContext('2d');
  g.fillStyle='rgba(14,21,32,0.86)';
  g.strokeStyle=trimHex;g.lineWidth=3;
  g.beginPath();g.roundRect(6,8,244,48,14);g.fill();g.stroke();
  g.fillStyle='#fff1d5';g.font='bold 26px system-ui,sans-serif';
  g.textAlign='center';g.textBaseline='middle';
  g.fillText(label,128,33,224);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
  const sp=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false,toneMapped:false}));
  sp.scale.set(.56,.14,1);sp.visible=false;
  return sp;
 }
 function buildAvatarMeshes(entry,avatarId){
  const spec=specOf(avatarId);
  const geos=getArchetypeGeos(spec);
  const limbs=getSharedLimbs();
  for(const m of entry.mats)m.dispose();
  entry.mats=[];
  for(const p of entry.parts)while(p.children.length)p.remove(p.children[0]);

  const bodyMat=new T.MeshStandardMaterial({
   color:new T.Color(spec.color),
   emissive:new T.Color(spec.color).multiplyScalar(.24),
   roughness:.48,metalness:.12,transparent:true,opacity:.88
  });
  const trimMat=new T.MeshStandardMaterial({
   color:new T.Color(spec.trim),metalness:.85,roughness:.28,envMapIntensity:1.25
  });
  const glowMat=new T.MeshBasicMaterial({color:new T.Color(spec.glow),toneMapped:false});
  entry.mats=[bodyMat,trimMat,glowMat];
  entry.avatarId=spec.id;
  entry.trimHex=spec.trim;

  const [head,handA,handB,remoteWand]=entry.parts;
  head.add(new T.Mesh(geos.bodyGeo,bodyMat),new T.Mesh(geos.trimGeo,trimMat),new T.Mesh(geos.glowGeo,glowMat));
  handA.add(new T.Mesh(limbs.handGeo,bodyMat));
  handB.add(new T.Mesh(limbs.handGeo,bodyMat));
  remoteWand.add(new T.Mesh(limbs.wandShaft,trimMat),new T.Mesh(limbs.wandTip,crystal));
 }
 function createAvatar(id,avatarId='astronomer'){
  const root=new T.Group(),head=new T.Group(),handA=new T.Group(),handB=new T.Group(),remoteWand=new T.Group();
  scene.add(root);root.add(head,handA,handB,remoteWand);
  head.visible=handA.visible=handB.visible=remoteWand.visible=false;
  const entry={root,mats:[],parts:[head,handA,handB,remoteWand],badge:null,label:'',avatarId:'',trimHex:'#c99b56',target:null,first:true};
  buildAvatarMeshes(entry,avatarId);
  avatars.set(id,entry);
  return entry;
 }
 function validate(key,value){
  if(key==='door'||key==='hearth'||key==='orb')return typeof value==='boolean';
  if(/^lamp:\d+$/.test(key))return typeof value==='boolean'&&Number(key.slice(5))<fixtures.length;
  if(/^drawer:\d+$/.test(key))return typeof value==='boolean'&&Number(key.slice(7))<drawers.length;
  if(/^globe:\d+$/.test(key))return Number.isInteger(value)&&value>=0&&value<=7&&Number(key.slice(6))<globes.length;
  return false;
 }
 function apply(key,value){
  if(key==='door'){
   if(value&&doorElapsed<0){
    doorElapsed=0;dialStars.visible=true;
    for(const c of candles)if(!c.visible)c.userData.cooldown=0;
   }
   return;
  }
  if(key==='hearth'){if(flames.uniforms.blue.value!==value)setHearthBlue(value,false);return}
  if(key==='orb'){if(spinning!==value)setOrbSpin(value,false);return}
  if(key.startsWith('lamp:')){
   const f=fixtures[Number(key.slice(5))];if(f&&f.on!==value)switchLamp(f,false);return;
  }
  if(key.startsWith('drawer:')){
   const d=drawers[Number(key.slice(7))];if(d&&d.open!==value)setDrawerOpen(d,value,false);return;
  }
  if(key.startsWith('globe:')){
   const g=globes[Number(key.slice(6))];if(g&&globeMask(g)!==value)applyGlobe(g,value);return;
  }
 }
 return {
  capture(){
   const eye=renderer.xr.isPresenting?renderer.xr.getCamera():camera;
   captureOut.roomId=document.body.dataset.room||'library';
   captureOut.parts[0]=transform(eye,partBufs[0]);
   captureOut.parts[1]=libraryTrackedHands[0]?.visible?transform(libraryTrackedHands[0],partBufs[1]):null;
   captureOut.parts[2]=libraryTrackedHands[1]?.visible?transform(libraryTrackedHands[1],partBufs[2]):null;
   captureOut.parts[3]=owner?transform(wand,partBufs[3]):null;
   return captureOut;
  },
  validPose(p){return p&&['library','observatory'].includes(p.roomId)&&Array.isArray(p.parts)&&p.parts.length===4&&isTransform(p.parts[0])&&p.parts.slice(1).every(v=>v===null||isTransform(v))},
  validate,
  apply,
  setProfile(id,profile){
   if(!profile)return;
   const a=avatars.get(id)||createAvatar(id,profile.avatar||'astronomer');
   const nextAv=profile.avatar||a.avatarId||'astronomer';
   const avChanged=nextAv!==a.avatarId;
   if(avChanged)buildAvatarMeshes(a,nextAv);
   const nextLabel=profile.name||a.label;
   if(nextLabel&&(nextLabel!==a.label||avChanged)){
    if(a.badge){a.badge.material.map.dispose();a.badge.material.dispose();a.root.remove(a.badge);}
    a.label=nextLabel;
    a.badge=makeBadge(nextLabel,a.trimHex);
    a.root.add(a.badge);
   }
  },
  receive(id,p){const a=avatars.get(id)||createAvatar(id);a.target=p.parts;},
  receiveSpell(id,s){
   spellOrigin.set(s[0],s[1],s[2]);
   spellDir.set(s[3],s[4],s[5]);
   if(spellDir.lengthSq()<1e-6)return;
   spellDir.normalize();
   spawnBolt(spellOrigin,spellDir,true);
  },
  receiveCandle(id,index,cooldown){hitCandle(index,cooldown,false);},
  remove(id){
   const a=avatars.get(id);if(!a)return;
   for(const m of a.mats)m.dispose();
   if(a.badge){a.badge.material.map.dispose();a.badge.material.dispose();}
   scene.remove(a.root);avatars.delete(id);
  },
  frame(dt){
   const alpha=1-Math.exp(-Math.max(0,dt)*16);
   for(const a of avatars.values())if(a.target){
    for(let index=0;index<4;index++){
     const obj=a.parts[index],p=a.target[index];
     obj.visible=!!p;if(!p)continue;
     scratchPos.set(p[0],p[1],p[2]);
     scratchQuat.set(p[3],p[4],p[5],p[6]).normalize();
     const snap=a.first||obj.position.distanceTo(scratchPos)>3||obj.userData.wasHidden;
     obj.position.lerp(scratchPos,snap?1:alpha);
     obj.quaternion.slerp(scratchQuat,snap?1:alpha);
    }
    if(a.badge){
     const head=a.parts[0];
     a.badge.visible=head.visible;
     if(head.visible)a.badge.position.set(head.position.x,head.position.y+.44,head.position.z);
    }
    for(let index=0;index<4;index++)a.parts[index].userData.wasHidden=!a.parts[index].visible;
    a.first=false;
   }
  }
 };
}
if(window.LibraryMultiplayer){
 libraryMP=window.LibraryMultiplayer.create(makeLibraryAdapter());
 libraryMP.setMenuHandler?.(()=>toggle());
 libraryMP.onStatus?.(()=>{if(panel.visible)drawPanel();});
}

let previousFrame=0,last=0
renderer.setAnimationLoop(ms=>{
 const t=ms*.001
 if(spinning)orb.rotation.y+=Math.min(.05,t-last)
 const session=renderer.xr.getSession()
 menuInput(session)
 storm(Math.max(0,Math.min(.1,t-last)))
 if(!panel.visible&&!libraryMP?.isLobbyOpen?.())walk(Math.max(0,Math.min(.05,t-last)),session)
 animateMagic(t,Math.max(0,Math.min(.08,t-last)))
 last=t
 flames.uniforms.clock.value=t
 fire.intensity=8+1.2*Math.sin(t*12)+Math.sin(t*21)
 candles.forEach((o,i)=>{
  o.position.y=4+.7*Math.sin(i)+.13*Math.sin(t+i)
  const {tip,glow}=o.userData
  const flicker=.12*Math.sin(t*11+i*3)+.067*Math.sin(t*23+i)
  tip.scale.y=1+flicker
  tip.rotation.z=.11*Math.sin(t*5+i)+.05*Math.sin(t*17+i)
  tip.rotation.x=.073*Math.sin(t*7+i)
  glow.scale.setScalar(.72+flicker*.55)
 })
 // Gentle vertical float for atmospheric dust motes
 motes.position.y=.12*Math.sin(t*.35)
 hands.forEach(f=>f())
 const frameDt=Math.min(.08,Math.max(0,t-previousFrame))
 previousFrame=t
 fly(frameDt);slideCards(frameDt)
 for(const g of globes)if(g.active)g.ball.rotation.y+=g.rate*frameDt*(g.lit?2.5:1)
 animateDoor(frameDt);doorRoomUpdate();libraryMP?.frame(frameDt)
 renderer.render(scene,camera)
})