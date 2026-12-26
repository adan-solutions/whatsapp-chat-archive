# WhatsApp Chat Archive

Aplikasi lokal untuk membaca arsip percakapan WhatsApp hasil ekspor dalam file ZIP. Arsip dan medianya diproses di perangkat; aplikasi tidak mengunggah isi chat ke server.

**Versi aplikasi:** 1.2.0

**Platform:** Android dan browser desktop  
**Lisensi proyek:** MIT — lihat [LICENSE](LICENSE).

## Fitur

- Membuka file `.zip` hasil ekspor WhatsApp yang berisi file percakapan `.txt` dan lampiran.
- Menampilkan pesan dalam gelembung chat beserta nama pengirim dan waktu yang tersedia di ekspor.
- Menyalin teks dari gelembung chat dengan tombol **Salin**.
- Mencari kata pada isi pesan dan nama pengirim dengan pilihan **teks yang mengandung** atau **kata/frasa utuh**. Hasil aktif disorot; daftar chat yang cocok bisa dibuka atau ditutup, berisi sampai 25 pesan per halaman, dan setiap baris bisa dipilih untuk membuka pesan. Penghitung menunjukkan posisi, tombol ↑/↓ menelusuri hasil dengan putaran dari akhir ke awal, dan teks pencarian dinormalisasi saat arsip dibaca agar pencarian tetap ringan. Pencarian berlangsung lokal di perangkat.
- Memilih tanggal mulai membaca; aplikasi menunjukkan rentang tanggal yang ditemukan.
- Mengubah tema terang atau gelap. Pilihan tema disimpan di perangkat.
- Memperbesar, memperkecil, dan menggeser tampilan foto serta video. Klik ganda di web atau ketuk ganda di layar sentuh untuk zoom; media yang diperbesar bisa digeser untuk melihat bagian lain, dan pinch dua jari juga didukung. Video tetap dapat diputar atau dijeda saat tampilan pembesar terbuka. Audio yang didukung bisa diputar, serta dokumen dapat dibuka atau diunduh melalui aplikasi yang tersedia di perangkat.
- Menelusuri foto dan video secara terpisah dari tampilan pembesar, memakai tombol, panah keyboard di web, atau gestur geser di layar sentuh. Waktu pesan ditampilkan di atas media; video dan voice note yang sedang diputar dijeda saat berpindah.
- Menampilkan nama file asli setiap lampiran di bawah media atau tautan, agar file mudah ditemukan di dalam ZIP.
- Menampilkan pratinjau thumbnail video pada tab Video di menu Media, tautan & dok.
- Menampilkan kontak VCF sebagai kartu nama dan nomor telepon yang bisa disalin, serta menyalin nama dokumen dari kartu lampiran.
- Mengenali format beberapa lampiran yang tidak memiliki ekstensi dari tanda isi file, termasuk PDF, gambar umum, video/audio umum, arsip ZIP, dan dokumen Office/OpenDocument; nama di layar menunjukkan jenis yang terdeteksi dan file unduhan diberi ekstensi yang sesuai.
- Menyediakan menu **Media, tautan & dok** dengan pemisahan Foto, Video, Dok, dan Tautan; tiap item menunjukkan pengirim/waktu dan bisa menuju pesan asal.
- Memberi tanda untuk teks ekspor yang menunjukkan pesan diedit, diteruskan, dihapus, media yang tidak disertakan, pesan sekali lihat, pesan sementara, dan video note yang tidak ikut diekspor.
- Menampilkan kartu panggilan suara atau video beserta durasi jika informasi itu tercantum di teks ekspor.
- Bisa dipasang sebagai aplikasi Android. Setelah aset aplikasi terpasang, laptop tidak perlu tetap menyala.

## Privasi dan batasan

File ZIP dibaca oleh aplikasi di browser/WebView lokal. File ZIP, teks percakapan, dan media tidak dikirim ke server dan tidak disimpan ke cache offline aplikasi. APK Android tidak meminta izin internet dan pencadangan aplikasi otomatis dimatikan. Pilihan tema saja yang disimpan di penyimpanan browser perangkat.

Versi ini terutama mengikuti format ekspor Android berbahasa Indonesia dengan pola tanggal hari/bulan/tahun. Format ekspor iPhone atau bahasa lain mungkin belum terbaca benar. Media hanya dapat ditampilkan jika filenya ada di dalam ZIP dan formatnya didukung perangkat.

WhatsApp tidak menyertakan semua metadata dalam file ekspor. Tanda diedit, diteruskan, dihapus, sekali lihat, atau pesan sementara hanya ditampilkan bila teks penandanya ikut diekspor. Isi lama pesan yang diedit, media sekali lihat yang tidak diekspor, status centang, reaksi, dan informasi balasan yang tidak tersedia di ekspor tidak dapat dipulihkan.

Catatan panggilan hanya dapat ditampilkan jika ekspor menyertakan baris seperti `Voice call, 5 min` atau `Panggilan video, 1 jam`. Durasi yang tidak tercantum di arsip tidak dapat diketahui aplikasi.

## Memasang di Android

### Cara mudah: pasang lewat Android Studio

