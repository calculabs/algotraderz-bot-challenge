// Preserve every bit of the baked Int16 vertex records and Uint16 triangle
// indices. Adjacent vertices and indices usually differ by small amounts.
// Store each channel's deltas in order, low bytes first, so gzip sees long
// runs of the same high byte. Arithmetic wraps at 16 bits, including indices.
export function packMesh(words, count) {
  const bytes = new Uint8Array(words.byteLength);
  let k = 0;
  for (let channel = 0; channel < 8; channel++) {
    const indices = channel === 7;
    const end = indices ? words.length : count * 7;
    let previous = 0;
    for (let i = indices ? count * 7 : channel; i < end; i += indices ? 1 : 7) {
      const delta = words[i] - previous;
      bytes[k] = delta;
      bytes[k + words.length] = delta >> 8;
      previous = words[i];
      k++;
    }
  }
  return bytes;
}

export function unpackMesh(bytes, count) {
  const words = new Int16Array(bytes.length / 2);
  let k = 0;
  for (let channel = 0; channel < 8; channel++) {
    const indices = channel === 7;
    const end = indices ? words.length : count * 7;
    let previous = 0;
    for (let i = indices ? count * 7 : channel; i < end; i += indices ? 1 : 7) {
      words[i] = previous + (bytes[k] | (bytes[k + words.length] << 8));
      previous = words[i];
      k++;
    }
  }
  return words.buffer;
}
