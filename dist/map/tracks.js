import { lineColor } from '../livery.js';

// Offset a corridor at its joints by intersecting the parallel line segments.
// This keeps each lane the same width around a bend.
function normal(a, b) {
  const x = a.y - b.y, y = b.x - a.x;
  const length = Math.hypot(x, y);
  return { x: x / length, y: y / length };
}

export function prepareTrack(band) {
  const { points } = band;
  band.offsets = points.map((p, i) => {
    const a = i ? normal(points[i - 1], p) : normal(p, points[i + 1]);
    const b = i === points.length - 1 ? a : normal(p, points[i + 1]);
    const k = 1 + a.x * b.x + a.y * b.y;
    return k < .001 ? a : { x: (a.x + b.x) / k, y: (a.y + b.y) / k };
  });
  return band;
}

function stroke(ctx, band, offset, width, color) {
  const { points, offsets } = band;
  const path = points.map((p, i) => ({
    x: p.px + offset * offsets[i].x,
    y: p.py + offset * offsets[i].y,
  }));
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.moveTo(path[0].x, path[0].y);
  for (let i = 1; i < path.length - 1; i++) {
    const a = path[i - 1], b = path[i], c = path[i + 1];
    // Keep an arc inside both adjacent segments, including on tight loops.
    // At a stop, the lane has to pass through the marker itself.
    const u = Math.hypot(b.x - a.x, b.y - a.y);
    const v = Math.hypot(b.x - c.x, b.y - c.y);
    const cos = ((b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y)) / (u * v);
    const tangent = Math.sqrt(Math.max(0, 1 - cos) / Math.max(1e-6, 1 + cos));
    const radius = Math.min(23, Math.min(u, v) * .46 / (tangent || 1),
      points[i].id ? 1.8 / (Math.hypot(1, tangent) - 1) : Infinity);
    ctx.arcTo(b.x, b.y, c.x, c.y, radius);
  }
  ctx.lineTo(path.at(-1).x, path.at(-1).y);
  ctx.stroke();
}

export function drawTracks(ctx, corridors, focus, scale, color) {
  const size = Math.max(1.7, Math.min(6.6, scale * 7.6));
  const pitch = size * 1.24;
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const band of corridors) {
    if (focus) {
      stroke(ctx, band, 0, Math.min(3.1, size), color('map-muted'));
      continue;
    }
    const half = (band.colors.length - 1) / 2;
    stroke(ctx, band, (band.shift ?? 0) * pitch, 2 * half * pitch + size + 2.6, color('map-land'));
  }
  if (!focus) for (const band of corridors) {
    const anchor = (band.colors.length - 1) / 2 - (band.shift ?? 0);
    // At crossings without an interchange, separate the overpass in white.
    if (band.ids.includes('A') || band.ids.includes('M1') || band.ids.join() === '9' ||
        band.points[0].id === 'Velodromi' && band.ids.includes('11')) {
      // Stop the casing at the junction so it cannot erase adjacent lanes.
      ctx.lineCap = 'butt';
      stroke(ctx, band, 0, pitch * (band.colors.length - 1) + size + 2.8, color('map-land'));
      ctx.lineCap = 'round';
    }
    band.colors.forEach((value, i) => stroke(ctx, band, (i - anchor) * pitch, size, value));
  }
  if (!focus && scale > .48) {
    for (const band of corridors) if (band.flow) drawFlow(ctx, band, size);
  }
  if (focus) {
    for (const section of focus) {
      stroke(ctx, section, 0, size + 5.2, color('map-land'));
      stroke(ctx, section, 0, size + 1.8, section.colors[0]);
      drawFlow(ctx, { ...section, flow: 1 }, size + 2.2, 115);
    }
  }
  return { size, pitch };
}

function drawFlow(ctx, { points, flow, colors }, size, spacing = 0) {
  // The split at Maistraatintori has a separate arrow on either side.
  const stops = points.filter(p => p.id);
  let previous;
  for (const [i, start] of stops.slice(0, -1).entries()) {
    const leg = points.slice(points.indexOf(start), points.indexOf(stops[i + 1]) + 1);
    let best = 30, x, y, angle;
    for (let j = 1; j < leg.length; j++) {
      const a = leg[j - 1], b = leg[j];
      const dx = b.px - a.px, dy = b.py - a.py;
      if (Math.hypot(dx, dy) <= best) continue;
      best = Math.hypot(dx, dy);
      x = (a.px + b.px) / 2;
      y = (a.py + b.py) / 2;
      angle = Math.atan2(dy * flow, dx * flow);
    }
    if (angle === undefined) continue;
    if (previous && Math.hypot(previous.x - x, previous.y - y) < spacing) continue;
    previous = { x, y };
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    const r = Math.max(3, size * (colors.length > 1 ? .85 : .49));
    ctx.beginPath();
    ctx.moveTo(-r * .5, -r);
    ctx.lineTo(r * .55, 0);
    ctx.lineTo(-r * .5, r);
    ctx.lineWidth = 3.8;
    ctx.strokeStyle = '#1433488a';
    ctx.stroke();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = 'white';
    ctx.stroke();
    ctx.restore();
  }
}

