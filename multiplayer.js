// Transport-independent multiplayer & lobby layer for The Astronomer's Library (v0.18-dev).
// Supports:
//   1. Photon Cloud (via @photonengine/realtime-core over WSS — true internet multiplayer, up to 10 players)
//   2. Local BroadcastChannel (same-browser multi-tab fallback for offline/local testing)
//   3. Solo exploration mode
// Flow: Step 1 (Name + Room + Join) -> Step 2 (Exclusive Avatar Selection) -> Enter Library / Enter VR
(function(global){
"use strict";

// Built-in Photon Realtime App ID (public client identifier for Photon Cloud).
const DEFAULT_PHOTON_APP_ID="dc07e35d-9500-4357-ba4b-b933e5105eff";
const DEFAULT_PHOTON_REGION="au";
const PHOTON_PKG="@photonengine/realtime-core@6.0.1";
const PHOTON_APP_VERSION="astronomers-library-v0.18";
const MAX_PLAYERS=10;
const POSE_INTERVAL_MS=66;       // ~15 Hz when moving
const IDLE_HEARTBEAT_MS=500;     // 2 Hz heartbeat when stationary
const PEER_TIMEOUT_MS=10000;     // local BroadcastChannel peer timeout
const STORAGE_KEY="library.mp.v18";

// Photon custom event codes (1..100)
const EV_POSE=1;
const EV_SPELL=2;
const EV_CANDLE=3;
const EV_PROFILE=4;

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

// 10 distinct Astronomer's Library scholar archetypes (matches 10-player room cap).
const AVATARS=[
 {id:"archivist",    name:"Celestial Archivist", role:"Keeper of Catalogues",  color:"#8e2f42", trim:"#e6b865", glow:"#ffd98c", hat:"beret",     eye:"spectacles"},
 {id:"astronomer",   name:"Royal Astronomer",    role:"Master of the Lens",    color:"#24447e", trim:"#f0c76e", glow:"#9cd8ff", hat:"pointed",   eye:"none"},
 {id:"artificer",    name:"Brass Artificer",     role:"Clockwork & Optics",    color:"#855029", trim:"#eba84d", glow:"#ffca7a", hat:"cap",       eye:"goggles"},
 {id:"cartographer", name:"Star Cartographer",   role:"Chartmaker of Skies",   color:"#1b6066", trim:"#dfb868", glow:"#88f2e8", hat:"tricorn",   eye:"none"},
 {id:"keeper",       name:"Chronicle Keeper",    role:"Guardian of Vaults",    color:"#1f5b3b", trim:"#e2ba6a", glow:"#9cf0b5", hat:"hood",      eye:"none"},
 {id:"scribe",       name:"Lunar Scribe",        role:"Recorder of Eclipses",  color:"#53367c", trim:"#dad6ec", glow:"#d7c2ff", hat:"circlet",   eye:"none"},
 {id:"alchemist",    name:"Aether Alchemist",    role:"Scholar of Flame",      color:"#302d59", trim:"#db8f54", glow:"#c49bff", hat:"widebrim",  eye:"none"},
 {id:"apprentice",   name:"Optics Apprentice",   role:"Student of Meridian",   color:"#954e28", trim:"#f2ca77", glow:"#ffe29c", hat:"scholar",   eye:"monocle"},
 {id:"navigator",    name:"Solstice Navigator",  role:"Seeker of Stars",       color:"#8e2e56", trim:"#f1c46d", glow:"#ffadc9", hat:"astrolabe", eye:"none"},
 {id:"watchman",     name:"Night Watchman",      role:"Lantern-Bearer",        color:"#2f4c68", trim:"#d8b772", glow:"#a6e3ff", hat:"cowl",      eye:"none"}
];
const AVATAR_MAP=new Map(AVATARS.map(a=>[a.id,a]));

function avatarSvg(a){
 let hat="";
 if(a.hat==="pointed")hat=`<path d="M18 28 L32 6 L46 28 Z" fill="${a.color}" stroke="${a.trim}" stroke-width="2"/><ellipse cx="32" cy="28" rx="18" ry="4" fill="${a.color}" stroke="${a.trim}" stroke-width="1.6"/>`;
 else if(a.hat==="widebrim")hat=`<path d="M21 26 L26 11 L38 11 L43 26 Z" fill="${a.color}" stroke="${a.trim}" stroke-width="1.8"/><ellipse cx="32" cy="26" rx="22" ry="4.5" fill="${a.color}" stroke="${a.trim}" stroke-width="1.8"/>`;
 else if(a.hat==="beret")hat=`<ellipse cx="31" cy="22" rx="16" ry="8" fill="${a.color}" stroke="${a.trim}" stroke-width="1.8"/><circle cx="31" cy="14" r="2.2" fill="${a.trim}"/>`;
 else if(a.hat==="tricorn")hat=`<path d="M14 27 Q32 10 50 27 Q32 22 14 27 Z" fill="${a.color}" stroke="${a.trim}" stroke-width="1.8"/><circle cx="32" cy="20" r="2.5" fill="${a.trim}"/>`;
 else if(a.hat==="hood"||a.hat==="cowl")hat=`<path d="M15 44 Q15 13 32 13 Q49 13 49 44 Q42 35 32 35 Q22 35 15 44 Z" fill="${a.color}" stroke="${a.trim}" stroke-width="1.8"/>`;
 else if(a.hat==="circlet")hat=`<path d="M19 26 Q32 20 45 26" fill="none" stroke="${a.trim}" stroke-width="2.4"/><path d="M32 12 A6 6 0 1 0 36 22 A4.5 4.5 0 1 1 32 12 Z" fill="${a.glow}"/>`;
 else if(a.hat==="astrolabe")hat=`<circle cx="32" cy="18" r="9" fill="none" stroke="${a.trim}" stroke-width="2"/><ellipse cx="32" cy="18" rx="9" ry="3.5" fill="none" stroke="${a.glow}" stroke-width="1.4"/><circle cx="32" cy="18" r="2" fill="${a.glow}"/>`;
 else if(a.hat==="scholar")hat=`<polygon points="15,21 32,14 49,21 32,27" fill="${a.color}" stroke="${a.trim}" stroke-width="1.6"/><line x1="46" y1="22" x2="46" y2="33" stroke="${a.trim}" stroke-width="1.8"/>`;
 else hat=`<path d="M19 26 Q32 14 45 26 Z" fill="${a.color}" stroke="${a.trim}" stroke-width="1.8"/>`;

 let eye="";
 if(a.eye==="spectacles")eye=`<circle cx="27" cy="34" r="4" fill="none" stroke="${a.trim}" stroke-width="1.6"/><circle cx="37" cy="34" r="4" fill="none" stroke="${a.trim}" stroke-width="1.6"/><line x1="31" y1="34" x2="33" y2="34" stroke="${a.trim}" stroke-width="1.5"/>`;
 else if(a.eye==="goggles")eye=`<rect x="21" y="29" width="10" height="7" rx="3" fill="${a.glow}55" stroke="${a.trim}" stroke-width="1.8"/><rect x="33" y="29" width="10" height="7" rx="3" fill="${a.glow}55" stroke="${a.trim}" stroke-width="1.8"/>`;
 else if(a.eye==="monocle")eye=`<circle cx="37" cy="34" r="4.2" fill="${a.glow}33" stroke="${a.trim}" stroke-width="1.7"/><line x1="41" y1="37" x2="43" y2="47" stroke="${a.trim}" stroke-width="1.1"/>`;

 return `<svg viewBox="0 0 64 64" width="44" height="44" aria-hidden="true">`+
  `<circle cx="32" cy="32" r="30" fill="#141e2b" stroke="${a.trim}66" stroke-width="1.5"/>`+
  `<path d="M14 57 Q18 44 32 44 Q46 44 50 57 Z" fill="${a.color}" stroke="${a.trim}" stroke-width="1.6"/>`+
  `<ellipse cx="32" cy="34" rx="10.5" ry="12" fill="${a.color}cc" stroke="${a.glow}88" stroke-width="1.3"/>`+
  `<circle cx="27.5" cy="34" r="1.8" fill="${a.glow}"/><circle cx="36.5" cy="34" r="1.8" fill="${a.glow}"/>`+
  eye+hat+`</svg>`;
}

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
 return String(value||"").replace(/[\r\n\t|]/g," ").trim().slice(0,18);
}
function normalizeAvatar(value){
 const s=String(value||"").trim().toLowerCase();
 return AVATAR_MAP.has(s)?s:"";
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
   name:normalizeName(raw.name),
   avatar:normalizeAvatar(raw.avatar)
  };
 }catch{
  return {appId:"",region:"",mode:"photon",name:"",avatar:""};
 }
}
function saveConfig(cfg){
 try{global.localStorage?.setItem(STORAGE_KEY,JSON.stringify(cfg))}catch{}
}

