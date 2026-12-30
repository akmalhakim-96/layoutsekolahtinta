// Sekolah Tinta: layout 3D interaktif. Keadaan: rumah -> susun (semua aras) -> aras -> bilik
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const $ = (i) => document.getElementById(i);
const KOD = ['B', 'G', 'M', 'L1', 'L2', 'L3', 'L4', 'R'];
const PK = [-3, 1.2, 5.6, 9.6, 13.7, 17.9, 21.8, 26.4];            // tinggi sebenar setiap aras
const EX = [0.8, 9.8, 18.8, 27.8, 36.8, 45.8, 54.8, 65.3];         // tinggi bila dibuka
const WARNA = { kelas: '#ffb43c', makmal: '#22b883', pejabat: '#f0587a', dewan: '#8f74f0', surau: '#7fbf3a', tandas: '#4aa8f0', kemudahan: '#e6c43c', lif_tangga: '#8a9aac', parkir: '#8a9aac', pintu: '#1d3fbb' };
const TENANG = matchMedia('(prefers-reduced-motion: reduce)').matches;
const kecil = () => innerWidth <= 820;
const lembut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const jepit = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const huruf = (k) => k.replace('L', '');

// ---------- pentas
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, kecil() ? 1.75 : 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.98;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.localClippingEnabled = true;
$('pentas').append(renderer.domElement);
const kanvas = renderer.domElement;
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(38, 1, 0.5, 1200);
const kawal = new OrbitControls(cam, kanvas);
Object.assign(kawal, { enableDamping: true, dampingFactor: 0.06, rotateSpeed: 0.75, maxPolarAngle: 1.53, minDistance: 12, maxDistance: 320, enablePan: false, autoRotateSpeed: 0.55 });

// langit: siang untuk luar, biru malam untuk bahagian dalam
const LANGIT = { siang: [new THREE.Color(0x3f8fdc), new THREE.Color(0xd3e9f7)], malam: [new THREE.Color(0x050d20), new THREE.Color(0x1b3f7e)] };
const kubah = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 20), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() } },
  vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec3 p;uniform vec3 a,b;void main(){float t=smoothstep(-.05,.65,p.y);gl_FragColor=vec4(mix(b,a,t),1.);\n#include <colorspace_fragment>\n}',
}));
kubah.renderOrder = -1; scene.add(kubah);
scene.fog = new THREE.Fog(0xd3e9f7, 120, 420);
const hemi = new THREE.HemisphereLight(0xd6eaff, 0x5f6e42, 1.35);
const suria = new THREE.DirectionalLight(0xfff0d8, 3.2);
suria.position.set(-55, 95, 78); suria.castShadow = true; suria.shadow.mapSize.set(2048, 2048); suria.shadow.bias = -0.0008; suria.shadow.normalBias = 0.1;
Object.assign(suria.shadow.camera, { left: -80, right: 80, top: 90, bottom: -70, near: 10, far: 300 });
const isi_ = new THREE.DirectionalLight(0xbcd4ff, 0.7); isi_.position.set(60, 30, -50);
scene.add(hemi, suria, suria.target, isi_);
{ // pantulan kaca daripada langit
  const s = new THREE.Scene(), k = kubah.clone(); k.material = kubah.material.clone(); k.material.uniforms = { a: { value: LANGIT.siang[0] }, b: { value: LANGIT.siang[1] } }; s.add(k);
  const g = new THREE.PMREMGenerator(renderer); scene.environment = g.fromScene(s, 0.02, 0.1, 1000).texture; scene.environmentIntensity = 0.35; g.dispose();
}
const potong = new THREE.Plane(new THREE.Vector3(0, -1, 0), 60);     // satah imbas: membuka kulit bangunan dari atas
const cincin = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(40, 0.02, 46)), new THREE.LineBasicMaterial({ color: 0xffc531, transparent: true, fog: false, toneMapped: false }));
cincin.position.z = -1; cincin.visible = false; scene.add(cincin);
const lantai = new THREE.GridHelper(320, 64, 0x3d74c9, 0x23498c); lantai.material.transparent = true; lantai.material.opacity = 0; lantai.material.fog = false; lantai.position.y = -0.6; scene.add(lantai);

// ---------- muat
const muat = { siap: 0 };
const bar = (n) => { muat.siap += n; $('muat').querySelector('i').style.width = Math.min(100, muat.siap) + '%'; };
const gltf = (f, n) => new GLTFLoader().loadAsync(f).then((g) => { bar(n); return g.scene; });
let D, Rute = { r: {} }, bangunan, sekitar, semua; const aras = {}; const buang = [];

function sediaSekitar(g) { // pokok guna mesh berganda: jauh lebih ringan di telefon
  const kump = new Map(), padam = [];
  g.updateMatrixWorld(true);
  g.traverse((o) => { if (o.isMesh && /^pokok/.test(o.name)) { const k = o.geometry.uuid; if (!kump.has(k)) kump.set(k, { o, m: [] }); kump.get(k).m.push(o.matrixWorld.clone()); padam.push(o); } });
  padam.forEach((o) => o.removeFromParent());
  for (const { o, m } of kump.values()) { const i = new THREE.InstancedMesh(o.geometry, o.material, m.length); m.forEach((x, n) => i.setMatrixAt(n, x)); i.castShadow = true; i.receiveShadow = true; g.add(i); }
  g.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) { o.receiveShadow = true; o.castShadow = !/rumput|jalan/.test(o.material.name); } });
}
function sediaBangunan(g) {
  g.traverse((o) => {
    if (!o.isMesh) return; const m = o.material, n = m.name;
    o.castShadow = n !== 'st_kaca_jernih'; o.receiveShadow = true; m.clippingPlanes = [potong]; m.clipShadows = true; m.side = THREE.DoubleSide; m.fog = false; // kabus malam tidak menelan bangunan semasa diimbas
    if (n === 'st_kaca_jernih') { m.transparent = true; m.depthWrite = false; }
    if (/glass/.test(n)) { m.roughness = 0.06; m.metalness = 0.25; m.envMapIntensity = 2.4; }
    if (m.map) m.map.anisotropy = 8;
    if (/^pintu_/.test(o.name)) buang.push([o, /kiri/.test(o.name) ? -1 : 1, o.position.x]);
  });
}
function sediaAras(g) {
  KOD.forEach((k, i) => { aras[k] = g.getObjectByName('aras_' + k); aras[k].userData = { k, i, dy: 0 }; aras[k].visible = false; });
  g.traverse((o) => { if (o.isMesh) { const n = o.material.name; o.castShadow = !/ar_(plat|sisi|l_|emas|g_|garisan)/.test(n); o.receiveShadow = true; o.material.fog = false; o.material.side = THREE.DoubleSide; if (/ar_(g_|emas)/.test(n)) o.material.emissiveIntensity = 1.1; } });
}

