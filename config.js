/**
 * KONFIGURASI UTAMA "SEMESTA AMALIA"
 * ------------------------------------------------------------
 * Semua teks, foto, lagu, tema, tanggal hitung mundur, alasan,
 * dan pertanyaan kuis bisa kamu ubah langsung di file ini.
 *
 * Catatan penting:
 * - Ganti setiap bagian bertanda [ISI SENDIRI] dengan cerita/foto asli kamu.
 * - Letakkan file MP3 di folder `public/music/` sesuai path pada `MUSIK_LIST`.
 * - Jangan menampilkan lirik lagu di dalam daftar.
 */

export const SITE_CONFIG = {
  judul: 'Semesta Amalia',
  subjudul: 'Ditulis untuk Amalia, dari aku.',
  namaPenerima: 'Amalia',
  namaPengirim: '[ISI SENDIRI — nama panggilanmu]',
  namaKarakter: 'Bintang',
  namaAI: 'Bintang',

  // Tanggal hitung mundur (format ISO dengan zona waktu WIB +07:00)
  tanggalTarget: '2027-01-01T00:00:00+07:00',
  labelTarget: 'Menuju 1 Januari 2027',
  pesanTahunBaru:
    'Selamat datang, 2027. Semoga di tahun ini kita bisa bertemu, lebih banyak mendengar, dan sama-sama tumbuh menjadi versi terbaik dari diri masing-masing.',

  // Surat pembuka dengan efek ketik
  suratPembuka: {
    judul: 'Untuk Amalia, yang membuka gerbang ini',
    tanggal: '[ISI SENDIRI — contoh: 29 Desember 2026]',
    paragraf: [
      'Halo, Amalia.',
      'Aku membuat tempat kecil ini pelan-pelan supaya ada satu sudut yang bisa kamu buka kapan pun kamu mau — saat senang, saat capek, atau saat butuh tenang sebentar.',
      'Di dalamnya ada cerita yang belum sempat aku sampaikan utuh, ada buku "Tentang Amalia", galeri kecil, pohon tiga puluh alasan, ruang kapsul waktu, permainan ringan, dan teman ngobrol AI bernama Bintang.',
      'Semua kenangan pribadi sengaja aku beri tanda [ISI SENDIRI] kalau memang belum kutulis, supaya aku tidak pernah mengarang hal yang tidak benar-benar terjadi.',
      'Silakan jelajahi pelan-pelan, ya. Tidak ada yang buru-buru di sini.',
    ],
    penutup: 'Dengan jujur dan pelan-pelan,',
    tandaTangan: '[ISI SENDIRI — nama panggilanmu]',
  },
};

/**
 * 5 TEMA VISUAL (3D + Antarmuka)
 * Ganti urutan atau warna jika diinginkan.
 */
