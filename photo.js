/* Céleste — Vision nocturne (caméra) et photo du ciel (pose longue + intervallomètre).

   Une page web ne peut pas commander l'obturateur d'un téléphone : la « pose longue » est obtenue
   en empilant les images de la caméra (moyenne exacte, qui efface le bruit) puis en appliquant un
   gain additif. Résultat proche d'une pose longue : fond de ciel propre, étoiles plus visibles.
   En plus, quand le pilote le permet, la caméra est passée en manuel (ISO et temps d'exposition au
   maximum, mise au point à l'infini, cadence réduite pour intégrer plus de lumière par image).

   Enregistrement des photos, par ordre de préférence :
     1. APK Android : pont natif window.CelesteNative.savePhoto → écriture directe dans la galerie,
        sans aucune manipulation (Pictures/Céleste) ;
     2. navigateur : feuille de partage (navigator.share avec fichiers) → « Enregistrer les images » ;
     3. repli : téléchargement des fichiers.

   Dépend de window.__celeste (app.js) pour l'état du mode caméra. Aucun réglage de l'app n'est modifié. */
(() => {
'use strict';

const $ = id => document.getElementById(id);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const pad = n => String(n).padStart(2, '0');
const App = () => window.__celeste || null;
const Native = () => (window.CelesteNative && typeof window.CelesteNative.savePhoto === 'function') ? window.CelesteNative : null;
const toast = (m, ms) => { const a = App(); if (a && a.toast) a.toast(m, ms); };
const camOn = () => { const a = App(); return !!(a && a.AR && a.AR.on && a.AR.camera); };

const KEY = 'celeste.photo.v1';
const MAXMEM = 90 * 1024 * 1024; // garde-fou mémoire pour les photos en attente de partage

const P = {
  /* réglages mémorisés */
  n: 10,            // nombre de photos à programmer
  expo: 4,          // durée (pose) de chaque photo, en secondes
  gap: 2,           // intervalle entre deux photos, en secondes
  autoGain: true,   // luminosité automatique
  gain: 4,          // gain manuel (×) si autoGain = false
  nvGain: 4,        // gain de l'aperçu « vision nocturne » si autoGain = false
  nvStack: 8,       // nombre d'images moyennées dans l'aperçu
  autoDl: false,    // télécharger aussi chaque photo au fur et à mesure
  png: true,        // enregistrer sans perte (PNG) plutôt qu'en JPEG
  nv: false,        // vision nocturne de l'aperçu

  /* série en cours */
  run: false, shot: 0, phase: 'idle', tPhase: 0, frames: 0, capT0: 0,
  shots: [], bytes: 0, saved: 0, nat: 0,
  acc: null, nva: null, out: null, vw: 0, vh: 0,
  vfc: 0, raf: 0, timer: 0, wake: null, manual: '', lastLum: 0, lumT: 0, gainCur: 1, err: '', key: ''
};

/* ---------- réglages mémorisés ---------- */
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}');
    ['n', 'expo', 'gap', 'gain', 'nvGain', 'nvStack'].forEach(k => { if (typeof s[k] === 'number' && isFinite(s[k])) P[k] = s[k]; });
    ['autoGain', 'autoDl', 'png'].forEach(k => { if (typeof s[k] === 'boolean') P[k] = s[k]; });
    P.n = clamp(Math.round(P.n), 1, 500); P.expo = clamp(P.expo, 0.2, 120); P.gap = clamp(P.gap, 0, 600);
    P.gain = clamp(P.gain, 1, 32); P.nvGain = clamp(P.nvGain, 1, 32); P.nvStack = clamp(Math.round(P.nvStack), 1, 32);
  } catch (e) {}
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify({ n: P.n, expo: P.expo, gap: P.gap, autoGain: P.autoGain, gain: P.gain, nvGain: P.nvGain, nvStack: P.nvStack, autoDl: P.autoDl, png: P.png })); } catch (e) {}
}

/* ---------- caméra ---------- */
function videoEl() { return $('camera'); }
function track() { const a = App(); const s = a && a.AR && a.AR.stream; const t = s && s.getVideoTracks ? s.getVideoTracks() : null; return t && t[0] ? t[0] : null; }
function caps() { const t = track(); try { return (t && t.getCapabilities) ? t.getCapabilities() : {}; } catch (e) { return {}; } }

