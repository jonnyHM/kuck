// Text for the voice, written as people say it: years ("1828" → "eighteen twenty-eight"), units and durations.

const EN1 = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
];
const EN10 = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const en2 = n => (n < 20 ? EN1[n] : EN10[Math.floor(n / 10)] + (n % 10 ? '-' + EN1[n % 10] : ''));
export function enYear(y) {
  if (y >= 1000 && y < 1010) return 'one thousand' + (y % 10 ? ' ' + EN1[y % 10] : '');
  if (y >= 2000 && y < 2010) return 'two thousand' + (y % 10 ? ' ' + EN1[y % 10] : '');
  if (y >= 2010 && y < 2100) return 'twenty ' + en2(y % 100);
  const hi = Math.floor(y / 100),
    lo = y % 100;
  return en2(hi) + (lo === 0 ? ' hundred' : lo < 10 ? ' oh ' + EN1[lo] : ' ' + en2(lo));
}
const DE1 = [
  'null',
  'eins',
  'zwei',
  'drei',
  'vier',
  'fünf',
  'sechs',
  'sieben',
  'acht',
  'neun',
  'zehn',
  'elf',
  'zwölf',
  'dreizehn',
  'vierzehn',
  'fünfzehn',
  'sechzehn',
  'siebzehn',
  'achtzehn',
  'neunzehn',
];
const DE10 = ['', '', 'zwanzig', 'dreißig', 'vierzig', 'fünfzig', 'sechzig', 'siebzig', 'achtzig', 'neunzig'];
const de2 = n =>
  n < 20 ? DE1[n] : (n % 10 ? (n % 10 === 1 ? 'ein' : DE1[n % 10]) + 'und' : '') + DE10[Math.floor(n / 10)];
export function deYear(y) {
  if (y >= 2000) return 'zweitausend' + (y % 100 ? de2(y % 100) : '');
  const hi = Math.floor(y / 100),
    lo = y % 100;
  return (hi === 10 ? 'tausend' : de2(hi) + 'hundert') + (lo ? de2(lo) : '');
}
const YEAR = { en: enYear, de: deYear };

const W = {
  // metres, kilometres, hour, hours, minutes
  en: ['metres', 'kilometres', 'hour', 'hours', 'minutes'],
  de: ['Meter', 'Kilometer', 'Stunde', 'Stunden', 'Minuten'],
  fr: ['mètres', 'kilomètres', 'heure', 'heures', 'minutes'],
  it: ['metri', 'chilometri', 'ora', 'ore', 'minuti'],
  pt: ['metros', 'quilómetros', 'hora', 'horas', 'minutos'],
  lb: ['Meter', 'Kilometer', 'Stonn', 'Stonnen', 'Minutten'],
};
// words after a number that make it a quantity, not a year
const COUNT =
  /^\s*(m|km|metres?|meters?|Meter|mètres|metri|metros|kilomet\w*|Kilomet\w*|chilometri|quilómetros|ft|feet|people|inhabitants|Einwohner|habitants|abitanti|habitantes|persons?|Menschen|%|tonnes|tons|t)\b/;

// Pronunciation and other-language brackets from Wikipedia's first sentence are left out when speaking (kept on
// screen).
const IPA = /[ˈˌːˑəɛɔʃʒθðŋɪʊæɐɑɒʁχçøœʏɲʎʔɾɹɻʝɣβɸ̩̯̃̍]/;
const LANGLBL =
  /(^|[\s;,])(?:[A-Z][a-zà-ÿ]+(?:\s[A-Z][a-zà-ÿ]+)?|lit\.|also|formerly|historically|locally|officially)\s?:\s/;
// the same in the German, French, Italian and Portuguese Wikipedias: "(französisch Moselle, luxemburgisch Musel)"
const LANGWORD =
  /(^|[\s;,(])(?:(?:französisch|luxemburgisch|lateinisch|englisch|niederländisch|italienisch|spanisch|portugiesisch|wallonisch|moselfränkisch|altgriechisch|mittelhochdeutsch)\s|en (?:allemand|luxembourgeois|néerlandais|anglais|latin|francique|wallon)\b|in (?:tedesco|francese|latino|inglese|lussemburghese)\b|em (?:alemão|francês|latim|inglês|luxemburguês)\b|lux\.\s?:|all\.\s?:)/i;
function unpronounce(t) {
  const junk = b =>
    (/\[[^\]]*\]|\/[^/]+\//.test(b) && IPA.test(b)) ||
    /\b[a-z]{1,5}-[A-Z]{2,}\b/.test(b) ||
    LANGLBL.test(b) ||
    LANGWORD.test(b) ||
    /\b(listen|pronounced|pronunciation|Aussprache|prononciation|pronuncia)\b/i.test(b) ||
    IPA.test(b);
  let s = t,
    prev;
  do {
    prev = s;
    s = s.replace(/\s*\(([^()]*)\)/g, (all, b) => (junk(b) ? '' : all));
  } while (s !== prev);
  s = s.replace(/\s*\[[^\]]*\]/g, m => (IPA.test(m) ? '' : m)); // phonetic writing outside brackets
  return s
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
export function sayable(text, lang = 'en') {
  const w = W[lang] || W.en,
    yr = YEAR[lang];
  let s = unpronounce(String(text))
    .replace(/\b(\d+) h (\d{1,2})\b/g, (_, h, m) => `${h} ${+h === 1 ? w[2] : w[3]} ${+m} ${w[4]}`)
    .replace(/\b(\d+) min\b/g, (_, m) => `${m} ${w[4]}`)
    .replace(/(\d) km\b/g, `$1 ${w[1]}`)
    .replace(/(\d) m\b/g, `$1 ${w[0]}`);
  if (yr)
    s = s.replace(/(^|[^\d.,'’])(1\d{3}|20\d{2})(?![\d.,]\d)/g, (all, pre, y, at, str) =>
      COUNT.test(str.slice(at + all.length)) ? all : pre + yr(+y),
    );
  return s;
}
