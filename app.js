// Sekolah Tinta: layout 3D interaktif. Keadaan: rumah -> susun (semua aras) -> aras -> bilik
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const $ = (i) => document.getElementById(i);
const KOD = ['B', 'G', 'M', 'L1', 'L2', 'L3', 'L4', 'R'];
const PK = [-3, 1.2, 5.6, 9.6, 13.7, 17.9, 21.8, 26.4];            // tinggi sebenar setiap aras
const EX = [0.8, 9.8, 18.8, 27.8, 36.8, 45.8, 54.8, 65.3];         // tinggi bila dibuka
const WARNA = { kelas: '#ffb43c', makmal: '#22b883', pejabat: '#f0587a', dewan: '#8f74f0', surau: '#7fbf3a', tandas: '#4aa8f0', kemudahan: '#e6c43c', lif_tangga: '#8a9aac', parkir: '#8a9aac', pintu: '#1d3fbb' };
// Animasi ialah isi laman ini, jadi ia dimainkan juga pada peranti yang menghidupkan Reduce Motion (keputusan Sir); gerakannya perlahan dan ada Skip.
const kecil = () => innerWidth <= 820;
const lembut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const jepit = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const huruf = (k) => k.replace('L', '');

// ---------- pentas
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
const tajam = () => Math.min(devicePixelRatio, kecil() ? 1.75 : matchMedia('(pointer: coarse)').matches ? 1.5 : 2); // tablet: skrin besar, kuasa grafik seperti telefon
renderer.setPixelRatio(tajam());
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

// papan nama di depan setiap bilik (kelas: papan putih di sebelah meja guru). Lif, tangga, tandas, pintu dan parkir tiada papan
const papanKelas = [], papanTelefon = []; // papan biasa, dan papan lebar bertulisan penuh untuk paparan aras pada skrin kecil
const pilihPapan = (telefon, ph) => { papanKelas.forEach((p) => (p.visible = !telefon)); papanTelefon.forEach((p) => { p.visible = telefon; if (telefon) p.rotation.x = ph - Math.PI / 2 + 0.2; }); };
const adaPapan = (b) => !/lif_tangga|tandas|pintu|parkir|gelanggang/.test(b.j), papanTulis = (b) => b.j === 'kelas' || b.j === 'makmal';
function papanKecil(b, rangkaP, kotakP) { // memenuhi lebar bilik dan menghadap kamera (sudut ditetapkan dalam pilihPapan)
  const dewan = b.id === 'l1-hall', w = dewan ? 8 : Math.min(7.4, Math.max(b.w * 0.9, 4.6)), kata = b.n.split(' '), dua = kata.length > 1 && (dewan || (w < 4.8 && b.n.length > 8)), baris = dua ? [kata.slice(0, -1).join(' '), kata[kata.length - 1]] : [b.n], k = document.createElement('canvas'), g = k.getContext('2d');
  g.font = '800 100px Poppins, sans-serif'; const lebar = Math.max(...baris.map((q) => g.measureText(q).width)) / 100, f = Math.min(1.3, (w - 0.45) / lebar), t = Math.max(1.75, f * (dua ? 2.5 : 1.75)), P = 640 / w; k.width = 640; k.height = Math.round(t * P); // f dan t dalam meter
  g.fillStyle = '#fff'; g.fillRect(0, 0, 640, k.height); g.font = `800 ${f * P}px Poppins, sans-serif`; g.fillStyle = '#1d3fbb'; g.textAlign = 'center'; g.textBaseline = 'middle'; baris.forEach((q, i) => g.fillText(q, 320, k.height * 0.43 + (i - (baris.length - 1) / 2) * f * P * 0.98)); { const l = lebar * f * P * 0.42, y = k.height * 0.88; g.strokeStyle = '#ffc531'; g.lineWidth = 0.14 * P; g.lineCap = 'round'; g.beginPath(); g.moveTo(320 - l, y + 3); g.quadraticCurveTo(320, y - 5, 320 + l, y); g.stroke(); }
  const x = new THREE.CanvasTexture(k); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; const G = new THREE.Group(), muka = new THREE.Mesh(new THREE.PlaneGeometry(w, t), new THREE.MeshBasicMaterial({ map: x, fog: false, toneMapped: false })), bingkai = new THREE.Mesh(kotakP, rangkaP); bingkai.scale.set(w + 0.26, t + 0.26, 0.1); bingkai.castShadow = true; muka.position.z = 0.06; G.add(bingkai, muka); G.visible = false;
  G.position.set(dewan ? -8.3 : b.x, b.y + 2.2, dewan ? 14.3 : /garden/.test(b.id) ? b.z + b.d / 2 + 1 : b.z - b.d / 2 - t / 2 + 0.75); // di atas dinding belakang: meja guru tetap nampak
  aras[b.a].add(G); papanTelefon.push(G); G.userData.b = b;
}
async function pasangPapan() {
  await Promise.race([document.fonts?.load('800 100px Poppins').catch(() => 0), new Promise((r) => setTimeout(r, 2500))]);
  const rangkaP = new THREE.MeshStandardMaterial({ color: 0x8b98a6, roughness: 0.4, metalness: 0.4, fog: false }), kotakP = new THREE.BoxGeometry(1, 1, 1), pen = [0x1d3fbb, 0xe5323c, 0x18a058].map((c) => new THREE.MeshBasicMaterial({ color: c, fog: false }));
  for (const b of D.bilik.filter(adaPapan)) {
    const w = b.id === 'l1-hall' ? 4.2 : Math.min(5.4, Math.max(b.w * 0.72, Math.min(b.w * 0.94, 3))), kata = b.n.split(' '), dua = kata.length > 1 && ((w < 3.6 && b.n.length > 8) || b.n.length > 15), t = w * (dua ? 0.56 : 0.4), baris = dua ? [kata.slice(0, -1).join(' '), kata[kata.length - 1]] : [b.n];
    const k = document.createElement('canvas'), H = Math.round(768 * t / w); k.width = 768; k.height = H; const g = k.getContext('2d'); g.fillStyle = '#fdfefe'; g.fillRect(0, 0, 768, H); g.textAlign = 'center'; g.textBaseline = 'middle';
    let f = 154; do { f -= 4; g.font = `800 ${f}px Poppins, sans-serif`; } while (Math.max(...baris.map((q) => g.measureText(q).width)) > 690); g.fillStyle = '#1d3fbb'; baris.forEach((q, i) => g.fillText(q, 384, H * 0.44 + (i - (baris.length - 1) / 2) * f * 1.02)); const l = Math.max(...baris.map((q) => g.measureText(q).width)) / 2, yG = H - (dua ? 42 : 70); g.strokeStyle = '#ffc531'; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(384 - l * 0.8, yG); g.quadraticCurveTo(384, yG - 12, 384 + l * 0.8, yG - 2); g.stroke();
    const x = new THREE.CanvasTexture(k); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; const P = new THREE.Group(), kotakM = (m, sx, sy, sz, px, py, pz) => { const q = new THREE.Mesh(kotakP, m); q.scale.set(sx, sy, sz); q.position.set(px, py, pz); q.castShadow = true; P.add(q); };
    kotakM(rangkaP, w + 0.16, t + 0.16, 0.08, 0, 0, 0); const muka = new THREE.Mesh(new THREE.PlaneGeometry(w, t), new THREE.MeshBasicMaterial({ map: x, fog: false, toneMapped: false })); muka.position.z = 0.05; P.add(muka); if (papanTulis(b)) kotakM(rangkaP, w * 0.7, 0.05, 0.16, 0, -t / 2 - 0.1, 0.1); if (papanTulis(b)) pen.forEach((m, i) => kotakM(m, 0.24, 0.06, 0.06, (i - 1) * 0.36, -t / 2 - 0.05, 0.12));
    P.rotation.x = -0.3; P.position.set(b.id === 'l1-hall' ? 7.5 : b.x, b.y + 0.95 + t / 2, b.id === 'l1-hall' ? -18.2 : /garden/.test(b.id) ? b.z + b.d / 2 - 0.4 : b.z - b.d / 2 + 0.5); aras[b.a].add(P); papanKelas.push(P); P.userData.b = b; papanKecil(b, rangkaP, kotakP); // condong sedikit supaya boleh dibaca dari atas
  }
}