/* Caméra en manuel : le plus de lumière possible. Tout est optionnel — on n'envoie que ce que le pilote annonce. */
function applyManual(on) {
  const t = track(); if (!t || !t.applyConstraints) { P.manual = ''; return Promise.resolve(); }
  const c = caps(), adv = [], got = [];
  if (on) {
    if (c.exposureMode && c.exposureMode.indexOf('manual') >= 0) { adv.push({ exposureMode: 'manual' }); got.push('exposition manuelle'); }
    if (c.exposureTime && c.exposureTime.max) { adv.push({ exposureTime: c.exposureTime.max }); got.push('temps d\'exposition max'); }
    if (c.iso && c.iso.max) { adv.push({ iso: c.iso.max }); got.push('ISO ' + Math.round(c.iso.max)); }
    if (c.exposureCompensation && c.exposureCompensation.max) adv.push({ exposureCompensation: c.exposureCompensation.max });
    if (c.focusMode && c.focusMode.indexOf('manual') >= 0) { adv.push({ focusMode: 'manual' }); got.push('mise au point fixe'); }
    if (c.focusDistance && c.focusDistance.max) adv.push({ focusDistance: c.focusDistance.max }); // le plus loin = l'infini
    if (c.whiteBalanceMode && c.whiteBalanceMode.indexOf('manual') >= 0) adv.push({ whiteBalanceMode: 'manual' });
    // cadence basse : chaque image intègre plus longtemps (gros gain réel sur les capteurs de téléphone)
    if (c.frameRate && c.frameRate.min) { const f = clamp(c.frameRate.min, 5, 15); adv.push({ frameRate: { ideal: f, max: Math.max(f, 15) } }); got.push(Math.round(f) + ' i/s'); }
    // définition maximale que le flux vidéo accepte (bien plus basse que le capteur, voir le README)
    if (c.width && c.width.max && c.height && c.height.max) {
      adv.push({ width: { ideal: c.width.max }, height: { ideal: c.height.max } });
      got.push(c.width.max + '×' + c.height.max);
    }
  } else {
    if (c.exposureMode && c.exposureMode.indexOf('continuous') >= 0) adv.push({ exposureMode: 'continuous' });
    if (c.focusMode && c.focusMode.indexOf('continuous') >= 0) adv.push({ focusMode: 'continuous' });
    if (c.whiteBalanceMode && c.whiteBalanceMode.indexOf('continuous') >= 0) adv.push({ whiteBalanceMode: 'continuous' });
    if (c.frameRate && c.frameRate.max) adv.push({ frameRate: { ideal: Math.min(30, c.frameRate.max) } });
  }
  P.manual = on ? got.join(' · ') : '';
  if (!adv.length) return Promise.resolve();
  return t.applyConstraints({ advanced: adv }).catch(() => { P.manual = on ? 'réglages manuels refusés par la caméra' : ''; });
}

