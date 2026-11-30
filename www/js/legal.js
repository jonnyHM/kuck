// Terms of use and privacy policy, shown inside the app (About). English, German and French; Italian and Portuguese
// readers get English, Luxembourgish readers German. The year is filled in when the page is shown.
import { SOURCE_URL } from './config.js';
const EN = {
  terms: {
    title: 'Terms of use',
    updated: 'Version 1.0 · 21 November 2026',
    parts: [
      [
        'What Kuck is',
        'Kuck tells train and bus travellers when, and on which side, to look out of the window. It is a free app, provided as it is, by Jonathan Hadji-Minaglou, Luxembourg (www.fmr.lu).',
      ],
      [
        'Use it with care',
        'Kuck is a guide for looking out of the window, not a timetable, a navigation aid or a safety tool. Times, sides, distances, delays and seat advice are estimates made from public data and your phone’s sensors, and can be wrong. Always follow the information and staff of the transport operator, mind your belongings and the people around you, and never lean out of a window or open a door to see a sight.',
      ],
      [
        'Content from others',
        'Timetables, maps, sight names, texts and pictures come from public sources (listed under Licences), which belong to their authors and are used under their licences. The developer does not check them and is not responsible for their accuracy. Texts and pictures keep their own licences when you share them.',
      ],
      [
        'Your use',
        'You may use Kuck for your own, non-commercial purposes. Do not use it to overload the public services it relies on, and do not copy, sell or redistribute the app or its code without written permission.',
      ],
      [
        'Copyright',
        'The app, its code, design, texts and music are © {year} Jonathan Hadji-Minaglou and free software: you may use, study, share and change them under the GNU General Public License, version 3 (GPL-3.0), with two additional terms: copies and changed versions must keep the line “Based on Kuck by Jonathan Hadji-Minaglou” on their About screen, and the name “Kuck” and its logo are not licensed, so a changed version needs its own name and icon. The source code and the full licence are published at {src}. The external libraries, data and media named under Licences keep their own licences.',
      ],
      [
        'No warranty, limited liability',
        'Kuck is provided without any warranty. To the extent the law allows, the developer is not liable for damage arising from its use, such as missed sights, missed connections or data costs. Nothing here limits rights you have as a consumer under the law.',
      ],
      [
        'Supporting Kuck',
        'Kuck is free. Supporting it (a small tip, the "Supporter" purchase or a big tip) is voluntary and paid through Google Play. As a thank-you it unlocks looks only: accent colours, home-screen icons and the gold edition of the year recap. Nothing that helps on a ride depends on it. Refunds follow Google Play\'s rules; a refunded purchase removes the looks again. The small tip unlocks the looks on the phone it was given on only; they are not restored after a reinstall or on another phone. "Supporter" and the big tip are kept on your Google account and are restored.',
      ],
      ['Changes', 'These terms may change with new versions of the app; the version in the app you use applies.'],
      ['Law', 'These terms are governed by the law of Luxembourg.'],
      ['Contact', 'www.fmr.lu'],
    ],
  },
  privacy: {
    title: 'Privacy policy',
    updated: 'Version 1.0 · 21 November 2026',
    parts: [
      [
        'In short',
        'Kuck has no account, no server of its own, no advertising, no analytics and no tracking. The developer receives no data about you. Everything Kuck keeps stays on your phone.',
      ],
      ['Who is responsible', 'Jonathan Hadji-Minaglou, Luxembourg. Contact: www.fmr.lu.'],
      [
        'Kept on your phone',
        'Your planned routes, saved trips and history, recent stations, settings, and the texts, pictures and terrain downloaded for your routes. They are deleted when you delete them in the app or uninstall it. A backup file is only made when you ask for one, and goes where you choose.',
      ],
      [
        'Your location',
        'During a ride, your phone’s position is used on the phone to follow the train and time the alerts; it is not sent anywhere for that. When you search for a station, your position rounded to about 100 m is sent to the station search (Photon by komoot) so that nearby stations come first; “use my position” sends it to find the nearest station. In Live mode, the area around you is sent to the services below to find your line and the sights around it.',
      ],
      [
        'Services Kuck asks',
        'To plan a route or show a sight, Kuck asks public services directly from your phone: Transitous (timetables and tracks), OpenStreetMap through Overpass, QLever and Nominatim, Photon by komoot, the Wikidata Query Service, Wikipedia and Wikimedia Commons (texts and pictures), Open-Meteo (weather), terrain tiles on Amazon Web Services and ESA WorldCover tiles from VITO. They receive what is needed to answer — station names, the area of your route, the language — and, as with any internet request, your IP address. Their own privacy policies apply.',
      ],
      [
        'Permissions',
        'Location: to follow the train. Notifications and exact alarms: to tell you about a sight when the app is in the background. Vibration and keeping the screen on: for alerts and during rides. Internet: for the services above. You can refuse or withdraw each one in your phone’s settings; Kuck then works with less.',
      ],
      [
        'Your rights',
        'Because Kuck does not send your data to the developer, there is nothing held about you to see, correct or delete beyond what is on your phone, which you control. Under the GDPR you may still contact the developer, and you may complain to the Luxembourg data protection authority (CNPD, cnpd.public.lu).',
      ],
      [
        'Purchases',
        'If you support Kuck, the payment is handled entirely by Google Play. The app never sees your name, e-mail address or payment details. It only asks Google Play on your phone whether your Google account owns a Kuck purchase and keeps the answer on your phone. Google processes the purchase under its own privacy policy.',
      ],
      ['Changes', 'This policy may change with new versions of the app; the version in the app you use applies.'],
    ],
  },
};
const DE = {
  terms: {
    title: 'Nutzungsbedingungen',
    updated: 'Version 1.0 · 21. November 2026',
    parts: [
      [
        'Was Kuck ist',
        'Kuck sagt Reisenden in Zug und Bus, wann und auf welcher Seite sie aus dem Fenster schauen sollten. Die App ist kostenlos und wird so bereitgestellt, wie sie ist, von Jonathan Hadji-Minaglou, Luxemburg (www.fmr.lu).',
      ],
      [
        'Mit Bedacht nutzen',
        'Kuck ist ein Begleiter für den Blick aus dem Fenster, kein Fahrplan, keine Navigationshilfe und kein Sicherheitswerkzeug. Zeiten, Seiten, Entfernungen, Verspätungen und Sitzplatztipps sind Schätzungen aus öffentlichen Daten und den Sensoren deines Telefons und können falsch sein. Folge immer den Angaben und dem Personal des Verkehrsunternehmens, achte auf deine Sachen und die Menschen um dich, und lehne dich nie aus dem Fenster oder öffne eine Tür, um etwas zu sehen.',
      ],
      [
        'Inhalte anderer',
        'Fahrpläne, Karten, Namen, Texte und Bilder stammen aus öffentlichen Quellen (unter Lizenzen aufgeführt), gehören ihren Urhebern und werden unter deren Lizenzen genutzt. Der Entwickler prüft sie nicht und haftet nicht für ihre Richtigkeit. Texte und Bilder behalten ihre Lizenzen, wenn du sie teilst.',
      ],
      [
        'Deine Nutzung',
        'Du darfst Kuck für eigene, nicht kommerzielle Zwecke nutzen. Nutze die App nicht, um die öffentlichen Dienste zu überlasten, auf die sie angewiesen ist, und kopiere, verkaufe oder verbreite die App oder ihren Code nicht ohne schriftliche Erlaubnis.',
      ],
      [
        'Urheberrecht',
        'Die App, ihr Code, ihre Gestaltung, Texte und Musik sind © {year} Jonathan Hadji-Minaglou und freie Software: Du darfst sie nach der GNU General Public License, Version 3 (GPL-3.0), nutzen, untersuchen, weitergeben und ändern, mit zwei zusätzlichen Bedingungen: Kopien und geänderte Fassungen müssen auf ihrer Info-Seite die Zeile „Based on Kuck by Jonathan Hadji-Minaglou“ behalten, und der Name „Kuck“ und sein Logo sind nicht mitlizenziert, eine geänderte Fassung braucht also eigenen Namen und eigenes Symbol. Quellcode und vollständige Lizenz: {src}. Die unter Lizenzen genannten externen Bibliotheken, Daten und Medien behalten ihre eigenen Lizenzen.',
      ],
      [
        'Keine Gewähr, beschränkte Haftung',
        'Kuck wird ohne jede Gewähr bereitgestellt. Soweit gesetzlich zulässig, haftet der Entwickler nicht für Schäden aus der Nutzung, etwa verpasste Sehenswürdigkeiten, verpasste Anschlüsse oder Datenkosten. Deine gesetzlichen Rechte als Verbraucher bleiben unberührt.',
      ],
      [
        'Kuck unterstützen',
        'Kuck ist kostenlos. Die Unterstützung (ein kleines Trinkgeld, der Kauf „Supporter“ oder ein großes Trinkgeld) ist freiwillig und wird über Google Play bezahlt. Als Dank schaltet sie nur Looks frei: Akzentfarben, App-Symbole und die Gold-Ausgabe des Jahresrückblicks. Nichts, was auf einer Fahrt hilft, hängt davon ab. Erstattungen richten sich nach den Regeln von Google Play; wird ein Kauf erstattet, entfallen die Looks wieder. Das kleine Trinkgeld schaltet die Looks nur auf dem Handy frei, auf dem es gegeben wurde; nach einer Neuinstallation oder auf einem anderen Handy werden sie nicht wiederhergestellt. „Supporter“ und das große Trinkgeld bleiben in deinem Google-Konto und werden wiederhergestellt.',
      ],
      [
        'Änderungen',
        'Diese Bedingungen können sich mit neuen Versionen der App ändern; es gilt die Fassung in der App, die du nutzt.',
      ],
      ['Recht', 'Es gilt luxemburgisches Recht.'],
      ['Kontakt', 'www.fmr.lu'],
    ],
  },
  privacy: {
    title: 'Datenschutzerklärung',
    updated: 'Version 1.0 · 21. November 2026',
    parts: [
      [
        'Kurz gesagt',
        'Kuck hat kein Konto, keinen eigenen Server, keine Werbung, keine Analyse und kein Tracking. Der Entwickler erhält keine Daten über dich. Alles, was Kuck speichert, bleibt auf deinem Telefon.',
      ],
      ['Verantwortlich', 'Jonathan Hadji-Minaglou, Luxemburg. Kontakt: www.fmr.lu.'],
      [
        'Auf deinem Telefon gespeichert',
        'Deine geplanten Routen, gespeicherten Fahrten und der Verlauf, zuletzt gesuchte Bahnhöfe, Einstellungen sowie die für deine Routen geladenen Texte, Bilder und Geländedaten. Sie werden gelöscht, wenn du sie in der App löschst oder die App deinstallierst. Eine Sicherungsdatei entsteht nur, wenn du sie anforderst, und landet dort, wo du sie speicherst.',
      ],
      [
        'Dein Standort',
        'Während der Fahrt wird der Standort deines Telefons auf dem Telefon genutzt, um dem Zug zu folgen und die Hinweise zu timen; dafür wird er nirgendwohin gesendet. Wenn du einen Bahnhof suchst, wird dein auf etwa 100 m gerundeter Standort an die Bahnhofssuche (Photon von komoot) gesendet, damit nahe Bahnhöfe zuerst erscheinen; „Mein Standort“ sendet ihn, um den nächsten Bahnhof zu finden. Im Live-Modus wird die Umgebung an die unten genannten Dienste gesendet, um deine Linie und die Sehenswürdigkeiten daran zu finden.',
      ],
      [
        'Dienste, die Kuck fragt',
        'Um eine Route zu planen oder eine Sehenswürdigkeit zu zeigen, fragt Kuck direkt von deinem Telefon aus öffentliche Dienste: Transitous (Fahrpläne und Strecken), OpenStreetMap über Overpass, QLever und Nominatim, Photon von komoot, den Wikidata Query Service, Wikipedia und Wikimedia Commons (Texte und Bilder), Open-Meteo (Wetter), Geländekacheln bei Amazon Web Services und ESA-WorldCover-Kacheln von VITO. Sie erhalten, was sie zum Antworten brauchen – Bahnhofsnamen, das Gebiet deiner Route, die Sprache – und, wie bei jeder Internetanfrage, deine IP-Adresse. Es gelten ihre eigenen Datenschutzbestimmungen.',
      ],
      [
        'Berechtigungen',
        'Standort: um dem Zug zu folgen. Benachrichtigungen und genaue Wecker: um dich im Hintergrund auf eine Sehenswürdigkeit hinzuweisen. Vibration und eingeschalteter Bildschirm: für Hinweise und während der Fahrt. Internet: für die genannten Dienste. Du kannst jede in den Einstellungen deines Telefons verweigern oder zurücknehmen; Kuck funktioniert dann eingeschränkt.',
      ],
      [
        'Deine Rechte',
        'Da Kuck deine Daten nicht an den Entwickler sendet, gibt es über das hinaus, was auf deinem Telefon liegt und du selbst verwaltest, nichts über dich einzusehen, zu berichtigen oder zu löschen. Nach der DSGVO kannst du dich trotzdem an den Entwickler wenden und dich bei der luxemburgischen Datenschutzbehörde (CNPD, cnpd.public.lu) beschweren.',
      ],
      [
        'Käufe',
        'Wenn du Kuck unterstützt, wird die Zahlung vollständig von Google Play abgewickelt. Die App sieht weder deinen Namen noch deine E-Mail-Adresse oder Zahlungsdaten. Sie fragt nur Google Play auf deinem Handy, ob dein Google-Konto einen Kuck-Kauf besitzt, und speichert die Antwort auf deinem Handy. Google verarbeitet den Kauf nach seiner eigenen Datenschutzerklärung.',
      ],
      [
        'Änderungen',
        'Diese Erklärung kann sich mit neuen Versionen der App ändern; es gilt die Fassung in der App, die du nutzt.',
      ],
    ],
  },
};
const FR = {
  terms: {
    title: 'Conditions d’utilisation',
    updated: 'Version 1.0 · 21 novembre 2026',
    parts: [
      [
        'Ce qu’est Kuck',
        'Kuck indique aux voyageurs en train et en bus quand, et de quel côté, regarder par la fenêtre. L’application est gratuite et fournie telle quelle par Jonathan Hadji-Minaglou, Luxembourg (www.fmr.lu).',
      ],
      [
        'À utiliser avec prudence',
        'Kuck est un guide pour regarder par la fenêtre, pas un horaire, une aide à la navigation ni un outil de sécurité. Les heures, côtés, distances, retards et conseils de place sont des estimations tirées de données publiques et des capteurs de votre téléphone, et peuvent être faux. Suivez toujours les informations et le personnel du transporteur, veillez à vos affaires et aux personnes autour de vous, et ne vous penchez jamais par une fenêtre ni n’ouvrez une porte pour voir quelque chose.',
      ],
      [
        'Contenus d’autrui',
        'Horaires, cartes, noms, textes et images proviennent de sources publiques (listées sous Licences), appartiennent à leurs auteurs et sont utilisés selon leurs licences. Le développeur ne les vérifie pas et n’est pas responsable de leur exactitude. Textes et images gardent leurs licences quand vous les partagez.',
      ],
      [
        'Votre utilisation',
        'Vous pouvez utiliser Kuck à des fins personnelles et non commerciales. Ne l’utilisez pas pour surcharger les services publics dont elle dépend, et ne copiez, vendez ni redistribuez l’application ou son code sans autorisation écrite.',
      ],
      [
        'Droits d’auteur',
        'L’application, son code, sa conception, ses textes et sa musique sont © {year} Jonathan Hadji-Minaglou et des logiciels libres : vous pouvez les utiliser, les étudier, les partager et les modifier selon la GNU General Public License, version 3 (GPL-3.0), avec deux conditions supplémentaires : les copies et versions modifiées doivent garder la ligne « Based on Kuck by Jonathan Hadji-Minaglou » sur leur écran À propos, et le nom « Kuck » et son logo ne sont pas concédés, une version modifiée doit donc avoir son propre nom et sa propre icône. Code source et licence complète : {src}. Les bibliothèques, données et médias externes cités sous Licences gardent leurs propres licences.',
      ],
      [
        'Aucune garantie, responsabilité limitée',
        'Kuck est fournie sans aucune garantie. Dans la mesure permise par la loi, le développeur n’est pas responsable des dommages liés à son utilisation, comme des curiosités manquées, des correspondances manquées ou des frais de données. Rien ici ne limite vos droits de consommateur prévus par la loi.',
      ],
      [
        'Soutenir Kuck',
        'Kuck est gratuit. Le soutien (un petit pourboire, l’achat « Supporter » ou un gros pourboire) est volontaire et payé via Google Play. En remerciement, il débloque uniquement des apparences : couleurs d’accent, icônes de l’application et l’édition or du récap de l’année. Rien de ce qui aide pendant un trajet n’en dépend. Les remboursements suivent les règles de Google Play ; si un achat est remboursé, les apparences sont retirées. Le petit pourboire débloque les apparences uniquement sur le téléphone où il a été donné ; elles ne sont pas restaurées après une réinstallation ou sur un autre téléphone. « Supporter » et le gros pourboire restent liés à votre compte Google et sont restaurés.',
      ],
      [
        'Modifications',
        'Ces conditions peuvent changer avec les nouvelles versions de l’application ; la version de l’application que vous utilisez s’applique.',
      ],
      ['Droit applicable', 'Ces conditions sont régies par le droit luxembourgeois.'],
      ['Contact', 'www.fmr.lu'],
    ],
  },
  privacy: {
    title: 'Politique de confidentialité',
    updated: 'Version 1.0 · 21 novembre 2026',
    parts: [
      [
        'En bref',
        'Kuck n’a ni compte, ni serveur propre, ni publicité, ni outil d’analyse, ni pistage. Le développeur ne reçoit aucune donnée vous concernant. Tout ce que Kuck conserve reste sur votre téléphone.',
      ],
      ['Responsable', 'Jonathan Hadji-Minaglou, Luxembourg. Contact : www.fmr.lu.'],
      [
        'Conservé sur votre téléphone',
        'Vos itinéraires préparés, trajets enregistrés et historique, gares récentes, réglages, ainsi que les textes, images et données de relief téléchargés pour vos itinéraires. Ils sont supprimés quand vous les supprimez dans l’application ou la désinstallez. Un fichier de sauvegarde n’est créé que si vous le demandez, et va là où vous le choisissez.',
      ],
      [
        'Votre position',
        'Pendant un trajet, la position de votre téléphone sert, sur le téléphone, à suivre le train et à minuter les alertes ; elle n’est envoyée nulle part pour cela. Quand vous cherchez une gare, votre position arrondie à environ 100 m est envoyée à la recherche de gares (Photon de komoot) pour afficher d’abord les gares proches ; « ma position » l’envoie pour trouver la gare la plus proche. En mode direct, la zone autour de vous est envoyée aux services ci-dessous pour trouver votre ligne et les curiosités qui la bordent.',
      ],
      [
        'Services interrogés',
        'Pour préparer un itinéraire ou montrer une curiosité, Kuck interroge directement depuis votre téléphone des services publics : Transitous (horaires et tracés), OpenStreetMap via Overpass, QLever et Nominatim, Photon de komoot, le Wikidata Query Service, Wikipédia et Wikimedia Commons (textes et images), Open-Meteo (météo), des tuiles de relief sur Amazon Web Services et des tuiles ESA WorldCover de VITO. Ils reçoivent ce qu’il faut pour répondre — noms de gares, zone de votre itinéraire, langue — et, comme pour toute requête internet, votre adresse IP. Leurs propres politiques de confidentialité s’appliquent.',
      ],
      [
        'Autorisations',
        'Position : pour suivre le train. Notifications et alarmes exactes : pour vous signaler une curiosité quand l’application est en arrière-plan. Vibration et écran allumé : pour les alertes et pendant les trajets. Internet : pour les services ci-dessus. Vous pouvez refuser ou retirer chacune dans les réglages du téléphone ; Kuck fonctionne alors de façon réduite.',
      ],
      [
        'Vos droits',
        'Comme Kuck n’envoie pas vos données au développeur, il n’y a rien vous concernant à consulter, corriger ou supprimer au-delà de ce qui est sur votre téléphone, que vous gérez vous-même. Selon le RGPD, vous pouvez néanmoins contacter le développeur et introduire une réclamation auprès de l’autorité luxembourgeoise de protection des données (CNPD, cnpd.public.lu).',
      ],
      [
        'Achats',
        'Si vous soutenez Kuck, le paiement est entièrement géré par Google Play. L’application ne voit jamais votre nom, votre adresse e-mail ni vos données de paiement. Elle demande seulement à Google Play, sur votre téléphone, si votre compte Google possède un achat Kuck, et garde la réponse sur votre téléphone. Google traite l’achat selon sa propre politique de confidentialité.',
      ],
      [
        'Modifications',
        'Cette politique peut changer avec les nouvelles versions de l’application ; la version de l’application que vous utilisez s’applique.',
      ],
    ],
  },
};
const BY = { en: EN, de: DE, fr: FR, it: EN, pt: EN, lb: DE };
// the page in the app's language (or the nearest one written), with this year in the copyright line
export const legal = (kind, lang, year = new Date().getFullYear()) => {
  const L = (BY[lang] || EN)[kind];
  return { ...L, parts: L.parts.map(([h, p]) => [h, p.replaceAll('{year}', year).replaceAll('{src}', SOURCE_URL)]) };
};