// gelanggang di Multi-Purpose Hall (Level 1); x0..x1 memanjang, z0..z1 melebar, dalam meter model
const GELANGGANG = [
  { n: 'Badminton', x0: -7.6, x1: 5.8, z0: 6.4, z1: 12.5, w: '#2c9a68' },
  { n: 'Futsal & Netball', x0: -7.6, x1: 9.6, z0: -3.4, z1: 5.5, w: '#26405f' },
  { n: 'Dodgeball', x0: -7.6, x1: 7.8, z0: -11.8, z1: -4.3, w: '#ee8238' },
  { n: 'Sepak Takraw', x0: -7.6, x1: 4.8, z0: -18.2, z1: -12.6, w: '#1593a5' },
].map((q) => ({ ...q, id: 'court', a: 'L1', j: 'gelanggang', x: (q.x0 + q.x1) / 2, z: (q.z0 + q.z1) / 2, y: 9.66, d: q.z1 - q.z0 }));
function pasangGelanggang() {
  const X = -8.1, Z = -18.6, W = 18, D_ = 31.6, P = 64, k = document.createElement('canvas'); k.width = W * P; k.height = Math.round(D_ * P); const g = k.getContext('2d'); g.setTransform(P, 0, 0, P, -X * P, -Z * P); g.lineCap = 'square';
  const [B1, F, B3, T] = GELANGGANG, warna = (c, t = 0.09) => { g.strokeStyle = c; g.lineWidth = t; }, garis = (...p) => { g.beginPath(); for (let i = 0; i < p.length; i += 4) { g.moveTo(p[i], p[i + 1]); g.lineTo(p[i + 2], p[i + 3]); } g.stroke(); }, kotakG = (x0, z0, x1, z1) => g.strokeRect(x0, z0, x1 - x0, z1 - z0), lengkung = (x, z, r, a = 0, b = Math.PI * 2) => { g.beginPath(); g.arc(x, z, r, a, b); g.stroke(); }, bulat = (x, z, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, z, r, 0, 7); g.fill(); };
  for (const q of GELANGGANG) { g.fillStyle = q.w; g.fillRect(q.x0 - 0.25, q.z0 - 0.25, q.x1 - q.x0 + 0.5, q.z1 - q.z0 + 0.5); }
  { const { x0, x1, z0, z1, x, z } = B1; warna('#fff'); kotakG(x0, z0, x1, z1); garis(x0, z0 + 0.46, x1, z0 + 0.46, x0, z1 - 0.46, x1, z1 - 0.46, x, z0, x, z1); for (const m of [-1, 1]) { const u = x + m * 1.98, v = m < 0 ? x0 : x1; garis(u, z0, u, z1, v - m * 0.76, z0, v - m * 0.76, z1, u, z, v, z); } }
  { const { x0, x1, z0, z1, x, z } = F, H = Math.PI / 2; // bola jaring kuning, futsal merah
    warna('#ffd22e', 0.1); const a = 0.4, l = x1 - x0 - 2 * a; kotakG(x0 + a, z0 + a, x1 - a, z1 - a); garis(x0 + a + l / 3, z0 + a, x0 + a + l / 3, z1 - a, x1 - a - l / 3, z0 + a, x1 - a - l / 3, z1 - a); lengkung(x, z, 0.5); lengkung(x0 + a, z, 2.95, -H, H); lengkung(x1 - a, z, 2.95, H, 3 * H);
    warna('#ff4a45', 0.12); kotakG(x0, z0, x1, z1); garis(x, z0, x, z1); lengkung(x, z, 1.75); for (const [e, m] of [[x0, 1], [x1, -1]]) { g.beginPath(); g.arc(e, z - 0.9, 2.7, m > 0 ? -H : 3 * H, m > 0 ? 0 : 2 * H, m < 0); g.lineTo(e + m * 2.7, z + 0.9); g.arc(e, z + 0.9, 2.7, m > 0 ? 0 : 2 * H, H, m < 0); g.stroke(); bulat(e + m * 3.4, z, 0.13, '#ff4a45'); } }
  { const { x0, x1, z0, z1, x } = B3; warna('#fff', 0.1); kotakG(x0, z0, x1, z1); garis(x, z0, x, z1); g.setLineDash([0.35, 0.3]); garis(x - 3, z0, x - 3, z1, x + 3, z0, x + 3, z1); g.setLineDash([]); }
  { const { x0, x1, z0, z1, x, z } = T, H = Math.PI / 2; warna('#fff'); kotakG(x0, z0, x1, z1); garis(x, z0, x, z1); lengkung(x, z0, 0.9, 0, 2 * H); lengkung(x, z1, 0.9, 2 * H, 4 * H); for (const m of [-1, 1]) lengkung(x + m * (x1 - x0) * 0.317, z, 0.3); }
  const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; const lantaiG = new THREE.Mesh(new THREE.PlaneGeometry(W, D_), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); lantaiG.rotation.x = -Math.PI / 2; lantaiG.position.set(X + W / 2, 9.665, Z + D_ / 2); lantaiG.receiveShadow = true;
  const G = new THREE.Group(), bahan = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, fog: false, ...o }), putih = bahan(0xf6f8fa), kuning = bahan(0xffd22e), merah = bahan(0xff4a45), batang = new THREE.CylinderGeometry(1, 1, 1, 10), y0 = 9.66;
  const tiang = (m, x, y, z, p, r = 0.06, arah = 'y') => { const q = new THREE.Mesh(batang, m); q.scale.set(r, p, r); q.position.set(x, y0 + y, z); if (arah === 'z') q.rotation.x = Math.PI / 2; if (arah === 'x') q.rotation.z = Math.PI / 2; q.castShadow = true; G.add(q); };
  const jk = document.createElement('canvas'); jk.width = jk.height = 32; const jg = jk.getContext('2d'); jg.strokeStyle = '#fff'; jg.lineWidth = 5; jg.strokeRect(0, 0, 32, 32);
  const jaring = (l, h, x, y, z, ry = Math.PI / 2) => { const jt = new THREE.CanvasTexture(jk); jt.wrapS = jt.wrapT = THREE.RepeatWrapping; jt.repeat.set(l * 4, h * 4); const q = new THREE.Mesh(new THREE.PlaneGeometry(l, h), new THREE.MeshBasicMaterial({ map: jt, transparent: true, side: THREE.DoubleSide, fog: false, depthWrite: false, opacity: 0.85 })); q.rotation.y = ry; q.position.set(x, y0 + y, z); G.add(q); };
  for (const q of [B1, T]) { const l = q.z1 - q.z0 + 0.3; for (const e of [q.z0 - 0.15, q.z1 + 0.15]) tiang(putih, q.x, 0.78, e, 1.56, 0.07); tiang(putih, q.x, 1.52, q.z, l, 0.035, 'z'); jaring(l, 0.72, q.x, 1.16, q.z); }
  for (const [e, m] of [[F.x0, -1], [F.x1, 1]]) { for (const o of [-1.2, 1.2]) tiang(merah, e, 0.65, F.z + o, 1.3, 0.07); tiang(merah, e, 1.3, F.z, 2.4, 0.07, 'z'); jaring(2.4, 1.3, e + m * 0.03, 0.65, F.z); const p = e - m * 0.4; tiang(kuning, p, 1.15, F.z, 2.3, 0.06); const gl = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.045, 8, 22), kuning); gl.rotation.x = Math.PI / 2; gl.position.set(p - m * 0.32, y0 + 2.25, F.z); G.add(gl); }
  const bola = new THREE.SphereGeometry(0.2, 16, 12); [-2.6, -1.3, 0, 1.3, 2.6].forEach((o, i) => { const q = new THREE.Mesh(bola, i % 2 ? kuning : merah); q.position.set(B3.x, y0 + 0.2, B3.z + o); q.castShadow = true; G.add(q); });
  aras.L1.add(lantaiG, G);
}