/* ---------- tampons et empilement ---------- */
function buf(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function ctx2(c, read) { return c.getContext('2d', read ? { willReadFrequently: true } : undefined); }

/* Pleine résolution du flux : on ne réduit que si l'image dépasse le garde-fou mémoire
   (trois tampons de cette taille coexistent ; au-delà, le navigateur du téléphone s'effondre). */
const MAXPIX = 16e6;
function sizeFromVideo() {
  const v = videoEl(), w = v && v.videoWidth || 0, h = v && v.videoHeight || 0;
  if (!w || !h) return null;
  const k = Math.min(1, Math.sqrt(MAXPIX / (w * h)));
  return { w: Math.max(2, Math.round(w * k)), h: Math.max(2, Math.round(h * k)) };
}

/* Gain additif : G copies de l'image s'additionnent, donc l'image est G fois plus lumineuse. */
function blitGain(src, dst, g, sx, sy, sw, sh) {
  const c = ctx2(dst), W = dst.width, H = dst.height;
  c.globalCompositeOperation = 'copy'; c.globalAlpha = 1;
  c.drawImage(src, sx, sy, sw, sh, 0, 0, W, H);
  const gg = clamp(g, 1, 32);
  if (gg > 1.01) {
    c.globalCompositeOperation = 'lighter';
    const whole = Math.floor(gg), frac = gg - whole;
    for (let k = 1; k < whole; k++) c.drawImage(src, sx, sy, sw, sh, 0, 0, W, H);
    if (frac > 0.02) { c.globalAlpha = frac; c.drawImage(src, sx, sy, sw, sh, 0, 0, W, H); c.globalAlpha = 1; }
  }
  c.globalCompositeOperation = 'source-over';
}

/* Luminance moyenne, lue sur une vignette 8×8 (assez pour régler le gain, négligeable en temps) */
const probe = buf(8, 8);
function meanLum(src, sw, sh) {
  try {
    const c = ctx2(probe, true);
    c.globalCompositeOperation = 'copy'; c.globalAlpha = 1;
    c.drawImage(src, 0, 0, sw, sh, 0, 0, 8, 8);
    const d = c.getImageData(0, 0, 8, 8).data; let s = 0;
    for (let i = 0; i < d.length; i += 4) s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    return s / (d.length / 4);
  } catch (e) { return 0; }
}
function autoGainFor(lum) { return clamp(48 / Math.max(lum, 0.6), 1, 32); }

/* Recadrage « cover » : on remplit l'écran sans déformer, comme object-fit:cover de la vidéo */
function coverRect(vw, vh, cw, ch) {
  const s = Math.max(cw / vw, ch / vh), sw = cw / s, sh = ch / s;
  return { sx: (vw - sw) / 2, sy: (vh - sh) / 2, sw, sh };
}

/* ---------- aperçu « vision nocturne » ---------- */
function nvCanvas() { return $('camnight'); }
function nvSize() {
  const c = nvCanvas(); if (!c) return null;
  const w = Math.max(2, Math.round(c.clientWidth)), h = Math.max(2, Math.round(c.clientHeight)); // 1 px CSS = 1 px : c'est une image de fond
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  return c;
}
function nvSet(on) {
  P.nv = !!on;
  document.body.classList.toggle('camnight', P.nv && camOn());
  const b = $('nvBtn'); if (b) { b.classList.toggle('on', P.nv); b.setAttribute('aria-pressed', P.nv ? 'true' : 'false'); }
  if (P.nv) { applyManual(true); startLoop(); } else if (!P.run) { applyManual(false); P.nva = null; }
  renderSheet();
}

/* ---------- boucle : une passe par image de la caméra ---------- */
function onFrame() {
  P.vfc = 0; P.raf = 0;
  const v = videoEl();
  if (!camOn() || !v || v.readyState < 2) { document.body.classList.remove('camnight'); if (P.run) abort('Caméra arrêtée'); return; }
  const sz = sizeFromVideo();
  if (sz) {
    if (P.vw !== sz.w || P.vh !== sz.h) { P.vw = sz.w; P.vh = sz.h; P.acc = null; P.nva = null; P.out = null; }

    /* aperçu : moyenne glissante (efface le bruit) puis gain */
    if (P.nv) {
      if (!P.nva) { P.nva = buf(P.vw, P.vh); ctx2(P.nva).drawImage(v, 0, 0, P.vw, P.vh); }
      const c = ctx2(P.nva);
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1 / clamp(P.nvStack, 1, 32);
      c.drawImage(v, 0, 0, P.vw, P.vh);
      c.globalAlpha = 1;
      const dst = nvSize();
      if (dst) {
        const now = performance.now();
        if (P.autoGain && now - P.lumT > 700) { P.lumT = now; P.lastLum = meanLum(P.nva, P.vw, P.vh); P.gainCur = autoGainFor(P.lastLum); }
        const r = coverRect(P.vw, P.vh, dst.width, dst.height);
        blitGain(P.nva, dst, P.autoGain ? P.gainCur : P.nvGain, r.sx, r.sy, r.sw, r.sh);
      }
    }

    /* photo en cours : moyenne exacte des images de la pose */
    if (P.run && P.phase === 'capture') {
      if (!P.acc) { P.acc = buf(P.vw, P.vh); ctx2(P.acc).drawImage(v, 0, 0, P.vw, P.vh); P.frames = 1; }
      else {
        const c = ctx2(P.acc);
        c.globalCompositeOperation = 'source-over';
        c.globalAlpha = 1 / (P.frames + 1); // moyenne courante exacte
        c.drawImage(v, 0, 0, P.vw, P.vh);
        c.globalAlpha = 1;
        P.frames++;
      }
    }
  }
  if (P.nv || P.run) startLoop();
}
function startLoop() {
  const v = videoEl(); if (!v || P.vfc || P.raf) return;
  if (v.requestVideoFrameCallback) P.vfc = v.requestVideoFrameCallback(() => onFrame()); // une passe par image réelle
  else P.raf = requestAnimationFrame(() => onFrame());
}

/* ---------- une photo ---------- */
function fileName(d, expo, ext) {
  return 'celeste_' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '_' +
    pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds()) + '_' + String(expo).replace('.', ',') + 's.' + (ext || 'jpg');
}
function finishShot() {
  if (!P.acc || !P.frames) { toast('Aucune image reçue de la caméra', 4000); return Promise.resolve(false); }
  if (!P.out || P.out.width !== P.vw || P.out.height !== P.vh) P.out = buf(P.vw, P.vh);
  const lum = meanLum(P.acc, P.vw, P.vh);
  const g = P.autoGain ? autoGainFor(lum) : P.gain;
  P.gainCur = g;
  blitGain(P.acc, P.out, g, 0, 0, P.vw, P.vh);
  const png = P.png;
  const name = fileName(new Date(), P.expo, png ? 'png' : 'jpg'), frames = P.frames;
  P.acc = null; P.frames = 0;
  return new Promise(res => {
    // PNG = sans perte (aucun artefact de compression sur un ciel sombre), mais fichiers lourds
    P.out.toBlob(b => {
      if (!b) { res(false); return; }
      keep(b, name, frames).then(() => res(true));
    }, png ? 'image/png' : 'image/jpeg', png ? undefined : 0.95);
  });
}