// ---------- animasi
const gerak = new Set();
function anim(d, f, tunda = 0) { // f(0..1)
  if (TENANG) { f(1); return Promise.resolve(); }
  return new Promise((r) => { const g = { t: -tunda, d, f, r, batal: false }; gerak.add(g); g.stop = () => { gerak.delete(g); r(); }; });
}
let terbangKini = null;
const sfera = new THREE.Spherical(), vt = new THREE.Vector3();
function terbang(sasar, jarak, theta, phi, d = 1.7) { // kamera berpusing licin, tidak terputus
  if (terbangKini) terbangKini.batal = true;
  const me = (terbangKini = { batal: false }), t0 = kawal.target.clone(); sfera.setFromVector3(vt.copy(cam.position).sub(kawal.target));
  const a = { r: sfera.radius, th: sfera.theta, ph: sfera.phi }; let dt = theta === null ? 0 : theta - a.th; dt = ((dt + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  kawal.enabled = false; kawal.enableDamping = false;
  return anim(d, (t) => {
    if (me.batal) return; const e = lembut(t); kawal.target.lerpVectors(t0, sasar, e);
    const r = Math.exp(Math.log(a.r) * (1 - e) + Math.log(jarak) * e); sfera.set(r, a.ph + (phi - a.ph) * e, a.th + dt * e); cam.position.setFromSpherical(sfera).add(kawal.target); cam.lookAt(kawal.target);
    if (t >= 1) { kawal.enabled = true; kawal.enableDamping = true; terbangKini = null; }
  });
}
const nisbah = () => { const a = cam.aspect; return a < 1 ? Math.min(2.5, 1.35 / a) : a < 1.5 ? 1.5 / a : 1; };
let suasana = 0; // 0 siang, 1 malam
function tukarSuasana(x) {
  suasana = x; const u = kubah.material.uniforms; u.a.value.lerpColors(LANGIT.siang[0], LANGIT.malam[0], x); u.b.value.lerpColors(LANGIT.siang[1], LANGIT.malam[1], x);
  scene.fog.color.copy(u.b.value); scene.fog.near = 120 * (1 - x) + 2 * x; scene.fog.far = 420 * (1 - x) + 26 * x;
  if (sekitar) sekitar.visible = x < 0.97; lantai.material.opacity = jepit((x - 0.6) / 0.4) * 0.5; suria.intensity = 3.2 - 0.5 * x; hemi.intensity = 1.35 + 0.25 * x;
}

// ---------- keadaan
let S = 'rumah', K = null, B = null, sibuk = false, urus = 0;
const offset = (k) => aras[k].userData.dy;
const letakAras = (k, dy) => { aras[k].userData.dy = dy; aras[k].position.y = dy; };
const yAras = (k) => { const i = KOD.indexOf(k); return EX[i]; };

function pandang(s, d) { // sudut kamera bagi setiap keadaan
  const n = nisbah(), h = kecil();
  // rumah: kamera sentiasa tinggi di atas bangunan jiran (tinggi 25), supaya tidak menembusinya bila berpusing
  kawal.maxPolarAngle = s === 'rumah' ? 1.05 : 1.53; kawal.minDistance = s === 'rumah' ? 55 : 12;
  if (s === 'rumah') return terbang(h ? new THREE.Vector3(0, 6, 0) : new THREE.Vector3(-12, 11, -5), (h ? 66 : 86) * n, -0.42, 0.98, d ?? 2.2);
  if (s === 'susun') return terbang(new THREE.Vector3(h ? 9 : 11, h ? 28 : 31, 0), (h ? 92 : 132) * n, null, 1.22, d ?? 2.4);
  if (s === 'aras') { const t = sfera.setFromVector3(vt.copy(cam.position).sub(kawal.target)).theta; return terbang(new THREE.Vector3(K === 'G' ? 3 : 0, yAras(K) - (h ? 4 : 0), K === 'G' ? 1 : -4), (K === 'G' || K === 'B' ? 62 : 54) * n, Math.abs(t) < 0.9 ? t * 0.4 : -0.25, 0.72, d ?? 1.8); }
  const b = B, saiz = Math.max(b.w, b.d, 5.5), jauh = jepit(13 + saiz * 1.35, 17, 48) * (h ? 1.35 : 1), t = -0.55;
  const kanan = new THREE.Vector3(Math.cos(t), 0, -Math.sin(t)); // alih supaya bilik tidak terlindung oleh kad maklumat
  const p = new THREE.Vector3(b.x, yAras(b.a) + 0.8, b.z); if (h) p.y -= jauh * 0.17; else p.addScaledVector(kanan, jauh * 0.19);
  return terbang(p, jauh, t, h ? 0.72 : 0.9, d ?? 1.7);
}
function bukaBangunan() {
  for (const k of KOD) { aras[k].visible = true; letakAras(k, 0); }
  cincin.visible = true;
  anim(1.5, (t) => { const h = 29 - 34 * lembut(t); potong.constant = h; cincin.position.y = h; cincin.material.opacity = Math.sin(Math.PI * jepit(t)) ** 0.5; bangunan.visible = t < 1; if (t >= 1) cincin.visible = false; });
  anim(1.3, (t) => tukarSuasana(lembut(t)), 0.15);
  KOD.forEach((k, i) => anim(1.5, (t) => letakAras(k, (EX[i] - PK[i]) * lembut(t)), 0.75 + 0.07 * i));
}
function tutupBangunan() {
  urus++;
  const mula = KOD.map((k) => offset(k)); KOD.forEach((k, i) => { aras[k].visible = true; anim(1.3, (t) => letakAras(k, mula[i] * (1 - lembut(t))), 0.05 * (7 - i)); });
  anim(1.3, (t) => tukarSuasana(1 - lembut(t)), 0.9); cincin.visible = true;
  anim(1.4, (t) => { if (t > 0) bangunan.visible = true; const h = -5 + 34 * lembut(t); potong.constant = t >= 1 ? 60 : h; cincin.position.y = h; cincin.material.opacity = Math.sin(Math.PI * jepit(t)) ** 0.5; if (t >= 1) { cincin.visible = false; KOD.forEach((k) => (aras[k].visible = false)); } }, 1.0);
}
function susunAras() { // semua aras kembali ke susunan terbuka, atau asingkan satu aras
  const u = ++urus;
  KOD.forEach((k, i) => {
    const asal = offset(k), dasar = EX[i] - PK[i], j = K ? i - KOD.indexOf(K) : 0, tuju = dasar + (K && k !== K ? Math.sign(j) * (95 + Math.abs(j) * 9) : 0); aras[k].visible = true;
    anim(1.5, (t) => { if (u !== urus) return; letakAras(k, asal + (tuju - asal) * lembut(t)); if (t >= 1 && K && k !== K) aras[k].visible = false; }, 0.03 * Math.abs(j));
  });
}

const kotak = new THREE.Group(); // sorotan bilik
{ const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0); kotak.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffc531, transparent: true, opacity: 0.16, depthWrite: false, fog: false, toneMapped: false })), new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: 0xffd44f, fog: false, toneMapped: false }))); kotak.visible = false; scene.add(kotak); }
function sorot(b) { kotak.visible = !!b; if (!b) return; kotak.position.set(b.x, yAras(b.a) + 0.06, b.z); anim(0.8, (t) => kotak.scale.set(b.w + 0.25, 0.05 + 1.75 * lembut(t), b.d + 0.25)); }

async function pergi(s, k = null, b = null, rekod = true) {
  if (lawatan) { const m = lawatan; m.batal = true; lawatan = null; terbangKini = null; $('lawat').classList.add('sorok'); cam.fov = 38; cam.updateProjectionMatrix(); kawal.enabled = true; kawal.target.copy(sD); }
  sorokLaluan(); if (s === S && k === K && b === B) return;
  const lama = S; S = s; K = k; B = b; if (!sibuk) sibuk = true; petua(''); tutupHasil();
  document.body.className = 'mod-' + s;
  if (lama === 'rumah' && s !== 'rumah') { bukaBangunan(); if (s !== 'susun') setTimeout(() => (S === s ? susunAras() : 0), TENANG ? 0 : 2300); }
  else if (s === 'rumah') tutupBangunan(); else susunAras();
  sorot(b); lukisUI(); if (rekod) try { history.replaceState(null, '', '#' + (b ? b.id : k ? 'level-' + huruf(k).toLowerCase() : s === 'susun' ? 'levels' : '')); } catch { /* bingkai tertutup */ }
  if (lama === 'rumah' && (s === 'aras' || s === 'bilik')) { const s0 = s; await pandang('susun', 2.3); if (S !== s0 || K !== k || B !== b) return; }
  await pandang(s); sibuk = false; senyap = 0;
  if (s === 'susun') petua('Tap a level'); if (s === 'aras') petua('Tap a room');
}
const keBilik = (b) => pergi('bilik', b.a, b), keAras = (k) => pergi('aras', k);
const balik = () => (S === 'bilik' ? keAras(K) : S === 'aras' ? pergi('susun') : S === 'susun' ? pergi('rumah') : 0);
let masaPetua; function petua(t) { const p = $('petua'); clearTimeout(masaPetua); if (!t) return p.classList.add('sorok'); p.textContent = t; p.classList.remove('sorok'); masaPetua = setTimeout(() => p.classList.add('sorok'), 4500); }

