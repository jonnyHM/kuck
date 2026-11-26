// The sight analysis (line of sight over the terrain for every candidate) takes about a second of pure computing on
// long routes, several on a phone. It runs here, off the screen's thread, so the planning animation keeps moving.
import { analyse } from './sights.js';
import { eleIn } from './dem.js';
const tiles = new Map(); // terrain tiles sent so far (each is sent once)
onmessage = ({ data: { id, route, raw, prefs, add, terrain } }) => {
  for (const [k, v] of add || []) tiles.set(k, v);
  try {
    postMessage({ id, res: analyse(route, raw, { ele: terrain ? (la, lo) => eleIn(tiles, la, lo) : null, prefs }) });
  } catch (e) {
    postMessage({ id, err: String(e) });
  }
};
