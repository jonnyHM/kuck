// Wikipedia previews, fetched in batches: 1 Wikidata request per 50 places, 1 Wikipedia request per 20 articles,
// 1 Commons request per 50 photos. Nothing is requested while riding a planned route.
import { http as http0, backoff } from './net.js';
// one more try after 2 s when Wikimedia says "too many requests" or is briefly unreachable
const http = (url, form, tm) =>
  http0(url, form, tm).catch(async e => {
    await backoff(e, 2000);
    return http0(url, form, tm);
  }); // one more try: when Wikipedia asks, after its pause
import { LANGS } from './config.js';
// run tasks with at most `n` at the same time
const pool = async (tasks, n = 3) => {
  let i = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < tasks.length) await tasks[i++]();
    }),
  );
};
const chunks = (a, n) => {
  const o = [];
  for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n));
  return o;
};
const strip = h =>
  (h || '')
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);

// items: [{wikidata, wikipedia}] -> fills cache[key][lang] = {title, extract, url, img, credit}; key = wikidata id or wikipedia tag
// onP(0..1): progress over the three steps (article lookup, texts and photo links, photo credits).
export async function fetchWiki(items, lang, cache, onP = () => {}) {
  const d = [0, 0, 0],
    t = [0, 0, 0],
    wt = [0.2, 0.65, 0.15];
  const rep = () => onP(wt.reduce((a, w, k) => a + w * (t[k] ? d[k] / t[k] : 0), 0));
  const counted = (k, tasks) => {
    t[k] = tasks.length;
    return tasks.map(f => async () => {
      await f();
      d[k]++;
      rep();
    });
  };
  const want = new Map(); // key -> {wiki language -> title}
  const descs = new Map(); // key -> Wikidata's one-line description in the user's language ("church in Roeser, Luxembourg")
  const qids = [...new Set(items.map(i => i.wikidata).filter(q => /^Q\d+$/.test(q) && cache[q]?.[lang] === undefined))];
  await pool(
    counted(
      0,
      chunks(qids, 50).map(ids => async () => {
        const r = await http(
          `https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&origin=*&props=sitelinks|descriptions&languages=${lang}&sitefilter=${LANGS.map(l => l + 'wiki').join('|')}&ids=${ids.join('|')}`,
        );
        for (const id of ids) {
          const sl = r.entities?.[id]?.sitelinks || {},
            o = {};
          for (const l of LANGS) if (sl[l + 'wiki']) o[l] = sl[l + 'wiki'].title;
          want.set(id, o);
          descs.set(id, r.entities?.[id]?.descriptions?.[lang]?.value || '');
        }
      }),
    ),
  );
  t[0] = t[0] || 1;
  d[0] = t[0];
  rep();
  for (const i of items)
    if (!i.wikidata && i.wikipedia?.includes(':') && cache[i.wikipedia]?.[lang] === undefined) {
      const [l, ...t] = i.wikipedia.split(':');
      want.set(i.wikipedia, { [l]: t.join(':') });
    }
  // Use the user's language where an article exists, otherwise English, otherwise any language we have.
  const byWiki = {};
  for (const [key, o] of want) {
    const l = o[lang] ? lang : o.en ? 'en' : Object.keys(o)[0];
    if (l) (byWiki[l] ||= []).push([key, o[l]]);
    else (cache[key] ||= {})[lang] = null;
  }
  const files = new Map();
  await pool(
    counted(
      1,
      Object.entries(byWiki).flatMap(([l, list]) =>
        chunks(list, 20).map(part => async () => {
          const pages = {},
            alias = {};
          let cont = {};
          do {
            const qs = new URLSearchParams({
              action: 'query',
              format: 'json',
              origin: '*',
              redirects: 1,
              prop: 'extracts|pageimages|info',
              inprop: 'url',
              exintro: 1,
              explaintext: 1,
              exlimit: 20,
              piprop: 'thumbnail|name',
              pithumbsize: 480,
              pilimit: 20,
              pilicense: 'free',
              titles: part.map(p => p[1]).join('|'),
              ...cont,
            });
            const r = await http(`https://${l}.wikipedia.org/w/api.php?${qs}`);
            for (const x of [...(r.query?.normalized || []), ...(r.query?.redirects || [])]) alias[x.from] = x.to;
            for (const p of Object.values(r.query?.pages || {})) pages[p.title] = { ...(pages[p.title] || {}), ...p };
            cont = r.continue;
          } while (cont);
          for (const [key, title] of part) {
            let t = title;
            for (let k = 0; k < 3 && alias[t]; k++) t = alias[t];
            const p = pages[t];
            (cache[key] ||= {})[lang] = p?.extract
              ? {
                  title: p.title,
                  extract: p.extract.slice(0, 1500),
                  url: p.fullurl,
                  img: p.thumbnail?.source || '',
                  file: p.pageimage || '',
                  lang: l,
                  credit: '',
                  desc: descs.get(key) || '',
                }
              : null;
            if (p?.pageimage && p.thumbnail) files.set(p.pageimage, cache[key][lang]);
          }
        }),
      ),
    ),
  );
  t[1] = t[1] || 1;
  d[1] = t[1];
  rep();
  // Author and licence for every photo (required by the photo licences).
  await pool(
    counted(
      2,
      chunks([...files.keys()], 50).map(part => async () => {
        const r = await http(
          `https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&prop=imageinfo&iiprop=extmetadata&iiextmetadatafilter=Artist|LicenseShortName&titles=${encodeURIComponent(part.map(f => 'File:' + f).join('|'))}`,
        );
        const norm = {};
        for (const x of r.query?.normalized || []) norm[x.to] = x.from;
        for (const p of Object.values(r.query?.pages || {})) {
          const f = (norm[p.title] || p.title).replace(/^File:/, ''),
            m = p.imageinfo?.[0]?.extmetadata,
            e = files.get(f) || files.get(f.replace(/ /g, '_'));
          if (!e) continue;
          if (m) e.credit = [strip(m.Artist?.value), strip(m.LicenseShortName?.value)].filter(Boolean).join(' · ');
          else e.img = ''; // no licence info: do not show the photo
        }
      }),
    ),
  );
  onP(1);
  for (const e of files.values()) if (!e.credit) e.img = '';
  return cache;
}

