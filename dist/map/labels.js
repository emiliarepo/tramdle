import { lineColor, lineInk } from '../livery.js';
import { lineName } from '../game.js';
import { crosses } from './camera.js';
import { grid } from './diagram.js';

// Line numbers sit alongside long, uninterrupted runs. Omit a group when
// the current zoom leaves too little room for all of its badges.
const plates = [
  [5, -46, 'n', '1 8'], [58, -46, 's', 'M1 M2'], [55, -24, 's', '12'],
  [70, -58, 'e', '11 13'], [34, -62, 'w', '1 7'], [52, -81, 'e', '8 6'],
  [0, -37, 'w', 'A E I P K'], [-26, -20, 'e', '4 10 2 1'],
  [24, -78, 's', '11 13 7'], [19, -62, 'w', '9'], [10, -55, 'e', '3'],
  [-29, -79, 'e', '13 11'], [-22, -65, 's', '7 3 2'], [-12, 6, 's', '3 6'],
  [-25, -113, 'w', '9'], [33, -37, 'se', '7 6'], [20, -14, 'e', '3 9 6 12'],
  [-42, -123, 's', 'A E I P'], [16, -115, 'e', 'I P K'],
  [104, -24, 's', '11 12'], [34, -99, 'w', '1'], [-41, -65, 's', '4 7'],
  [-40, -87, 'e', '10'], [36, -4, 'e', '7'], [10, -37, 'w', '3 9'],
  [-3, 14, 's', '2 4'], [55, 14, 'n', '5 4'], [36, 36, 'e', '2'],
  [-31, 35, 'w', '3'], [-51, 41, 'e', '6'], [-69, 26, 'e', '9 7'],
  [-88, 21, 'w', '5'], [-109, 0, 's', 'M1 M2'], [-183, -23, 's', 'M1'],
  [140, -46, 'n', 'M1'], [135, -63, 'nw', 'M2'], [118, -72, 'w', '15'],
  [63, -123, 's', '15'], [-143, -70, 'w', '15'], [-111, -123, 'n', 'A E'],
  [-169, -123, 's', 'E'], [16, -155, 'w', 'I P K'], [-55, -159, 'e', 'I P'],
  [31, -198, 'nw', 'K'], [-12, -204, 's', 'I P'],
];

const overlaps = (a, b, d) => a.x < b.x + b.w + d && a.x + a.w + d > b.x &&
  a.y < b.y + b.h + d && a.y + a.h + d > b.y;

function position(s, side, w, h, gap) {
  const x = s.px + (side.includes('w') ? -w - s.rx - gap : side.includes('e') ? s.rx + gap : -w / 2);
  const y = s.py + (side.includes('n') ? -h - s.ry - gap : side.includes('s') ? s.ry + gap : -h / 2);
  return { x, y, w, h };
}

// On a small screen, a long endpoint name often fits above a pin but not
// centred on it. Slide it along that side before looking farther away.
function* alternatives(s, w, h, width) {
  const left = Math.max(6, s.px - s.rx - w);
  const right = Math.min(width - 6 - w, s.px + s.rx);
  for (const distance of [6, 15, 25, 38, 52]) {
    for (const side of ['n', 's']) {
      const { y } = position(s, side, w, h, distance);
      for (let x = left; x <= right; x += 8) yield { x, y, w, h };
    }
    for (const side of ['e', 'w']) {
      const { x, y } = position(s, side, w, h, distance);
      for (const shift of [-12, 12, -24, 24]) yield { x, y: y + shift, w, h };
    }
  }
}

function nearest(value, start, length) {
  return Math.max(start, Math.min(start + length, value));
}