export const THEMES = [
  {
    id: 'galaksi',
    nama: 'Galaksi',
    deskripsi: 'Langit malam berbintang dan nebula lembut',
    bg: '#0e1026',
    bgAlt: '#171a3c',
    surface: 'rgba(22, 25, 58, 0.86)',
    surfaceSolid: '#191d42',
    border: 'rgba(255, 255, 255, 0.14)',
    text: '#f5f3ff',
    textMuted: '#c3bddf',
    accent: '#f4a7c9',
    accentStrong: '#ea7db0',
    accentInk: '#1b1020',
    secondary: '#93bcff',
    fog: '#10122c',
    skyTop: '#080a1c',
    skyBottom: '#231f4d',
    particleColor: '#f8d7ec',
    groundColor: '#1b1d40',
    lightWarm: '#ffd6e7',
    lightCool: '#7aa7ff',
    particleType: 'stars',
  },
  {
    id: 'sakura',
    nama: 'Sakura',
    deskripsi: 'Kelopak senja hangat di tepi sungai tenang',
    bg: '#241521',
    bgAlt: '#331d2d',
    surface: 'rgba(50, 29, 44, 0.86)',
    surfaceSolid: '#372030',
    border: 'rgba(255, 226, 236, 0.18)',
    text: '#fff5f8',
    textMuted: '#e2c2cf',
    accent: '#ffb5cb',
    accentStrong: '#f58dae',
    accentInk: '#2a1220',
    secondary: '#ffd7a6',
    fog: '#2c1927',
    skyTop: '#1f1220',
    skyBottom: '#572f44',
    particleColor: '#ffc9d9',
    groundColor: '#3a2232',
    lightWarm: '#ffe2c2',
    lightCool: '#f7a6c2',
    particleType: 'petals',
  },
  {
    id: 'bawah-laut',
    nama: 'Bawah Laut',
    deskripsi: 'Cahaya air pirus dan gelembung tenang',
    bg: '#081d28',
    bgAlt: '#0e2c3b',
    surface: 'rgba(13, 42, 56, 0.86)',
    surfaceSolid: '#103242',
    border: 'rgba(190, 243, 255, 0.16)',
    text: '#effcff',
    textMuted: '#a6d2de',
    accent: '#7ce5df',
    accentStrong: '#4fd0c8',
    accentInk: '#062026',
    secondary: '#9fd8ff',
    fog: '#092330',
    skyTop: '#051520',
    skyBottom: '#144b5e',
    particleColor: '#9af2ef',
    groundColor: '#0e3545',
    lightWarm: '#b7f5f0',
    lightCool: '#4f9ec7',
    particleType: 'bubbles',
  },
  {
    id: 'kota-hujan',
    nama: 'Kota Hujan',
    deskripsi: 'Jalan malam sehabis hujan dan lampu kafe hangat',
    bg: '#101824',
    bgAlt: '#1a2535',
    surface: 'rgba(24, 34, 49, 0.88)',
    surfaceSolid: '#1c2839',
    border: 'rgba(220, 232, 248, 0.15)',
    text: '#f3f6fb',
    textMuted: '#b7c4d6',
    accent: '#f5c07d',
    accentStrong: '#e9a555',
    accentInk: '#20160b',
    secondary: '#90b6e8',
    fog: '#141e2d',
    skyTop: '#0c121c',
    skyBottom: '#29374c',
    particleColor: '#b7cde8',
    groundColor: '#1a2433',
    lightWarm: '#ffd296',
    lightCool: '#7c9ec7',
    particleType: 'rain',
  },
  {
    id: 'dunia-coding',
    nama: 'Dunia Coding',
    deskripsi: 'Meja malam tenang, kode hangat, dan langit kota',
    bg: '#0c151c',
    bgAlt: '#13212b',
    surface: 'rgba(18, 31, 41, 0.88)',
    surfaceSolid: '#152531',
    border: 'rgba(186, 235, 224, 0.16)',
    text: '#effaf8',
    textMuted: '#a7c8c2',
    accent: '#8fe3c1',
    accentStrong: '#61d0a5',
    accentInk: '#091f17',
    secondary: '#ffd28e',
    fog: '#0f1b24',
    skyTop: '#081016',
    skyBottom: '#1c3340',
    particleColor: '#98ebd0',
    groundColor: '#142630',
    lightWarm: '#ffd99c',
    lightCool: '#6ac4b8',
    particleType: 'code',
  },
];

/**
 * GALERI FOTO 3D
 * Ganti `src` dengan path foto kamu sendiri di folder `public/images/`
 * dan isi `judul`, `tanggal`, serta `cerita` sesuai kenangan aslimu.
 */
export const GALERI_LIST = [
  {
    id: 'galeri-1',
    judul: 'Langit di Atas Semesta',
    tanggal: '[ISI SENDIRI]',
    src: '/src/assets/images/gallery_galaxy_1798532622999.jpg',
    cerita:
      '[ISI SENDIRI — tulis cerita atau ganti gambar ini dengan foto pilihanmu.]',
    tema: 'Galaksi',
  },
  {
    id: 'galeri-2',
    judul: 'Tepi Sungai Sakura',
    tanggal: '[ISI SENDIRI]',
    src: '/src/assets/images/gallery_sakura_1798532624593.jpg',
    cerita:
      '[ISI SENDIRI — tulis momen sederhana yang ingin kamu ingat di halaman ini.]',
    tema: 'Sakura',
  },
  {
    id: 'galeri-3',
    judul: 'Cahaya di Bawah Permukaan',
    tanggal: '[ISI SENDIRI]',
    src: '/src/assets/images/gallery_underwater_1798532624470.jpg',
    cerita:
      '[ISI SENDIRI — simpan foto tempat yang ingin dikunjungi bersama nanti.]',
    tema: 'Bawah Laut',
  },
  {
    id: 'galeri-4',
    judul: 'Sudut Kota Sehabis Hujan',
    tanggal: '[ISI SENDIRI]',
    src: '/src/assets/images/gallery_rainy_city_1798532624258.jpg',
    cerita:
      '[ISI SENDIRI — momen obrolan larut malam atau suasana yang mengingatkan padanya.]',
    tema: 'Kota Hujan',
  },
  {
    id: 'galeri-5',
    judul: 'Meja Malam dan Rencana',
    tanggal: '[ISI SENDIRI]',
    src: '/src/assets/images/gallery_coding_world_1798532624035.jpg',
    cerita:
      '[ISI SENDIRI — tempat kamu belajar, bekerja, dan mengejar harapan untuk 2027.]',
    tema: 'Dunia Coding',
  },
];