// ---------- POV: kamera terbang dari pintu utama ke bilik, ikut anak panah di lantai (seperti peta mencari kedai)
let lawatan = null; const EMAS = new THREE.MeshBasicMaterial({ color: 0xffc531, fog: false, toneMapped: false });
const jejakGaris = new THREE.Mesh(new THREE.BufferGeometry(), EMAS); jejakGaris.visible = false; scene.add(jejakGaris);
const panah = (() => { const b = new THREE.Shape([[-0.62, -0.42], [0, 0.12], [0.62, -0.42], [0.62, 0.02], [0, 0.56], [-0.62, 0.02]].map(([x, y]) => new THREE.Vector2(x, y))), g = new THREE.ShapeGeometry(b); g.rotateX(Math.PI / 2); const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0x1d3fbb, fog: false, toneMapped: false, side: THREE.DoubleSide }), 60); m.count = 0; m.frustumCulled = false; scene.add(m); return m; })();
const pin = new THREE.Group(); let cincinPin; { const m = new THREE.MeshStandardMaterial({ color: 0xe5323c, emissive: 0xe5323c, emissiveIntensity: 0.35, roughness: 0.4, fog: false }), k = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.5, 28), m); k.rotation.x = Math.PI; k.position.y = 0.75; const b = new THREE.Mesh(new THREE.SphereGeometry(0.72, 28, 20), m); b.position.y = 1.72; const p = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })); p.position.y = 1.72; p.scale.set(1, 1, 2.2); const g = new THREE.Group(); g.add(k, b, p); cincinPin = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), new THREE.MeshBasicMaterial({ color: 0xe5323c, transparent: true, side: THREE.DoubleSide, fog: false, depthWrite: false })); cincinPin.rotation.x = -Math.PI / 2; pin.add(g, cincinPin); pin.visible = false; scene.add(pin); }
let laluan = null; // laluan yang sedang dipaparkan
function pasangGaris(P, y) { const c = new THREE.CatmullRomCurve3(P.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'), L = c.getLength(), n = Math.max(24, P.length * 4); jejakGaris.geometry.dispose(); jejakGaris.geometry = new THREE.TubeGeometry(c, n, 0.95, 4); jejakGaris.geometry.rotateY(0); jejakGaris.scale.y = 0.012; jejakGaris.position.y = y + 0.1; jejakGaris.visible = true; const e = P[P.length - 1]; pin.position.set(e[0], y + 0.1, e[1]); pin.visible = true; laluan = { c, L, y }; return laluan; }
// ruang tangga: anak tangga padat, dinding, dan nombor aras besar pada setiap tingkat
const bahanT = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, fog: false, transparent: true, ...o }), BT = [bahanT(0xffd66b, { emissive: 0xffc531, emissiveIntensity: 0.22 }), bahanT(0xf1f5f9, { side: THREE.BackSide, emissive: 0xaec4e2, emissiveIntensity: 0.34 }), bahanT(0xc4d2e2), bahanT(0xd9961a)];
const telaga = new THREE.Group(); telaga.visible = false; scene.add(telaga); let papanT = [];
const anakTangga = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 1.1, 1.36), [BT[3], BT[3], BT[0], BT[3], BT[3], BT[3]], 100); anakTangga.count = 0; anakTangga.frustumCulled = false; telaga.add(anakTangga);
const TX = -10.5, TZ = -19.8, SEP = 0.7, PJG = 2.4, HUJ = 1.5; const m4 = new THREE.Matrix4();
function titikTangga(u, y0, y1, o) { const a = u < 0.5, f = a ? u * 2 : (u - 0.5) * 2, h = (y1 - y0) / 2, p = 0.84, g = jepit(f / p), q = jepit((f - p) / (1 - p));
  return o.set(TX + (a ? PJG - 2 * PJG * g : -PJG + 2 * PJG * g), y0 + h * (a ? g : 1 + g), TZ + (a ? SEP - 2 * SEP * q : -SEP + 2 * SEP * q)); }
function binaTangga(n, y0, y1) { for (let i = 0; i < 20; i++) { const a = i < 10, f = ((i % 10) + 1) / 10, h = (y1 - y0) / 2; m4.makeTranslation(TX + (a ? PJG - 2 * PJG * (f - 0.05) : -PJG + 2 * PJG * (f - 0.05)), y0 + h * (a ? f : 1 + f) - 0.55, TZ + (a ? SEP : -SEP)); anakTangga.setMatrixAt(n * 20 + i, m4); } anakTangga.instanceMatrix.needsUpdate = true; anakTangga.count = Math.max(anakTangga.count, (n + 1) * 20); }
function papan(teks, kecilT, y, x) { // papan tanda pada dinding hujung
  const k = document.createElement('canvas'); k.width = k.height = 512; const g = k.getContext('2d'); g.fillStyle = '#1d3fbb'; g.fillRect(0, 0, 512, 512); g.strokeStyle = '#ffc531'; g.lineWidth = 22; g.strokeRect(11, 11, 490, 490); g.fillStyle = '#ffc531'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 300px Poppins, sans-serif'; g.fillText(teks, 256, kecilT ? 236 : 276); if (kecilT) { g.fillStyle = '#fff'; g.font = '700 62px Poppins, sans-serif'; g.fillText(kecilT, 256, 424); }
  const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false, toneMapped: false })); m.position.set(TX + x * (PJG + HUJ - 0.04), y, TZ); m.rotation.y = -x * Math.PI / 2; telaga.add(m); papanT.push(m); }
function binaTelaga(akhir) { // dari Ground Floor hingga aras yang dituju
  for (const m of papanT) { telaga.remove(m); m.geometry.dispose(); m.material.map?.dispose(); if (m.material.map) m.material.dispose(); } papanT = []; anakTangga.count = 0; const y0 = yAras('G'), y1 = yAras(KOD[akhir]) + 5.2;
  const d = new THREE.Mesh(new THREE.BoxGeometry(2 * (PJG + HUJ), y1 - y0, 2.9), BT[1]); d.position.set(TX, (y0 + y1) / 2 - 0.02, TZ); telaga.add(d); papanT.push(d);
  for (let i = 1; i < akhir; i++) { const a = yAras(KOD[i]), b = yAras(KOD[i + 1]), h = (a + b) / 2; binaTangga(i - 1, a, b); for (const [y, x] of [[h, -1], [b, 1]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(HUJ, 0.3, 2.86), BT[2]); l.position.set(TX + x * (PJG + HUJ / 2), y - 0.15, TZ); telaga.add(l); papanT.push(l); } const n = D.aras.find((q) => q.k === KOD[i + 1]); papan('\u2191', n.n, h + 2.5, -1); papan(huruf(n.k), '', b + 2.6, 1); }
}
const kaburTelaga = (o) => { telaga.visible = o > 0.01; for (const m of BT) { m.opacity = o; m.depthWrite = o > 0.6; } for (const m of papanT) if (m.material.map) m.material.opacity = o; };
const pD = new THREE.Vector3(), hD = new THREE.Vector3(0, 0, -1), kD = new THREE.Vector3(), sD = new THREE.Vector3(), a1 = new THREE.Vector3(), a2 = new THREE.Vector3(), a3 = new THREE.Vector3();
let dtKini = 1 / 60, condong = 0; const kejar = (laju) => 1 - Math.exp(-laju * dtKini), TINGGI = 2.7; // ikut masa sebenar, sama pada semua peranti
function kamPOV(depan, laju) { // pD: kedudukan di lantai; depan: titik di hadapan yang dipandang
  a1.copy(pD); a1.y += TINGGI; kD.lerp(a1, kejar(laju)); const h0 = Math.atan2(sD.x - kD.x, sD.z - kD.z); sD.lerp(depan, kejar(laju * 0.8)); let g = Math.atan2(sD.x - kD.x, sD.z - kD.z) - h0; g = Math.atan2(Math.sin(g), Math.cos(g)); condong += (jepit(g / Math.max(dtKini, 1e-3) * 0.045, -0.12, 0.12) - condong) * kejar(6);
  cam.position.copy(kD); cam.lookAt(sD); cam.rotateZ(condong); }
