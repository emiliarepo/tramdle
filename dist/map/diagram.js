// Original schematic on a ten-unit grid, centred at Rautatientori.
// A named point is [x, y, stop, preferred label side, label priority].
// Unnamed points bend the track. Strings reuse interchanges. The order of
// the line IDs determines the order of parallel strokes within a corridor.
// These are drawing instructions only. All rides come from the HSL patterns.
export const grid = 10;

export function diagram(weekend) {
  const stations = new Map();
  const corridors = [];
  function track(lines, ...path) {
    const ids = lines.split(' ');
    const points = path.map(p => {
      if (typeof p === 'string') {
        if (!stations.has(p)) throw new Error('Undefined interchange ' + p);
        return stations.get(p);
      }
      const [x, y, id, side = 'e', rank = 2] = p;
      const point = { x: x * grid, y: y * grid, id, side, rank };
      if (stations.has(id)) throw new Error('Duplicate interchange ' + id);
      if (id) stations.set(id, point);
      return point;
    });
    const band = { ids, points };
    corridors.push(band);
    return band;
  }

  // Central Helsinki, the diagonal metro alignment and the two eastern arms.
  track('M1 M2 3 9 6 12', [0, 0, 'Rautatientori', 'nw', 0], [8, 0],
    [14, -6, 'Helsingin yliopisto', 'nw', 1], [20, -12],
    [20, -17, 'Kaisaniemenpuisto', 'w'], [20, -24, 'Hakaniemi', 'w', 0]);
  // The return to the station turns west before the university stop.
  track('12', 'Kaisaniemenpuisto', [13, -10], [6, -10], [3, -7], [3, -3], 'Rautatientori');
  track('M1 M2 7 6', 'Hakaniemi', [27, -31, 'Haapaniemi', 'se'],
    [35, -39, 'Lintulahti', 'se'], [42, -46, 'Sörnäinen', 'sw', 0]);
  track('M1 M2', 'Sörnäinen', [70, -46, 'Kalasatama', 'se', 0],
    [82, -46, 'Kulosaari', 'n', 1], [96, -46, 'Herttoniemi', 's', 1],
    [106, -46, 'Siilitie', 'n'], [118, -46, 'Itäkeskus', 's', 0]);
  track('M1', 'Itäkeskus', [128, -46, 'Puotila', 'n'], [137, -46, 'Rastila', 's'],
    [146, -46, 'Vuosaari', 'e', 0]);
  track('M2', 'Itäkeskus', [124, -52, 'Myllypuro', 'se'], [131, -59, 'Kontula', 'se'],
    [138, -66, 'Mellunmäki', 'e', 0]);

  // Töölö, Kallio and Arabianranta.
  track('4 10 2 1', [-26, 14, 'Ylioppilastalo', 'sw', 0], [-26, 6, 'Lasipalatsi', 'w', 1],
    [-26, -11, 'Kansallismuseo', 'w'], [-26, -29, 'Hesperian puisto', 'w'],
    [-26, -46, 'Ooppera', 'sw', 0]);
  track('8', [-38, -46, 'Ruusulankatu', 'w', 1], 'Ooppera');
  track('1 8', 'Ooppera', [-16, -46, 'Kaupunginpuutarha', 'n'], [-6, -46, 'Linnanmäki (etelä)', 's'],
    [10, -46, 'Urheilutalo', 'nw', 1], [25, -46, 'Helsinginkatu', 'ne', 1], 'Sörnäinen');
  track('1 7 8 6', 'Sörnäinen', [42, -53, 'Lautatarhankatu', 'e', 1]);
  track('1 7', 'Lautatarhankatu', [37, -58, 'Vallilan kirjasto', 'sw'],
    [34, -61], [34, -65, 'Hattulantie', 'w'], [34, -71, 'Mäkelänrinne', 'w'],
    [34, -78, 'Velodromi', 'ne', 0]);
  track('1', 'Velodromi', [34, -84, 'Koskelantie'], [34, -90, 'Kimmontie'],
    [34, -96, 'Käpylänaukio', 'e', 1], [34, -102, 'Metsolantie'],
    [34, -108, 'Pohjolanaukio', 'n', 1]);
  track('8 6', 'Lautatarhankatu', [48, -59, 'Hauhon puisto', 'se'], [52, -63],
    [52, -67, 'Vallilan varikko'], [52, -73, 'Paavalinkirkko', 'e', 1],
    [52, -85, 'Kumpulan kampus', 'e', 1], [52, -91, 'Kumtähdenkenttä'],
    [52, -97, 'Arabiankatu'], [52, -103, 'Arabianranta', 'e', 0]);

  // Crown Bridges. Lines 11 and 13 separate at Sompasaari.
  track('11 13', 'Velodromi', [61, -78, 'Nylanderinpuisto', 'n'], [63, -78],
    [67, -74, 'Haukilahdenkatu', 'ne'], [70, -71], [70, -63, 'Sörnäistenkatu'],
    [70, -55, 'Vanha talvitie'], 'Kalasatama',
    [70, -39, 'Polariksenkatu', 'w'], [70, -31, 'Sompasaari', 'w', 1]);
  track('13', 'Sompasaari', [70, -24, 'Nihti', 's', 1]);
  track('12', 'Hakaniemi', [47, -24, 'Merihaka', 's', 1], 'Nihti');
  track('12', 'Nihti', [85, -24, 'Korkeasaari', 's', 0]).shift = .5;
  track('11', 'Sompasaari', [77, -24], 'Korkeasaari').shift = -.5;
  track('11 12', 'Korkeasaari', [98, -24, 'Kruunuvuori', 'n', 1], [110, -24, 'Hopealaakso', 'n', 1]);
  track('11', 'Hopealaakso', [116, -18], [116, -12, 'Haakoninlahdenpuisto'],
    [116, -5, 'Koirasaaret', 's', 1]);
  track('12', 'Hopealaakso', [123, -24, 'Gunillankallio', 'n'], [133, -24, 'Reiherintie', 's'],
    [137, -24], [142, -29, 'Yliskylänkulma'], [146, -33], [146, -38, 'Yliskylän keskusta', 'e', 0]);

  // Pasila and the one-way loops on either side of the station.
  track('2 11 13 7 9', [0, -78, 'Pasila', 'se', 0], [13, -78, 'Asemapäällikönkatu', 'ne', 1]);
  track('11 13 7', 'Asemapäällikönkatu', 'Velodromi');
  track('2', 'Asemapäällikönkatu', [13, -85], [10, -88], [7, -88, 'Messukeskus', 'n', 1],
    [6, -88], [3, -85], [3, -81], 'Pasila');
  // The Maistraatintori loop is counter-clockwise. Its two legs use
  // different platforms on the shared street through West Pasila.
  // Align 11 and 13 on Pasilansilta where the two halves rejoin 2, 7 and 9.
  track('9 11 13', [-14, -86, 'Esterinportti', 'e', 1], [-14, -84], [-8, -78], 'Pasila').shift = -1;
  track('13 11', 'Esterinportti', [-20, -92], [-25, -92], [-29, -88],
    [-29, -82, 'Maistraatintori', 'w', 1], [-29, -76], [-23, -70], [-14, -70, 'Palkkatilanportti', 'e', 1]);
  track('11 13 2 7', 'Palkkatilanportti', [-14, -72], [-8, -78], 'Pasila').shift = .5;
  track('9', 'Esterinportti', [-14, -95, 'Eevanmäki', 'e'], [-14, -97],
    [-21, -104, 'Uutiskatu', 'sw'], [-25, -108], [-25, -118, 'Ilmala', 'ne', 0]);
  track('7 2', 'Palkkatilanportti', [-14, -68], [-17, -65, 'Eläintarha', 's', 1]);
  track('9', 'Asemapäällikönkatu', [16, -75, 'Jämsänkatu', 'sw'], [19, -72],
    [19, -69, 'Pasilan konepaja', 'w'], [19, -64, 'Kotkankatu', 'w'],
    [19, -59, 'Sturenkatu'], [19, -54, 'Fleminginkatu', 'e', 1]);
  track('3 9', 'Hakaniemi', [14, -30, 'Kallion virastotalo', 'w'], [10, -34, 'Karhupuisto', 'w', 1],
    [10, -40, 'Kaarlenkatu', 'w']);
  track('9', 'Kaarlenkatu', [19, -49], 'Fleminginkatu');
  track('9', 'Fleminginkatu', [25, -48], 'Helsinginkatu', [13, -34], 'Karhupuisto');
  track('3', 'Kaarlenkatu', 'Urheilutalo', [10, -52, 'Alppila', 'w'], [10, -58, 'Linnanmäki (pohj.)', 'w'],
    [10, -59], [4, -65], [-5, -65, 'Karjalankatu', 's'], 'Eläintarha');

  // Meilahti and the western branches.
  track('4 10 2', 'Ooppera', [-26, -49], [-30, -53, 'Töölön halli', 'sw'],
    [-35, -58, 'Kansaneläkelaitos', 'sw']);
  track('4 10', 'Kansaneläkelaitos', [-40, -63], [-40, -65, 'Töölöntulli', 'nw', 0]);
  track('2', 'Kansaneläkelaitos', [-28, -65, 'Auroran sairaala', 's', 1]);
  track('7 3 2', 'Eläintarha', 'Auroran sairaala');
  track('7 3', 'Auroran sairaala', 'Töölöntulli');
  track('4 7', 'Töölöntulli', [-52, -65, 'Meilahden sairaala', 's', 1]);
  track('4', 'Meilahden sairaala', [-62, -65, 'Meilahdentie', 'n'], [-72, -65, 'Paciuksenkaari', 's'],
    [-82, -65, 'Munkkin. puistotie', 'n'], [-86, -65], [-91, -60, 'Laajalahden aukio', 'se'],
    [-96, -55], [-96, -50, 'Tiilimäki'], [-96, -43, 'Saunalahdentie', 's', 1]);
  track('10 3', 'Töölöntulli', [-40, -72, 'Jalavatie', 'w'], [-40, -79, 'Kuusitie', 'w', 1]);
  track('10', 'Kuusitie', [-40, -85, 'Tilkka', 'w'], [-40, -91, 'Ruskeasuo', 'w', 1],
    [-45, -96, 'Kytösuontie', 'sw'], [-50, -101, 'Haapalahdenkatu', 'sw'],
    [-56, -107, 'Korppaanmäki', 'w', 1]);

  // Katajanokka and southern Helsinki.
  track('3 6', 'Ylioppilastalo', [-18, 6], [-6, 6], 'Rautatientori');
  track('7 5', 'Rautatientori', [7, 7, 'Mikonkatu', 'ne'], [14, 14, 'Aleksanterinkatu', 's', 1]);
  track('2 4', 'Ylioppilastalo', 'Aleksanterinkatu');
  track('7 5 2 4', 'Aleksanterinkatu', [36, 14, 'Senaatintori', 'se', 0]);
  track('7', 'Senaatintori', [36, 6, 'Hallituskatu'], [36, -1, 'Kansallisarkisto'],
    [36, -8, 'Snellmaninkatu'], 'Hakaniemi');
  track('5 4', 'Senaatintori', [48, 14, 'Ritarihuone', 'n'], [60, 14, 'Tove Janssonin p.', 's'],
    [72, 14, 'Kauppiaankatu', 'n', 1]);
  track('5', 'Kauppiaankatu', [78, 20, 'Katajanokan term.', 's', 1]);
  track('4', 'Kauppiaankatu', [81, 14, 'Vyökatu', 's'], [91, 14, 'Ulkoministeriö', 'n'],
    [101, 14, 'Merisotilaantori', 'e', 1]);
  track('2', 'Senaatintori', [36, 24, 'Kauppatori', 'w', 1], [36, 33, 'Eteläranta', 'w'],
    [36, 43, 'Olympiaterminaali', 'e', 0]);
  track('10', 'Ylioppilastalo', [-19, 21, 'Kolmikulma', 'ne'], [-12, 28, 'Johanneksenkirkko', 'ne'],
    [-5, 35, 'Tarkk´ampujankatu', 'e', 1]);
  track('1 3 6', [-31, 26, 'Fredrikinkatu', 'w', 1], [-26, 21, 'Erottaja', 'w'], 'Ylioppilastalo');
  track(weekend ? '3' : '3 1', 'Fredrikinkatu', [-31, 32, 'Iso Roobertinkatu'],
    [-31, 38, 'Viiskulma', 'e', 1], [-31, 44, 'Eiran sairaala', 'e', 1]);
  track('3', 'Eiran sairaala', [-25, 50], [-10, 50, 'Kapteeninkatu', 's'],
    [10, 50, 'Neitsytpolku', 's'], [24, 50, 'Kaivopuisto', 'n', 1], [29, 50], 'Olympiaterminaali');
  if (!weekend) track('1', 'Eiran sairaala', [-36, 49, 'Perämiehenkatu', 'se'], [-42, 55, 'Telakkakatu', 's', 1]);
  track(weekend ? '1 6' : '6', [-51, 26, 'Hietalahdentori', 'n', 1],
    [-41, 26, 'Aleksant. teatteri', 's'], 'Fredrikinkatu');
  track('6', 'Hietalahdentori', [-51, 35, 'Telakanpuistikko', 'w'],
    [-51, 45, 'Munkkisaari', 'w'], [-51, 58, 'Eiranranta', 's', 1]);

  // West Harbour. The two T services replace 1 and 5 on weekends.
  track(weekend ? '1 7' : '7', [-69, 53, 'Länsiterminaali 2', 's', 0],
    [-69, 43, 'Bunkkerinaukio'], [-69, 33, 'Huutokonttori', 'w', 1]);
  if (weekend) {
    track('1', 'Huutokonttori', [-62, 33, 'Hietalahti', 's'], [-58, 33], 'Hietalahdentori');
    track('1', 'Hietalahdentori', [-62, 26, 'Kalevankatu', 'n'], 'Huutokonttori');
  }
  track('9 7', 'Huutokonttori', [-69, 22, 'Länsilinkki'], [-69, 16], [-61, 8, 'Ruoholahden villat', 'ne']);
  track('9 7 5', 'Ruoholahden villat', [-53, 0, 'Kamppi', 'n', 0]);
  track('M1 M2 9 7 5', 'Kamppi', [-40, 0, 'Simonkatu', 's'], 'Rautatientori');
  track('5', 'Ruoholahden villat', [-74, 8, 'Itämerenkatu', 's'], [-80, 8], [-88, 0, 'Ruoholahti', 'n', 0]);
  track('M1 M2', 'Ruoholahti', 'Kamppi');
  track('5', 'Ruoholahti', [-88, 13, 'Kaapelitehdas', 'w'], [-88, 25, 'Crusellinsilta', 'w'],
    [-88, 36, 'Saukonkatu', 'w', 1]);
  track('9', 'Huutokonttori', [-72, 36], [-79, 36, 'Välimerenkatu', 'n'], 'Saukonkatu');
  track('9 5', 'Saukonkatu', [-88, 44, 'Kanariankatu', 'w']);
  if (!weekend) track('5', 'Kanariankatu', [-94, 50, 'Tahitinkatu', 'w', 1]);
  track(weekend ? '9 5' : '9', 'Kanariankatu', [-88, 49], [-84, 53], 'Länsiterminaali 2');

  // West Metro, the coastal railway, the Ring Rail Line and the main line.
  track('M1 M2', 'Ruoholahti', [-102, 0, 'Lauttasaari', 's', 1], [-114, 0, 'Koivusaari', 'n'],
    [-126, 0, 'Keilaniemi', 's', 0], [-131, 0], [-143, -12, 'Aalto-yliopisto', 'w', 0],
    [-154, -23], [-164, -23, 'Tapiola', 'n', 0]);
  track('M1', 'Tapiola', [-173, -23, 'Urheilupuisto', 's'], [-182, -23, 'Niittykumpu', 'n'],
    [-185, -23], [-192, -16, 'Matinkylä', 'ne', 1], [-200, -8, 'Finnoo', 'sw'],
    [-206, -2], [-211, -2, 'Kaitaa', 'n'], [-218, -2, 'Soukka', 's'],
    [-220, -2], [-228, -10, 'Espoonlahti', 'ne'], [-233, -15], [-237, -15, 'Kivenlahti', 'w', 0]);

  track('A E I P K', 'Rautatientori', 'Pasila');
  // Both branches leave Pasila on the same axis. Tram 9 meets the
  // western diagonal at Ilmala without bending the railway.
  const fork = [0, -93];
  track('A E I P', 'Pasila', fork, 'Ilmala', [-30, -123],
    [-55, -123, 'Huopalahti', 'sw', 0]);
  track('A E', 'Huopalahti', [-73, -123, 'Valimo', 'n'], [-92, -123, 'Pitäjänmäki', 'n'],
    [-115, -123, 'Mäkkylä', 'n'], [-139, -123, 'Leppävaara', 'nw', 0]);
  track('E', 'Leppävaara', [-155, -123, 'Kilo', 'n'], [-166, -123, 'Kera', 's'],
    [-176, -123, 'Kauniainen', 'n'], [-188, -123, 'Koivuhovi', 's'],
    [-199, -123, 'Tuomarila', 'n'], [-210, -123, 'Espoo', 's', 0],
    [-223, -123, 'Kauklahti', 'w', 1]);
  track('I P K', 'Pasila', fork, [9, -102, 'Käpylä', 'se', 1], [16, -109],
    [16, -123, 'Oulunkylä', 'se', 0], [16, -133, 'Pukinmäki'], [16, -143, 'Malmi', 'e', 0],
    [16, -153, 'Tapanila'], [16, -163, 'Puistola'], [16, -173, 'Tikkurila', 'e', 0],
    [16, -183, 'Hiekkaharju', 'e', 1]);
  track('K', 'Hiekkaharju', [22, -189, 'Koivukylä', 'se'], [28, -195, 'Rekola', 'se'],
    [34, -201, 'Korso', 'se', 1], [40, -207, 'Savio', 'se'], [46, -213, 'Kerava', 'n', 0]);
  track('I P', 'Huopalahti', [-55, -131, 'Pohjois-Haaga', 'w'], [-55, -139, 'Kannelmäki', 'w'],
    [-55, -147, 'Malminkartano', 'w'], [-55, -155, 'Myyrmäki', 'w', 0], [-55, -163, 'Louhela', 'w'],
    [-55, -171, 'Martinlaakso', 'w'], [-55, -179, 'Vantaankoski', 'w'],
    [-55, -187, 'Vehkala', 'w'], [-55, -192], [-47, -200, 'Kivistö', 'nw', 1],
    [-43, -204], [-31, -204, 'Aviapolis', 's'], [-15, -204, 'Lentoasema', 'n', 0],
    [-5, -204], [5, -194, 'Leinelä', 'ne'], 'Hiekkaharju');

  // Light rail 15 is the outer orbital connection.
  track('15', 'Keilaniemi', [-126, -12, 'Otaranta', 'e'], 'Aalto-yliopisto',
    [-143, -29, 'Maari'], [-143, -45, 'Lahdenpohja'], [-143, -61, 'Laajalahti', 'e', 1],
    [-143, -78, 'Linnoitustie'], [-143, -97, 'Alberganesplanadi'], [-143, -119], 'Leppävaara',
    [-130, -114, 'Perkkaa', 's'], [-121, -114, 'Vermo', 'n'], [-114, -114, 'Ravitie', 's'],
    [-104, -114, 'Talin siirt.puutarha', 'n'], [-93, -114, 'Takomotie', 's'],
    [-83, -114, 'Kutomotie', 'n'], [-73, -114, 'Vihdintie', 's'], [-64, -114], 'Huopalahti',
    [-48, -130, 'Ilkantie', 'sw'], [-44, -134], [-40, -134, 'Hämeenlinnanväylä', 'n'],
    [-33, -134, 'Pirkkola', 's'], [-26, -134, 'Pirjontie', 'n'], [-19, -134, 'Maunula', 's', 1],
    [-12, -134, 'Kustaankartano', 'n'], [-5, -134, 'Teininpuisto', 's'], [5, -134],
    [10, -129, 'Oulunkylän keskusta', 'ne'], 'Oulunkylä', [36, -123, 'Veräjämäki', 'n'],
    [56, -123, 'Viikinmäki', 's'], [72, -123, 'Viikin tiedepuisto', 'n', 1],
    [79, -123], [90, -112, 'Latokartano', 'ne'], [102, -100, 'Karhukallio', 'ne'],
    [118, -84], [118, -77, 'Kauppamyllyntie'], [118, -61, 'Roihupelto'], 'Itäkeskus');
  return { stations, corridors };
}