/**
 * DAFTAR MUSIK (3–10 lagu dari public/music/)
 * Letakkan file MP3 kamu sendiri di folder `public/music/`.
 * Slot pertama wajib "Just Give Me a Reason". Jangan menampilkan lirik.
 */
export const MUSIK_LIST = [
  {
    id: 'lagu-1',
    judul: 'Just Give Me a Reason',
    artis: 'Tambahkan file MP3',
    file: '/music/just-give-me-a-reason.mp3',
  },
  {
    id: 'lagu-2',
    judul: '[ISI SENDIRI — Lagu Pilihan 2]',
    artis: 'Tambahkan file MP3',
    file: '/music/lagu-2.mp3',
  },
  {
    id: 'lagu-3',
    judul: '[ISI SENDIRI — Lagu Pilihan 3]',
    artis: 'Tambahkan file MP3',
    file: '/music/lagu-3.mp3',
  },
  {
    id: 'lagu-4',
    judul: '[ISI SENDIRI — Lagu Pilihan 4]',
    artis: 'Tambahkan file MP3',
    file: '/music/lagu-4.mp3',
  },
  {
    id: 'lagu-5',
    judul: '[ISI SENDIRI — Lagu Pilihan 5]',
    artis: 'Tambahkan file MP3',
    file: '/music/lagu-5.mp3',
  },
];

/**
 * POHON 30 ALASAN
 * Sebagian berisi hal yang jujur tertulis di bukumu,
 * sisanya menggunakan [ISI SENDIRI] agar kamu bisa menambahkan alasan pribadimu.
 */
export const ALASAN_30 = [
  'Karena kamu tetap memberi kabar, bahkan saat isinya hanya satu baris.',
  'Karena suara tawamu bisa meredakan capek yang tidak hilang oleh tidur.',
  'Karena bersamamu, waktu terasa berjalan terlalu cepat.',
  'Karena obrolan pertama kita yang kaku tetap kamu tanggapi sampai selesai.',
  'Karena kamu membuat ponselku punya satu nama yang kucari duluan.',
  'Karena di dekatmu aku tidak harus selalu pura-pura kuat atau sedang mengejar sesuatu.',
  'Karena dua bulan yang mungkin singkat di kalender terasa besar di hatiku.',
  'Karena kamu mengingatkanku untuk tetap belajar mendengar lebih baik.',
  'Karena kamu membuatku ingin menjadi lebih disiplin dan lebih konsisten.',
  'Karena kamu jadi salah satu alasan aku ingin merawat sisi penyayang dalam diriku.',
  '[ISI SENDIRI — Alasan 11: hal kecil dari caranya bercerita]',
  '[ISI SENDIRI — Alasan 12: momen saat dia membuatmu tersenyum]',
  '[ISI SENDIRI — Alasan 13: kebiasaannya yang paling kamu suka]',
  '[ISI SENDIRI — Alasan 14: kalimatnya yang paling kamu ingat]',
  '[ISI SENDIRI — Alasan 15: cara dia menghadapi hari yang berat]',
  '[ISI SENDIRI — Alasan 16: sifatnya yang membuatmu merasa tenang]',
  '[ISI SENDIRI — Alasan 17: hal lucu yang pernah kalian bicarakan]',
  '[ISI SENDIRI — Alasan 18: perhatian kecil yang mungkin ia lupa]',
  '[ISI SENDIRI — Alasan 19: bagian dari dirinya yang ingin kamu jaga]',
  '[ISI SENDIRI — Alasan 20: hal yang kamu pelajari sejak mengenalnya]',
  '[ISI SENDIRI — Alasan 21: alasan kenapa kamu ingin menemuinya di 2027]',
  '[ISI SENDIRI — Alasan 22: detail sederhana yang selalu mengingatkanmu padanya]',
  '[ISI SENDIRI — Alasan 23: caranya membalas pesan saat sedang sibuk]',
  '[ISI SENDIRI — Alasan 24: mimpinya yang diam-diam kamu dukung]',
  '[ISI SENDIRI — Alasan 25: suara atau ekspresi yang ingin kamu dengar lagi]',
  '[ISI SENDIRI — Alasan 26: kebaikan kecil yang pernah ia lakukan]',
  '[ISI SENDIRI — Alasan 27: cara dia membuat hari biasa terasa berbeda]',
  '[ISI SENDIRI — Alasan 28: hal yang paling kamu syukuri tentangnya]',
  '[ISI SENDIRI — Alasan 29: harapan sederhana untuk obrolan kalian besok]',
  '[ISI SENDIRI — Alasan 30: pesan penutup pribadimu untuk Amalia]',
];