1. Sambungkan HP Android ke komputer dengan kabel USB.
2. Aktifkan **Opsi developer → USB debugging** di HP dan setujui dialog izin debugging bila muncul.
3. Buka folder `android` di proyek ini melalui Android Studio.
4. Pilih nama HP pada daftar perangkat di bagian atas, lalu tekan tombol **Run ▶**.
5. Setelah pemasangan berhasil, buka **WhatsApp Archive** dari layar aplikasi HP.

AVD/emulator tidak diperlukan jika memakai HP fisik.

### Memasang file APK yang sudah dibuat

APK debug versi 1.2.0 disimpan lokal di:

```text
releases/v1.2.0/WhatsApp-Archive-v1.2.0.apk
```

Salin file itu ke HP melalui kabel USB, lalu buka dari aplikasi Files dan ikuti petunjuk Android. Android mungkin meminta izin memasang aplikasi dari sumber tersebut. APK ini adalah build debug untuk penggunaan pribadi; untuk distribusi umum atau Google Play perlu build release dan penandatanganan khusus.

File APK sengaja tidak dimasukkan ke commit Git. Untuk GitHub, unggah APK sebagai aset **GitHub Release** setelah repo dibuat.

## Menjalankan di komputer

### Kebutuhan

- Windows 10/11 atau komputer yang dapat menjalankan Node.js dan Android Studio.
- Node.js **24 atau lebih baru** dan npm.
- Android Studio dengan Android SDK Platform 37, SDK Build-Tools, Platform-Tools, dan Java 17 atau lebih baru. Android Studio sudah menyertakan Java untuk build.
- Untuk memasang langsung ke HP: perangkat Android API 26 atau lebih baru, kabel USB, dan USB debugging aktif.

### Menjalankan versi web

Buka PowerShell di folder proyek, lalu jalankan:

```powershell
npm.cmd ci
npm.cmd run dev
```

Buka alamat lokal yang ditampilkan Vite di browser, lalu pilih file ZIP. Di PowerShell Windows, gunakan `npm.cmd` jika kebijakan sistem memblokir skrip `npm.ps1`.

### Membuat dan memasang versi Android

1. Siapkan aset web dan proyek Android:

   ```powershell
   npm.cmd run android:prepare
   ```

   Perintah ini membuat build web, menyalin asetnya ke proyek Android, lalu menyiapkan modul Capacitor lokal.

2. Buat APK debug yang dapat dipasang manual dengan Gradle:

   ```powershell
   npm.cmd run android:build
   ```

   Perintah ini menggunakan tugas `assembleDebug`; APK hasil Android Studio **Run** dapat bertanda khusus untuk instalasi lewat ADB dan ditolak pemasang biasa.

3. Setelah build berhasil, simpan APK dengan:

   ```powershell
   npm.cmd run android:save-apk
   ```

   File akan disalin ke folder `releases/v<versi>/` sesuai versi di `package.json`.

Jika kode web berubah, jalankan lagi `npm.cmd run android:prepare` sebelum membuat APK baru.

## Perintah proyek

| Perintah | Fungsi |
| --- | --- |
| `npm.cmd run dev` | Menjalankan pratinjau web lokal |
| `npm.cmd run build` | Membuat aset web produksi di `dist/` |
| `npm.cmd run android:prepare` | Memperbarui aset dan konfigurasi Android |
| `npm.cmd run android:build` | Membuat APK debug yang bisa dipasang manual |
| `npm.cmd run android:save-apk` | Menyalin APK debug hasil build ke folder rilis lokal |

## Isi folder utama

- `src/main.js` — pembacaan ZIP, parser chat, pencarian, filter tanggal, tema, dan tampilan media.
- `src/style.css` — tata letak, gelembung chat, tema, dan tampilan layar kecil.
- `public/` — ikon, manifest web, dan service worker.
- `android/` — proyek Android yang dibuka melalui Android Studio.
- `scripts/` — skrip penyiapan modul Android dan penyalinan APK.
- `package.json` dan `package-lock.json` — versi aplikasi, pustaka, dan perintah proyek.
- `releases/` — salinan APK untuk penyimpanan pribadi; APK diabaikan Git.

## Paket dan lisensi

- [Vite](https://github.com/vitejs/vite/blob/main/LICENSE) — MIT.
- [JSZip](https://github.com/Stuk/jszip/blob/main/LICENSE.markdown) — MIT atau GPLv3; proyek ini menggunakan pilihan MIT.
- [Capacitor Core](https://github.com/ionic-team/capacitor/blob/main/LICENSE) — MIT.
- [Capacitor Android](https://github.com/ionic-team/capacitor/blob/main/LICENSE) — MIT.
- [Capacitor CLI](https://github.com/ionic-team/capacitor/blob/main/LICENSE) — MIT.


`npm audit` pada toolchain saat penyiapan melaporkan advisory high dari dependency transitif `plist` yang dibawa Capacitor CLI. Advisory tersebut menyangkut parser binary plist pada alat pengembangan, bukan parser ZIP/chat yang dikemas dalam aplikasi. Periksa ulang audit sebelum rilis publik dan perbarui CLI saat upstream menyediakan perbaikan kompatibel.

WhatsApp adalah merek dagang Meta. Proyek ini tidak berafiliasi dengan atau didukung WhatsApp/Meta.
