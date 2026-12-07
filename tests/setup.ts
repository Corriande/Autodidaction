import 'fake-indexeddb/auto';
// Native image decoding verifies binary crops in Node just as createImageBitmap does in Chrome.
import { loadImage } from '@napi-rs/canvas';
globalThis.createImageBitmap = (async (source: Blob) => {
  const image = await loadImage(Buffer.from(await source.arrayBuffer()));
  return { width: image.width, height: image.height, close() {} } as ImageBitmap;
}) as typeof createImageBitmap;
