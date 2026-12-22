// PNG reading/writing and comparison used by the visual checks (ADR 21).
import assert from "node:assert/strict";
import zlib from "node:zlib";
import { describe, test } from "node:test";
import { compareImages, decodePng, encodePngRgb, type Image } from "../scripts/png";

const rgbImage = (width: number, height: number, f: (x: number, y: number) => [number, number, number]): Image => {
  const data = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) data.set(f(x, y), (y * width + x) * 3);
  return { width, height, channels: 3, data };
};

// Build a PNG with a chosen filter on every row (our encoder only writes filter 0).
const pngWithFilter = (img: Image, filter: number): Buffer => {
  const stride = img.width * img.channels;
  const raw = Buffer.alloc((stride + 1) * img.height);
  for (let y = 0; y < img.height; y++) {
    raw[y * (stride + 1)] = filter;
    for (let x = 0; x < stride; x++) {
      const v = img.data[y * stride + x];
      const left = x >= img.channels ? img.data[y * stride + x - img.channels] : 0;
      const up = y > 0 ? img.data[(y - 1) * stride + x] : 0;
      const ul = y > 0 && x >= img.channels ? img.data[(y - 1) * stride + x - img.channels] : 0;
      const p = left + up - ul;
      const pa = Math.abs(p - left), pb = Math.abs(p - up), pc = Math.abs(p - ul);
      const pred = [0, left, up, (left + up) >> 1, pa <= pb && pa <= pc ? left : pb <= pc ? up : ul][filter];
      raw[y * (stride + 1) + 1 + x] = (v - pred) & 0xff;
    }
  }
  const base = encodePngRgb(img.width, img.height, img.data);
  // Replace the IDAT of our own encoding with the filtered one.
  const ihdrEnd = 8 + 25;
  const idat = zlib.deflateSync(raw);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(idat.length);
  const type = Buffer.from("IDAT");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(zlib.crc32(Buffer.concat([type, idat])) >>> 0);
  return Buffer.concat([base.subarray(0, ihdrEnd), len, type, idat, crc, base.subarray(base.length - 12)]);
};

const gradient = rgbImage(7, 5, (x, y) => [x * 30, y * 50, (x * y * 13) % 256]);

describe("PNG round trip", () => {
  test("encode then decode gives the same pixels", () => {
    const back = decodePng(encodePngRgb(gradient.width, gradient.height, gradient.data));
    assert.equal(back.width, 7);
    assert.equal(back.height, 5);
    assert.equal(back.channels, 3);
    assert.ok(back.data.equals(gradient.data));
  });

  for (const filter of [0, 1, 2, 3, 4]) {
    test(`decodes PNG row filter ${filter}`, () => {
      assert.ok(decodePng(pngWithFilter(gradient, filter)).data.equals(gradient.data));
    });
  }

  test("rejects files that are not PNG", () => {
    assert.throws(() => decodePng(Buffer.from("hello world")), /not a PNG/);
  });
});

describe("compareImages", () => {
  test("identical images: nothing changed", () => {
    const c = compareImages(gradient, gradient);
    assert.equal(c.changedPixels, 0);
    assert.equal(c.maxDelta, 0);
  });

  test("small noise under the tolerance is ignored", () => {
    const noisy = rgbImage(7, 5, (x, y) => [Math.min(255, x * 30 + 10), y * 50, (x * y * 13) % 256]);
    assert.equal(compareImages(gradient, noisy).changedPixels, 0);
  });

  test("a changed pixel is counted and marked red in the diff", () => {
    const one = rgbImage(7, 5, (x, y) => (x === 3 && y === 2 ? [255, 255, 255] : [x * 30, y * 50, (x * y * 13) % 256]));
    const c = compareImages(gradient, one);
    assert.equal(c.changedPixels, 1);
    const i = (2 * 7 + 3) * 3;
    assert.deepEqual([...c.diff!.subarray(i, i + 3)], [255, 0, 0]);
  });

  test("different sizes always fail", () => {
    const c = compareImages(gradient, rgbImage(8, 5, () => [0, 0, 0]));
    assert.equal(c.sameSize, false);
    assert.equal(c.changedRatio, 1);
  });
});
