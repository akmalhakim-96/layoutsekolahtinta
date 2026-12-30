// Mod tangan: kamera mengesan tangan terus pada peranti ini (tiada video dihantar ke mana-mana).
//  satu tangan terbuka (5 jari), tahan di satu tempat  -> tekan
//  satu tangan digenggam, kemudian digerakkan           -> pegang dan pusing
//  dua tangan, gerak kiri kanan / atas bawah            -> pusing;  jauhkan atau rapatkan -> zum
// Pengesanan berjalan dalam tangan/pekerja.js; penunjuk dan pusingan dilicinkan pada setiap bingkai skrin.
const TAHAN = 900, REHAT = 900, TEPI = 0.17, SABAR = 280; // ms, ms, bahagian tepi kamera yang diabaikan, ms
const PILIHAN = { runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: 0.35, minHandPresenceConfidence: 0.35, minTrackingConfidence: 0.35 };
const HUJUNG = [[8, 6], [12, 10], [16, 14], [20, 18]], TAPAK = [0, 5, 9, 13, 17];
const jrk = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 0.75, (a.z - b.z) * 0.6);
export function limaJari(t) { // tangan terbuka: hujung jari lebih jauh dari pergelangan berbanding sendi; ibu jari tidak diwajibkan
  return HUJUNG.every(([h, s]) => jrk(t[h], t[0]) > jrk(t[s], t[0]) * 1.04);
}
export function genggam(t) { // telunjuk dan sekurang-kurangnya dua jari lain berlipat (menunjuk dengan satu jari bukan genggam)
  const [a, ...l] = HUJUNG.map(([h, s]) => jrk(t[h], t[0]) < jrk(t[s], t[0]) * 0.98); return a && l.filter(Boolean).length >= 2;
}
async function buatPengesan() { // { hantar(vid): janji landmark, tutup() }
  try {
    const w = new Worker(new URL('tangan/pekerja.js', import.meta.url)); let jawab = null, tolak = null;
    const tanya = (m, pindah) => new Promise((r, x) => { jawab = r; tolak = x; w.postMessage(m, pindah || []); });
    w.onmessage = ({ data }) => (data.jenis === 'ralat' ? tolak?.(new Error(data.mesej)) : jawab?.(data)); w.onerror = (e) => { e.preventDefault(); tolak?.(new Error(e.message || 'worker')); };
    const had = new Promise((r, x) => setTimeout(() => x(new Error('worker lambat')), 45000)); try { await Promise.race([tanya({ jenis: 'mula', pilihan: PILIHAN }), had]); } catch (e) { w.terminate(); throw e; }
    let kecilkan = true; const petik = async (vid) => { if (kecilkan) try { return await createImageBitmap(vid, { resizeWidth: 480, resizeHeight: Math.round(480 * vid.videoHeight / vid.videoWidth) }); } catch { kecilkan = false; } return createImageBitmap(vid); };
    return { enjin: 'pekerja', jeda: 0, async hantar(vid) { const g = await petik(vid); return (await tanya({ jenis: 'bingkai', gambar: g, masa: performance.now() }, [g])).tangan; }, tutup: () => w.terminate() };
  } catch (e) { console.warn('Pengesan tangan guna benang utama:', e); }
  const { HandLandmarker } = await import('./tangan/vision_bundle.mjs'), wasm = { wasmLoaderPath: './tangan/vision_wasm_internal.js', wasmBinaryPath: './tangan/vision_wasm_internal.wasm' };
  const buat = (delegate) => HandLandmarker.createFromOptions(wasm, { ...PILIHAN, baseOptions: { modelAssetPath: './tangan/hand_landmarker.task', delegate } }); let p; try { p = await buat('CPU'); } catch { p = await buat('GPU'); }
  return { enjin: 'utama', jeda: 70, hantar: async (vid) => p.detectForVideo(vid, performance.now()).landmarks, tutup: () => p.close() };
}
export async function mulaTangan(api) {
  const kotak = document.createElement('div'); kotak.id = 'cermin'; const vid = document.createElement('video'), kv = document.createElement('canvas'), nota = document.createElement('p'); Object.assign(vid, { muted: true, playsInline: true, autoplay: true }); kotak.append(vid, kv, nota); document.body.append(kotak);
  const titik = document.createElement('div'); titik.id = 'titik'; titik.innerHTML = '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42"/><circle cx="50" cy="50" r="42" pathLength="100"/></svg>'; titik.hidden = true; document.body.append(titik); const gelang = titik.querySelectorAll('circle')[1];
  let hidup = true, aliran = null, pengesan = null, rid = 0; nota.textContent = 'Starting camera';
  const tamat = () => { hidup = false; cancelAnimationFrame(rid); aliran?.getTracks().forEach((t) => t.stop()); try { pengesan?.tutup(); } catch { /* sudah ditutup */ } kotak.remove(); titik.remove(); api.lepas(); };
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no camera api'), { name: 'TiadaKamera' });
    aliran = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } }, audio: false });
    vid.srcObject = aliran; await vid.play(); nota.textContent = 'Loading hand control'; pengesan = await buatPengesan(); kotak.dataset.enjin = pengesan.enjin;
  } catch (e) { tamat(); throw e; }
  const papar = (x) => { if (nota.textContent !== x) nota.textContent = x; }; papar('Show your hand to the camera'); // paparan: bingkai yang sama dengan yang dikesan, supaya garisan tepat di atas tangan
  const c = kv.getContext('2d'), simpan = document.createElement('canvas'), cs = simpan.getContext('2d');
  const muatSaiz = () => { const a = vid.videoWidth / vid.videoHeight, w = Math.round(Math.min(vid.videoWidth, Math.max(1, kotak.clientWidth) * Math.min(2, devicePixelRatio || 1) * 1.25)), h = Math.round(w / a); if (kv.width !== w || kv.height !== h) { kv.width = simpan.width = w; kv.height = simpan.height = h; kv.style.aspectRatio = `${w} / ${h}`; kotak.classList.toggle('menegak', a < 1); } };
  const petik = () => { muatSaiz(); cs.setTransform(-1, 0, 0, 1, simpan.width, 0); cs.imageSmoothingQuality = 'high'; cs.drawImage(vid, 0, 0, simpan.width, simpan.height); }; petik(); c.drawImage(simpan, 0, 0); vid.hidden = true;
  let ada = false, tx = 0, ty = 0, px = 0, py = 0, kunci = null, mula = 0, rehat = 0, dua = null, duaHilang = 0, hilang = 0, nampak = 0, pegang = null, kiraG = 0, kiraL = 0, gagal = 0, vMasa = -1, sibuk = false, lepas = 0, lalu = performance.now();
  const baki = { th: 0, ph: 0, z: 0 }, RANGKA = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 13, 17, 0], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
  const tepi = (v) => Math.min(1, Math.max(0, (v - TEPI) / (1 - 2 * TEPI))), henti = () => { kunci = null; gelang.style.strokeDashoffset = 100; }, sorok = () => { ada = false; titik.hidden = true; };
  const lepasPegang = (kini) => { if (!pegang) return; pegang = null; kiraG = 0; rehat = kini + 700; titik.classList.remove('genggam'); };
  function gelung(kini) { // setiap bingkai skrin: licinkan penunjuk dan pusingan antara dua pengesanan
    if (!hidup) return; rid = requestAnimationFrame(gelung); const dt = Math.min(0.1, Math.max(0, (kini - lalu) / 1000)); lalu = kini;
    if (ada) { const d = Math.hypot(tx - px, ty - py), k = 1 - Math.exp(-dt * (6 + Math.min(16, d / 12))); px += (tx - px) * k; py += (ty - py) * k; titik.style.transform = `translate(${px}px,${py}px)`; } // licin bila diam, pantas bila bergerak
    if (Math.abs(baki.th) + Math.abs(baki.ph) + Math.abs(baki.z) > 1e-4) { const k = 1 - Math.exp(-dt * 13), a = baki.th * k, b = baki.ph * k, z = baki.z * k; baki.th -= a; baki.ph -= b; baki.z -= z; api.pusing(a, b, Math.exp(z)); }
    if (!sibuk && vid.readyState >= 2 && vid.currentTime !== vMasa && kini - lepas >= pengesan.jeda) { vMasa = vid.currentTime; lepas = kini; kesan(); }
  }
  async function kesan() {
    sibuk = true;
    try { petik(); const R = await pengesan.hantar(vid); gagal = 0; if (hidup) { lukis(R); proses(R.map((t) => ({ x: 1 - TAPAK.reduce((j, i) => j + t[i].x, 0) / 5, y: TAPAK.reduce((j, i) => j + t[i].y, 0) / 5, buka: limaJari(t), genggam: genggam(t) })), performance.now()); } }
    catch (e) { if (hidup && ++gagal === 10) { console.warn(e); papar('Hand control stopped. Turn it off and on again.'); } }
    sibuk = false;
  }
  function lukis(R) {
    const W = kv.width, H = kv.height; c.drawImage(simpan, 0, 0, W, H); c.lineWidth = Math.max(2, W / 130); c.lineCap = c.lineJoin = 'round';
    for (const t of R) { c.strokeStyle = limaJari(t) || genggam(t) ? '#ffc531' : '#ffffff'; for (const j of RANGKA) { c.beginPath(); j.forEach((i, n) => c[n ? 'lineTo' : 'moveTo']((1 - t[i].x) * W, t[i].y * H)); c.stroke(); } }
  }
  function proses(T, kini) {
    if (T.length > 1 && Math.hypot(T[0].x - T[1].x, T[0].y - T[1].y) < 0.12) T = [T[0]]; // satu tangan yang dikesan dua kali
    if (T.length > 1) { // dua tangan: pusing dan zum
      const [a, b] = T, m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, j: Math.max(0.08, Math.hypot(a.x - b.x, a.y - b.y)) }; duaHilang = 0; lepasPegang(kini); henti(); sorok(); api.tinggal(); papar('Two hands: move to turn, spread to zoom');
      if (dua) { baki.th += (m.x - dua.x) * -4.4; baki.ph += (m.y - dua.y) * -2.2; baki.z += Math.log(dua.j / m.j) * 0.9; } dua = m; rehat = kini + 700; return;
    }
    if (dua && ++duaHilang < 8) return; dua = null;
    const h = T[0]; if (!h) { if (++hilang > 6) { lepasPegang(kini); henti(); sorok(); api.tinggal(); papar('No hand seen. Move closer, facing the camera'); } return; } hilang = 0;
    tx = tepi(h.x) * innerWidth; ty = tepi(h.y * 1.02) * innerHeight; if (!ada) { ada = true; px = tx; py = ty; titik.style.transform = `translate(${px}px,${py}px)`; titik.hidden = false; }
    if (h.genggam) { kiraG++; kiraL = 0; } else { kiraL++; if (!pegang) kiraG = 0; }
    if (pegang && kiraL >= 3) lepasPegang(kini);
    if (pegang || kiraG >= 2) { // genggam: pegang bangunan dan pusing ikut gerakan tangan
      if (!pegang) { henti(); api.tinggal(); titik.classList.remove('ada'); titik.classList.add('genggam'); papar('Holding: move your fist to turn'); } else { baki.th += (h.x - pegang.x) * -5.2; baki.ph += (h.y - pegang.y) * -2.6; }
      pegang = { x: h.x, y: h.y }; return;
    }
    const s = kini < rehat ? null : api.cari(px, py); titik.classList.toggle('ada', !!s && h.buka);
    if (!h.buka) { papar('Open 5 fingers to select, close your fist to turn'); if (kini - nampak > SABAR) henti(); return; } papar(s ? 'Hold still to open' : 'Point at a level or class');
    if (!s || (kunci && kunci !== s.id)) { if (kini - nampak > SABAR) { henti(); if (s) { kunci = s.id; mula = kini; nampak = kini; } } return; } nampak = kini; if (!kunci) { henti(); kunci = s.id; mula = kini; return; }
    const p = (kini - mula) / TAHAN; gelang.style.strokeDashoffset = 100 - Math.min(1, p) * 100; if (p >= 1) { henti(); rehat = kini + REHAT; titik.classList.add('tekan'); setTimeout(() => titik.classList.remove('tekan'), 350); s.tekan(); }
  }
  rid = requestAnimationFrame(gelung); tamat.proses = proses; return tamat;
}
