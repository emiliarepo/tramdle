import { lineName } from './game.js';
import { livery } from './livery.js';

const paths = {
  help: '<circle cx="12" cy="12" r="9.25"/><path d="M9.25 9a2.81 2.81 0 0 1 5.57.55c0 2.45-2.82 2.32-2.82 4.2M12 17h.01"/>',
  chart: '<path d="M4.5 20V10m7.5 10V4m7.5 16v-7" stroke-width="3.3"/>',
  settings: '<path d="m9.3 4.6.65-2.05h4.1l.65 2.05 2.3 1.33 2.12-.47 2.05 3.55-1.47 1.6v2.78l1.47 1.6-2.05 3.55-2.12-.47-2.3 1.33-.65 2.05h-4.1l-.65-2.05L7 18.07l-2.12.47-2.05-3.55 1.47-1.6v-2.78l-1.47-1.6 2.05-3.55L7 5.93z"/><circle cx="12" cy="12" r="3.4"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="16" rx="3"/><path d="M8 3v4m8-4v4M3.5 10h17M8 14h.1m3.9 0h.1m3.9 0h.1M8 17.5h.1m3.9 0h.1"/>',
  map: '<path d="M3 5.7 9 3l6 2.7L21 3v15.3L15 21l-6-2.7L3 21zM9 3v15m6-12v15"/>',
  bulb: '<path d="M8.8 16.4c0-3.1-3.6-3.6-3.6-7.5a6.8 6.8 0 1 1 13.6 0c0 3.9-3.6 4.4-3.6 7.5zM9.5 19.2h5m-4 2.6h3"/><path d="M8.5 9a3.6 3.6 0 0 1 2.7-3.5"/>',
  tram: '<rect x="5" y="5.6" width="14" height="13" rx="3"/><path d="M8 2h8m-4 .2v3M5 13.3h14m-11 5-2 3.3m10-3.3 2 3.3m-10.2-5.7h.1m8.2 0h.1"/>',
  transfer: '<path d="M3 8h18m-4-4 4 4-4 4M21 16H3m4-4-4 4 4 4"/>',
  target: '<circle cx="12" cy="12" r="9.2"/><circle cx="12" cy="12" r="5.1"/><circle cx="12" cy="12" r="1.1"/>',
  back: '<path d="M3 11 9 5h11a1.6 1.6 0 0 1 1.6 1.6v10.8A1.6 1.6 0 0 1 20 19H9l-6-6a1.4 1.4 0 0 1 0-2Z"/><path d="m12 9.5 5 5m0-5-5 5"/>',
  check: '<path d="m5 12 4.5 4.5L19 7" stroke-width="2.6"/>',
  close: '<path d="M6 6l12 12M6 18 18 6"/>',
  add: '<path d="M5 12h14M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  parallel: '<path d="M4 9h16M4 15h16" stroke-width="2.5"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  next: '<path d="m9 6 6 6-6 6"/>',
  reset: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5"/><circle cx="12" cy="12" r="3"/>',
  expand: '<path d="M14 4h6v6M20 4l-6 6M4 14v6h6M4 20l6-6"/>',
  collapse: '<path d="M20 10h-6V4m0 6 6-6M10 20v-6H4m6 0-6 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  share: '<path d="M12 3v12M8 7l4-4 4 4M5 11H3.5v8a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-8H19"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.8"/><path d="m16 16 5 5"/>',
  stop: '<circle cx="12" cy="12" r="7"/><path d="M2 12h3m14 0h3m-10 7v3m0-20v3"/>',
  pin: '<path d="M12 22c1.4-2 8-7.7 8-13a8 8 0 0 0-16 0c0 5.3 6.6 11 8 13Z"/><circle cx="12" cy="9" r="2.7"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2.2"/><path d="M15 5V3H4v13h1"/>',
  sun: '<circle cx="12" cy="12" r="4.3"/><path d="M12 2v2m7-1-2 3m5 6h-2m-1 7-2-2m-5 5v-2m-7-1 2-2m-5-5h2m1-8 2 2"/>',
  moon: '<path d="M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 4h.01"/>',
};

export function icon(name, size = 20) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
}

export const text = (en, fi) => document.documentElement.lang === 'fi' ? fi : en;
export const modes = () => ({
  tram: text('Tram', 'Ratikka'), light: text('Light rail', 'Pikaratikka'),
  metro: 'Metro', train: text('Train', 'Juna'),
});

export function badge(id, puzzle) {
  return `<span class="badge ${puzzle.data.lines[id].mode}" ${livery(id)}>${lineName(id, puzzle)}</span>`;
}

export const clueNames = () => ({
  right: text('Correct', 'Oikein'),
  parallel: text('Shared track', 'Sama rata'),
  elsewhere: text('Wrong spot', 'Väärä paikka'),
  absent: text('Not used', 'Ei mukana'),
});
export const clueIcon = { right: 'check', parallel: 'parallel', elsewhere: 'transfer', absent: 'close' };
export function clue(status) {
  return `<span class="mark ${status}" aria-hidden="true">${icon(clueIcon[status], 15)}</span>`;
}
export function lineLabel(id, puzzle) {
  return modes()[puzzle.data.lines[id].mode] + ' ' + lineName(id, puzzle);
}
export function iconButton(action, glyph, label, size = 22, disabled = false) {
  return `<button class="icon-button" data-action="${action}" title="${label}" aria-label="${label}" ${disabled ? 'disabled' : ''}>${icon(glyph, size)}</button>`;
}

export function asDate(puzzle, compact = false) {
  return new Date(puzzle.date + 'T12:00Z').toLocaleDateString(text('en-GB', 'fi-FI'), {
    weekday: compact ? undefined : 'short', day: 'numeric', month: 'short', year: compact ? undefined : 'numeric', timeZone: 'UTC',
  });
}

export function stopsLabel(n) {
  return n + (n === 1 ? text(' stop', ' pysäkki') : text(' stops', ' pysäkkiä'));
}
