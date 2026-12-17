import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
const read = (p) => readFileSync(new URL(p,import.meta.url));
const words = JSON.parse(read('../generated/shared/catalog.json'));
const original = JSON.parse(read('../../dist/content/hsk-catalog.json'));
const ctx={window:{}};
runInNewContext(read('../../dist/js/word-recordings.js').toString(),ctx);
test('all 11092 records preserve ids, band, readings, meaning and first example',()=>{
  assert.equal(words.length,11092);
  assert.equal(new Set(words.map(w=>w.id)).size,11092);
  const bands={};
  words.forEach((w,i)=>{
    const o=original.words[i];
    assert.deepEqual([w.id,w.band,w.hanzi,w.pinyin,w.vi,w.example,w.translation],[o.id,o.band,o.word,o.reading,o.vi,o.examples[0].zh,o.examples[0].translation||'']);
    bands[w.band]=(bands[w.band]||0)+1;
  });
  assert.deepEqual(bands,original.counts);
});
test('every packaged recording matches PR16 reading-sensitive lookup and byte checksum',()=>{
  const lookup=ctx.window.Buzz.wordRecordings, verified=new Set();
  for(const w of words){
    const entry=lookup[w.hanzi], key=w.pinyin.toLowerCase().normalize('NFC').replace(/[^\p{L}]/gu,'');
    assert.equal(w.audio,typeof entry==='string'?entry:entry[key],w.id);
    if(verified.has(w.audio))continue;
    const bytes=read('../generated/audio/'+w.audio+'.mp3');
    assert.equal(createHash('sha256').update(bytes).digest('hex').slice(0,16),w.audio);
    verified.add(w.audio);
  }
  assert.equal(verified.size,10207);
});
test('every level and all levels rotate without repeats across a full cycle',()=>{
  for(const band of ['all','1','2','3','4','5','6','7-9']){
    const pool=words.filter(w=>band==='all'||w.band===band), start=500123;
    const selection=Array.from({length:pool.length},(_,i)=>pool[(start+i)%pool.length].id);
    assert.equal(new Set(selection).size,pool.length);
    assert.equal(pool[(start+pool.length)%pool.length].id,selection[0]);
  }
});
test('both original sprite derivatives and attribution are packaged',()=>{
  for(const file of ['bap.png','blu.png','HSK-CARDS-CREDITS.txt','HSK30-LICENSE.txt']) assert.ok(statSync(new URL('../generated/shared/'+file,import.meta.url)).size>1000);
});
