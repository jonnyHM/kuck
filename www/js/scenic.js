// Kuck · scenic lines · A hand-picked list of railway lines known for their views, to plan with one tap.
// Each: its country (c, ISO code; for a line across a border the country it is known for), the line's name (n, if it
// has one) and its stations in order (name, lat, lon; from OpenStreetMap). A middle station pins the line where two
// tracks lead to the same end (both banks of the Rhine).
import { dist } from './geo.js';
const s = (name, lat, lon) => ({ name, sub: '', lat, lon, station: true });
export const SCENIC = [
  { c: 'LU', n: 'Éislek', st: [s('Luxembourg', 49.59997, 6.13425), s('Troisvierges', 50.11935, 5.99101)] },
  {
    c: 'DE',
    n: 'Mosel',
    st: [s('Koblenz Hbf', 50.35082, 7.58926), s('Cochem (Mosel)', 50.1532, 7.16694), s('Trier Hbf', 49.75697, 6.652)],
  },
  {
    c: 'DE',
    n: 'Rhein',
    st: [
      s('Koblenz Hbf', 50.35082, 7.58926),
      s('Oberwesel', 50.10414, 7.73188),
      s('Mainz Hauptbahnhof', 50.00111, 8.25872),
    ],
  },
  { c: 'DE', n: 'Schwarzwald', st: [s('Offenburg', 48.47652, 7.94654), s('Konstanz', 47.65887, 9.17722)] },
  {
    c: 'DE',
    n: 'Höllental',
    st: [s('Freiburg (Breisgau) Hauptbahnhof', 47.99773, 7.84129), s('Donaueschingen', 47.94797, 8.49876)],
  },
  { c: 'DE', n: 'Bodensee', st: [s('Radolfzell', 47.73619, 8.96891), s('Lindau-Insel', 47.5442, 9.68083)] },
  { c: 'DE', n: 'Elbe', st: [s('Dresden Hbf', 51.04025, 13.73208), s('Bad Schandau', 50.91892, 14.13893)] },
  { c: 'DE', n: 'Elstertal', st: [s('Gera Hauptbahnhof', 50.88332, 12.07724), s('Weischlitz', 50.44864, 12.06078)] },
  { c: 'DE', n: 'Waldbahn', st: [s('Plattling', 48.77948, 12.86402), s('Bayerisch Eisenstein', 49.12143, 13.20887)] },
  { c: 'DE', n: 'Brocken', st: [s('Drei Annen Hohne', 51.77037, 10.72712), s('Brocken', 51.79955, 10.6185)] },
  { c: 'CH', n: 'Bernina', st: [s('Chur', 46.85356, 9.52965), s('Tirano RhB', 46.21574, 10.16661)] },
  { c: 'CH', n: 'Glacier Express', st: [s('Zermatt', 46.02457, 7.74813), s('St. Moritz', 46.49802, 9.84594)] },
  { c: 'CH', n: 'Golden Pass', st: [s('Luzern', 47.05024, 8.3103), s('Montreux', 46.43586, 6.91037)] },
  { c: 'CH', n: 'Centovalli', st: [s('Locarno', 46.17232, 8.80135), s('Domodossola', 46.11542, 8.2964)] },
  { c: 'CH', n: '', st: [s('Interlaken Ost', 46.69045, 7.869), s('Lauterbrunnen', 46.59898, 7.90746)] },
  { c: 'AT', n: 'Semmering', st: [s('Gloggnitz', 47.67769, 15.9472), s('Mürzzuschlag', 47.60791, 15.67725)] },
  { c: 'FR', n: 'Cévennes', st: [s('Clermont-Ferrand', 45.77859, 3.10093), s('Nîmes Centre', 43.83237, 4.36625)] },
  {
    c: 'FR',
    n: 'Train Jaune',
    st: [s('Villefranche - Vernet-les-Bains', 42.59173, 2.37032), s('Latour-de-Carol - Enveitg', 42.45904, 1.90449)],
  },
  { c: 'IT', n: 'Cinque Terre', st: [s('La Spezia Centrale', 44.11156, 9.81358), s('Levanto', 44.17419, 9.61607)] },
  { c: 'ES', n: '', st: [s('Jaca', 42.57773, -0.53846), s('Canfranc', 42.75112, -0.51311)] },
  {
    c: 'ES',
    n: '',
    st: [s('Málaga María Zambrano', 36.71162, -4.43236), s('El Chorro-Caminito del Rey', 36.90707, -4.75913)],
  },
  { c: 'PT', n: 'Douro', st: [s('Porto - Campanhã', 41.14919, -8.58471), s('Pocinho', 41.13029, -7.12349)] },
  { c: 'CZ', n: '', st: [s('Praha hlavní nádraží', 50.08296, 14.43609), s('Děčín hlavní nádraží', 50.77348, 14.2013)] },
  { c: 'SK', n: '', st: [s('Banská Bystrica', 48.73495, 19.16388), s('Margecany', 48.89515, 21.01179)] },
  { c: 'SI', n: '', st: [s('Nova Gorica', 45.95523, 13.63528), s('Jesenice', 46.43618, 14.05482)] },
  { c: 'HR', n: '', st: [s('Zagreb Glavni kolodvor', 45.80445, 15.97883), s('Split', 43.50482, 16.44304)] },
  { c: 'BA', n: 'Neretva', st: [s('Sarajevo', 43.86046, 18.39895), s('Mostar', 43.349, 17.81388)] },
  { c: 'RS', n: '', st: [s('Beograd Centar', 44.79363, 20.45313), s('Bar', 42.08739, 19.10523)] },
  { c: 'RO', n: '', st: [s('Vatra Dornei', 47.35235, 25.35796), s('Bistrița Nord', 47.13265, 24.48387)] },
  { c: 'BG', n: 'Rhodope', st: [s('Septemvri', 42.20409, 24.13173), s('Dobrinishte', 41.82518, 23.56214)] },
  { c: 'GB', n: 'Settle–Carlisle', st: [s('Settle', 54.06696, -2.28083), s('Carlisle', 54.89026, -2.93305)] },
  { c: 'GB', n: 'West Highland Line', st: [s('Fort William', 56.82056, -5.10531), s('Mallaig', 57.00554, -5.83023)] },
  {
    c: 'GB',
    n: 'Ffestiniog',
    st: [s('Blaenau Ffestiniog', 52.99459, -3.93792), s('Porthmadog Harbour', 52.92401, -4.12667)],
  },
  { c: 'IE', n: '', st: [s('Rosslare Europort', 52.25119, -6.33754), s('Dublin Connolly', 53.35272, -6.24714)] },
  { c: 'NO', n: 'Bergensbanen', st: [s('Oslo S', 59.91103, 10.75314), s('Bergen', 60.39028, 5.3334)] },
  { c: 'NO', n: 'Flåmsbana', st: [s('Myrdal', 60.73517, 7.12283), s('Flåm', 60.86295, 7.11318)] },
  { c: 'NO', n: 'Rauma', st: [s('Dombås', 62.06882, 9.12555), s('Åndalsnes', 62.56739, 7.69078)] },
  { c: 'FR', n: '', st: [s('Cannes', 43.55416, 7.01995), s('Menton', 43.7747, 7.49312)] },
  { c: 'MA', n: '', st: [s('Tanger Ville', 35.77004, -5.78535), s('Marrakech', 31.63043, -8.01767)] },
  { c: 'LK', n: '', st: [s('Kandy', 7.28941, 80.63225), s('Ella', 6.87615, 81.04749)] },
  {
    c: 'IN',
    n: 'Darjeeling Himalayan Railway',
    st: [s('New Jalpaiguri Junction', 26.68286, 88.44248), s('Darjeeling', 27.03802, 88.26316)],
  },
  { c: 'NZ', n: 'TranzAlpine', st: [s('Christchurch', -43.53992, 172.60785), s('Greymouth', -42.44826, 171.21465)] },
  { c: 'MX', n: 'El Chepe', st: [s('Creel', 27.75455, -107.63472), s('Los Mochis', 25.76117, -108.96725)] },
  { c: 'BR', n: 'Serra Verde Express', st: [s('Curitiba', -25.43743, -49.25627), s('Morretes', -25.47966, -48.83376)] },
  { c: 'PE', n: 'Titicaca', st: [s('Puno', -15.83572, -70.02638), s('Wanchaq (Cusco)', -13.52544, -71.97116)] },
  { c: 'AT', n: 'Arlbergbahn', st: [s('Innsbruck Hbf', 47.2633, 11.40102), s('Bludenz', 47.15472, 9.81489)] },
  { c: 'AT', n: 'Brennerbahn', st: [s('Innsbruck Hbf', 47.2633, 11.40102), s('Bolzano/Bozen', 46.49643, 11.3588)] },
  {
    c: 'AT',
    n: 'Karwendelbahn',
    st: [s('Innsbruck Hbf', 47.2633, 11.40102), s('Garmisch-Partenkirchen', 47.49154, 11.09702)],
  },
  { c: 'AT', n: 'Tauernbahn', st: [s('Salzburg Hbf', 47.81306, 13.04585), s('Villach Hbf', 46.61862, 13.84844)] },
  {
    c: 'AT',
    n: 'Salzkammergutbahn',
    st: [s('Stainach-Irdning', 47.52922, 14.10713), s('Schärding', 48.46381, 13.44246)],
  },
  { c: 'AT', n: 'Mariazellerbahn', st: [s('St. Pölten Hbf', 48.20828, 15.62468), s('Mariazell', 47.78311, 15.30747)] },
  { c: 'CH', n: '', st: [s('Interlaken Ost', 46.69045, 7.869), s('Luzern', 47.05024, 8.3103)] },
  { c: 'CH', n: '', st: [s('Andermatt', 46.63684, 8.59333), s('Brig', 46.31932, 7.98826)] },
  { c: 'CH', n: '', st: [s('Lausanne', 46.517, 6.62917), s('Fribourg/Freiburg', 46.80296, 7.15102)] },
  { c: 'CH', n: '', st: [s('Thun', 46.75494, 7.62962), s('Interlaken Ost', 46.69045, 7.869)] },
  { c: 'CH', n: 'Rigi', st: [s('Arth-Goldau', 47.04913, 8.54965), s('Rigi Kulm', 47.05519, 8.48518)] },
  { c: 'CH', n: '', st: [s('Zürich HB', 47.3781, 8.53936), s('Chur', 46.85356, 9.52965)] },
  { c: 'CH', n: '', st: [s('Zürich HB', 47.3781, 8.53936), s('Schaffhausen', 47.69811, 8.63268)] },
  { c: 'CH', n: '', st: [s('Visp', 46.29402, 7.88149), s('Zermatt', 46.02457, 7.74813)] },
  { c: 'CH', n: '', st: [s('Lausanne', 46.517, 6.62917), s('Visp', 46.29402, 7.88149)] },
  {
    c: 'FR',
    n: 'Mont-Blanc Express',
    st: [s('Saint-Gervais-les-Bains-Le Fayet', 45.90657, 6.70146), s('Martigny', 46.1058, 7.07913)],
  },
  { c: 'FR', n: 'Train des Merveilles', st: [s('Nice-Ville', 43.70475, 7.2616), s('Tende', 44.09, 7.59408)] },
  {
    c: 'FR',
    n: 'Côte Bleue',
    st: [s('Marseille-Saint-Charles', 43.30323, 5.38164), s('Martigues', 43.39294, 5.02563)],
  },
  {
    c: 'FR',
    n: 'Transpyrénéen',
    st: [s('Toulouse-Matabiau', 43.61143, 1.45421), s('Latour-de-Carol - Enveitg', 42.45904, 1.90449)],
  },
  { c: 'FR', n: 'Tire-Bouchon', st: [s('Auray', 47.68043, -3.00124), s('Quiberon', 47.48548, -3.11824)] },
  { c: 'FR', n: 'Loire', st: [s('Orléans', 47.9078, 1.90466), s('Saumur', 47.269, -0.07148)] },
  { c: 'FR', n: '', st: [s('Guingamp', 48.55549, -3.14334), s('Paimpol', 48.77691, -3.04608)] },
  { c: 'FR', n: '', st: [s('Strasbourg', 48.58529, 7.73392), s('Saint-Dié-des-Vosges', 48.28182, 6.94812)] },
  { c: 'FR', n: '', st: [s('Limoges-Bénédictins', 45.83614, 1.26744), s('Ussel', 45.55735, 2.31434)] },
  { c: 'FR', n: 'Corse', st: [s('Ajaccio', 41.92739, 8.73913), s('Bastia', 42.70202, 9.44756)] },
  { c: 'GB', n: 'Far North Line', st: [s('Inverness', 57.48023, -4.22271), s('Thurso', 58.58974, -3.52787)] },
  { c: 'GB', n: 'Kyle Line', st: [s('Inverness', 57.48023, -4.22271), s('Kyle of Lochalsh', 57.28021, -5.71387)] },
  {
    c: 'GB',
    n: 'Hope Valley',
    st: [s('Manchester Piccadilly', 53.47722, -2.23014), s('Sheffield', 53.37837, -1.46214)],
  },
  { c: 'GB', n: 'Esk Valley', st: [s('Middlesbrough', 54.57915, -1.23451), s('Whitby', 54.48479, -0.61521)] },
  {
    c: 'GB',
    n: 'North Yorkshire Moors Railway',
    st: [s('Pickering', 54.24727, -0.77845), s('Whitby', 54.48479, -0.61521)],
  },
  { c: 'GB', n: 'Tarka Line', st: [s('Exeter St Davids', 50.72923, -3.54328), s('Barnstaple', 51.07402, -4.0635)] },
  { c: 'GB', n: 'Atlantic Coast Line', st: [s('Par', 50.35597, -4.70446), s('Newquay', 50.41444, -5.07513)] },
  { c: 'GB', n: 'St Ives Bay Line', st: [s('St Erth', 50.17057, -5.44392), s('St Ives', 50.20885, -5.47777)] },
  { c: 'GB', n: 'Looe Valley Line', st: [s('Liskeard', 50.44722, -4.47002), s('Looe', 50.35956, -4.45629)] },
  { c: 'GB', n: 'Tamar Valley Line', st: [s('Plymouth', 50.37764, -4.14303), s('Gunnislake', 50.51662, -4.21955)] },
  { c: 'GB', n: 'Cambrian Line', st: [s('Machynlleth', 52.59518, -3.85481), s('Pwllheli', 52.88792, -4.41692)] },
  { c: 'GB', n: 'Heart of Wales Line', st: [s('Shrewsbury', 52.71185, -2.7494), s('Swansea', 51.62543, -3.94118)] },
  { c: 'GB', n: 'Bittern Line', st: [s('Norwich', 52.62678, 1.30679), s('Sheringham', 52.9414, 1.21091)] },
  { c: 'GB', n: '', st: [s('Belfast Grand Central', 54.59515, -5.93973), s('Derry~Londonderry', 54.99309, -7.31282)] },
  {
    c: 'GB',
    n: 'Severn Valley Railway',
    st: [s('Kidderminster', 52.3836, -2.23998), s('Bridgnorth', 52.53053, -2.42076)],
  },
  {
    c: 'GB',
    n: 'West Somerset Railway',
    st: [s('Bishops Lydeard', 51.05357, -3.19368), s('Minehead', 51.20629, -3.46783)],
  },
  {
    c: 'US',
    n: 'Pacific Surfliner',
    st: [s('San Diego', 32.71696, -117.17007), s('San Luis Obispo', 35.27632, -120.65468)],
  },
  { c: 'US', n: 'Amtrak Cascades', st: [s('Seattle', 47.5978, -122.32961), s('Vancouver', 49.27373, -123.0979)] },
  {
    c: 'US',
    n: 'California Zephyr',
    st: [s('Denver', 39.75363, -105.00075), s('Glenwood Springs', 39.54802, -107.32317)],
  },
  { c: 'US', n: 'California Zephyr', st: [s('Sacramento', 38.58507, -121.50099), s('Reno', 39.52868, -119.8118)] },
  { c: 'US', n: 'Adirondack', st: [s('New York', 40.75024, -73.99281), s('Montréal', 45.50028, -73.56716)] },
  { c: 'US', n: 'Mardi Gras Service', st: [s('New Orleans', 29.9455, -90.07839), s('Mobile', 30.69023, -88.03827)] },
  { c: 'JP', n: 'Sagano', st: [s('Torokko Saga', 35.01859, 135.68071), s('Torokko Kameoka', 35.01311, 135.60683)] },
  { c: 'JP', n: 'Gonō Line', st: [s('Aomori', 40.82992, 140.73414), s('Akita', 39.71688, 140.12967)] },
  { c: 'JP', n: 'Kitakami Line', st: [s('Kitakami', 39.28182, 141.12172), s('Yokote', 39.31034, 140.56049)] },
  { c: 'JP', n: 'Tadami Line', st: [s('Aizu-Wakamatsu', 37.50856, 139.93013), s('Koide', 37.23329, 138.95349)] },
  { c: 'JP', n: 'Senmō Main Line', st: [s('Kushiro', 42.99068, 144.38204), s('Abashiri', 44.01994, 144.25411)] },
  { c: 'JP', n: 'Hanasaki Line', st: [s('Kushiro', 42.99068, 144.38204), s('Nemuro', 43.32682, 145.58282)] },
  { c: 'JP', n: 'Furano Line', st: [s('Asahikawa', 43.76275, 142.35793), s('Furano', 43.3469, 142.39166)] },
  { c: 'JP', n: 'Hakodate Main Line', st: [s('Sapporo', 43.06864, 141.35092), s('Hakodate', 41.77434, 140.72625)] },
  { c: 'NO', n: 'Ofotbanen', st: [s('Narvik', 68.44155, 17.44111), s('Bjørnfjell', 68.43229, 18.07115)] },
  { c: 'DK', n: 'Kystbanen', st: [s('København H', 55.67245, 12.56537), s('Helsingør', 56.03289, 12.61318)] },
  {
    c: 'ES',
    n: 'Tren dels Llacs',
    st: [s('Lleida Pirineus', 41.62073, 0.63304), s('La Pobla de Segur', 42.24, 0.96616)],
  },
  { c: 'ES', n: '', st: [s('Algeciras', 36.12664, -5.45018), s('Ronda', 36.74859, -5.16196)] },
  { c: 'ES', n: 'Cremallera de Núria', st: [s('Ribes de Freser', 42.29919, 2.16546), s('Núria', 42.39727, 2.15487)] },
  { c: 'ES', n: '', st: [s('Madrid-Príncipe Pío', 40.4216, -3.71903), s('El Escorial', 40.58526, -4.13232)] },
  { c: 'IT', n: '', st: [s('Verona Porta Nuova', 45.42918, 10.98237), s('Bolzano/Bozen', 46.49643, 11.3588)] },
  { c: 'IT', n: 'Circumetnea', st: [s('Catania Borgo', 37.52176, 15.08468), s('Riposto', 37.72672, 15.20452)] },
  { c: 'DE', n: 'Marschbahn', st: [s('Niebüll', 54.78928, 8.83467), s('Westerland (Sylt)', 54.90592, 8.31304)] },
  { c: 'DE', n: 'Waldbahn', st: [s('Zwiesel (Bay)', 49.02095, 13.22628), s('Grafenau', 48.85613, 13.39351)] },
  { c: 'DE', n: 'Waldbahn', st: [s('Zwiesel (Bay)', 49.02095, 13.22628), s('Bodenmais', 49.07044, 13.10082)] },
  { c: 'DE', n: 'Waldbahn', st: [s('Gotteszell', 48.9582, 12.98349), s('Viechtach', 49.07829, 12.89025)] },
  { c: 'DE', n: '', st: [s('Berlin Hbf', 52.52464, 13.36986), s('København H', 55.67245, 12.56537)] },
  { c: 'DK', n: 'Øresund', st: [s('København H', 55.67245, 12.56537), s('Malmö C', 55.60914, 13.00066)] },
  {
    c: 'CZ',
    n: '',
    st: [s('Praha hlavní nádraží', 50.08296, 14.43609), s('Bratislava hlavná stanica', 48.15903, 17.10647)],
  },
  { c: 'IT', n: '', st: [s('Pisa Centrale', 43.70846, 10.39834), s('Nice-Ville', 43.70475, 7.2616)] },
  {
    c: 'IT',
    n: '',
    st: [s('Venezia Santa Lucia', 45.44108, 12.32103), s('Firenze Santa Maria Novella', 43.77757, 11.24742)],
  },
  { c: 'IT', n: '', st: [s('Milano Centrale', 45.48588, 9.20426), s('Bolzano/Bozen', 46.49643, 11.3588)] },
  {
    c: 'ES',
    n: 'Cremallera de Montserrat',
    st: [s('Monistrol de Montserrat', 41.60912, 1.85031), s('Montserrat', 41.59244, 1.83667)],
  },
  {
    c: 'AT',
    n: '',
    st: [
      s('Salzburg Hbf', 47.81306, 13.04585),
      s('Bischofshofen', 47.4179, 13.21995),
      s('Innsbruck Hbf', 47.2633, 11.40102),
    ],
  },
  { c: 'GB', n: '', st: [s('York', 53.9577, -1.09373), s('Scarborough', 54.27977, -0.40527)] },
  {
    c: 'GB',
    n: 'West Highland Line',
    st: [
      s('Glasgow Queen Street', 55.86256, -4.25112),
      s('Fort William', 56.82056, -5.10531),
      s('Mallaig', 57.00591, -5.82957),
    ],
  },
  { c: 'GB', n: '', st: [s('Lancaster', 54.04884, -2.8078), s('Carlisle', 54.89026, -2.93305)] },
  {
    c: 'GB',
    n: '',
    st: [s('Birmingham Moor Street', 52.47894, -1.89195), s('Stratford-upon-Avon', 52.19494, -1.7163)],
  },
  {
    c: 'GB',
    n: 'Keighley & Worth Valley Railway',
    st: [s('Keighley', 53.86793, -1.90136), s('Oxenhope', 53.81492, -1.95248)],
  },
  {
    c: 'GB',
    n: 'Embsay & Bolton Abbey Railway',
    st: [s('Embsay', 53.97537, -1.99118), s('Bolton Abbey', 53.97616, -1.90874)],
  },
  { c: 'GB', n: 'Bluebell Railway', st: [s('Sheffield Park', 50.99558, -0.00123), s('Kingscote', 51.10312, -0.04856)] },
  { c: 'GB', n: 'Maritime Line', st: [s('Truro', 50.26399, -5.0642), s('Falmouth Docks', 50.15083, -5.05561)] },
  { c: 'GB', n: '', st: [s('Newbury', 51.39753, -1.32275), s('Pewsey', 51.34223, -1.77069)] },
  {
    c: 'GB',
    n: 'Marshlink Line',
    st: [s('Ashford International', 51.14338, 0.87523), s('Hastings', 50.85795, 0.57696)],
  },
  {
    c: 'GB',
    n: 'Welsh Highland Railway',
    st: [s('Caernarfon', 53.13753, -4.27196), s('Porthmadog Harbour', 52.92401, -4.12667)],
  },
  { c: 'GB', n: 'Talyllyn Railway', st: [s('Tywyn Wharf', 52.58362, -4.08882), s('Nant Gwernol', 52.64188, -3.95085)] },
  { c: 'GB', n: 'Bure Valley Railway', st: [s('Aylsham', 52.79106, 1.25542), s('Wroxham', 52.71554, 1.40808)] },
  { c: 'GB', n: 'North Norfolk Railway', st: [s('Sheringham', 52.9414, 1.21091), s('Holt', 52.91419, 1.11351)] },
  { c: 'JP', n: 'Tōkaidō Shinkansen', st: [s('Tokyo', 35.68125, 139.76671), s('Shin-Ōsaka', 34.73354, 135.50019)] },
  { c: 'JP', n: "San'in Main Line", st: [s('Kyoto', 34.98535, 135.75877), s('Shimonoseki', 33.94939, 130.92179)] },
  {
    c: 'JP',
    n: 'Ōigawa Railway',
    st: [s('Shin-Kanaya', 34.82571, 138.13777), s('Kawane-Onsen-Sasamado', 34.96226, 138.08624)],
  },
  { c: 'LK', n: '', st: [s('Colombo Fort', 6.93373, 79.85008), s('Badulla', 6.9801, 81.05972)] },
  { c: 'EG', n: '', st: [s('Cairo (Ramses)', 30.06177, 31.24655), s('Luxor', 25.69654, 32.64497)] },
  { c: 'IN', n: 'Kalka–Shimla Railway', st: [s('Kalka', 30.83923, 76.93156), s('Shimla', 31.10247, 77.16006)] },
  {
    c: 'IN',
    n: 'Nilgiri Mountain Railway',
    st: [s('Mettupalayam', 11.29905, 76.93547), s('Udhagamandalam (Ooty)', 11.40518, 76.69635)],
  },
  { c: 'IN', n: 'Konkan Railway', st: [s('Mumbai CSMT', 18.94083, 72.83186), s('Madgaon', 15.26733, 73.97034)] },
  { c: 'IN', n: 'Araku Valley', st: [s('Visakhapatnam', 17.72143, 83.29062), s('Araku', 18.33292, 82.86526)] },
  { c: 'AU', n: 'Kuranda Scenic Railway', st: [s('Cairns', -16.92567, 145.77126), s('Kuranda', -16.81848, 145.63909)] },
  { c: 'AU', n: 'Puffing Billy', st: [s('Belgrave', -37.90901, 145.35525), s('Gembrook', -37.95022, 145.54844)] },
  { c: 'CA', n: '', st: [s('Sudbury', 46.48749, -80.99215), s('White River', 48.58944, -85.28241)] },
  { c: 'GR', n: 'Odontotos', st: [s('Diakopto', 38.19187, 22.19772), s('Kalavryta', 38.0336, 22.11007)] },
  { c: 'VN', n: 'Hải Vân Pass', st: [s('Huế', 16.45645, 107.57805), s('Đà Nẵng', 16.07157, 108.2093)] },
  {
    c: 'PE',
    n: '',
    st: [s('Poroy (Cusco)', -13.49471, -72.0425), s('Machu Picchu (Aguas Calientes)', -13.15585, -72.52397)],
  },
  {
    c: 'US',
    n: 'White Pass & Yukon Route',
    st: [s('Skagway', 59.45316, -135.31829), s('Bennett', 59.84516, -134.99536)],
  },
  { c: 'CH', n: 'Gornergrat Bahn', st: [s('Zermatt', 46.02457, 7.74813), s('Gornergrat', 45.98324, 7.78219)] },
  { c: 'CH', n: 'Jungfraubahn', st: [s('Kleine Scheidegg', 46.5851, 7.9609), s('Jungfraujoch', 46.5475, 7.98271)] },
  { c: 'TW', n: 'Alishan Forest Railway', st: [s('Chiayi', 23.4799, 120.44158), s('Alishan', 23.51, 120.80434)] },
  { c: 'TW', n: 'East Coast', st: [s('Hualien', 23.99264, 121.60095), s('Taitung', 22.79346, 121.12243)] },
  { c: 'KR', n: '', st: [s('Seoul', 37.55389, 126.96988), s('Busan', 35.11555, 129.04259)] },
  { c: 'ID', n: 'Argo Wilis', st: [s('Bandung', -6.91426, 107.60212), s('Surabaya Gubeng', -7.26532, 112.75221)] },
  { c: 'PL', n: '', st: [s('Reda', 54.59495, 18.35326), s('Hel', 54.61104, 18.80088)] },
  { c: 'PL', n: '', st: [s('Kłodzko Główne', 50.45133, 16.65677), s('Wałbrzych Główny', 50.74339, 16.28069)] },
  { c: 'PL', n: '', st: [s('Tarnów', 50.00529, 20.97512), s('Muszyna', 49.34565, 20.89335)] },
  { c: 'PL', n: '', st: [s('Kraków Główny', 50.06842, 19.94789), s('Zakopane', 49.30077, 19.96304)] },
  { c: 'PL', n: '', st: [s('Jelenia Góra', 50.90259, 15.75599), s('Wałbrzych Główny', 50.74339, 16.28069)] },
  { c: 'PL', n: '', st: [s('Olsztyn Główny', 53.78574, 20.49767), s('Ełk', 53.82435, 22.36305)] },
  {
    c: 'SK',
    n: 'Tatranské elektrické železnice',
    st: [s('Poprad-Tatry', 49.06009, 20.29494), s('Štrbské Pleso', 49.11828, 20.06358)],
  },
  { c: 'CZ', n: '', st: [s('Karlovy Vary', 50.23546, 12.86672), s('Mariánské Lázně', 49.95694, 12.69452)] },
  { c: 'TH', n: 'Death Railway', st: [s('Thonburi', 13.7607, 100.47877), s('Nam Tok', 14.23213, 99.06786)] },
  { c: 'TR', n: '', st: [s('İzmir Basmane', 38.42245, 27.1439), s('Isparta', 37.77192, 30.56305)] },
  { c: 'CL', n: '', st: [s('Talca', -35.42978, -71.6496), s('Constitución', -35.33611, -72.4042)] },
  { c: 'NO', n: 'Meråkerbanen', st: [s('Trondheim S', 63.4366, 10.39996), s('Storlien', 63.31626, 12.09989)] },
  { c: 'NO', n: 'Dovrebanen', st: [s('Oslo S', 59.91103, 10.75314), s('Trondheim S', 63.4366, 10.39996)] },
  { c: 'NO', n: 'Nordlandsbanen', st: [s('Trondheim S', 63.4366, 10.39996), s('Bodø', 67.28632, 14.39082)] },
  { c: 'NO', n: 'Sørlandsbanen', st: [s('Oslo S', 59.91103, 10.75314), s('Stavanger', 58.96658, 5.73222)] },
  { c: 'SE', n: 'Malmbanan', st: [s('Kiruna', 67.86772, 20.19999), s('Narvik', 68.44155, 17.44111)] },
  { c: 'FR', n: '', st: [s('Marseille-Saint-Charles', 43.30323, 5.38164), s('Nice-Ville', 43.70475, 7.2616)] },
  { c: 'AT', n: 'Transalpin', st: [s('Zürich HB', 47.3781, 8.53936), s('Graz Hbf', 47.0724, 15.41652)] },
  { c: 'HU', n: '', st: [s('Budapest-Déli', 47.49948, 19.02488), s('Ljubljana', 46.05811, 14.51007)] },
  { c: 'ZA', n: '', st: [s('Cape Town', -33.92242, 18.42635), s("Simon's Town", -34.18682, 18.42551)] },
  { c: 'UZ', n: '', st: [s('Urgench', 41.5365, 60.63215), s('Bukhara', 39.72249, 64.54841)] },
  { c: 'MY', n: '', st: [s('Butterworth', 5.39336, 100.36657), s('Kuala Lumpur Sentral', 3.13431, 101.68637)] },
  {
    c: 'US',
    n: 'Durango & Silverton Narrow Gauge Railroad',
    st: [s('Durango', 37.26905, -107.88249), s('Silverton', 37.81063, -107.66308)],
  },
  {
    c: 'US',
    n: 'Cumbres & Toltec Scenic Railroad',
    st: [s('Chama', 36.90239, -106.57873), s('Antonito', 37.07008, -106.0121)],
  },
  {
    c: 'DE',
    n: 'Bayerische Zugspitzbahn',
    st: [s('Garmisch-Partenkirchen', 47.49154, 11.09702), s('Zugspitzplatt', 47.41347, 10.97999)],
  },
  { c: 'DE', n: 'Rasender Roland', st: [s('Putbus', 54.35681, 13.48099), s('Göhren', 54.34589, 13.73799)] },
  { c: 'DE', n: '', st: [s('München Hbf', 48.14073, 11.55694), s('Füssen', 47.57073, 10.69673)] },
  { c: 'DE', n: 'Dreiseenbahn', st: [s('Titisee', 47.90335, 8.15557), s('Seebrugg', 47.80332, 8.19134)] },
  { c: 'DE', n: '', st: [s('Ulm Hbf', 48.39942, 9.9826), s('Tuttlingen', 47.98045, 8.79913)] },
  { c: 'DE', n: 'Lahntalbahn', st: [s('Koblenz Hbf', 50.35082, 7.58926), s('Gießen', 50.57987, 8.66221)] },
  { c: 'ES', n: '', st: [s('Bilbao-Concordia', 43.25991, -2.9265), s('Santander', 43.45865, -3.81123)] },
  { c: 'ES', n: '', st: [s('Santander', 43.45865, -3.81123), s('Oviedo', 43.36636, -5.85487)] },
  { c: 'ES', n: '', st: [s('Oviedo', 43.36636, -5.85487), s('Ferrol', 43.48805, -8.23101)] },
  { c: 'ES', n: 'Tren de la Fresa', st: [s('Madrid-Atocha', 40.40697, -3.6886), s('Aranjuez', 40.03483, -3.61825)] },
  { c: 'JP', n: 'Kurobe Gorge Railway', st: [s('Unazuki', 36.81542, 137.58519), s('Keyakidaira', 36.6967, 137.65814)] },
  { c: 'JP', n: 'Hakone Tozan Line', st: [s('Hakone-Yumoto', 35.23337, 139.10366), s('Gōra', 35.25085, 139.04826)] },
  { c: 'GB', n: '', st: [s('Glasgow Queen Street', 55.86256, -4.25112), s('Oban', 56.41221, -5.47458)] },
  { c: 'GB', n: '', st: [s('Edinburgh Waverley', 55.9519, -3.19042), s('Inverness', 57.48023, -4.22271)] },
  { c: 'GB', n: 'Borders Railway', st: [s('Edinburgh Waverley', 55.9519, -3.19042), s('Tweedbank', 55.60586, -2.759)] },
  { c: 'CA', n: 'Sea to Sky', st: [s('North Vancouver', 49.31555, -123.11406), s('Whistler', 50.09587, -122.99706)] },
  {
    c: 'IT',
    n: 'Ferrovia delle Meraviglie',
    st: [s('Torino Porta Nuova', 45.0612, 7.6778), s('Imperia', 43.89721, 8.03116)],
  },
  { c: 'IT', n: 'Trenino Verde', st: [s('Arbatax', 39.93816, 9.70735), s('Lanusei', 39.87663, 9.54812)] },
  {
    c: 'IT',
    n: 'Ferrovia Genova–Casella',
    st: [s('Genova Piazza Manin', 44.41467, 8.94868), s('Casella', 44.53437, 8.99572)],
  },
  { c: 'BR', n: 'Trem da Vale', st: [s('Ouro Preto', -20.39085, -43.50692), s('Mariana', -20.37335, -43.41681)] },
  { c: 'AR', n: 'La Trochita', st: [s('Esquel', -42.90379, -71.31807), s('Nahuel Pan', -42.9577, -71.17598)] },
];
// Tourist and heritage trains (not ordinary timetabled services): they often run on few days. Kuck's own sorting by
// the kind of operation, named by the line's ends.
const TOURIST = new Set([
  'Drei Annen Hohne>Brocken',
  'Zermatt>St. Moritz',
  'Blaenau Ffestiniog>Porthmadog Harbour',
  'New Jalpaiguri Junction>Darjeeling',
  'Curitiba>Morretes',
  'Puno>Wanchaq (Cusco)',
  'Pickering>Whitby',
  'Kidderminster>Bridgnorth',
  'Bishops Lydeard>Minehead',
  'Torokko Saga>Torokko Kameoka',
  'Lleida Pirineus>La Pobla de Segur',
  'Keighley>Oxenhope',
  'Embsay>Bolton Abbey',
  'Sheffield Park>Kingscote',
  'Caernarfon>Porthmadog Harbour',
  'Tywyn Wharf>Nant Gwernol',
  'Aylsham>Wroxham',
  'Sheringham>Holt',
  'Mettupalayam>Udhagamandalam (Ooty)',
  'Cairns>Kuranda',
  'Belgrave>Gembrook',
  'Poroy (Cusco)>Machu Picchu (Aguas Calientes)',
  'Skagway>Bennett',
  'Chiayi>Alishan',
  'Durango>Silverton',
  'Chama>Antonito',
  'Putbus>Göhren',
  'Madrid-Atocha>Aranjuez',
  'Unazuki>Keyakidaira',
  'North Vancouver>Whistler',
  'Arbatax>Lanusei',
  'Ouro Preto>Mariana',
  'Esquel>Nahuel Pan',
]);
// Lines that run only part of the year, where a published source says so (Kurobe: late April to November; Durango &
// Silverton: spring to autumn; Cumbres & Toltec: late spring to mid-autumn; Trenino Verde: summer only).
const SEASONAL = new Set(['Unazuki>Keyakidaira', 'Durango>Silverton', 'Chama>Antonito', 'Arbatax>Lanusei']);
const ends = l => l.st[0].name + '>' + l.st.at(-1).name;
export const lineTourist = l => TOURIST.has(ends(l));
export const lineSeasonal = l => SEASONAL.has(ends(l));
// the continent of each country in the list (for the filter)
const CONT = {
  EU: 'AT BA BE BG CH CZ DE DK ES FI FR GB GR HR HU IE IT LU ME MK NL NO PL PT RO RS SE SI SK',
  AS: 'ID IN JP KR LK MY TH TR TW UZ VN',
  NA: 'CA MX US',
  SA: 'AR BR CL CO PE',
  AF: 'EG KE MA ZA',
  OC: 'AU NZ',
};
export const continentOf = c => Object.keys(CONT).find(k => CONT[k].split(' ').includes(c)) || '';
export const CONTS = Object.keys(CONT).filter(k => SCENIC.some(l => continentOf(l.c) === k));
// a line's length as the crow flies from station to station, in km (the track itself is longer)
export const lineKm = l =>
  l.st.slice(1).reduce((a, x, j) => a + dist([l.st[j].lat, l.st[j].lon], [x.lat, x.lon]), 0) / 1000;
