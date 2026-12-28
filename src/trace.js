// Local scan-to-outline conversion. All distances below are in pixels on
// a 500 px working image, so scan DPI does not change the tools' behavior.
(() => {
  'use strict';
  const size = 500;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

  // Remove dust on the paper and fill pinholes in the ink. Use complementary
  // connectivities so diagonal pen strokes remain joined.
  function clean(field, w, minimum) {
    if (minimum <= 1) return;
    const seen = new Uint8Array(field.length);
    const queue = new Int32Array(field.length);
    const sides = [1, -1, w, -w];
    const all = [...sides, w + 1, w - 1, 1 - w, -1 - w];
    for (let start = 0; start < field.length; start++) {
      if (seen[start]) continue;
      const ink = field[start] > 0;
      const offsets = ink ? all : sides;
      queue[0] = start;
      seen[start] = 1;
      let length = 1;
      for (let head = 0; head < length; head++) {
        const i = queue[head];
        // The grid has a continuous white rim. Any wrapped neighbor is
        // white and already belongs to the same exterior component.
        for (let k = 0; k < offsets.length; k++) {
          const n = i + offsets[k];
          if (n >= 0 && n < field.length && !seen[n] && (field[n] > 0) === ink) {
            seen[n] = 1;
            queue[length++] = n;
          }
        }
      }
      if (length < minimum) {
        for (let j = 0; j < length; j++) field[queue[j]] = ink ? -0.5 : 0.5;
      }
    }
  }

  // Exact Euclidean distance to the nearest ink (or paper) pixel. First
  // solve rows, then evaluate the lower envelope of parabolas per column.
  // This grows the stroke with a round pen instead of a square filter.
  function offset(field, w, h, weight) {
    const sign = weight > 0 ? 1 : -1;
    const radius = Math.abs(weight);
    const d = new Float32Array(field.length);
    for (let row = 0; row < field.length; row += w) {
      let dx = w + h;
      for (let i = row; i < row + w; i++) {
        dx = field[i] * sign > 0 ? 0 : dx + 1;
        d[i] = dx;
      }
      dx = w + h;
      for (let i = row + w - 1; i >= row; i--) {
        dx = Math.min(dx + 1, d[i]);
        d[i] = dx * dx;
      }
    }
    const sites = new Int32Array(h);
    const cuts = new Float64Array(h + 1);
    for (let x = 0; x < w; x++) {
      let k = 0;
      sites[0] = 0;
      cuts[0] = -Infinity;
      for (let y = 1; y < h; y++) {
        const val = d[x + y * w] + y * y;
        let cut;
        while (true) {
          const p = sites[k];
          cut = (val - d[x + p * w] - p * p) / (2 * (y - p));
          if (cut > cuts[k]) break;
          k--;
        }
        sites[++k] = y;
        cuts[k] = cut;
      }
      cuts[k + 1] = Infinity;
      k = 0;
      for (let y = 0; y < h; y++) {
        while (cuts[k + 1] < y) k++;
        const p = sites[k];
        const distance = Math.sqrt((y - p) ** 2 + d[x + p * w]);
        const i = x + y * w;
        const newValue = sign * clamp(radius + 0.5 - distance, -0.5, 0.5);
        field[i] += Math.min(1, radius * 2) * (newValue - field[i]);
      }
    }
  }

  // Closed Douglas–Peucker reduction. Split at the opposite side of the
  // loop first, then simplify both arcs. Fall back on tiny features.
  function simplify(points, tolerance) {
    const n = points.length;
    const keep = new Uint8Array(n);
    let opposite = 0, far = 0;
    const a = points[0];
    for (let i = 1; i < n; i++) {
      const p = points[i];
      const d = (p.x - a.x) ** 2 + (p.y - a.y) ** 2;
      if (d > far) { far = d; opposite = i; }
    }
    keep[0] = keep[opposite] = 1;
    const stack = [0, opposite, opposite, n];
    while (stack.length) {
      const end = stack.pop(), start = stack.pop();
      const u = points[start], v = points[end % n];
      const dx = v.x - u.x, dy = v.y - u.y;
      const len2 = dx * dx + dy * dy || 1;
      let worst = tolerance * tolerance, index;
      for (let i = start + 1; i < end; i++) {
        const x = points[i].x - u.x, y = points[i].y - u.y;
        const t = clamp((x * dx + y * dy) / len2, 0, 1);
        const dist = (x - dx * t) ** 2 + (y - dy * t) ** 2;
        if (dist > worst) { worst = dist; index = i; }
      }
      if (index !== undefined) {
        keep[index] = 1;
        stack.push(start, index, index, end);
      }
    }
    const result = points.filter((_, i) => keep[i]);
    if (result.length >= 3) return result;
    return tolerance > 0.05 ? simplify(points, tolerance * 0.4) : points;
  }

  // Add tangent-continuous quadratics between samples. Keep clearly
  // angular joins and limit rounding next to very long straight lines.
  function outline(points, smooth, commands) {
    const p = simplify(points, 0.015 + smooth * 0.95);
    const n = p.length;
    const rounded = p.map((b, i) => {
      const a = p[(i + n - 1) % n], c = p[(i + 1) % n];
      const u = Math.hypot(a.x - b.x, a.y - b.y);
      const v = Math.hypot(c.x - b.x, c.y - b.y);
      const dot = (b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y);
      if (!smooth || !u || !v || dot < (0.45 - 0.14 * smooth) * u * v) {
        return { start: b, end: b };
      }
      const reach = Math.min(0.5, smooth) * Math.min(2 * Math.min(u, v), 36 + 14 * smooth);
      function toward(q, length) {
        const t = Math.min(0.5, reach / length);
        return { x: b.x + (q.x - b.x) * t, y: b.y + (q.y - b.y) * t };
      }
      return { start: toward(a, u), end: toward(c, v) };
    });
    let prev;
    rounded.forEach(({ start, end }, i) => {
      if (!prev) commands.push(['M', start.x, start.y]);
      else if (Math.abs(prev.x - start.x) + Math.abs(prev.y - start.y) > 0.001) {
        commands.push(['L', start.x, start.y]);
      }
      if (start !== end) commands.push(['Q', p[i].x, p[i].y, end.x, end.y]);
      prev = end;
    });
    commands.push(['Z']);
  }

  // Marching squares. Each grid sample owns two edges, horizontal and
  // vertical. The links point around contours with ink on the right,
  // making counters wind opposite to the enclosing contour.
  function contours(f, w, smooth) {
    const next = new Uint32Array(2 * f.length);
    for (let i = 0; i < f.length - w - 1; i++) {
      const mask = (f[i] > 0 ? 1 : 0) | (f[i + 1] > 0 ? 2 : 0) |
        (f[i + w + 1] > 0 ? 4 : 0) | (f[i + w] > 0 ? 8 : 0);
      const top = 2 * i, left = top + 1, right = top + 3, bottom = top + 2 * w;
      switch (mask) {
        case 1: next[top] = left; break;
        case 2: next[right] = top; break;
        case 3: next[right] = left; break;
        case 4: next[bottom] = right; break;
        case 5: next[top] = right; next[bottom] = left; break;
        case 6: next[bottom] = top; break;
        case 7: next[bottom] = left; break;
        case 8: next[left] = bottom; break;
        case 9: next[top] = bottom; break;
        case 10: next[right] = bottom; next[left] = top; break;
        case 11: next[right] = bottom; break;
        case 12: next[left] = right; break;
        case 13: next[top] = right; break;
        case 14: next[left] = top; break;
      }
    }
    const commands = [];
    for (let start = 0; start < next.length; start++) {
      if (!next[start]) continue;
      const loop = [];
      let edge = start;
      do {
        const i = edge >> 1, vertical = edge & 1;
        const j = i + (vertical ? w : 1);
        const t = clamp(f[i] / (f[i] - f[j]), 0.01, 0.99);
        loop.push({ x: i % w + (vertical ? 0 : t), y: Math.floor(i / w) + (vertical ? t : 0) });
        const current = edge;
        edge = next[edge];
        next[current] = 0;
      } while (edge !== start);
      outline(loop, smooth, commands);
    }
    return commands;
  }

  // Use actual curve extrema for the box so setting an exact writing
  // height places the visible stroke, not a Bézier handle, on the guide.
  function trim(commands) {
    if (!commands.length) return null;
    const lo = [Infinity, Infinity], hi = [-Infinity, -Infinity], prev = [0, 0];
    for (const op of commands) {
      if (op[0] === 'Z') continue;
      for (let k = 0; k < 2; k++) {
        const p = prev[k], q = op[1 + k], r = op[op.length - 2 + k];
        let v = r;
        if (op[0] === 'Q' && (q - p) * (r - q) < 0) {
          const t = (p - q) / (p - 2 * q + r);
          v = (1 - t) ** 2 * p + 2 * (1 - t) * t * q + t * t * r;
        }
        lo[k] = Math.min(lo[k], v, r);
        hi[k] = Math.max(hi[k], v, r);
        prev[k] = r;
      }
    }
    const round = x => Math.round(x * 100) / 100;
    const d = commands.map(op => {
      for (let j = 1; j < op.length; j++) op[j] = round(op[j] - lo[(j - 1) % 2]);
      return op.join(' ');
    }).join(' ');
    return { d, width: round(hi[0] - lo[0]), height: round(hi[1] - lo[1]), lo };
  }

  window.traceInk = function traceInk(canvas, {
    threshold = 160, weight = 0, cleanup = 8, smooth = 1
  } = {}, placement) {
    if (!canvas.width || !canvas.height) return null;
    const scale = (placement?.resolution || size) / Math.max(canvas.width, canvas.height);
    const width = Math.max(1, Math.round(canvas.width * scale));
    const height = Math.max(1, Math.round(canvas.height * scale));
    const border = 13;
    const image = document.createElement('canvas');
    const w = image.width = width + 2 * border;
    const h = image.height = height + 2 * border;
    const ctx = image.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(canvas, border, border, width, height);
    const data = ctx.getImageData(0, 0, w, h).data;
    const field = new Float32Array(w * h);
    let hasInk = false;
    threshold = clamp(threshold, 1, 254);
    for (let i = 0; i < field.length; i++) {
      const j = i * 4;
      const luma = (299 * data[j] + 587 * data[j + 1] + 114 * data[j + 2]) / 1000;
      field[i] = clamp((threshold - 0.5 - luma) / 96, -0.5, 0.5);
      if (field[i] > 0) hasInk = true;
    }
    if (!hasInk) return null;
    clean(field, w, clamp(cleanup, 0, 100));
    if (+weight) offset(field, w, h, clamp(weight, -10, 10));
    const traced=trim(contours(field, w, clamp(smooth, 0, 3)));
    if(!traced)return null;
    const {lo,...result}=traced;
    if(placement)Object.assign(placement,{top:(lo[1]-border+.5)/height,scale:1/height});
    return result;
  };
})();
