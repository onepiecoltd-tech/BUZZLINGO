const test=require('node:test');
const assert=require('node:assert/strict');
const Exchange=require('../dist/js/widget-bookmarks.js');
const Store=require('../dist/js/store.js');
const words=require('../dist/content/hsk-catalog.json').words;
const allowed=new Set(words.map(w=>w.id));
const a=words[0].id,b=words[1].id,c=words[2].id;
const decode=records=>Exchange.decode(Exchange.encode(records),allowed);
test('all 11092 bookmark IDs can round-trip with timestamp and un-save tombstone',()=>{
 const records=Object.fromEntries(words.map((w,i)=>[w.id,{at:i,saved:i%2===0}]));
 assert.deepEqual({...decode(records)},records);
});
test('widget import merges newest state only, tie removal wins, never changes study progress or owner',()=>{
 let now=100; const store=Store.createStore({now:()=>now});
 store.setOwner('existing-account');
 store.setProfile({name:'Learner'});
 store.setCatalogBookmark(a,true);
 store.recordAttempt({itemId:'sample',skill:'read',correct:true,xp:5});
 const old=JSON.parse(JSON.stringify(store.state));
 let called=0;store.subscribe(meta=>{assert.equal(meta.source,'widget');called++});
 now=110;
 assert.equal(store.importCatalogBookmarks(decode({[a]:{at:100,saved:false},[b]:{at:99,saved:true}})),2);
 assert.equal(store.state.catalogBookmarks[a].saved,false);
 assert.equal(store.state.catalogBookmarks[b].saved,true);
 assert.equal(store.importCatalogBookmarks(decode({[a]:{at:99,saved:true}})),0);
 assert.equal(store.importCatalogBookmarks(decode({[a]:{at:100,saved:true}})),0);
 assert.equal(called,1);
 for(const key of ['owner','profile','attempts','cards','days','lessons','assessment','session'])assert.deepEqual(store.state[key],old[key]);
 assert.equal(store.importCatalogBookmarks(decode({[a]:{at:111,saved:true}})),1);
 assert.equal(store.state.catalogBookmarks[a].saved,true);
});
test('invalid import is rejected before any mutation',()=>{
 const store=Store.createStore();
 const v={format:'buzzlingo-widget-bookmarks-v1',bookmarks:[{id:a,at:1,saved:true}]};
 for(const bad of [
  {...v,format:'other'},
  {...v,bookmarks:[...v.bookmarks,...v.bookmarks]},
  {...v,bookmarks:[{id:'L1-9999',at:1,saved:true}]},
  {...v,bookmarks:[{id:a,at:1,saved:'true'}]},
  {...v,bookmarks:[{id:a,at:1.5,saved:true}]},
  {...v,bookmarks:[{id:a,at:4102444800001,saved:true}]},
 ])assert.throws(()=>Exchange.decode(JSON.stringify(bad),allowed));
 assert.throws(()=>store.importCatalogBookmarks({[a]:{at:1,saved:true},[b]:{at:2,saved:'bad'}}));
 assert.deepEqual(store.state.catalogBookmarks,{});
});
test('exchange contains only IDs, status, timestamp; no account or progress',()=>{
 const store=Store.createStore();store.setOwner('private');store.setProfile({name:'secret'});store.setCatalogBookmark(c,true);
 const packet=JSON.parse(Exchange.encode(store.state.catalogBookmarks));
 assert.deepEqual(Object.keys(packet).sort(),['bookmarks','format']);
 assert.deepEqual(Object.keys(packet.bookmarks[0]).sort(),['at','id','saved']);
 assert.ok(!JSON.stringify(packet).includes('secret'));assert.ok(!JSON.stringify(packet).includes('private'));
});
