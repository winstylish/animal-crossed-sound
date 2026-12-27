// Draws the app and tray icons (a chatty key cap) and writes them as PNG files.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

function png(size, pixel) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const n = 4; // supersampling
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0, 0];
      for (let j = 0; j < n * n; j++) {
        const c = pixel((x + ((j % n) + 0.5) / n) / size, (y + (Math.floor(j / n) + 0.5) / n) / size);
        if (!c) continue;
        for (let k = 0; k < 3; k++) sum[k] += c[k];
        sum[3]++;
      }
      const at = y * (size * 4 + 1) + 1 + x * 4;
      if (sum[3]) for (let k = 0; k < 3; k++) raw[at + k] = Math.round(sum[k] / sum[3]);
      raw[at + 3] = Math.round((sum[3] / (n * n)) * 255);
    }
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length);
    body.copy(out, 4);
    out.writeUInt32BE(zlib.crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
}

const inBox = (x, y, l, t, r, b, rad) => {
  if (x < l || x > r || y < t || y > b) return false;
  const dx = Math.max(l + rad - x, 0, x - (r - rad));
  const dy = Math.max(t + rad - y, 0, y - (b - rad));
  return dx * dx + dy * dy <= rad * rad;
};
const inOval = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

const face = (x, y) =>
  inOval(x, y, 0.36, 0.38, 0.045, 0.065) || inOval(x, y, 0.64, 0.38, 0.045, 0.065) ||
  inOval(x, y, 0.5, 0.56, 0.1, 0.085);

const colour = (x, y) => {
  if (face(x, y)) return [44, 36, 72];
  if (inBox(x, y, 0.17, 0.13, 0.83, 0.73, 0.13)) return [255, 214, 102];
  if (inBox(x, y, 0.08, 0.08, 0.92, 0.92, 0.18)) return [232, 137, 74];
  return null;
};
const mono = (x, y) => (inBox(x, y, 0.06, 0.06, 0.94, 0.94, 0.2) && !face(x, y) ? [0, 0, 0] : null);

const root = path.join(__dirname, '..');
const save = (file, size, draw) => fs.writeFileSync(path.join(root, file), png(size, draw));
save('build/icon.png', 1024, colour);
save('assets/tray.png', 16, colour);
save('assets/tray@2x.png', 32, colour);
save('assets/trayTemplate.png', 16, mono); // macOS tints this for light/dark menu bars
save('assets/trayTemplate@2x.png', 32, mono);
