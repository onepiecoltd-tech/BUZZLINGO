// Local browser test. No remote traffic or live accounts.
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'/opt/npm-tools/node_modules/playwright');
const assert=require('node:assert/strict');
const http=require('node:http');
const path=require('node:path');
const fs=require('node:fs');
const root=path.resolve(__dirname,'../dist');
const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.webp':'image/webp','.png':'image/png','.mp3':'audio/mpeg'};
const server=http.createServer((req,res)=>{
 const name=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 const file=name===root?path.join(root,'index.html'):name;
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
 res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res);
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',dialog=>dialog.accept());
  await page.goto(origin+'/');await page.fill('#obName','Widget QA');await page.click('#onboardForm button[type=submit]');
  await page.locator('[data-screen="path"]:visible').first().click();
  await page.click('#loadCatalog');await page.locator('#catalogControls').waitFor({state:'visible'});
  await page.locator('#widgetBookmarksExchange summary').click();
  const id='L1-0001',packet=(at,saved)=>JSON.stringify({format:'buzzlingo-widget-bookmarks-v1',bookmarks:[{id,at,saved}]});
  await page.fill('#widgetBookmarksText',packet(100,true));await page.click('#widgetBookmarksImport');
  assert.match(await page.locator('#widgetBookmarksStatus').textContent(),/Đã gộp 1/);
  await page.click('#widgetBookmarksExport');assert.deepEqual(JSON.parse(await page.inputValue('#widgetBookmarksText')).bookmarks,[{id,at:100,saved:true}]);
  await page.fill('#widgetBookmarksText',packet(101,false));await page.click('#widgetBookmarksImport');
  await page.fill('#widgetBookmarksText',packet(100,true));await page.click('#widgetBookmarksImport');
  assert.match(await page.locator('#widgetBookmarksStatus').textContent(),/Không có thay đổi/);
  await page.click('#widgetBookmarksExport');assert.deepEqual(JSON.parse(await page.inputValue('#widgetBookmarksText')).bookmarks,[{id,at:101,saved:false}]);
  await page.fill('#widgetBookmarksText','{"format":"bad"}');await page.click('#widgetBookmarksImport');
  assert.match(await page.locator('#widgetBookmarksStatus').textContent(),/Không phải gói/);
  await page.reload();await page.locator('[data-screen="path"]:visible').first().click();
  await page.click('#loadCatalog');await page.locator('#catalogControls').waitFor({state:'visible'});
  await page.locator('#widgetBookmarksExchange summary').click();await page.click('#widgetBookmarksExport');
  assert.deepEqual(JSON.parse(await page.inputValue('#widgetBookmarksText')).bookmarks,[{id,at:101,saved:false}]);
  assert.deepEqual(errors,[]);console.log('PASS: mobile web import, export, stale removal, rejection and reload persistence.');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