/* Enregistrement : galerie native (APK) sinon mise de côté pour le partage */
function keep(blob, name, frames) {
  const nat = Native();
  const rec = { name, frames, t: Date.now(), size: blob.size };
  if (nat) {
    return blobToBase64(blob).then(b64 => {
      let ok = false;
      try { ok = nat.savePhoto(b64, name) !== false; } catch (e) { ok = false; }
      if (ok) { P.nat++; P.saved++; rec.gallery = true; P.shots.push(rec); return; }
      rec.blob = blob; P.bytes += blob.size; P.shots.push(rec); maybeDl(blob, name);
    }).catch(() => { rec.blob = blob; P.bytes += blob.size; P.shots.push(rec); });
  }
  rec.blob = blob; P.bytes += blob.size; P.shots.push(rec); maybeDl(blob, name);
  if (P.bytes > MAXMEM) { P.err = 'Mémoire presque pleine : enregistrez les photos, la série s\'arrête.'; stop(true); }
  return Promise.resolve();
}
function maybeDl(blob, name) { if (P.autoDl) { dl(blob, name); P.saved++; } }
function dl(blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 20000);
}
function blobToBase64(b) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => { const s = String(r.result); res(s.slice(s.indexOf(',') + 1)); };
    r.onerror = () => rej(r.error); r.readAsDataURL(b);
  });
}

