import { crc32, deflateSync } from "node:zlib";

import { DWORD_BYTES } from "#src/host/system/win32.ts";

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const HEADER_BYTES = 13;
const BIT_DEPTH_AT = 8;
const COLOR_TYPE_AT = 9;
const BITS_PER_CHANNEL = 8;
const RGBA = 6;
const ICO_HEADER_BYTES = 22;

/** Bytes of one 32-bit pixel */
export const PIXEL_BYTES = 4;

function pngChunk({ type, data }: { type: string; data: Buffer }) {
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const length = Buffer.alloc(DWORD_BYTES);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(DWORD_BYTES);
  checksum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, checksum]);
}

/** A square picture of RGBA bytes, straight alpha, as a PNG file */
export function pngOf({ size, rgba }: { size: number; rgba: Buffer }) {
  const header = Buffer.alloc(HEADER_BYTES);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, DWORD_BYTES);
  header.writeUInt8(BITS_PER_CHANNEL, BIT_DEPTH_AT);
  header.writeUInt8(RGBA, COLOR_TYPE_AT);
  const rowBytes = size * PIXEL_BYTES;
  const noFilter = Buffer.alloc(1);
  const rows = Array.from({ length: size }, (_, y) =>
    Buffer.concat([noFilter, rgba.subarray(y * rowBytes, (y + 1) * rowBytes)])
  );
  return Buffer.concat([
    PNG_SIGNATURE,
    pngChunk({
      type: "IHDR",
      data: header
    }),
    pngChunk({
      type: "IDAT",
      data: deflateSync(Buffer.concat(rows))
    }),
    pngChunk({
      type: "IEND",
      data: Buffer.alloc(0)
    })
  ]);
}

/** An icon file that holds one PNG picture */
export function icoOf({ size, png }: { size: number; png: Buffer }) {
  const header = Buffer.from([0, 0, 1, 0, 1, 0, size, size, 0, 0, 1, 0, BITS_PER_CHANNEL * PIXEL_BYTES, 0]);
  const place = Buffer.alloc(ICO_HEADER_BYTES - header.length);
  place.writeUInt32LE(png.length, 0);
  place.writeUInt32LE(ICO_HEADER_BYTES, DWORD_BYTES);
  return Buffer.concat([header, place, png]);
}
