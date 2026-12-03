# Céleste — carte du ciel interactive (français)

Application web autonome inspirée de SkySafari / Stellarium. Code 100 % original ; aucune ressource graphique copiée.
Ouvrez simplement `index.html` (fonctionne en `file://`, sans serveur, hors ligne pour la carte).

## Fonctions
- **Carte du ciel plein écran** (canvas, projection stéréographique) : ~5 000 étoiles jusqu'à mag 6 (Hipparcos / Yale BSC via d3-celestial, embarquées dans `skydata.js`), couleurs selon B−V, noms français des étoiles et des 88 constellations, lignes des constellations, Voie lactée procédurale, écliptique, équateur, grille alt-azimutale, horizon et sol, points cardinaux (N, NE, E, SE, S, SO, O, NO), couleur du ciel selon la hauteur du Soleil.
- **Soleil, Lune (phase et orientation réelles du croissant), Mercure → Neptune** calculés avec astronomy-engine (MIT, embarqué localement) : positions topocentriques, réfraction atmosphérique, magnitudes.
- **Interaction** : glisser pour tourner, molette / pincement pour zoomer (1° à 185°), flèches du clavier et +/−, toucher/cliquer un objet → fiche (nom, type, magnitude, coordonnées, altitude/azimut, lever, passage au méridien, coucher, phase, distance, diamètre apparent, constellation…).
- **Temps** : « Maintenant » (temps réel), curseur ±3 jours, boutons ±1 h / ±1 j, lecture à ×1, ×60, ×600, ×3600, 1 j/s ou à rebours.
- **Mode nuit rouge** (préserve la vision nocturne), thème sombre.
- **Panneau « Ce soir »** : phase et illumination de la Lune, lever/coucher de la Lune, prochaines pleine/nouvelle Lune, coucher/lever du Soleil, crépuscules civil/nautique/astronomique, durée de nuit noire, planètes visibles avec heure, hauteur et direction optimales.
- **Conditions d'observation** (Open-Meteo, gratuit, sans clé) avec un sélecteur mémorisé **Maintenant / 6 prochaines heures**. *Maintenant* : nuages bas/moyens/hauts, humidité, vent, température, visibilité, risque de pluie, phase/illumination et hauteur de la Lune, état d'obscurité (jour, crépuscules, nuit noire) et **indice d'observation 0–5** (météo × obscurité − gêne lunaire) pour l'heure en cours, ou pour l'heure choisie si le curseur du temps est déplacé. *6 prochaines heures* : une ligne compacte par heure avec mini-barre d'indice, meilleure heure mise en évidence. Requête réduite (veille à J+2) ; hors ligne : dernière météo en cache (≤ 2 j) ou message clair, la partie astronomique reste calculée.
- **Recherche** (étoiles, désignations de Bayer « alpha Lyr », HIP, planètes, constellations en français ou en latin, sans accents). Entrée (ou « Rechercher/OK » du clavier mobile) choisit le premier résultat. Mode normal : animation jusqu'à l'objet, zoom adapté, fiche ouverte, laser verrouillé ; s'il est sous l'horizon, il est quand même centré avec la mention « sous l'horizon » et l'heure du prochain lever. Mode caméra : l'objet devient une **cible** — grande flèche au bord de l'écran, consignes en direct (« → Tournez à droite 45° », « ↑ Levez le téléphone 20° »), distance angulaire ; à l'entrée dans le viseur : verrouillage, flash vert et vibration (si disponible). Bouton « Effacer la cible ».
- **Lieu** : La Rochelle par défaut (46,16 N ; −1,15 E ; Europe/Paris), bouton de géolocalisation, saisie manuelle lat/lon, choix du fuseau. Réglages mémorisés (localStorage).
- **Mode caméra (réalité augmentée)** : vidéo de la caméra arrière en fond, ciel superposé, orientation pilotée par le gyroscope/boussole (iOS : `webkitCompassHeading`, Android : `deviceorientationabsolute`), lissage, projection gnomonique calée sur un champ de ~66° (réglable), correction manuelle du cap ±30°. Android (Chrome, Samsung Internet) : l'orientation absolue est prioritaire, repli automatique sur l'orientation relative avec curseur « Cap » élargi à ±180° et bouton **Calibrer** (calibrage sur étoile, ou option « je vise le Nord »). Correction portrait/paysage via `screen.orientation`. Caméra demandée en 1280×720 à 30 i/s (économie batterie), contraintes assouplies automatiquement si l'appareil les refuse. Repli gyroscope seul si la caméra est refusée ; message clair si les capteurs manquent.
- **Pointeur laser** : bouton dédié (icône viseur, vert = allumé, barré = éteint) sur la carte comme en mode caméra, synchronisé avec « Pointeur laser » dans Calques et mémorisé. Éteint : ni réticule, ni faisceau, ni fiche, et la recherche d'astre s'arrête (économie de calcul) ; le guidage vers un objet recherché continue de fonctionner. Allumé : un point laser vert lumineux avec faisceau au centre de l'écran. ~8 fois par seconde, l'astre le plus proche du centre dans un rayon de capture (~4° en mode caméra, proportionnel au champ sinon) est verrouillé — priorité Soleil/Lune/planètes, puis étoiles les plus brillantes, avec hystérésis anti-scintillement — et une fiche compacte s'affiche : nom, type spectral, constellation, magnitude, distance (parallaxe HYG pour les étoiles, astronomy-engine pour le système solaire), altitude/azimut, lever/coucher. Toucher la fiche ouvre la fiche complète. Si rien n'est visé : constellation pointée.
- **Optimisé pour tous les téléphones, y compris d'entrée de gamme (ex. Samsung Galaxy A15)** : rendu uniquement quand quelque chose change (aucune image redessinée vue immobile), mode caméra plafonné à ~30 i/s, résolution du canvas plafonnée à 2× et qualité adaptative (Haute / Moyenne / Économie : densité de pixels 2 → 1,5 → 1, magnitude et étiquettes réduites) choisie selon l'appareil (`deviceMemory`, `hardwareConcurrency`) puis ajustée selon le temps d'image mesuré ; réglage manuel « Qualité graphique » dans Calques. Voie lactée calculée sur une grille grossière et mise en cache, lignes/étiquettes de constellations précalculées à chaque pas de temps, étoiles hors champ éliminées et tracées par lots, pas d'allocation par étoile et par image, flou d'arrière-plan désactivé en mode allégé. Onglet masqué : rendu, capteurs et caméra coupés (relancés au retour) ; caméra arrêtée en quittant le mode caméra.
- Responsive : petits Android (360 px) à grands iPhone, paysage, unités `dvh`, zones de sécurité iOS/Android, cibles tactiles ≥ 44 px ; installable (manifest + service worker en HTTPS).