// how far a line is from a place { lat, lon }: to its nearest station, in km
export const lineFrom = (l, here) => Math.min(...l.st.map(x => dist([here.lat, here.lon], [x.lat, x.lon]))) / 1000;
// Search. Letters without accents and case; every typed word must be found in the line's words (its stations, its
// name, its country). A word is found when it is part of one, or close to one: one wrong, missing or extra letter in
// words of 4 letters or more, two in words of 8 or more ("Bernia", "Insbruck", "Switzerlnd").
export const plain = v =>
  String(v)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/ø/g, 'o')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
function edits(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++)
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
const near = (w, word) => {
  if (word.includes(w)) return true;
  const max = w.length >= 8 ? 2 : w.length >= 4 ? 1 : 0;
  if (!max) return false;
  // against the whole word, and against its beginning (a word still being typed)
  return edits(w, word, max) <= max || (word.length > w.length && edits(w, word.slice(0, w.length), max) <= max);
};
// does the text (already plain) match the query?
export function matches(query, text) {
  const words = text.split(' ');
  return plain(query)
    .split(' ')
    .filter(Boolean)
    .every(w => words.some(x => near(w, x)));
}
// The lines to show, in groups by country. names: country code → name in the user's language (and English, for the
// search). o: { q, sort: 'az' | 'za' | 'most' | 'few' | 'near', cont: Set of continents (none: all), here: { lat, lon }
// (the user's place, for 'near' and km), km: only lines within this distance of here }.
// Returns [{ c, name, lines: [index into SCENIC] }].
export function scenicGroups(names, o = {}) {
  const by = new Map(),
    far = i => (o.here ? lineFrom(SCENIC[i], o.here) : 0);
  SCENIC.forEach((l, i) => {
    if (o.cont?.size && !o.cont.has(continentOf(l.c))) return;
    if (o.km && o.here && far(i) > o.km) return;
    if (o.keep && !o.keep(i)) return;
    const nm = names[l.c] || [l.c];
    if (o.q && !matches(o.q, plain([l.n, ...l.st.map(x => x.name), ...nm].join(' ')))) return;
    if (!by.has(l.c)) by.set(l.c, { c: l.c, name: nm[0], lines: [] });
    by.get(l.c).lines.push(i);
  });
  const cmp = (a, b) => plain(a).localeCompare(plain(b)),
    rev = o.sort === 'za' ? -1 : 1,
    near = o.sort === 'near' && o.here,
    label = i => SCENIC[i].st[0].name + ' ' + SCENIC[i].st.at(-1).name;
  const G = [...by.values()];
  for (const g of G) g.lines.sort((a, b) => (near ? far(a) - far(b) : rev * cmp(label(a), label(b))));
  return G.sort((a, b) =>
    near
      ? far(a.lines[0]) - far(b.lines[0])
      : o.sort === 'most'
        ? b.lines.length - a.lines.length || cmp(a.name, b.name)
        : o.sort === 'few'
          ? a.lines.length - b.lines.length || cmp(a.name, b.name)
          : rev * cmp(a.name, b.name),
  );
}