// ---------- animasi
const gerak = new Set();
function anim(d, f, tunda = 0) { // f(0..1)
  return new Promise((r) => { const g = { t: -tunda, d, f, r, batal: false }; gerak.add(g); g.stop = () => { gerak.delete(g); r(); }; });
}
let terbangKini = null;
const sfera = new THREE.Spherical(), vt = new THREE.Vector3(), v = new THREE.Vector3();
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

// paparan semua aras: bangunan di satu ruang, nama aras di ruang lain; saiz dan jarak dikira ikut skrin supaya tidak pernah bertindih, walaupun bangunan dipusing
const PAKSI = new THREE.Vector3(1.5, 32, -1), JEJARI = 26.5; let tata = null; const geser = new THREE.Vector2(), geserKe = new THREE.Vector2(), kamT = new THREE.PerspectiveCamera(38, 1, 0.5, 2000);
function tataSusun() {
  const W = innerWidth, H = innerHeight, h = kecil(), atas = h ? 122 : 84, bawah = H - (h ? 14 : 20), kiri = h ? 8 : 88, kanan = W - (h ? 8 : 24), kh = jepit((bawah - atas) / 7, 30, W < 600 ? 44 : W < 1100 ? 58 : Math.max(66, H * 0.078));
  const t = $('tanda'); t.style.setProperty('--kh', kh + 'px'); t.classList.toggle('ringkas', W < 900 || kh < 54); const kad = L.filter((o) => o.jenis === 'kad'); kad.forEach((o) => (o.w = o.e.offsetWidth)); const cw = kad.length ? Math.max(...kad.map((o) => o.w)) : tata?.cw || 150, jarak = W < 600 ? 14 : 44;
  const lebarB = kanan - kiri - cw - jarak, tinggiB = bawah - atas; kamT.aspect = W / H; kamT.updateProjectionMatrix(); let r = 220, x = 0, y0 = 0, y1 = 0;
  for (let i = 0; i < 12; i++) { kamT.position.setFromSphericalCoords(r, 1.22, 0).add(PAKSI); kamT.lookAt(PAKSI); kamT.updateMatrixWorld(true); x = 0; y0 = 1e9; y1 = -1e9;
    for (let a = 0; a < 24; a++) for (const y of [EX[0] - 1, EX[1] + 3, EX[7] + 0.5]) { v.set(PAKSI.x + JEJARI * Math.sin(a * Math.PI / 12), y, PAKSI.z + JEJARI * Math.cos(a * Math.PI / 12)).project(kamT); x = Math.max(x, Math.abs(v.x) * W / 2); const Y = (1 - v.y) / 2 * H; y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
    r = jepit(r * Math.max(2 * x / lebarB, (y1 - y0) / tinggiB), 90, 900); }
  const mula = kiri + (kanan - kiri - 2 * x - jarak - cw) / 2; tata = { r, kh, cw, atas, bawah, X0: mula + 2 * x + jarak, gx: mula + x - W / 2, gy: (atas + bawah) / 2 - (y0 + y1) / 2 }; return tata;
}
const kotakAras = {};
function tataAras(k, th, ph) { // satu aras memenuhi ruang antara bar atas, tajuk dan butang aras
  const W = innerWidth, H = innerHeight, h = kecil(), kiri = h ? 14 : Math.min(330, W * 0.24), kanan = W - (h ? 14 : 40), atas = h ? 136 : 96, bawah = H - (h ? 150 : 26); if (!kotakAras[k]) { const b = new THREE.Box3().setFromObject(aras[k]); b.translate(vt.set(0, -aras[k].position.y - PK[KOD.indexOf(k)], 0)); kotakAras[k] = b; }
  const { min: a, max: b } = kotakAras[k], y = yAras(k), T = new THREE.Vector3((a.x + b.x) / 2, y, (a.z + b.z) / 2); kamT.aspect = W / H; kamT.updateProjectionMatrix(); let r = 80, x0, x1, y0, y1;
  for (let i = 0; i < 12; i++) { kamT.position.setFromSphericalCoords(r, ph, th).add(T); kamT.lookAt(T); kamT.updateMatrixWorld(true); x0 = y0 = 1e9; x1 = y1 = -1e9; for (const x of [a.x, b.x]) for (const z of [a.z, b.z]) { v.set(x, y + 1, z).project(kamT); const X = (v.x + 1) / 2 * W, Y = (1 - v.y) / 2 * H; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); } r = jepit(r * Math.max((x1 - x0) / (kanan - kiri), (y1 - y0) / (bawah - atas)), 30, 300); }
  const s = H / (2 * r * Math.tan(19 * Math.PI / 180)), saiz = jepit(s * 1.28, 10.5, 18); // piksel bagi satu meter: nama ikut saiz bilik, bukan menutupnya
  pilihPapan(s < 15, ph);
  if (S === 'aras') for (const o of L) if (o.jenis === 'nama') { o.papan = adaPapan(o.b); const f = o.utama ? saiz : Math.max(9, saiz * 0.84), kata = Math.max(...o.b.n.split(' ').map((q) => q.length)); o.e.classList.add('muat'); o.e.classList.toggle('peta', s < 14); o.e.style.fontSize = f + 'px'; o.e.style.maxWidth = Math.max(o.b.w * s - 4, (kata * 0.66 + 1) * f) + 'px'; o.w = o.h = 0; }
  return { T, r, gx: (kiri + kanan - x0 - x1) / 2, gy: (atas + bawah - y0 - y1) / 2 };
}
function pandang(s, d) { // sudut kamera bagi setiap keadaan
  const n = nisbah(), h = kecil();
  // rumah: kamera sentiasa tinggi di atas bangunan jiran (tinggi 25), supaya tidak menembusinya bila berpusing
  kawal.maxPolarAngle = s === 'rumah' ? 1.05 : 1.53; kawal.minDistance = s === 'rumah' ? 55 : 12;
  if (s === 'rumah') return terbang(h ? new THREE.Vector3(0, 6, 0) : new THREE.Vector3(-12, 11, -5), (h ? 66 : 86) * n, -0.42, 0.98, d ?? 2.2);
  if (s === 'susun') { const t = tataSusun(); geserKe.set(t.gx, t.gy); kawal.minDistance = t.r * 0.98; kawal.maxDistance = Math.max(320, t.r * 1.6); return terbang(PAKSI, t.r, null, 1.22, d ?? 2.4); }
  pilihPapan(false); geserKe.set(0, 0); kawal.maxDistance = 320;
  if (s === 'aras') { const t = sfera.setFromVector3(vt.copy(cam.position).sub(kawal.target)).theta, tegak = innerWidth < innerHeight, th = tegak ? -0.1 : Math.abs(t) < 0.9 ? t * 0.4 : -0.25, ph = tegak ? 0.52 : 0.66, q = tataAras(K, th, ph); geserKe.set(q.gx, q.gy); return terbang(q.T, q.r, th, ph, d ?? 1.8); }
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
    const asal = offset(k), dasar = EX[i] - PK[i], j = K ? i - KOD.indexOf(K) : 0, tuju = dasar + (K && k !== K ? Math.sign(j) * (95 + Math.abs(j) * 9) : 0); if (K && k !== K && !aras[k].visible) return letakAras(k, tuju); aras[k].visible = true; // aras yang sudah tersembunyi kekal tersembunyi
    anim(1.5, (t) => { if (u !== urus) return; letakAras(k, asal + (tuju - asal) * lembut(t)); if (t >= 1 && K && k !== K) aras[k].visible = false; }, 0.03 * Math.abs(j));
  });
}

