# Lentera Ramadan

**Lentera Ramadan** adalah aplikasi pendamping ibadah Ramadan berbasis Web, Progressive Web App (PWA), dan Android APK. Aplikasi ini dirancang ringan, dapat diakses secara offline untuk konten inti, serta terintegrasi dengan jadwal sholat resmi Kementerian Agama (Kemenag) Republik Indonesia.

---

## Fitur Utama

- **Hitung Mundur Idul Fitri & Mutiara Islami Otomatis**
  - Menghitung mundur waktu menuju 1 Syawal beserta progres hari Ramadan secara real-time.
  - Menampilkan lebih dari **1.800 kata mutiara Islami** (Al-Qur'an, Hadits, nasihat ulama, dan hikmah harian) yang berganti otomatis maupun manual.
- **Jadwal Sholat & Imsakiyah Resmi Kemenag RI**
  - Mendukung 40+ kota/kabupaten di Indonesia (termasuk Malangbong/Garut dan zona waktu WIB, WITA, WIT) serta deteksi lokasi GPS.
  - Menggunakan sumber jadwal resmi Kemenag RI (`api.myquran.com` & `equran.id`) dengan mekanisme fallback hisab lokal yang terkalibrasi.
  - Tabel jadwal imsakiyah bulanan lengkap dan hitung mundur waktu sholat berikutnya secara langsung.
- **Pengingat & Pemutar Adzan Otomatis (Web, PWA, & Android APK)**
  - **5 Pilihan Muadzin**: Masjidil Haram (Makkah), Masjid Nabawi (Madinah), Syaikh Misyari Rasyid Al-Afasy, Masjidil Aqsa, dan Qori Mesir (Al-Azhar), dengan audio streaming ringan serta fallback klip lokal offline (`adzan_notif.ogg`).
  - **Android Native Alarm (`AlarmManager` + `ForegroundService`)**: Suara adzan otomatis berbunyi tepat waktu meski aplikasi ditutup atau perangkat dalam mode senyap, lengkap dengan tombol **Hentikan Adzan** pada notifikasi (ketuk notifikasi, usap, atau perluas notifikasi).
- **Al-Qur'an Digital 114 Surah**
  - Teks Arab, transliterasi Latin, terjemahan Bahasa Indonesia, serta pemutar murottal audio dengan 5 pilihan Qari.
  - Penyimpanan cache lokal agar surah yang sudah dibuka dapat dibaca kembali dengan cepat.
- **Katalog Doa Harian & Ramadan**
  - Koleksi doa lengkap dengan kategori, pencarian instan, teks Arab, Latin, dan arti dalam Bahasa Indonesia yang tersedia secara offline.
- **Kompas Arah Kiblat**
  - Menghitung sudut kiblat akurat menuju Ka'bah berdasarkan koordinat kota terpilih atau GPS perangkat, serta dukungan sensor kompas pada perangkat mobile.
- **Tampilan Adaptif & Pengalaman Mobile**
  - Dukungan mode **Otomatis (Siang/Malam)**, **Terang**, dan **Gelap**.
  - Dialog konfirmasi saat menekan tombol **Kembali** di Android APK untuk mencegah keluar aplikasi secara tidak sengaja.

---

## Teknologi yang Digunakan

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Offline & PWA**: Web App Manifest + Service Worker (`public/sw.js`) dengan penyimpanan lokal `IndexedDB` & `localStorage`
- **Android Wrapper & Native Module**: Capacitor 9 + modul native Java (`AdzanAlarmPlugin`, `AdzanAlarmReceiver`, `AdzanPlaybackService`, `AdzanStopReceiver`)
- **Sumber Data API**:
  - Jadwal Sholat: MyQuran Bimas Islam Kemenag API & EQuran.id API (fallback Aladhan API)
  - Al-Qur'an & Audio Qari: EQuran.id v2 API (fallback AlQuran.cloud)

---

## Struktur Proyek

```text
├── .github/workflows/
│   └── build-apk.yml              # CI/CD otomatis build Android APK di GitHub Actions
├── android-native/                # Kode Java native Android (Alarm Adzan & Back Handler)
├── public/
│   ├── audio/                     # Audio fallback notifikasi offline
│   ├── data/                      # Katalog doa & ribuan kata mutiara Islami (JSON)
│   └── sw.js                      # Service Worker PWA & penjadwalan notifikasi latar belakang
├── scripts/                       # Skrip konfigurasi AndroidManifest & signing Gradle saat CI
├── src/
│   ├── components/                # Komponen UI (Jadwal, Imsakiyah, Al-Qur'an, Doa, Kiblat, dll.)
│   ├── data/                      # Daftar kota Indonesia (ID Kemenag), doa, dan loader mutiara
│   ├── types/                     # Definisi tipe TypeScript
│   └── utils/                     # Utilitas API sholat, kalender Hijriah, audio, kiblat, & notifikasi
├── capacitor.config.ts            # Konfigurasi Capacitor Android
├── metadata.json                  # Metadata aplikasi
└── package.json                   # Dependensi dan skrip build
```

---

## Menjalankan Secara Lokal

Pastikan **Node.js (v20 atau v24+)** sudah terpasang.

1. **Install dependensi**:
   ```bash
   npm install
   ```

2. **Jalankan server pengembangan**:
   ```bash
   npm run dev
   ```
   Aplikasi akan berjalan di `http://localhost:3000`.

3. **Pemeriksaan tipe TypeScript & build produksi**:
   ```bash
   npm run lint
   npm run build
   ```
   Hasil build statis akan tersimpan di folder `dist/`.

---

## Build Android APK via GitHub Actions

Workflow di `.github/workflows/build-apk.yml` otomatis membangun APK setiap kali ada *push* ke branch `main` / `master` atau dijalankan manual via **workflow_dispatch**.

### Konfigurasi Tanda Tangan Release APK (GitHub Secrets)

Agar workflow menghasilkan **Signed Release APK** (`Lentera-Ramadan-Release-APK`) tanpa mengekspos kredensial di kode publik, tambahkan variabel berikut pada **Settings > Secrets and variables > Actions** di repositori GitHub Anda:

| Nama Secret | Keterangan |
| --- | --- |
| `KEYSTORE_BASE64` | Isi file `.keystore` yang telah di-encode ke Base64 *(opsional; jika kosong akan dibuat keystore baru otomatis saat build menggunakan alias & password dari secret)* |
| `KEYSTORE_PASSWORD` | Password keystore Anda |
| `KEY_ALIAS` | Nama alias kunci penandatanganan |
| `KEY_PASSWORD` | Password key alias Anda |

> **Catatan**: Jika `KEYSTORE_PASSWORD` dan `KEY_PASSWORD` belum dikonfigurasi, workflow tetap berjalan dan menghasilkan **Debug APK** (`Lentera-Ramadan-APK`). File keystore sementara selalu dihapus dari workspace runner setelah proses build selesai.

---

## Deploy ke Cloudflare Pages

Aplikasi ini sepenuhnya berjalan di sisi klien (*static SPA + PWA*) sehingga dapat langsung di-deploy ke **Cloudflare Pages**:

1. Jalankan `npm run build` (atau gunakan arsip ZIP hasil build `dist/`).
2. Di dashboard Cloudflare Pages, unggah folder `dist/` (Direct Upload) atau hubungkan repositori Git dengan pengaturan:
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
3. File `public/_headers` dan `public/_redirects` otomatis terbawa ke `dist/` untuk mendukung routing SPA dan header cache PWA.

---

## Kontribusi & Hak Cipta

Dikembangkan oleh **Aed Studio Creative** (`aedstudiocreative@gmail.com`).
