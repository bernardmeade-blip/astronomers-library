// Local-only prototype. The scene adapter is intentionally transport-independent.
(function(global){
"use strict";
function makeId(){return global.crypto?.randomUUID?.()||Math.random().toString(36).slice(2)+Date.now()}
function normalizeCode(code){return String(code||"").toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,12)}
function compare(a,b){return !b||a.clock>b.clock||a.clock===b.clock&&a.author>b.author}
function create(adapter){
 const id=makeId(),peers=new Map(),shared=new Map();
 let channel=null,room="",lastPose=0,clock=0,closed=false;
 const ui=document.createElement("section");ui.id="library-multiplayer";
 ui.innerHTML='<strong>Multiplayer prototype</strong><div class="mp-controls"><input aria-label="Session code" placeholder="Room code" maxlength="12" autocomplete="off"><button type="button" data-act="new">New code</button><button type="button" data-act="join">Join local test</button><button type="button" data-act="leave" hidden>Leave</button></div><div role="status">Solo mode · local test only (same browser and origin)</div>';
 const css=document.createElement("style");css.textContent="#library-multiplayer{position:fixed;z-index:15;top:12px;left:12px;max-width:calc(100vw - 48px);border:1px solid #98734b;border-radius:12px;background:#111923e8;color:#fff1d5;padding:10px 12px;font:13px system-ui;box-shadow:0 4px 18px #0007}#library-multiplayer strong{font:bold 15px Georgia}#library-multiplayer input{width:95px;background:#273342;color:white;border:1px solid #98734b;border-radius:5px;padding:6px;font:13px system-ui;text-transform:uppercase}#library-multiplayer button{padding:6px 8px;font:12px system-ui;border-radius:6px}#library-multiplayer .mp-controls{display:flex;gap:5px;flex-wrap:wrap;margin:7px 0}#library-multiplayer [role=status]{color:#d3dccf;font-size:12px}";
 document.head.append(css);document.body.append(ui);
 const input=ui.querySelector("input"),status=ui.querySelector("[role=status]"),join=ui.querySelector('[data-act="join"]'),leave=ui.querySelector('[data-act="leave"]'),fresh=ui.querySelector('[data-act="new"]');
 function show(){status.textContent=channel?"Local test "+room+" · "+(peers.size+1)+" participant"+(peers.size?"s":"")+" (same browser only)":"Solo mode · local test only (same browser and origin)";input.disabled=!!channel;join.hidden=!!channel;fresh.hidden=!!channel;leave.hidden=!channel}
 function send(message){if(channel)channel.postMessage({...message,from:id})}
 function drop(peer){if(peers.delete(peer))adapter.remove(peer)}
 function stop(){
  if(channel){send({kind:"bye"});channel.close();channel=null}
  for(const peer of peers.keys())drop(peer);
  shared.clear();room="";lastPose=0;show();
 }
 function apply(record){
  if(!record||typeof record.key!=="string"||typeof record.value!=="boolean"||!Number.isSafeInteger(record.clock)||typeof record.author!=="string"||!compare(record,shared.get(record.key)))return;
  if(!adapter.validate(record.key))return;
  clock=Math.max(clock,record.clock);shared.set(record.key,record);adapter.apply(record.key,record.value);
 }
 function receive(event){
  const m=event.data;if(!m||typeof m.from!=="string"||m.from===id)return;
  if(m.kind==="bye"){drop(m.from);show();return}
  if(m.kind==="hello"){send({kind:"snapshot",to:m.from,records:[...shared.values()]});send({kind:"pose",pose:adapter.capture()});return}
  if(m.kind==="snapshot"&&m.to===id&&Array.isArray(m.records)){m.records.forEach(apply);return}
  if(m.kind==="change"){apply(m.record);return}
  if(m.kind==="pose"&&adapter.validPose(m.pose)){
   const known=peers.has(m.from);peers.set(m.from,{time:performance.now(),pose:m.pose});
   adapter.receive(m.from,m.pose);if(!known)show();
  }
 }
 function connect(code){
  room=normalizeCode(code);
  if(!room){status.textContent="Enter a room code first.";return}
  if(!global.BroadcastChannel){status.textContent="Local tab testing is not supported in this browser.";return}
  try{channel=new BroadcastChannel("astronomers-library-v15:"+room);channel.onmessage=receive;input.value=room;send({kind:"hello"});show()}
  catch(e){channel=null;status.textContent="Could not start local test: "+e.message}
 }
 fresh.onclick=()=>{input.value=makeId().replace(/[^a-z0-9]/gi,"").slice(0,6).toUpperCase();input.focus()};
 join.onclick=()=>connect(input.value);
 leave.onclick=stop;
 input.onkeydown=e=>{if(e.key==="Enter"&&!channel){e.preventDefault();connect(input.value)}};
 const fromUrl=normalizeCode(new URLSearchParams(location.search).get("room"));if(fromUrl)input.value=fromUrl;
 function publish(key,value){
  if(!channel||!adapter.validate(key)||typeof value!=="boolean")return;
  const record={key,value,clock:Math.max(++clock,Date.now()),author:id};clock=record.clock;
  shared.set(key,record);send({kind:"change",record});
 }
 function frame(dt){
  if(!channel)return;
  const now=performance.now();
  if(now-lastPose>=66){lastPose=now;send({kind:"pose",pose:adapter.capture()})}
  let changed=false;for(const [peer,data] of peers)if(now-data.time>8000){drop(peer);changed=true}
  if(changed)show();adapter.frame(dt);
 }
 global.addEventListener("pagehide",stop);return {publish,frame,stop,get room(){return room}};
}
global.LibraryMultiplayer={create,normalizeCode,compare};
})(window);