const kotak = new THREE.Group(); // sorotan bilik
{ const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0); kotak.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffc531, transparent: true, opacity: 0.16, depthWrite: false, fog: false, toneMapped: false })), new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: 0xffd44f, fog: false, toneMapped: false }))); kotak.visible = false; scene.add(kotak); }
function sorot(b) { kotak.visible = !!b && b.id !== 'l1-hall'; if (!b) return; /* dewan: warna gelanggang dibiarkan bersih */ kotak.position.set(b.x, yAras(b.a) + 0.06, b.z); anim(0.8, (t) => kotak.scale.set(b.w + 0.25, 0.05 + 1.75 * lembut(t), b.d + 0.25)); }

async function pergi(s, k = null, b = null, rekod = true, tempoh) {
  if (lawatan) { lawatan.batal = true; lawatan = null; $('lawat').classList.add('sorok'); }
  sorokLaluan(); if (s === S && k === K && b === B) return;
  const lama = S; S = s; K = k; B = b; if (!sibuk) sibuk = true; petua(''); tutupHasil();
  document.body.className = 'mod-' + s;
  if (lama === 'rumah' && s !== 'rumah') { bukaBangunan(); if (s !== 'susun') setTimeout(() => (S === s ? susunAras() : 0), 2300); }
  else if (s === 'rumah') tutupBangunan(); else susunAras();
  sorot(b); lukisUI(); if (rekod) try { history.replaceState(null, '', '#' + (b ? b.id : k ? 'level-' + huruf(k).toLowerCase() : s === 'susun' ? 'levels' : '')); } catch { /* bingkai tertutup */ }
  if (lama === 'rumah' && (s === 'aras' || s === 'bilik')) { const s0 = s; await pandang('susun', 2.3); if (S !== s0 || K !== k || B !== b) return; }
  await pandang(s, tempoh); sibuk = false; senyap = 0;
  if (s === 'susun') petua('Tap a level'); if (s === 'aras') petua('Tap a room');
}
const keBilik = (b) => pergi('bilik', b.a, b), keAras = (k) => pergi('aras', k);
const balik = () => (S === 'bilik' ? keAras(K) : S === 'aras' ? pergi('susun') : S === 'susun' ? pergi('rumah') : 0);
let masaPetua; function petua(t) { const p = $('petua'); clearTimeout(masaPetua); if (!t) return p.classList.add('sorok'); p.textContent = t; p.classList.remove('sorok'); masaPetua = setTimeout(() => p.classList.add('sorok'), 4500); }

