import {
  blank, checkGuess, localDay, nextMidnight, outcome, puzzleFor, restore, shareGrid, lines,
} from './game.js';
import { text, iconButton } from './ui.js';
import { ticket, header, board, guessLabel } from './board.js';
import { panelBody } from './panels.js';

const $ = selector => document.querySelector(selector);
const dialog = $('#modal');
const boardEl = $('#board');
const preferencesKey = 'tramdle:preferences';
const recordsKey = 'tramdle:results';
const boardKey = 'tramdle:today';
const memory = new Map();

function load(key) {
  if (storageWarning && memory.has(key)) return memory.get(key);
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return memory.get(key);
  }
}
function save(key, value) {
  memory.set(key, value);
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    if (!storageWarning) toast(text('Progress will only last in this tab.', 'Peli säilyy vain tällä välilehdellä.'));
    storageWarning = true;
  }
}

let storageWarning = false;
let p = puzzleFor();
let resetTime = nextMidnight();
let state = restore(p, load(boardKey));
let active = state.draft.indexOf(null);
let currentPanel;
let disposeMap;
let lastKey;
let toastTimer;
let focusBeforeDialog;
let tabNavigation = false;
const preferences = {
  lang: document.documentElement.lang,
  theme: document.documentElement.dataset.theme || 'system',
};

function updateTheme() {
  const dark = preferences.theme === 'dark' ||
    (preferences.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('meta[name="theme-color"]').content = dark ? '#123351' : '#bbe8f8';
}

function getRecords() {
  return new Map(Object.entries(load(recordsKey) || {}).map(([day, score]) => [Number(day), score]));
}
function persist() {
  save(boardKey, { date: p.date, from: p.from, to: p.to, ...state });
  const result = outcome(p, state);
  if (result) {
    const records = getRecords();
    records.set(p.day, result === 'win' ? state.guesses.length : 0);
    save(recordsKey, Object.fromEntries(records));
  }
}

function toast(message) {
  clearTimeout(toastTimer);
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('visible');
  toastTimer = setTimeout(() => el.classList.remove('visible'), 3000);
}

function renderBoard(error) {
  const focus = document.activeElement;
  const selector = boardEl.contains(focus) && ['line', 'slot', 'action', 'guess']
    .find(key => focus.hasAttribute('data-' + key));
  boardEl.innerHTML = board(p, state, active, error);
  if (selector) boardEl.querySelector(`[data-${selector}="${focus.dataset[selector]}"]`)?.focus({ preventScroll: true });
  countdown();
}

function render() {
  document.documentElement.lang = preferences.lang;
  document.title = text('Tramdle · Helsinki’s daily transit puzzle', 'Tramdle · Helsingin päivittäinen reittipeli');
  updateTheme();
  header();
  $('#ticket').setAttribute('aria-label', text('Today’s journey', 'Päivän matka'));
  $('#ticket').innerHTML = ticket(p);
  $('#board').setAttribute('aria-label', text('Game board', 'Pelilauta'));
  renderBoard();
}

function refresh() {
  const day = localDay();
  if (day === p.day) return false;
  p = puzzleFor(day);
  state = restore(p, load(boardKey));
  active = state.draft.indexOf(null);
  resetTime = nextMidnight();
  lastKey = null;
  if (dialog.open) dialog.close();
  render();
  toast(text('A new Helsinki puzzle is ready!', 'Uusi päivän peli on valmis!'));
  return true;
}

function countdown() {
  const el = $('[data-countdown]');
  if (!el) return;
  const s = Math.max(0, Math.ceil((resetTime - Date.now()) / 1000));
  el.textContent = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map(v => String(v).padStart(2, '0')).join(':');
}

function edit(i, id) {
  if (outcome(p, state) || i < 0 || i > 2) return;
  state.draft[i] = id;
  active = id ? state.draft.indexOf(null) : i;
  persist();
  renderBoard();
}

function pick(id) {
  if (active < 0) {
    toast(text('Tap a chosen line to replace it.', 'Vaihda linjaa napauttamalla sitä.'));
    return;
  }
  edit(active, id);
}

function removeLast() {
  const i = state.draft.findLastIndex(Boolean);
  if (i !== -1) edit(i, null);
}

function submit() {
  if (outcome(p, state)) return;
  const attempt = checkGuess(state.draft, p, state.guesses);
  if (attempt.error) {
    renderBoard(attempt);
    return;
  }
  state.guesses.push(attempt.key);
  state.draft = blank().draft;
  active = 0;
  persist();
  renderBoard();
  const result = outcome(p, state);
  $('#announce').textContent = guessLabel(p, attempt.key);
  if (result) {
    $('.results h2').focus({ preventScroll: true });
    $('.results').scrollIntoView({ block: 'nearest' });
  } else {
    const row = $('.history-row');
    row.classList.add('arrived');
    if (row && row.getBoundingClientRect().bottom > innerHeight - 8) row.scrollIntoView({ block: 'nearest' });
  }
}

async function panel(id, extra) {
  const { title, html } = panelBody(id, p, state, preferences, getRecords(), extra);
  disposeMap?.();
  disposeMap = null;
  currentPanel = id;
  dialog.className = id + '-panel';
  dialog.innerHTML = `<div class="modal-head"><h2 id="modal-title">${title}</h2>
    ${iconButton('close', 'close', text('Close', 'Sulje'), 21)}</div>
    <div class="modal-body">${html}</div>`;
  if (!dialog.open) {
    focusBeforeDialog = document.activeElement;
    dialog.showModal();
  }
  dialog.querySelector('[data-action="close"]').focus({ preventScroll: true });
  if (id === 'map') {
    const container = dialog.querySelector('.modal-body');
    const { mountMap } = await import('./map.js');
    if (dialog.open && container.isConnected) disposeMap = mountMap(container, p, extra);
  }
}

async function share() {
  const win = outcome(p, state) === 'win';
  const hints = state.hints ? ' 💡' + state.hints : '';
  const message = `Tramdle #${p.number} ${win ? state.guesses.length : 'X'}/6${hints}\n${shareGrid(p, state)}\nhttps://tramdle.emialis.chatgpt.site/`;
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ text: message });
    } else {
      await navigator.clipboard.writeText(message);
      toast(text('Result copied!', 'Tulos kopioitu!'));
    }
  } catch (error) {
    if (error.name === 'AbortError') return;
    panel('copy', message);
    dialog.querySelector('textarea').select();
  }
}

