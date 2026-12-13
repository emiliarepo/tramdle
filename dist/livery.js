// Screen palette based on the HSL city tram diagrams, including the two
// Crown Bridges lines. Keep route identity separate from guess feedback.
const trams = [
  '#00b4e1', '#7e8ec7', '#7962a8', '#009d65', '#007639', '#cf2686', '#f199c1',
  '#0098a1', '#0079c0', '#68b548', '#d5a336', '#f9a231', '#d67d4a',
];

export function lineColor(id) {
  if (id === '15') return '#007e79';
  if (id.startsWith('M')) return '#f15b26';
  return trams[Number(id) - 1] ?? '#8a4394';
}

const whiteInk = new Set(['3', '5', '6', '9', '15', 'A', 'E', 'I', 'K', 'P']);
export const lineInk = id => whiteInk.has(id) ? '#ffffff' : '#071625';
export const livery = id => `style="--line:${lineColor(id)};--number:${lineInk(id)}"`;
