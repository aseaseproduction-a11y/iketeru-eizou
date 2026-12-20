"use strict";
// This page never submits the file. Decode six samples in a detached video element.
async function sampleClip(file, row) {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  const url = URL.createObjectURL(file);
  const wait = event =>
    new Promise((resolve, reject) => {
      const done = e => {
        clearTimeout(timeout);
        video.onerror = video["on" + event] = null;
        if (e?.type === event) resolve();
        else reject(new Error("decode"));
      };
      const timeout = setTimeout(done, 15000);
      video.onerror = video["on" + event] = done;
    });
  try {
    const ready = wait("loadeddata");
    video.src = url;
    await ready;
    const start = row.a ?? 0,
      end = Math.min(row.b ?? video.duration, video.duration);
    if (
      !Number.isFinite(end) ||
      end - start < 0.1 ||
      (row.b && row.b > video.duration + 0.1)
    )
      throw new Error("range");
    const canvas = document.createElement("canvas"),
      ctx = canvas.getContext("2d", { willReadFrequently: true });
    const aspect = video.videoWidth / video.videoHeight;
    const w = (canvas.width = Math.max(
      30,
      3 * Math.round(Math.min(480, 480 * aspect) / 3)
    ));
    const h = (canvas.height = Math.max(
      30,
      3 * Math.round(Math.min(480, 480 / aspect) / 3)
    ));
    const seconds = [],
      images = [],
      samples = [],
      colors = [];
    for (let j = 0; j < 6; j++) {
      const s =
        start +
        (end - start) * 0.1 +
        (Math.min(7, (end - start) * 0.8) * (j + 0.5)) / 6;
      const seek = wait("seeked");
      video.currentTime = s;
      await seek;
      ctx.drawImage(video, 0, 0, w, h);
      const rgba = ctx.getImageData(0, 0, w, h).data,
        gray = new Uint8Array(w * h);
      for (let i = 0; i < gray.length; i++)
        gray[i] = Math.round(
          0.299 * rgba[i * 4] +
            0.587 * rgba[i * 4 + 1] +
            0.114 * rgba[i * 4 + 2]
        );
      samples.push(gray);
      if ([0, 3, 5].includes(j)) {
        images.push(canvas.toDataURL("image/jpeg", 0.82));
        seconds.push(s);
      }
      if (j === 3) {
        const bins = new Map();
        for (let i = 0; i < rgba.length; i += 16) {
          const c = [rgba[i], rgba[i + 1], rgba[i + 2]]
            .map(v => ((v & 240) + 8).toString(16).padStart(2, "0"))
            .join("");
          bins.set(c, (bins.get(c) || 0) + 1);
        }
        colors.push(
          ...Array.from(bins)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([c]) => "#" + c)
        );
      }
    }
    const peakEdge = [],
      peakChange = [],
      contrast = [],
      polarity = [],
      scores = [];
    const lum = v =>
      v <= 10 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4;
    for (let k = 0; k < 9; k++) {
      let peak = 0,
        change = 0,
        black = 21,
        white = 21;
      for (const [j, g] of samples.entries()) {
        const values = [];
        let edges = 0,
          diff = 0;
        const left = ((k % 3) * w) / 3,
          top = (Math.floor(k / 3) * h) / 3;
        for (let y = top; y < top + h / 3 - 1; y++)
          for (let x = left; x < left + w / 3 - 1; x++) {
            const p = y * w + x,
              v = g[p];
            values.push(v);
            if (Math.abs(g[p + 1] - v) + Math.abs(g[p + w] - v) > 45) edges++;
            if (j) diff += Math.abs(samples[j - 1][p] - v);
          }
        values.sort((a, b) => a - b);
        const n = values.length,
          low = values[Math.floor(n * 0.1)],
          high = values[Math.floor(n * 0.9)];
        peak = Math.max(peak, (100 * edges) / n);
        change = Math.max(change, diff / n);
        black = Math.min(black, (lum(low) + 0.05) / 0.05);
        white = Math.min(white, 1.05 / (lum(high) + 0.05));
      }
      peakEdge.push(peak);
      peakChange.push(change);
      contrast.push(Math.max(black, white));
      polarity.push(black > white ? "dark" : "light");
      scores.push(peak + change / 9 + 4 * Math.max(0, 4.5 - contrast[k]));
    }
    const pick = scores.indexOf(Math.min(...scores));
    const usable =
      contrast[pick] >= 4.5 && peakEdge[pick] <= 8 && peakChange[pick] <= 42;
    return {
      samples: 6,
      seconds,
      colors,
      images,
      grid: peakEdge,
      temporal: { peakEdge, peakChange, contrast, polarity, pick, usable },
    };
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}
