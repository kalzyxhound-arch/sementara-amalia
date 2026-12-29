# Semesta Amalia

**Living 3D Programmer Universe** — hadiah digital romantis dan interaktif untuk Amalia. Dibangun dengan React, Vite, Tailwind CSS, Three.js / React Three Fiber, Express, Gemini AI (`@google/genai`), PWA, dan siap dikemas menjadi APK Android via Capacitor.

---

## Fitur Lengkap

1. **Gerbang Password & Amplop 3D** — Password diverifikasi di server (`GATE_PASSWORD` atau setup awal terenkripsi), dilanjutkan amplop 3D bersegel lilin.
2. **Karakter Anime Hidup (Bintang)** — Rigging WebGL bergaya Live2D di atas ilustrasi anime konsisten: napas alami, kedip mata (termasuk kedip ganda), gerak mulut saat berbicara, kedutan telinga kucing, lambaian tangan & jari halus, goyang kaki kiri/kanan independen, goyang lonceng & ekor kucing, ayunan rambut/pita, tatapan mengikuti kursor/jari, serta reaksi elus kepala (*headpat*) & ketuk badan.
3. **Living 3D Programmer Terminal** — Latar kode 3D melayang dengan efek kedalaman & neon, animasi mengetik, kursor berkedip, boot sequence, tombol *Pause/Resume*, *Restart*, kontrol kecepatan (`0.5x`, `1x`, `2x`), auto-stream, perintah interaktif (`help`, `about`, `status`, `memories`, `love`, `universe`, `amalia`, `date`, `ls`, `clear`, `restart`), serta seluruh **30 kalimat kode orisinal**.
4. **Background Semesta 3D** — Langit nebula & aurora dinamis, bintang bergerak dalam perspektif 3D, bintang jatuh, grid digital futuristik, cincin cahaya, 5 tema (*Galaksi*, *Sakura*, *Bawah Laut*, *Kota Hujan*, *Dunia Coding*), dan Mode Ringan untuk HP Android spek rendah.
5. **Buku 3D "Tentang Amalia"** — 61 halaman lengkap (teks asli utuh), daftar isi, bookmark, ukuran font, mode malam, animasi balik halaman.
6. **Galeri Foto 3D** — Carousel perspektif 3D, navigasi swipe/keyboard, indikator titik, dan lightbox layar penuh dengan tombol sebelumnya/berikutnya.
7. **Pohon 30 Alasan** — Pohon lentera 3D interaktif dengan indikator progres dan seluruh 30 alasan.
8. **Kapsul Waktu, Voice Note & Stiker Mood** — Simpan pesan masa depan, rekam/unggah suara, dan catatan mood harian secara lokal.
9. **2027 & Kembang Api 3D** — Hitung mundur menuju 1 Januari 2027 + kembang api 3D interaktif saat layar diketuk.
10. **Ruang Musik & Mini Player Persisten** — Slot pertama *Just Give Me a Reason* (file MP3 ditaruh di `public/music/`), cover piringan hitam berputar, equalizer bergerak saat diputar, progress bar, volume, shuffle, dan tidak terputus saat berpindah halaman.
11. **5 Permainan Mini Berhadiah** — *Tangkap Hati*, *Cocokkan Kartu Kenangan*, *Kuis Tentang Kita*, *Debug Cinta*, dan *Labirin Menuju Amalia* lengkap dengan efek suara kemenangan dan hadiah surat rahasia.
12. **Chat Bintang (Asisten AI)** — Terhubung ke server `/api/chat` menggunakan Gemini API dengan riwayat percakapan tersimpan di perangkat (dan secara jujur menyatakan dirinya adalah AI, bukan pengirim website).
13. **PWA (Installable di Android & iOS)** — Manifest, Service Worker (`vite-plugin-pwa`), ikon `192x192`, `512x512`, `maskable 512x512`, `apple-touch-icon`, tombol *Install App* dalam aplikasi, dan indikator mode offline.

---

## Menjalankan di Lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`.

### Environment Variables (`.env`)

Salin `.env.example` menjadi `.env` dan isi:

```env
GEMINI_API_KEY="API_KEY_GEMINI_KAMU"
GATE_PASSWORD="password-gerbang-amalia"
ADMIN_PASSWORD="password-admin-khusus-kamu"
```

> **Penting:** Jangan pernah menyimpan API key atau password langsung di kode frontend atau repository GitHub publik.

