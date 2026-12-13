import { statistics, feedback } from './game.js';
import { text, icon, badge, clueNames, clue, stopsLabel } from './ui.js';
import { legend, weekendTag } from './board.js';
import { boarding } from './directions.js';

function help() {
  const tips = {
    right: text('Right line, right position.', 'Oikea linja oikeassa paikassa.'),
    parallel: text('A different line shares track with the answer on this leg.', 'Eri linja, joka kulkee osan tämän osuuden matkasta samalla radalla.'),
    elsewhere: text('This line belongs elsewhere in the trip.', 'Tämä linja kuuluu reitin toiseen kohtaan.'),
    absent: text('Try a different line.', 'Kokeile toista linjaa.'),
  };
  return `<p>${text('Find today’s secret route in six guesses. Pick three lines in travel order, then press <b>Check route</b>.',
    'Etsi päivän salainen reitti kuudella arvauksella. Valitse kolme linjaa matkustusjärjestyksessä ja paina <b>Tarkista reitti</b>.')}</p>
    <p>${text('Several trips work, but only one combination wins. It can take the scenic route!',
      'Perille voi päästä monella tavalla, mutta vain yksi yhdistelmä voittaa. Reitti voi olla mutkikaskin!')}</p>
    <h3>${text('Read the clues', 'Vihjeiden värit')}</h3>
    <div class="explanations">${Object.entries(tips).map(([id, label]) =>
      `<div><span class="example ${id}">${clue(id)}</span><span><b>${clueNames()[id]}</b>${label}</span></div>`
    ).join('')}</div>
    <h3>${text('Making a trip', 'Reitin säännöt')}</h3>
    <p>${text('Ride at least one stop per line. Change at a shared stop without visiting a stop twice. The game finds the transfer stops for you. Impossible trips cost nothing.',
      'Matkusta jokaisella linjalla vähintään yksi pysäkinväli. Vaihda yhteisellä pysäkillä käymättä samalla pysäkillä uudestaan. Peli valitsee vaihtopaikat. Mahdoton reitti ei vie arvausta.')}</p>
    <details><summary>${text('Shared track and transfers', 'Yhteiset rataosuudet ja vaihdot')}</summary>
      <p>${text('Some trams stop in only one direction. For instance, 12 calls at Helsingin yliopisto only towards Yliskylän keskusta. Check either direction on the map. I and P follow the ring railway in opposite directions.',
        'Jotkin ratikat pysähtyvät vain toiseen suuntaan. Esimerkiksi 12 pysähtyy Helsingin yliopistolla vain Yliskylän keskustan suuntaan. Tarkista kulkusuunnat kartasta. I ja P kiertävät kehärataa vastakkaisiin suuntiin.')}</p>
      <p>${text('Blue means another line runs along part of this leg in the same direction. M1 and M2 share the central metro section. A and E share the coastal railway even where E skips stops.',
        'Sininen tarkoittaa, että toinen linja kulkee osan matkasta samaa rataa samaan suuntaan. M1 ja M2 käyttävät keskustassa samaa rataa. A ja E jakavat rantaradan, vaikka E ohittaa osan asemista.')}</p>
      <p>${text('A change must lead to a different path. If one of the two lines makes all the same stops over both legs, the change is unnecessary. You can return to your first line only if the middle line skips stops.',
        'Vaihdon on muutettava reittiä. Et voi vaihtaa toiseen linjaan, jos jompikumpi kulkee molemmat osuudet samojen pysäkkien kautta. Ensimmäiselle linjalle saa palata vain, jos keskimmäinen linja ohittaa pysäkkejä.')}</p>
    </details>
    <details><summary>${text('Controls and shortcuts', 'Ohjaus ja pikanäppäimet')}</summary>
      <p>${text('Tap a chosen line to replace it. Type numbers or letters, including M1 or M2, and use Enter to check. Type 1 and 5 for weekend trams 1T and 5T. Press Space between single digits, Backspace to undo, and ? for help.',
        'Vaihda linjaa napauttamalla sitä. Kirjoita linjat näppäimistöllä, metro esimerkiksi M1. Viikonloppuna 1 ja 5 tarkoittavat linjoja 1T ja 5T. Välilyönti erottaa numerot. Enter tarkistaa, askelpalautin poistaa ja ? avaa ohjeen.')}</p>
    </details>
    <p class="fine">${text('One new puzzle at midnight in Helsinki.', 'Uusi peli keskiyöllä Helsingin aikaa.')}</p>`;
}