// A line's key: its first and last station (as in TOURIST).
export const lineKey = l => l.st[0].name + '>' + l.st.at(-1).name;
// Did a ridden path (points [lat, lon], as a finished ride keeps it) go along a line? It passed near each of the line's
// stations, in their order (either way), and the path between the first and the last is about as long as the line
// (not shorter, not a detour of more than 3 times): a ride between the same two towns on another track does not count.
export const NEAR_ST = 2500; // m from a station (plus half the gap between two kept points of the path)
export function riddenLine(l, path) {
  if (!path || path.length < 2) return false;
  const idx = [];
  for (const st of l.st) {
    const p = [st.lat, st.lon];
    let best = -1,
      bd = Infinity;
    for (let i = 0; i < path.length; i++) {
      const d = dist(path[i], p);
      if (d < bd) ((bd = d), (best = i));
    }
    const gap = Math.max(0, ...[path[best - 1], path[best + 1]].filter(Boolean).map(q => dist(q, path[best])));
    if (bd > NEAR_ST + gap / 2) return false;
    idx.push(best);
  }
  const up = idx.every((v, i) => !i || v > idx[i - 1]),
    down = idx.every((v, i) => !i || v < idx[i - 1]);
  if (!up && !down) return false;
  const [a, b] = [Math.min(idx[0], idx.at(-1)), Math.max(idx[0], idx.at(-1))];
  let len = 0;
  for (let i = a; i < b; i++) len += dist(path[i], path[i + 1]);
  const km = lineKm(l) * 1000;
  return len >= km * 0.7 && len <= km * 3;
}
