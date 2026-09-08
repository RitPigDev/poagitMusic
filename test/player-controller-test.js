'use strict';
const assert=require('node:assert');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const Module=require('node:module');
const root=path.resolve(__dirname,'..');
const originalLoad=Module._load;
Module._load=function(request,parent,isMain){
  if(request==='electron') return {app:{getAppPath:()=>root,isPackaged:false}};
  return originalLoad.call(this,request,parent,isMain);
};
process.env.POAGIT_VLC_PATH=path.join(root,'test','fake-vlc-runtime');
const {Store}=require('../src/main/store');
const {PlayerController}=require('../src/main/player');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'poagit-player-'));
const store=new Store(dir);
store.upsertTracks([
  {id:'a',path:'/Music/a.flac',title:'A',artist:'Artist',album:'Album',duration:240},
  {id:'b',path:'/Music/b.flac',title:'B',artist:'Artist',album:'Album',duration:200}
]);
const updates=[];
const p=new PlayerController(store,s=>updates.push(s));
assert.strictEqual(p.vlcInfo.ready,true,p.vlcInfo.error);
(async()=>{
  let s=await p.playTrack('a',['a','b']);
  assert.strictEqual(s.current.id,'a'); assert.strictEqual(s.queue.length,2);
  assert.strictEqual(store.state.tracks.a.playCount,1);
  s=p.seek(42.25); assert(Math.abs(s.time-42.25)<0.001);
  s=p.setVolume(73); assert.strictEqual(s.volume,73); assert.strictEqual(store.state.prefs.volume,73);
  s=p.setMuted(true); assert.strictEqual(s.muted,true);
  s=p.toggle(); assert.strictEqual(s.state,3);
  s=p.toggle(); assert.strictEqual(s.state,2);
  s=p.setRepeat('all'); assert.strictEqual(s.repeat,'all');
  s=p.setShuffle(true); assert.strictEqual(s.shuffle,true);
  assert.strictEqual(p.devices().length,2);
  assert.strictEqual(p.setDevice('headphones'),true);
  assert.strictEqual(p.setDevice(''),true);
  assert.strictEqual(store.state.prefs.outputDevice,'');
  assert.strictEqual(p.serialize().current.id,'a');
  assert.strictEqual(p.equalizerBands().length,10);
  const eq=p.setEqualizer({enabled:true,preamp:-1,gains:[1,2,3,4,5,4,3,2,1,0]}); assert.strictEqual(eq.enabled,true);
  s=await p.next(false); assert(['a','b'].includes(s.current.id));
  p.destroy();
  fs.rmSync(dir,{recursive:true,force:true});
  console.log('player controller + N-API + fake libVLC: PASS');
})().catch(e=>{p.destroy();console.error(e);process.exit(1)});