// ---------- laluan ke bilik: kamera kekal di LUAR dan mendekat perlahan, sementara garisan emas melukis dari pagar ke bilik
let lawatan = null; const EMAS = new THREE.MeshBasicMaterial({ color: 0xffc531, fog: false, toneMapped: false });
const jejakGaris = new THREE.Mesh(new THREE.BufferGeometry(), EMAS); jejakGaris.visible = false; scene.add(jejakGaris);
const panah = (() => { const b = new THREE.Shape([[-0.62, -0.42], [0, 0.12], [0.62, -0.42], [0.62, 0.02], [0, 0.56], [-0.62, 0.02]].map(([x, y]) => new THREE.Vector2(x, y))), g = new THREE.ShapeGeometry(b); g.rotateX(Math.PI / 2); const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0x1d3fbb, fog: false, toneMapped: false, side: THREE.DoubleSide }), 60); m.count = 0; m.frustumCulled = false; scene.add(m); return m; })();
const pin = new THREE.Group(); let cincinPin; { const m = new THREE.MeshStandardMaterial({ color: 0xe5323c, emissive: 0xe5323c, emissiveIntensity: 0.35, roughness: 0.4, fog: false }), k = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.5, 28), m); k.rotation.x = Math.PI; k.position.y = 0.75; const b = new THREE.Mesh(new THREE.SphereGeometry(0.72, 28, 20), m); b.position.y = 1.72; const p = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })); p.position.y = 1.72; p.scale.set(1, 1, 2.2); const g = new THREE.Group(); g.add(k, b, p); cincinPin = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), new THREE.MeshBasicMaterial({ color: 0xe5323c, transparent: true, side: THREE.DoubleSide, fog: false, depthWrite: false })); cincinPin.rotation.x = -Math.PI / 2; pin.add(g, cincinPin); pin.visible = false; scene.add(pin); }
let laluan = null; // laluan yang sedang dipaparkan
EMAS.transparent = true; EMAS.depthTest = false; jejakGaris.renderOrder = 5; jejakGaris.frustumCulled = false; panah.material.transparent = true; panah.material.depthTest = false; panah.renderOrder = 6; // garisan sentiasa kelihatan, walaupun di belakang lantai
pin.traverse((o) => { o.renderOrder = 8; if (o.material) o.material.transparent = true; });
const kepala = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, toneMapped: false, transparent: true, depthTest: false })); kepala.renderOrder = 7; kepala.visible = false; scene.add(kepala);
const a1 = new THREE.Vector3(), a3 = new THREE.Vector3(), m4 = new THREE.Matrix4(), TANGGA = [-10.4, -19.6];
const PAGAR = [[2, 47], [2.6, 43], [4.6, 38], [4.6, 31], [2.4, 26.5], [-3, 24.4], [-7, 21.5], [-7.6, 17]]; // dari pagar, keliling taman, ke pintu utama
const HAD = { mula: 1.1, lukis: 3.5, tamat: 1.1 }; // jumlah tidak melebihi 6 saat
const halaman = new THREE.Group(), rangka = new THREE.Group(); halaman.visible = rangka.visible = false; scene.add(halaman, rangka); let penanda = [];
function sediaHalaman() { // tanah, taman dan pagar depan daripada model bangunan, tanpa bangunannya
  bangunan.updateMatrixWorld(true); const bahan = new Map(); bangunan.traverse((o) => { if (!o.isMesh || !TANAH.test(o.material.name)) return; if (!bahan.has(o.material)) { const m = o.material.clone(); m.clippingPlanes = null; m.transparent = true; bahan.set(o.material, m); } const x = new THREE.Mesh(o.geometry, bahan.get(o.material)); x.matrixAutoUpdate = false; x.matrix.copy(o.matrixWorld); x.receiveShadow = true; halaman.add(x); });
}
const kaburHalaman = (o) => { halaman.visible = o > 0.01; halaman.children.forEach((x) => { x.material.opacity = o; }); rangka.children.forEach((x) => { x.material.opacity = 0.75 * o; }); };
function tanda3D(teks, x, y, z, kelas = '', w = '#ffc531') { const e = el('span', 'nama ' + kelas, teks); e.style.setProperty('--w', w); $('penanda').append(e); const p = { e, p: new THREE.Vector3(x, y, z), w: e.offsetWidth, kecil: kelas === 'kecil' }; penanda.push(p); return p; }
function lukisPenanda() { for (const q of penanda) { a1.copy(q.p).project(cam); const x = jepit((a1.x + 1) / 2 * innerWidth, q.w / 2 + 6, innerWidth - q.w / 2 - 6), y = (1 - a1.y) / 2 * innerHeight - (q.kecil ? 13 : 46); q.e.style.transform = `translate(${x - q.w / 2}px,${y}px)`; q.e.style.opacity = y > innerHeight - (kecil() ? 130 : 50) ? 0 : 1; } }
function muatkan(titik, th, ph) { // sasaran dan jarak supaya semua titik kelihatan, di antara bar atas dan bar bawah
  const T = new THREE.Box3().setFromPoints(titik).getCenter(new THREE.Vector3()), c = cam.clone(); c.clearViewOffset(); const tg = Math.tan(cam.fov * Math.PI / 360), h = kecil(), X = h ? 0.86 : 0.8, A = 1 - 244 / innerHeight, W = h ? -0.52 : -0.8; let r = 140;
  for (let i = 0; i < 12; i++) { c.position.setFromSphericalCoords(r, ph, th).add(T); c.lookAt(T); c.updateMatrixWorld(true); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of titik) { a1.copy(p).project(c); x0 = Math.min(x0, a1.x); x1 = Math.max(x1, a1.x); y0 = Math.min(y0, a1.y); y1 = Math.max(y1, a1.y); }
    const kn = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 0), at = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 1); T.addScaledVector(kn, (x0 + x1) / 2 * r * tg * c.aspect).addScaledVector(at, ((y0 + y1) / 2 - (A + W) / 2) * r * tg); r = jepit(r * Math.max((x1 - x0) / (2 * X), (y1 - y0) / (A - W)), 45, 420); }
  return { T, r };
}
function pasangLaluan(b, n, yG, yT) { // satu garisan 3D: pagar -> pintu utama -> tangga -> bilik
  const G = n ? Rute.naik : Rute.r[b.id], P = PAGAR.map(([x, z]) => new THREE.Vector3(x, yG - 1, z)); for (const [x, z] of G) P.push(new THREE.Vector3(x, yG + 0.3, z));
  if (n) { const [x, z] = TANGGA; P.push(new THREE.Vector3(x + 0.6, yG + 0.5, z)); for (let y = yG + 2; y < yT - 1; y += 2) P.push(new THREE.Vector3(x, y, z)); P.push(new THREE.Vector3(x + 0.6, yT + 0.2, z)); for (const [a, c] of Rute.r[b.id].slice(1)) P.push(new THREE.Vector3(a, yT + 0.3, c)); }
  const c = new THREE.CatmullRomCurve3(P, false, 'centripetal'); c.arcLengthDivisions = 900; return { c, L: c.getLength(), P };
}
function pasangTiub(q, tebal) { const n = Math.ceil(q.L / 0.7); jejakGaris.geometry.dispose(); jejakGaris.geometry = new THREE.TubeGeometry(q.c, n, tebal, 7); jejakGaris.geometry.setDrawRange(0, 0); jejakGaris.visible = true; laluan = { ...q, n, tebal, u: 0 }; kepala.scale.setScalar(tebal * 1.7); kepala.visible = true; }
function majuLaluan(u) { laluan.u = u; jejakGaris.geometry.setDrawRange(0, Math.floor(u * laluan.n) * 7 * 6); laluan.c.getPointAt(u, kepala.position); }
function susunLaluan(b, n, yG) { // hanya Ground Floor dan aras yang dituju kekal; aras lain keluar ke atas atau ke sisi
  const u = ++urus, t0 = KOD.indexOf(b.a); KOD.forEach((k, i) => {
    const d0 = offset(k), tuju = i === t0 ? EX[i] - PK[i] : yG - PK[1], kekal = i === t0 || i === 1; if (!kekal && !aras[k].visible) return; if (kekal && !aras[k].visible) letakAras(k, tuju); aras[k].visible = true;
    anim(0.95, (t) => { if (u !== urus) { aras[k].position.x = 0; return; } const e = lembut(t); if (kekal) letakAras(k, d0 + (tuju - d0) * e); else if (i > t0) letakAras(k, d0 + 110 * e); else aras[k].position.x = -190 * e; if (t >= 1 && !kekal) { aras[k].visible = false; aras[k].position.x = 0; } });
  });
}
async function lawat(b) {
  if (lawatan || !Rute.r[b.id]) return keBilik(b); const me = (lawatan = { b, batal: false });
  if (S === 'rumah') { lawatan = null; await pergi('susun'); await new Promise((r) => setTimeout(r, 450)); if (S !== 'susun' || lawatan) return; lawatan = me; }
  sorokLaluan(); pilihPapan(false); kawal.autoRotate = false; sorot(null); petua(''); tutupHasil(); const n = KOD.indexOf(b.a) - 1, a = D.aras.find((x) => x.k === b.a), yT = yAras(b.a), yG = n ? yT - 26 - 5 * (n - 1) : yT;
  S = 'lawat'; K = b.a; B = b; document.body.className = 'mod-lawat'; $('l-ke').textContent = b.n; $('l-aras').textContent = n ? `${a.n}, ${n} ${n > 1 ? 'floors' : 'floor'} up` : 'Ground Floor, no stairs'; $('lawat').classList.remove('sorok'); lukisUI();
  susunLaluan(b, n, yG); halaman.position.y = yG - PK[1]; lantai.position.y = yG - 6; const q = pasangLaluan(b, n, yG, yT), akhir = q.P[q.P.length - 1], th = -0.42, ph = 0.98;
  const sudut = [...q.P]; for (const [x, z] of [[-17, -19], [17, -19], [17, 9], [-17, 9]]) { sudut.push(new THREE.Vector3(x, yT + 1, z)); if (n) sudut.push(new THREE.Vector3(x, yG, z)); }
  const { T, r } = muatkan(sudut, th, ph); pasangTiub(q, 0.62 * Math.max(1, r / 135)); pin.scale.setScalar(Math.max(1, r / 100)); pin.position.copy(akhir);
  rangka.clear(); for (let i = 1; i < n; i++) { const y = yG + (yT - yG) * i / n, g = new THREE.BufferGeometry().setFromPoints([[-16.5, -19], [16.5, -19], [16.5, 8], [-16.5, 8]].map(([x, z]) => new THREE.Vector3(x, y, z))), o = new THREE.LineLoop(g, new THREE.LineBasicMaterial({ color: 0x7fb2ff, transparent: true, opacity: 0, fog: false, toneMapped: false })); rangka.add(o); tanda3D(D.aras.find((x) => x.k === KOD[i + 1]).n, TANGGA[0], y - 1.5, TANGGA[1], 'kecil', '#7fb2ff'); }
  rangka.visible = true; tanda3D('Main Gate', PAGAR[1][0], yG, PAGAR[1][1]); if (n) tanda3D('Stairs', TANGGA[0], yG + 0.5, TANGGA[1], 'kecil', '#8a9aac'); anim(0.8, (t) => { if (!me.batal) kaburHalaman(t); });
  majuLaluan(0); await terbang(T, r, th, ph, HAD.mula); if (me.batal) return; terbangKini = me; kawal.enabled = false;
  const T1 = T.clone().lerp(akhir, 0.42), r1 = r * 0.74, jumlah = HAD.lukis + HAD.tamat, arah = new THREE.Vector3().setFromSphericalCoords(1, ph, th); let sampai = false;
  await anim(jumlah, (t) => { if (me.batal) return; const e = (1 - Math.cos(Math.PI * t)) / 2, u = jepit(t * jumlah / HAD.lukis); majuLaluan(0.35 * u + 0.65 * (1 - Math.cos(Math.PI * u)) / 2); kawal.target.lerpVectors(T, T1, e); cam.position.copy(kawal.target).addScaledVector(arah, r + (r1 - r) * e); cam.lookAt(kawal.target); // satu gerakan lembut sahaja, tanpa pusingan
    if (u >= 1 && !sampai) { sampai = true; kepala.visible = false; pin.visible = true; sorot(b); tanda3D(b.n, akhir.x, akhir.y + 4.2 * pin.scale.x, akhir.z, 'kini'); } });
  tamatLawat(me);
}
function sorokLaluan() { jejakGaris.visible = pin.visible = kepala.visible = rangka.visible = false; laluan = null; panah.count = 0; kaburHalaman(0); lantai.position.y = -0.6; penanda = []; $('penanda').textContent = ''; }
function tamatLawat(me) { // sampai: kad gambar dan maklumat keluar
  if (lawatan !== me) return; me.batal = true; lawatan = null; $('lawat').classList.add('sorok'); const b = me.b; S = 'lawat'; K = null; B = null; pergi('bilik', b.a, b, true, 2.8); // perlahan, supaya tidak memeningkan
}
function gerakLaluan(t) { // anak panah bergerak ke arah destinasi, pin melantun
  if (laluan) { const { c, L, u, tebal } = laluan, jarak = 3.6 * tebal, n = Math.floor(u * L / jarak); let j = 0; for (let i = 0; i < n && j < 60; i++) { const d = (i + (t / 700) % 1) * jarak; if (d > u * L - tebal * 2) continue; c.getTangentAt(d / L, a3); if (Math.abs(a3.y) > 0.5) continue; c.getPointAt(d / L, a1); m4.makeRotationY(Math.atan2(a3.x, a3.z)); m4.scale(pin.scale.clone().setScalar(tebal * 1.15)); m4.setPosition(a1.x, a1.y + tebal, a1.z); panah.setMatrixAt(j++, m4); } panah.count = j; panah.instanceMatrix.needsUpdate = true; lukisPenanda(); } else panah.count = 0;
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
    if (S === 'bilik' && (b !== B || adaPapan(b))) continue; /* papan putih sudah menunjukkan nama */ const lif = /lif_tangga|tandas/.test(b.j) && b.n !== 'Wudhuk Area';
    const e = el('button', 'nama' + (lif ? ' kecil' : '') + (b === B ? ' kini' : ''), b.n); e.style.setProperty('--w', WARNA[b.j]); e.onclick = () => (b === B ? 0 : lawat(b)); tanda.append(e); L.push({ e, b, jenis: 'nama', utama: lif ? 0 : b.w * b.d });
  }
  if (K === 'L1' && (S === 'aras' || B?.id === 'l1-hall')) for (const b of GELANGGANG) { const e = el('button', 'nama kecil', b.n); e.style.setProperty('--w', b.w); e.onclick = () => { const h = D.bilik.find((q) => q.id === 'l1-hall'); if (h !== B) lawat(h); }; tanda.append(e); L.push({ e, b: { ...b, w: b.x1 - b.x0 }, jenis: 'nama', utama: 0 }); }
  L.sort((x, y) => (y.utama || 0) - (x.utama || 0));
}
function lukisLabel() {
  const W = innerWidth, H = innerHeight; if (!L.length) return;
  if (L[0].jenis === 'kad') { // kad aras di kanan dengan garis penunjuk, seperti dalam video drone
    const R = L.map((o) => { const i = KOD.indexOf(o.a.k); let best = null; for (const [x, z] of [[-17, -19], [16.5, -19], [16.5, 8], [-17, 8]]) { v.set(x, PK[i] + offset(o.a.k), z).project(cam); const X = (v.x + 1) / 2 * W, Y = (1 - v.y) / 2 * H; if (!best || X > best[0]) best = [X, Y]; } return { o, p: best }; }).sort((a, b) => a.p[1] - b.p[1]);
    if (!tata) tataSusun(); const { kh: h, X0, atas, bawah } = tata; let y = -1e9;
    for (const r of R) { r.y = Math.max(r.p[1] - h / 2, y + h, atas); y = r.y; } for (let i = R.length - 1; i >= 0; i--) { const had = i === R.length - 1 ? bawah - h : R[i + 1].y - h; if (R[i].y > had) R[i].y = had; }
    const alih = jepit(R.reduce((j, r) => j + r.p[1] - h / 2 - r.y, 0) / R.length, atas - R[0].y, bawah - h - R[R.length - 1].y); for (const r of R) r.y += alih; // kad seimbang di kiri kanan aras masing-masing
    for (const { o, p, y: Y } of R) { o.e.style.transform = `translate(${X0}px,${Y}px)`; o.ln.setAttribute('x1', p[0]); o.ln.setAttribute('y1', p[1]); o.ln.setAttribute('x2', X0 + 4); o.ln.setAttribute('y2', Y + h / 2 - 2); o.c.setAttribute('cx', p[0]); o.c.setAttribute('cy', p[1]); }
    const m = jepit(1 - Math.max(...KOD.map((k, i) => Math.abs(offset(k) - EX[i] + PK[i]))) / 12); tanda.style.opacity = garis.style.opacity = m; return;
  }
  garis.style.opacity = 0; const ada = []; const dekat = Math.abs(offset(K) - EX[KOD.indexOf(K)] + PK[KOD.indexOf(K)]) < 0.6 && (S === 'aras' || !terbangKini); tanda.style.opacity = dekat ? 1 : 0;
  for (const o of L) {
    // di aras: nama di dinding belakang, supaya susun atur bilik nampak
    const b = o.b, tepi = S === 'aras', dewan = tepi && b.id === 'l1-hall'; v.set(dewan ? -6.6 : b.x, yAras(b.a) + (b.j === 'gelanggang' ? 0.1 : 1.7), dewan ? 13.6 : tepi ? b.z - b.d / 2 : b.z).project(cam); const X0 = (v.x + 1) / 2 * W, Y0 = (1 - v.y) / 2 * H; o.w = o.w || o.e.offsetWidth; const X = X0 > 0 && X0 < W ? jepit(X0, o.w / 2 + 6, W - o.w / 2 - 6) : X0; o.h = o.h || o.e.offsetHeight; const Y = tepi ? Y0 + o.h * 0.62 : Y0;
    let y = Y, ok = false; for (const dy of [0, -o.h * 0.9, o.h * 0.9]) { y = Y + dy; if (!ada.some((q) => Math.abs(q[0] - X) < (q[2] + o.w) / 2 + 3 && Math.abs(q[1] - y) < (q[3] + o.h) / 2 + 2)) { ok = true; break; } }
    const tunjuk = v.z < 1 && (ok || b === B) && !o.papan && (b.j !== 'gelanggang' || y > 84); if (tunjuk) ada.push([X, y, o.w, o.h]); o.e.style.transform = `translate(${X - o.w / 2}px,${y - o.h / 2}px)`; o.e.style.opacity = tunjuk ? 1 : 0; o.e.style.visibility = tunjuk ? 'visible' : 'hidden';
  }
}
const FOTO_ARAS = { G: ['lobby-1', 'Ground Floor lobby'], M: ['year4-1', 'Level M classroom row'], L1: ['hall-1', 'Multi-Purpose Hall'], L2: ['makerlab1-1', 'Level 2 labs'], L3: ['level3-1', 'Level 3 classrooms'], L4: ['form-1', 'Level 4 classrooms'] };
function kadBilik() {
  const b = B, a = D.aras.find((x) => x.k === b.a), j = $('jalur'), F = b.f.length ? b.f : FOTO_ARAS[b.a] ? [FOTO_ARAS[b.a]] : [], naik = KOD.indexOf(b.a) - 1; j.textContent = ''; $('foto').hidden = !F.length && !b.v; $('foto').querySelector('nav').hidden = F.length + (b.v ? 1 : 0) < 2;
  for (const [f, c] of F) { const g = el('figure'), i = el('img'); i.src = `gambar/${f}.jpg`; i.alt = c; i.onclick = () => besar(i.src, c); g.append(i, el('figcaption', '', c)); j.append(g); }
  if (b.v) { const g = el('figure'), i = el('video'); Object.assign(i, { src: `v/${b.v}.mp4`, muted: true, loop: true, playsInline: true, autoplay: true, preload: 'metadata' }); i.onclick = () => mainKlip(b); g.append(i, el('figcaption', '', 'Video')); j.append(g); i.play().catch(() => 0); } j.scrollLeft = 0;
  const I = $('isi'); I.textContent = ''; I.scrollTop = 0; I.append(el('h2', '', b.n)); const l = el('div'); l.id = 'letak'; const t = el('div'); t.append(el('strong', '', a.n)); t.append(el('span', '', tahun(b))); l.append(el('b', '', huruf(b.a)), t); I.append(l);
  if (b.i) I.append(el('p', '', b.i)); const dl = el('dl'), baris = (x, y) => { const d = el('div'); d.append(el('dt', '', x), el('dd', '', y)); dl.append(d); return d; };
  if (Rute.r[b.id] && b.j !== 'pintu') { baris('From the Main Entrance', naik < 1 ? 'Same floor, no stairs' : `${naik} ${naik > 1 ? 'floors' : 'floor'} up by the stairs`); }
  if (b.id === 'l1-hall') baris('Courts', 'Badminton, Futsal and Netball, Dodgeball, Sepak Takraw');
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
const jalurKe = (n) => { const j = $('jalur'); const i = Math.round(j.scrollLeft / j.clientWidth) + n, m = j.children.length; j.scrollTo({ left: ((i + m) % m) * j.clientWidth, behavior: 'smooth' }); };

// ---------- cari kelas
let kini = 0; const teks = $('c-teks'), hasil = $('hasil');
const normal = (s) => s.toLowerCase().replace(/-/g, ' ').replace(/[^a-z0-9 ]/g, '');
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
function sasaran(x, y) {
  tikus.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); sinar.setFromCamera(tikus, cam);
  if (S === 'rumah') return sinar.intersectObject(bangunan, true).length ? 'buka' : null;
  if (S === 'susun') { const h = sinar.intersectObjects(KOD.slice(0, 7).map((k) => aras[k]), true)[0]; if (!h) return null; let o = h.object; while (o && !o.userData.k) o = o.parent; return o?.userData.k || null; }
  for (const q of sinar.intersectObjects([...papanKelas, ...papanTelefon].filter((q) => q.visible && q.userData.b.a === K), true)) { const b = q.object.parent.userData.b; if (b) return b; } // tekan papan = pilih biliknya, walaupun papan berada di atas bilik lain
  satah.constant = -(yAras(K) + 0.5); const p = sinar.ray.intersectPlane(satah, v); if (!p) return null;
  return D.bilik.filter((b) => b.a === K && Math.abs(p.x - b.x) < b.w / 2 && Math.abs(p.z - b.z) < b.d / 2).sort((a, b) => a.w * a.d - b.w * b.d)[0] || null;
}
function pilih(x, y) { if (lawatan) return; const t = sasaran(x, y); if (!t) return S === 'bilik' ? keAras(K) : 0; if (t === 'buka') pergi('susun'); else if (typeof t === 'string') keAras(t); else if (t !== B) lawat(t); }
kanvas.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || tekan || lawatan) return; const t = sasaran(e.clientX, e.clientY); kanvas.style.cursor = t ? 'pointer' : ''; if (S === 'susun') L.forEach((o) => o.e.classList.toggle('kini', o.a?.k === t)); });

