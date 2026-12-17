import { runInNewContext } from 'node:vm';
export function publicCloudConfig(source) {
  const context={window:{location:{hostname:''}}};
  runInNewContext(source,context,{timeout:1000});
  const {supabaseUrl:url='',supabaseAnonKey:key=''}=context.window.BuzzConfig||{};
  if(!url&&!key)return {url:'',key:''};
  const parsed=new URL(url);
  if(parsed.protocol!=='https:'||parsed.username||parsed.password||parsed.port||parsed.pathname!=='/'||parsed.search||parsed.hash||!parsed.hostname.endsWith('.supabase.co'))throw Error('Invalid Supabase project URL');
  if(!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)){
    let payload;
    try{payload=JSON.parse(Buffer.from(key.split('.')[1],'base64url').toString());}catch{}
    if(key.split('.').length!==3||payload?.role!=='anon')throw Error('Only a public Supabase anon/publishable key is allowed');
  }
  return {url:parsed.origin,key};
}
