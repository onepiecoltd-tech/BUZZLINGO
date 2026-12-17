/* Offline exchange of catalogue bookmarks only. No account, tokens, XP or attempts. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else (root.Buzz=root.Buzz||{}).WidgetBookmarks=factory();
})(typeof self!=='undefined'?self:this,function(){
  'use strict';
  const FORMAT='buzzlingo-widget-bookmarks-v1';
  const validId=id=>/^L[1-7]-\d{4}$/.test(id);
  const validEntry=e=>e&&typeof e.saved==='boolean'&&Number.isSafeInteger(e.at)&&e.at>=0&&e.at<=4102444800000;
  function encode(records){
    const bookmarks=Object.entries(records||{}).filter(([id,e])=>validId(id)&&validEntry(e))
      .sort(([a],[b])=>a.localeCompare(b)).map(([id,e])=>({id,at:e.at,saved:e.saved}));
    return JSON.stringify({format:FORMAT,bookmarks});
  }
  function decode(text,allowed){
    if(typeof text!=='string'||text.length>1500000)throw Error('Dữ liệu quá lớn.');
    let data;
    try{data=JSON.parse(text);}catch(_){throw Error('Dữ liệu JSON không hợp lệ.');}
    if(data?.format!==FORMAT||!Array.isArray(data.bookmarks)||data.bookmarks.length>11092)throw Error('Không phải gói từ đã lưu BUZZLINGO.');
    const records=Object.create(null);
    for(const e of data.bookmarks){
      if(!validId(e?.id)||!allowed.has(e.id)||!validEntry(e)||Object.hasOwn(records,e.id))throw Error('Mục từ không hợp lệ hoặc bị trùng.');
      records[e.id]={at:e.at,saved:e.saved};
    }
    return records;
  }
  return {encode,decode};
});