$('b-buka').onclick = () => pergi('susun'); $('k-kiri').onclick = () => jiran(-1); $('k-kanan').onclick = () => jiran(1); $('k-aras').onclick = () => keAras(K); $('f-kiri').onclick = () => jalurKe(-1); $('f-kanan').onclick = () => jalurKe(1);
$('l-langkau').onclick = () => lawatan && tamatLawat(lawatan);
$('b-film').onclick = $('b-video').onclick = () => besar('film.mp4', '', true);
$('b-penuh').onclick = () => { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); } catch { /* tidak disokong */ } };
if (!document.documentElement.requestFullscreen) $('b-penuh').hidden = true;
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return; if (document.body.className === 'mod-pembuka') { if (['Escape', 'Enter', 'ArrowRight', 'PageDown', ' '].includes(e.key) && !e.repeat) { e.preventDefault(); pembuka?.(); } return; } if (lawatan) { if (['Escape', 'Enter', 'ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); tamatLawat(lawatan); } return; } if (!$('besar').hidden) { if (e.key === 'Escape') tutupBesar(); return; }
  const i = K ? KOD.indexOf(K) : -1, n = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key];
  if (n) { e.preventDefault(); if (S === 'rumah') n > 0 && pergi('susun'); else if (S === 'susun') n > 0 ? keAras('G') : pergi('rumah'); else if (S === 'bilik') jiran(n); else { const u = urutan().filter((b) => b.a === K); keBilik(n > 0 ? u[0] : u[u.length - 1]); } }
  else if (e.key === 'ArrowUp' && K) { e.preventDefault(); if (i < 6) keAras(KOD[i + 1]); } else if (e.key === 'ArrowDown' && K) { e.preventDefault(); if (i > 0) keAras(KOD[i - 1]); }
  else if (e.key === 'Escape' || e.key === 'Backspace') balik(); else if (e.key === 'Enter' && S === 'bilik' && e.target === document.body) lawat(B); else if (e.key.toLowerCase() === 'f') $('b-penuh').click(); else if (e.key === 'Home') pergi('rumah'); else if (e.key === '/') { e.preventDefault(); teks.focus(); }
});