const lunak = (t, a, b) => { const f = (x) => (a ? x * x * (2 - x) : x), v = f(t); return b ? 1 - (1 - v) ** 1.6 : v; };
const panjang = (P) => P.reduce((j, p, i) => (i ? j + Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0), 0);
function ikut(P, y, me, d, akhir, pada) {
  const { c, L } = pasangGaris(P, y), had = akhir ? Math.max(0.45, 1 - 5.2 / L) : 1;
  return anim(d, (t) => { if (me.batal) return; const u = lunak(t, false, akhir) * had; c.getPointAt(u, pD); pD.y = y; const v = u + 5.5 / L; c.getPointAt(Math.min(1, v), a2); if (v > 1) { c.getTangentAt(1, a3); a2.addScaledVector(a3, (v - 1) * L); } a2.y = y + 1.1; pada?.(t, (1 - t) * d); kamPOV(a2, 13); });
}
const sebenar = (k) => EX[KOD.indexOf(k)] - PK[KOD.indexOf(k)];
function sediaLantai() { // hanya Basement dan Ground Floor kekal; aras atas naik dan hilang
  const u = ++urus; KOD.forEach((k, i) => { const d0 = offset(k), ke = sebenar(k) + (i > 1 ? 90 + 8 * i : 0), tampak = aras[k].visible; if (i < 2) aras[k].visible = true; if (i > 1 && !tampak) return letakAras(k, ke); anim(0.8, (t) => { if (u !== urus) return; letakAras(k, d0 + (ke - d0) * lembut(t)); if (t >= 1 && i > 1) aras[k].visible = false; }); });
}
const HAD = { jumlah: 5.8, mula: 0.95, tamat: 0.25, tangga: 0.52, laju: 11 }; // seluruh penerbangan tidak melebihi 6 saat
const semuaAras = (f) => KOD.forEach((k, i) => (aras[k].visible = f(k, i)));
async function lawat(b) {
  if (lawatan || !Rute.r[b.id]) return keBilik(b); const me = (lawatan = { b, batal: false });
  if (S === 'rumah') { lawatan = null; await pergi('susun'); await new Promise((r) => setTimeout(r, 450)); if (S !== 'susun' || lawatan) return; lawatan = me; }
  if (terbangKini) terbangKini.batal = true; terbangKini = me; kawal.enabled = false; kawal.autoRotate = false; sorot(null); petua(''); tutupHasil();
  const nama = (k) => D.aras.find((a) => a.k === k).n, papar = (k, t) => { K = k; lukisUI(); $('l-aras').textContent = t; };
  S = 'lawat'; B = b; document.body.className = 'mod-lawat'; $('l-ke').textContent = b.n; $('lawat').classList.remove('sorok'); papar('G', b.a === 'G' ? 'Ground Floor' : 'Go to the stairs'); sediaLantai();
  const P = b.a === 'G' ? Rute.r[b.id] : Rute.naik, y0 = yAras('G'), akhir = KOD.indexOf(b.a), Q = akhir > 1 ? Rute.r[b.id] : null, jauh = panjang(P) + (Q ? panjang(Q) : 0), kadar = Math.min((HAD.jumlah - HAD.mula - HAD.tamat - (akhir - 1) * HAD.tangga) / jauh, 1 / HAD.laju);
  kaburTelaga(0); condong = 0; const { c } = pasangGaris(P, y0); c.getPointAt(0, pD); pD.y = y0; if (Q) binaTelaga(akhir);
  const c0 = cam.position.clone(), t0 = cam.getWorldDirection(new THREE.Vector3()).multiplyScalar(30).add(c0), f0 = cam.fov, c1 = pD.clone(); c1.y += TINGGI; const t1 = c.getPointAt(Math.min(1, 5.5 / panjang(P))); t1.y = y0 + 1.1;
  await anim(HAD.mula, (t) => { if (me.batal) return; const e = lembut(t); cam.position.lerpVectors(c0, c1, e); { const w = Math.sin(Math.PI * e), q = Math.hypot(cam.position.x, cam.position.z) || 1; cam.position.x += cam.position.x / q * w * 26; cam.position.z += cam.position.z / q * w * 26; } sD.lerpVectors(t0, t1, e); cam.lookAt(sD); kD.copy(cam.position); cam.fov = f0 + (62 - f0) * e; cam.updateProjectionMatrix(); });
  if (!me.batal) await ikut(P, y0, me, panjang(P) * kadar, !Q, Q && ((t, baki) => kaburTelaga(jepit(1 - (baki - 0.05) / 0.22))));
  if (Q && !me.batal) { sorokGaris(); kaburTelaga(1); semuaAras(() => false); }
  for (let i = 1; i < akhir && !me.batal; i++) { // naik tangga, satu aras demi satu aras
    const ya = yAras(KOD[i]), yb = yAras(KOD[i + 1]); papar(KOD[i], `Up the stairs to ${nama(b.a)}`);
    await anim(HAD.tangga, (t) => { if (me.batal) return; titikTangga(t, ya, yb, pD); if (t < 0.8) titikTangga(Math.min(1, t + 0.2), ya, yb, a2); else if (i + 1 < akhir) titikTangga(t - 0.8, yb, yAras(KOD[i + 2]), a2); else { const q = Q[Math.min(2, Q.length - 1)]; a2.set(q[0], yb, q[1]); } a2.y += 1.9; kamPOV(a2, 14); });
  }
  if (!me.batal && Q) { papar(b.a, nama(b.a)); const i = KOD.indexOf(b.a); urus++; KOD.forEach((k) => letakAras(k, sebenar(k))); semuaAras((k, j) => j <= i); await ikut(Q, yAras(b.a), me, panjang(Q) * kadar, true, (t, baki) => kaburTelaga(jepit(1 - (panjang(Q) * kadar - baki) / 0.24))); }
  if (!me.batal) await anim(HAD.tamat, () => { if (!me.batal) kamPOV(a2, 8); });
  tamatLawat(me);
}
function sorokGaris() { jejakGaris.visible = pin.visible = false; laluan = null; panah.count = 0; }
function sorokLaluan() { sorokGaris(); kaburTelaga(0); }
function tamatLawat(me) { // sampai: kad gambar dan maklumat keluar
  if (lawatan !== me) return; me.batal = true; lawatan = null; terbangKini = null; $('lawat').classList.add('sorok'); const f0 = cam.fov, b = me.b; anim(1.2, (t) => { cam.fov = f0 + (38 - f0) * lembut(t); cam.updateProjectionMatrix(); });
  kawal.target.set(b.x, yAras(b.a) + 0.8, b.z); S = 'lawat'; K = null; B = null; kawal.enabled = true; pergi('bilik', b.a, b);
}
function gerakLaluan(t) { // anak panah bergerak ke arah destinasi, pin melantun
  if (laluan) { const { c, L, y } = laluan, jarak = 2.3, n = Math.min(60, Math.floor(L / jarak)); let j = 0; for (let i = 0; i < n; i++) { const d = (i + (t / 420) % 1) * jarak; if (d > L - 1.2) continue; c.getPointAt(d / L, a1); c.getTangentAt(d / L, a3); m4.makeRotationY(Math.atan2(a3.x, a3.z)); m4.setPosition(a1.x, y + 0.14, a1.z); panah.setMatrixAt(j++, m4); } panah.count = j; panah.instanceMatrix.needsUpdate = true; } else panah.count = 0;
  if (pin.visible) { pin.children[0].position.y = 0.25 + 0.25 * Math.abs(Math.sin(t / 260)); pin.children[0].rotation.y = Math.atan2(cam.position.x - pin.position.x, cam.position.z - pin.position.z); const f = (t / 900) % 1; cincinPin.scale.setScalar(0.6 + 1.9 * f); cincinPin.material.opacity = 1 - f; }
}
function mainKlip(b) { besar(`v/${b.v}.mp4`, b.n, true); const v = $('besar').querySelector('video'); v.muted = true; v.controls = false; v.onended = () => { if (!$('besar').hidden) tutupBesar(); }; const t = el('div', 'klip'); t.append(el('b', '', huruf(b.a)), el('span', '', b.j === 'kelas' ? `${D.aras.find((a) => a.k === b.a).n} classrooms` : b.n)); $('besar').append(t); }

