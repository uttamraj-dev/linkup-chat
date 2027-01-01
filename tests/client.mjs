import assert from 'node:assert/strict';
import vm from 'node:vm';
import worker from '../worker/index.js';

const doc=await(await worker.fetch(new Request('https://test.local/'),{})).text();
assert.match(doc,/<input id="attachment" type="file" aria-label="Choose a document or file">/);
assert.match(doc,/<input id="mediafile" type="file" accept="image\/\*,video\/\*"/);
const js=doc.split('<script>')[1].split('</script>')[0];
class Classes{
  set=new Set();
  toggle(c,force){if(force===undefined)force=!this.set.has(c);force?this.set.add(c):this.set.delete(c);return force}
  add(...a){a.forEach(x=>this.set.add(x))}remove(...a){a.forEach(x=>this.set.delete(x))}contains(c){return this.set.has(c)}
}
class El{classList=new Classes();style={};attributes={};handlers={};dataset={};children=[];value='';textContent='';innerHTML='';disabled=false;
  setAttribute(k,v){this.attributes[k]=v}removeAttribute(k){delete this.attributes[k]}addEventListener(k,v){this.handlers[k]=v}querySelectorAll(){return []}append(x){this.children.push(x)}play(){return Promise.resolve()}
}
const elements=new Map(),el=id=>{if(!elements.has(id))elements.set(id,new El());return elements.get(id)};
const ls=new Map(),mic={kind:"audio",enabled:true,readyState:"live",stop(){this.readyState="ended"}},cam={kind:"video",enabled:true,readyState:"live",stop(){this.readyState="ended"}};let deferred, audioError=null, videoError=null, policyAllowed=true;let captureRequests=[];
class MockStream {constructor(tracks=[]){this.tracks=[...tracks]}getTracks(){return [...this.tracks]}getAudioTracks(){return this.tracks.filter(t=>t.kind==="audio")}getVideoTracks(){return this.tracks.filter(t=>t.kind==="video")}addTrack(t){this.tracks.push(t)}removeTrack(t){this.tracks=this.tracks.filter(x=>x!==t)}}
const streamMock=new MockStream([mic]);
const requestDevice=async (constraints)=>{captureRequests.push(constraints);if(constraints.audio){if(audioError)throw audioError;if(deferred)return deferred;mic.readyState="live";return new MockStream([mic])}if(videoError)throw videoError;cam.readyState="live";return new MockStream([cam])};
const outgoingSignals=[];
class MockPeer {constructor(){this.transceivers=[];this.connectionState="new"}
 addTransceiver(trackOrKind){const track=typeof trackOrKind==="string"?null:trackOrKind;const kind=track?.kind||trackOrKind;const sender={track,async replaceTrack(t){this.track=t}};const tx={receiver:{track:{kind}},sender,direction:"sendrecv"};this.transceivers.push(tx);return tx}
 getTransceivers(){return this.transceivers}
 async setRemoteDescription(desc){this.remoteDescription=desc;if(desc.type==="offer"&&!this.transceivers.length){this.addTransceiver("audio");if(desc.video)this.addTransceiver("video")}}
 async createOffer(){return {type:"offer",sdp:"test offer"}}
 async createAnswer(){return {type:"answer",sdp:"test answer"}}
 async setLocalDescription(desc){this.localDescription={...desc,toJSON:()=>desc}}
 close(){this.connectionState="closed"}
 async addIceCandidate(){}
}
const dom={getElementById:el,querySelectorAll:()=>[],createElement:()=>new El(),addEventListener:()=>{},permissionsPolicy:{allowsFeature:()=>policyAllowed}};
const win={};win.top=win;win.self=win;
const context=vm.createContext({console,crypto,Date,Blob,URL,Promise,Map,Set,window:win,document:dom,MediaStream:MockStream,RTCPeerConnection:MockPeer,isSecureContext:true,fetch:async (url,options)=>{outgoingSignals.push({url,options});return {ok:true,json:async()=>({ok:true})}},localStorage:{getItem:k=>ls.get(k),setItem:(k,v)=>ls.set(k,v)},location:{hash:'',origin:'https://test.local',pathname:'/'},setInterval:()=>1,setTimeout:()=>1,clearTimeout:()=>{},navigator:{mediaDevices:{getUserMedia:requestDevice}}});
vm.runInContext(js,context);
const run=src=>vm.runInContext(src,context);
run('toggleAttach()');assert(el('attachmenu').classList.contains('open'));assert.equal(el('attachbutton').attributes['aria-expanded'],'true');
run('selectAttachment(new Blob(["test demo file"],{type:"text/plain"}))'); // use a standard File-like name below
assert(el('filepending').classList.contains('visible'));
await run('pending=new Blob(["test demo file"],{type:"text/plain"});pending.name="demo.txt";$("composer").onsubmit({preventDefault(){}})');
assert.equal(run('current().messages.at(-1).filename'),'demo.txt');
assert.equal(run('pending'),null);
assert.equal(await run('getDemoFile(current().messages.at(-1).file).then(f=>f.text())'),'test demo file');
await run('download(current().messages.at(-1).file,"demo.txt")');
assert.equal(el('filepreviewbody').children.at(-1).download,'demo.txt');
run('setMute(current().id,28800000)');assert(run('isMuted(current().id)'));assert.match(el('status').innerHTML,/muted/i);
run('setMute(current().id,0)');assert(!run('isMuted(current().id)'));
run('call={demo:true,video:false,id:"mock",name:"Preview"};callUI("Preview","Local preview",false);');
await run('media(false)');
assert.equal(mic.enabled,true);
run('toggleTrack("audio")');
assert.equal(mic.enabled,false);assert.equal(el('mute').attributes['aria-pressed'],'true');assert.match(el('devicestatus').innerHTML,/Microphone muted/);
run('toggleTrack("audio")');assert.equal(mic.enabled,true);assert.equal(el('mute').attributes['aria-pressed'],'false');
run('endCall(false);call={demo:true,video:false,id:"pending",name:"Preview"};callUI("Preview","Local preview",false);');
let resolve;deferred=new Promise(r=>resolve=r);const waiting=run('media(false)');run('toggleTrack("audio")');assert.match(el('devicestatus').innerHTML,/start muted/);mic.readyState="live";resolve(streamMock);await waiting;assert.equal(mic.enabled,false);
deferred=null;
run('endCall(false);call={demo:true,video:true,id:"camera-fail",name:"Preview"};callUI("Preview","Local preview",true);');videoError=Object.assign(Error("Denied camera"),{name:"NotAllowedError"});captureRequests=[];
assert.equal(await run("media(true)"),true);assert.equal(run('getLiveTracks("audio").length'),1);assert.equal(run('getLiveTracks("video").length'),0);
assert.equal(captureRequests.length,2);assert.equal(captureRequests[0].video,false);assert.equal(captureRequests[1].audio,false);
assert.match(el("devicestatus").innerHTML,/Microphone on/);assert.match(el("devicestatus").innerHTML,/Camera permission blocked/);assert(!el("devicehelp").classList.contains("hidden"));
videoError=null;await run('retryMedia()');assert.equal(run('getLiveTracks("video").length'),1);assert(el("devicehelp").classList.contains("hidden"));
run('endCall(false);call={demo:true,video:true,id:"mic-fail",name:"Preview"};callUI("Preview","Local preview",true);');audioError=Object.assign(Error("Denied mic"),{name:"NotAllowedError"});assert.equal(await run("media(true)"),true);assert.equal(run('getLiveTracks("audio").length'),0);assert.equal(run('getLiveTracks("video").length'),1);assert.match(el("devicehelptitle").textContent,/Microphone permission is off/);
audioError=null;await run('retryMedia()');assert.equal(run('getLiveTracks("audio").length'),1);assert(el("devicehelp").classList.contains("hidden"));
run('endCall(false);call={demo:true,video:false,id:"policy-fail",name:"Preview"};callUI("Preview","Local preview",false);');policyAllowed=false;win.top={};captureRequests=[];assert.equal(await run("media(false)"),false);assert.equal(captureRequests.length,0);assert.match(el("devicehelptext").textContent,/standalone browser/);assert.match(el("devicestatus").innerHTML,/blocked in preview/);assert.equal(el("openbrowser").href,"https://test.local/");
policyAllowed=true;win.top=win;await run('retryMedia()');assert.equal(run('getLiveTracks("audio").length'),1);
run('endCall(false);call={demo:true,video:false,id:"notfound",name:"Preview"};callUI("Preview","Local preview",false);');audioError=Object.assign(Error("No device"),{name:"NotFoundError"});assert.equal(await run("media(false)"),false);assert.match(el("devicehelptitle").textContent,/No microphone detected/);audioError=null;
run('endCall(false);call={demo:true,video:false,id:"busy",name:"Preview"};callUI("Preview","Local preview",false);');audioError=Object.assign(Error("Busy"),{name:"NotReadableError"});assert.equal(await run("media(false)"),false);assert.match(el("devicehelptitle").textContent,/busy or unavailable/);audioError=null;run("endCall(false)");
audioError=Object.assign(Error("Denied mic"),{name:"NotAllowedError"});run('call={video:true,id:"real-video",name:"Peer",room:"room",peer:"peer"};callUI("Peer","Checking",true);');assert.equal(await run("media(true)"),true);
await run("connectCall()");assert.equal(run('pc.getTransceivers().length'),2);assert.equal(run('pc.getTransceivers().find(t=>t.receiver.track.kind==="audio").sender.track'),null);assert.equal(run('pc.getTransceivers().find(t=>t.receiver.track.kind==="video").sender.track.kind'),"video");
assert.equal(JSON.parse(outgoingSignals.at(-1).options.body).kind,"offer");
audioError=null;await run("retryMedia()");assert.equal(run('pc.getTransceivers().find(t=>t.receiver.track.kind==="audio").sender.track.kind'),"audio");
run("endCall(false)");
run('call={video:true,id:"real-answer",name:"Peer",room:"room",peer:"peer",offer:{type:"offer",sdp:"test",video:true}};callUI("Peer","Checking",true);');await run("media(true)");await run("connectCall()");assert.equal(JSON.parse(outgoingSignals.at(-1).options.body).kind,"answer");assert.equal(run('pc.getTransceivers().find(t=>t.receiver.track.kind==="audio").sender.track.kind'),"audio");run("endCall(false)");
console.log('PASS: attachment menu, sample files, preview/download link, chat notification mute, captured audio mute/unmute, mute before permission, split media requests, camera-denial fallback, microphone-denial recovery, preview policy check, missing and busy device diagnostics, live offer/answer and microphone track recovery');
// Member roster: sample members are clearly identified and not counted online.
assert.match(doc,/id="membertrigger"/);
assert.match(el('membercount').innerHTML,/3 members · sample/);
run('showMembers()');
assert.match(el('membermodalbody').innerHTML,/Sample conversation/);
assert.match(el('membermodalbody').innerHTML,/Maya Sharma/);
assert.doesNotMatch(el('membermodalbody').innerHTML,/2 online/);
run('closeModal();rooms.unshift({id:"member-room",name:"Friends",kind:"group"});active="member-room";members=[];messages=[];render(true)');
assert.match(el('membernames').textContent,/Waiting/);
run('members=[{id:profile.id,name:"My Name",seen:Date.now()},{id:"peer",name:"Asha",seen:Date.now()},{id:"old",name:"Ravi",seen:Date.now()-30000}];render(true);showMembers()');
assert.match(el('membercount').innerHTML,/3 members/);
assert.match(el('membercount').innerHTML,/2 online/);
assert.match(el('membernames').textContent,/Asha/);
assert.match(el('membermodalbody').innerHTML,/My Name/);
assert.match(el('membermodalbody').innerHTML,/\(you\)/);
assert.match(el('membermodalbody').innerHTML,/Ravi[\s\S]*?Offline/);
run('members.push({id:"new",name:"<New Member>",seen:Date.now()});render()');
assert.match(el('membercount').innerHTML,/4 members/);
assert.match(el('membermodalbody').innerHTML,/&lt;New Member&gt;/);
assert.doesNotMatch(el('membermodalbody').innerHTML,/<New Member>/);
run('members.find(p=>p.id==="peer").seen=Date.now()-30000;render()');
assert.match(el('membermodalbody').innerHTML,/Asha[\s\S]*?Offline/);
assert.match(el('membercount').innerHTML,/2 online/);
run('closeModal();rooms.unshift({id:"other-room",name:"Other room",kind:"direct"});active="other-room";members=[{id:profile.id,name:"My Name",seen:Date.now()}];render(true);showMembers()');
assert.match(el('membercount').innerHTML,/1 member/);
assert.doesNotMatch(el('membermodalbody').innerHTML,/Asha|Ravi|New Member/);
assert.match(el('membermodalbody').innerHTML,/My Name/);
console.log('PASS: member summary, sample labels, actual roster, live join updates, offline status, escaping, room isolation');