// ---------- pembuka: "Welcome to Sekolah Tinta" -> bangunan biru menjadi 3D -> pusingan 360 (kira-kira 4 saat, tanpa video)
let pembuka = null; // teruskan segera
const potongBiru = new THREE.Plane(new THREE.Vector3(0, 1, 0), 60); // songsang bagi `potong`: biru di atas garis imbas, sebenar di bawah
const TANAH = /asph|turf|kerb|yellow|grey|sign/, DEPAN = new THREE.Plane(new THREE.Vector3(0, 0, -1), 29); // tanah dan pagar tidak dibirukan
function binaBiru() {
  const g = new THREE.Group(), kulit = new THREE.MeshLambertMaterial({ color: 0x2a7de0, emissive: 0x0a3f9c, emissiveIntensity: 0.75, fog: false, side: THREE.DoubleSide, clippingPlanes: [potongBiru, DEPAN] }), tepi = new THREE.LineBasicMaterial({ color: 0x9fe0ff, fog: false, toneMapped: false, transparent: true, opacity: 0.75, clippingPlanes: [potongBiru, DEPAN] });
  bangunan.updateMatrixWorld(true); bangunan.traverse((o) => { if (!o.isMesh || TANAH.test(o.material.name)) return; const e = new THREE.EdgesGeometry(o.geometry, 35); for (const x of [new THREE.Mesh(o.geometry, kulit), new THREE.LineSegments(e, tepi)]) { x.matrixAutoUpdate = false; x.matrix.copy(o.matrixWorld); g.add(x); } });
  g.buang = () => { scene.remove(g); g.children.forEach((x) => x.isLineSegments && x.geometry.dispose()); kulit.dispose(); tepi.dispose(); }; return g;
}
const tunggu = (ms) => new Promise((r) => { const t = setTimeout(r, ms); pembuka = () => { clearTimeout(t); r(); }; });
async function mulaPembuka() {
  const P = $('pembuka'), M = $('muat'), langit = LANGIT.malam[1].clone(); LANGIT.malam[1].set(0x0c2450); document.body.className = 'mod-pembuka';
  const biru = binaBiru(); scene.add(biru); tukarSuasana(1); bangunan.visible = false; potong.constant = -5; potongBiru.constant = 5;
  kawal.target.set(0, kecil() ? 9 : 19, -3); cam.position.setFromSphericalCoords((kecil() ? 105 : 165) * nisbah(), 1.05, -0.8).add(kawal.target); cam.lookAt(kawal.target); renderer.render(scene, cam); // sediakan dahulu supaya peralihan tidak tersekat
  P.hidden = false; const p = el('p', '', 'Welcome to'); p.append(el('strong', '', 'Sekolah Tinta')); P.append(p); P.onclick = () => pembuka?.(); M.style.opacity = 0; M.style.pointerEvents = 'none'; setTimeout(() => M.remove(), 800);
  requestAnimationFrame(() => p.classList.add('ada')); await tunggu(1600); pembuka = null; const kamera = pandang('rumah', 3.6); bangunan.visible = true; cincin.visible = true; p.classList.remove('ada');
  const imbas = anim(1.9, (t) => { const y = -5 + 34 * lembut(t); potong.constant = y; potongBiru.constant = -y; cincin.position.y = y; cincin.material.opacity = Math.sin(Math.PI * jepit(t)) ** 0.5; }); anim(1.4, (t) => tukarSuasana(1 - lembut(t)), 0.9);
  await imbas; cincin.visible = false; potong.constant = 60; biru.buang(); await kamera; tukarSuasana(0); LANGIT.malam[1].copy(langit); P.remove(); document.body.className = 'mod-rumah'; $('mula').classList.remove('sorok'); senyap = 0;
}

