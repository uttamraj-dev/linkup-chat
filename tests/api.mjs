import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import worker from '../worker/index.js';
const sqlite=new DatabaseSync(':memory:');sqlite.exec(fs.readFileSync(new URL('../drizzle/0000_linkup.sql',import.meta.url),'utf8'));
const DB={prepare(q){return {bind(...a){return {run:async()=>sqlite.prepare(q).run(...a),first:async()=>sqlite.prepare(q).get(...a),all:async()=>({results:sqlite.prepare(q).all(...a)})}}}},batch:async xs=>Promise.all(xs.map(x=>x.run()))};
const storage=new Map();const BUCKET={put:async(k,b,o)=>storage.set(k,{body:b,size:b.byteLength,customMetadata:o.customMetadata}),head:async k=>storage.get(k),get:async k=>storage.get(k)};
const users=[{id:crypto.randomUUID(),token:crypto.randomUUID()},{id:crypto.randomUUID(),token:crypto.randomUUID()}];
async function request(user,path,body,expected=200){const headers={'x-user':user.id,'x-token':user.token};if(body!==undefined&&!(body instanceof ArrayBuffer)){headers['content-type']='application/json';body=JSON.stringify(body)}const res=await worker.fetch(new Request('https://test.local/api/'+path,{method:body===undefined?'GET':'POST',headers,body}),{DB,BUCKET});assert.equal(res.status,expected,await res.clone().text());return res.headers.get('content-type')?.includes('application/json')?res.json():res.arrayBuffer()}
const r=await request(users[0],'room',{create:true,roomName:'Test group',name:'Alice',kind:'group'});
const room=r.id;await request(users[1],'sync?room='+room,undefined,403);await request(users[1],'room',{room,name:'Bob'});
await request(users[0],'message?room='+room,{body:'Hi Bob',id:crypto.randomUUID()});
let s=await request(users[1],'sync?room='+room);assert.equal(s.messages[0].body,'Hi Bob');assert.equal(s.members.length,2);
const f=await request(users[1],'upload?room='+room+'&name=sample.txt',new TextEncoder().encode('file test').buffer);
await request(users[1],'message?room='+room,{file:f.file});s=await request(users[0],'sync?room='+room);assert.equal(s.messages.at(-1).filename,'sample.txt');assert.equal(new TextDecoder().decode(await request(users[0],'file?room='+room+'&file='+f.file)),'file test');
await request(users[0],'signal?room='+room,{to:users[1].id,kind:'offer',payload:{callId:'test'}});
s=await request(users[1],'sync?room='+room);assert.equal(s.signals.length,1);await request(users[1],'ack?room='+room,{ids:[s.signals[0].id]});
assert.equal((await request(users[1],'sync?room='+room)).signals.length,0);
console.log('PASS: create/join, membership enforcement, message/presence sync, upload/download, signaling/ack');
// Membership is room-scoped: only joined users receive names and presence.
const outsider={id:crypto.randomUUID(),token:crypto.randomUUID()};
await request(outsider,'sync?room='+room,undefined,403);
const third=await request(outsider,'room',{create:true,roomName:'Other',name:'Other member',kind:'group'});
const roster=await request(users[0],'sync?room='+room);
assert.deepEqual(new Set(roster.members.map(x=>x.name)),new Set(['Alice','Bob']));
assert(roster.members.every(x=>Object.keys(x).sort().join(',')==='id,name,seen'));
const otherRoster=await request(outsider,'sync?room='+third.id);
assert.deepEqual(otherRoster.members.map(x=>x.name),['Other member']);
console.log('PASS: member roster is room-scoped and exposes no credential tokens');
