// Writes www/licenses/third-party.txt: the full licence texts of the software inside the app, as their licences ask
// (MIT: the copyright and permission notice in every copy; Apache 2.0: a copy of the licence and any NOTICE text).
//  - the Capacitor plugins (npm, MIT): their own LICENSE files from node_modules
//  - mp4-muxer (MIT, copied into www/js/vendor) and ionfilesystem-android (MIT): tools/licenses/*.LICENSE
//  - the Android libraries (tools/licenses/android-libs.txt, from `gradle :app:dependencies`): AndroidX, Kotlin,
//    kotlinx-coroutines, Apache Cordova, Guava listenablefuture, JetBrains annotations, JSpecify are Apache 2.0
//  - Google Play services (location): Android SDK licence; the open-source parts it contains are listed in the
//    third_party_licenses files that Google ships inside its libraries, copied here once each
// Run after changing plugins: node tools/genlicenses.mjs
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { homedir } from 'node:os';

const root = new URL('..', import.meta.url).pathname,
  L = f => readFileSync(join(root, 'tools/licenses', f), 'utf8').trim();
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')),
  out = [],
  line = '='.repeat(72);
const sec = (title, body) => out.push(`${line}\n${title}\n${line}\n\n${body.trim()}\n`);

out.push('Kuck · software inside the app and its licences\n');
// 1. npm packages in the app (MIT)
for (const name of Object.keys(pkg.dependencies).sort()) {
  const dir = join(root, 'node_modules', name),
    p = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  const lf = readdirSync(dir).find(f => /^licen[cs]e/i.test(f));
  if (!lf) throw new Error('no licence file: ' + name);
  sec(`${name} ${p.version} · ${p.license}`, readFileSync(join(dir, lf), 'utf8'));
}
sec('mp4-muxer by Vanilagy · MIT (www/js/vendor/mp4-muxer.mjs, for the recap videos)', L('mp4-muxer.LICENSE'));
sec('io.ionic.libs:ionfilesystem-android · MIT', L('ionfilesystem-android.LICENSE'));

// 2. Android libraries under Apache 2.0
const libs = L('android-libs.txt').split('\n').filter(Boolean);
const apache = libs.filter(l =>
  /^(androidx\.|org\.jetbrains|org\.jspecify|org\.apache\.cordova|com\.google\.guava)/.test(l),
);
const gms = libs.filter(l => l.startsWith('com.google.android.gms'));
const other = libs.filter(l => !apache.includes(l) && !gms.includes(l) && !l.startsWith('io.ionic.libs'));
if (other.length) throw new Error('library without a known licence: ' + other.join(', '));
sec(
  'Apache License 2.0 · these Android libraries',
  apache.join('\n') +
    '\n\nNOTICE of Apache Cordova:\n\n' +
    L('cordova.NOTICE') +
    '\n\nThe licence:\n\n' +
    L('Apache-2.0.txt'),
);

// 3. Google Play services: the open-source parts it contains, from the lists Google ships inside the libraries
const cache = join(homedir(), '.gradle/caches/modules-2/files-2.1/com.google.android.gms'),
  seen = new Map();
for (const l of gms) {
  const [, art, ver] = l.split(':'),
    base = join(cache, art, ver);
  const aar =
    existsSync(base) &&
    readdirSync(base)
      .map(h => join(base, h, `${art}-${ver}.aar`))
      .find(existsSync);
  if (!aar) throw new Error('not found: ' + l);
  const json = JSON.parse(execFileSync('unzip', ['-p', aar, 'third_party_licenses.json']).toString()),
    txt = execFileSync('unzip', ['-p', aar, 'third_party_licenses.txt'], { maxBuffer: 1 << 26 });
  for (const [name, { start, length }] of Object.entries(json))
    if (!seen.has(name)) seen.set(name, txt.subarray(start, start + length).toString('utf8'));
}
sec(
  'Google Play services (' +
    gms.map(l => l.split(':')[1]).join(', ') +
    ') · Android Software Development Kit License · open-source parts it contains:',
  [...seen]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([n, t]) => `--- ${n} ---\n\n${t.trim()}`)
    .join('\n\n'),
);

mkdirSync(join(root, 'www/licenses'), { recursive: true });
writeFileSync(join(root, 'www/licenses/third-party.txt'), out.join('\n'));
console.log(
  `third-party.txt: ${Object.keys(pkg.dependencies).length + 2} MIT, ${apache.length} Apache 2.0, ${seen.size} parts of Google Play services`,
);
