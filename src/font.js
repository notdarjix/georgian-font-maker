/* OpenType/CFF export for the browser. Depends on opentype.js 1.3.4. */
(() => {
  'use strict';
  if(!window.GFMVariation&&typeof module==='object'&&module.exports)require('./variation.js');
  if(!window.GFMInk&&typeof module==='object'&&module.exports)require('./ink.js');
  if(!window.GFMRights&&typeof module==='object'&&module.exports)require('./rights.js');

  function tooComplex(char) {
    return new Error(`The outline of “${char}” is too complex for OpenType. Increase Cleanup or Smoothing and try again.`);
  }

  // A crop is measured down from its upper left. Rotate it in screen space
  // before inverting Y, so dragging clockwise has the same effect in a font.
  function outline(g, baseline, char, scale=1) {
    const path = new opentype.Path();
    const radians = (g.angle || 0) * Math.PI / 180;
    const c = Math.cos(radians), s = Math.sin(radians);
    const tokens = g.d.match(/[MLQCZ]|[-+]?(?:\d*\.\d+|\d+)(?:[Ee][+-]?\d+)?/g) || [];
    const invalid = () => new Error(`Check the outline and dimensions of “${char}” before exporting.`);
    let i = 0, minBytes = 2;
    function point() {
      const dx = (+tokens[i++] / g.width - .5) * g.w;
      const dy = (+tokens[i++] / g.height - .5) * g.h;
      const x = Math.round((+g.x + c * dx - s * dy)*scale);
      const y = Math.round((g.y - baseline - s * dx - c * dy)*scale);
      if (!(Math.abs(x) < 32768 && Math.abs(y) < 32768)) throw invalid();
      return [x, y];
    }
    while (i < tokens.length) {
      const command = tokens[i++];
      // Each CFF Type 2 charstring is limited to 65,535 bytes. Check
      // early so a crop full of tiny specks cannot stall the encoder.
      minBytes += command === 'Q' || command === 'C' ? 7 : command === 'Z' ? 0 : 3;
      if (minBytes > 65535) throw tooComplex(char);
      switch (command) {
        case 'M': path.moveTo(...point()); break;
        case 'L': path.lineTo(...point()); break;
        case 'C': path.curveTo(...point(), ...point(), ...point()); break;
        case 'Q': path.quadTo(...point(), ...point()); break;
        case 'Z': path.close(); break;
        default: throw invalid();
      }
    }
    if (!path.commands.length || path.commands[0].type !== 'M') throw invalid();
    return path;
  }

  function missingGlyph(ascender) {
    const path = new opentype.Path();
    const h = Math.min(650, ascender), stroke = Math.min(40, Math.ceil(h / 5));
    path.moveTo(40, 0);
    path.lineTo(460, 0);
    path.lineTo(460, h);
    path.lineTo(40, h);
    path.close();
    path.moveTo(40 + stroke, stroke);
    path.lineTo(40 + stroke, h - stroke);
    path.lineTo(460 - stroke, h - stroke);
    path.lineTo(460 - stroke, stroke);
    path.close();
    return path;
  }

  // The OpenType name table accepts Georgian. PostScript's name and the
  // CFF dictionary require an ASCII spelling, unique across family names.
  function asciiName(family) {
    const letters = family.replace(/[^A-Za-z0-9]/g, '');
    if (/^[A-Za-z0-9 ]+$/.test(family) && letters && letters.length < 55) return letters;
    let id = 0;
    for (const ch of family) id = (Math.imul(31, id) + ch.codePointAt(0)) >>> 0;
    return (letters.slice(0, 44) || 'Georgian') + '-' + id.toString(36);
  }

  function checksum(view, start, length) {
    let sum = 0;
    for (let i = start; i < start + length; i += 4) sum = (sum + view.getUint32(i)) >>> 0;
    return sum;
  }

  // Rebuild offsets and checksums after correcting the library's CFF box.
  // The head checksum in the directory must exclude checkSumAdjustment.
  function pack(tables,flavor=0x4f54544f) {
    const entries = Object.keys(tables).sort().map(tag => ({ tag, data: tables[tag].encode() }));
    let size = 12 + 16 * entries.length;
    for (const row of entries) {
      row.offset = size;
      size += Math.ceil(row.data.length / 4) * 4;
    }
    const bytes = new Uint8Array(size), view = new DataView(bytes.buffer);
    const order = Math.floor(Math.log2(entries.length));
    view.setUint32(0, flavor);
    view.setUint16(4, entries.length);
    view.setUint16(6, 16 << order);
    view.setUint16(8, order);
    view.setUint16(10, entries.length * 16 - (16 << order));
    entries.forEach(({ tag, data, offset }, index) => {
      const p = 12 + index * 16;
      for (let j = 0; j < 4; j++) bytes[p + j] = tag.charCodeAt(j);
      bytes.set(data, offset);
      view.setUint32(p + 4, checksum(view, offset, data.length));
      view.setUint32(p + 8, offset);
      view.setUint32(p + 12, data.length);
    });
    const head = entries.find(row => row.tag === 'head');
    view.setUint32(head.offset + 8, 0xb1b0afba - checksum(view, 0, size));
    return bytes.buffer;
  }

  function fixCFF(cff, bbox, family, glyphs) {
    const dict = cff.topDictIndex.topDicts[0].value.dict;
    dict[5].value = bbox;
    const strings = cff.stringIndex.strings;
    // SIDs 0..390 refer to the predefined CFF strings.
    strings[dict[2].value - 391].value = family + ' Regular';
    strings[dict[3].value - 391].value = family;
    // Offset operands always use 5 bytes in this version of opentype.js.
    dict[15].value = cff.header.sizeOf() + cff.nameIndex.sizeOf() +
      cff.topDictIndex.sizeOf() + cff.stringIndex.sizeOf() + cff.globalSubrIndex.sizeOf();
    dict[17].value = dict[15].value + cff.charsets.sizeOf();
    const index = cff.charStringsIndex.encode();
    dict[18].value[1] = dict[17].value + index.length;
    // Offset differences give the final encoded lengths with variable-size numbers.
    const width = index[2];
    if (width > 2) {
      let previous = 1;
      for (let i = 0; i < glyphs.length; i++) {
        let end = 0;
        const pos = 3 + (i + 1) * width;
        for (let j = 0; j < width; j++) end = end * 256 + index[pos + j];
        if (end - previous > 65535) throw tooComplex(glyphs[i].unicode == null
          ? glyphs[i].name : String.fromCodePoint(glyphs[i].unicode));
        previous = end;
      }
    }
  }

  // Forms are adjacent in glyph order. Only the first is directly encoded
  // in cmap. The others are available as stylistic sets or via context.
  function substitutions(letters, contextual) {
    const features = [], lookups = [];
    const coverage = glyphs => ({ format: 1, glyphs });
    function add(tag, lookupType, subtables) {
      features.push({ tag, feature: { featureParams: 0, lookupListIndexes: [lookups.length] } });
      lookups.push({ lookupType, lookupFlag: 0, subtables });
    }
    // Apply explicitly requested sets first so calt cannot override them.
    for (let i = 1; i <= 9; i++) {
      const bases = letters.filter(l => l.count > i).map(l => l.gid);
      if (!bases.length) break;
      add('ss0' + i, 1, [{
        substFormat: 2, coverage: coverage(bases), substitute: bases.map(id => id + i)
      }]);
    }
    if (!features.length) return;
    if (contextual) {
      const previous = [[], [], [], []], rules = [];
      for (const { gid, count, cp } of letters) {
        if (count === 1) previous[cp % 3].push(gid);
        else for (let i = 0; i < count; i++) previous[i].push(gid + i);
      }
      // Spaces are absent from backtrack coverage, so each word starts
      // with its base form. Other letters advance the next form by one.
      previous.forEach((backtrack, k) => {
        if (!backtrack.length) return;
        for (let i = 1; i <= lookups.length; i++) {
          const bases = letters.filter(l => (k + 1) % l.count === i).map(l => l.gid);
          if (!bases.length) continue;
          rules.push({
            substFormat: 3, backtrackCoverage: [coverage(backtrack)], inputCoverage: [coverage(bases)],
            lookaheadCoverage: [], lookupRecords: [{ sequenceIndex: 0, lookupListIndex: i - 1 }]
          });
        }
      });
      add('calt', 6, rules);
    }
    features.sort((a, b) => a.tag < b.tag ? -1 : 1);
    const defaultLangSys = { reserved: 0, reqFeatureIndex: 0xffff, featureIndexes: features.map((_, i) => i) };
    const scripts = ['DFLT', 'geor', 'latn'].map(tag => ({ tag, script: { defaultLangSys, langSysRecords: [] } }));
    return { version: 1, scripts, features, lookups };
  }

  // opentype.js 1.3 reads PairPos but cannot write it. Emit a GPOS 1.0
  // kern feature after glyph IDs have been assigned, including GSUB forms.
  function positioning(letters, kerning) {
    if (!kerning) return;
    const byChar = new Map(letters.map(l => [String.fromCodePoint(l.cp), l]));
    const rows = new Map();
    for (const [pair, amount] of Object.entries(kerning)) {
      const [a, b, extra] = [...pair];
      const left = byChar.get(a), right = byChar.get(b);
      if (extra || !left || !right || !amount) continue;
      if (!Number.isInteger(amount) || amount < -32768 || amount > 32767)
        throw new Error('Check the spacing adjustment for “' + pair + '”.');
      for (let i = 0; i < left.count; i++) {
        const id = left.ids?.[i] ?? (left.gid + i);
        if (!rows.has(id)) rows.set(id, []);
        for (let j = 0; j < right.count; j++) rows.get(id).push([right.ids?.[j] ?? (right.gid + j), amount]);
      }
    }
    if (!rows.size) return;

    // All internal PairPos offsets are 16-bit. Partition large pair sets
    // into subtables and use 32-bit ExtensionPos offsets when necessary.
    const chunks = [];
    let part = [], bytes = 14;
    for (const [id, pairs] of [...rows].sort((a, b) => a[0] - b[0])) {
      pairs.sort((a, b) => a[0] - b[0]);
      for (let start = 0; start < pairs.length; start += 16000) {
        const group = pairs.slice(start, start + 16000);
        const cost = 6 + 4 * group.length;
        if (bytes + cost > 65534 || part.at(-1)?.[0] === id) {
          chunks.push(part);
          part = [];
          bytes = 14;
        }
        part.push([id, group]);
        bytes += cost;
      }
    }
    chunks.push(part);
    if (chunks.length > 6500) throw new Error('Too many kerning subtables for this font.');

    const out = [];
    function word(n) { out.push(n >>> 8 & 255, n & 255); }
    function tag(s) { for (const letter of s) out.push(letter.charCodeAt(0)); }
    function offset(base, wide = false) {
      const at = out.length;
      word(0);
      if (wide) word(0);
      return () => {
        const value = out.length - base;
        if (!wide && value > 65535) throw new Error('Kerning table offset exceeds the OpenType limit.');
        for (let i = 0; i < (wide ? 4 : 2); i++)
          out[at + i] = value >>> ((wide ? 3 : 1) - i) * 8 & 255;
      };
    }
    word(1); word(0);
    const scripts = offset(0), features = offset(0), lookups = offset(0);
    scripts();
    const list = out.length;
    word(3);
    const defs = ['DFLT', 'geor', 'latn'].map(name => { tag(name); return offset(list); });
    for (const mark of defs) {
      mark();
      word(4); word(0); // default language system only
      word(0); word(0xffff); word(1); word(0); // feature index 0
    }
    features();
    word(1); tag('kern'); word(8);
    word(0); word(1); word(0); // lookup index 0
    lookups();
    word(1); word(4);
    const lookup = out.length, extended = chunks.length > 1;
    word(extended ? 9 : 2); word(0); word(chunks.length);
    let targets = chunks.map(() => offset(lookup));
    if (extended) targets = targets.map(mark => {
      mark();
      const start = out.length;
      word(1); word(2);
      return offset(start, true);
    });
    chunks.forEach((chunk, i) => {
      targets[i]();
      const start = out.length;
      word(1);
      const coverage = offset(start);
      word(4); word(0); // XAdvance on first glyph; second starts next pair
      word(chunk.length);
      const sets = chunk.map(() => offset(start));
      coverage();
      word(1); word(chunk.length);
      for (const [id] of chunk) word(id);
      chunk.forEach(([, pairs], j) => {
        sets[j]();
        word(pairs.length);
        for (const [id, value] of pairs) { word(id); word(value); }
      });
    });
    return { encode: () => out };
  }

  window.GFMWriter={outline,pack,fixCFF,positioning,asciiName};
  window.buildFont = function buildFont(project) {
    if(project.sourceFont)return window.GFMFontIO.exportFont(project);
    const family = (project.name || '').trim() || 'My Georgian';
    const ascii = asciiName(family);
    const { top, body, base, bottom } = project.guides;
    const ascender = Math.round(top - base), descender = Math.round(bottom - base);
    const glyphs = [], letters = [], inkForms=new Map();
    const boxes = [];
    function add(name, unicode, advanceWidth, path, form) {
      const glyph = new opentype.Glyph({ name, unicode, advanceWidth: Math.round(advanceWidth), path });
      const box = path.getBoundingBox();
      const same=form?.vector&&['x','y','w','h','angle','d'].every(k=>form[k]===form.vector[k]);
      glyph.leftSideBearing = same&&Number.isInteger(form.bearing)?form.bearing:Math.floor(box.x1);
      if(form?.pixels?.opacity)inkForms.set(glyphs.length,form);
      glyphs.push(glyph);
      if (path.commands.length) boxes.push({
        left: glyph.leftSideBearing, right: Math.ceil(box.x2),
        bottom: Math.floor(box.y1), top: Math.ceil(box.y2),
        bearing: glyph.advanceWidth - Math.ceil(box.x2)
      });
    }
    add('.notdef', undefined, 500, missingGlyph(ascender));
    add('space', 32, +project.space || 280, new opentype.Path());
    let georgian = false, supplementary = false;
    const chars = Object.keys(project.glyphs).sort((a, b) => a.codePointAt(0) - b.codePointAt(0));
    for (const char of chars) {
      const g = project.glyphs[char];
      if (!g?.d || char === ' ') continue;
      const cp = char.codePointAt(0);
      if (cp >= 0x10a0 && cp <= 0x10ff || cp >= 0x1c90 && cp <= 0x1cbf ||
          cp >= 0x2d00 && cp <= 0x2d2f) georgian = true;
      if (cp > 0xffff) supplementary = true;
      const name = (cp > 0xffff ? 'u' : 'uni') + cp.toString(16).toUpperCase().padStart(4, '0');
      const variants = (g.variants || []).filter(alt => alt?.d);
      if(variants.length>9)throw Error('A GFM letter supports at most ten passes.');
      letters.push({ gid: glyphs.length, cp, count: variants.length + 1 });
      add(name, cp, g.advance, outline(g, base, char), g);
      variants.forEach((alt, i) =>
        add(name + '.ss0' + (i + 1), undefined, alt.advance, outline(alt, base, char), alt));
    }
    if (glyphs.length === 2) throw new Error('Add a letter before exporting the font.');
    // Keep all existing GSUB and GPOS IDs stable. Layers are unencoded glyphs.
    const inkTables=inkForms.size&&GFMInk.collect(inkForms,glyphs.length,base,1,
      (id,path,width)=>add('ink.'+id,undefined,width,path));

    const xMin = Math.min(...boxes.map(b => b.left));
    const yMin = Math.min(...boxes.map(b => b.bottom));
    const xMax = Math.max(...boxes.map(b => b.right));
    const yMax = Math.max(...boxes.map(b => b.top));
    const font = new opentype.Font({
      familyName: family, styleName: 'Regular', postScriptName: ascii + '-Regular',
      unitsPerEm: 1000, ascender, descender, glyphs, version: 'Version 1.000',
      tables: { os2: {
        usWeightClass: 400, usDefaultChar: 0, usMaxContext: 1,
        sxHeight: Math.round(body - base), sCapHeight: ascender,
        usWinAscent: Math.max(ascender, yMax), usWinDescent: -Math.min(descender, yMin),
        ulCodePageRange1: project.glyphs.A?.d && project.glyphs.z?.d ? 1 : 0
      } }
    });
    const natural=project.contextual!==false&&window.GFMVariation?.natural(project);
    if(!natural)font.tables.gsub = substitutions(letters, project.contextual !== false);
    font.names.uniqueID = { en: '1.000;' + ascii + '-Regular' };
    const tables = Object.fromEntries(font.toTables().tables.map(t => [t.tableName, t]));
    if (project.metadata) {
      const raw={name:Uint8Array.from(tables.name.encode())};
      if (GFMRights.update(raw,GFMRights.read(font.names),project.metadata)) tables.name={encode:()=>raw.name};
    }
    if(inkTables)for(const [tag,bytes] of Object.entries(inkTables))tables[tag]={encode:()=>bytes};
    if(natural&&letters.some(g=>g.count>1))tables.GSUB=window.GFMVariation.encode(letters);
    const gpos = positioning(letters, project.kerning);
    if (gpos) tables.GPOS = gpos;
    Object.assign(tables.head, { xMin, yMin, xMax, yMax, checkSumAdjustment: 0 });
    Object.assign(tables.hhea, {
      advanceWidthMax: Math.max(...glyphs.map(g => g.advanceWidth)),
      minLeftSideBearing: xMin, minRightSideBearing: Math.min(...boxes.map(b => b.bearing)),
      xMaxExtent: xMax
    });
    // Older Unicode data mistakes the Mtavruli block for an unknown range.
    const os2 = tables['OS/2'];
    if (gpos || tables.GSUB) os2.usMaxContext = Math.max(natural&&tables.GSUB?window.GFMVariation.reach+2:2, os2.usMaxContext || 0);
    if (!chars.some(ch => /[\u2000-\u206f]/u.test(ch))) os2.ulUnicodeRange1 &= 0x7fffffff;
    if (georgian) os2.ulUnicodeRange1 |= 1 << 26;
    if (supplementary) {
      os2.usLastCharIndex = 0xffff;
      os2.ulUnicodeRange2 |= 1 << 25;
    }
    fixCFF(tables['CFF '], [xMin, yMin, xMax, yMax], ascii, glyphs);
    return pack(tables);
  };
})();