/* ---------- série (intervallomètre) ---------- */
function start() {
  if (P.run) return;
  if (!camOn()) { toast('Le mode caméra doit être actif (et la caméra autorisée) pour photographier.', 5000); return; }
  P.run = true; P.shot = 0; P.err = ''; P.acc = null; P.frames = 0;
  P.shots = []; P.bytes = 0; P.saved = 0; P.nat = 0;
  applyManual(true); wakeOn(); startLoop();
  nextShot();
  if (!P.timer) P.timer = setInterval(tick, 200);
  renderSheet();
}
function nextShot() {
  P.shot++;
  P.phase = 'capture'; P.tPhase = performance.now() + P.expo * 1000; P.capT0 = performance.now();
  P.acc = null; P.frames = 0;
  if (P.shot === 1) toast('Série lancée : posez le téléphone, ne le bougez plus.', 4500);
  patchProg();
}
/* Pendant la série : on ne réécrit que les textes qui bougent (pas tout le panneau, 5 fois par seconde) */
function phaseTxt(left) {
  return P.phase === 'capture' ? 'Pose ' + P.expo + ' s — ' + dur(left) + ' restantes · ' + P.frames + ' images empilées'
    : P.phase === 'save' ? 'Enregistrement…'
      : 'Pause — photo suivante dans ' + dur(left);
}
function patchProg() {
  const h = $('phRunH'); if (!h) return;
  const left = Math.max(0, (P.tPhase - performance.now()) / 1000);
  h.textContent = 'Photo ' + P.shot + ' / ' + P.n;
  const s1 = $('phSub1'); if (s1) s1.textContent = phaseTxt(left);
  const s2 = $('phSub2'); if (s2) s2.textContent = 'Gain ×' + P.gainCur.toFixed(1) + (P.manual ? ' · caméra : ' + P.manual : '');
  const b = $('phBarI'); if (b) b.style.width = (P.phase === 'capture' ? clamp(100 * (1 - left / Math.max(P.expo, 0.001)), 0, 100) : (P.phase === 'wait' ? 0 : 100)).toFixed(0) + '%';
}
function tick() {
  if (!P.run) return;
  if (!camOn()) { abort('Caméra arrêtée'); return; }
  const now = performance.now();
  if (P.phase === 'capture') {
    if (now >= P.tPhase && P.frames > 0) {
      P.phase = 'save';
      finishShot().then(() => {
        if (!P.run) return;
        if (P.shot >= P.n) { stop(false); return; }
        P.phase = 'wait'; P.tPhase = performance.now() + P.gap * 1000;
        if (P.gap <= 0) nextShot();
        renderSheet();
      });
    } else if (now >= P.tPhase + 3000 && !P.frames) { abort('Aucune image reçue de la caméra'); return; }
  } else if (P.phase === 'wait' && now >= P.tPhase) nextShot();
  patchProg();
}
function stop(partial) {
  const had = P.shot;
  P.run = false; P.phase = 'idle';
  if (P.timer) { clearInterval(P.timer); P.timer = 0; }
  wakeOff();
  if (!P.nv) applyManual(false);
  renderSheet();
  const left = P.shots.filter(s => s.blob).length;
  if (P.nat && !left) toast('✔ ' + P.nat + (P.nat > 1 ? ' photos enregistrées' : ' photo enregistrée') + ' dans la galerie', 5000);
  else if (left) toast((partial ? 'Série arrêtée' : 'Série terminée') + ' : ' + left + (left > 1 ? ' photos prêtes' : ' photo prête') + ' — touchez « Enregistrer dans la galerie ».', 7000);
  else if (!had) toast('Aucune photo prise', 3000);
}
function abort(why) { P.err = why; stop(true); toast('Série interrompue : ' + why, 5000); }
function wakeOn() {
  const nat = Native(); // APK : l'écran est tenu allumé par le système, sans Wake Lock web
  if (nat && typeof nat.keepAwake === 'function') { try { nat.keepAwake(true); } catch (e) {} }
  if (!('wakeLock' in navigator) || P.wake) return;
  navigator.wakeLock.request('screen').then(l => { P.wake = l; l.addEventListener('release', () => { P.wake = null; }); }).catch(() => {});
}
function wakeOff() {
  const nat = Native();
  if (nat && typeof nat.keepAwake === 'function') { try { nat.keepAwake(false); } catch (e) {} }
  if (P.wake) { try { P.wake.release(); } catch (e) {} P.wake = null; }
}

