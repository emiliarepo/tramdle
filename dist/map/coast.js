// A deliberately simplified shoreline in schematic coordinates. The bays,
// parks and islands are orientation cues and have no bearing on the solver.
const water = [
  // West harbour, the peninsula and the archipelago.
  'M-5000 620H-2180l126-126q19-19 42-19h84l292-292h103l46 46v112h88V136l-46-46V-36l98-98v-157l36-36v-308q0-24 18-42l97-97h50l54 54v130l-73 73v112l-55 55v58l55 55v88l57 57h35v-34l38-38h70v158l-47 47v67l-63 63v74l35 35v66l54 54h175l31-31V395l36-36v-58l42-42v232l62 62v75l44 44h98l58-58h111l52-52h218l132-132V291l53-53h166V124h409l63-63h100l115 115h215l74-74h4000v2600h-11000Z',
  // Vanhankaupunginlahti and the eastern shore, with a narrow approach
  // to the inner harbour between Hakaniemi and Kruununhaka.
  'M1560 530H407V303l56-56v-68l-40-40V79l60-60v-62l-52-52h-41l-35-35h-78l-60-60H94l-30 30H23l-39-39v-58l45-45h44l32 32v28l-24 24h152l45 45h78l29-29h69l55-55v-103l33-33h64l26 26v77l37 37h45v-75l-22-22v-52l56-56v-89l57-57v-60l-88-88v-112l-70-70v-131l52-52h88l64 64v115l90 90v111l-76 76v83l40 40h45v142l-48 48v80l102 102h171l153 153h201Z',
  'M-175-344l48-48h39l27 27v45l42 42v38l-28 28v49l-39 39h-53l-36-36v-56l20-20v-54l-20-20Z',
  'M-615 72l23-23h50v81l-45 45h-28Z',
];
const islands = [
  'M-1142 45v-90l49-49h52l52 52v83l-67 67h-32Z',
  'M-870 434v-97l59-59h45v107l-52 52Z',
  'M-976-344l49-49h41l28 28v111l-57 57h-47l-14-14Z',
  'M769-458l29-29h54l40 40v50l-50 50h-38l-35-35Z',
  'M788-255l39-39h32l36 36v42l-45 45h-26l-36-36Z',
  'M688-87l31-31h38l22 22v31l-23 23h-35l-33-33Z',
  'M816-102l18-18h34l21 21v19l-15 15h-31l-27-27Z',
  'M416 134l43-43h142l37-37h163l72 72h122l45 45-37 37H774l-33 33h-49l-56-56H456Z',
  'M508 412l39-39h59v36l-47 47h-34l-17-17Z',
  'M647 524l46-46h43l43 43v49l-34 34h-62l-36-36Z',
  'M935-354l61-61h255l78 78h200l109 109v235h-441l-73-73h-106l-83-83Z',
  'M-2120 487h123l83 83v110h-206Z',
];
const parks = [
  'M-300-1193l61-61h76l56 56v83l-45 45v83l-81 81h-43l-29-29v-82l32-32v-89Z',
  'M-376-607l37-37h46l65 65v37l-39 39h-47l-62-62Z',
  'M-221-425l41-41h90l35 35v64l-38 38h-89l-39-39Z',
  'M12-543l37-37h39l25 25v55l-47 47H32l-20-20Z',
  'M276 358l66 66v34l-55 55h-93l-27-27v-47l81-81Z',
  'M465-942l69-69h83l44 44v71l-40 40h-94l-62-62Z',
  'M-169-68v-65l38-38h24l21 21v102h-63Z',
  'M68-104l44-44h68l46 46v22l-46 46h-60l-52-52Z',
];

const layers = [[parks, 'map-park', 32], [water, 'map-sea', 24], [islands, 'map-land', 20]];
let shapes;
export function coast(ctx, scale, cx, cy, width, height, color) {
  shapes ??= layers.map(([paths, key, stroke]) => [paths.map(d => new Path2D(d)), key, stroke]);
  ctx.save();
  ctx.translate(width / 2 - cx * scale, height / 2 - cy * scale);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  for (const [paths, key, stroke] of shapes) {
    ctx.fillStyle = ctx.strokeStyle = color(key);
    ctx.lineWidth = stroke;
    for (const path of paths) {
      ctx.fill(path);
      ctx.stroke(path);
    }
  }
  ctx.restore();
}