// ---------- longer stories ----------
// "Tell me more" reads on in parts of about 700 characters; reference and link sections are left out.
const END =
  /^(references|notes|see also|further reading|external links|bibliography|sources|literature|gallery|einzelnachweise|anmerkungen|weblinks|literatur|siehe auch|quellen|galerie|références|notes et références|voir aussi|liens externes|bibliographie|articles connexes|note|bibliografia|voci correlate|collegamenti esterni|altri progetti|galleria|referências|ver também|ligações externas|bibliografia|notas|referenzen)$/i;
export function storyParts(text, skip = 3, max = 12) {
  const out = [];
  let cur = '',
    intro = true,
    n = 0,
    txt = false;
  const flush = () => {
    if (txt) {
      const c = cur.trim();
      if (out.length && out.at(-1).length < 250) out[out.length - 1] += ' ' + c;
      else out.push(c);
    }
    cur = '';
    txt = false;
  };
  for (const line of String(text).split('\n')) {
    const h = line.match(/^=+\s*(.*?)\s*=+$/);
    if (h) {
      if (END.test(h[1])) break;
      intro = false;
      if (txt) flush();
      cur = (cur ? cur : '') + h[1] + '. ';
      continue;
    } // a heading with no text of its own joins the next one
    if (!/[.!?»"”)]$/.test(line.trim())) continue; // lists, captions, tables: not for reading aloud
    for (const sn of line.trim().split(/(?<=[.!?])\s+/)) {
      if (intro && n++ < skip) continue; // already read by "Listen"
      if (cur.length + sn.length > 700 && cur.length > 200) flush();
      cur += sn + ' ';
      txt = true;
    }
    if (out.length >= max) break;
  }
  flush();
  return out.slice(0, max);
}
// fills e.more (the parts) for cache entries {title, lang}; one request per article, 3 at a time
// The one-line description alone, for texts stored before descriptions were kept: { Q-id: 'church in ...' }.
export async function fetchDesc(ids, lang) {
  const out = {};
  for (const part of chunks(
    ids.filter(q => /^Q\d+$/.test(q)),
    50,
  )) {
    const r = await http(
      `https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&origin=*&props=descriptions&languages=${lang}&ids=${part.join('|')}`,
    );
    for (const id of part) out[id] = r.entities?.[id]?.descriptions?.[lang]?.value || '';
  }
  return out;
}
export async function fetchMore(entries, onP = () => {}) {
  const todo = entries.filter(e => e && e.title && e.more === undefined);
  let done = 0;
  await pool(
    todo.map(e => async () => {
      try {
        const qs = new URLSearchParams({
          action: 'query',
          format: 'json',
          origin: '*',
          redirects: 1,
          prop: 'extracts',
          explaintext: 1,
          exsectionformat: 'wiki',
          titles: e.title,
        });
        const r = await http(`https://${e.lang}.wikipedia.org/w/api.php?${qs}`),
          p = Object.values(r.query?.pages || {})[0];
        e.more = storyParts(p?.extract || '');
      } catch {
        /* tried again next time */
      }
      onP(++done / todo.length);
    }),
    3,
  );
}
