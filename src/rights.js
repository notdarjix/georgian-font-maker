// OpenType name IDs. Keep the editable metadata separate from source notices.
(() => {
  'use strict';
  const ids = {copyright:0, designer:9, designerURL:12, license:13, licenseURL:14};
  const keys = Object.keys(ids);
  const limits = {copyright:4096, designer:2048, designerURL:2048, license:30000, licenseURL:2048};
  function read(names) {
    return Object.fromEntries(keys.map(k => {
      const values = names[k] || {};
      return [k, String(values.en || Object.values(values)[0] || '').trim()];
    }));
  }
  function validate(meta) {
    if (!meta || typeof meta !== 'object' || Array.isArray(meta)) throw Error('Invalid font metadata.');
    for (const k of keys) {
      const value = meta[k] === undefined ? '' : meta[k];
      if (typeof value !== 'string' || value.length > limits[k] || value.includes('\0'))
        throw Error('Check the length and content of the '+k+' field.');
    }
    return meta;
  }
  // Keep original-language names, custom IDs, and version 1 language-tag offsets.
  // Replace the edited English/default records and append Unicode Windows records.
  function update(t, original, metadata) {
    if (!metadata) return false;
    validate(metadata);
    const edits = new Map(keys.filter(k => metadata[k] !== undefined && metadata[k] !== original[k])
      .map(k => [ids[k],metadata[k]]));
    if (!edits.size) return false;
    const src=t.name, v=new DataView(src.buffer,src.byteOffset,src.byteLength);
    const format=v.getUint16(0), n=v.getUint16(2), start=v.getUint16(4);
    const end=6+12*n, records=[], pool=[], extra=src.slice(end,start);
    if (format>1 || start<end || start>src.length) throw Error('Unsupported font name table.');
    // Repack referenced strings only. A replaced designer name should not
    // survive as an unreferenced string in an exported file.
    const offsets=new Map();
    function keep(length,offset) {
      const key=offset+':'+length;
      if (!offsets.has(key)) {
        if (start+offset+length>src.length || pool.length>65535) throw Error('Invalid font name offset.');
        offsets.set(key,pool.length);
        for (const b of src.subarray(start+offset,start+offset+length)) pool.push(b);
      }
      return offsets.get(key);
    }
    if (format===1) {
      const tags=new DataView(extra.buffer,extra.byteOffset,extra.byteLength);
      for (let i=0;i<tags.getUint16(0);i++) {
        const pos=2+4*i;
        tags.setUint16(pos+2,keep(tags.getUint16(pos),tags.getUint16(pos+2)));
      }
    }
    for (let i=0;i<n;i++) {
      const r=Array.from({length:6},(_,j)=>v.getUint16(6+i*12+j*2));
      const [platform,,lang,id]=r;
      if (edits.has(id) && ((platform===3 && lang===0x409) || ((platform===0||platform===1)&&lang===0))) continue;
      r[5]=keep(r[4],r[5]);
      records.push(r);
    }
    for (const [id,value] of edits) {
      if (!value) continue;
      const at=pool.length;
      for (let j=0;j<value.length;j++) pool.push(value.charCodeAt(j)>>8,value.charCodeAt(j)&255);
      if (at>65535 || pool.length-at>65535) throw Error('Font metadata is too large. Shorten the text.');
      records.push([3,1,0x409,id,pool.length-at,at]);
    }
    records.sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]||a[3]-b[3]);
    const base=6+records.length*12+extra.length;
    if (base>65535) throw Error('Too many name records in this font.');
    const out=new Uint8Array(base+pool.length), w=new DataView(out.buffer);
    w.setUint16(0,format);w.setUint16(2,records.length);w.setUint16(4,base);
    records.forEach((r,i)=>r.forEach((x,j)=>w.setUint16(6+i*12+2*j,x)));
    out.set(extra,base-extra.length);out.set(pool,base);
    t.name=out;
    return true;
  }
  function describe(m={}) {
    const terms=(m.license||'')+' '+(m.licenseURL||'');
    if (!terms.trim()) return 'No license found';
    if (/non[\s-]?commercial|no commercial|personal use|proprietary|restricted|end.user license|\bEULA\b|commercial use (?:prohibited|forbidden|not allowed)/i.test(terms)) return 'Possible restrictions';
    if (/open font licen[cs]e|\bOFL\b|openfontlicense\.org/i.test(terms)) return 'SIL Open Font License';
    if (/apache[- ]+licen[cs]e|apache\.org\/licenses|apache-2\.0/i.test(terms)) return 'Apache license';
    if (/general public licen[cs]e|\b[AL]?GPL\b|gnu\.org\/licenses/i.test(terms)) return 'GNU license';
    if (/\bMIT\b|opensource\.org\/licenses?\/mit/i.test(terms)) return 'MIT license';
    if (/all rights reserved/i.test(terms)) return 'Possible restrictions';
    return 'Other license text';
  }
  function advice(m) {
    switch (describe(m)) {
      case 'SIL Open Font License': return 'Keep the OFL and credits when sharing a derivative font. Check reserved names. The font cannot be sold by itself.';
      case 'Possible restrictions': return 'Check permission for editing, commercial use and redistribution before including these glyphs.';
      case 'No license found': return 'Missing terms do not imply permission. Check the source agreement before modifying, selling or sharing.';
      default: return 'Review the full license, attribution requirements and any limits on commercial use or combining fonts.';
    }
  }
  function origin(name,m={}) {
    return {name,...Object.fromEntries(['copyright','license','licenseURL'].map(k=>[k,m[k]||'']))};
  }
  function sources(p) {
    return p.sources?.length ? p.sources : p.sourceFont ? [origin(p.sourceFont.name||p.name,p.metadata)] : [];
  }
  function combined(a,b) {
    return Array.from(new Map([...a,...b].map(s=>[JSON.stringify(s),s])).values());
  }
  function transfer(p) {
    const list=sources(p);
    return p.metadata?.license||p.metadata?.licenseURL||p.metadata?.copyright
      ? combined(list,[origin(p.name,p.metadata)]) : list;
  }
  function inspect(p, incoming=[]) {
    const list=combined(sources(p),incoming);
    if (!list.length) return '';
    const labels=new Set(list.map(describe));
    const current=describe(p.metadata);
    if (current!=='No license found') labels.add(current);
    const lines=[];
    if (labels.size>1) lines.push('Potential license conflict. Confirm that all sources permit this combination and your intended commercial use.');
    else if (incoming.length) lines.push('Check permission to combine these letters and use the result commercially.');
    if (list.some(s=>s.license && (p.metadata?.license||'')!==s.license || s.licenseURL && p.metadata?.licenseURL!==s.licenseURL))
      lines.push('Source terms differ from the font metadata. Editing a notice does not change your permissions.');
    for (const kind of new Set(list.map(describe))) {
      const subset=list.filter(s=>describe(s)===kind);
      const names=subset.slice(0,3).map(s=>s.name.slice(0,80)).join(', ')+(subset.length>3?' and '+(subset.length-3)+' more':'');
      lines.push(names+' · '+kind+'. '+advice(subset[0]));
    }
    return lines.join('\n\n');
  }
  function checkProject(p) {
    if (p.metadata!==undefined) validate(p.metadata);
    if (p.sources!==undefined) {
      if (!Array.isArray(p.sources) || p.sources.length>512) throw Error('Invalid font sources.');
      for (const s of p.sources) {
        if (!s || typeof s.name!=='string'||s.name.length>4096) throw Error('Invalid source family.');
        validate(s);
      }
    }
  }
  window.GFMRights={read,validate,checkProject,update,origin,sources,transfer,combined,inspect,describe,advice,keys};
})();
