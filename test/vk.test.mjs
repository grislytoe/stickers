import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

test('VK export uses square images, retries oversized WebP and selects a single PNG frame',async()=>{
  const calls=[];
  const context=vm.createContext({self:{postMessage(){}},importScripts(){}});
  vm.runInContext(await readFile(new URL('../docs/encoder-worker.js',import.meta.url),'utf8'),context);
  context.exec=async args=>calls.push(args);
  context.files={stat:()=>({size:calls.length===1?1048577:900}),readFile:()=>new Uint8Array(900),unlink(){}};
  vm.runInContext('core={FS:files}',context);
  const options={start:1,end:2,side:112,circle:true,format:'webp'};
  const result=await context.exportEmoji(1,options);
  assert.equal(result.size,900);
  assert.equal(calls.length,2);
  assert.ok(calls[0].includes('libwebp'));
  assert.match(calls[0][calls[0].indexOf('-vf')+1],/scale=112:112.*hypot/);
  for (const side of [28,56,112]) {
    const png=await context.exportEmoji(2,{...options,side,format:'png',circle:false});
    assert.equal(png.fps,0);
    const args=calls.at(-1);
    assert.equal(args[args.indexOf('-ss')+1],'1');
    assert.equal(args[args.indexOf('-frames:v')+1],'1');
    assert.ok(args[args.indexOf('-vf')+1].endsWith('scale='+side+':'+side+',setsar=1'));
  }
  await assert.rejects(context.exportEmoji(3,{...options,side:512}),/параметры/);
});
