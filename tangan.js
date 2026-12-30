// Mod tangan: kamera mengesan tangan terus pada peranti ini (tiada video dihantar ke mana-mana).
//  satu tangan terbuka (5 jari), tahan di satu tempat  -> tekan
//  dua tangan, gerak kiri kanan / atas bawah           -> pusing;  jauhkan atau rapatkan -> zum
const TAHAN = 900, REHAT = 900, TEPI = 0.17, SABAR = 280; // ms, ms, bahagian tepi kamera yang diabaikan
const jrk = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 0.75, (a.z - b.z) * 0.6);
export function limaJari(t) { // tangan terbuka: hujung jari lebih jauh dari pergelangan berbanding sendi; ibu jari tidak diwajibkan
  const w = t[0]; return [[8, 6], [12, 10], [16, 14], [20, 18]].filter(([h, s]) => jrk(t[h], w) > jrk(t[s], w) * 1.04).length === 4;
}
export async function mulaTangan(api) {
  const kotak = document.createElement('div'); kotak.id = 'cermin'; const vid = document.createElement('video'), kv = document.createElement('canvas'), nota = document.createElement('p'); Object.assign(vid, { muted: true, playsInline: true, autoplay: true }); kotak.append(vid, kv, nota); document.body.append(kotak);
  const titik = document.createElement('div'); titik.id = 'titik'; titik.innerHTML = '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42"/><circle cx="50" cy="50" r="42" pathLength="100"/></svg>'; titik.hidden = true; document.body.append(titik); const gelang = titik.querySelectorAll('circle')[1];
  let hidup = true, aliran = null, pengesan = null, rid = 0; nota.textContent = 'Starting camera';
  const tamat = () => { hidup = false; cancelAnimationFrame(rid); aliran?.getTracks().forEach((t) => t.stop()); try { pengesan?.close(); } catch { /* sudah ditutup */ } kotak.remove(); titik.remove(); api.lepas(); };
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no camera api'), { name: 'TiadaKamera' });
    aliran = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } }, audio: false }); if (!hidup) { tamat(); return tamat; }
    vid.srcObject = aliran; await vid.play(); nota.textContent = 'Loading hand control';
    const { HandLandmarker } = await import('./tangan/vision_bundle.mjs'); const wasm = { wasmLoaderPath: './tangan/vision_wasm_internal.js', wasmBinaryPath: './tangan/vision_wasm_internal.wasm' };
    const buat = (delegate) => HandLandmarker.createFromOptions(wasm, { baseOptions: { modelAssetPath: './tangan/hand_landmarker.task', delegate }, runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: 0.35, minHandPresenceConfidence: 0.35, minTrackingConfidence: 0.35 });
    let enjin = 'CPU'; try { pengesan = await buat('CPU'); } catch { enjin = 'GPU'; pengesan = await buat('GPU'); } kotak.dataset.enjin = enjin; // CPU paling serasi pada semua peranti if (!hidup) { tamat(); return tamat; }
  } catch (e) { tamat(); throw e; }
  const papar = (x) => { if (nota.textContent !== x) nota.textContent = x; }; papar('Show your hand to the camera'); kv.width = 320; kv.height = 240; const c = kv.getContext('2d');
  let px = null, py = 0, kunci = null, mula = 0, rehat = 0, dua = null, duaHilang = 0, hilang = 0, vMasa = -1, lepasKesan = 0, gagal = 0, nampak = 0; const RANGKA = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 13, 17, 0], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
  const tepi = (v) => Math.min(1, Math.max(0, (v - TEPI) / (1 - 2 * TEPI))), henti = () => { kunci = null; gelang.style.strokeDashoffset = 100; };
  function gelung() {
    if (!hidup) return; rid = requestAnimationFrame(gelung); if (vid.currentTime === vMasa || vid.readyState < 2) return; vMasa = vid.currentTime; const kini = performance.now(); if (kini - lepasKesan < 40) return; lepasKesan = kini; let R; try { R = pengesan.detectForVideo(vid, kini).landmarks; gagal = 0; } catch (e) { if (++gagal === 10) { console.warn(e); papar('Hand control stopped. Turn it off and on again.'); } return; }
    c.clearRect(0, 0, 320, 240); c.lineWidth = 4; c.lineCap = c.lineJoin = 'round'; for (const t of R) { c.strokeStyle = limaJari(t) ? '#ffc531' : '#ffffff'; for (const j of RANGKA) { c.beginPath(); j.forEach((i, n) => c[n ? 'lineTo' : 'moveTo']((1 - t[i].x) * 320, t[i].y * 240)); c.stroke(); } }
    proses(R.map((t) => ({ x: 1 - (t[0].x + t[9].x * 2) / 3, y: (t[0].y + t[9].y * 2) / 3, buka: limaJari(t) })), kini);
  }
  function proses(T, kini) {
    if (T.length > 1) { // dua tangan: pusing dan zum
      const [a, b] = T, m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, j: Math.max(0.08, Math.hypot(a.x - b.x, a.y - b.y)) }; duaHilang = 0; henti(); titik.hidden = true; api.tinggal(); papar('Two hands: move to turn, spread to zoom');
      if (dua) { const f = 0.45, n = { x: dua.x + (m.x - dua.x) * f, y: dua.y + (m.y - dua.y) * f, j: dua.j + (m.j - dua.j) * f }; api.pusing((n.x - dua.x) * -4.4, (n.y - dua.y) * -2.2, Math.pow(dua.j / n.j, 0.9)); dua = n; } else dua = m; rehat = kini + 700; px = null; return;
    }
    if (dua && ++duaHilang < 8) return; dua = null;
    const h = T[0]; if (!h) { if (++hilang > 6) { henti(); titik.hidden = true; px = null; api.tinggal(); papar('No hand seen. Move closer, facing the camera'); } return; } hilang = 0;
    const x = tepi(h.x) * innerWidth, y = tepi(h.y * 1.02) * innerHeight; if (px === null) { px = x; py = y; } const d = Math.hypot(x - px, y - py), k = Math.min(0.75, 0.14 + d / 260); px += (x - px) * k; py += (y - py) * k; // licin bila diam, pantas bila bergerak
    titik.hidden = false; titik.style.transform = `translate(${px}px,${py}px)`; const s = kini < rehat ? null : api.cari(px, py); titik.classList.toggle('ada', !!s && h.buka);
    if (!h.buka) { papar('Open all 5 fingers to select'); if (kini - nampak > SABAR) henti(); return; } papar(s ? 'Hold still to open' : 'Point at a level or class');
    if (!s || (kunci && kunci !== s.id)) { if (kini - nampak > SABAR) { henti(); if (s) { kunci = s.id; mula = kini; nampak = kini; } } return; } nampak = kini; if (!kunci) { henti(); kunci = s.id; mula = kini; return; }
    const p = (kini - mula) / TAHAN; gelang.style.strokeDashoffset = 100 - Math.min(1, p) * 100; if (p >= 1) { henti(); rehat = kini + REHAT; titik.classList.add('tekan'); setTimeout(() => titik.classList.remove('tekan'), 350); s.tekan(); }
  }
  gelung(); tamat.proses = proses; return tamat;
}
