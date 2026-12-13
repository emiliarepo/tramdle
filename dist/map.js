import { lineName, lines } from './game.js';
import { livery } from './livery.js';
import { icon, text, lineLabel, badge, stopsLabel } from './ui.js';
import { oneWay, platformsAt, platformIndex } from './directions.js';
import { createRailView } from './map/view.js';

const fold = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

export function findStops(stops, value, platforms = new Map()) {
  const query = fold(value);
  if (!query) return [];
  const matches = [];
  for (const [id, stop] of Object.entries(stops)) {
    const names = [id, ...stop.aliases, ...(platforms.get(id) ?? [])].map(fold);
    const rank = Math.min(...names.map(name => name === query ? 0 :
      name.startsWith(query) ? 1 : name.includes(query) ? 2 : 3));
    if (rank < 3) matches.push({ id, rank });
  }
  return matches.sort((a, b) => a.rank - b.rank).map(s => s.id);
}

function mapControl(action, glyph, label) {
  return `<button data-map="${action}" title="${label}" aria-label="${label}">${icon(glyph, 19)}</button>`;
}

export function mountMap(root, puzzle, trip) {
  const { from, to, stopLines, data } = puzzle;
  const $ = selector => root.querySelector(selector);
  const title = text('Find a stop or platform', 'Hae pysäkkiä tai laituria');
  const platforms = platformIndex(puzzle);
  const oneDirection = text('This direction only', 'Vain tähän suuntaan');
  const only = `<small class="only"><i></i>${oneDirection}</small>`;
  const pin = id => id === from ? 'A' : id === to ? 'B' : '';
  const row = (id, suffix = '') => `<button class="stop-row" data-stop="${id}">
    ${pin(id) ? `<span class="stop-pin">${pin(id)}</span>` : icon('pin', 17)}
    <span>${id}</span>${suffix}${icon('next', 16)}
  </button>`;
  const endpoint = id => row(id, `<span class="connections">${stopLines.get(id)
    .map(line => badge(line, puzzle)).join('')}</span>`);
  const routeButton = id => `<button class="badge ${data.lines[id].mode}" ${livery(id)} data-route="${id}"
    title="${lineLabel(id, puzzle)}" aria-label="${lineLabel(id, puzzle)}">${lineName(id, puzzle)}</button>`;
  const back = `<button class="map-back" data-map="home">${icon('next', 16)}
    ${trip ? text('Back to trip', 'Takaisin reittiin') : text('All lines', 'Kaikki linjat')}</button>`;
  root.innerHTML = `<div class="map-surface">
    <canvas tabindex="0" role="img" aria-label="${text('Helsinki network. Use arrow keys to pan and + or − to zoom.',
      'Helsingin linjasto. Liiku nuolinäppäimillä ja zoomaa näppäimillä + ja −.')}"></canvas>
    <button class="map-return" data-map="recenter" hidden>${icon('reset', 17)}<span></span></button>
    <div class="map-controls">
      ${mapControl('in', 'add', text('Zoom in', 'Lähennä'))}
      ${mapControl('out', 'minus', text('Zoom out', 'Loitonna'))}
      ${mapControl('fit', 'reset', text('Fit network', 'Näytä koko verkko'))}
    </div>
    <div class="map-controls resize-map">
      ${mapControl('expand', 'expand', text('Expand map', 'Suurenna kartta'))}
      ${mapControl('collapse', 'collapse', text('Show stops and lines', 'Näytä pysäkit ja linjat'))}
    </div>
    <div class="map-tip" hidden></div>
    <span class="map-caption">${text('Schematic', 'Kaaviokartta')} · © HSL 2026</span>
  </div>
  <div class="map-sidebar">
    <label class="stop-search">${icon('search', 20)}<input type="search" autocomplete="off" placeholder="${title}" aria-label="${title}"></label>
    <div class="map-list" aria-live="polite"></div>
  </div>`;
  const search = $('.stop-search input');
  const list = $('.map-list');
  const tip = $('.map-tip');
  const recenter = $('.map-return');
  const view = createRailView($('canvas'), puzzle, showStop, showLine, hover,
    away => { recenter.hidden = !away; });

  function hover(stop) {
    if (!stop) {
      tip.hidden = true;
      return;
    }
    tip.innerHTML = `<strong>${stop.id}</strong><span class="connections">
      ${stop.calls.map(line => badge(line, puzzle)).join('')}</span>`;
    tip.hidden = false;
    tip.style.left = Math.max(6, Math.min(stop.px - tip.offsetWidth / 2,
      $('canvas').clientWidth - tip.offsetWidth - 6)) + 'px';
    const top = stop.py - stop.ry - tip.offsetHeight - 8;
    tip.style.top = (top < 5 ? stop.py + stop.ry + 8 : top) + 'px';
  }

  function content(html) {
    root.classList.remove('wide-map');
    list.innerHTML = html;
    list.scrollTop = 0;
  }
  function home() {
    search.value = '';
    if (trip) {
      recenter.querySelector('span').textContent = text('Show trip', 'Näytä reitti');
      view.show({ sections: trip.legs.map((path, i) => ({ path, id: trip.lines[i] })) });
      content(`<div class="map-trip">${trip.legs.map((path, i) =>
        `${row(path[0])}<div>${routeButton(trip.lines[i])} ${stopsLabel(path.length - 1)}</div>`).join('')}
        ${row(to)}</div>
        <p>${text('Select a stop or line for connections.', 'Valitse pysäkki tai linja nähdäksesi vaihtoyhteydet.')}</p>`);
    } else {
      view.show({});
      content(`${endpoint(from)}${endpoint(to)}
        <h3>${text('Explore a line', 'Tutki linjaa')}</h3>
        <div class="route-grid">${lines.map(routeButton).join('')}</div>
        <p>${text('Pick a line to see its direction. Select a stop for platforms and connections.',
          'Valitse linja nähdäksesi ajosuunnan tai pysäkki nähdäksesi laiturit ja vaihtoyhteydet.')}</p>
        <div class="map-key">
          <span><i class="junction"></i>${text('Interchange', 'Vaihtopysäkki')}</span>
          <span><i class="one-way"></i>${text('One-way stop', 'Yhden suunnan pysäkki')}</span>
        </div>
        ${puzzle.isWeekend ? `<p class="service-info">${icon('sun', 18)}${text(
          'Weekend service · 1T and 5T run to West Terminal 2.',
          'Viikonloppuna linjat 1T ja 5T kulkevat Länsiterminaaliin 2.')}</p>` : ''}`);
    }
  }
  function showStop(id) {
    const target = platforms.get(id).find(code => fold(code) === fold(search.value));
    search.value = '';
    search.blur();
    view.show({ stop: id });
    const groups = new Map(platformsAt(puzzle, id));
    const codes = platforms.get(id).slice().sort((a, b) =>
      Number(b === target) - Number(a === target) || Number(groups.has(b)) - Number(groups.has(a)) || a.localeCompare(b));
    const rail = stopLines.get(id).filter(other => !data.lines[other].platforms);
    content(`${back}
      <h3 class="map-selection">${icon('pin')} ${id}</h3>
      ${codes.map(code => {
        const calls = groups.get(code) ?? [];
        const common = calls.every(c => c.next === calls[0].next);
        const info = !calls.length ? text('Arrivals only', 'Vain saapuvat') : common ? '→ ' + calls[0].next : '';
        return `<section class="platform" data-code="${code}"${code === target ? ' aria-current="true"' : ''}>
          <h4>${icon('tram', 17)} ${code}
            ${info ? `<span>${info}</span>` : ''}</h4>
          ${calls.map(({ id: line, towards, direction, only: single }) => `
            <button data-route="${line}" data-dir="${direction}" data-via="${id}">
              ${badge(line, puzzle)}
              <span>${towards}${single ? only : ''}</span>${icon('next', 16)}
            </button>`).join('')}</section>`;
      }).join('')}
      ${rail.length ? `<h3>${[rail.some(id => id.startsWith('M')) && 'Metro',
        rail.some(id => !id.startsWith('M')) && text('Trains', 'Junat')].filter(Boolean).join(' · ')}</h3>
        <div class="route-grid">${rail.map(routeButton).join('')}</div>` : ''}`);
  }
  function showLine(id, direction = 0, via) {
    search.value = '';
    search.blur();
    const { patterns, mode } = data.lines[id];
    const path = patterns[direction];
    recenter.querySelector('span').textContent = text('Show line ', 'Näytä linja ') + lineName(id, puzzle);
    view.show({ sections: [{ path, id }] });
    const target = patterns.length > 1 ? path.at(-1) : id === 'I' ? 'Tikkurila' : 'Myyrmäki';
    const label = patterns.length > 1 ? text('Towards', 'Suunta') : text('Via', 'Kautta');
    const skipped = patterns[1 - direction]?.filter(stop => !path.includes(stop)) ?? [];
    content(`<div class="route-top">${back}
      <div class="direction">${badge(id, puzzle)} <span><small>${label}</small>${target}</span>
      ${patterns.length > 1 ? `<button data-flip="${id}" data-dir="${1 - direction}" aria-label="${text('Switch direction', 'Vaihda suuntaa')}"
        title="${text('Switch direction', 'Vaihda suuntaa')}">${icon('transfer')}</button>` : ''}</div></div>
      ${skipped.length ? `<p class="skips">${text('Skips', 'Ohittaa')} <strong>${skipped.join(', ')}</strong></p>` : ''}
      <ol class="map-pattern ${mode}" ${livery(id)}>${path.map(stop => {
        const links = stopLines.get(stop).filter(other => other !== id);
        const single = oneWay(data.lines[id], stop);
        return `<li class="${single ? 'limited' : ''}"><button data-stop="${stop}" ${via === stop ? 'aria-current="true"' : ''}>
          <span>${stop}${pin(stop) ? ` <span class="stop-pin">${pin(stop)}</span>` : ''}</span>
          ${single ? only : ''}
          ${links.length ? `<span class="connections">${links.map(other => badge(other, puzzle)).join('')}</span>` : ''}
        </button></li>`;
      }).join('')}</ol>`);
    const active = list.querySelector('[aria-current]');
    if (active) list.scrollTop = active.getBoundingClientRect().top - list.getBoundingClientRect().top - 124;
  }

  search.oninput = () => {
    if (!search.value.trim()) return home();
    const matches = findStops(data.stops, search.value, platforms);
    content(matches.length ? matches.map(id => {
      const codes = platforms.get(id).filter(code => fold(code).includes(fold(search.value)));
      return row(id, codes.length ? `<small>${codes.join(' · ')}</small>` : '');
    }).join('') :
      `<p>${text('No matching stops.', 'Pysäkkejä ei löytynyt.')}</p>`);
  };
  search.onkeydown = event => {
    if (event.key === 'Enter' && search.value.trim()) {
      event.preventDefault();
      list.querySelector('[data-stop]')?.click();
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      list.querySelector('button')?.focus();
    }
  };
  function click(event) {
    const button = event.target.closest('button');
    if (!button) return;
    const { route, flip, dir, stop, map } = button.dataset;
    if (stop) showStop(stop);
    else if (flip) showLine(flip, Number(dir));
    else if (route) showLine(route, Number(dir) || 0, button.dataset.via);
    else if (map === 'home') home();
    else if (map === 'fit') view.fit();
    else if (map === 'recenter') {
      view.recenter();
      $('canvas').focus({ preventScroll: true });
    }
    else if (map === 'in') view.zoom(1.55);
    else if (map === 'out') view.zoom(1 / 1.55);
    else if (map === 'expand' || map === 'collapse') {
      root.classList.toggle('wide-map', map === 'expand');
      if (event.detail === 0) $('.resize-map button' + (map === 'expand' ? ':last-child' : ':first-child')).focus();
    }
    if (event.detail === 0 && !button.isConnected) {
      list.querySelector(flip ? '[data-flip]' : 'button')?.focus({ preventScroll: true });
    }
  }
  root.addEventListener('click', click);
  home();
  return () => {
    root.removeEventListener('click', click);
    view.destroy();
  };
}