/* ---------- enregistrement dans la galerie ---------- */
function saveAll() {
  const pend = P.shots.filter(s => s.blob);
  if (!pend.length) { toast(P.nat ? 'Tout est déjà dans la galerie.' : 'Aucune photo à enregistrer', 3000); return; }
  const nat = Native();
  if (nat) { // APK : écriture directe, aucune manipulation
    let i = 0, ok = 0;
    const step = () => {
      if (i >= pend.length) {
        toast(ok ? '✔ ' + ok + (ok > 1 ? ' photos enregistrées dans la galerie' : ' photo enregistrée dans la galerie') : 'Enregistrement refusé par le système', 5000);
        renderSheet(); return;
      }
      const s = pend[i++];
      blobToBase64(s.blob).then(b64 => {
        let r = false; try { r = nat.savePhoto(b64, s.name) !== false; } catch (e) { r = false; }
        if (r) { ok++; P.nat++; P.saved++; s.gallery = true; P.bytes -= s.size; delete s.blob; }
        step();
      }).catch(step);
    };
    step(); return;
  }
  const files = pend.map(s => new File([s.blob], s.name, { type: s.blob.type || 'image/jpeg' }));
  if (navigator.canShare && navigator.share && navigator.canShare({ files: files.slice(0, 1) })) {
    const batch = files.slice(0, 20); // les feuilles de partage refusent les très gros lots
    navigator.share({ files: batch, title: 'Céleste — photos du ciel' })
      .then(() => { toast(files.length > batch.length ? 'Lot de ' + batch.length + ' envoyé. Recommencez pour les ' + (files.length - batch.length) + ' suivantes.' : 'Choisissez « Enregistrer les images » pour les mettre dans la galerie.', 6000); })
      .catch(() => {});
    return;
  }
  pend.forEach((s, k) => setTimeout(() => dl(s.blob, s.name), k * 350));
  toast('Partage indisponible : ' + pend.length + (pend.length > 1 ? ' fichiers téléchargés' : ' fichier téléchargé') + ' (dossier Téléchargements).', 6000);
}
function clearShots() {
  P.shots = []; P.bytes = 0; P.saved = 0; P.nat = 0; P.err = ''; renderSheet();
}

/* ---------- interface ---------- */
function dur(s) { s = Math.max(0, Math.round(s)); return s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + pad(s % 60) + ' s'; }
function totalSec() { return P.n * P.expo + Math.max(0, P.n - 1) * P.gap; }
function sheet() { return $('photoSheet'); }

