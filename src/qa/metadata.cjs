const fs=require('node:fs');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
global.window=global;
global.opentype=require('../opentype.min.js');
for(const part of ['font','layout','extend','fontio'])require('../'+part+'.js');
const meta={
  copyright:'© 2026 ქართული',designer:'თბილისი',designerURL:'https://example.org/designer',
  license:'Personal use only\nტესტი',licenseURL:'https://example.org/terms'
};
const bytes=fs.readFileSync('src/NotoSansGeorgian.ttf');
const original=GFMFontIO.importFont(bytes).project;
assert.equal(GFMRights.describe(original.metadata),'SIL Open Font License');
assert.equal(GFMRights.describe({}),'No license found');
assert.equal(GFMRights.describe(meta),'Possible restrictions');
assert.equal(GFMRights.describe({license:'Apache-2.0'}),'Apache license');
assert.equal(GFMRights.describe({license:'MIT'}),'MIT license');
assert.throws(()=>GFMRights.checkProject({metadata:{license:[]}}));
assert.deepEqual(Buffer.from(buildFont(original)),bytes);
const changed={...original,metadata:{...original.metadata,designer:meta.designer,designerURL:meta.designerURL}};
const ttf=buildFont(changed);
assert.deepEqual(GFMFontIO.importFont(ttf).project.metadata,changed.metadata);
const before=GFMFontIO.unpack(Uint8Array.from(bytes)),after=GFMFontIO.unpack(new Uint8Array(ttf));
for(const tag of ['GPOS','GSUB','glyf','fvar','cmap'])assert.deepEqual(after[tag],before[tag]);
console.log('Font notices, unchanged TTF, Georgian designer credits, shaping and variable tables verified');
(async()=>{
 const b=await chromium.launch({channel:process.env.GFM_BROWSER,headless:true});
 try{
  const p=await b.newPage({offline:true,acceptDownloads:true,viewport:{width:1366,height:850}});
  p.setDefaultTimeout(8500);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const click=s=>p.click(s);
  const download=async s=>{
    const [d]=await Promise.all([p.waitForEvent('download'),click(s)]);
    return fs.readFileSync(await d.path());
  };
  const save=async()=>JSON.parse(await download('#save'));
  await p.goto(pathToFileURL('GFM.html').href);
  await p.waitForSelector('#tiles button');
  await click('#fontInfo');
  await click('#fontPolicy');
  assert.match(await p.textContent('#rightsDialog'),/GNU GENERAL PUBLIC LICENSE/);
  assert.match(await p.textContent('#rightsDialog'),/additional permission/i);
  await click('#closePolicy');
  await p.fill('#metaFamily','ქართული');
  for(const [k,v] of Object.entries(meta))await p.fill('[name="'+k+'"]',v);
  await p.screenshot({path:'src/qa/metadata.png'});
  await click('#applyMetadata');
  assert.deepEqual((await save()).metadata,meta);
  await click('#undo');assert.equal((await save()).metadata,undefined);
  await click('#redo');
  const otf=await download('#export');
  assert.deepEqual(GFMFontIO.importFont(otf).project.metadata,meta);
  await p.setInputFiles('#projectFile','src/NotoSansGeorgian.ttf');
  await p.waitForSelector('#importRights');
  assert.match(await p.textContent('#importRights'),/Open Font License/);
  await click('#confirm');
  await click('#copyLetter');
  await p.locator('.pickProject').first().click();
  await click('#pasteDrawing');
  assert.match(await p.textContent('#pasteRights'),/Potential license conflict/);
  await click('#applyPaste');
  assert.equal((await save()).sources.length,1);
  await click('#undo');assert.equal((await save()).sources,undefined);
  await click('#redo');
  const saved=await download('#save');
  await p.setInputFiles('#projectFile',{name:'mixed.gfm',mimeType:'application/json',buffer:saved});
  await p.waitForSelector('#importRights');
  assert.match(await p.textContent('#importRights'),/Potential license conflict/);
  await click('#confirm');await click('#export');
  assert.match(await p.textContent('#exportRights'),/reserved names/);
  await click('#reviewInfo');await click('#originalNotices summary');
  assert.match(await p.textContent('#sourceList'),/Noto Project/);
  await p.setViewportSize({width:320,height:568});
  await p.screenshot({path:'src/qa/metadata-phone.png'});
  assert(await p.evaluate(()=>['#metadataDialog','.infoScroll','#metadataForm footer'].every(s=>{
    const node=document.querySelector(s);return node.scrollWidth<=node.clientWidth+1;
  })));
  await click('#cancelMetadata');
  await click('#projectName');assert.equal(await p.inputValue('#metaDesigner'),meta.designer);
  await click('#cancelMetadata');await click('#export');
  const final=await download('#confirmExport');
  assert.deepEqual(GFMFontIO.importFont(final).project.metadata,meta);
  assert.deepEqual(errors,[]);
  console.log('Metadata, policy, clipboard warnings, undo, saved projects, export review and mobile layout verified');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
