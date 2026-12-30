// Codifica o icone do 051 CODE em PNG otimizado e monta o ICO multi-tamanho.
// Entrada: uma pasta com <size>.bgra (BGRA top-down, size*size*4 bytes) gerada por
// tools/make-archive-icon.ps1. Saida: os PNGs/ICO da marca em overlay/assets e
// overlay/renderer. Cada PNG testa os 5 filtros e um filtro adaptativo por linha e
// usa o deflate nivel 9, ficando o menor resultado.
//
// Uso: node tools/icon-encode.mjs <rawDir> <projectRoot>
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  return pb <= pc ? b : c;
}

function filterRows(rgba, size, mode) {
  const stride = size * 4;
  const out = Buffer.alloc((stride + 1) * size);
  const modes = mode === "adaptive" ? [0, 1, 2, 3, 4] : [mode];
  const filtered = modes.map(() => Buffer.alloc(stride));
  for (let y = 0; y < size; y += 1) {
    const row = y * stride;
    let bestScore = Infinity;
    let chosen = 0;
    modes.forEach((m, mi) => {
      const line = filtered[mi];
      let score = 0;
      for (let i = 0; i < stride; i += 1) {
        const x = rgba[row + i];
        const a = i >= 4 ? rgba[row + i - 4] : 0;
        const b = y > 0 ? rgba[row - stride + i] : 0;
        const c = i >= 4 && y > 0 ? rgba[row - stride + i - 4] : 0;
        let v;
        if (m === 0) v = x;
        else if (m === 1) v = x - a;
        else if (m === 2) v = x - b;
        else if (m === 3) v = x - ((a + b) >> 1);
        else v = x - paeth(a, b, c);
        v &= 0xff;
        line[i] = v;
        score += v < 128 ? v : 256 - v;
      }
      if (score < bestScore) {
        bestScore = score;
        chosen = mi;
      }
    });
    const base = y * (stride + 1);
    out[base] = modes[chosen];
    filtered[chosen].copy(out, base + 1);
  }
  return out;
}

function encodePng(rgba, size) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;      // bit depth
  ihdr[9] = 6;      // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const modes = [0, 1, 2, 3, 4, "adaptive"];
  let best = null;
  for (const mode of modes) {
    const filtered = filterRows(rgba, size, mode);
    const idat = zlib.deflateSync(filtered, { level: 9, memLevel: 9, windowBits: 15 });
    if (!best || idat.length < best.length) best = idat;
  }
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", best),
    pngChunk("IEND", Buffer.alloc(0))
  ]);
}

function readBgra(file, size) {
  const raw = fs.readFileSync(file);
  if (raw.length !== size * size * 4) throw new Error(`${file}: ${raw.length} bytes, esperado ${size * size * 4}`);
  const rgba = Buffer.alloc(raw.length);
  for (let i = 0; i < raw.length; i += 4) {
    rgba[i] = raw[i + 2];
    rgba[i + 1] = raw[i + 1];
    rgba[i + 2] = raw[i];
    rgba[i + 3] = raw[i + 3];
  }
  return rgba;
}

function buildIco(entries) {
  const header = Buffer.alloc(6 + entries.length * 16);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(entries.length, 4);
  let offset = header.length;
  entries.forEach((entry, index) => {
    const base = 6 + index * 16;
    const dim = entry.size >= 256 ? 0 : entry.size;
    header[base] = dim;
    header[base + 1] = dim;
    header[base + 2] = 0;
    header[base + 3] = 0;
    header.writeUInt16LE(1, base + 4);
    header.writeUInt16LE(32, base + 6);
    header.writeUInt32LE(entry.png.length, base + 8);
    header.writeUInt32LE(offset, base + 12);
    offset += entry.png.length;
  });
  return Buffer.concat([header, ...entries.map(entry => entry.png)]);
}

function main(argv) {
  const rawDir = argv[2];
  const project = argv[3];
  if (!rawDir || !project) {
    console.error("uso: node tools/icon-encode.mjs <rawDir> <projectRoot>");
    return 2;
  }
  const assets = path.join(project, "overlay", "assets");
  const renderer = path.join(project, "overlay", "renderer");
  const linux = path.join(assets, "linux");
  fs.mkdirSync(linux, { recursive: true });

  const render = size => encodePng(readBgra(path.join(rawDir, `${size}.bgra`), size), size);
  const cache = new Map();
  const png = size => {
    if (!cache.has(size)) cache.set(size, render(size));
    return cache.get(size);
  };

  const icoSizes = [16, 24, 32, 48, 64, 128, 256];
  const ico = buildIco(icoSizes.map(size => ({ size, png: png(size) })));
  fs.writeFileSync(path.join(assets, "archive.ico"), ico);
  fs.writeFileSync(path.join(renderer, "favicon-v3.ico"), ico);
  fs.writeFileSync(path.join(assets, "archive-256.png"), png(256));
  fs.writeFileSync(path.join(renderer, "archive-icon.png"), png(256));
  for (const size of [32, 64, 128]) fs.writeFileSync(path.join(linux, `${size}x${size}.png`), png(size));
  fs.writeFileSync(path.join(renderer, "favicon-96x96-v3.png"), png(96));
  fs.writeFileSync(path.join(renderer, "apple-touch-icon-v3.png"), png(180));
  fs.writeFileSync(path.join(renderer, "social-share.png"), png(512));

  const report = icoSizes.map(size => `${size}px=${png(size).length}B`).join(" ");
  console.log(`[icone] archive.ico ${ico.length}B (${report})`);
  console.log(`[icone] 256=${png(256).length}B 180=${png(180).length}B 96=${png(96).length}B 512=${png(512).length}B`);
  return 0;
}

try {
  process.exitCode = main(process.argv);
} catch (error) {
  console.error("[icone] falhou:", error?.message || error);
  process.exitCode = 1;
}