function renderSheet() {
  const el = sheet(); if (!el || el.classList.contains('hidden')) return;
  const body = $('photoBody'); if (!body) return;
  const nat = !!Native(), pend = P.shots.filter(s => s.blob).length;
  const canShare = !!(navigator.canShare && navigator.share);
  let prog = '';
  if (P.run) {
    const left = Math.max(0, (P.tPhase - performance.now()) / 1000);
    const pct = P.phase === 'capture' ? clamp(100 * (1 - left / Math.max(P.expo, 0.001)), 0, 100) : (P.phase === 'wait' ? 0 : 100);
    prog = `<div class="ph-run">
      <div class="ph-run-h" id="phRunH">Photo ${P.shot} / ${P.n}</div>
      <div class="ph-bar"><i id="phBarI" style="width:${pct.toFixed(0)}%"></i></div>
      <div class="ph-sub" id="phSub1">${phaseTxt(left)}</div>
      <div class="ph-sub muted" id="phSub2">Gain ×${P.gainCur.toFixed(1)}${P.manual ? ' · caméra : ' + P.manual : ''}</div>
      <button class="btn accent" id="phStop">■ Arrêter la série</button>
    </div>`;
  }
  body.innerHTML = `
    ${prog}
    <div class="ph-row"><button class="btn${P.nv ? ' on' : ''}" id="phNv" aria-pressed="${P.nv}">🌙 Vision nocturne ${P.nv ? ': activée' : ': éteinte'}</button></div>
    <p class="fine">Empile les images de la caméra en direct et éclaircit l'aperçu : le ciel noir devient visible à l'écran. ${P.nv && P.manual ? 'Caméra : ' + P.manual + '.' : ''}</p>
    ${P.run ? '' : `
    <div class="ph-f"><label for="phN">Nombre de photos</label><div class="ph-in"><input id="phN" type="number" min="1" max="500" step="1" value="${P.n}" inputmode="numeric"><span class="muted">photos</span></div></div>
    <div class="ph-f"><label for="phE">Durée de chaque photo (pose)</label><div class="ph-in"><input id="phE" type="number" min="0.2" max="120" step="0.2" value="${P.expo}" inputmode="decimal"><span class="muted">secondes</span></div></div>
    <div class="ph-f"><label for="phG">Intervalle entre les photos</label><div class="ph-in"><input id="phG" type="number" min="0" max="600" step="1" value="${P.gap}" inputmode="numeric"><span class="muted">secondes</span></div></div>
    <p class="ph-tot">Durée totale de la série : <b>${dur(totalSec())}</b></p>
    <label class="ph-ck"><input type="checkbox" id="phAuto" ${P.autoGain ? 'checked' : ''}> Luminosité automatique</label>
    ${P.autoGain ? '' : `<div class="ph-f"><label for="phGain">Gain (luminosité)</label><div class="ph-in"><input id="phGain" type="range" min="1" max="32" step="0.5" value="${P.gain}"><b id="phGainVal">×${P.gain}</b></div></div>`}
    <label class="ph-ck"><input type="checkbox" id="phPng" ${P.png ? 'checked' : ''}> Enregistrer sans perte (PNG) — fichiers plus lourds</label>
    <label class="ph-ck"><input type="checkbox" id="phDl" ${P.autoDl ? 'checked' : ''}> Télécharger aussi chaque photo au fur et à mesure</label>
    <p class="fine">Définition : <b>${P.vw ? P.vw + ' × ' + P.vh + ' (' + (P.vw * P.vh / 1e6).toFixed(1) + ' Mpx)' : 'inconnue tant que la caméra n\'a pas démarré'}</b>. C'est le maximum que le navigateur accepte de sortir du flux vidéo — très en deçà des mégapixels du capteur, qui ne sont accessibles qu'à l'application Appareil photo du téléphone. Aucun navigateur ne donne de RAW.</p>
    <div class="ph-act"><button class="btn accent" id="phStart" ${camOn() ? '' : 'disabled'}>● Lancer la série</button></div>
    ${camOn() ? '' : '<p class="fine">Le mode caméra doit être actif : touchez « Caméra » puis revenez ici.</p>'}
    `}
    ${P.shots.length ? `<div class="ph-shots">
      <div class="ph-run-h">${P.shots.length} photo${P.shots.length > 1 ? 's' : ''} ${P.nat ? '· ' + P.nat + ' dans la galerie ' : ''}${pend ? '· ' + pend + ' en attente' : ''}</div>
      ${pend ? `<button class="btn accent" id="phSave">⬇ Enregistrer ${pend > 1 ? 'les ' + pend + ' photos' : 'la photo'} dans la galerie</button>` : ''}
      ${pend && !nat && canShare ? '<p class="fine">La feuille de partage s\'ouvre : choisissez « Enregistrer les images » (iPhone) ou votre galerie (Android).</p>' : ''}
      ${pend && !nat && !canShare ? '<p class="fine">Ce navigateur ne sait pas partager de fichiers : les photos seront téléchargées.</p>' : ''}
      <button class="btn small" id="phClear">Vider la liste</button>
    </div>` : ''}
    ${P.err ? `<p class="fine" style="color:#ff9f8a">${P.err}</p>` : ''}
    <p class="fine">Pose longue par empilement : la caméra d'un téléphone ne peut pas être ouverte plusieurs secondes depuis une page web. Céleste moyenne toutes les images de la pose (le bruit disparaît) puis éclaircit. ${nat ? 'Enregistrement direct dans la galerie (Pictures/Céleste).' : 'Dans l\'APK Android, l\'enregistrement dans la galerie est automatique.'}</p>
    <p class="fine">Photo brute de la caméra, sans les noms d'astres. Posez le téléphone (ou utilisez un trépied) : pendant la pose, tout mouvement étale les étoiles.</p>`;

  const on = (id, ev, fn) => { const e = $(id); if (e) e[ev] = fn; };
  on('phNv', 'onclick', () => nvSet(!P.nv));
  on('phStart', 'onclick', start);
  on('phStop', 'onclick', () => stop(true));
  on('phSave', 'onclick', saveAll);
  on('phClear', 'onclick', clearShots);
  on('phAuto', 'onchange', e => { P.autoGain = e.target.checked; save(); renderSheet(); });
  on('phDl', 'onchange', e => { P.autoDl = e.target.checked; save(); });
  on('phPng', 'onchange', e => { P.png = e.target.checked; save(); });
  const numIn = (id, k, lo, hi, round) => on(id, 'onchange', e => {
    let v = parseFloat(String(e.target.value).replace(',', '.'));
    if (!isFinite(v)) v = P[k];
    P[k] = clamp(round ? Math.round(v) : v, lo, hi); e.target.value = P[k]; save(); renderSheet();
  });
  numIn('phN', 'n', 1, 500, true); numIn('phE', 'expo', 0.2, 120, false); numIn('phG', 'gap', 0, 600, true);
  // pendant le glissement : on ne met à jour que l'étiquette, sinon le curseur perdrait le doigt
  on('phGain', 'oninput', e => { P.gain = +e.target.value; const v = $('phGainVal'); if (v) v.textContent = '×' + P.gain; });
  on('phGain', 'onchange', () => save());
}

