import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { publicCloudConfig } from '../cloud-config.mjs';
const source=(url,key)=>'window.BuzzConfig='+JSON.stringify({supabaseUrl:url,supabaseAnonKey:key});
const jwt=role=>'e30.'+Buffer.from(JSON.stringify({role})).toString('base64url')+'.sig';
test('public configuration only; current app config uses same HTTPS project',()=>{
 const c=publicCloudConfig(readFileSync(new URL('../../dist/js/config.js',import.meta.url),'utf8'));
 assert.ok(c.url.startsWith('https://')&&c.url.endsWith('.supabase.co'));assert.ok(c.key);
 assert.deepEqual(publicCloudConfig(source('','')),{url:'',key:''});
 assert.equal(publicCloudConfig(source('https://example.supabase.co',jwt('anon'))).key,jwt('anon'));
 assert.equal(publicCloudConfig(source('https://example.supabase.co','sb_publishable_test')).key,'sb_publishable_test');
});
test('reject secret keys, service roles, insecure or redirected endpoints',()=>{
 for(const k of [jwt('service_role'),'sb_secret_example','garbage',''])assert.throws(()=>publicCloudConfig(source('https://example.supabase.co',k)));
 for(const u of ['http://example.supabase.co','https://evil.example','https://example.supabase.co.evil.example','https://user:pass@example.supabase.co','https://example.supabase.co/rest','https://example.supabase.co:444'])assert.throws(()=>publicCloudConfig(source(u,jwt('anon'))));
});
test('SQL, Android and iOS validation range matches all source catalogue band counts',()=>{
 const counts=JSON.parse(readFileSync(new URL('../../dist/content/hsk-catalog.json',import.meta.url),'utf8')).counts;
 const sizes=Object.values(counts).join(',');
 const sql=readFileSync(new URL('../../supabase/migrations/20261217000000_widget_bookmarks.sql',import.meta.url),'utf8');
 const android=readFileSync(new URL('../android/app/src/main/java/com/buzzlingo/widget/Bookmarks.java',import.meta.url),'utf8');
 assert.ok(sql.includes('array['+sizes+']'));
 assert.ok(android.includes('sizes={'+sizes+'}'));
 const swift=readFileSync(new URL('../ios/Core/BookmarkSyncState.swift',import.meta.url),'utf8');
 assert.ok(swift.includes('bandSizes = ['+sizes+']'));
});
