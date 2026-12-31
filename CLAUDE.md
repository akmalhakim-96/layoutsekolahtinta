# Layout 3D Sekolah Tinta

Pemilik: Sir Akmal. Balas dalam Bahasa Melayu, ringkas, panggil "Sir". Teks pada laman dalam bahasa Inggeris. Pengguna: ibu bapa dan guru; dibentang terus pada skrin besar dan dibuka di telefon.

Repo ini AWAM dan terus menjadi laman https://layout.sekolahtinta.my (GitHub Pages, `main`, akar). Jangan masukkan wajah atau nama penuh murid. `CNAME` jangan dipadam.

## Keputusan Sir
- Tekan kelas: kamera kekal di LUAR bangunan (POV di dalam memeningkan Sir). Garisan emas melukis dari pagar depan, ke pintu utama, naik TANGGA belakang kiri, sampai ke kelas; kamera hanya mendekat perlahan ikut garisan, tanpa pusingan. Kemudian kad gambar dan maklumat ringkas. Anak panah dan pin merah. Maksimum 6 saat (`HAD` dalam app.js).
- Pembukaan (untuk pembentangan): logo penuh tanpa kotak putih di atas latar langit, butang Start, video pendek Shah Alam 13 saat (`shah-alam.mp4`; Sir tak mahu versi KLCC yang panjang, `intro*.mp4` tidak dipakai), "Welcome to Sekolah Tinta", bangunan biru bertukar menjadi 3D, terus ke pusingan 360. Ada Skip. Pautan terus (`#id-bilik`) melangkau pembukaan.
- Pusingan di paparan utama dari ATAS: kamera tidak boleh turun hingga menembusi bangunan jiran (had dalam `pandang`).
- Animasi sentiasa dimainkan, termasuk pada iPad atau telefon yang menghidupkan Reduce Motion. Jangan pulihkan `prefers-reduced-motion`.
- Mod tangan (kamera) DIBUANG atas permintaan Sir. Jangan tambah semula.
- Semua aras (`tataSusun`): bangunan dan nama aras ada ruang masing-masing, dikira ikut saiz skrin (telefon, tablet, laptop, skrin besar). Tidak boleh bertindih walaupun bangunan dipusing.
- Nama bilik di paparan aras (`tataAras`) mesti kecil dan tidak menutup susun atur: gaya peta pada telefon, label di dinding belakang pada laptop, papan putih sendiri pada skrin besar.
- Papan putih dengan nama kelas di depan setiap kelas dan makmal, di sebelah meja guru (`pasangPapan`).
- Nama aras: Basement (Parking), G (Office), M (Classrooms), 1 (Hall), 2 (Labs), 3 (Classrooms), 4 (Classrooms). Pelan kelas ikut 2027. Bilik CCTV dan stor sengaja tidak dilabel; masjid di sebelah sekolah tidak dilabel.

## Fail
- `app.js`: pentas three.js, keadaan rumah > susun > aras > bilik, `lawat()` = laluan ke bilik, dilihat dari luar. `self.__uji` untuk ujian; `__uji.maju(dt, t)` memajukan animasi tanpa melukis.
- `mulaPembuka()` dan `PEMBUKA` dalam app.js: kamera bingkai terakhir video pembukaan dijajarkan dengan model 3D. Jika video ditukar, kemas kini `pos`, `arah`, `atas`, `fov` dan `sebut`.
- `data.json`: aras dan bilik (`f` gambar, `v` video, `dk` jiran). `rute.json`: laluan lantai, `naik` (pintu ke tangga) dan `r[id]`.
- `m/aras.glb` model aras, `m/sekolah_tinta.glb` bangunan, `m/sekitar.glb` persekitaran, `film.mp4` filem pendek.
- Tiada langkah binaan. Uji dengan Playwright (swiftshader) pada 1280x720 dan 390x780.

## Belum
- Klip sebenar bagi setiap kelas (Sir akan rakam). Kelas satu aras kini berkongsi klip koridor aras itu.
