const clamp = (n, min, max) => Math.max(min, Math.min(n, max));

export function bounds(stops) {
  const x = stops.map(s => s.x);
  const y = stops.map(s => s.y);
  return { left: Math.min(...x), right: Math.max(...x), top: Math.min(...y), bottom: Math.max(...y) };
}

// Test both box axes and the segment normal. A long stretch can still be
// visible while both ends are outside the viewport.
export function crosses(box, { a, z, pad = 0 }) {
  const x = box.x + box.w / 2, y = box.y + box.h / 2;
  const w = box.w / 2 + pad, h = box.h / 2 + pad;
  if (Math.abs(a.px + z.px - 2 * x) > 2 * w + Math.abs(a.px - z.px)) return false;
  if (Math.abs(a.py + z.py - 2 * y) > 2 * h + Math.abs(a.py - z.py)) return false;
  const nx = z.py - a.py, ny = a.px - z.px;
  return Math.abs((x - a.px) * nx + (y - a.py) * ny) <= Math.abs(nx) * w + Math.abs(ny) * h;
}

export function routeVisible(sections, width, height) {
  const frame = { x: 14, y: 14, w: width - 28, h: height - 28 };
  return sections.some(({ points }) => points.some((z, i) =>
    i > 0 && crosses(frame, { a: points[i - 1], z })));
}

// The overview normally includes central Helsinki for orientation. For two
// nearby stops, zoom past that view so the letter pins remain distinct.
// Reserve the controls' column only when a marked stop would fall under it.
export function camera(width, height, pins, context, mode = 'overview') {
  const frame = bounds(context);
  const overview = mode === 'overview';
  const full = mode === 'network';
  const yRoom = Math.max(50, height - (full ? 78 : 90));
  const pad = full ? 90 : !overview ? 112 : width > 620 ? 190 : 74;
  const endpoints = overview ? bounds(pins) : null;

  function compose(left, right) {
    const xRoom = Math.max(50, width - left - right);
    let scale = Math.min(xRoom / Math.max(200, frame.right - frame.left),
      yRoom / Math.max(180, frame.bottom - frame.top), 1.8);
    let cx = (frame.left + frame.right) / 2;
    let cy = (frame.top + frame.bottom) / 2;
    if (overview) {
      const w = endpoints.right - endpoints.left;
      const h = endpoints.bottom - endpoints.top;
      const separation = Math.min(115, width * .32, height * .32);
      const target = Math.max(.45, separation / Math.hypot(w, h));
      const closer = Math.min(target, xRoom / w, yRoom / h, 1.45);
      if (closer > scale) {
        scale = closer;
        // Move smoothly toward the pair as the available context shrinks.
        const xMargin = (xRoom / scale - w) * .28;
        const yMargin = (yRoom / scale - h) * .28;
        const x = endpoints.left + w / 2, y = endpoints.top + h / 2;
        cx = clamp(cx, x - xMargin, x + xMargin);
        cy = clamp(cy, y - yMargin, y + yMargin);
      }
    }
    return { cx: cx + (right - left) / (2 * scale), cy, scale };
  }

  const view = compose(pad / 2, pad / 2);
  const covered = pins.some(p => {
    const x = (p.x - view.cx) * view.scale + width / 2;
    const y = (p.y - view.cy) * view.scale + height / 2;
    return x > width - 67 && (y < 145 || y > height - 67);
  });
  return covered ? compose(Math.max(24, pad - 69), 69) : view;
}
