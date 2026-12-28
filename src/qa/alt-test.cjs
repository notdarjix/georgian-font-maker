const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({channel:process.env.GFM_BROWSER,headless:true});
  try {
    const page = await browser.newPage();
    page.on('console', m => console.log(m.text()));
    for (const name of ['opentype.min.js', 'variation.js','font.js']) {
      await page.addScriptTag({path:path.join(__dirname, '..', name)});
    }
    const results = await page.evaluate(async () => {
      const form = advance => ({d:'M 0 0 L 1 0 L 1 1 L 0 1 Z', width:1, height:1, w:100,h:400,x:100,y:200,advance});
      const letter = (...advances) => ({...form(200), variants:advances.map(form)});
      const project = {
        name:'Test Alternates', space:100, guides:{top:750,body:450,base:0,bottom:-250},
        glyphs:{'ა':letter(300,400,500),'ბ':letter(300),'გ':letter(300,400),'დ':letter(),'ე':letter(),'ვ':letter(),
                'Ⴀ':letter(300),'ⴀ':letter(300),'a':letter(300)}
      };
      const output = {};
      for (const contextual of [true, false]) {
        const bytes = buildFont({...project,contextual,classicVariation:true});
        const font = opentype.parse(bytes);
        const name = contextual ? 'Cycle' : 'Plain';
        const face = new FontFace(name, bytes);
        await face.load();
        document.fonts.add(face);
        const el = document.createElement('span');
        el.style.cssText = 'display:inline-block; white-space:pre; font:100px '+name;
        document.body.append(el);
        function width(word, features = 'normal') {
          el.style.fontFeatureSettings = features;
          el.textContent = word;
          return Math.round(el.getBoundingClientRect().width*10);
        }
        output[name] = {
          features:font.tables.gsub.features.map(f=>f.tag),
          cmap:Object.keys(font.tables.cmap.glyphIndexMap).length,
          repeated:width('აააააა'), words:width('ააა ააა'), off:width('აააა', '"calt" 0'),
          ss01:width('აააა','"ss01" 1'), ss02:width('აააა','"ss02" 1'), ss03:width('აააა','"ss03" 1'),
          two:width('ბბბბბ'), three:width('გგგგ'), mixed:width('აბაგაბა'),
          nonvaried:['დ','ე','ვ'].map(c=>width(c+'ა')),
          asomtavruli:width('ႠႠ'), nuskhuri:width('ⴀⴀ'), latin:width('aa')
        };
      }
      return output;
    });
    console.log(results);
    for (const [name, v] of Object.entries(results)) {
      const cycle = name === 'Cycle';
      assert.equal(v.cmap, 10);
      assert.deepEqual(v.features, cycle ? ['calt','ss01','ss02','ss03'] : ['ss01','ss02','ss03']);
      assert.equal(v.repeated, cycle ? 1900 : 1200);
      assert.equal(v.words, cycle ? 1900 : 1300);
      assert.equal(v.off, 800);
      assert.equal(v.ss01, 1200);
      assert.equal(v.ss02, 1600);
      assert.equal(v.ss03, 2000);
      assert.equal(v.two, cycle ? 1200 : 1000);
      assert.equal(v.three, cycle ? 1100 : 800);
      assert.equal(v.mixed, cycle ? 1900 : 1400);
      assert.deepEqual(v.nonvaried, [...'დევ'].map(c=>400+(cycle ? 100*(1+c.codePointAt(0)%3) : 0)));
      for (const k of ['asomtavruli','nuskhuri','latin']) assert.equal(v[k], cycle ? 500 : 400);
    }
  } finally { await browser.close(); }
})();