/**
 * 30 KATA-KATA PROGRAMMER (Terminal Mini) — Original
 */
export const KATA_PROGRAMMER = [
  'if (kamu.capek) { aku.dengerin(); }',
  'git commit -m "tambah satu alasan bersyukur"',
  'while (malam.belumUsai) { obrolan.lanjut(); }',
  'const tenang = () => dengarSuaramu();',
  'if (kabar.masuk) { mood.set("lebih baik"); }',
  'try { sabar(); } catch (rindu) { tulisSurat(); }',
  'return kamu.selamatIstirahat ?? "tidur ya";',
  'git push origin harapan-2027',
  'let fokus = ["tumbuh", "jujur", "mendengar"];',
  'if (aku.salah) { berhentiSebentar(); perbaiki(); }',
  'const rumah = tempatYangTidakPerluPuraPura;',
  'Promise.resolve(kabarSatuBaris).then(senyum);',
  'npm run pelan-pelan --mode=tulus',
  'export default rasaTerimaKasih;',
  'await waktuYangTepat.untukBertemu();',
  'if (!kamu.siap) { tungguDenganTenang(); }',
  'Array.from({ length: 30 }).map(alasanBersyukur);',
  'console.log("sudah makan belum?");',
  'const doa = { sehat: true, lancar: true };',
  'git branch -M halaman-berikutnya',
  'function jeda() { tarikNapas(); balasBaikBaik(); }',
  'if (chat.hening) { kerjakanBagianku(); }',
  'const hadiahBesar = usahaKonsisten.build();',
  'Object.freeze(rasaTerimaKasihDuaBulan);',
  'if (tawamu.aktif) { capek.clear(); }',
  'status = "tidak menuntut, cuma menghargai";',
  'git status // masih belajar jadi lebih baik',
  'setTimeout(() => simpanSisaCeritaUntukBesok(), 0);',
  'const prinsip = "kalau orang lain bisa, aku juga";',
  'EOF // terima kasih sudah membaca sampai sini',
];

/**
 * KUIS TENTANG KITA (Game 3)
 * Ubah pertanyaan dan jawaban di sini sesuai fakta asli kalian berdua.
 */