function stats(records, p) {
  const { played, percentage, current, longest, distribution } = statistics(records, p.day);
  const items = [[played, text('Played', 'Pelattu')], [percentage + '%', text('Won', 'Voitettu')],
    [current, text('Streak', 'Putki')], [longest, text('Best', 'Ennätys')]];
  return `<div class="stats">${items.map(([v, k]) => `<div><b>${v}</b>${k}</div>`).join('')}</div>
    <h3>${text('Wins by guess', 'Voitot arvauksittain')}</h3>
    <div class="distribution">${distribution.map((n, i) =>
      `<div><b>${i + 1}</b><div class="track"><span style="width:${100 * n / Math.max(1, ...distribution)}%"></span></div><b>${n}</b></div>`
    ).join('')}</div>
    <p class="fine">${played ? text('Stats are saved in this browser.', 'Tilastot tallennetaan tähän selaimeen.') :
      text('Finish your first game to start tracking results here.', 'Pelaa ensimmäinen peli loppuun, niin näet tilastosi tässä.')}</p>`;
}

function settings(preferences) {
  function control(label, key, values) {
    return `<fieldset><legend>${label}</legend><div class="choices">${Object.entries(values).map(([value, name]) =>
      `<button data-setting="${key}" value="${value}" aria-pressed="${preferences[key] === value}">${name}</button>`
    ).join('')}</div></fieldset>`;
  }
  return control(text('Language', 'Kieli'), 'lang', { en: 'English', fi: 'Suomi' }) +
    control(text('Appearance', 'Ulkoasu'), 'theme', { system: text('System', 'Laite'),
      light: icon('sun', 17) + text('Light', 'Vaalea'), dark: icon('moon', 17) + text('Dark', 'Tumma') }) +
    `<p class="fine">${text('Progress and statistics stay on this device.', 'Edistyminen ja tilastot tallentuvat tälle laitteelle.')}</p>
    <button class="link-button" data-action="about">${text('About Tramdle', 'Tietoa pelistä')}</button>`;
}

function about() {
  return `<p>${text('Tramdle is an independent daily Helsinki puzzle inspired by', 'Tramdle on itsenäinen päivittäinen Helsingin reittipeli. Esikuvana on')}
    <a target="_blank" rel="noopener" href="https://www.subwaydle.com/">Subwaydle</a>.</p>
    <h3>${text('The network', 'Linjasto')}</h3>
    <p>${text('Trams 1–13, light rail 15, metro M1 and M2, and commuter trains A, E, I, K and P. On weekends 1T and 5T replace 1 and 5.',
      'Raitiolinjat 1–13, pikaratikka 15, metrot M1 ja M2 sekä lähijunat A, E, I, K ja P. Viikonloppuisin linjat 1T ja 5T korvaavat linjat 1 ja 5.')}</p>
    ${legend()}
    <p>${text('The game uses typical December 2026 routes. Nearby platforms at major stations count as one stop. Check HSL for current travel information.',
      'Pelissä käytetään joulukuun 2026 tavanomaisia reittejä. Suurten asemien lähekkäiset laiturit lasketaan yhdeksi pysäkiksi. Tarkista ajantasaiset reitit HSL:ltä.')}</p>
    <p class="fine">${text('Adapted from', 'Muokattu aineistosta')} <a href="https://www.hsl.fi/en/hsl/open-data" target="_blank" rel="noopener">© HSL 12.12.2026</a>
      (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>).
      <a href="https://github.com/emiliarepo/tramdle" target="_blank" rel="noopener">${text('Source on GitHub', 'Lähdekoodi GitHubissa')}</a></p>`;
}

