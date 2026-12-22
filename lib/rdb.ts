// Reads a Redis backup file (.rdb, e.g. Upstash > Backups > Export) so its data can be copied to Supabase.
// Knows every encoding of strings, lists, sets and hashes; anything else throws, so nothing is ever skipped silently.
import { gunzipSync } from "zlib";

export type Entry = { k: string; exp?: number } & ({ t: "string"; v: string } | { t: "hash"; v: Record<string, string> } | { t: "set" | "list"; v: string[] });

function lzf(src: Buffer, len: number) {
  const out = Buffer.alloc(len); let i = 0, o = 0;
  while (i < src.length) {
    const c = src[i++];
    if (c < 32) { src.copy(out, o, i, i + c + 1); i += c + 1; o += c + 1; continue; }
    let n = c >> 5; if (n === 7) n += src[i++];
    let ref = o - ((c & 31) << 8) - src[i++] - 1;
    for (n += 2; n > 0; n--) out[o++] = out[ref++];
  }
  if (o !== len) throw new Error("backup file: bad compressed text");
  return out;
}

// listpack / ziplist / intset blobs -> list of values
function listpack(b: Buffer): string[] {
  const out: string[] = []; let p = 6;
  while (b[p] !== 0xff) {
    const s = p, c = b[p]; let v: string;
    const str = (head: number, n: number) => { v = b.toString("utf8", p + head, p + head + n); p += head + n; };
    if (c < 0x80) { v = String(c); p += 1; }
    else if (c < 0xc0) str(1, c & 63);
    else if (c < 0xe0) { v = String((((c & 31) << 8 | b[p + 1]) << 19) >> 19); p += 2; }
    else if (c < 0xf0) str(2, (c & 15) << 8 | b[p + 1]);
    else if (c === 0xf0) str(5, b.readUInt32LE(p + 1));
    else if (c === 0xf1) { v = String(b.readInt16LE(p + 1)); p += 3; }
    else if (c === 0xf2) { v = String(b.readIntLE(p + 1, 3)); p += 4; }
    else if (c === 0xf3) { v = String(b.readInt32LE(p + 1)); p += 5; }
    else if (c === 0xf4) { v = String(b.readBigInt64LE(p + 1)); p += 9; }
    else throw new Error("backup file: bad listpack");
    const n = p - s; p += n < 128 ? 1 : n < 16384 ? 2 : n < 2097152 ? 3 : n < 268435456 ? 4 : 5; // back-length
    out.push(v!);
  }
  return out;
}
function ziplist(b: Buffer): string[] {
  const out: string[] = []; let p = 10;
  while (b[p] !== 0xff) {
    p += b[p] === 254 ? 5 : 1; // previous length
    const c = b[p];
    const str = (head: number, n: number) => { out.push(b.toString("utf8", p + head, p + head + n)); p += head + n; };
    if (c < 0x40) str(1, c);
    else if (c < 0x80) str(2, (c & 63) << 8 | b[p + 1]);
    else if (c === 0x80) str(5, b.readUInt32BE(p + 1));
    else if (c === 0xc0) { out.push(String(b.readInt16LE(p + 1))); p += 3; }
    else if (c === 0xd0) { out.push(String(b.readInt32LE(p + 1))); p += 5; }
    else if (c === 0xe0) { out.push(String(b.readBigInt64LE(p + 1))); p += 9; }
    else if (c === 0xf0) { out.push(String(b.readIntLE(p + 1, 3))); p += 4; }
    else if (c === 0xfe) { out.push(String(b.readInt8(p + 1))); p += 2; }
    else if (c > 0xf0 && c < 0xfe) { out.push(String((c & 15) - 1)); p += 1; }
    else throw new Error("backup file: bad ziplist");
  }
  return out;
}
function intset(b: Buffer): string[] {
  const w = b.readUInt32LE(0), n = b.readUInt32LE(4);
  return Array.from({ length: n }, (_, i) => String(w === 8 ? b.readBigInt64LE(8 + i * 8) : b.readIntLE(8 + i * w, w)));
}
const pairs = (a: string[]) => { const o: Record<string, string> = Object.create(null); for (let i = 0; i < a.length; i += 2) o[a[i]] = a[i + 1]; return o; };

