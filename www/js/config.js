// Central settings. The map servers reject apps that do not identify themselves, so every request
// carries the app's name and id. Put a real address in CONTACT before publishing (leave '' to send none).
export const NAME = 'Kuck'; // app name shown in the interface (Luxembourgish for "look")
export const VERSION = '1.0'; // shown in About; raise it with each release (and versionName in android/app/build.gradle)
export const CONTACT = 'https://fmr.lu';
// Where the source code is published (GPL-3.0): shown on the About screen and in the Terms of use. Change it if the
// repository moves; a fork must point it at its own repository.
export const SOURCE_URL = 'https://github.com/jonnyHM/kuck';
// How the app names itself to the services it asks: what it is, that it is free and open source, and where its code is.
// net.js adds the contact address after the opening bracket.
export const APP = `Kuck/${VERSION} (free open-source train window app, GPL-3.0; ${SOURCE_URL}; com.jhm.kuck)`;
export const REFERER = 'https://localhost/'; // the page address inside the Capacitor app
export const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.osm.jp/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];
export const TRANSITOUS = 'https://api.transitous.org/api/v5/plan'; // trains, their track and stops (MOTIS, community-run)
export const QLEVER_OSM = 'https://qlever.dev/api/osm-planet'; // rivers, tunnels, bridges when the Overpass servers do not answer
export const WDQS = 'https://query.wikidata.org/sparql'; // sights, towns, stations
export const PHOTON = 'https://photon.komoot.io';
export const NOMINATIM = 'https://nominatim.openstreetmap.org/search';
export const DEM_URL = (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
// Land cover (woods, houses) beside the track: ESA WorldCover 2021, CC BY 4.0, tiles served by VITO's Terrascope.
export const COVER_URL = (z, x, y) =>
  `https://mapproxy.terrascope.be/mapproxy/wmts/esa-worldcover-map-10m-2021-v2_map/webmercator/${z}/${x}/${y}.png`;
export const COVER_Z = 12; // ~25 m per pixel at 50°N
// Woods on the sight line of the chosen sights (trees() in plan.js). OFF: on 23 saved real routes it took away 49 % of
// the sights it judged in its first form and 19 % in its strictest, castles in plain view above the line among them;
// on the one route ridden with the app, 42 of 44 sights were seen. The map's "tree cover" and the 100 m terrain grid
// are too coarse for a verdict. See tests/treelab.mjs.
export const TREE_LINES = false;
export const DEM_Z = 10; // ~100 m per pixel at 50°N
export const STEP = 50; // metres between route samples
export const LANGS = ['en', 'de', 'fr', 'it', 'pt', 'lb'];