function tripDetails(p, trip, guess) {
  const marks = feedback(trip.lines, p);
  function directions(leg, i) {
    const { next, towards } = boarding(p.data.lines[trip.lines[i]], leg);
    return next ? text('Next stop · ', 'Seuraava pysäkki · ') + next :
      text('Towards ', 'Suunta · ') + towards;
  }
  return `<div class="itinerary">${trip.legs.map((leg, i) =>
    `<div class="leg">
      <b>${leg[0]}</b>
      <div class="leg-line ${p.data.lines[trip.lines[i]].mode}">
        ${badge(trip.lines[i], p)}
        <span class="ride-heading">${directions(leg, i)}<small>${stopsLabel(leg.length - 1)}</small></span>
        ${guess !== undefined ? `<span class="leg-clue">${clue(marks[i])}${clueNames()[marks[i]]}</span>` : ''}
      </div>
      ${leg.length > 2 ? `<details><summary>${text('Stops along the way', 'Välipysäkit')}</summary>
          <ol>${leg.slice(1, -1).map(stop => `<li>${stop}</li>`).join('')}</ol></details>` : ''}
    </div>`).join('')}
    <div class="leg"><b>${p.to}</b></div></div>
    <div class="trip-foot">
      <span>${stopsLabel(trip.stops)} · ${text('2 transfers', '2 vaihtoa')}</span>
      <button class="secondary" ${guess === undefined ? 'data-action="solution-map"' : `data-guess-map="${guess}"`}>
        ${icon('map', 18)}${text('Map', 'Kartta')}</button>
    </div>`;
}

function hints(p, state) {
  return `<p>${text('Reveal a transfer stop on the secret trip. Hints are optional and don’t use a guess.',
    'Paljasta salaisen reitin vaihtopysäkki. Vihje on vapaaehtoinen eikä vie arvausta.')}</p>
    <ol class="hint-list">${p.hints.map((id, i) => `<li><span>${text('Transfer', 'Vaihto')} ${i + 1}</span><b>${state.hints > i ? id : '?'}</b></li>`).join('')}</ol>
    ${state.hints < 2 ? `<button class="primary" data-action="show-hint">${icon('bulb')}${text('Reveal transfer', 'Paljasta vaihto')} ${state.hints + 1}</button>` :
      `<button class="primary" data-action="close">${text('Back to game', 'Palaa peliin')}</button>`}`;
}

export function panelBody(id, puzzle, state, preferences, records, extra) {
  switch (id) {
    case 'help': return { title: text('How to play', 'Peliohjeet'), html: help() };
    case 'settings': return { title: text('Settings', 'Asetukset'), html: settings(preferences) };
    case 'stats': return { title: text('Statistics', 'Tilastot'), html: stats(records, puzzle) };
    case 'map': return { title: text('Network map', 'Linjakartta') + (puzzle.isWeekend ? weekendTag() : ''), html: '' };
    case 'about': return { title: text('About Tramdle', 'Tietoa pelistä'), html: about() };
    case 'solution': return { title: text('Today’s route', 'Päivän reitti'), html: tripDetails(puzzle, puzzle.answer) };
    case 'guess': return { title: text('Guess ', 'Arvaus ') + (extra + 1), html: tripDetails(puzzle, puzzle.trips.get(state.guesses[extra]), extra) };
    case 'hint': return { title: text('Transfer hints', 'Vaihtovihjeet'), html: hints(puzzle, state) };
    case 'copy': return { title: text('Copy your result', 'Kopioi tuloksesi'), html: `<textarea readonly aria-labelledby="modal-title">${extra}</textarea>` };
  }
}