function encodeProfile(name,avatar,entered){
 return `${normalizeName(name)}|${normalizeAvatar(avatar)}|${entered?1:0}`;
}
function decodeProfile(raw){
 if(typeof raw!=="string"||!raw)return null;
 const parts=raw.split("|");
 return {
  name:normalizeName(parts[0]||""),
  avatar:normalizeAvatar(parts[1]||""),
  entered:parts[2]==="1"
 };
}

function create(adapter){
 const id=makeId();
 const peers=new Map();   // peerKey -> { time, pose, name, avatar, entered, number }
 const shared=new Map();  // world state keys -> { key, value, clock, author }
 const avatarOwners=new Map(); // avatarId -> peerKey ("self" or peerKey)
 const params=new URLSearchParams(global.location?.search||"");
 const inlineCfg=global.LIBRARY_MULTIPLAYER_CONFIG||{};
 const saved=loadSavedConfig();

 let mode=params.get("mode")==="local"?"local":params.get("mode")==="photon"?"photon":saved.mode||"photon";
 let appId=normalizeAppId(params.get("appid")||params.get("photon")||inlineCfg.photonAppId||saved.appId||DEFAULT_PHOTON_APP_ID);
 let region=normalizeRegion(params.get("region")||inlineCfg.photonRegion||saved.region||DEFAULT_PHOTON_REGION)||"au";
 let playerName=normalizeName(params.get("name")||saved.name);
 let selectedAvatar=normalizeAvatar(saved.avatar);

 let transport=null; // "local" | "photon" | "solo" | null
 let connecting=false;
 let step="join";    // "join" | "avatar" | "playing"
 let entered=false;
 let vrSupported=false;
 let vrCallback=null;
 let menuCallback=null;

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

 const pageTitle=global.document?.title||"The Astronomer’s Library";
 const versionText=pageTitle.includes(" · ")?pageTitle.split(" · ").pop():"v0.18-dev";
 const hasBuiltinAppId=!!DEFAULT_PHOTON_APP_ID;

 // --- Styles for Start Screen Lobby + Minimal In-Game Pill ---
 const css=document.createElement("style");
 css.textContent=
  "#library-lobby{position:fixed;inset:0;z-index:30;display:flex;align-items:flex-start;justify-content:center;padding:16px;box-sizing:border-box;background:radial-gradient(ellipse at 50% 35%,rgba(14,20,33,.72),rgba(7,9,17,.92));backdrop-filter:blur(7px);color:#fff1d5;font:14px system-ui;overflow-y:auto}"+
  "#library-lobby[hidden]{display:none}"+
  ".lb-card{width:min(760px,100%);margin:auto;box-sizing:border-box;background:rgba(16,24,36,.94);border:1px solid #a9814d;border-radius:18px;padding:24px 26px;box-shadow:0 18px 54px #000b}"+
  ".lb-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:6px}"+
  ".lb-title{font:normal clamp(24px,4vw,36px) Georgia,serif;color:#ffdfaa;margin:0;letter-spacing:.03em}"+
  ".lb-ver{font:600 12px system-ui;padding:3px 9px;border-radius:999px;background:#253548;color:#ffd991}"+
  ".lb-sub{color:#c7d3e0;margin:0 0 18px;font-size:13.5px;line-height:1.45}"+
  ".lb-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;margin-bottom:14px}"+
  ".lb-field{display:flex;flex-direction:column;gap:5px}"+
  ".lb-field label{font-size:11.5px;font-weight:600;text-transform:uppercase;letter-spacing:.06em;color:#d6ba8c}"+
  ".lb-inline{display:flex;gap:6px}"+
  "#library-lobby input,#library-lobby select{background:#1f2d3d;color:#fff;border:1px solid #7d6243;border-radius:8px;padding:9px 11px;font:14px system-ui;min-width:0;width:100%;box-sizing:border-box}"+
  "#library-lobby input[data-field=room]{text-transform:uppercase;letter-spacing:.06em;font-weight:600}"+
  "#library-lobby input[data-field=appid]{font-family:ui-monospace,monospace;font-size:12px}"+
  ".lb-actions{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:16px}"+
  ".lb-btn{padding:10px 18px;border-radius:999px;border:1px solid #6b7d92;background:#26374b;color:#fff1d5;font:600 14px system-ui;cursor:pointer}"+
  ".lb-btn.primary{background:#ffd991;color:#28160c;border-color:#ffd991}"+
  ".lb-btn.vr{background:#7ee6ff;color:#0e2230;border-color:#7ee6ff}"+
  ".lb-btn:disabled{opacity:.45;cursor:not-allowed}"+
  ".lb-btn.small{padding:7px 12px;font-size:12.5px;border-radius:8px}"+
  ".lb-status{margin-top:12px;font-size:13px;color:#d3dccf;min-height:18px}"+
  ".lb-status.err{color:#ffadad}"+
  ".lb-adv{margin-top:10px;font-size:12px;color:#aebfd1}"+
  ".lb-adv summary{cursor:pointer;user-select:none}"+
  ".lb-roster{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 14px;align-items:center}"+
  ".lb-chip{font-size:12px;padding:3px 9px;border-radius:999px;background:#223246;border:1px solid #596f88;color:#e6eef7}"+
  ".lb-chip.self{border-color:#ffd991;color:#ffdfaa}"+
  ".lb-avatars{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:9px;margin:8px 0 4px}"+
  ".lb-av{display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px;padding:10px 7px;border-radius:12px;border:1.5px solid #44576d;background:#1a2636;color:#fff1d5;cursor:pointer;transition:transform .12s,border-color .12s,background .12s}"+
  ".lb-av:hover:not(:disabled){border-color:#e5b96b;background:#223247;transform:translateY(-1px)}"+
  ".lb-av.selected{border-color:#ffd991;background:#3a2f22;box-shadow:0 0 0 1px #ffd991}"+
  ".lb-av.taken{opacity:.44;cursor:not-allowed;background:#151d28;border-style:dashed}"+
  ".lb-av-name{font:600 12.5px Georgia,serif;line-height:1.2}"+
  ".lb-av-role{font-size:11px;color:#b8c7d8;line-height:1.2}"+
  ".lb-av-tag{font-size:10.5px;font-weight:600;padding:2px 6px;border-radius:999px;background:#293a4d;color:#ffd991;margin-top:2px}"+
  ".lb-av.taken .lb-av-tag{background:#3a242b;color:#ffb4be}"+
  ".lb-controls-note{margin-top:14px;padding-top:12px;border-top:1px solid #304257;font-size:12px;color:#b4c4d4;line-height:1.45}"+
  "#library-hud-pill{position:fixed;z-index:15;top:10px;left:10px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:6px 10px;border-radius:999px;background:rgba(16,24,36,.82);border:1px solid #98734b;color:#fff1d5;font:12px system-ui;box-shadow:0 3px 12px #0007;backdrop-filter:blur(5px)}"+
  "#library-hud-pill[hidden]{display:none}"+
  "#library-hud-pill .hp-dot{width:8px;height:8px;border-radius:50%;background:#6b7e94}"+
  "#library-hud-pill .hp-dot.live{background:#3fe0a5}"+
  "#library-hud-pill .hp-dot.local{background:#f0b64d}"+
  "#library-hud-pill button{padding:4px 9px;border-radius:999px;border:0;background:#2b3d52;color:#fff1d5;font:600 11.5px system-ui;cursor:pointer}"+
  "#library-hud-pill button.hp-vr{background:#ffd991;color:#28160c}";

 // --- Build Start Screen Lobby ---
 const lobby=document.createElement("div");
 lobby.id="library-lobby";
 lobby.innerHTML=
  `<div class="lb-card">`+
   `<div class="lb-head"><h1 class="lb-title">The Astronomer’s Library</h1><span class="lb-ver">${versionText}</span></div>`+
   `<div data-step="join">`+
    `<p class="lb-sub">Enter your name and room code to gather with fellow scholars, then choose your library avatar before stepping inside.</p>`+
    `<div class="lb-grid">`+
     `<div class="lb-field"><label for="lb-name">Your Name</label><input id="lb-name" data-field="name" placeholder="e.g. Bernard" maxlength="18" autocomplete="off"></div>`+
     `<div class="lb-field"><label for="lb-room">Room Code</label><div class="lb-inline"><input id="lb-room" data-field="room" placeholder="MERIDIAN" maxlength="12" autocomplete="off"><button type="button" class="lb-btn small" data-act="new">New</button></div></div>`+
     `<div class="lb-field"><label for="lb-mode">Session Mode</label><select id="lb-mode" data-field="mode"><option value="photon">Photon Cloud (Internet)</option><option value="local">Local Tabs (Same Browser)</option></select></div>`+
     `<div class="lb-field" data-photon-el><label for="lb-region">Server Region</label><select id="lb-region" data-field="region">${REGIONS.map(([c,l])=>`<option value="${c}">${l}</option>`).join("")}</select></div>`+
    `</div>`+
    (hasBuiltinAppId
     ?`<details class="lb-adv" data-photon-el><summary>Custom Photon App ID (optional)</summary><div class="lb-field" style="margin-top:6px"><input data-field="appid" placeholder="Using default project App ID" autocomplete="off" spellcheck="false"></div></details>`
     :`<div class="lb-field" data-photon-el><label>Photon Realtime App ID</label><input data-field="appid" placeholder="Photon Realtime App ID" autocomplete="off" spellcheck="false"></div>`)+
    `<div class="lb-actions">`+
     `<button type="button" class="lb-btn primary" data-act="join">Join Room</button>`+
     `<button type="button" class="lb-btn" data-act="solo">Explore Solo</button>`+
    `</div>`+
    `<div role="status" class="lb-status" data-status-join></div>`+
    `<div class="lb-controls-note"><strong>Controls once inside:</strong> Desktop: WASD + Shift to run · Drag to look · E for wand · Click to cast/interact · <strong>M</strong> for menu. Quest 3: Sticks to walk/turn · Grip to summon wand · Trigger to cast/teleport · <strong>Y</strong> for menu.</div>`+
   `</div>`+
   `<div data-step="avatar" hidden>`+
    `<p class="lb-sub" data-avatar-heading>Choose an available scholar avatar. Each character is exclusive to one player in the room.</p>`+
    `<div class="lb-roster" data-roster></div>`+
    `<div class="lb-avatars" data-avatar-grid></div>`+
    `<div class="lb-actions">`+
     `<button type="button" class="lb-btn primary" data-act="enter" disabled>Enter Library</button>`+
     `<button type="button" class="lb-btn vr" data-act="enter-vr" hidden disabled>Enter VR</button>`+
     `<button type="button" class="lb-btn small" data-act="copy">Copy Invite Link</button>`+
     `<button type="button" class="lb-btn small" data-act="back">Leave Room</button>`+
    `</div>`+
    `<div role="status" class="lb-status" data-status-avatar></div>`+
   `</div>`+
  `</div>`;

 // --- Build Minimal In-Game Corner Pill (replaces bulky overlay & bottom banner) ---
 const pill=document.createElement("div");
 pill.id="library-hud-pill";
 pill.hidden=true;
 pill.innerHTML=
  `<span class="hp-dot" data-hp-dot></span>`+
  `<span data-hp-text>Solo</span>`+
  `<button type="button" data-hp-act="menu">Menu (M)</button>`+
  `<button type="button" data-hp-act="copy" hidden>Copy link</button>`+
  `<button type="button" data-hp-act="vr" class="hp-vr" hidden>Enter VR</button>`;

 if(global.document){
  document.head.append(css);
  document.body.append(lobby);
  document.body.append(pill);
 }

 const joinStepEl=lobby.querySelector('[data-step="join"]');
 const avatarStepEl=lobby.querySelector('[data-step="avatar"]');
 const nameInput=lobby.querySelector('[data-field="name"]');
 const roomInput=lobby.querySelector('[data-field="room"]');
 const modeSelect=lobby.querySelector('[data-field="mode"]');
 const regionSelect=lobby.querySelector('[data-field="region"]');
 const appIdInput=lobby.querySelector('[data-field="appid"]');
 const photonEls=lobby.querySelectorAll('[data-photon-el]');
 const joinBtn=lobby.querySelector('[data-act="join"]');
 const soloBtn=lobby.querySelector('[data-act="solo"]');
 const freshBtn=lobby.querySelector('[data-act="new"]');
 const statusJoinEl=lobby.querySelector('[data-status-join]');
 const avatarHeadingEl=lobby.querySelector('[data-avatar-heading]');
 const rosterEl=lobby.querySelector('[data-roster]');
 const avatarGridEl=lobby.querySelector('[data-avatar-grid]');
 const enterBtn=lobby.querySelector('[data-act="enter"]');
 const enterVrBtn=lobby.querySelector('[data-act="enter-vr"]');
 const copyLobbyBtn=lobby.querySelector('[data-act="copy"]');
 const backBtn=lobby.querySelector('[data-act="back"]');
 const statusAvatarEl=lobby.querySelector('[data-status-avatar]');

 const hpDot=pill.querySelector('[data-hp-dot]');
 const hpText=pill.querySelector('[data-hp-text]');
 const hpMenuBtn=pill.querySelector('[data-hp-act="menu"]');
 const hpCopyBtn=pill.querySelector('[data-hp-act="copy"]');
 const hpVrBtn=pill.querySelector('[data-hp-act="vr"]');

 // Stop pointer events on lobby/pill from reaching the Three.js canvas
 for(const el of [lobby,pill]){
  el.addEventListener("pointerdown",e=>e.stopPropagation());
  el.addEventListener("pointerup",e=>e.stopPropagation());
 }

 // Initialize field values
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
 function effectiveName(){
  const n=normalizeName(nameInput.value)||playerName;
  if(n)return n;
  const num=photonClient?.localPlayer?.number;
  return num?`Scholar ${num}`:"Scholar";
 }

 function activePhotonNumbers(){
  if(transport!=="photon"||!photonRoom?.isActive)return null;
  const set=new Set();
  if(Array.isArray(photonRoom.players)){
   for(const pl of photonRoom.players)set.add(pl.number);
  }
  if(photonClient?.localPlayer?.number!=null)set.add(photonClient.localPlayer.number);
  return set;
 }

 function rebuildAvatarOwners(){
  avatarOwners.clear();
  const activeNums=activePhotonNumbers();
  // First record active remote peers' avatars
  for(const [peerKey,data] of peers){
   if(activeNums&&data.number!=null&&!activeNums.has(data.number))continue;
   if(data.avatar&&AVATAR_MAP.has(data.avatar)){
    const existing=avatarOwners.get(data.avatar);
    // Tie-break: lower actor number wins
    if(!existing||(data.number!=null&&peers.get(existing)?.number!=null&&data.number<peers.get(existing).number)){
     avatarOwners.set(data.avatar,peerKey);
    }
   }
  }
  // Check if our own selectedAvatar conflicts with a lower-numbered peer
  if(selectedAvatar){
   const holder=avatarOwners.get(selectedAvatar);
   if(holder&&holder!=="self"){
    const holderPeer=peers.get(holder);
    const myNum=photonClient?.localPlayer?.number;
    const iWin=(myNum!=null&&holderPeer?.number!=null&&myNum<holderPeer.number);
    if(iWin){
     avatarOwners.set(selectedAvatar,"self");
    }else{
     const prevName=AVATAR_MAP.get(selectedAvatar)?.name||selectedAvatar;
     const taker=holderPeer?.name||"another player";
     selectedAvatar="";
     if(step==="avatar")setStatus(statusAvatarEl,`${taker} just chose ${prevName} — please select another avatar.`,true);
     syncMyProfile();
    }
   }else{
    avatarOwners.set(selectedAvatar,"self");
   }
  }
 }

 function setStatus(el,text,isErr=false){
  el.textContent=text||"";
  el.className="lb-status"+(isErr?" err":"");
 }

 function getRoomBreakdown(){
  const localRoom=global.document?.body?.dataset?.room||"library";
  let library=entered&&localRoom==="library"?1:0;
  let observatory=entered&&localRoom==="observatory"?1:0;
  for(const data of peers.values()){
   if(!data.entered&&!data.pose)continue;
   if(data.pose?.roomId==="observatory")observatory++;
   else library++;
  }
  return {library,observatory};
 }

 function getSummary(){
  const count=transport==="photon"&&photonRoom?.isActive?photonRoom.playerCount:(transport==="local"?peers.size+1:1);
  return {
   connected:transport==="photon"||transport==="local",
   connecting,
   entered,
   lobbyOpen:step!=="playing",
   transport:transport||"solo",
   room,
   count,
   maxPlayers:MAX_PLAYERS,
   region:photonRegionUsed||effectiveRegion()||"",
   name:effectiveName(),
   avatar:selectedAvatar,
   rooms:getRoomBreakdown()
  };
 }

 function notify(){
  const info=getSummary();
  for(const fn of listeners){try{fn(info)}catch{}}
 }

 function renderAvatarStep(){
  rebuildAvatarOwners();
  const info=getSummary();
  const modeLabel=transport==="photon"?`Room ${room}${info.region?" · "+info.region:""} (${info.count}/${MAX_PLAYERS})`:
   transport==="local"?`Local room ${room} (${info.count} tab${info.count===1?"":"s"})`:"Solo exploration";
  avatarHeadingEl.textContent=`${modeLabel} — choose your scholar avatar before stepping inside.`;

  // Render room participant roster chips
  const chips=[];
  const myAvName=selectedAvatar?AVATAR_MAP.get(selectedAvatar)?.name:"choosing…";
  chips.push(`<span class="lb-chip self">${escapeHtml(effectiveName())} (${escapeHtml(myAvName)})</span>`);
  for(const [,data] of peers){
   const avLabel=data.avatar?AVATAR_MAP.get(data.avatar)?.name:"choosing…";
   chips.push(`<span class="lb-chip">${escapeHtml(data.name||"Scholar")} (${escapeHtml(avLabel)})</span>`);
  }
  rosterEl.innerHTML=chips.join("");

  // Render exclusive 10-avatar grid
  const cards=AVATARS.map(a=>{
   const owner=avatarOwners.get(a.id);
   const isSelf=owner==="self"||selectedAvatar===a.id;
   const isTaken=!!owner&&owner!=="self";
   const takerName=isTaken?(peers.get(owner)?.name||"Taken"):"";
   const cls="lb-av"+(isSelf?" selected":"")+(isTaken?" taken":"");
   const tag=isSelf?"Selected":isTaken?`Taken · ${escapeHtml(takerName)}`:"Available";
   return `<button type="button" class="${cls}" data-av="${a.id}" ${isTaken?"disabled":""}>`+
    avatarSvg(a)+
    `<span class="lb-av-name">${a.name}</span>`+
    `<span class="lb-av-role">${a.role}</span>`+
    `<span class="lb-av-tag">${tag}</span>`+
   `</button>`;
  });
  avatarGridEl.innerHTML=cards.join("");
  for(const btn of avatarGridEl.querySelectorAll("[data-av]")){
   btn.onclick=()=>claimAvatar(btn.dataset.av);
  }

  enterBtn.disabled=!selectedAvatar;
  enterVrBtn.hidden=!vrSupported;
  enterVrBtn.disabled=!selectedAvatar;
  copyLobbyBtn.hidden=(transport==="solo"||!room);
  backBtn.textContent=transport==="solo"?"Back":"Leave Room";
 }

 function escapeHtml(s){
  return String(s||"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
 }

 function renderUi(customMsg="",isErr=false){
  const isPhoton=modeSelect.value==="photon";
  for(const el of photonEls)el.hidden=!isPhoton;

  joinStepEl.hidden=(step!=="join");
  avatarStepEl.hidden=(step!=="avatar");
  lobby.hidden=(step==="playing");

  // Keep the old <aside> title/instructions hidden once lobby or gameplay owns the screen
  const aside=global.document?.querySelector?.("aside");
  if(aside)aside.hidden=true;

  if(step==="join"){
   joinBtn.disabled=connecting;
   soloBtn.disabled=connecting;
   nameInput.disabled=connecting;
   roomInput.disabled=connecting;
   modeSelect.disabled=connecting;
   regionSelect.disabled=connecting;
   appIdInput.disabled=connecting;
   freshBtn.disabled=connecting;
   if(customMsg)setStatus(statusJoinEl,customMsg,isErr);
   else if(connecting)setStatus(statusJoinEl,`Connecting to Photon Cloud (${room})…`,false);
   else setStatus(statusJoinEl,"",false);
  }else if(step==="avatar"){
   renderAvatarStep();
   if(customMsg)setStatus(statusAvatarEl,customMsg,isErr);
  }

  // Update minimal in-game corner pill
  const info=getSummary();
  pill.hidden=(step!=="playing");
  if(step==="playing"){
   if(transport==="photon"){
    const loc=info.rooms.observatory>0?` · ${info.rooms.library}L/${info.rooms.observatory}O`:"";
    hpDot.className="hp-dot live";
    hpText.textContent=`${room} · ${info.count}/${MAX_PLAYERS}${loc}`;
    hpCopyBtn.hidden=false;
   }else if(transport==="local"){
    hpDot.className="hp-dot local";
    hpText.textContent=`Local ${room} · ${info.count}`;
    hpCopyBtn.hidden=false;
   }else{
    hpDot.className="hp-dot";
    hpText.textContent="Solo";
    hpCopyBtn.hidden=true;
   }
   hpVrBtn.hidden=!vrSupported;
  }
  notify();
 }

 function persistUiConfig(){
  saveConfig({
   appId:normalizeAppId(appIdInput.value),
   region:normalizeRegion(regionSelect.value),
   mode:modeSelect.value,
   name:normalizeName(nameInput.value),
   avatar:selectedAvatar
  });
 }

 function dropPeer(peerId){
  const p=peers.get(peerId);
  if(p){
   peers.delete(peerId);
   adapter.remove(peerId);
  }
 }

 function clearPeers(){
  for(const peerId of [...peers.keys()])dropPeer(peerId);
  avatarOwners.clear();
 }

 function upsertPeerProfile(peerKey,profile,actorNum=null){
  const existing=peers.get(peerKey)||{time:performance.now(),pose:null,name:"",avatar:"",entered:false,number:actorNum};
  if(actorNum!=null)existing.number=actorNum;
  if(profile.name)existing.name=normalizeName(profile.name);
  if(profile.avatar!==undefined){
   const av=normalizeAvatar(profile.avatar);
   if(av||profile.avatar==="")existing.avatar=av;
  }
  if(typeof profile.entered==="boolean")existing.entered=profile.entered;
  existing.time=performance.now();
  peers.set(peerKey,existing);
  adapter.setProfile?.(peerKey,{
   name:existing.name||(existing.number?`Scholar ${existing.number}`:"Scholar"),
   avatar:existing.avatar||"astronomer"
  });
 }

 function syncMyProfile(previousAvatar=""){
  const myName=effectiveName();
  if(transport==="local"){
   localSend({kind:"profile",profile:{name:myName,avatar:selectedAvatar,entered}});
  }else if(transport==="photon"&&photonClient&&photonRoom?.isActive){
   const myNum=photonClient.localPlayer?.number;
   const patch={};
   if(previousAvatar&&previousAvatar!==selectedAvatar)patch["av:"+previousAvatar]=0;
   if(selectedAvatar&&myNum!=null)patch["av:"+selectedAvatar]=myNum;
   if(myNum!=null)patch["pn:"+myNum]=encodeProfile(myName,selectedAvatar,entered);
   try{photonRoom.setProperties(patch)}catch{}
   try{photonClient.sendEvent(EV_PROFILE,{name:myName,avatar:selectedAvatar,entered})}catch{}
  }
 }

 function claimAvatar(avatarId){
  const clean=normalizeAvatar(avatarId);
  if(!clean)return false;
  rebuildAvatarOwners();
  const holder=avatarOwners.get(clean);
  if(holder&&holder!=="self"){
   setStatus(statusAvatarEl,"That avatar is already taken by another scholar.",true);
   return false;
  }
  const prev=selectedAvatar;
  selectedAvatar=clean;
  persistUiConfig();
  syncMyProfile(prev);
  setStatus(statusAvatarEl,"",false);
  renderUi();
  return true;
 }

 function pickDefaultAvailableAvatar(){
  rebuildAvatarOwners();
  if(selectedAvatar&&(!avatarOwners.has(selectedAvatar)||avatarOwners.get(selectedAvatar)==="self")){
   claimAvatar(selectedAvatar);
   return;
  }
  for(const a of AVATARS){
   if(!avatarOwners.has(a.id)){
    claimAvatar(a.id);
    return;
   }
  }
 }

 function enterWorld(startVr=false){
  if(!selectedAvatar)pickDefaultAvailableAvatar();
  if(!selectedAvatar)return;
  entered=true;
  step="playing";
  hasPrevPose=false;
  syncMyProfile();
  if(transport==="photon"&&photonClient&&photonRoom?.isActive){
   const firstPose=adapter.capture();
   if(firstPose){
    const packed=packPose(firstPose);
    posePrev.set(packed);hasPrevPose=true;
    try{photonClient.sendEvent(EV_POSE,new Float32Array(packed))}catch{}
   }
  }
  renderUi();
  if(startVr&&vrCallback)vrCallback();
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
  let profileChanged=false;
  const myNum=photonClient?.localPlayer?.number;
  const activeNums=activePhotonNumbers();
  for(const [key,val] of Object.entries(props)){
   if(key.startsWith("pn:")){
    const num=Number(key.slice(3));
    if(!Number.isInteger(num)||num===myNum)continue;
    if(activeNums&&!activeNums.has(num))continue;
    const dec=decodeProfile(val);
    if(dec){
     upsertPeerProfile("p"+num,dec,num);
     profileChanged=true;
    }
    continue;
   }
   if(key.startsWith("av:")){
    const avId=normalizeAvatar(key.slice(3));
    if(!avId)continue;
    const num=Number(val);
    if(Number.isInteger(num)&&num>0&&num!==myNum&&(!activeNums||activeNums.has(num))){
     const pKey="p"+num;
     const existing=peers.get(pKey);
     if(!existing||existing.avatar!==avId){
      upsertPeerProfile(pKey,{avatar:avId},num);
      profileChanged=true;
     }
    }else if(num===0){
     for(const [,data] of peers){
      if(data.avatar===avId){data.avatar="";profileChanged=true;}
     }
    }
    continue;
   }
   if(!validStateValue(val)||!adapter.validate(key,val))continue;
   const prev=shared.get(key);
   if(prev&&prev.value===val)continue;
   shared.set(key,{key,value:val,clock:++clock,author:"photon"});
   adapter.apply(key,val);
  }
  if(profileChanged)renderUi();
 }

 // --- Local BroadcastChannel transport ---
 function localSend(msg){
  if(channel)channel.postMessage({...msg,from:id});
 }

 function localReceive(event){
  const m=event.data;
  if(!m||typeof m.from!=="string"||m.from===id)return;
  if(m.kind==="bye"){dropPeer(m.from);renderUi();return}
  if(m.kind==="hello"){
   if(m.profile)upsertPeerProfile(m.from,m.profile);
   localSend({
    kind:"snapshot",
    to:m.from,
    records:[...shared.values()],
    profile:{name:effectiveName(),avatar:selectedAvatar,entered}
   });
   if(entered){
    const p=adapter.capture();
    if(p)localSend({kind:"pose",pose:Array.from(packPose(p))});
   }
   renderUi();
   return;
  }
  if(m.kind==="snapshot"&&m.to===id){
   if(m.profile)upsertPeerProfile(m.from,m.profile);
   if(Array.isArray(m.records))m.records.forEach(applyRecord);
   renderUi();
   return;
  }
  if(m.kind==="profile"&&m.profile){
   upsertPeerProfile(m.from,m.profile);
   renderUi();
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
    const prevRoom=existing?.pose?.roomId;
    if(!existing)upsertPeerProfile(m.from,{name:"Tab",avatar:"astronomer",entered:true});
    const entry=peers.get(m.from);
    entry.time=performance.now();entry.pose=pose;entry.entered=true;
    adapter.receive(m.from,pose);
    if(!existing||prevRoom!==pose.roomId)renderUi();
   }
  }
 }

 function connectLocal(code){
  if(!global.BroadcastChannel){
   renderUi("Local tab testing is not supported in this browser.",true);
   return;
  }
  try{
   channel=new BroadcastChannel("astronomers-library-v18:"+code);
   channel.onmessage=localReceive;
   transport="local";
   room=code;
   entered=false;
   step="avatar";
   hasPrevPose=false;
   roomInput.value=room;
   localSend({kind:"hello",profile:{name:effectiveName(),avatar:"",entered:false}});
   pickDefaultAvailableAvatar();
   renderUi();
  }catch(e){
   channel=null;transport=null;room="";
   renderUi("Could not start local test: "+(e?.message||e),true);
  }
 }

 // --- Photon Realtime Core transport ---
 async function connectPhoton(code,key,preferredRegion){
  const validKey=normalizeAppId(key);
  if(!validKey){
   renderUi("Enter a valid Photon Realtime App ID or switch to Local Tabs.",true);
   return;
  }
  connecting=true;
  room=code;
  roomInput.value=code;
  renderUi("Loading Photon SDK…");
  try{
   const {mod,wasmUrl}=await loadPhotonSdk();
   if(!connecting)return;
   renderUi(`Connecting to Photon Cloud (${code})…`);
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

   const myName=effectiveName();
   if(typeof client.setPlayerName==="function"){
    try{client.setPlayerName(myName)}catch{}
   }

   client.on("playerJoined",({player})=>{
    if(!player||player.number===client.localPlayer?.number)return;
    const peerKey="p"+player.number;
    upsertPeerProfile(peerKey,{name:normalizeName(player.name)||`Scholar ${player.number}`},player.number);
    // Share our profile & pose with the newcomer immediately
    try{client.sendEvent(EV_PROFILE,{name:effectiveName(),avatar:selectedAvatar,entered})}catch{}
    if(entered){
     const cur=adapter.capture();
     if(cur&&photonRoom?.isActive){
      try{client.sendEvent(EV_POSE,new Float32Array(packPose(cur)))}catch{}
     }
    }
    renderUi();
   });

   client.on("playerLeft",({playerNumber})=>{
    const peerKey="p"+playerNumber;
    const leaving=peers.get(peerKey);
    dropPeer(peerKey);
    // Master client cleans up stale room properties so the avatar frees cleanly
    if(photonRoom?.isActive&&photonRoom.isMasterClient){
     const patch={["pn:"+playerNumber]:""};
     if(leaving?.avatar)patch["av:"+leaving.avatar]=0;
     try{photonRoom.setProperties(patch)}catch{}
    }
    renderUi();
   });

   client.on("roomPropertiesChanged",({changed})=>{
    applyPhotonProperties(changed);
   });

   client.on("disconnected",({cause})=>{
    if(transport!=="photon")return;
    if(cause==="timeoutDisconnect"&&photonClient===client){
     renderUi("Connection timed out · reconnecting…");
     client.reconnect().then(()=>{
      if(photonClient===client&&client.room?.isActive){
       photonRoom=client.room;
       applyPhotonProperties(photonRoom.customProperties);
       syncMyProfile();
       renderUi();
      }
     }).catch(()=>{
      stop("Disconnected from Photon Cloud.",true);
     });
    }else if(cause!=="clientDisconnect"){
     stop("Disconnected ("+cause+").",true);
    }
   });

   client.onEvent(EV_PROFILE,({senderNumber,data})=>{
    if(senderNumber===client.localPlayer?.number||!data||typeof data!=="object")return;
    upsertPeerProfile("p"+senderNumber,data,senderNumber);
    renderUi();
   });

   client.onEvent(EV_POSE,({senderNumber,data})=>{
    if(senderNumber===client.localPlayer?.number)return;
    const pose=unpackPose(data);
    if(!pose||!adapter.validPose(pose))return;
    const peerKey="p"+senderNumber;
    const existing=peers.get(peerKey);
    const prevRoom=existing?.pose?.roomId;
    if(!existing){
     const pl=photonRoom?.isActive?photonRoom.players?.find(p=>p.number===senderNumber):null;
     upsertPeerProfile(peerKey,{name:normalizeName(pl?.name)||`Scholar ${senderNumber}`,entered:true},senderNumber);
    }
    const entry=peers.get(peerKey);
    entry.time=performance.now();entry.pose=pose;entry.entered=true;
    adapter.receive(peerKey,pose);
    if(!existing||prevRoom!==pose.roomId)renderUi();
   });

   client.onEvent(EV_SPELL,({senderNumber,data})=>{
    if(senderNumber===client.localPlayer?.number)return;
    if(validSpell(data))adapter.receiveSpell?.("p"+senderNumber,data);
   });

   client.onEvent(EV_CANDLE,({senderNumber,data})=>{
    if(senderNumber===client.localPlayer?.number)return;
    if(validCandle(data))adapter.receiveCandle?.("p"+senderNumber,data.i,data.cd);
   });

   const connectOpts=myName?{username:myName}:{};
   if(preferredRegion){
    const regionsPromise=client.availableRegions();
    const connectPromise=client.connect(connectOpts);
    const list=await regionsPromise;
    const picked=list.find(r=>r.code.toLowerCase()===preferredRegion)?.code||list[0]?.code;
    if(picked)client.selectRegion(picked);
    await connectPromise;
    photonRegionUsed=picked||preferredRegion;
   }else{
    await client.connect(connectOpts);
    photonRegionUsed=client.bestRegion||"";
   }
   if(!connecting){try{await client.disconnect()}catch{} client.dispose();photonClient=null;return}

   renderUi(`Joining room ${code}…`);
   const joined=await client.joinOrCreateRoom("ALIB_"+code,{maxPlayers:MAX_PLAYERS,isVisible:false});
   if(!connecting){try{await client.disconnect()}catch{} client.dispose();photonClient=null;return}

   photonRoom=joined;
   transport="photon";
   connecting=false;
   entered=false;
   step="avatar";
   hasPrevPose=false;

   // Register existing players in the room
   if(Array.isArray(joined.players)){
    for(const pl of joined.players){
     if(pl.number!==client.localPlayer?.number){
      upsertPeerProfile("p"+pl.number,{name:normalizeName(pl.name)||`Scholar ${pl.number}`},pl.number);
     }
    }
   }
   // Read room customProperties (world state + existing profiles & avatar locks)
   applyPhotonProperties(joined.customProperties);
   // Auto-select preferred or first available avatar, then let player customize before entering
   pickDefaultAvailableAvatar();
   renderUi();
  }catch(e){
   connecting=false;
   if(photonClient){try{photonClient.dispose()}catch{} photonClient=null;}
   photonRoom=null;transport=null;photonRegionUsed="";
   const msg=e?.code?`Photon error (${e.code}): ${e.message}`:(e?.message||String(e));
   renderUi(msg,true);
  }
 }

 function stop(message="",isErr=false){
  connecting=false;
  entered=false;
  if(channel){
   try{localSend({kind:"bye"});channel.close()}catch{}
   channel=null;
  }
  if(photonClient){
   const c=photonClient;
   const r=photonRoom;
   const myNum=c.localPlayer?.number;
   if(r?.isActive&&myNum!=null){
    const patch={["pn:"+myNum]:""};
    if(selectedAvatar)patch["av:"+selectedAvatar]=0;
    try{r.setProperties(patch)}catch{}
   }
   photonClient=null;
   photonRoom=null;
   try{c.disconnect().catch(()=>{}).finally(()=>{try{c.dispose()}catch{}})}catch{try{c.dispose()}catch{}}
  }
  transport=null;
  photonRegionUsed="";
  clearPeers();
  shared.clear();
  room="";
  step="join";
  lastPose=0;
  lastHeartbeat=0;
  hasPrevPose=false;
  renderUi(message,isErr);
 }

 function connect(code,opts={}){
  if(transport||connecting)stop();
  const normalized=normalizeCode(code??roomInput.value);
  if(!normalized){
   renderUi("Enter a room code first (e.g. MERIDIAN).",true);
   roomInput.focus();
   return;
  }
  if(opts.name!==undefined)nameInput.value=normalizeName(opts.name);
  playerName=normalizeName(nameInput.value);
  const chosenMode=opts.mode||modeSelect.value;
  modeSelect.value=chosenMode;
  if(opts.region!==undefined&&REGIONS.some(([c])=>c===opts.region))regionSelect.value=opts.region;
  const chosenKey=normalizeAppId(opts.appId)||effectiveAppId();
  const chosenRegion=opts.region!==undefined?(opts.region==="auto"?"":normalizeRegion(opts.region)):effectiveRegion();
  appId=chosenKey;
  region=chosenRegion||"auto";
  persistUiConfig();
  if(chosenMode==="local")connectLocal(normalized);
  else connectPhoton(normalized,chosenKey,chosenRegion);
 }

 function startSolo(){
  if(transport||connecting)stop();
  playerName=normalizeName(nameInput.value);
  persistUiConfig();
  transport="solo";
  room="";
  entered=false;
  step="avatar";
  pickDefaultAvailableAvatar();
  renderUi();
 }

 function openLobby(){
  if(transport==="photon"||transport==="local"||transport==="solo"){
   step="avatar";
  }else{
   step="join";
  }
  renderUi();
 }

 // --- Public scene-facing API ---
 function publish(key,value){
  if((transport!=="photon"&&transport!=="local")||!adapter.validate(key,value)||!validStateValue(value))return;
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
  if(transport!=="photon"&&transport!=="local")return;
  const payload=new Float32Array([origin.x,origin.y,origin.z,dir.x,dir.y,dir.z,hue]);
  if(transport==="local"){
   localSend({kind:"spell",spell:Array.from(payload)});
  }else if(transport==="photon"&&photonClient&&photonRoom?.isActive){
   try{photonClient.sendEvent(EV_SPELL,payload)}catch{}
  }
 }

 function sendCandle(index,cooldown=20){
  if((transport!=="photon"&&transport!=="local")||!Number.isInteger(index)||index<0)return;
  const candle={i:index,cd:cooldown};
  if(transport==="local"){
   localSend({kind:"candle",candle});
  }else if(transport==="photon"&&photonClient&&photonRoom?.isActive){
   try{photonClient.sendEvent(EV_CANDLE,candle)}catch{}
  }
 }

 function frame(dt){
  if((transport==="photon"||transport==="local")&&entered){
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
       localSend({kind:"pose",pose:Array.from(packed)});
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
    if(changed)renderUi();
   }
  }
  adapter.frame(dt);
 }

 function buildInviteUrl(){
  const url=new URL(global.location.href);
  url.searchParams.set("room",room);
  url.searchParams.set("mode",transport==="local"?"local":"photon");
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
  return url.href;
 }

 function copyLink(btn){
  if(!room)return;
  global.navigator?.clipboard?.writeText(buildInviteUrl()).then(()=>{
   const prev=btn.textContent;btn.textContent="Copied!";
   setTimeout(()=>{btn.textContent=prev},1500);
  }).catch(()=>{});
 }

 // --- UI bindings ---
 freshBtn.onclick=()=>{
  roomInput.value=makeId().replace(/[^a-z0-9]/gi,"").slice(0,6).toUpperCase();
  roomInput.focus();
 };
 modeSelect.onchange=()=>{persistUiConfig();renderUi()};
 nameInput.onchange=()=>{playerName=normalizeName(nameInput.value);persistUiConfig()};
 appIdInput.onchange=()=>{appId=effectiveAppId();persistUiConfig()};
 regionSelect.onchange=()=>{region=normalizeRegion(regionSelect.value);persistUiConfig()};
 joinBtn.onclick=()=>connect(roomInput.value);
 soloBtn.onclick=()=>startSolo();
 enterBtn.onclick=()=>enterWorld(false);
 enterVrBtn.onclick=()=>enterWorld(true);
 copyLobbyBtn.onclick=()=>copyLink(copyLobbyBtn);
 backBtn.onclick=()=>stop();
 hpCopyBtn.onclick=()=>copyLink(hpCopyBtn);
 hpMenuBtn.onclick=()=>menuCallback?.();
 hpVrBtn.onclick=()=>vrCallback?.();

 for(const inp of [roomInput,nameInput]){
  inp.onkeydown=e=>{
   if(e.key==="Enter"&&step==="join"&&!connecting){e.preventDefault();connect(roomInput.value)}
  };
 }

 global.addEventListener?.("library-room-change",()=>{if(step==="playing")renderUi()});

 function setOverlayVisible(visible){
  if(step==="playing")pill.hidden=!visible;
 }

 function setVrSupport(supported,onEnterVr){
  vrSupported=!!supported;
  vrCallback=onEnterVr||null;
  renderUi();
 }

 function setMenuHandler(fn){
  menuCallback=fn||null;
 }

 function onStatus(fn){
  listeners.add(fn);
  return ()=>listeners.delete(fn);
 }

 renderUi();
 if(params.get("auto")==="1"&&fromUrl&&playerName){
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
  startSolo,
  claimAvatar,
  enterWorld,
  openLobby,
  stop,
  setOverlayVisible,
  setVrSupport,
  setMenuHandler,
  onStatus,
  getSummary,
  isLobbyOpen:()=>step!=="playing",
  get room(){return room},
  get transport(){return transport||"solo"},
  get connected(){return transport==="photon"||transport==="local"}
 };
}

global.LibraryMultiplayer={
 create,
 AVATARS,
 normalizeCode,
 normalizeAppId,
 normalizeName,
 normalizeAvatar,
 compare,
 packPose,
 unpackPose,
 poseDeltaExceeded
};
})(typeof window!=="undefined"?window:globalThis);