### Halaman Admin (Upload Foto & Musik + Status AI)

Klik ikon **Admin** (ikon perisai) di pojok kanan atas untuk:
- Mengunggah atau menambahkan URL **Foto Galeri 3D** baru (dan menghapus foto tambahan).
- Mengunggah file MP3/M4A/WAV/OGG atau URL **Lagu** baru ke Ruang Musik.
- Mengecek status koneksi **AI Bintang (`GEMINI_API_KEY`)** secara aman (read-only).

> Password Admin diverifikasi lewat `ADMIN_PASSWORD` di server (atau dapat diatur pertama kali langsung di layar Admin bila `ADMIN_PASSWORD` belum diisi).

---

## Mengubah Konten Pribadi (`config.js`)

Seluruh judul, surat pembuka, foto galeri, daftar MP3, 30 alasan, 30 kalimat kode, pertanyaan kuis, dan surat rahasia dapat diubah di `/config.js`. Ganti setiap bagian bertanda `[ISI SENDIRI]` dengan kenangan aslimu.

Untuk musik, letakkan file MP3 kamu sendiri di folder `public/music/` sesuai nama file pada `MUSIK_LIST`.

---

## Upload ke GitHub & Deploy GitHub Pages

```bash
git init
git add .
git commit -m "Semesta Amalia Ultimate Upgrade"
git branch -M main
git remote add origin https://github.com/USERNAME/REPO_KAMU.git
git push -u origin main
```

Lalu di GitHub repository: **Settings → Pages → Source: GitHub Actions**. File workflow `.github/workflows/deploy-pages.yml` sudah tersedia.

> **Catatan Jujur tentang GitHub Pages:** GitHub Pages hanya melayani file statis (`dist/`). Seluruh fitur UI, animasi 3D, karakter hidup, terminal 3D, game, musik, kapsul lokal, dan PWA berjalan penuh. Namun fitur yang memerlukan server backend (`/api/auth/*`, `/api/book`, dan `/api/chat` AI Bintang) membutuhkan deployment full-stack Node/Express (misalnya Cloud Run, Railway, Render, atau Vercel Functions).

---

## Build Aplikasi Android APK (Capacitor)

### Opsi 1: Otomatis di GitHub (Tanpa Android Studio)

Workflow `.github/workflows/build-android-apk.yml` sudah siap dipakai agar APK bisa langsung dipasang oleh siapa saja dan tetap terhubung ke **AI Bintang**, **Gerbang Password**, **Buku 3D**, **Foto Galeri**, dan **Musik**:

1. Deploy/Publish backend server aplikasi ini sekali (misalnya lewat tombol **Publish** di AI Studio / Cloud Run / Railway / Render) hingga kamu punya URL HTTPS publik (contoh: `https://nama-app-kamu.run.app`).
2. Di repository GitHub kamu, buka **Settings → Secrets and variables → Actions → Variables → New repository variable**:
   - Name: `API_BASE_URL`
   - Value: URL HTTPS backend kamu (tanpa `/` di akhir).
3. Push ke branch `main` (atau klik **Actions → Build Android APK → Run workflow**).
4. Setelah selesai, unduh artifact **`Semesta-Amalia-APK`**, ekstrak `.zip`, lalu bagikan/install **`app-debug.apk`** — semua pengguna APK otomatis terhubung ke AI Bintang tanpa menaruh API key di dalam APK.

### Opsi 2: Build Lokal (Android Studio)

Konfigurasi sudah disiapkan di `capacitor.config.ts` dengan:
- **App Name:** `Semesta Amalia`
- **Package ID:** `com.semesta.amalia`
- **Splash Screen & Status Bar:** Tema malam gelap selaras desain.

Langkah build APK di komputer yang memiliki Node.js & Android Studio:

```bash
npm install
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npm run build
npx cap sync android
npx cap open android
```

Di Android Studio:
1. Tunggu Gradle sync selesai.
2. Pilih **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
3. File APK akan tersedia di `android/app/build/outputs/apk/debug/app-debug.apk`.
4. (Opsional) Untuk ikon Android adaptif, impor `public/pwa-512x512.png` lewat **Image Asset Studio** di Android Studio.

> Jika aplikasi Android tetap ingin mengakses Chat Bintang & Buku terproteksi password dari server, arahkan `server.url` pada `capacitor.config.ts` ke URL backend HTTPS produksi kamu.