function setPreference(key, value) {
  preferences[key] = value;
  save(preferencesKey, preferences);
  render();
  panel('settings');
  dialog.querySelector(`[data-setting="${key}"][value="${value}"]`)?.focus({ preventScroll: true });
}

function action(id) {
  switch (id) {
    case 'backspace': return removeLast();
    case 'submit': return submit();
    case 'close': return dialog.close();
    case 'show-hint':
      state.hints = Math.min(2, state.hints + 1);
      persist();
      renderBoard();
      return panel('hint');
    case 'solution-map': return panel('map', p.answer);
    case 'share': return share();
    default: return panel(id);
  }
}

document.addEventListener('pointerdown', () => { tabNavigation = false; });
document.addEventListener('click', event => {
  const btn = event.target.closest('button');
  if (!btn || refresh()) return;
  lastKey = null;
  const data = btn.dataset;
  if ('action' in data) action(data.action);
  else if ('line' in data) pick(data.line);
  else if ('slot' in data) edit(+data.slot, null);
  else if ('setting' in data) setPreference(data.setting, btn.value);
  else if ('guess' in data) panel('guess', +data.guess);
  else if ('guessMap' in data) panel('map', p.trips.get(state.guesses[+data.guessMap]));
});
dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const rect = dialog.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right ||
      event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
});
dialog.addEventListener('close', () => {
  if (dialog.open) return;
  disposeMap?.();
  disposeMap = currentPanel = null;
  if (focusBeforeDialog?.isConnected) focusBeforeDialog.focus({ preventScroll: true });
  else if (focusBeforeDialog?.dataset.action) {
    $(`[data-action="${focusBeforeDialog.dataset.action}"]`)?.focus({ preventScroll: true });
  }
  dialog.replaceChildren();
});

// A typed 1 appears immediately. Another digit in quick succession turns
// that slot into a two-digit tram number. Space separates single digits.
document.addEventListener('keydown', event => {
  if (event.key === 'Tab') tabNavigation = true;
  if (event.altKey || event.ctrlKey || event.metaKey || event.repeat || dialog.open || refresh()) return;
  const key = event.key.toUpperCase();
  if (key === '?') { panel('help'); return; }
  if (outcome(p, state)) return;
  const pending = performance.now() - lastKey?.time < 800 ? lastKey : null;
  lastKey = null;
  const interactive = event.target.closest('button, a');
  if (lines.includes(key) || key === 'M' || key === 'BACKSPACE' || key === 'DELETE') {
    tabNavigation = false;
    interactive?.blur();
  }
  if (key === 'ENTER') {
    if (interactive && (tabNavigation || !boardEl.contains(interactive))) return;
    event.preventDefault();
    submit();
  } else if (key === ' ') {
    if (!interactive || !tabNavigation) event.preventDefault();
  } else if (key === 'BACKSPACE' || key === 'DELETE') {
    event.preventDefault();
    removeLast();
  } else if (key === 'M') {
    lastKey = { key, time: performance.now(), slot: active };
  } else if (pending && /^[0-9]$/.test(key) && lines.includes(pending.key + key)) {
    edit(pending.slot, pending.key + key);
  } else if (lines.includes(key)) {
    if (key === '1' && active >= 0) lastKey = { key, time: performance.now(), slot: active };
    pick(key);
  }
});

window.addEventListener('storage', ({ key }) => {
  if (refresh()) return;
  if (key === boardKey) {
    const saved = load(key);
    if (saved?.date !== p.date) return;
    state = restore(p, saved);
    active = state.draft.indexOf(null);
    renderBoard();
    if (currentPanel === 'hint') dialog.close();
  } else if (key === preferencesKey) {
    const pref = load(key);
    if (['fi', 'en'].includes(pref?.lang)) preferences.lang = pref.lang;
    if (['light', 'dark', 'system'].includes(pref?.theme)) preferences.theme = pref.theme;
    if (dialog.open) dialog.close();
    render();
  }
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', updateTheme);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
window.addEventListener('pageshow', refresh);
setInterval(() => {
  if (Date.now() >= resetTime) refresh();
  countdown();
}, 1000);
render();
