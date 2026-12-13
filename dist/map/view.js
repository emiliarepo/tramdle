import { layout } from './layout.js';
import { bounds, camera, routeVisible } from './camera.js';
import { coast } from './coast.js';
import { drawLabels } from './labels.js';
import { prepareTrack, drawStops, drawTracks } from './tracks.js';

const clamp = (n, min, max) => Math.max(min, Math.min(n, max));

export function createRailView(canvas, puzzle, select, selectLine, hover, setAway) {
  const { from, to } = puzzle;
  const { stations, corridors, trace } = layout(puzzle);
  const points = [...new Set(corridors.flatMap(b => b.points))];
  const stops = [...stations.values()];
  corridors.forEach(prepareTrack);
  const all = bounds(stops);
  const ctx = canvas.getContext('2d');
  const style = getComputedStyle(canvas);
  const color = key => style.getPropertyValue('--' + key).trim();
  let view = {}, width, height, minZoom, scale, cx, cy, frame, manual = false;
  let labels = [], visible = [], focus, selected, markers, hovered = null;

  function highlight(stop) {
    if (stop === hovered) return;
    hovered = stop;
    hover(stop);
  }

  function fit(context = stops, mode = 'network') {
    const pins = [...markers.keys()].map(id => stations.get(id));
    ({ cx, cy, scale } = camera(width, height, pins, context, mode));
    minZoom = Math.min(minZoom, scale);
    invalidate();
  }
  function show(next) {
    manual = false;
    view = next;
    focus = view.sections?.map(s => prepareTrack(trace(s.id, s.path)));
    selected = focus && new Map(focus.flatMap(s => s.path.map(id => [id, s.id])));
    markers = new Map([[from, 'A'], [to, 'B']]);
    if (focus?.length === 1) {
      for (const id of markers.keys()) if (!selected.has(id)) markers.delete(id);
    }
    if (focus?.length === 3) {
      focus.slice(1).forEach(({ path }, i) => markers.set(path[0], String(i + 1)));
    }
    if (view.stop) {
      if (!markers.has(view.stop)) markers.set(view.stop, '•');
      const stop = stations.get(view.stop);
      cx = stop.x;
      cy = stop.y;
      scale = clamp(scale, Math.min(1.3, width / 480), 2.4);
      invalidate();
    } else {
      const context = focus?.flatMap(s => s.points) ??
        [from, to, 'Rautatientori', 'Pasila', 'Ooppera', 'Sörnäinen'].map(id => stations.get(id));
      fit(context, focus ? 'route' : 'overview');
    }
  }
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    minZoom = camera(width, height, [], stops, 'network').scale;
    if (manual) {
      scale = Math.max(scale, minZoom);
      invalidate();
    } else show(view);
  }

  function zoom(factor, x = width / 2, y = height / 2) {
    manual = true;
    const next = clamp(scale * factor, minZoom, 4);
    cx += (x - width / 2) * (1 / scale - 1 / next);
    cy += (y - height / 2) * (1 / scale - 1 / next);
    scale = next;
    invalidate();
  }
  function invalidate() {
    highlight(null);
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function project(x, y) {
    return { px: (x - cx) * scale + width / 2, py: (y - cy) * scale + height / 2 };
  }
  function paint() {
    frame = null;
    cx = clamp(cx, all.left, all.right);
    cy = clamp(cy, all.top, all.bottom);
    ctx.clearRect(0, 0, width, height);
    for (const point of points) Object.assign(point, project(point.x, point.y));
    visible = stops.filter(s => {
      const gap = markers.has(s.id) ? 12 : 2;
      return s.px >= gap && s.px <= width - gap && s.py >= gap && s.py <= height - gap;
    });
    coast(ctx, scale, cx, cy, width, height, color);
    const away = !!focus && !routeVisible(focus, width, height);
    setAway(away);
    const active = away ? null : focus;
    const calls = away ? null : selected;
    const widths = drawTracks(ctx, corridors, active, scale, color);
    const boxes = drawStops(ctx, visible, calls, markers, widths, scale, color);
    labels = drawLabels(ctx, {
      width, height, scale, color, stops: visible, markers, selected: calls, pitch: widths.pitch,
      corridors: active ?? corridors, background: corridors, away, boxes, project, puzzle,
    });
  }

  function hit(x, y) {
    const label = labels.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (label) return label.id ? stations.get(label.id) : label;
    let closest, radius = 14;
    for (const s of visible) {
      if (!s.rx) continue;
      const dist = Math.hypot(s.px - x, s.py - y);
      if (dist < radius) {
        closest = s;
        radius = dist;
      }
    }
    return closest;
  }
  // Keep the pinch centre under the fingers and suppress taps after a pan.
  const pointers = new Map();
  let start;
  function gesture() {
    const [a, b = a] = pointers.values();
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) };
  }
  function track(event) {
    pointers.set(event.pointerId, { x: event.offsetX, y: event.offsetY });
  }
  canvas.onpointerdown = event => {
    highlight(null);
    canvas.setPointerCapture(event.pointerId);
    track(event);
    start = pointers.size === 1 ? gesture() : null;
  };
  canvas.onpointermove = event => {
    if (!pointers.has(event.pointerId)) {
      const item = hit(event.offsetX, event.offsetY);
      if (event.pointerType === 'mouse') highlight(item?.id ? item : null);
      canvas.style.cursor = item ? 'pointer' : 'grab';
      return;
    }
    const a = gesture();
    track(event);
    const b = gesture();
    if (start && Math.hypot(b.x - start.x, b.y - start.y) > 5) start = null;
    if (start) return;
    manual = true;
    cx -= (b.x - a.x) / scale;
    cy -= (b.y - a.y) / scale;
    if (a.distance && b.distance) zoom(b.distance / a.distance, b.x, b.y);
    else invalidate();
  };
  canvas.onpointerup = event => {
    pointers.delete(event.pointerId);
    const item = start && hit(start.x, start.y);
    start = null;
    if (item?.route) selectLine(item.route);
    else if (item?.id) select(item.id);
  };
  canvas.onpointercancel = event => {
    pointers.delete(event.pointerId);
    start = null;
  };
  canvas.onpointerleave = () => highlight(null);
  canvas.onwheel = event => {
    event.preventDefault();
    zoom(Math.exp(clamp(-event.deltaY / 420, -.7, .7)), event.offsetX, event.offsetY);
  };
  canvas.onkeydown = event => {
    switch (event.key) {
      case 'ArrowLeft': cx -= 75 / scale; break;
      case 'ArrowRight': cx += 75 / scale; break;
      case 'ArrowUp': cy -= 75 / scale; break;
      case 'ArrowDown': cy += 75 / scale; break;
      case '+': case '=': zoom(1.5); break;
      case '-': zoom(1 / 1.5); break;
      case 'Home': fit(); break;
      default: return;
    }
    event.preventDefault();
    manual = event.key !== 'Home';
    invalidate();
  };

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  return {
    show, zoom, fit: () => fit(), recenter: () => show(view),
    destroy() {
      observer.disconnect();
      cancelAnimationFrame(frame);
    },
  };
}
