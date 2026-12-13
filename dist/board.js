import { lines, feedback, lineName, outcome, MAX_GUESSES } from './game.js';
import { livery } from './livery.js';
import { text, icon, clue, clueNames, badge, lineLabel, modes, asDate, iconButton } from './ui.js';

const chevron = '<svg width="20" height="22" viewBox="0 0 20 22" fill="none" aria-hidden="true"><path d="m7.5 5 6 6-6 6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export function ticket(p) {
  const max = Math.max(p.from.length, p.to.length);
  const total = p.from.length + p.to.length;
  const scale = total > 30 || max > 16 ? 'long' : total > 23 || max > 13 ? 'medium' :
    total >= 21 ? 'snug' : '';
  return `<article class="paper">
    <div class="ticket-head">
      <strong>${icon('calendar', 18)}${text('Daily', 'Päiväpeli')} #${p.number}</strong>
      <time datetime="${p.date}"><span>${asDate(p)}</span><span>${asDate(p, true)}</span></time>
      ${p.isWeekend ? weekendTag() : '<div class="barcode" aria-hidden="true"></div>'}
    </div>
    <div class="journey ${scale}">
      <div><span>${text('From', 'Lähtö')}</span><b>${p.from}</b></div>
      <div class="journey-link" aria-hidden="true"><i></i><i></i></div>
      <div><span>${text('To', 'Määränpää')}</span><b>${p.to}</b></div>
    </div>
    <div class="ticket-foot">
      <span>${icon('tram')}${text('3 lines', '3 linjaa')}</span>
      <span>${icon('transfer')}${text('2 transfers', '2 vaihtoa')}</span>
      <span>${icon('target')}${text('6 guesses', '6 arvausta')}</span>
    </div>
  </article>`;
}

export function weekendTag() {
  return `<span class="weekend" title="${text('Weekend service · 1T and 5T', 'Viikonlopun liikenne · 1T ja 5T')}">
    ${icon('sun', 16)}${text('Weekend', 'Viikonloppu')}</span>`;
}

export function header() {
  document.querySelector('#help').innerHTML = iconButton('help', 'help', text('How to play', 'Peliohjeet'), 25);
  document.querySelector('#tools').innerHTML = iconButton('stats', 'chart', text('Statistics', 'Tilastot'), 22) +
    iconButton('settings', 'settings', text('Settings', 'Asetukset'), 23);
  document.querySelector('#credits').innerHTML = `<a href="https://www.hsl.fi/en/hsl/open-data" target="_blank" rel="noopener">${text('Data', 'Tiedot')} © HSL 2026</a><i></i>
    <button data-action="about">${text('About Tramdle', 'Tietoa pelistä')}</button>`;
}

export function legend() {
  return `<div class="legend">${Object.entries(modes()).map(([k, label]) =>
    `<span><i class="${k}"></i>${label}${k === 'tram' ? ' 1–13' : k === 'light' ? ' 15' : ''}</span>`).join('')}</div>`;
}

export function clueLegend() {
  return `<div class="legend clues">${Object.entries(clueNames()).map(([key, title]) =>
    `<span>${clue(key)}${title}</span>`).join('')}</div>`;
}

function draftSlots(p, state, active, slots) {
  return state.draft.map((id, i) => {
    const name = text('Line', 'Linja') + ' ' + (i + 1);
    const title = id ? text('Remove ', 'Poista ') + lineLabel(id, p) : name + text(', empty', ', tyhjä');
    return `<button data-slot="${i}" class="slot ${id ? 'filled ' + p.data.lines[id].mode : ''} ${i === active ? 'current' : ''} ${slots?.includes(i) ? 'error' : ''}"
      ${id ? livery(id) : ''} title="${title}" aria-label="${title}">${id ? lineName(id, p) : '?'}</button>`;
  }).join(chevron);
}

export function guessLabel(p, key) {
  const trip = p.trips.get(key);
  return feedback(trip.lines, p).map((mark, i) =>
    lineLabel(trip.lines[i], p) + ' ' + clueNames()[mark]).join(', ');
}

function history(p, state) {
  if (!state.guesses.length) return '';
  const entries = [...state.guesses.entries()];
  if (!outcome(p, state)) entries.reverse();
  return `<section class="history">
    <h3>${text('Your guesses', 'Arvauksesi')}</h3>
    ${entries.map(([index, key]) => {
      const route = p.trips.get(key);
      const marks = feedback(route.lines, p);
      return `<button class="history-row" data-guess="${index}" aria-label="${text('Guess', 'Arvaus')} ${index + 1}. ${guessLabel(p, key)}. ${text('View trip', 'Näytä reitti')}">
        <span class="row-index">${index + 1}</span>
        <span class="mini-trip">${route.lines.map((id, i) =>
          `<span class="answer-chip ${marks[i]}">${lineName(id, p)}${clue(marks[i])}</span>`
        ).join(chevron)}</span>
        <span class="inspect">${text('Details', 'Tiedot')} ${icon('next', 16)}</span>
      </button>`;
    }).join('')}
    ${clueLegend()}
  </section>`;
}

