// Small, safe ZIP reader (stored + deflate, including ZIP64 sizes).
import fs from 'node:fs';
import zlib from 'node:zlib';
export const MAX_ENTRY = 480 * 1024 * 1024;

export function openZip(file) {
  const fd = fs.openSync(file, 'r'), size = fs.fstatSync(fd).size;
  const read = (pos, len) => { const b = Buffer.alloc(len); let n = 0; while (n < len) { const k = fs.readSync(fd, b, n, len - n, pos + n); if (!k) throw new Error('This ZIP file is cut short. Try downloading it again.'); n += k; } return b; };
  try {
    const tl = Math.min(size, 65557), tail = read(size - tl, tl);
    let e = -1; for (let i = tail.length - 22; i >= 0; i--) if (tail.readUInt32LE(i) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('That does not look like a ZIP file.');
    let count = tail.readUInt16LE(e + 10), clen = tail.readUInt32LE(e + 12), cpos = tail.readUInt32LE(e + 16);
    if (count === 0xffff || clen === 0xffffffff || cpos === 0xffffffff) {
      const loc = e - 20; if (loc < 0 || tail.readUInt32LE(loc) !== 0x07064b50) throw new Error('This ZIP file is damaged.');
      const z = read(Number(tail.readBigUInt64LE(loc + 8)), 56); count = Number(z.readBigUInt64LE(32)); clen = Number(z.readBigUInt64LE(40)); cpos = Number(z.readBigUInt64LE(48));
    }
    const c = read(cpos, clen), entries = [];
    for (let i = 0, p = 0; i < count; i++) {
      if (c.readUInt32LE(p) !== 0x02014b50) throw new Error('This ZIP file is damaged.');
      const method = c.readUInt16LE(p + 10), nl = c.readUInt16LE(p + 28), xl = c.readUInt16LE(p + 30), kl = c.readUInt16LE(p + 32), attr = c.readUInt32LE(p + 38);
      let cs = c.readUInt32LE(p + 20), us = c.readUInt32LE(p + 24), off = c.readUInt32LE(p + 42);
      const name = c.toString('utf8', p + 46, p + 46 + nl);
      for (let x = p + 46 + nl, end = x + xl; x + 4 <= end;) { const id = c.readUInt16LE(x), l = c.readUInt16LE(x + 2); if (id === 1) { let q = x + 4; if (us === 0xffffffff) { us = Number(c.readBigUInt64LE(q)); q += 8; } if (cs === 0xffffffff) { cs = Number(c.readBigUInt64LE(q)); q += 8; } if (off === 0xffffffff) off = Number(c.readBigUInt64LE(q)); } x += 4 + l; }
      entries.push({ name, size: us, link: ((attr >>> 16) & 0xf000) === 0xa000, dir: name.endsWith('/'), data() {
        if (us > MAX_ENTRY) throw new Error(`${name} is too large to read.`);
        const h = read(off, 30); if (h.readUInt32LE(0) !== 0x04034b50) throw new Error('This ZIP file is damaged.');
        const raw = read(off + 30 + h.readUInt16LE(26) + h.readUInt16LE(28), cs);
        if (method === 0) return raw; if (method === 8) return zlib.inflateRawSync(raw, { maxOutputLength: Math.max(us, 1) });
        throw new Error('This ZIP uses a compression type I cannot read.');
      } });
      p += 46 + nl + xl + kl;
    }
    return { entries, close: () => fs.closeSync(fd) };
  } catch (err) { fs.closeSync(fd); throw err; }
}