// ---------- antara muka
const tanda = $('tanda'), garis = $('garis'); let L = [];
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
function lukisUI() {
  $('mula').classList.toggle('sorok', S !== 'rumah'); $('rel').classList.toggle('sorok', S === 'rumah'); $('bilik').classList.toggle('sorok', S !== 'bilik'); $('tajuk').classList.toggle('sorok', S !== 'aras');
  for (const b of $('rel').children) b.setAttribute('aria-current', b.dataset.k === K);
  const J = $('jejak'); J.textContent = ''; const btn = (t, f) => { const b = el('button', '', t); b.onclick = f; return b; };
  const lg = el('button'); lg.setAttribute('aria-label', 'Back to the building'); const im = el('img'); im.src = 'logo.png'; im.alt = 'Sekolah Tinta'; lg.append(im); lg.onclick = () => pergi('rumah'); J.append(lg);
  if (S !== 'rumah' && !(kecil() && S === 'bilik')) J.append(btn('All levels', () => pergi('susun')));
  if (K && !(kecil() && S !== 'bilik')) { const a = D.aras.find((x) => x.k === K); if (!kecil()) J.append(el('span', '', '/')); J.append(btn(a.n, () => keAras(K))); }
  if (B && !kecil()) J.append(el('span', '', '/'), btn(B.n, () => 0));
  if (S === 'aras') { const a = D.aras.find((x) => x.k === K); $('tajuk').querySelector('h2').textContent = a.n; $('tajuk').querySelector('p').textContent = a.t; }
  if (S === 'bilik') kadBilik(); buatLabel();
}
function buatLabel() {
  tanda.textContent = ''; garis.textContent = ''; L = [];
  if (S === 'susun') for (const a of D.aras) {
    const e = el('button', 'kad'); e.append(el('b', '', huruf(a.k))); const s = el('span'); s.append(el('i', '', a.t), el('small', '', a.s)); e.append(s); e.setAttribute('aria-label', a.n + ', ' + a.t); e.onclick = () => keAras(a.k); tanda.append(e);
    const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line'), c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('r', 5); garis.append(ln, c); L.push({ e, a, ln, c, jenis: 'kad' });
  }
  if (S === 'aras' || S === 'bilik') for (const b of D.bilik.filter((x) => x.a === K)) {
    if (S === 'bilik' && b !== B) continue; const lif = /lif_tangga|tandas/.test(b.j) && b.n !== 'Wudhuk Area';
    const e = el('button', 'nama' + (lif ? ' kecil' : '') + (b === B ? ' kini' : ''), b.n); e.style.setProperty('--w', WARNA[b.j]); e.onclick = () => (b === B ? 0 : lawat(b)); tanda.append(e); L.push({ e, b, jenis: 'nama', utama: lif ? 0 : b.w * b.d });
  }
  L.sort((x, y) => (y.utama || 0) - (x.utama || 0));
}
const v = new THREE.Vector3();
function lukisLabel() {
  const W = innerWidth, H = innerHeight; if (!L.length) return;
  if (L[0].jenis === 'kad') { // kad aras di kanan dengan garis penunjuk, seperti dalam video drone
    const R = L.map((o) => { const i = KOD.indexOf(o.a.k); let best = null; for (const [x, z] of [[-17, -19], [16.5, -19], [16.5, 8], [-17, 8]]) { v.set(x, PK[i] + offset(o.a.k), z).project(cam); const X = (v.x + 1) / 2 * W, Y = (1 - v.y) / 2 * H; if (!best || X > best[0]) best = [X, Y]; } return { o, p: best }; }).sort((a, b) => a.p[1] - b.p[1]);
    const h = kecil() ? 48 : 66, lebar = Math.max(...L.map((o) => o.w || (o.w = o.e.offsetWidth))), X0 = Math.min(W - lebar - (kecil() ? 6 : 24), Math.max(...R.map((r) => r.p[0])) + (kecil() ? 26 : 70)); let y = -1e9; const atas = kecil() ? 118 : 84;
    for (const r of R) { r.y = Math.max(r.p[1] - h / 2, y + h, atas); y = r.y; } let lebih = y + h - (H - (kecil() ? 66 : 12)); if (lebih > 0) for (let i = R.length - 1; i >= 0; i--) { const had = i === R.length - 1 ? H - (kecil() ? 66 : 12) - h : R[i + 1].y - h; if (R[i].y > had) R[i].y = had; }
    for (const { o, p, y: Y } of R) { o.e.style.transform = `translate(${X0}px,${Y}px)`; o.ln.setAttribute('x1', p[0]); o.ln.setAttribute('y1', p[1]); o.ln.setAttribute('x2', X0 + 4); o.ln.setAttribute('y2', Y + h / 2 - 2); o.c.setAttribute('cx', p[0]); o.c.setAttribute('cy', p[1]); }
    const m = jepit(1 - Math.max(...KOD.map((k, i) => Math.abs(offset(k) - EX[i] + PK[i]))) / 12); tanda.style.opacity = garis.style.opacity = m; return;
  }
  garis.style.opacity = 0; const ada = []; const dekat = Math.abs(offset(K) - EX[KOD.indexOf(K)] + PK[KOD.indexOf(K)]) < 0.6 && (S === 'aras' || !terbangKini); tanda.style.opacity = dekat ? 1 : 0;
  for (const o of L) {
    const b = o.b; v.set(b.x, yAras(b.a) + 1.7, b.z).project(cam); const X = (v.x + 1) / 2 * W, Y = (1 - v.y) / 2 * H; o.w = o.w || o.e.offsetWidth; o.h = o.h || o.e.offsetHeight;
    let y = Y, ok = false; for (const dy of [0, -o.h * 0.9, o.h * 0.9]) { y = Y + dy; if (!ada.some((q) => Math.abs(q[0] - X) < (q[2] + o.w) / 2 + 3 && Math.abs(q[1] - y) < (q[3] + o.h) / 2 + 2)) { ok = true; break; } }
    const tunjuk = v.z < 1 && (ok || b === B); if (tunjuk) ada.push([X, y, o.w, o.h]); o.e.style.transform = `translate(${X - o.w / 2}px,${y - o.h / 2}px)`; o.e.style.opacity = tunjuk ? 1 : 0; o.e.style.visibility = tunjuk ? 'visible' : 'hidden';
  }
}
const FOTO_ARAS = { G: ['lobby-1', 'Ground Floor lobby'], M: ['year4-1', 'Level M classroom row'], L1: ['hall-1', 'Level 1 hall'], L2: ['makerlab1-1', 'Level 2 labs'], L3: ['level3-1', 'Level 3 classrooms'], L4: ['form-1', 'Level 4 classrooms'] };
function kadBilik() {
  const b = B, a = D.aras.find((x) => x.k === b.a), j = $('jalur'), F = b.f.length ? b.f : FOTO_ARAS[b.a] ? [FOTO_ARAS[b.a]] : [], naik = KOD.indexOf(b.a) - 1; j.textContent = ''; $('foto').hidden = !F.length && !b.v; $('foto').querySelector('nav').hidden = F.length + (b.v ? 1 : 0) < 2;
  for (const [f, c] of F) { const g = el('figure'), i = el('img'); i.src = `gambar/${f}.jpg`; i.alt = c; i.onclick = () => besar(i.src, c); g.append(i, el('figcaption', '', c)); j.append(g); }
  if (b.v) { const g = el('figure'), i = el('video'); Object.assign(i, { src: `v/${b.v}.mp4`, muted: true, loop: true, playsInline: true, autoplay: true, preload: 'metadata' }); i.onclick = () => mainKlip(b); g.append(i, el('figcaption', '', 'Video')); j.append(g); i.play().catch(() => 0); } j.scrollLeft = 0;
  const I = $('isi'); I.textContent = ''; I.scrollTop = 0; I.append(el('h2', '', b.n)); const l = el('div'); l.id = 'letak'; const t = el('div'); t.append(el('strong', '', a.n)); t.append(el('span', '', tahun(b))); l.append(el('b', '', huruf(b.a)), t); I.append(l);
  if (b.i) I.append(el('p', '', b.i)); const dl = el('dl'), baris = (x, y) => { const d = el('div'); d.append(el('dt', '', x), el('dd', '', y)); dl.append(d); return d; };
  if (Rute.r[b.id] && b.j !== 'pintu') { baris('From the Main Entrance', naik < 1 ? 'Same floor, no stairs' : `${naik} ${naik > 1 ? 'floors' : 'floor'} up by the stairs`); }
  if (b.j === 'kelas') { baris('On this floor', a.s); if (D.bilik.some((x) => x.a === b.a && x.n === 'Toilets')) baris('Toilets', 'On the same floor'); }
  if (b.dk.length) { const d = el('div'), p = el('div', 'pil'); d.append(el('dt', '', 'Next to'), p); for (const n of b.dk) { const q = el('button', '', n); q.onclick = () => { const c = D.bilik.find((x) => x.a === b.a && x.n === n); if (c) keBilik(c); }; p.append(q); } dl.append(d); }
  I.append(dl); if (Rute.r[b.id]) { const q = el('button', 'utama terbang', 'Show the way again'); q.onclick = () => lawat(b); I.append(q); }
}
const tahun = (b) => { const m = /^(\d) /.exec(b.n), f = /^Form (\d)/.exec(b.n); return m ? `Year ${m[1]} classroom` : f ? `Form ${f[1]} classroom` : b.t; };
const urutan = () => D.bilik.filter((b) => !/lif_tangga|tandas/.test(b.j) || b.n === 'Wudhuk Area');
function jiran(n) { const u = urutan(); let i = u.indexOf(B); if (i < 0) i = u.findIndex((b) => b.a === K); keBilik(u[(i + n + u.length) % u.length]); }
function besar(src, alt, video) {
  const b = $('besar'); b.textContent = ''; const m = el(video ? 'video' : 'img'); m.src = src; if (video) { m.controls = true; m.playsInline = true; m.play().catch(() => 0); } else m.alt = alt;
  const x = el('button', 'ikon'); x.setAttribute('aria-label', 'Close'); x.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5 5 19"/></svg>'; x.onclick = tutupBesar; b.append(m, x); b.onclick = (e) => { if (e.target === b) tutupBesar(); }; b.hidden = false; x.focus();
}
const tutupBesar = () => { $('besar').hidden = true; $('besar').textContent = ''; };
const jalurKe = (n) => { const j = $('jalur'); const i = Math.round(j.scrollLeft / j.clientWidth) + n, m = j.children.length; j.scrollTo({ left: ((i + m) % m) * j.clientWidth, behavior: TENANG ? 'auto' : 'smooth' }); };

