// Reads barcodes with the camera or from a photo. iPhone browsers have no barcode reader of their own, so this brings
// one (vendor/zxing-wasm), loaded the first time it's needed.
import { barcodeDigits, tidyBarcode, validBarcode } from './barcode.js';

const OPTIONS = { formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'], tryInvert: false, maxNumberOfSymbols: 1 };

let reader;
export function loadReader() {
  reader ??= import('../vendor/zxing-wasm/reader/index.js').then(async (zxing) => {
    const wasm = new URL('../vendor/zxing-wasm/reader/zxing_reader.wasm', import.meta.url).href;
    await zxing.prepareZXingModule({ overrides: { locateFile: () => wasm }, fireImmediately: true });
    return zxing;
  }).catch((e) => { reader = null; throw e; });
  return reader;
}

async function read(imageData) {
  const zxing = await loadReader();
  const [found] = await zxing.readBarcodes(imageData, OPTIONS);
  if (!found?.isValid) return null;
  const code = tidyBarcode(barcodeDigits(found.text, found.format));
  return validBarcode(code) ? code : null;
}

const canvas = () => {
  const c = document.createElement('canvas');
  return [c, c.getContext('2d', { willReadFrequently: true })];
};

export async function readPhoto(file) {
  const bitmap = await createImageBitmap(file);
  const [c, ctx] = canvas();
  // The full size first catches a small barcode; a smaller copy evens out a noisy or blurry one.
  for (const max of [2400, 1000]) {
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    c.width = Math.round(bitmap.width * scale);
    c.height = Math.round(bitmap.height * scale);
    ctx.drawImage(bitmap, 0, 0, c.width, c.height);
    const code = await read(ctx.getImageData(0, 0, c.width, c.height));
    if (code) return code;
  }
  return null;
}

/** Shows the camera in `video` and calls onCode once with the first barcode. Returns {stop}. Throws when there's no camera. */
export async function startCamera(video, onCode) {
  if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no camera access'), { name: isSecureContext ? 'NotFoundError' : 'InsecureError' });
  let stopped = false, timer, stream;
  const stop = () => {
    stopped = true;
    clearTimeout(timer);
    stream?.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
  };
  const loading = loadReader();
  loading.catch(() => {}); // reported below
  stream = await navigator.mediaDevices.getUserMedia({
    audio: false, video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
  });
  try {
    video.srcObject = stream;
    await video.play();
    await loading;
  } catch (e) { stop(); throw e; }

  // Phones can't focus as close as people hold a barcode; zoomed in, it fills the frame from further away.
  const [track] = stream.getVideoTracks();
  const zoom = track.getCapabilities?.().zoom;
  if (zoom?.max >= 2) track.applyConstraints({ advanced: [{ zoom: 2 }] }).catch(() => {});

  const [c, ctx] = canvas();
  let last = null;
  const look = async () => {
    if (stopped) return;
    const { videoWidth: w, videoHeight: h } = video;
    if (w && h) {
      // Only the part that's on screen: the picture is cropped to fill the view.
      const shown = video.clientWidth / video.clientHeight || 1;
      const cw = Math.min(w, h * shown), ch = Math.min(h, w / shown);
      const scale = Math.min(1, 1280 / cw);
      c.width = Math.round(cw * scale);
      c.height = Math.round(ch * scale);
      ctx.drawImage(video, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, c.width, c.height);
      const code = await read(ctx.getImageData(0, 0, c.width, c.height)).catch(() => null);
      if (stopped) return;
      // Twice the same before it counts, so a blurred frame can't bring up the wrong item.
      if (code && code === last) { stopped = true; onCode(code); return; }
      last = code ?? last;
    }
    timer = setTimeout(look, 60);
  };
  look();
  return { stop };
}