// A major junction bridges every lane of its busiest corridor. At stops
// served by only some lines on a trunk, leave the non-stopping lanes clear.
function stopShape(station, pitch) {
  let best = { x: 0, y: 0, dx: 0, dy: 0, radius: 0 };
  for (const { band, i } of station.bands) {
    const colors = station.calls.map(lineColor);
    const lanes = band.colors.map((c, j) => colors.includes(c) ? j : -1).filter(j => j >= 0);
    if (!lanes.length) continue;
    const d = band.offsets[i];
    const shift = pitch * ((lanes[0] + lanes.at(-1) - band.colors.length + 1) / 2 + (band.shift ?? 0));
    const radius = pitch * (lanes.at(-1) - lanes[0]) / 2;
    if (radius >= best.radius) {
      best = { x: d.x * shift, y: d.y * shift, dx: d.x * radius, dy: d.y * radius, radius };
    }
  }
  return best;
}

function capsule(ctx, x, y, dx, dy, diameter, color) {
  if (!dx && !dy) {
    ctx.beginPath();
    ctx.fillStyle = color;
    ctx.arc(x, y, diameter / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.lineWidth = diameter;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - dx, y - dy);
  ctx.lineTo(x + dx, y + dy);
  ctx.stroke();
}

function triangle(ctx, x, y, angle, r, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.lineTo(-r * .62, -r * .85);
  ctx.lineTo(-r * .62, r * .85);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'white';
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

export function drawStops(ctx, stops, selected, markers, widths, scale, color) {
  const { size, pitch } = widths;
  const navy = '#143348';
  const boxes = [];
  for (const s of stops) {
    const line = selected?.get(s.id);
    const muted = selected && !line;
    const link = (s.bands.length > 1 && s.calls.length > 1) || s.rank === 0;
    s.rx = s.ry = 0;
    const key = markers.get(s.id);
    const major = key || link;
    if (!key && (muted || (!selected && !link && scale < .34) ||
        (!selected && scale < .16 && s.rank > 0))) {
      continue;
    }
    const shape = selected ? { x: 0, y: 0, dx: 0, dy: 0 } : stopShape(s, pitch);
    const x = s.px + shape.x, y = s.py + shape.y;
    const dx = shape.dx, dy = shape.dy;
    const r = major ? Math.max(2.6, size * 1.22) : Math.max(2.35, size * .8);
    const lineOnly = s.restrictions.find(c => line === c.id);
    const oneDirection = !selected && s.restrictions.length === s.calls.length;
    const arrow = lineOnly || (oneDirection && s.restrictions[0]);
    s.rx = Math.abs(dx) + Math.abs(shape.x) + r;
    s.ry = Math.abs(dy) + Math.abs(shape.y) + r;
    if (arrow && !key && (scale > .43 || selected)) {
      triangle(ctx, x, y, arrow.angle, Math.max(5.5, size * 1.38), navy);
    } else {
      const ink = major ? navy : lineColor(line ?? s.calls[0]);
      const rim = major ? Math.min(2.5, Math.max(1.5, size * .44)) : Math.min(1.9, size * .37);
      if (major) capsule(ctx, x, y, dx, dy, r * 2 + 1.6, 'white');
      capsule(ctx, x, y, dx, dy, r * 2, ink);
      capsule(ctx, x, y, dx, dy, r * 2 - 2 * rim, 'white');
    }
    if (key) {
      const radius = key === '•' ? 8 : 12;
      ctx.fillStyle = key === '•' ? '#007356' : navy;
      ctx.strokeStyle = 'white';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(s.px, s.py, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fill();
      ctx.font = '850 14px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'white';
      ctx.fillText(key, s.px, s.py + 1);
      s.rx = Math.max(s.rx, radius + 1);
      s.ry = Math.max(s.ry, radius + 1);
    }
    boxes.push({ x: s.px - s.rx, y: s.py - s.ry, w: 2 * s.rx, h: 2 * s.ry, pin: key });
  }
  return boxes;
}