// ---------- gelung
let lebar = 0, tinggi = 0, lalu = performance.now();
function saiz() { const w = innerWidth, h = innerHeight; if (w === lebar && h === tinggi) return; const dulu = lebar; lebar = w; tinggi = h; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); L.forEach((o) => (o.w = o.h = 0)); if (dulu && D && !terbangKini && !lawatan) pandang(S, 0.6); }
function terapGeser(dt) { // alih gambar supaya bangunan berada di tengah ruangnya sendiri
  geser.lerp(geserKe, 1 - Math.exp(-dt * 4)); if (geser.distanceTo(geserKe) < 0.3) geser.copy(geserKe);
  if (geser.lengthSq() > 0) cam.setViewOffset(innerWidth, innerHeight, -geser.x, -geser.y, innerWidth, innerHeight); else if (cam.view) cam.clearViewOffset();
}
function gelung(t) {
  const dt = Math.min(lawatan || document.body.className === 'mod-pembuka' ? 0.12 : 0.05, (t - lalu) / 1000); lalu = t; saiz(); maju(dt, t);
  terapGeser(dt); kubah.position.copy(cam.position); renderer.render(scene, cam); lukisLabel();
}
function maju(dt, t) {
  for (const g of [...gerak]) { g.t += dt; if (g.t < 0) continue; const k = jepit(g.t / g.d); g.f(k); if (k >= 1) { gerak.delete(g); g.r(); } }
  gerakLaluan(t);
  senyap += dt; if (!terbangKini) { kawal.autoRotate = !tekan && ((S === 'rumah' && senyap > 1.2) || (S === 'susun' && senyap > 7)); kawal.update(dt); }
  if (S === 'bilik' && kotak.visible) kotak.children[0].material.opacity = 0.13 + 0.07 * Math.sin(t / 420);
}
(async () => {
  try {
    const [d, u, a, b, c] = await Promise.all([fetch('data.json').then((r) => r.json()), fetch('rute.json').then((r) => r.json()), gltf('m/sekolah_tinta.glb', 34), gltf('m/sekitar.glb', 22), gltf('m/aras.glb', 40)]);
    D = d; Rute = u; bangunan = a; sekitar = b; semua = c; sediaBangunan(a); sediaSekitar(b); sediaAras(c); sediaHalaman(); aras.L1.getObjectByName('L1_kerusi')?.removeFromParent(); pasangGelanggang(); await pasangPapan(); scene.add(a, b, c); bar(4);
    for (const x of D.aras) { const e = el('button', '', huruf(x.k)); e.dataset.k = x.k; e.setAttribute('aria-label', x.n); e.title = x.n; e.onclick = () => keAras(x.k); $('rel').append(e); }
    buang.forEach(([o, s, x]) => (o.position.x = x + s * 1.7)); tukarSuasana(0); saiz(); document.body.className = 'mod-rumah'; lukisUI(); $('mula').classList.add('sorok');
    kawal.target.set(10, 60, 0); cam.position.set(-150, 175, 330); cam.lookAt(kawal.target); renderer.compile(scene, cam);
    for (const k of KOD) aras[k].visible = true; renderer.render(scene, cam); for (const k of KOD) aras[k].visible = false;
    renderer.setAnimationLoop(gelung); const h = location.hash.slice(1); self.__uji = { maju, lawat, pergi, keBilik, keAras, keadaan: () => [S, K, B?.id, !!terbangKini, gerak.size], D };
    if (!h) await mulaPembuka(); else { $('muat').style.opacity = 0; setTimeout(() => $('muat').remove(), 800); await pandang('rumah', 3.4); $('mula').classList.toggle('sorok', S !== 'rumah'); senyap = 0; }
    const r = D.bilik.find((x) => x.id === h), l = D.aras.find((x) => 'level-' + huruf(x.k).toLowerCase() === h); if (r) keBilik(r); else if (l) keAras(l.k); else if (h === 'levels') pergi('susun');
    self.__siap = 1;
  } catch (e) { console.error(e); $('muat').querySelector('span').textContent = 'This device could not open the 3D view. Please try another browser.'; }
})();