// ---------- cari kelas
let kini = 0; const teks = $('c-teks'), hasil = $('hasil');
const normal = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, '');
function cari() {
  const q = normal(teks.value.trim()); hasil.textContent = ''; kini = 0; if (!q) return tutupHasil(); const w = q.split(/\s+/);
  const r = D.bilik.map((b) => { const s = normal(`${b.n} ${tahun(b)} ${b.t} ${D.aras.find((a) => a.k === b.a).n}`); return { b, m: w.every((x) => s.split(' ').some((y) => y.startsWith(x))) ? (normal(b.n).startsWith(q) ? 2 : 1) : 0 }; }).filter((x) => x.m).sort((x, y) => y.m - x.m).slice(0, 9);
  if (!r.length) hasil.append(el('p', '', 'No room with that name')); for (const { b } of r) { const e = el('button', '', b.n); e.append(el('small', '', D.aras.find((a) => a.k === b.a).n)); e.type = 'button'; e.onclick = () => { teks.value = ''; teks.blur(); lawat(b); }; hasil.append(e); }
  hasil.hidden = false; tandaHasil();
}
const tandaHasil = () => [...hasil.querySelectorAll('button')].forEach((e, i) => e.classList.toggle('kini', i === kini));
const tutupHasil = () => { hasil.hidden = true; };
teks.oninput = cari; teks.onfocus = cari; teks.onkeydown = (e) => { const n = hasil.querySelectorAll('button'); e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); n[kini]?.click(); } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); kini = (kini + (e.key === 'ArrowDown' ? 1 : -1) + n.length) % (n.length || 1); tandaHasil(); } else if (e.key === 'Escape') { teks.value = ''; tutupHasil(); teks.blur(); } };
document.addEventListener('pointerdown', (e) => { if (!$('cari').contains(e.target)) tutupHasil(); });

// ---------- sentuhan: seret untuk pusing, tekan untuk pilih
const sinar = new THREE.Raycaster(), tikus = new THREE.Vector2(), satah = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); let tekan = null, senyap = 0;
kanvas.addEventListener('pointerdown', (e) => { tekan = { x: e.clientX, y: e.clientY, t: performance.now(), n: (tekan?.n || 0) + 1 }; senyap = 0; kawal.autoRotate = false; });
kanvas.addEventListener('pointerup', (e) => { const q = tekan; if (!q) return; const d = Math.hypot(e.clientX - q.x, e.clientY - q.y), ms = performance.now() - q.t; tekan = null; if (d < 9 && ms < 500) pilih(e.clientX, e.clientY); });
kanvas.addEventListener('pointercancel', () => (tekan = null)); kanvas.addEventListener('wheel', () => { senyap = 0; kawal.autoRotate = false; }, { passive: true });
const kotakSinar = new THREE.Box3(), titikSinar = new THREE.Vector3();
function sasaranRingan(x, y) { // untuk mod tangan: uji kotak sahaja, jauh lebih murah daripada setiap segi tiga model
  if (S !== 'rumah' && S !== 'susun') return sasaran(x, y); tikus.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); sinar.setFromCamera(tikus, cam);
  if (S === 'rumah') { kotakSinar.min.set(-17, 0, -19); kotakSinar.max.set(17, 27, 24); return sinar.ray.intersectsBox(kotakSinar) ? 'buka' : null; }
  let had = Infinity, t = null; KOD.slice(0, 7).forEach((k, i) => { const y0 = PK[i] + offset(k); kotakSinar.min.set(-17, y0 - 0.4, -19); kotakSinar.max.set(16.5, y0 + 2, 8); const p = sinar.ray.intersectBox(kotakSinar, titikSinar); if (p) { const j = p.distanceTo(sinar.ray.origin); if (j < had) { had = j; t = k; } } }); return t;
}
function sasaran(x, y) {
  tikus.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); sinar.setFromCamera(tikus, cam);
  if (S === 'rumah') return sinar.intersectObject(bangunan, true).length ? 'buka' : null;
  if (S === 'susun') { const h = sinar.intersectObjects(KOD.slice(0, 7).map((k) => aras[k]), true)[0]; if (!h) return null; let o = h.object; while (o && !o.userData.k) o = o.parent; return o?.userData.k || null; }
  satah.constant = -(yAras(K) + 0.5); const p = sinar.ray.intersectPlane(satah, v); if (!p) return null;
  return D.bilik.filter((b) => b.a === K && Math.abs(p.x - b.x) < b.w / 2 && Math.abs(p.z - b.z) < b.d / 2).sort((a, b) => a.w * a.d - b.w * b.d)[0] || null;
}
function pilih(x, y, t = sasaran(x, y)) { if (lawatan) return; if (!t) return S === 'bilik' ? keAras(K) : 0; if (t === 'buka') pergi('susun'); else if (typeof t === 'string') keAras(t); else if (t !== B) lawat(t); }
kanvas.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || tekan || lawatan) return; const t = sasaran(e.clientX, e.clientY); kanvas.style.cursor = t ? 'pointer' : ''; if (S === 'susun') L.forEach((o) => o.e.classList.toggle('kini', o.a?.k === t)); });

