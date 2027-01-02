// Transport-independent multiplayer layer for The Astronomer's Library (v0.17-dev).
// Supports:
//   1. Photon Cloud (via @photonengine/realtime-core over WSS — true internet multiplayer, up to 10 players)
//   2. Local BroadcastChannel (same-browser multi-tab fallback for offline/local testing)
(function(global){
"use strict";

// Built-in Photon Realtime App ID (public client identifier for Photon Cloud).
const DEFAULT_PHOTON_APP_ID="dc07e35d-9500-4357-ba4b-b933e5105eff";
const DEFAULT_PHOTON_REGION="au";
const PHOTON_PKG="@photonengine/realtime-core@6.0.1";
const PHOTON_APP_VERSION="astronomers-library-v0.17";
const MAX_PLAYERS=10;
const POSE_INTERVAL_MS=66;       // ~15 Hz when moving
const IDLE_HEARTBEAT_MS=500;     // 2 Hz heartbeat when stationary
const PEER_TIMEOUT_MS=10000;     // local BroadcastChannel peer timeout
const STORAGE_KEY="library.mp.v17";

// Photon custom event codes (1..100)
const EV_POSE=1;
const EV_SPELL=2;
const EV_CANDLE=3;

const REGIONS=[
 ["au","Australia (au)"],
 ["auto","Auto (Dashboard)"],
 ["us","US East (us)"],
 ["usw","US West (usw)"],
 ["eu","Europe (eu)"],
 ["asia","Singapore / Asia (asia)"],
 ["jp","Japan (jp)"],
 ["kr","South Korea (kr)"],
 ["in","India (in)"],
 ["sa","South America (sa)"]
];

function makeId(){
 return global.crypto?.randomUUID?.()||Math.random().toString(36).slice(2)+Date.now().toString(36);
}
function normalizeCode(code){
 return String(code||"").toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,12);
}
function normalizeAppId(value){
 const s=String(value||"").trim();
 return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)?s:"";
}
function normalizeRegion(value){
 return String(value||"").trim().toLowerCase().replace(/[^a-z0-9_-]/g,"").slice(0,12);
}
function normalizeName(value){
 return String(value||"").replace(/[\r\n\t]/g," ").trim().slice(0,18);
}
function compare(a,b){
 return !b||a.clock>b.clock||a.clock===b.clock&&a.author>b.author;
}
function validStateValue(v){
 return typeof v==="boolean"||(typeof v==="number"&&Number.isSafeInteger(v)&&v>=0&&v<=255);
}
function validSpell(v){
 return (Array.isArray(v)||ArrayBuffer.isView(v))&&v.length>=6&&
  Array.from(v.slice(0,6)).every(n=>typeof n==="number"&&Number.isFinite(n)&&Math.abs(n)<120);
}
function validCandle(v){
 return v&&typeof v==="object"&&Number.isInteger(v.i)&&v.i>=0&&v.i<64&&
  typeof v.cd==="number"&&Number.isFinite(v.cd)&&v.cd>=0&&v.cd<=60;
}

// Pack/unpack pose objects to a compact Float32Array(32) for low-bandwidth WSS delivery.
// Layout:
//   [0]      flags bitmask: bit0=head, bit1=hand0, bit2=hand1, bit3=wand, bit4=observatory
//   [1..7]   head   (px,py,pz, qx,qy,qz,qw)
//   [8..14]  hand0  (px,py,pz, qx,qy,qz,qw)
//   [15..21] hand1  (px,py,pz, qx,qy,qz,qw)
//   [22..28] wand   (px,py,pz, qx,qy,qz,qw)
//   [29..31] reserved (finger/grip hints & flags)
const poseOut=new Float32Array(32);
const posePrev=new Float32Array(32);

function packPose(pose,out=poseOut){
 out.fill(0);
 let flags=pose.roomId==="observatory"?16:0;
 const parts=pose.parts;
 for(let i=0;i<4;i++){
  const p=parts[i];
  if(!p)continue;
  flags|=(1<<i);
  const base=1+i*7;
  for(let j=0;j<7;j++)out[base+j]=p[j];
 }
 out[0]=flags;
 if(pose.meta){
  out[29]=pose.meta[0]||0;
  out[30]=pose.meta[1]||0;
  out[31]=pose.meta[2]||0;
 }
 return out;
}

