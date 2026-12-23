let table: Float32Array | null = null;

/** Every one of the 65,536 half-precision bit patterns, decoded once, so bulk decoding is a lookup. */
function halfTable(): Float32Array {
  if (table) return table;
  table = new Float32Array(65536);
  for (let bits = 0; bits < 65536; bits++) {
    const sign = bits & 0x8000 ? -1 : 1;
    const exponent = (bits >> 10) & 0x1f;
    const fraction = bits & 0x3ff;
    let value: number;
    if (exponent === 0) value = fraction * 2 ** -24;
    else if (exponent === 0x1f) value = fraction ? NaN : Infinity;
    else value = (1 + fraction / 1024) * 2 ** (exponent - 15);
    table[bits] = sign * value;
  }
  return table;
}

/**
 * Decodes little-endian IEEE float16 bytes. Hermes has no Float16Array, and a
 * DataView read keeps this correct whatever the byte offset of the input.
 */
export function decodeFloat16(bytes: Uint8Array): Float32Array {
  const lookup = halfTable();
  const count = bytes.byteLength >> 1;
  const view = new DataView(bytes.buffer, bytes.byteOffset, count * 2);
  const out = new Float32Array(count);
  for (let i = 0; i < count; i++) out[i] = lookup[view.getUint16(i * 2, true)];
  return out;
}