$('b-buka').onclick = () => pergi('susun'); $('k-kiri').onclick = () => jiran(-1); $('k-kanan').onclick = () => jiran(1); $('k-aras').onclick = () => keAras(K); $('f-kiri').onclick = () => jalurKe(-1); $('f-kanan').onclick = () => jalurKe(1);
$('l-langkau').onclick = () => lawatan && tamatLawat(lawatan);
// ---------- mod tangan (kamera), hanya bila dihidupkan
let tamatTangan = null, sediaTangan = false; const ID = new WeakMap(); let bilID = 0; const idEl = (e) => { if (!ID.has(e)) ID.set(e, 'e' + ++bilID); return ID.get(e); }; let elKini = null;
const tangan = {
  tinggal() { if (elKini) { elKini.classList.remove('kini-tangan'); elKini = null; } },
  cari(x, y) { // butang atau label paling hampir dengan titik, jika tiada: bilik atau aras dalam 3D
    let e = document.elementFromPoint(x, y)?.closest('button'); if (!e) { let had = 34; for (const q of document.querySelectorAll('button')) { const k = q.getBoundingClientRect(); if (!k.width || getComputedStyle(q).visibility === 'hidden' || q.closest('.sorok,[hidden]')) continue; const j = Math.hypot(Math.max(k.left - x, 0, x - k.right), Math.max(k.top - y, 0, y - k.bottom)); if (j < had) { had = j; e = q; } } }
    if (e !== elKini) { this.tinggal(); if (e) { elKini = e; e.classList.add('kini-tangan'); } } if (e) return { id: idEl(e), tekan: () => e.click() };
    if (lawatan || document.elementFromPoint(x, y) !== kanvas) return null; const t = sasaranRingan(x, y); if (!t || t === B) return null; return { id: typeof t === 'string' ? t : t.id, tekan: () => pilih(x, y, t) };
  },
  pusing(th, ph, z) { if (lawatan || terbangKini || !$('besar').hidden) return; senyap = 0; kawal.autoRotate = false; sfera.setFromVector3(vt.copy(cam.position).sub(kawal.target)); sfera.theta += th; sfera.phi = jepit(sfera.phi + ph, 0.12, kawal.maxPolarAngle); sfera.radius = jepit(sfera.radius * z, Math.max(18, kawal.minDistance), 260); cam.position.setFromSpherical(sfera).add(kawal.target); cam.lookAt(kawal.target); },
  lepas() { this.tinggal(); tamatTangan = null; pulihTajam(); $('b-tangan').setAttribute('aria-pressed', 'false'); }
};
async function togolTangan() {
  if (tamatTangan) return tamatTangan(); if (sediaTangan) return; sediaTangan = true; $('b-tangan').setAttribute('aria-pressed', 'true');
  try { const { mulaTangan } = await import('./tangan.js'); tamatTangan = await mulaTangan(tangan); } catch (e) { console.warn(e); $('b-tangan').setAttribute('aria-pressed', 'false'); petua(e.name === 'TiadaKamera' ? 'Open this page in Chrome or Safari to use the camera' : e.name === 'NotReadableError' ? 'Another app is using the camera. Close it and try again' : e.name === 'NotAllowedError' ? 'Allow the camera in your browser to use hand control' : e.name === 'NotFoundError' ? 'No camera found on this device' : 'Hand control could not start. The mouse still works.'); }
  sediaTangan = false;
}
$('b-tangan').onclick = togolTangan;
$('b-film').onclick = $('b-video').onclick = () => besar('film.mp4', '', true);
$('b-penuh').onclick = () => { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); } catch { /* tidak disokong */ } };
if (!document.documentElement.requestFullscreen) $('b-penuh').hidden = true;
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return; if (document.body.className === 'mod-pembuka') { if (['Escape', 'Enter', 'ArrowRight', 'PageDown', ' '].includes(e.key) && !e.repeat) { e.preventDefault(); pembuka?.(); } return; } if (lawatan) { if (['Escape', 'Enter', 'ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); tamatLawat(lawatan); } return; } if (!$('besar').hidden) { if (e.key === 'Escape') tutupBesar(); return; }
  const i = K ? KOD.indexOf(K) : -1, n = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key];
  if (n) { e.preventDefault(); if (S === 'rumah') n > 0 && pergi('susun'); else if (S === 'susun') n > 0 ? keAras('G') : pergi('rumah'); else if (S === 'bilik') jiran(n); else { const u = urutan().filter((b) => b.a === K); keBilik(n > 0 ? u[0] : u[u.length - 1]); } }
  else if (e.key === 'ArrowUp' && K) { e.preventDefault(); if (i < 6) keAras(KOD[i + 1]); } else if (e.key === 'ArrowDown' && K) { e.preventDefault(); if (i > 0) keAras(KOD[i - 1]); }
  else if (e.key === 'Escape' || e.key === 'Backspace') balik(); else if (e.key === 'Enter' && S === 'bilik' && e.target === document.body) lawat(B); else if (e.key.toLowerCase() === 'f') $('b-penuh').click(); else if (e.key.toLowerCase() === 'h') togolTangan(); else if (e.key === 'Home') pergi('rumah'); else if (e.key === '/') { e.preventDefault(); teks.focus(); }
});

// ---------- pembuka: video ke sekolah -> "Welcome to Sekolah Tinta" -> bangunan biru menjadi 3D -> pusingan 360
const PEMBUKA = { video: 'intro.mp4', hd: 'intro-hd.mp4', // hd untuk skrin besar; fail ringan untuk telefon dan internet perlahan
  sebut: 61.7, // saat narator menyebut "Welcome to Sekolah Tinta"
  // kamera pada bingkai terakhir video, dalam koordinat model: bangunan biru 3D bertindih tepat dengan bangunan dalam video
  pos: [-68.6443, 70.8038, 118.3337], arah: [0.6852, -0.3694, -0.6277], atas: [0.2560, 0.9290, -0.2672], fov: 41.207 };
let rehatLukis = false, pembuka = null; // fungsi "teruskan" bagi langkah semasa
const potongBiru = new THREE.Plane(new THREE.Vector3(0, 1, 0), 60); // songsang bagi `potong`: biru di atas garis imbas, sebenar di bawah
const TANAH = /asph|turf|kerb|yellow|grey|sign/, DEPAN = new THREE.Plane(new THREE.Vector3(0, 0, -1), 29); // tanah dan pagar tidak dibirukan, sama seperti dalam video
function binaBiru() {
  const g = new THREE.Group(), kulit = new THREE.MeshLambertMaterial({ color: 0x2a7de0, emissive: 0x0a3f9c, emissiveIntensity: 0.75, fog: false, side: THREE.DoubleSide, clippingPlanes: [potongBiru, DEPAN] }), tepi = new THREE.LineBasicMaterial({ color: 0x9fe0ff, fog: false, toneMapped: false, transparent: true, opacity: 0.75, clippingPlanes: [potongBiru, DEPAN] });
  bangunan.updateMatrixWorld(true); bangunan.traverse((o) => { if (!o.isMesh || TANAH.test(o.material.name)) return; const e = new THREE.EdgesGeometry(o.geometry, 35); for (const x of [new THREE.Mesh(o.geometry, kulit), new THREE.LineSegments(e, tepi)]) { x.matrixAutoUpdate = false; x.matrix.copy(o.matrixWorld); g.add(x); } });
  g.buang = () => { scene.remove(g); g.children.forEach((x) => x.isLineSegments && x.geometry.dispose()); kulit.dispose(); tepi.dispose(); }; return g;
}
const tunggu = (ms) => new Promise((r) => { const t = setTimeout(r, ms); pembuka = () => { clearTimeout(t); r(); }; });
const ringankan = (v) => { if (!v.src.endsWith(PEMBUKA.hd)) return; const t = v.currentTime, main = !v.paused; v.src = PEMBUKA.video; if (t) v.addEventListener('loadedmetadata', () => { v.currentTime = t; }, { once: true }); if (main) v.play().catch(() => 0); };
const sediaVideo = (v) => new Promise((r) => { // tunggu video HD cukup dimuat; lebih 12 saat: guna fail ringan
  if (v.readyState >= 4 || !v.src.endsWith(PEMBUKA.hd)) return r(); const t = setTimeout(() => { ringankan(v); r(); }, 12000), ok = () => { clearTimeout(t); r(); }; v.addEventListener('canplaythrough', ok, { once: true }); v.addEventListener('error', () => { ringankan(v); ok(); }, { once: true }); v.load(); });
