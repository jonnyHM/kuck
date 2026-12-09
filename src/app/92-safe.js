// Kuck · safety copy · What matters most (rides and what was seen, settings, recent stations, saved routes as stations)
// is also kept as a small file in the app's own files, apart from the browser storage that holds everything else.
// Part of the app's main script: all parts share one scope and are joined in name order by tools/build.mjs.
//
// Why: the browser storage also holds terrain tiles, photos and the downloaded routes, so the app's data soon passes
// the 25 MB that Android's own backup (to the Google account) takes; above that it backs up nothing. The backup rules
// (android/app/src/main/res/xml) give Android only these files, so they stay small and are backed up, and a new phone
// or a reinstall gets them back. The file is also there if the browser storage is lost while the app stays.
//
// Two slots, written in turn: a write that breaks off (battery, crash) can spoil only one, and the other is the copy
// before. On start, with nothing stored yet, the newer good slot is brought back.
const SAFE = ['kuck-safe-a.json', 'kuck-safe-b.json'],
  SAFE_KEYS = new Set(['hist', 'set', 'recent', 'plans']);
let safeT = 0,
  safeSlot = 0,
  safeAt = 0, // when the newest safety copy was written (shown on the data screen)
  safeOn = false; // only after start-up has loaded (or brought back) the data: never write an empty copy over a good one
const FS = () => (native() ? Cap()?.Plugins?.Filesystem : null);
onKv(k => {
  if (!safeOn || !SAFE_KEYS.has(k)) return;
  clearTimeout(safeT);
  safeT = setTimeout(safeWrite, 2000); // several changes in a row make one write
});
async function safeWrite() {
  const F = FS();
  if (!F) return;
  try {
    const text = JSON.stringify(await backupData());
    await F.writeFile({ path: SAFE[safeSlot], data: text, directory: 'DATA', encoding: 'utf8' });
    safeSlot = 1 - safeSlot;
    safeAt = Date.now();
    if (S.screen === 'data') go('data', false);
  } catch {
    /* tried again at the next change */
  }
}
// the newer of the two slots that reads as a good backup, or null
async function safeRead() {
  const F = FS();
  if (!F) return null;
  const got = [];
  for (const path of SAFE)
    try {
      const b = JSON.parse((await F.readFile({ path, directory: 'DATA', encoding: 'utf8' })).data);
      if (okBackup(b)) got.push({ b, path });
    } catch {
      /* missing or spoiled */
    }
  got.sort((x, y) => Date.parse(y.b.made || 0) - Date.parse(x.b.made || 0));
  if (got[0]) safeSlot = SAFE.indexOf(got[0].path) ? 0 : 1; // the next write goes to the other slot, keeping the newest
  if (got[0]) safeAt = Date.parse(got[0].b.made) || 0;
  return got[0]?.b || null;
}
// At start: nothing stored on this phone yet (a new install, a new phone, or lost browser storage) but a safety copy
// there: it is brought back, and a short note says so. Then the copy follows every change.
async function safeStart(fresh) {
  try {
    if (fresh) {
      const b = await safeRead();
      if (b && (b.hist.length || b.trips?.length)) {
        const { add, trips } = await useBackup(b);
        toast(`<span>${t('safeBack', add.length, trips.length)}</span>`);
        setTimeout(() => toast(), 5000);
        if (S.screen === 'home') go('home', false);
      }
    } else await safeRead(); // only to know which slot is the newer one
  } catch {
    /* start as usual */
  }
  safeOn = true;
  if (!fresh) safeWrite(); // a copy now, also for data from before this version
}
