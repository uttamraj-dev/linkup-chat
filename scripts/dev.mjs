// Local development adapter. Production uses the real Cloudflare D1 and R2 bindings.
import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from '../worker/index.js';
const sqlite=new DatabaseSync(':memory:');
sqlite.exec(readFileSync(new URL('../drizzle/0000_linkup.sql',import.meta.url),'utf8'));
const DB={prepare(q){return {bind(...a){return {run:async()=>sqlite.prepare(q).run(...a),first:async()=>sqlite.prepare(q).get(...a),all:async()=>({results:sqlite.prepare(q).all(...a)})}}}},batch:async xs=>Promise.all(xs.map(x=>x.run()))};
const objects=new Map();const BUCKET={put:async(k,b,o)=>objects.set(k,{body:b,size:b.byteLength,customMetadata:o.customMetadata}),head:async k=>objects.get(k),get:async k=>objects.get(k)};
const arg=n=>process.argv.find(x=>x.startsWith('--'+n+'='))?.split('=')[1]||process.argv[process.argv.indexOf('--'+n)+1];
const port=Number(process.env.PORT|| (process.argv.includes('--port')||process.argv.some(x=>x.startsWith('--port='))?arg('port'):5173));
createServer(async(req,res)=>{
 try{
   const host=req.headers.host||'localhost:'+port;
   // Keep request origin the same as the preview request when forwarded.
   const origin=req.headers.origin;
   const proto=req.headers['x-forwarded-proto']|| (origin?new URL(origin).protocol.slice(0,-1):'http');
   const headers=new Headers();for(const [k,v] of Object.entries(req.headers))if(v!==undefined)headers.set(k,Array.isArray(v)?v.join(','):v);
   const chunks=[];for await(const c of req)chunks.push(c);
   const body=Buffer.concat(chunks);const result=await worker.fetch(new Request(proto+'://'+host+req.url,{method:req.method,headers,body:!['GET','HEAD'].includes(req.method)?body:undefined}),{DB,BUCKET});
   res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()));
 }catch(e){res.writeHead(500,{'content-type':'text/plain'});res.end(e.message)}
}).listen(port,'0.0.0.0',()=>console.log('LinkUp local dev running on port '+port+' (temporary demo storage)'));