function mainVideo(v) { // tamat bila habis, dilangkau, gagal, atau tersangkut lebih 12 saat
  return new Promise((r) => { let akhir = performance.now(), lalu = -1; const jaga = setInterval(() => { if (v.currentTime !== lalu) { lalu = v.currentTime; akhir = performance.now(); } else if (performance.now() - akhir > 12000) habis(); else if (performance.now() - akhir > 2500) ringankan(v); }, 500), habis = () => { clearInterval(jaga); v.pause(); r(); }; pembuka = habis; v.onended = habis; v.onerror = () => (v.src.endsWith(PEMBUKA.hd) ? ringankan(v) : habis()); v.play().catch(() => { v.muted = true; v.play().catch(habis); }); });
}
const fovVideo = () => { const a = innerWidth / innerHeight, t = Math.tan(PEMBUKA.fov * Math.PI / 360); return a > 1 && a <= 16 / 9 ? PEMBUKA.fov : Math.atan(t * 16 / 9 / a) * 360 / Math.PI; }; // ikut cara video dipotong pada skrin (cover; contain bila menegak)
async function mulaPembuka(v) {
  const P = $('pembuka'), M = $('muat'), me = (terbangKini = { batal: false }), langit = LANGIT.malam[1].clone(); LANGIT.malam[1].set(0x0c2450); document.body.className = 'mod-pembuka'; kawal.enabled = false;
  const p0 = new THREE.Vector3(...PEMBUKA.pos), d0 = new THREE.Vector3(...PEMBUKA.arah), q0 = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(p0, d0.clone().add(p0), new THREE.Vector3(...PEMBUKA.atas)));
  const letak = () => { cam.position.copy(p0); cam.quaternion.copy(q0); cam.fov = fovVideo(); cam.updateProjectionMatrix(); };
  const biru = binaBiru(); scene.add(biru); tukarSuasana(1); bangunan.visible = false; potong.constant = -5; potongBiru.constant = 5; letak(); renderer.render(scene, cam); // sediakan dahulu supaya peralihan tidak tersekat
  M.querySelector('span').textContent = 'Preparing the film'; await sediaVideo(v); M.querySelector('div').remove(); M.querySelector('span').remove(); const b = el('button', 'utama', 'Start'); M.append(b); b.focus();
  let tamat; await new Promise((r) => { const mula = () => { pembuka = null; tamat = mainVideo(v); r(); }; b.onclick = mula; pembuka = mula; }); rehatLukis = true;
  P.hidden = false; const x = el('button', 'kedua', 'Skip'); x.onclick = () => pembuka?.(); const p = el('p', '', 'Welcome to'); p.append(el('strong', '', 'Sekolah Tinta')); P.append(v, p, x); M.style.opacity = 0; M.style.pointerEvents = 'none'; setTimeout(() => M.remove(), 800);
  v.ontimeupdate = () => { if (v.currentTime >= PEMBUKA.sebut) p.classList.add('ada'); };
  await tamat; rehatLukis = false; letak(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); v.classList.add('pudar'); p.classList.add('ada');
  // kamera meneruskan gerakan video, kemudian perlahan ke sudut utama
  const h = kecil(), T = h ? new THREE.Vector3(0, 6, 0) : new THREE.Vector3(-12, 11, -5), skrin = cam.aspect, p1 = new THREE.Vector3().setFromSphericalCoords((h ? 66 : 86) * nisbah(), 0.98, -0.42).add(T), q1 = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(p1, T, THREE.Object3D.DEFAULT_UP)), f0 = cam.fov;
  const kamera = anim(6.4, (t) => { const e = 0.85 * (t * t * t - 2 * t * t + t) + 3 * t * t - 2 * t * t * t, w = lembut(t); cam.position.lerpVectors(p0, p1, e); cam.quaternion.slerpQuaternions(q0, q1, w); cam.fov = f0 + (38 - f0) * w; cam.updateProjectionMatrix(); });
  await tunggu(1900); pembuka = null; x.remove(); v.remove(); v.removeAttribute('src'); v.load(); bangunan.visible = true; cincin.visible = true; setTimeout(() => p.classList.remove('ada'), 700);
  const imbas = anim(2.3, (t) => { const y = -5 + 34 * lembut(t); potong.constant = y; potongBiru.constant = -y; cincin.position.y = y; cincin.material.opacity = Math.sin(Math.PI * jepit(t)) ** 0.5; }); anim(1.6, (t) => tukarSuasana(1 - lembut(t)), 1.2);
  await imbas; cincin.visible = false; potong.constant = 60; biru.buang(); await kamera; tukarSuasana(0); LANGIT.malam[1].copy(langit); kawal.target.copy(T); kawal.enabled = true; if (terbangKini === me) terbangKini = null;
  P.remove(); document.body.className = 'mod-rumah'; $('mula').classList.remove('sorok'); senyap = 0; pandang('rumah', cam.aspect === skrin ? 0.01 : 0.6);
}

// ---------- gelung
let lebar = 0, tinggi = 0, lalu = performance.now();
function saiz() { const w = innerWidth, h = innerHeight; if (w === lebar && h === tinggi) return; const dulu = lebar; lebar = w; tinggi = h; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); L.forEach((o) => (o.w = o.h = 0)); if (dulu && D && !terbangKini && !lawatan) pandang(S, 0.6); }
let bilBingkai = 0, jumBingkai = 0;
const pulihTajam = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, kecil() ? 1.75 : 2)); renderer.setSize(innerWidth, innerHeight, false); };
function ikutKuasa(ms) { // hanya semasa mod tangan pada peranti perlahan: turunkan ketajaman sedikit demi sedikit supaya gerakan kekal lancar
  if (document.hidden || ms > 250 || !tamatTangan) { bilBingkai = jumBingkai = 0; return; } jumBingkai += ms; if (++bilBingkai < 45) return;
  const purata = jumBingkai / bilBingkai, r = renderer.getPixelRatio(); bilBingkai = jumBingkai = 0; const lantaiR = Math.min(r, 1.35); if (purata > 28 && r > lantaiR) { renderer.setPixelRatio(Math.max(lantaiR, r - 0.25)); renderer.setSize(innerWidth, innerHeight, false); }
}
function gelung(t) {
  ikutKuasa(t - lalu);
  const dt = Math.min(lawatan || document.body.className === 'mod-pembuka' ? 0.12 : 0.05, (t - lalu) / 1000); lalu = t; saiz(); maju(dt, t);
  if (rehatLukis) return; kubah.position.copy(cam.position); renderer.render(scene, cam); lukisLabel();
}
function maju(dt, t) {
  dtKini = dt;
  for (const g of [...gerak]) { g.t += dt; if (g.t < 0) continue; const k = jepit(g.t / g.d); g.f(k); if (k >= 1) { gerak.delete(g); g.r(); } }
  gerakLaluan(t);
  senyap += dt; if (!terbangKini) { kawal.autoRotate = !TENANG && !tekan && ((S === 'rumah' && senyap > 1.2) || (S === 'susun' && senyap > 7)); kawal.update(dt); }
  if (S === 'bilik' && kotak.visible) kotak.children[0].material.opacity = 0.13 + 0.07 * Math.sin(t / 420);
}
(async () => {
  try {
    let filem = null; if (!location.hash.slice(1)) { filem = el('video'); Object.assign(filem, { src: !kecil() && innerWidth * devicePixelRatio >= 1200 && !navigator.connection?.saveData ? PEMBUKA.hd : PEMBUKA.video, preload: 'auto', playsInline: true }); }
    const [d, u, a, b, c] = await Promise.all([fetch('data.json').then((r) => r.json()), fetch('rute.json').then((r) => r.json()), gltf('m/sekolah_tinta.glb', 34), gltf('m/sekitar.glb', 22), gltf('m/aras.glb', 40)]);
    D = d; Rute = u; bangunan = a; sekitar = b; semua = c; sediaBangunan(a); sediaSekitar(b); sediaAras(c); scene.add(a, b, c); bar(4);
    for (const x of D.aras) { const e = el('button', '', huruf(x.k)); e.dataset.k = x.k; e.setAttribute('aria-label', x.n); e.title = x.n; e.onclick = () => keAras(x.k); $('rel').append(e); }
    buang.forEach(([o, s, x]) => (o.position.x = x + s * 1.7)); tukarSuasana(0); saiz(); document.body.className = 'mod-rumah'; lukisUI(); $('mula').classList.add('sorok');
    kawal.target.set(10, 60, 0); cam.position.set(-150, 175, 330); cam.lookAt(kawal.target); renderer.compile(scene, cam);
    for (const k of KOD) aras[k].visible = true; renderer.render(scene, cam); for (const k of KOD) aras[k].visible = false;
    renderer.setAnimationLoop(gelung); const h = location.hash.slice(1); self.__uji = { tangan, togolTangan, maju, lawat, pergi, keBilik, keAras, keadaan: () => [S, K, B?.id, !!terbangKini, gerak.size], D };
    if (!h) await mulaPembuka(filem); else { $('muat').style.opacity = 0; setTimeout(() => $('muat').remove(), 800); await pandang('rumah', 3.4); $('mula').classList.toggle('sorok', S !== 'rumah'); senyap = 0; }
    const r = D.bilik.find((x) => x.id === h), l = D.aras.find((x) => 'level-' + huruf(x.k).toLowerCase() === h); if (r) keBilik(r); else if (l) keAras(l.k); else if (h === 'levels') pergi('susun');
    self.__siap = 1;
  } catch (e) { console.error(e); $('muat').querySelector('span').textContent = 'This device could not open the 3D view. Please try another browser.'; }
})();