export const KUIS_PERTANYAAN = [
  {
    pertanyaan: 'Topik apa yang keluar saat pertama kali kita ngobrol menurut buku "Tentang Amalia"?',
    pilihan: [
      'Pekerjaan dan bisnis Gmail',
      'Film dan liburan',
      'Olahraga dan musik',
      'Resep masakan',
    ],
    jawabanIndex: 0,
    catatan: 'Sesuai bagian 2 di buku Tentang Amalia.',
  },
  {
    pertanyaan: 'Apa hal kecil yang paling disukai penulis dari Amalia menurut bagian 4?',
    pilihan: [
      'Selalu memberi kabar, meski hanya satu baris',
      'Mengirim gambar pemandangan',
      'Membahas berita dunia',
      'Mengatur jadwal harian',
    ],
    jawabanIndex: 0,
    catatan: 'Kabar sederhana pun terasa berarti.',
  },
  {
    pertanyaan: 'Apa harapan utama penulis untuk tahun 2027?',
    pilihan: [
      'Bisa bertemu langsung dan lebih jarang bertengkar',
      'Pindah ke luar negeri',
      'Berhenti bekerja',
      'Menulis novel fiksi',
    ],
    jawabanIndex: 0,
    catatan: 'Tertulis di bagian 10 dan Surat 10.',
  },
  {
    pertanyaan: '[ISI SENDIRI — Pertanyaan 4 tentang kalian berdua]',
    pilihan: [
      '[ISI SENDIRI — Pilihan A (benar)]',
      '[ISI SENDIRI — Pilihan B]',
      '[ISI SENDIRI — Pilihan C]',
      '[ISI SENDIRI — Pilihan D]',
    ],
    jawabanIndex: 0,
    catatan: 'Ganti pertanyaan ini di file config.js.',
  },
  {
    pertanyaan: '[ISI SENDIRI — Pertanyaan 5 tentang momen favorit kalian]',
    pilihan: [
      '[ISI SENDIRI — Pilihan A]',
      '[ISI SENDIRI — Pilihan B (benar)]',
      '[ISI SENDIRI — Pilihan C]',
      '[ISI SENDIRI — Pilihan D]',
    ],
    jawabanIndex: 1,
    catatan: 'Ganti pertanyaan ini di file config.js.',
  },
];

/**
 * HADIAH SURAT RAHASIA (terbuka dari masing-masing game mini)
 */
export const SURAT_RAHASIA = {
  'tangkap-hati': {
    judul: 'Surat Rahasia 1 — Tentang Hal Kecil',
    isi: 'Kamu berhasil menangkap hati di layar. Sama seperti kabar kecil darimu yang sering tidak kamu sadari, hal sederhana ternyata paling sering menguatkan. [ISI SENDIRI — tambahkan pesan pribadimu di config.js]',
  },
  'cocokkan-kartu': {
    judul: 'Surat Rahasia 2 — Tentang Ingatan',
    isi: 'Setiap pasangan kartu yang cocok mengingatkan bahwa obrolan paling berkesan sering lahir dari dua orang yang mau berhenti sebentar dan saling menyimak. [ISI SENDIRI — tambahkan kenangan pribadimu di config.js]',
  },
  'kuis-kita': {
    judul: 'Surat Rahasia 3 — Tentang Mengenal',
    isi: 'Terima kasih sudah menjawab dengan sabar. Masih banyak halaman kosong yang belum terisi, dan tidak ada yang harus terburu-buru. [ISI SENDIRI — tambahkan pesan pribadimu di config.js]',
  },
  'debug-cinta': {
    judul: 'Surat Rahasia 4 — Tentang Memperbaiki',
    isi: 'Sama seperti kode yang selalu bisa diperbaiki satu baris demi satu baris, aku juga ingin belajar berhenti dulu sebelum bereaksi dan memperbaiki caraku pelan-pelan. [ISI SENDIRI — tambahkan pesan pribadimu di config.js]',
  },
  labirin: {
    judul: 'Surat Rahasia 5 — Tentang Menemukan Jalan',
    isi: 'Jalan yang berliku tetap punya ujungnya. Semoga di 2027 usaha kita bertemu bisa jadi langkah nyata di tempat yang tenang dan nyaman untukmu. [ISI SENDIRI — tambahkan pesan pribadimu di config.js]',
  },
};

/**
 * STIKER MOOD
 */
export const MOOD_LIST = [
  { id: 'senang', label: 'Senang', respon: 'Ikut senang mendengarnya. Semoga hari baikmu bertahan lama.' },
  { id: 'tenang', label: 'Tenang', respon: 'Syukurlah kalau hatimu sedang lega hari ini.' },
  { id: 'capek', label: 'Capek', respon: 'Tidak apa-apa istirahat dulu. Tidak semua harus selesai hari ini.' },
  { id: 'kangen', label: 'Kangen', respon: 'Kalau sempat, kirim kabar satu baris saja ya.' },
  { id: 'semangat', label: 'Semangat', respon: 'Keren, simpan energi baik ini untuk hal yang kamu banggakan.' },
  { id: 'cerita', label: 'Pengin cerita', respon: 'Boleh tulis di kapsul, rekam voice note, atau ngobrol dengan Bintang.' },
];
