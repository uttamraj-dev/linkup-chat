import { rm, mkdir, copyFile, cp } from 'node:fs/promises';
const dist=new URL('../dist/', import.meta.url);
await rm(dist, {recursive:true, force:true});
await mkdir(new URL('server/', dist), {recursive:true});
await copyFile(new URL('../worker/index.js', import.meta.url), new URL('server/index.js', dist));
await cp(new URL('../drizzle/', import.meta.url), new URL('drizzle/', dist), {recursive:true});
console.log('Built dist/');