function open() {
  const el = sheet(); if (!el) return;
  ['calSheet', 'ngTips'].forEach(i => { const e = $(i); if (e) e.classList.add('hidden'); });
  el.classList.remove('hidden');
  renderSheet();
}
function close() { const el = sheet(); if (el) el.classList.add('hidden'); }
function isOpen() { const el = sheet(); return !!el && !el.classList.contains('hidden'); }
function toggle() { const el = sheet(); if (!el) return; if (el.classList.contains('hidden')) open(); else close(); }

/* Entrée depuis le menu : le mode caméra d'abord, la feuille ensuite */
function openWithCamera() {
  const a = App();
  if (a && a.AR && a.AR.on) { open(); return; }
  const b = $('arBtn'); if (b) b.click();          // la demande caméra doit partir du geste de l'utilisateur (iOS)
  setTimeout(open, 350);
}

/* ---------- branchement ---------- */
let bound = false;
load();
document.addEventListener('DOMContentLoaded', bind);
if (document.readyState !== 'loading') bind();
function bind() {
  if (bound) return; bound = true;
  const c = $('photoClose'); if (c) c.onclick = close;
  const nb = $('nvBtn'); if (nb) nb.onclick = () => nvSet(!P.nv);
  const pb = $('photoBtn'); if (pb) pb.onclick = toggle;
  // le mode caméra s'ouvre et se ferme ailleurs : on suit la classe du body
  if (window.MutationObserver) new MutationObserver(() => {
    const ar = document.body.classList.contains('ar');
    document.body.classList.toggle('camnight', P.nv && camOn());
    if (!ar) { if (P.run) abort('Mode caméra quitté'); close(); P.nva = null; }
    else if (P.nv) startLoop();
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (P.run) abort('Application mise en arrière-plan'); P.nva = null; }
    else { if (P.nv && camOn()) { applyManual(true); startLoop(); } }
  });
  window.addEventListener('beforeunload', wakeOff);
  // Échap ferme la feuille Photo avant tout le reste (même logique que les autres feuilles du mode caméra)
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !e.defaultPrevented && isOpen()) { e.preventDefault(); close(); }
  }, true);
}

window.CELESTE_PHOTO = {
  open, close, isOpen, openWithCamera, toggle, start, stop, saveAll, nvSet, renderSheet,
  state: () => ({ nv: P.nv, run: P.run, shot: P.shot, n: P.n, expo: P.expo, gap: P.gap, phase: P.phase, frames: P.frames, shots: P.shots.length, w: P.vw, h: P.vh, mpx: +(P.vw * P.vh / 1e6).toFixed(2), png: P.png, pending: P.shots.filter(s => s.blob).length, gallery: P.nat, bytes: P.bytes, gain: P.gainCur, auto: P.autoGain, manual: P.manual, native: !!Native(), total: totalSec(), err: P.err }),
  /* exposé pour les tests : fonctions pures */
  _f: { fileName, coverRect, autoGainFor, totalSec, dur, load, save }
};
})();
