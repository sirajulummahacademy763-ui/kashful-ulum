// Turns a phone photo of a signature on paper into a clean transparent PNG (only the ink stays).
// Everything happens on the phone: the photo is never uploaded anywhere.

const MAX_WORK = 1000;   // the photo is shrunk to this size for processing
const MAX_OUT = 520;     // width of the saved signature

async function loadBitmap(file) {
  if (window.createImageBitmap) {
    try { return await createImageBitmap(file, { imageOrientation: "from-image" }); } catch { /* fall back below */ }
  }
  const url = URL.createObjectURL(file);
  try {
    return await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("This file is not a picture")); i.src = url; });
  } finally { setTimeout(() => URL.revokeObjectURL(url), 5000); }
}

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export async function cleanSignature(file) {
  const bmp = await loadBitmap(file);
  const sw = bmp.width || bmp.naturalWidth, sh = bmp.height || bmp.naturalHeight;
  const k = Math.min(1, MAX_WORK / Math.max(sw, sh));
  const W = Math.max(40, Math.round(sw * k)), H = Math.max(40, Math.round(sh * k));
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const cx = cv.getContext("2d", { willReadFrequently: true });
  cx.fillStyle = "#fff"; cx.fillRect(0, 0, W, H);
  cx.drawImage(bmp, 0, 0, W, H);
  const img = cx.getImageData(0, 0, W, H), px = img.data, N = W * H;

  const lum = new Float32Array(N);
  for (let i = 0; i < N; i++) lum[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];

  // 1. Estimate the paper (its brightness and shadows): the brightest pixel in every block, then smoothed.
  const B = Math.max(14, Math.round(Math.min(W, H) / 28)), bw = Math.ceil(W / B), bh = Math.ceil(H / B);
  let low = new Float32Array(bw * bh);
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
    let m = 0;
    for (let y = by * B; y < Math.min(H, (by + 1) * B); y++) for (let x = bx * B; x < Math.min(W, (bx + 1) * B); x++) if (lum[y * W + x] > m) m = lum[y * W + x];
    low[by * bw + bx] = m;
  }
  for (let pass = 0; pass < 2; pass++) {            // a signature never fills a whole block: keep the local maximum
    const nx = new Float32Array(low.length);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      let m = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const yy = y + dy, xx = x + dx;
        if (yy >= 0 && yy < bh && xx >= 0 && xx < bw) m = Math.max(m, low[yy * bw + xx]);
      }
      nx[y * bw + x] = m;
    }
    low = nx;
  }
  const bgAt = (x, y) => {                          // smooth (bilinear) paper brightness at a pixel
    const fx = Math.min(bw - 1, Math.max(0, x / B - 0.5)), fy = Math.min(bh - 1, Math.max(0, y / B - 0.5));
    const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(bw - 1, x0 + 1), y1 = Math.min(bh - 1, y0 + 1), ax = fx - x0, ay = fy - y0;
    return (low[y0 * bw + x0] * (1 - ax) + low[y0 * bw + x1] * ax) * (1 - ay) + (low[y1 * bw + x0] * (1 - ax) + low[y1 * bw + x1] * ax) * ay;
  };

  // 2. How dark each pixel is compared with the paper around it = how much ink there is.
  const alpha = new Float32Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const bg = Math.max(60, bgAt(x, y));
    alpha[y * W + x] = smooth(0.13, 0.42, 1 - lum[y * W + x] / bg);
  }

  // 3. Remove dust: tiny separate specks.
  const lab = new Int32Array(N), size = [0];
  const stack = new Int32Array(N);
  let nl = 0;
  for (let s = 0; s < N; s++) {
    if (alpha[s] < 0.3 || lab[s]) continue;
    nl++; let sp = 0, cnt = 0; stack[sp++] = s; lab[s] = nl;
    while (sp) {
      const p = stack[--sp]; cnt++;
      const x = p % W, y = (p - x) / W;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const q = yy * W + xx;
        if (alpha[q] >= 0.3 && !lab[q]) { lab[q] = nl; stack[sp++] = q; }
      }
    }
    size[nl] = cnt;
  }
  const biggest = Math.max(0, ...size);
  const minKeep = Math.max(25, biggest * 0.004);
  let x0 = W, y0 = H, x1 = -1, y1 = -1, r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < N; i++) {
    if (alpha[i] >= 0.3 && size[lab[i]] < minKeep) alpha[i] = 0;
    else if (alpha[i] < 0.3 && lab[i] === 0) { /* faint halo near ink is kept, far faint noise removed below */ }
    if (alpha[i] >= 0.3) {
      const x = i % W, y = (i - x) / W;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (alpha[i] > 0.85) { r += px[i * 4]; g += px[i * 4 + 1]; b += px[i * 4 + 2]; n++; }
    }
  }
  if (x1 < 0 || n < 30) throw new Error("No signature found. Sign with a dark pen on plain white paper, in good light, and fill the photo with the signature.");

  // 4. One clean ink colour (the pen colour, a little darker so it prints well), with the ink strength as transparency.
  const ir = Math.round(0.62 * r / n), ig = Math.round(0.62 * g / n), ib = Math.round(0.62 * b / n);
  const pad = 8, cx0 = Math.max(0, x0 - pad), cy0 = Math.max(0, y0 - pad), cw = Math.min(W, x1 + pad + 1) - cx0, ch = Math.min(H, y1 + pad + 1) - cy0;
  const out = document.createElement("canvas"); out.width = cw; out.height = ch;
  const ox = out.getContext("2d"), od = ox.createImageData(cw, ch);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const i = (y + cy0) * W + (x + cx0), o = (y * cw + x) * 4;
    od.data[o] = ir; od.data[o + 1] = ig; od.data[o + 2] = ib;
    od.data[o + 3] = alpha[i] < 0.08 ? 0 : Math.round(Math.min(1, alpha[i] * 1.3) * 255);
  }
  ox.putImageData(od, 0, 0);

  // 5. A sensible size for the certificate.
  const scale = Math.min(1, MAX_OUT / cw), fw = Math.max(1, Math.round(cw * scale)), fh = Math.max(1, Math.round(ch * scale));
  const fin = document.createElement("canvas"); fin.width = fw; fin.height = fh;
  const fx = fin.getContext("2d"); fx.imageSmoothingQuality = "high"; fx.drawImage(out, 0, 0, fw, fh);
  return { dataUrl: fin.toDataURL("image/png"), width: fw, height: fh };
}