export function drawLabels(ctx, scene) {
  const { width, height, scale, color, stops, markers, corridors, pitch, selected, project, puzzle } = scene;
  const obstacles = scene.boxes;
  const labels = [];
  const tracks = [];
  for (const { points, colors } of corridors) {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], z = points[i];
      tracks.push({ a, z, pad: colors.length * pitch / 2 + 1.5 });
    }
  }
  const inFrame = b => b.x > 4 && b.y > 4 && b.x + b.w < width - 4 && b.y + b.h < height - 4;
  const controls = [{ x: width - 53, y: 1, w: 53, h: 134 }, { x: 0, y: height - 25, w: 148, h: 25 },
    { x: width - 53, y: height - 53, w: 53, h: 53 }];
  if (scene.away) controls.push({ x: 0, y: 0, w: 180, h: 54 });
  obstacles.push(...controls);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  function name(s, muted = false) {
    const key = markers.has(s.id);
    const bold = key || (!muted && s.rank === 0);
    const px = muted ? 12 : (key ? 15 : bold ? 14 : 12.5) - (scale < .42 ? 1.5 : 0);
    ctx.font = (key ? 850 : bold ? 780 : 620) + ' ' + px + 'px "DM Sans", sans-serif';
    const measure = t => Math.ceil(ctx.measureText(t).width) + 2;
    const w = measure(s.id), h = px + 3;
    let fallback, minCost = Infinity;
    const conflicts = b => !inFrame(b) || labels.some(l => overlaps(b, l, 4));
    // A perpendicular crossing obscures less of a line than an entire
    // horizontal track hidden behind a long name.
    const cost = b => tracks.reduce((c, t) => c + (crosses(b, t) ?
      (t.a.py === t.z.py ? 10 : 1) : 0), 0);
    const sides = new Set([s.side, 'ne', 'nw', 'se', 'sw', 'e', 'w', 'n', 's']);
    for (const gap of bold ? [6, 12] : [5]) {
      for (const side of sides) {
        const b = position(s, side, w, h, gap);
        if (conflicts(b) || obstacles.some(rect => overlaps(b, rect, 2))) continue;
        if (!tracks.some(t => crosses(b, t))) return write(b);
        if (!muted && (key || bold && scale > .2 || s.rank === 1 && scale >= 1)) {
          const score = cost(b) + (gap === 12 ? .5 : 0);
          if (score < minCost) { fallback = b; minCost = score; }
        }
      }
    }
    if (key) {
      const variants = [[s.id]];
      const space = s.id.indexOf(' ');
      if (space > 0) variants.push([s.id.slice(0, space), s.id.slice(space + 1)]);
      for (const parts of variants) {
        const length = Math.max(...parts.map(measure));
        for (const b of alternatives(s, length, h * parts.length, width)) {
          if (conflicts(b) || controls.some(c => overlaps(c, b, 2))) continue;
          const dx = nearest(s.px, b.x, b.w) - s.px;
          const dy = nearest(s.py, b.y, b.h) - s.py;
          const distance = Math.hypot(dx, dy);
          const penalty = .19 + Math.max(0, distance - 20) / 12 + (parts.length - 1) * .32;
          if (penalty >= minCost) continue;
          let score = penalty;
          for (const box of obstacles) {
            if (overlaps(box, b, 2)) score += box.pin ? Infinity : 26;
            if (score >= minCost) break;
          }
          if (score >= minCost) continue;
          score += cost(b);
          if (score < minCost) {
            fallback = { ...b, parts, leader: distance > 27 ? { dx, dy, distance } : null };
            minCost = score;
          }
        }
      }
    }
    if (fallback && (key || minCost <= 2)) write(fallback);
    function write(b) {
      labels.push({ ...b, id: s.id });
      if (b.leader) {
        const { dx, dy, distance } = b.leader;
        ctx.beginPath();
        ctx.moveTo(s.px + dx * 14 / distance, s.py + dy * 14 / distance);
        ctx.lineTo(s.px + dx, s.py + dy);
        ctx.strokeStyle = color('map-halo');
        ctx.lineWidth = 3.5;
        ctx.stroke();
        ctx.strokeStyle = color('map-text');
        ctx.lineWidth = 1.15;
        ctx.stroke();
      }
      ctx.lineWidth = key ? 5 : 3.6;
      ctx.strokeStyle = color('map-halo');
      ctx.fillStyle = muted ? color('map-context') : bold ? color('ink') : color('map-text');
      const x = b.x + b.w / 2;
      (b.parts ?? [s.id]).forEach((part, i) => {
        const y = b.y + h * (i + .5) + .75;
        ctx.strokeText(part, x, y);
        ctx.fillText(part, x, y);
      });
    }
  }

  function signs() {
    ctx.font = '830 12.5px "DM Sans", sans-serif';
    for (const [x, y, side, values] of plates) {
      const ids = values.split(' ');
      if (scale < .42 && ids.length > 2) continue;
      const widths = ids.map(id => lineName(id, puzzle).length > 1 ? 26 : 20);
      const w = widths.reduce((a, b) => a + b + 2, -2);
      const anchor = { ...project(x * grid, y * grid), rx: 0, ry: 0 };
      const box = position(anchor, side, w, 19, 5 + pitch * new Set(ids.map(lineColor)).size / 2);
      if (!inFrame(box) || obstacles.some(b => overlaps(b, box, 5)) ||
          labels.some(b => overlaps(b, box, 5)) || tracks.some(t => crosses(box, t))) continue;
      let left = box.x;
      ids.forEach((id, i) => {
        ctx.beginPath();
        ctx.roundRect(left, box.y, widths[i], 19, 5);
        ctx.strokeStyle = color('map-land');
        ctx.fillStyle = lineColor(id);
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fill();
        ctx.fillStyle = lineInk(id);
        ctx.fillText(lineName(id, puzzle), left + widths[i] / 2, box.y + 10.5);
        labels.push({ x: left, y: box.y, w: widths[i], h: 19, route: id });
        left += widths[i] + 2;
      });
    }
  }

  const other = stops.filter(s => !markers.has(s.id) && (!selected || selected.has(s.id)));
  for (const s of stops) if (markers.has(s.id)) name(s);
  for (const s of other) if (s.rank === 0) name(s);
  if (!selected && scale > .32) signs();
  for (const s of other) if (s.rank === 1 && (selected || scale > .37)) name(s);
  for (const s of other) if (s.rank === 2 && (selected || scale > .78)) name(s);

  // Give the highlighted line first choice of space. Quiet landmarks on
  // other streets should never look like extra calls on this line.
  if (selected && scale > .28) {
    const nearby = [];
    for (const s of stops) {
      if (markers.has(s.id) || selected.has(s.id)) continue;
      if (s.rank === 1 && scale < .58 || s.rank === 2 && scale < 1.1) continue;
      const dot = { x: s.px - 3, y: s.py - 3, w: 6, h: 6 };
      if (tracks.some(t => crosses(dot, { ...t, pad: t.pad + 9 })) ||
          labels.some(b => overlaps(b, dot, 4)) || obstacles.some(b => overlaps(b, dot, 3))) continue;
      s.rx = s.ry = 3;
      obstacles.push(dot);
      nearby.push(s);
      ctx.beginPath();
      ctx.arc(s.px, s.py, 2.8, 0, Math.PI * 2);
      ctx.fillStyle = color('map-land');
      ctx.fill();
      ctx.strokeStyle = color('map-context-dot');
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    for (const { points } of scene.background ?? []) {
      for (let i = 1; i < points.length; i++) tracks.push({ a: points[i - 1], z: points[i], pad: 2 });
    }
    for (const s of nearby.sort((a, b) => a.rank - b.rank)) name(s, true);
  }
  return labels;
}