function keypad(p, state) {
  const priority = ['right', 'elsewhere', 'parallel', 'absent'];
  const used = new Map();
  for (const key of state.guesses) {
    const route = p.trips.get(key);
    feedback(route.lines, p).forEach((value, i) => {
      const id = route.lines[i];
      if (!used.has(id) || priority.indexOf(value) < priority.indexOf(used.get(id))) used.set(id, value);
    });
  }
  return `<div class="keys" role="group" aria-label="${text('Choose three lines in order', 'Valitse kolme linjaa järjestyksessä')}">
    ${lines.map(id => {
      const mark = used.get(id);
      const label = lineLabel(id, p) + (mark ? ', ' + clueNames()[mark] : '');
      return `<button class="key ${p.data.lines[id].mode} ${state.draft.includes(id) ? 'picked' : ''}"
        data-line="${id}" ${livery(id)} aria-label="${label}" title="${label}">${lineName(id, p)}${mark ? clue(mark) : ''}</button>`;
    }).join('')}
  </div>`;
}

function toolbar(state) {
  return `<div class="tools">
    <h2>${text('Guess', 'Arvaus')} ${state.guesses.length + 1} <span>${text('of', '/')} ${MAX_GUESSES}</span></h2>
    <button data-action="hint">${icon('bulb', 19)}${text('Hint', 'Vihje')}</button>
    <button data-action="map">${icon('map', 19)}${text('Map', 'Kartta')}</button>
  </div>`;
}

function results(p, state, result) {
  const won = result === 'win';
  return `<section class="results">
    <h2 tabindex="-1">${won ? text('You found it!', 'Löysit reitin!') : text('End of the line', 'Päätepysäkki')}</h2>
    <p>${won ? text(`Solved in ${state.guesses.length} of 6 guesses.`, `Ratkaisit pelin! Arvauksia ${state.guesses.length}/6.`) :
      text('Here’s today’s route.', 'Tässä on päivän reitti.')}</p>
    <div class="solution">${p.answer.lines.map(id => badge(id, p)).join(chevron)}</div>
    <div class="transfer-summary">${text('Change at', 'Vaihdot')} <b>${p.hints[0]}</b> ${text('and', 'ja')} <b>${p.hints[1]}</b></div>
    <div class="result-buttons">
      <button class="secondary" data-action="solution">${icon('tram')}${text('View trip', 'Näytä reitti')}</button>
      <button class="primary" data-action="share">${icon('share')}${text('Share result', 'Jaa tulos')}</button>
    </div>
    <div class="timer">${icon('clock', 17)} ${text('Next puzzle in', 'Seuraava peli')} <b data-countdown></b></div>
  </section>`;
}

export function errorText(error, p) {
  const { line, place, a, b } = error;
  const name = id => lineName(id, p);
  switch (error.error) {
    case 'incomplete': return text('Choose three lines in travel order.', 'Valitse kolme linjaa matkustusjärjestyksessä.');
    case 'distinct': return text('Change to a different line at each transfer.', 'Vaihda joka vaihdossa eri linjalle.');
    case 'shortcut': return text('You can reboard a line only after an express shortcut.', 'Samalle linjalle voi palata vain, jos välissä on nopeampi osuus.');
    case 'duplicate': return text('You already tried that route.', 'Kokeilit jo tätä reittiä.');
    case 'oneWay': return text(`At ${place}, line ${name(line)} only stops towards ${error.towards}. Check your transfers.`,
      `Linja ${name(line)} pysähtyy pysäkillä ${place} vain suuntaan ${error.towards}. Tarkista vaihdot.`);
    case 'origin': return text(`Line ${name(line)} doesn’t leave from ${place}.`, `Lähtöpysäkiltä ${place} ei pääse linjalle ${name(line)}.`);
    case 'destination': return text(`Line ${name(line)} doesn’t go to ${place}.`, `Linja ${name(line)} ei vie pysäkille ${place}.`);
    case 'disconnected': return text(`No transfer connects ${name(a)} and ${name(b)}.`, `Linjojen ${name(a)} ja ${name(b)} välillä ei ole vaihtoa.`);
    default: return text('No route in this order. Check directions, repeated stops and unnecessary transfers.', 'Reitti ei onnistu. Tarkista kulkusuunnat, toistuvat pysäkit ja turhat vaihdot.');
  }
}

export function board(p, state, active, error) {
  const result = outcome(p, state);
  if (result) return results(p, state, result) + history(p, state);
  const full = state.draft.every(Boolean);
  return `${toolbar(state)}
    <div class="builder">
      <div class="slots">${draftSlots(p, state, active, error?.slots)}</div>
      ${iconButton('backspace', 'back', text('Remove last line', 'Poista viimeinen linja'), 24, !state.draft.some(Boolean))}
    </div>
    ${error ? `<p class="notice" role="alert">${icon('alert', 18)}<span>${errorText(error, p)}</span></p>` : ''}
    ${state.hints ? `<div class="used-hints">${icon('bulb', 17)}${p.hints.slice(0, state.hints).map((id, i) =>
      `<span>${text('Transfer', 'Vaihto')} ${i + 1} <b>${id}</b></span>`).join('')}</div>` : ''}
    ${keypad(p, state)}
    <button type="button" class="primary submit" data-action="submit" ${full ? '' : 'disabled'}>
      ${text('Check route', 'Tarkista reitti')}
    </button>
    ${state.guesses.length ? history(p, state) : legend()}`;
}