export function parseRdb(file: Uint8Array): Entry[] {
  let b: Buffer = Buffer.from(file);
  if (b[0] === 0x1f && b[1] === 0x8b) b = gunzipSync(b);
  if (b.toString("latin1", 0, 5) !== "REDIS") throw new Error("this is not a Redis backup (.rdb) file");
  let p = 9;
  const len = (): { n: number; enc?: boolean } => {
    const c = b[p++], t = c >> 6;
    if (t === 0) return { n: c & 63 };
    if (t === 1) return { n: (c & 63) << 8 | b[p++] };
    if (t === 3) return { n: c & 63, enc: true };
    if (c === 0x80) { p += 4; return { n: b.readUInt32BE(p - 4) }; }
    if (c === 0x81) { p += 8; return { n: Number(b.readBigUInt64BE(p - 8)) }; }
    throw new Error("backup file: bad length");
  };
  const raw = (): Buffer => {
    const l = len();
    if (!l.enc) { p += l.n; if (p > b.length) throw new Error("backup file is cut off"); return b.subarray(p - l.n, p); }
    if (l.n === 0) return Buffer.from(String(b.readInt8(p++)));
    if (l.n === 1) { p += 2; return Buffer.from(String(b.readInt16LE(p - 2))); }
    if (l.n === 2) { p += 4; return Buffer.from(String(b.readInt32LE(p - 4))); }
    if (l.n === 3) { const c = len().n, n = len().n; p += c; return lzf(b.subarray(p - c, p), n); }
    throw new Error("backup file: bad text");
  };
  const str = () => raw().toString("utf8");
  const many = (n: number) => Array.from({ length: n }, str);
  const out: Entry[] = []; let exp: number | undefined;
  for (;;) {
    if (p >= b.length) throw new Error("backup file is cut off");
    const op = b[p++];
    if (op === 0xff) return out;
    if (op === 0xfa) { raw(); raw(); continue; }
    if (op === 0xfb) { len(); len(); continue; }
    if (op === 0xfe) { if (len().n !== 0) throw new Error("backup file has more than one database"); continue; }
    if (op === 0xfd) { exp = b.readUInt32LE(p) * 1000; p += 4; continue; }
    if (op === 0xfc) { exp = Number(b.readBigInt64LE(p)); p += 8; continue; }
    if (op === 0xf8) { len(); continue; }
    if (op === 0xf9) { p++; continue; }
    if (op === 0xf5) { raw(); continue; }
    const k = str(), e = exp ? { k, exp } : { k }; exp = undefined;
    if (op === 0) out.push({ ...e, t: "string", v: str() });
    else if (op === 1) out.push({ ...e, t: "list", v: many(len().n) });
    else if (op === 2) out.push({ ...e, t: "set", v: many(len().n) });
    else if (op === 4) out.push({ ...e, t: "hash", v: pairs(many(len().n * 2)) });
    else if (op === 10) out.push({ ...e, t: "list", v: ziplist(raw()) });
    else if (op === 11) out.push({ ...e, t: "set", v: intset(raw()) });
    else if (op === 13) out.push({ ...e, t: "hash", v: pairs(ziplist(raw())) });
    else if (op === 14) { const v: string[] = []; for (let n = len().n; n > 0; n--) v.push(...ziplist(raw())); out.push({ ...e, t: "list", v }); }
    else if (op === 16) out.push({ ...e, t: "hash", v: pairs(listpack(raw())) });
    else if (op === 18) { const v: string[] = []; for (let n = len().n; n > 0; n--) { const plain = len().n === 1; if (plain) v.push(str()); else v.push(...listpack(raw())); } out.push({ ...e, t: "list", v }); }
    else if (op === 20) out.push({ ...e, t: "set", v: listpack(raw()) });
    else throw new Error(`backup file: key "${k}" has a type we don't know (${op})`);
  }
}