function unpackPose(buf){
 if(!buf||buf.length<29)return null;
 const flags=Math.round(buf[0]);
 if(!Number.isFinite(flags)||(flags&1)===0)return null;
 const parts=[null,null,null,null];
 for(let i=0;i<4;i++){
  if(!(flags&(1<<i)))continue;
  const base=1+i*7;
  const p=new Array(7);
  for(let j=0;j<7;j++)p[j]=buf[base+j];
  parts[i]=p;
 }
 return {
  roomId:(flags&16)?"observatory":"library",
  parts,
  meta:buf.length>=32?[buf[29],buf[30],buf[31]]:null
 };
}

function poseDeltaExceeded(a,b){
 if(a[0]!==b[0])return true;
 for(let i=1;i<29;i++){
  if(Math.abs(a[i]-b[i])>0.0025)return true;
 }
 return false;
}

function resolveExport(v){
 if(typeof v==="string")return v;
 if(!v||typeof v!=="object")return "";
 return resolveExport(v.browser)||resolveExport(v.import)||resolveExport(v.default)||"";
}

// Dynamically load @photonengine/realtime-core from local vendor (if present) or jsDelivr/unpkg raw ESM.
// Resolving package.json avoids bundler path rewrites so realtimecore.wasm loads reliably alongside the module.
let photonSdkPromise=null;
async function loadPhotonSdk(){
 if(global.__PHOTON_REALTIME_CORE__)return global.__PHOTON_REALTIME_CORE__;
 if(photonSdkPromise)return photonSdkPromise;
 photonSdkPromise=(async()=>{
  const bases=[
   new URL("./vendor/realtime-core/",global.location?.href||"http://localhost/").href,
   `https://cdn.jsdelivr.net/npm/${PHOTON_PKG}/`,
   `https://unpkg.com/${PHOTON_PKG}/`
  ];
  let lastErr=null;
  for(const base of bases){
   try{
    const res=await fetch(base+"package.json",{mode:"cors"});
    if(!res.ok)continue;
    const pkg=await res.json();
    const entryRel=
     resolveExport(pkg.exports?.["."])||
     resolveExport(pkg.exports)||
     pkg.module||pkg.main||"index.mjs";
    const explicitWasm=resolveExport(pkg.exports?.["./realtimecore.wasm"]);
    const wasmRel=explicitWasm||entryRel.replace(/[^/]+$/,"realtimecore.wasm");
    const entryUrl=new URL(entryRel,base).href;
    let wasmUrl=new URL(wasmRel,base).href;
    if(!explicitWasm){
     try{
      const head=await fetch(wasmUrl,{method:"HEAD",mode:"cors"});
      if(!head.ok)wasmUrl="";
     }catch{wasmUrl="";}
    }
    const mod=await import(entryUrl);
    if(typeof mod.createRealtimeClient==="function"){
     return {mod,wasmUrl};
    }
   }catch(e){
    lastErr=e;
   }
  }
  photonSdkPromise=null;
  throw lastErr||new Error("Could not load @photonengine/realtime-core SDK");
 })();
 return photonSdkPromise;
}

function loadSavedConfig(){
 try{
  const raw=JSON.parse(global.localStorage?.getItem(STORAGE_KEY)||"{}");
  return {
   appId:normalizeAppId(raw.appId),
   region:normalizeRegion(raw.region),
   mode:raw.mode==="local"?"local":"photon",
   name:normalizeName(raw.name)
  };
 }catch{
  return {appId:"",region:"",mode:"photon",name:""};
 }
}
function saveConfig(cfg){
 try{global.localStorage?.setItem(STORAGE_KEY,JSON.stringify(cfg))}catch{}
}

