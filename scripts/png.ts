// Minimal PNG reading/writing and image comparison for the visual checks (ADR 21).
// No dependency: Node's zlib does the (de)compression. Handles what Remotion writes:
// 8-bit, non-interlaced, greyscale/RGB/RGBA (+ grey-alpha). Unit-tested in tests/png.test.ts.
import zlib from "node:zlib";

export type Image = { width: number; height: number; channels: number; data: Buffer };

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const CHANNELS: Record<number, number> = { 0: 1, 2: 3, 4: 2, 6: 4 };

const paeth = (a: number, b: number, c: number) => {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
};

export const decodePng = (file: Buffer): Image => {
  if (!file.subarray(0, 8).equals(SIGNATURE)) throw new Error("not a PNG file");
  let width = 0;
  let height = 0;
  let channels = 0;
  const idat: Buffer[] = [];
  for (let at = 8; at < file.length; ) {
    const len = file.readUInt32BE(at);
    const type = file.toString("latin1", at + 4, at + 8);
    const body = file.subarray(at + 8, at + 8 + len);
    if (type === "IHDR") {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      const depth = body[8];
      const colour = body[9];
      if (depth !== 8 || body[12] !== 0 || !(colour in CHANNELS)) {
        throw new Error(`unsupported PNG (bit depth ${depth}, colour type ${colour}, interlace ${body[12]})`);
      }
      channels = CHANNELS[colour];
    } else if (type === "IDAT") {
      idat.push(body);
    } else if (type === "IEND") {
      break;
    }
    at += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const data = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? data[y * stride + x - channels] : 0;
      const up = y > 0 ? data[(y - 1) * stride + x] : 0;
      const upLeft = y > 0 && x >= channels ? data[(y - 1) * stride + x - channels] : 0;
      const v = line[x];
      const out =
        filter === 0 ? v
        : filter === 1 ? v + left
        : filter === 2 ? v + up
        : filter === 3 ? v + ((left + up) >> 1)
        : filter === 4 ? v + paeth(left, up, upLeft)
        : NaN;
      if (Number.isNaN(out)) throw new Error(`bad PNG filter ${filter}`);
      data[y * stride + x] = out & 0xff;
    }
  }
  return { width, height, channels, data };
};

const chunk = (type: string, body: Buffer) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(body.length);
  const typeBuf = Buffer.from(type, "latin1");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(zlib.crc32(Buffer.concat([typeBuf, body])) >>> 0);
  return Buffer.concat([len, typeBuf, body, crc]);
};

// Writes an 8-bit RGB PNG (used for diff images).
export const encodePngRgb = (width: number, height: number, rgb: Buffer): Buffer => {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) rgb.copy(raw, y * (width * 3 + 1) + 1, y * width * 3, (y + 1) * width * 3);
  return Buffer.concat([SIGNATURE, chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
};

// RGB of pixel i, ignoring alpha; greyscale is spread to RGB.
const rgbAt = (img: Image, i: number): [number, number, number] => {
  const o = i * img.channels;
  return img.channels <= 2 ? [img.data[o], img.data[o], img.data[o]] : [img.data[o], img.data[o + 1], img.data[o + 2]];
};

export type Comparison = {
  sameSize: boolean;
  changedPixels: number; // pixels where any colour channel differs by more than `tolerance`
  changedRatio: number;
  maxDelta: number;
  diff: Buffer | null; // RGB: the expected image dimmed, changed pixels in red
};

// Compare two images pixel by pixel. `tolerance` absorbs tiny anti-aliasing noise.
export const compareImages = (expected: Image, actual: Image, tolerance = 24): Comparison => {
  if (expected.width !== actual.width || expected.height !== actual.height) {
    return { sameSize: false, changedPixels: Infinity, changedRatio: 1, maxDelta: 255, diff: null };
  }
  const n = expected.width * expected.height;
  const diff = Buffer.alloc(n * 3);
  let changed = 0;
  let maxDelta = 0;
  for (let i = 0; i < n; i++) {
    const a = rgbAt(expected, i);
    const b = rgbAt(actual, i);
    const d = Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
    maxDelta = Math.max(maxDelta, d);
    if (d > tolerance) {
      changed++;
      diff[i * 3] = 255;
      diff[i * 3 + 1] = 0;
      diff[i * 3 + 2] = 0;
    } else {
      const grey = Math.round((a[0] + a[1] + a[2]) / 3 / 3);
      diff[i * 3] = diff[i * 3 + 1] = diff[i * 3 + 2] = grey;
    }
  }
  return { sameSize: true, changedPixels: changed, changedRatio: changed / n, maxDelta, diff };
};
