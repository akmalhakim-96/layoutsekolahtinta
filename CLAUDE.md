# Layout 3D Sekolah Tinta

Pemilik: Sir Akmal. Balas dalam Bahasa Melayu, ringkas, panggil "Sir". Teks pada laman dalam bahasa Inggeris. Pengguna: ibu bapa dan guru; dibentang terus pada skrin besar dan dibuka di telefon.

Repo ini AWAM dan terus menjadi laman https://layout.sekolahtinta.my (GitHub Pages, `main`, akar). Jangan masukkan wajah atau nama penuh murid. `CNAME` jangan dipadam.

## Keputusan Sir
- Tekan kelas: kamera kekal di LUAR bangunan (POV di dalam memeningkan Sir). Garisan emas melukis dari pagar depan, ke pintu utama, naik TANGGA belakang kiri, sampai ke kelas; kamera hanya mendekat perlahan ikut garisan, tanpa pusingan. Kemudian kad gambar dan maklumat ringkas. Anak panah dan pin merah. Maksimum 6 saat (`HAD` dalam app.js).
- Pembukaan (laman kini untuk umum): TIADA video dan tiada butang Start. Logo penuh semasa memuat, "Welcome to Sekolah Tinta", bangunan biru bertukar menjadi 3D (kira-kira 4 saat), terus ke pusingan 360. Tekan skrin untuk mempercepat. Pautan terus (`#id-bilik`) melangkau pembukaan.
- Pusingan di paparan utama dari ATAS: kamera tidak boleh turun hingga menembusi bangunan jiran (had dalam `pandang`).
- Animasi sentiasa dimainkan, termasuk pada iPad atau telefon yang menghidupkan Reduce Motion. Jangan pulihkan `prefers-reduced-motion`.
- Mod tangan (kamera) DIBUANG atas permintaan Sir. Jangan tambah semula.
- Semua aras (`tataSusun`): bangunan dan nama aras ada ruang masing-masing, dikira ikut saiz skrin (telefon, tablet, laptop, skrin besar). Tidak boleh bertindih walaupun bangunan dipusing.
- Nama bilik di paparan aras (`tataAras`) mesti kecil dan tidak menutup susun atur: papan nama 3D pada SEMUA peranti (`papanKecil` ialah papan lebar khas untuk telefon; Sir mahu papan putih nampak di telefon juga).
- Papan nama 3D di depan setiap bilik (`pasangPapan`); kelas dan makmal: papan putih di sebelah meja guru. Lif, tangga dan tandas TIADA papan.
- Level 1 ialah **Multi-Purpose Hall** (bukan "Hall"), dengan 4 gelanggang (`pasangGelanggang`), dari depan ke belakang: Badminton, Futsal & Netball (satu gelanggang: garisan futsal merah, bola jaring kuning), Dodgeball, Sepak Takraw. Label kecil. Kerusi dewan disorok.
- Nama aras: Basement (Parking), G (Office), M (Classrooms), 1 (Multi-Purpose Hall), 2 (Labs), 3 (Classrooms), 4 (Classrooms). Pelan kelas ikut 2027. Bilik CCTV dan stor sengaja tidak dilabel; masjid di sebelah sekolah tidak dilabel.

## Fail
- `app.js`: pentas three.js, keadaan rumah > susun > aras > bilik, `lawat()` = laluan ke bilik, dilihat dari luar. `self.__uji` untuk ujian; `__uji.maju(dt, t)` memajukan animasi tanpa melukis.
- `mulaPembuka()` dalam app.js: pembukaan pendek tanpa video.
- `data.json`: aras dan bilik (`f` gambar, `v` video, `dk` jiran). `rute.json`: laluan lantai, `naik` (pintu ke tangga) dan `r[id]`.
- `m/aras.glb` model aras, `m/sekolah_tinta.glb` bangunan, `m/sekitar.glb` persekitaran, `film.mp4` filem pendek.
- Tiada langkah binaan. Uji dengan Playwright (swiftshader) pada 1280x720 dan 390x780.

## Belum
- Klip sebenar bagi setiap kelas (Sir akan rakam). Kelas satu aras kini berkongsi klip koridor aras itu.