function create(adapter){
 const id=makeId();
 const peers=new Map();
 const shared=new Map();
 const params=new URLSearchParams(global.location?.search||"");
 const inlineCfg=global.LIBRARY_MULTIPLAYER_CONFIG||{};
 const saved=loadSavedConfig();

 let mode=params.get("mode")==="local"?"local":params.get("mode")==="photon"?"photon":saved.mode||"photon";
 let appId=normalizeAppId(params.get("appid")||params.get("photon")||inlineCfg.photonAppId||saved.appId||DEFAULT_PHOTON_APP_ID);
 let region=normalizeRegion(params.get("region")||inlineCfg.photonRegion||saved.region||DEFAULT_PHOTON_REGION)||"au";
 let playerName=normalizeName(params.get("name")||saved.name);

 let transport=null; // "local" | "photon" | null
 let connecting=false;
 let channel=null;
 let photonClient=null;
 let photonRoom=null;
 let photonRegionUsed="";
 let room="";
 let lastPose=0;
 let lastHeartbeat=0;
 let hasPrevPose=false;
 let clock=0;
 const listeners=new Set();

 // --- Build compact, non-intrusive HUD overlay ---
 const ui=document.createElement("section");
 ui.id="library-multiplayer";
 const hasBuiltinAppId=!!DEFAULT_PHOTON_APP_ID;
 ui.innerHTML=
  '<div class="mp-head"><strong>Multiplayer</strong><span class="mp-badge" data-badge>Solo</span><button type="button" class="mp-toggle" data-act="collapse" aria-label="Collapse panel">–</button></div>'+
  '<div class="mp-body">'+
  '<div class="mp-row"><input data-field="room" aria-label="Room code" placeholder="Room code" maxlength="12" autocomplete="off"><button type="button" data-act="new">New</button><select data-field="mode" aria-label="Transport"><option value="photon">Photon Cloud</option><option value="local">Local tabs</option></select></div>'+
  '<div class="mp-row"><input data-field="name" aria-label="Display name" placeholder="Your name (optional)" maxlength="18" autocomplete="off"><select data-field="region" aria-label="Region" data-photon-el>'+
  REGIONS.map(([code,label])=>`<option value="${code}">${label}</option>`).join("")+
  '</select></div>'+
  (hasBuiltinAppId
   ?'<details class="mp-adv" data-photon-el><summary>Custom Photon App ID</summary><div class="mp-row"><input data-field="appid" aria-label="Photon Realtime App ID" placeholder="Default project App ID" autocomplete="off" spellcheck="false"></div></details>'
   :'<div class="mp-row" data-photon-el><input data-field="appid" aria-label="Photon Realtime App ID" placeholder="Photon Realtime App ID" autocomplete="off" spellcheck="false"></div>')+
  '<div class="mp-row"><button type="button" data-act="join" class="mp-primary">Join room</button><button type="button" data-act="leave" hidden>Leave</button><button type="button" data-act="copy" hidden>Copy link</button></div>'+
  '<div role="status" class="mp-status">Solo mode · enter a room code to play together</div>'+
  '</div>';

 const css=document.createElement("style");
 css.textContent=
  "#library-multiplayer{position:fixed;z-index:15;top:12px;left:12px;max-width:min(360px,calc(100vw - 24px));border:1px solid #98734b;border-radius:12px;background:#111923eb;color:#fff1d5;padding:9px 11px;font:13px system-ui;box-shadow:0 4px 18px #0008;backdrop-filter:blur(6px)}"+
  "#library-multiplayer.collapsed .mp-body{display:none}"+
  "#library-multiplayer .mp-head{display:flex;align-items:center;gap:8px}"+
  "#library-multiplayer strong{font:bold 15px Georgia;color:#ffdfaa}"+
  "#library-multiplayer .mp-badge{font:600 11px system-ui;padding:2px 7px;border-radius:999px;background:#253548;color:#d6e5f5}"+
  "#library-multiplayer .mp-badge.live{background:#1b5a46;color:#d4ffec}"+
  "#library-multiplayer .mp-badge.local{background:#5d4520;color:#ffe6b3}"+
  "#library-multiplayer .mp-toggle{margin-left:auto;padding:2px 8px;font-size:13px;background:#273342;color:#fff1d5;border:1px solid #5c6e82;border-radius:6px;cursor:pointer}"+
  "#library-multiplayer .mp-row{display:flex;gap:5px;flex-wrap:wrap;margin-top:7px;align-items:center}"+
  "#library-multiplayer input,#library-multiplayer select{background:#223040;color:#fff;border:1px solid #7d6243;border-radius:6px;padding:5px 7px;font:12px system-ui;min-width:0}"+
  "#library-multiplayer input[data-field=room]{width:96px;text-transform:uppercase;letter-spacing:.04em}"+
  "#library-multiplayer input[data-field=name]{flex:1 1 120px}"+
  "#library-multiplayer input[data-field=appid]{flex:1 1 180px;font-family:ui-monospace,monospace;font-size:11px}"+
  "#library-multiplayer select{flex:0 1 auto}"+
  "#library-multiplayer button{padding:5px 9px;font:600 12px system-ui;border-radius:6px;border:0;background:#33475e;color:#fff1d5;cursor:pointer}"+
  "#library-multiplayer button.mp-primary{background:#ffd991;color:#28160c}"+
  "#library-multiplayer button:disabled,#library-multiplayer input:disabled,#library-multiplayer select:disabled{opacity:.55;cursor:default}"+
  "#library-multiplayer details.mp-adv{margin-top:6px;font-size:11px;color:#b8c7d9}"+
  "#library-multiplayer details.mp-adv summary{cursor:pointer;user-select:none}"+
  "#library-multiplayer .mp-status{color:#d3dccf;font-size:12px;margin-top:7px;line-height:1.35}";

 if(global.document){
  document.head.append(css);
  document.body.append(ui);
 }

 const roomInput=ui.querySelector('[data-field="room"]');
 const nameInput=ui.querySelector('[data-field="name"]');
 const modeSelect=ui.querySelector('[data-field="mode"]');
 const appIdInput=ui.querySelector('[data-field="appid"]');
 const regionSelect=ui.querySelector('[data-field="region"]');
 const photonEls=ui.querySelectorAll('[data-photon-el]');
 const badgeEl=ui.querySelector('[data-badge]');
 const statusEl=ui.querySelector('[role="status"]');
 const joinBtn=ui.querySelector('[data-act="join"]');
 const leaveBtn=ui.querySelector('[data-act="leave"]');
 const copyBtn=ui.querySelector('[data-act="copy"]');
 const freshBtn=ui.querySelector('[data-act="new"]');
 const collapseBtn=ui.querySelector('[data-act="collapse"]');

 // Prevent HUD interactions from triggering canvas drag/click handlers
 ui.addEventListener("pointerdown",e=>e.stopPropagation());
 ui.addEventListener("pointerup",e=>e.stopPropagation());

 modeSelect.value=mode;
 nameInput.value=playerName;
 appIdInput.value=(appId&&appId!==DEFAULT_PHOTON_APP_ID)?appId:(hasBuiltinAppId?"":appId);
 regionSelect.value=REGIONS.some(([c])=>c===region)?region:"au";
 const fromUrl=normalizeCode(params.get("room"));
 if(fromUrl)roomInput.value=fromUrl;

 function effectiveAppId(){
  return normalizeAppId(appIdInput.value)||appId||DEFAULT_PHOTON_APP_ID;
 }
 function effectiveRegion(){
  const r=normalizeRegion(regionSelect.value);
  return r==="auto"?"":r;
 }
 function effectiveName(fallback){
  return normalizeName(nameInput.value)||fallback||"Observer";
 }

 function getRoomBreakdown(){
  const localRoom=global.document?.body?.dataset?.room||"library";
  let library=localRoom==="library"?1:0;
  let observatory=localRoom==="observatory"?1:0;
  for(const data of peers.values()){
   if(data.pose?.roomId==="observatory")observatory++;
   else library++;
  }
  return {library,observatory};
 }

 function getSummary(){
  const count=transport==="photon"&&photonRoom?.isActive?photonRoom.playerCount:peers.size+1;
  const rooms=getRoomBreakdown();
  return {
   connected:!!transport,
   connecting,
   transport:transport||"solo",
   room,
   count:transport?count:1,
   maxPlayers:MAX_PLAYERS,
   region:photonRegionUsed||effectiveRegion()||"",
   rooms,
   statusText:statusEl.textContent
  };
 }

 function notify(){
  const info=getSummary();
  for(const fn of listeners){try{fn(info)}catch{}}
 }

 function show(customMessage=""){
  const active=!!transport||connecting;
  const isPhoton=modeSelect.value==="photon";
  for(const el of photonEls)el.hidden=!isPhoton;
  roomInput.disabled=active;
  nameInput.disabled=active;
  modeSelect.disabled=active;
  appIdInput.disabled=active;
  regionSelect.disabled=active;
  freshBtn.hidden=active;
  joinBtn.hidden=active;
  leaveBtn.hidden=!active;
  copyBtn.hidden=!transport;

  const info=getSummary();
  if(connecting){
   badgeEl.textContent="Connecting…";
   badgeEl.className="mp-badge";
   statusEl.textContent=customMessage||`Connecting to Photon Cloud (${room})…`;
  }else if(transport==="photon"){
   const regTag=info.region?` · ${info.region}`:"";
   const locTag=info.rooms.observatory>0?` (${info.rooms.library} Lib / ${info.rooms.observatory} Obs)`:"";
   badgeEl.textContent=`Photon ${info.count}/${MAX_PLAYERS}`;
   badgeEl.className="mp-badge live";
   statusEl.textContent=customMessage||`Room ${room}${regTag} · ${info.count}/${MAX_PLAYERS} online${locTag}`;
  }else if(transport==="local"){
   badgeEl.textContent=`Local ${info.count}`;
   badgeEl.className="mp-badge local";
   statusEl.textContent=customMessage||`Local test ${room} · ${info.count} tab${info.count===1?"":"s"} (same browser only)`;
  }else{
   badgeEl.textContent="Solo";
   badgeEl.className="mp-badge";
   const targetRoom=normalizeCode(roomInput.value)||"a room";
   if(customMessage)statusEl.textContent=customMessage;
   else if(isPhoton&&!effectiveAppId())statusEl.textContent="Solo mode · enter a Photon Realtime App ID or switch to Local tabs";
   else if(isPhoton)statusEl.textContent=`Solo mode · Photon Cloud ready (${regionSelect.value}) · click Join for ${targetRoom}`;
   else statusEl.textContent=`Solo mode · Local tabs ready · click Join for ${targetRoom}`;
  }
  notify();
 }

 function dropPeer(peerId){
  if(peers.delete(peerId))adapter.remove(peerId);
 }

 function clearPeers(){
  for(const peerId of [...peers.keys()])dropPeer(peerId);
 }

 function setPeerName(peerId,name){
  const clean=normalizeName(name);
  if(!clean)return;
  const entry=peers.get(peerId);
  if(entry&&entry.name===clean)return;
  if(entry)entry.name=clean;
  else peers.set(peerId,{time:performance.now(),pose:null,name:clean});
  adapter.setName?.(peerId,clean);
 }

 // --- Shared state helpers ---
 function applyRecord(record){
  if(!record||typeof record.key!=="string"||!validStateValue(record.value)||
     !Number.isSafeInteger(record.clock)||typeof record.author!=="string"||
     !compare(record,shared.get(record.key)))return;
  if(!adapter.validate(record.key,record.value))return;
  clock=Math.max(clock,record.clock);
  shared.set(record.key,record);
  adapter.apply(record.key,record.value);
 }

 function applyPhotonProperties(props){
  if(!props||typeof props!=="object")return;
  for(const [key,val] of Object.entries(props)){
   if(!validStateValue(val)||!adapter.validate(key,val))continue;
   const prev=shared.get(key);
   if(prev&&prev.value===val)continue;
   shared.set(key,{key,value:val,clock:++clock,author:"photon"});
   adapter.apply(key,val);
  }
 }

 // --- Local BroadcastChannel transport ---
 function localSend(msg){
  if(channel)channel.postMessage({...msg,from:id});
 }

 function localReceive(event){
  const m=event.data;
  if(!m||typeof m.from!=="string"||m.from===id)return;
  if(m.kind==="bye"){dropPeer(m.from);show();return}
  if(m.kind==="hello"){
   if(m.name)setPeerName(m.from,m.name);
   localSend({kind:"snapshot",to:m.from,records:[...shared.values()],name:effectiveName("Tab")});
   const p=adapter.capture();
   if(p)localSend({kind:"pose",pose:Array.from(packPose(p)),name:effectiveName("Tab")});
   return;
  }
  if(m.kind==="snapshot"&&m.to===id&&Array.isArray(m.records)){
   if(m.name)setPeerName(m.from,m.name);
   m.records.forEach(applyRecord);
   return;
  }
  if(m.kind==="change"){applyRecord(m.record);return}
  if(m.kind==="spell"&&validSpell(m.spell)){
   adapter.receiveSpell?.(m.from,m.spell);
   return;
  }
  if(m.kind==="candle"&&validCandle(m.candle)){
   adapter.receiveCandle?.(m.from,m.candle.i,m.candle.cd);
   return;
  }
  if(m.kind==="pose"){
   const pose=Array.isArray(m.pose)?unpackPose(m.pose):m.pose;
   if(pose&&adapter.validPose(pose)){
    const existing=peers.get(m.from);
    const known=!!existing;
    const prevRoom=existing?.pose?.roomId;
    peers.set(m.from,{time:performance.now(),pose,name:m.name||existing?.name||""});
    adapter.receive(m.from,pose);
    if(m.name)adapter.setName?.(m.from,normalizeName(m.name));
    if(!known||prevRoom!==pose.roomId)show();
   }
  }
 }

 function connectLocal(code){
  if(!global.BroadcastChannel){
   show("Local tab testing is not supported in this browser.");
   return;
  }
  try{
   channel=new BroadcastChannel("astronomers-library-v17:"+code);
   channel.onmessage=localReceive;
   transport="local";
   room=code;
   hasPrevPose=false;
   roomInput.value=room;
   localSend({kind:"hello",name:effectiveName("Tab")});
   show();
  }catch(e){
   channel=null;transport=null;room="";
   show("Could not start local test: "+(e?.message||e));
  }
 }

 // --- Photon Realtime Core transport ---
 async function connectPhoton(code,key,preferredRegion){
  const validKey=normalizeAppId(key);
  if(!validKey){
   show("Enter a valid Photon Realtime App ID (UUID from Photon Dashboard), or switch to Local tabs.");
   return;
  }
  connecting=true;
  room=code;
  roomInput.value=code;
  show("Loading Photon SDK…");
  try{
   const {mod,wasmUrl}=await loadPhotonSdk();
   if(!connecting)return;
   show(`Connecting to Photon Cloud (${code})…`);
   const opts={
    appId:validKey,
    appVersion:PHOTON_APP_VERSION,
    protocol:"wss",
    disconnectTimeoutMs:20000,
    pingIntervalMs:1000,
    autoPump:{intervalMs:25}
   };
   if(wasmUrl)opts.wasm={url:wasmUrl};
   if(preferredRegion)opts.regionSelection="select";
   const client=await mod.createRealtimeClient(opts);
   if(!connecting){client.dispose();return}
   photonClient=client;
   const myName=normalizeName(nameInput.value);
   if(myName&&typeof client.setPlayerName==="function"){
    try{client.setPlayerName(myName)}catch{}
   }

   client.on("playerJoined",({player})=>{
    if(!player||player.number===client.localPlayer?.number)return;
    const peerKey="p"+player.number;
    const label=normalizeName(player.name)||`Observer ${player.number}`;
    setPeerName(peerKey,label);
    const cur=adapter.capture();
    if(cur&&photonRoom?.isActive){
     try{client.sendEvent(EV_POSE,new Float32Array(packPose(cur)))}catch{}
    }
    show();
   });

   client.on("playerLeft",({playerNumber})=>{
    dropPeer("p"+playerNumber);
    show();
   });

   client.on("roomPropertiesChanged",({changed})=>{
    applyPhotonProperties(changed);
   });

   client.on("disconnected",({cause})=>{
    if(transport!=="photon")return;
    if(cause==="timeoutDisconnect"&&photonClient===client){
     show("Connection timed out · reconnecting…");
     client.reconnect().then(()=>{
      if(photonClient===client&&client.room?.isActive){
       photonRoom=client.room;
       applyPhotonProperties(photonRoom.customProperties);
       show();
      }
     }).catch(()=>{
      stop("Disconnected from Photon Cloud.");
     });
    }else if(cause!=="clientDisconnect"){
     stop("Disconnected ("+cause+").");
    }
   });

   client.onEvent(EV_POSE,({senderNumber,data})=>{
    if(senderNumber===client.localPlayer?.number)return;
    const pose=unpackPose(data);
    if(!pose||!adapter.validPose(pose))return;
    const peerKey="p"+senderNumber;
    const existing=peers.get(peerKey);
    const known=!!existing;
    const prevRoom=existing?.pose?.roomId;
    const pl=photonRoom?.isActive?photonRoom.players?.find(p=>p.number===senderNumber):null;
    const label=existing?.name||normalizeName(pl?.name)||`Observer ${senderNumber}`;
    peers.set(peerKey,{time:performance.now(),pose,name:label});
    adapter.receive(peerKey,pose);
    adapter.setName?.(peerKey,label);
    if(!known||prevRoom!==pose.roomId)show();
   });

   client.onEvent(EV_SPELL,({senderNumber,data})=>{
    if(senderNumber===client.localPlayer?.number)return;
    if(validSpell(data))adapter.receiveSpell?.("p"+senderNumber,data);
   });

   client.onEvent(EV_CANDLE,({senderNumber,data})=>{
    if(senderNumber===client.localPlayer?.number)return;
    if(validCandle(data))adapter.receiveCandle?.("p"+senderNumber,data.i,data.cd);
   });

   if(preferredRegion){
    // Photon Realtime Core manual region selection runs availableRegions() + connect() concurrently.
    const regionsPromise=client.availableRegions();
    const connectPromise=client.connect();
    const list=await regionsPromise;
    const picked=list.find(r=>r.code.toLowerCase()===preferredRegion)?.code||list[0]?.code;
    if(picked)client.selectRegion(picked);
    await connectPromise;
    photonRegionUsed=picked||preferredRegion;
   }else{
    await client.connect();
    photonRegionUsed=client.bestRegion||"";
   }
   if(!connecting){try{await client.disconnect()}catch{} client.dispose();photonClient=null;return}

   show(`Joining room ${code}…`);
   const joined=await client.joinOrCreateRoom("ALIB_"+code,{maxPlayers:MAX_PLAYERS,isVisible:false});
   if(!connecting){try{await client.disconnect()}catch{} client.dispose();photonClient=null;return}

   photonRoom=joined;
   transport="photon";
   connecting=false;
   hasPrevPose=false;

   // Sync existing players & late-joiner room state immediately
   if(Array.isArray(joined.players)){
    for(const pl of joined.players){
     if(pl.number!==client.localPlayer?.number){
      const peerKey="p"+pl.number;
      const label=normalizeName(pl.name)||`Observer ${pl.number}`;
      peers.set(peerKey,{time:performance.now(),pose:null,name:label});
      adapter.setName?.(peerKey,label);
     }
    }
   }
   applyPhotonProperties(joined.customProperties);

   // Announce initial pose right away
   const firstPose=adapter.capture();
   if(firstPose){
    const packed=packPose(firstPose);
    posePrev.set(packed);hasPrevPose=true;
    try{client.sendEvent(EV_POSE,new Float32Array(packed))}catch{}
   }
   show();
  }catch(e){
   connecting=false;
   if(photonClient){try{photonClient.dispose()}catch{} photonClient=null;}
   photonRoom=null;transport=null;photonRegionUsed="";
   const msg=e?.code?`Photon error (${e.code}): ${e.message}`:(e?.message||String(e));
   show(msg);
  }
 }

 function stop(message=""){
  connecting=false;
  if(channel){
   try{localSend({kind:"bye"});channel.close()}catch{}
   channel=null;
  }
  if(photonClient){
   const c=photonClient;
   photonClient=null;
   photonRoom=null;
   try{c.disconnect().catch(()=>{}).finally(()=>{try{c.dispose()}catch{}})}catch{try{c.dispose()}catch{}}
  }
  transport=null;
  photonRegionUsed="";
  clearPeers();
  shared.clear();
  room="";
  lastPose=0;
  lastHeartbeat=0;
  hasPrevPose=false;
  show(message);
 }

 function persistUiConfig(){
  saveConfig({
   appId:normalizeAppId(appIdInput.value),
   region:normalizeRegion(regionSelect.value),
   mode:modeSelect.value,
   name:normalizeName(nameInput.value)
  });
 }

 function connect(code,opts={}){
  if(transport||connecting)stop();
  const normalized=normalizeCode(code??roomInput.value);
  if(!normalized){
   show("Enter a room code first (e.g. MERIDIAN).");
   roomInput.focus();
   return;
  }
  const chosenMode=opts.mode||modeSelect.value;
  modeSelect.value=chosenMode;
  if(opts.region!==undefined&&REGIONS.some(([c])=>c===opts.region))regionSelect.value=opts.region;
  if(opts.name!==undefined)nameInput.value=normalizeName(opts.name);
  const chosenKey=normalizeAppId(opts.appId)||effectiveAppId();
  const chosenRegion=opts.region!==undefined?(opts.region==="auto"?"":normalizeRegion(opts.region)):effectiveRegion();
  appId=chosenKey;
  region=chosenRegion||"auto";
  playerName=normalizeName(nameInput.value);
  persistUiConfig();
  if(chosenMode==="local")connectLocal(normalized);
  else connectPhoton(normalized,chosenKey,chosenRegion);
 }

 // --- Public scene-facing API ---
 function publish(key,value){
  if(!transport||!adapter.validate(key,value)||!validStateValue(value))return;
  const record={key,value,clock:Math.max(++clock,Date.now()),author:id};
  clock=record.clock;
  shared.set(key,record);
  if(transport==="local"){
   localSend({kind:"change",record});
  }else if(transport==="photon"&&photonRoom?.isActive){
   try{photonRoom.setProperties({[key]:value})}catch{}
  }
 }

 function sendSpell(origin,dir,hue=0.55){
  if(!transport)return;
  const payload=new Float32Array([origin.x,origin.y,origin.z,dir.x,dir.y,dir.z,hue]);
  if(transport==="local"){
   localSend({kind:"spell",spell:Array.from(payload)});
  }else if(transport==="photon"&&photonClient&&photonRoom?.isActive){
   try{photonClient.sendEvent(EV_SPELL,payload)}catch{}
  }
 }

 function sendCandle(index,cooldown=20){
  if(!transport||!Number.isInteger(index)||index<0)return;
  const candle={i:index,cd:cooldown};
  if(transport==="local"){
   localSend({kind:"candle",candle});
  }else if(transport==="photon"&&photonClient&&photonRoom?.isActive){
   try{photonClient.sendEvent(EV_CANDLE,candle)}catch{}
  }
 }

 function frame(dt){
  if(transport){
   const now=performance.now();
   if(now-lastPose>=POSE_INTERVAL_MS){
    const cur=adapter.capture();
    if(cur){
     const packed=packPose(cur);
     const moved=!hasPrevPose||poseDeltaExceeded(packed,posePrev);
     if(moved||now-lastHeartbeat>=IDLE_HEARTBEAT_MS){
      lastPose=now;
      lastHeartbeat=now;
      posePrev.set(packed);
      hasPrevPose=true;
      if(transport==="local"){
       localSend({kind:"pose",pose:Array.from(packed),name:effectiveName("Tab")});
      }else if(transport==="photon"&&photonClient&&photonRoom?.isActive){
       try{photonClient.sendEvent(EV_POSE,new Float32Array(packed))}catch{}
      }
     }
    }
   }
   if(transport==="local"){
    let changed=false;
    for(const [peerId,data] of peers){
     if(now-data.time>PEER_TIMEOUT_MS){dropPeer(peerId);changed=true}
    }
    if(changed)show();
   }
  }
  adapter.frame(dt);
 }

 // --- UI bindings ---
 freshBtn.onclick=()=>{
  roomInput.value=makeId().replace(/[^a-z0-9]/gi,"").slice(0,6).toUpperCase();
  roomInput.focus();
  show();
 };
 modeSelect.onchange=()=>{persistUiConfig();show()};
 nameInput.onchange=()=>{playerName=normalizeName(nameInput.value);persistUiConfig()};
 appIdInput.onchange=()=>{appId=effectiveAppId();persistUiConfig();show()};
 regionSelect.onchange=()=>{region=normalizeRegion(regionSelect.value);persistUiConfig();show()};
 joinBtn.onclick=()=>connect(roomInput.value);
 leaveBtn.onclick=()=>stop();
 copyBtn.onclick=()=>{
  const url=new URL(global.location.href);
  url.searchParams.set("room",room);
  url.searchParams.set("mode",transport||modeSelect.value);
  url.searchParams.set("auto","1");
  url.searchParams.delete("name");
  if(transport==="photon"){
   const reg=effectiveRegion();
   if(reg&&reg!==DEFAULT_PHOTON_REGION)url.searchParams.set("region",reg);
   else url.searchParams.delete("region");
   const customKey=normalizeAppId(appIdInput.value);
   if(customKey&&customKey!==DEFAULT_PHOTON_APP_ID)url.searchParams.set("appid",customKey);
   else url.searchParams.delete("appid");
  }
  global.navigator?.clipboard?.writeText(url.href).then(()=>{
   const prev=copyBtn.textContent;copyBtn.textContent="Copied!";
   setTimeout(()=>{copyBtn.textContent=prev},1500);
  }).catch(()=>{});
 };
 collapseBtn.onclick=()=>{
  const c=ui.classList.toggle("collapsed");
  collapseBtn.textContent=c?"+":"–";
 };
 roomInput.onkeydown=e=>{
  if(e.key==="Enter"&&!transport&&!connecting){e.preventDefault();connect(roomInput.value)}
 };
 nameInput.onkeydown=e=>{
  if(e.key==="Enter"&&!transport&&!connecting){e.preventDefault();connect(roomInput.value)}
 };

 // Refresh room counts when the local player crosses between library and observatory
 global.addEventListener?.("library-room-change",()=>{if(transport)show()});

 function setOverlayVisible(visible){
  ui.hidden=!visible;
 }

 function onStatus(fn){
  listeners.add(fn);
  return ()=>listeners.delete(fn);
 }

 show();
 if(params.get("auto")==="1"&&fromUrl){
  if(modeSelect.value==="local"||effectiveAppId()){
   setTimeout(()=>connect(fromUrl),0);
  }
 }

 global.addEventListener?.("pagehide",()=>stop());

 return {
  publish,
  sendSpell,
  sendCandle,
  frame,
  connect,
  stop,
  setOverlayVisible,
  onStatus,
  getSummary,
  get room(){return room},
  get transport(){return transport||"solo"},
  get connected(){return !!transport}
 };
}

global.LibraryMultiplayer={
 create,
 normalizeCode,
 normalizeAppId,
 normalizeName,
 compare,
 packPose,
 unpackPose,
 poseDeltaExceeded
};
})(typeof window!=="undefined"?window:globalThis);