## Mode caméra sur iPhone : HTTPS obligatoire
Safari n'autorise la caméra et les capteurs de mouvement que sur une page **HTTPS** (ou localhost), jamais en `file://`.
Options :
1. **Serveur HTTPS local** (fourni) : sur un ordinateur du même Wi-Fi, `python3 serve_https.py` (crée un certificat auto-signé via openssl), puis ouvrir sur l'iPhone l'adresse affichée `https://<IP>:8443/` et accepter l'avertissement de certificat (« Afficher les détails » › « visiter ce site web »).
2. **Hébergement statique HTTPS gratuit** : déposer le dossier (ou le zip) sur GitHub Pages, Netlify Drop (app.netlify.com/drop), Cloudflare Pages, etc. Tout est statique : aucune configuration.
3. **Tunnel temporaire** : `python3 -m http.server 8000` puis `cloudflared tunnel --url http://localhost:8000` (URL https://….trycloudflare.com sans compte, valable tant que la commande tourne).
Au premier lancement, iOS demande l'accès « Mouvement et orientation » puis la caméra. Si refusé : Réglages › Apps › Safari › Mouvement et orientation.

## Mode avancé : satellites (caché)
- **Activer** : touchez 5 fois de suite le logo ✦ en haut à gauche → « Mode avancé activé ». Même geste pour désactiver. L'état est mémorisé (localStorage).
- Une section **Satellites** apparaît dans *Calques* : ISS, autres stations (Tiangong…), satellites brillants, Starlink (nombre limité selon l'appareil : 600 / 250 / 100 selon la qualité Haute / Moyenne / Économie).
- Orbites : CelesTrak (`gp.php?GROUP=stations|visual|starlink&FORMAT=tle`), mises en cache ~6 h ; hors ligne, la dernière copie est utilisée. Calcul SGP4 avec satellite.js (MIT, embarqué).
- Positions vraies vues depuis votre lieu ; satellite éclairé (brillant) ou dans l'ombre de la Terre (anneau gris), traînée courte. Sélection par toucher, pointeur laser ou recherche (« ISS »). Fiche : altitude, distance, vitesse, éclairé/ombre, magnitude estimée, prochain passage.
- **Pays / organisation** : drapeau + nom (champ OWNER du catalogue SATCAT de CelesTrak, `satcat/records.php?GROUP=…&FORMAT=json`, cache 7 jours ; Starlink = États-Unis/SpaceX sans téléchargement). Affiché dans la fiche, le panneau du laser et la liste des passages ; filtre par pays dans *Calques*. Sans données : « Pays inconnu ».
- **Prochains passages (24 h)** : lever / maximum / coucher, hauteur max, directions ; l'ISS est en tête. Toucher un passage règle l'heure et vise le satellite.

## Couche « Objets extrêmes »
- À activer dans *Calques* : 53 objets — trous noirs (Sgr A*, M87*, Cygnus X-1, V404 Cyg, Gaia BH1/2/3, A0620-00, GRS 1915+105…), rémanents et supernovae historiques (Crabe/1054, Cassiopée A, Tycho 1572, Kepler 1604, SN 1006, SN 185, SN 1987A, Vela, Dentelles du Cygne, IC 443, Simeis 147…), pulsars (Crabe, Vela, PSR B1919+21, Geminga, Hulse-Taylor…), magnétars (SGR 1806-20, SGR 1900+14, SGR 1935+2154), quasars (3C 273, 3C 48, TON 618…) et étoiles hors normes (Bételgeuse, Êta Carinae, VY CMa, WR 104, T CrB).
- Icône distincte par type, sélection au toucher, au laser et par la recherche (même couche désactivée). Fiche en français : type, distance, masse, magnitude et visibilité (œil nu / jumelles / télescope / invisible), description, sources.
- Coordonnées : SIMBAD (ICRS/J2000) ; pulsars : catalogue ATNF v2.6.1 ; distances et masses : publications citées dans chaque fiche (`extreme.js`).

## Catalogue de Messier (M1–M110)
Calques → « Catalogue de Messier » : les 110 objets avec un symbole par type (galaxie, amas ouvert/globulaire, nébuleuse diffuse/planétaire, rémanent, nuage stellaire M24, étoile double M40, astérisme M73). En zoomant, les grands objets sont tracés à leur vraie taille et, pour les galaxies, à leur vraie orientation (OpenNGC). Recherche « M31 », « Messier 31 », « NGC 224 » ou un nom (Andromède, Pléiades, Haltère/Dumbbell, Anneau, Tourbillon, Sombrero…), sélection au laser, fiche avec instrument conseillé, meilleur moment de la nuit, lever/coucher. « Marathon Messier » (Calques ou Ce soir) : objets à plus de 15° pendant la nuit, dans l'ordre où les viser.
M1 n'est pas dupliqué : c'est la nébuleuse du Crabe de la couche « Objets extrêmes », complétée par ses données Messier ; la fiche de M87 renvoie à son trou noir M87*. M102 : identification débattue, on retient NGC 5866 (galaxie du Fuseau).
Données : messier.js, généré par astro-app-build/messier/build.py (positions OpenNGC, validées automatiquement contre SIMBAD, Wikipédia/SEDS et d3-celestial : écart maximal 0,25° pour M45, sous la tolérance de la moitié de la taille de l'objet ; magnitude = médiane des sources).

## Ciel profond : NGC, IC, Caldwell, Herschel 400
Calques → « Ciel profond » : quatre cases (NGC, IC, Caldwell, Herschel 400) et un curseur « Magnitude max. » (6 à 16, « toutes » tout à droite). Le catalogue (13 205 objets, fichier `deepsky.json.gz` de 221 ko) n'est téléchargé qu'au premier usage (case cochée ou recherche d'une désignation), puis gardé hors ligne.
- **Sans doublon** : un objet = une seule entrée avec toutes ses désignations. Les 110 objets de Messier restent des fiches Messier (M31 = NGC 224 = UGC 454) ; les Dentelles du Cygne, IC 443 et le Crabe restent des « objets extrêmes ». Les 651 entrées « Dup » d'OpenNGC sont rangées comme alias de l'objet principal (ex. NGC 2244 → NGC 2239, la Rosette) ; les 10 entrées « NonEx » (objets inexistants, ex. IC 67) sont trouvées par la recherche, qui affiche « objet inexistant ».
- **Caldwell** : C1–C109, y compris les objets hors NGC/IC (C9 Sh2-155, C41 Hyades, C99 Sac à charbon). C14 = le Double amas (NGC 869 + 884), deux objets.
- **Herschel 400** : 398 objets distincts, pas 400 : dans la liste officielle, NGC 2372 est le même objet que NGC 2371 et NGC 6885 le même que NGC 6882 (doublons d'OpenNGC). Ils sont fusionnés.
- **Recherche** par n'importe quelle désignation : « NGC 224 », « ngc0224 », « C 14 », « Caldwell 20 », « IC 434 », « Sh2-155 », « UGC 454 », « Mel 111 », « B 33 », ou par nom (Tarentule, Hélice…).
- **Fiche en français** : type (et type de Hubble des galaxies), magnitude (estimée d'après la magnitude bleue si besoin), taille et orientation, constellation, distance (galaxies, d'après le décalage vers le rouge), désignations, instrument conseillé, meilleur moment de la nuit, lever/coucher. Le laser et le Mode télescope (GoTo) fonctionnent aussi sur ces objets.
- **Rapidité (Galaxy A15)** : index spatial (cellules de 5°), seuil de magnitude qui dépend du zoom (les objets pâles n'apparaissent qu'en zoomant), au plus 700 / 450 / 260 objets tracés selon la qualité (Haute / Moyenne / Économie), icônes groupées en un seul tracé par type, aucun redessin quand rien ne bouge. Mesuré en émulation A15 (processeur bridé ×4), toutes couches allumées : 8 à 11 ms par image, y compris au cœur de l'amas de la Vierge.

Données : `deepsky.json`, généré par `astro-app-build/dso/build.py` à partir d'OpenNGC (NGC.csv + addendum.csv, CC BY-SA 4.0) ; listes Caldwell et Herschel 400 d'après Wikipédia, recoupées avec les identifiants d'OpenNGC ; noms français : rédaction originale.

## Calendrier du ciel (12 mois)
Bouton « Agenda » (barre de droite) ou « Ce soir » → « Calendrier du ciel ». Tout est calculé sur le téléphone (astronomy-engine), pour le lieu choisi, des 12 mois à venir :
- phases de la Lune (« super Lune » quand la pleine Lune est à moins de 360 000 km) ;
- éclipses de Soleil et de Lune, avec ce qu'on voit depuis le lieu (part du Soleil cachée, hauteur de la Lune) ;
- oppositions de Mars à Neptune, plus grandes élongations de Mercure et Vénus, éclat maximal de Vénus ;
- équinoxes et solstices ;
- rapprochements : Lune–planètes (≤ 3°), Lune–étoiles brillantes et Pléiades (≤ 1,5°–2,5°), planètes entre elles (≤ 2,5°) ;
- 13 essaims d'étoiles filantes de la liste IMO (pic, ZHR, période d'activité, radiant, éclairement de la Lune) ;
- lien vers les passages de l'ISS (Heavens-Above), et vers les passages dans l'application en mode avancé.

Filtres par type. Toucher un événement règle l'heure sur le meilleur moment pour regarder (ciel noir, astre le plus haut) et vise l'astre (ou le radiant, marqué sur la carte). Une éclipse remplace la phase de Lune du même jour : pas de doublon. Vérifié contre la NASA pour 2026–2027 : les 5 éclipses (6 févr., 20 févr., 18 juil., 2 août, 17 août 2027) à 1 minute près ; oppositions d'Uranus (25 nov. 2026), de Jupiter (11 févr. 2027), de Mars (19 févr. 2027) et de Neptune (28 sept. 2027) ; solstices et équinoxes.

## Ciel en direct (GPS + boussole)
« Ce soir » › **📡 Ciel en direct** (ou Lieu › « GPS en continu »).
- **GPS en continu** (`watchPosition`, haute précision) : la précision s'affiche (« GPS ± 9 m » dans la pastille du lieu et en mode caméra). Le ciel n'est recalculé que si vous bougez de plus de 500 m. En cas de refus, Céleste explique où autoriser la localisation (iPhone / Android) et garde la ville enregistrée.
- **Boussole sur la carte** : un cône orange montre où vise le téléphone, même sans le mode caméra (mêmes capteurs et même mode « sans gyroscope » que le mode caméra). Option « La carte suit la direction du téléphone » ; faire glisser la carte arrête le suivi.
- **Autour de moi** : les objets les plus intéressants (Lune, planètes, étoiles brillantes, Messier, Caldwell si chargé, ISS si activée) dans la direction visée, avec « 12° à gauche, 5° plus haut ».

## Mode caméra : améliorations v14
Messier (mag ≤ 7) et Caldwell brillants toujours superposés (option dans Calques), noms avec contour sombre lisibles sur la vidéo, moins de noms d'étoiles (désencombrement), zone de toucher élargie pour identifier un objet, GPS en direct si déjà autorisé. 30 images/s maximum, comme avant.

## Rappels (notifications) et export calendrier
Calendrier › **🔔 Rappels** : choix des types (éclipses, étoiles filantes, rapprochements, planètes, Lune, saisons, ISS en mode avancé) et du délai (15 min, 1 h, 3 h, 1 jour). Sans serveur push, voici ce qui est réellement possible :

| | iPhone (Safari) | Android (Chrome) |
|---|---|---|
| Notification quand Céleste est ouverte / revient au premier plan | seulement si Céleste est **ajoutée à l'écran d'accueil** (iOS 16.4+) | oui |
| Notification en arrière-plan (app fermée) | non garanti (iOS ne réveille pas une web-app sans serveur push) | quelques fois par jour si Céleste est **installée** (synchronisation périodique), heure non garantie |
| Notification programmée à la minute près | non | seulement si le navigateur propose les « Notification Triggers » (expérimental) |
| **Export .ics « Ajouter à mon calendrier »** (rappel à l'heure exacte) | **oui** (Calendrier + alarme) | **oui** (Google Agenda, etc.) |

L'export .ics (un événement avec 📅, ou « Tout ajouter au calendrier ») est la solution fiable partout : les alarmes choisies y sont incluses.

## Mode observation
« Ce soir » › **🔭 Mode observation** : chronomètre, compte à rebours (adaptation à l'obscurité 20 min, 5/10/30 min), écran rouge forcé, écran maintenu allumé (Wake Lock), plan de la nuit (Lune, planètes, Messier les plus brillants) à cocher avec notes, ajout du dernier objet sélectionné. Journal gardé sur le téléphone, exportable en .txt, .csv ou .json. La pastille ⏱ en haut à gauche rouvre la séance.

## Dispositions de l'écran (v15)
Trois dispositions, à changer à tout moment dans Calques › « Disposition de l'écran » (ou dans le menu), mémorisées sur l'appareil. On peut aussi les forcer par l'adresse :
- `?layout=onglets` : barre d'onglets en bas (Ciel, Chercher, Ce soir, Calques, Plus). Chaque onglet ouvre une seule feuille ; le ciel reste visible au-dessus.
- `?layout=lateral` : bouton ☰ qui ouvre un menu latéral classé par sections ; la fonction choisie s'ouvre dans un panneau latéral qui remplace le menu (« ‹ Menu » pour revenir).
- `?layout=classique` : la disposition d'origine (boutons à droite).

Dans « onglets » et « menu latéral », la fiche d'un astre s'amarre en bas (à gauche en paysage) sans recouvrir les boutons, et la colonne de droite ne garde que l'essentiel : caméra, laser (et STOP quand un télescope est connecté). Mode caméra et mode télescope masquent la barre d'onglets et le menu.

## Téléphones sans gyroscope (ex. Samsung Galaxy A15)

Détection automatique (`devicemotion` sans `rotationRate`, ou orientation très bruitée) : badge discret **« Mode sans gyroscope »** dans le mode caméra ; le toucher affiche des conseils (faire un « 8 », retirer une coque aimantée, s'éloigner du métal) et un réglage Auto / Toujours / Jamais. Dans ce mode, l'orientation est refusionnée à partir de la gravité (accéléromètre → hauteur/inclinaison) et du cap boussole : filtre passe-bas adaptatif (fort à l'arrêt, rapide en mouvement), indépendant de la fréquence d'images, zone morte douce anti-tremblement, cap traité par angle signé (pas de saut 0/360°), rejet des pics magnétiques. Les téléphones avec gyroscope gardent le comportement habituel.

**Calibrer sur une étoile** : le bouton « Calibrer » propose 3 à 5 astres brillants au-dessus de l'horizon (Lune, planètes, étoiles brillantes) ou l'objet recherché. On centre le vrai astre dans le cercle jaune, on touche « Valider » : l'app calcule les décalages d'azimut et de hauteur et affiche l'erreur résiduelle. Une 2e étoile (à plus de 30° de la première) ajoute la correction d'inclinaison. Le calibrage est enregistré sur l'appareil (`localStorage`) et réinitialisable ; l'ancienne option « viser le Nord » reste disponible dans la même fenêtre.

## Télescope : GoTo, Sync et suivi (« Mode télescope »)

Céleste peut piloter une monture motorisée : **GoTo** vers l'objet touché sur la carte, **Sync** (recaler la monture sur une étoile centrée), **suivi sidéral** marche/arrêt, **flèches** de déplacement (maintenir appuyé, 4 vitesses), **parcage**, et un gros bouton **STOP**, toujours visible dans le mode télescope (aussi la touche Échap, et un bouton flottant « STOP télescope » hors du mode). La position du télescope s'affiche sur la carte (réticule vert). Pour l'objet visé, l'app envoie les coordonnées de la date (précession et nutation appliquées) ou J2000, selon le protocole ou le réglage.

« Autoguidage » veut dire ici : GoTo, puis suivi sidéral de la monture, avec un Sync pour corriger. **L'autoguidage par caméra de guidage (type PHD2) n'est pas pris en charge.**

### Qu'est-ce qui marche, et où ?
| Télescope / monture | Protocole | Android (Chrome) | PC (Chrome/Edge) | iPhone (Safari) |
|---|---|---|---|---|
| Celestron NexStar, SE, SLT, CPC, AVX, CGX… (raquette NexStar+) | NexStar | câble USB-OTG (Chrome 148+) ou Bluetooth série (138+) | câble USB/série, ou passerelle | via la passerelle sur un PC |
| Sky-Watcher avec raquette SynScan (câble) | NexStar (compatible) | idem | idem | via la passerelle |
| Meade LX200, LX90, LX600, ETX (AutoStar/AudioStar) | LX200 | idem | idem | via la passerelle |
| OnStep / OnStepX | LX200 | USB, Bluetooth série, Wi-Fi via passerelle | idem | Wi-Fi ou USB via la passerelle |
| Autres compatibles LX200 (10Micron, Gemini, Avalon…) | LX200 | idem (non vérifié) | idem | via la passerelle |
| Adaptateur Bluetooth BLE « série » (HM-10, Nordic UART) branché sur une raquette | NexStar ou LX200 | Web Bluetooth | Web Bluetooth | non (pas de Web Bluetooth) |
| iOptron, Celestron CPWI, SynScan App, toute monture ASCOM | ASCOM Alpaca | via la passerelle (ou en direct si le serveur autorise CORS, Chrome 142+) | idem | via la passerelle |
| KStars/Ekos, StellarMate, Astroberry | INDI (expérimental) | via la passerelle | via la passerelle | via la passerelle |
| Celestron Wi-Fi (SkyPortal, Evolution, Origin) | AUX propriétaire | ✗ (passer par CPWI + ASCOM Remote → Alpaca) | ✗ | ✗ |
| Sky-Watcher Wi-Fi (AZ-GTi, Star Adventurer GTi, adaptateur SynScan Wi-Fi) | UDP propriétaire | ✗ (passer par SynScan App + ASCOM Remote → Alpaca) | ✗ | ✗ |

Pourquoi l'iPhone passe toujours par un PC : Safari ne propose ni Web Serial ni Web Bluetooth. En plus, une page HTTPS (GitHub Pages) n'a pas le droit d'appeler un appareil `http://192.168…` (contenu mixte). La passerelle sert donc l'application elle-même sur le réseau local, et tout vient de la même adresse.

### La passerelle PC (`celeste-bridge.py`)
Un seul fichier, Python 3.8 ou plus récent, sous Windows, macOS, Linux ou Raspberry Pi. `pyserial` n'est nécessaire que pour les ports série/USB. Le mode d'emploi complet est en tête du fichier.
1. Installez Python (Windows : cochez « Add python.exe to PATH »), puis dans un terminal : `pip install pyserial`
2. Branchez la raquette (ex. SynScan, câble RJ12 → USB FTDI/Prolific), allumez et alignez la monture, puis lancez `python celeste-bridge.py` (Windows : `py celeste-bridge.py`). Le port COM de la raquette est trouvé tout seul. Sinon, la liste des ports s'affiche et vous choisissez. Un câble débranché puis rebranché se reconnecte tout seul.
3. Windows demande l'accès réseau pour Python : cochez « Réseaux privés », puis Autoriser.
4. La passerelle affiche une adresse, par exemple `http://192.168.1.20:8765/`. Sur l'iPhone, connecté au **même Wi-Fi**, ouvrez cette adresse dans Safari.
5. Calques › 🔭 Télescope : choisissez le télescope (« Sky-Watcher SynScan »), puis la liaison « Passerelle PC → port série ». Laissez « Port du PC » vide pour utiliser la raquette détectée (ou tapez `COM3`, `/dev/ttyUSB0`…). Autres liaisons : « → TCP » (OnStep Wi-Fi : IP de la monture, port 9999 ; indiserver : port 7624) ou « → serveur Alpaca » (bouton « Rechercher »).
- SkySafari, Stellarium et les autres logiciels peuvent aussi se connecter en TCP à la raquette, sur l'IP du PC, port 4030 (type « SynScan » / « NexStar » en Wi-Fi). Les commandes du protocole SynScan sont relayées telles quelles, et le texte façon LX200 aussi. Un verrou empêche deux clients de mélanger leurs commandes : l'iPhone et SkySafari peuvent être branchés en même temps.
- Avec une raquette SynScan d'une monture équatoriale (EQ3, EQ5, HEQ5, EQ6, EQ8), Céleste lit la version (ex. 04.37.03) et le modèle, et fait un suivi équatorial même si « Monture » est restée sur Altazimutale.
- Options : `--port COM3` (port de la raquette), `--baud 9600`, `--tcp-port 4030` (0 = désactivé), `--http-port 8765`, `--no-serial`, `--https` (certificat auto-signé à accepter une fois ; utile seulement pour le GPS ou la caméra sur iPhone via la passerelle), `--local-only`.
- `celeste_bridge.py` (ancien nom) lance toujours la même passerelle, et l'ancienne option `--port 8765` (port HTTP) reste acceptée.
- Sécurité : seules les pages Céleste peuvent utiliser le relais HTTP (même adresse, localhost, memecoinsphere.github.io). Le relais Alpaca est limité aux adresses du réseau local. Le port TCP 4030 est ouvert au réseau local, comme un module Wi-Fi SynScan : `--local-only` ou `--tcp-port 0` sinon. Coupez la passerelle (Ctrl+C) après la séance.
- Chrome sur Android ou PC peut aussi garder le site GitHub et viser la passerelle `http://IP-du-PC:8765`. Chrome 142+ demande alors l'autorisation « appareils du réseau local » : acceptez-la.

### Mode d'emploi rapide
Tout se fait dans un écran unique, le **Mode télescope** : la carte reste visible avec le réticule vert du télescope, et une feuille en bas (à gauche en paysage et sur ordinateur) présente 3 étapes. Les autres panneaux se ferment.
1. Faites l'alignement habituel sur la raquette (ou dans le logiciel de la monture) et vérifiez l'heure et le lieu dans Céleste.
2. Ouvrez le mode : Calques › « 🔭 Mode télescope », le bouton « Télescope » de la barre latérale (une fois connecté), ou « 🔭 Pointer avec le télescope » sur la fiche d'un astre (il est alors présélectionné).
3. **① Connexion** : choisissez le télescope et la liaison, puis **Connecter** (Web Serial ou Bluetooth : choisissez l'appareil dans la fenêtre du navigateur). L'étape se replie en une pastille « Connecté · … » ; touchez-la pour la rouvrir.
4. **② Choisir l'astre** : tapez un nom (Véga, Saturne, M31…), ou prenez-le dans « Visibles maintenant », ou touchez-le sur la carte (pas de grande fiche dans ce mode).
5. **③ Pointer** : le gros bouton indique l'astre et sa hauteur ; pendant le déplacement il montre la distance restante, une durée estimée et une barre de progression. À l'arrivée, si l'objet n'est pas centré : centrez-le avec les flèches (maintenir appuyé), puis **Sync**.
6. **STOP** (en haut de la feuille, toujours visible) arrête tout, immédiatement. « Quitter le mode télescope » revient à la carte normale, sans déconnecter. En fin de séance : « Plus » › Parquer, puis rouvrez la pastille › Déconnecter.

Retour (Android) ou geste retour (iPhone) ferme le mode. Sur ordinateur, Échap envoie STOP ; un 2e Échap dans les 2 secondes quitte le mode. Dans toute l'app, un seul panneau est ouvert à la fois : ouvrir un panneau ferme les autres et la fiche, et le retour ou Échap ferme celui du dessus.

Sécurité : les objets sous l'horizon sont refusés (la hauteur minimale se règle). Le Soleil est refusé sauf si vous cochez « filtre solaire certifié installé ». Une alerte s'affiche si l'objet est à moins de 20° du Soleil levé. Les flèches s'arrêtent dès qu'on relâche, et au plus tard après 20 s ; une monture parquée bloque GoTo et flèches. Le GoTo utilise toujours l'heure réelle, même si le curseur du temps est déplacé.

**Simulateur** : choisissez « Simulateur (aucun matériel) » pour tout essayer sans télescope. La monture fictive a une erreur de pointage volontaire de 0,4°/−0,3°, pour s'entraîner au Sync. La passerelle simule aussi LX200, NexStar, Alpaca et INDI (liaison « Passerelle PC → monture simulée »).

## Vision nocturne et photo du ciel (v17)

Dans le mode caméra, deux boutons : **🌙 Nuit** et **📸 Photo** (aussi dans le menu, « Photo du ciel »).

**Vision nocturne.** La nuit, l'image de la caméra d'un téléphone est presque noire. Céleste empile les images en direct (moyenne glissante, qui efface le bruit) puis les éclaircit, et affiche le résultat à la place de la vidéo : le ciel devient visible à l'écran, avec le ciel calculé superposé comme d'habitude. Quand le pilote de la caméra l'accepte, l'appareil passe en manuel : exposition et ISO au maximum, mise au point fixée à l'infini, cadence abaissée (chaque image intègre plus de lumière). Ce qui a été accepté est écrit sous le bouton. Le mode nuit rouge s'applique à tout, panneau Photo compris.

**Photo (pose longue et série programmée).** Trois réglages, mémorisés :
- **nombre de photos** à programmer (1 à 500) ;
- **durée de chaque photo** (la pose, 0,2 à 120 s) ;
- **intervalle entre les photos** (0 à 600 s).

La durée totale de la série est affichée avant de lancer. Pendant la série : numéro de la photo, barre de progression, temps restant, nombre d'images empilées, gain appliqué, et un bouton d'arrêt. L'écran est maintenu allumé.

**Comment la pose longue est obtenue.** Une page web ne peut pas commander l'obturateur : impossible d'ouvrir vraiment la caméra pendant 8 secondes. Céleste fait la moyenne exacte de toutes les images reçues pendant la pose (à 15 i/s, une pose de 8 s en moyenne 120), ce qui divise le bruit, puis applique un gain. Le résultat est proche d'une pose longue : fond de ciel propre, étoiles plus visibles. Ce n'est pas l'équivalent d'un reflex sur trépied, et les étoiles ne filent pas (les images sont moyennées, pas additionnées dans le temps). **Posez le téléphone** ou utilisez un trépied : pendant la pose, tout mouvement étale l'image.

La **luminosité automatique** règle le gain d'après la luminosité mesurée (jusqu'à ×32) ; on peut la régler à la main. Les photos sont **brutes, sans les noms d'astres** : du JPEG, à la résolution de la caméra (au plus 1920 px de côté).

**Où vont les photos.**

| | APK Android | Navigateur (site web) |
|---|---|---|
| Enregistrement | **direct dans la galerie** (Pictures/Celeste), sans rien toucher | bouton « Enregistrer dans la galerie » → feuille de partage → « Enregistrer les images » |
| Pendant la série | chaque photo part dans la galerie dès qu'elle est prête | les photos s'accumulent, par lots de 20 au partage |
| Option | — | « Télécharger aussi chaque photo au fur et à mesure » (dossier Téléchargements) |

Une page web n'a pas le droit d'écrire dans la galerie : sur le site, un appui sur la feuille de partage reste nécessaire (iPhone : « Enregistrer les images » ; Android : votre galerie). C'est la seule raison pour laquelle l'APK existe. Si le partage de fichiers manque au navigateur, les photos sont téléchargées.

## Application Android (APK)

Le dossier `android/` contient un projet Android complet : l'application web est servie depuis les assets de l'APK sur une origine https (`appassets.androidplatform.net`, nom réservé qui ne sort jamais de l'appareil). Sans ce contexte sécurisé, Android refuserait la caméra, les capteurs et le GPS. Aucune dépendance externe : seulement le SDK Android et le plugin Gradle.

Ce que l'APK apporte par rapport au site :
- **photos écrites directement dans la galerie** (pont `window.CelesteNative`) ;
- écran maintenu allumé pendant une série, même sans Wake Lock ;
- **mode télescope utilisable** : la page peut appeler la passerelle en `http://192.168.x.x` (un site https ne le peut pas, c'est du contenu mixte) ;
- tout est hors ligne dès l'installation, y compris le ciel profond.

**Construction : GitHub Actions.** Le workflow `.github/workflows/android-apk.yml` compile l'APK à chaque envoi sur `main` (ou à la demande, onglet Actions → « APK Céleste » → Run workflow). Gradle recopie lui-même les fichiers web dans les assets : un seul exemplaire dans le dépôt, le site et l'APK restent identiques. L'APK est déposé en artefact de l'exécution **et** attaché à la pré-publication **`apk`** : le lien `…/releases/tag/apk` est stable, à ouvrir depuis le téléphone.

L'APK est signé avec la clé de débogage : à l'installation, Android demande d'autoriser les applications de source inconnue pour le navigateur qui télécharge le fichier. Pour publier sur le Play Store, remplacez `signingConfig signingConfigs.debug` par votre clé.

Compilation locale (avec le SDK Android installé) : `cd android && gradle assembleDebug` ; l'APK sort dans `android/app/build/outputs/apk/debug/`.

## Fichiers
`index.html`, `style.css`, `app.js` (code de l'application), `skydata.js` (catalogue embarqué, distances HYG CC BY-SA 4.0), `astronomy.browser.min.js` (astronomy-engine 2.1.19, MIT), `sw.js`, `manifest.webmanifest`, `icon.svg`, `serve_https.py`, `telescope.js` (contrôle de télescope), `deepsky.json` / `deepsky.json.gz` (ciel profond, chargé à la demande), `celeste-bridge.py` (passerelle PC ; `celeste_bridge.py` = ancien nom, qui la lance), `photo.js` (vision nocturne et photo du ciel), `android/` (projet de l'APK) et `.github/workflows/android-apk.yml` (compilation de l'APK), `LICENSES.txt`.

## Limites connues
- Étoiles limitées à mag ≈ 6 (≈ 5 000 étoiles).
- Ciel profond : les magnitudes d'OpenNGC sont parfois absentes ou estimées (magnitude bleue − 0,7 pour les galaxies) ; distance donnée seulement pour les galaxies dont le décalage vers le rouge est connu.
- Calendrier : rapprochements calculés vus du centre de la Terre (l'écart vu du lieu peut différer de ≈ 1° pour la Lune ; les occultations ne sont pas calculées) ; dates de pic des étoiles filantes d'après la longitude solaire moyenne de l'IMO (les pics réels varient de quelques heures) ; ZHR = taux idéal (on en voit en pratique bien moins).
- Positions des étoiles J2000 sans mouvement propre (écart négligeable à l'œil sur quelques décennies) ; précession/nutation et réfraction appliquées via astronomy-engine.
- Le cap boussole des téléphones est magnétique (déclinaison ≈ 0–1° en France) et sensible aux perturbations : utiliser le curseur « Cap ». Le champ caméra réel varie selon le modèle (curseur « Champ »).
- Télescope : protocoles écrits d'après les documentations publiques (NexStar Communication Protocol, SynScan Serial Communication Protocol v3.3, Meade LX200 Command Set, ASCOM Alpaca, INDI) et testés contre des montures **simulées** (dans le navigateur, dans la passerelle, via un vrai port série virtuel, et une raquette SynScan simulée en version 04.37.03), **jamais sur du vrai matériel**. Le sens des flèches peut être inversé selon la monture. Pas de suivi d'un satellite. Arrêt du suivi impossible sur certaines raquettes LX200 Meade (pas de commande documentée). Pas de commande de parcage dans le protocole NexStar (parquez avec la raquette).
- Mode sans gyroscope : le lissage ajoute un retard d'environ 3° quand on tourne à 10°/s ; un calibrage sur étoile ne compense pas une perturbation magnétique qui change (voiture, rambarde) ; filtre testé sur des flux de capteurs simulés (profil A15), pas sur un vrai A15.
- L'indice 0–5 est une heuristique (la météo n'est disponible que de la veille à J+2) (nuages, humidité, visibilité, vent, pluie) ; il n'intègre ni la turbulence (seeing) ni la pollution lumineuse ; la Lune est indiquée à part.
- Photo : la pose longue est un empilement d'images de la caméra, pas une vraie pose — pas de filé d'étoiles, et le résultat dépend beaucoup de l'appareil (les réglages manuels d'exposition et d'ISO ne sont pas offerts par tous les pilotes ; ce qui a été accepté est affiché). Images perdues si l'application passe en arrière-plan : la série s'arrête. Pas d'empilement avec recalage (les photos d'une série ne sont pas additionnées entre elles), pas de format RAW, pas de soustraction de dark.
- Photo dans le navigateur : l'enregistrement dans la galerie passe obligatoirement par la feuille de partage (une page web n'a pas le droit d'y écrire), par lots de 20 ; seul l'APK Android écrit directement dans la galerie. Les photos en attente sont gardées en mémoire : au-delà d'environ 90 Mo la série s'arrête et demande de les enregistrer.
- APK : compilé et vérifié par GitHub Actions, mais **jamais installé sur un vrai téléphone** par l'auteur de ce code ; signé avec la clé de débogage. Le pont d'enregistrement dans la galerie écrit dans Pictures/Celeste via MediaStore.
- Voie lactée stylisée (procédurale), pas une photographie.
- Optimisations mesurées dans Chromium en émulation (Galaxy A15, processeur bridé ×4), pas sur un vrai téléphone : le rendu GPU réel d'un Mali-G57 diffère.
- Satellites : ombre de la Terre modélisée comme un cylindre (pénombre ignorée), magnitudes estimées (modèle de sphère diffuse), positions TEME non converties en J2000 pour le tracé (écart < 0,3°), Starlink masqués en lecture très accélérée, passages calculés par pas de 60 s (hauteur max ≥ 10°). CelesTrak peut limiter les téléchargements répétés.
