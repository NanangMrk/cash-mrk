# Mengembangkan dan merilis cash-mrk

Cara memasang dan memakai ada di [README.md](../README.md). Perintah di sini dijalankan dari folder proyek di komputer pengembang; di Mac dengan Colima, `docker compose` ditulis `docker-compose`.

## Mengembangkan

```bash
npm install
npm run generate -w apps/api
npm run dev:api
npm run dev:web
npm test
npm run cek-tampilan -- http://localhost:5173 01-server 01b-server-localhost 02-masuk
```

`dev:api` dan `dev:web` dijalankan di terminal terpisah. `cek-tampilan` butuh `dev:web` dan `npx playwright install chromium`.

## Merilis APK

Nomor versinya sama untuk server, web, dan APK. Naikkan setiap merilis, contohnya ke 1.1.1:

```bash
npm version 1.1.1 -w apps/api -w apps/web --no-git-tag-version
```

```bash
JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home ANDROID_HOME=/opt/homebrew/share/android-commandlinetools npm run rilis -w apps/web
```

Commit, lalu buat rilis di GitHub berisi APK-nya. Tag `v…` membuat GitHub membangun image Docker untuk Intel/AMD dan ARM (`.github/workflows/image.yml`):

```bash
gh release create v1.1.1 apps/web/android/app/build/outputs/apk/release/cashflow-1.1.1-release.apk --title "cash-mrk 1.1.1" --notes "Isi perubahannya"
```

Setelah image-nya selesai, perbarui server dan taruh APK-nya di sana. Jangan ganti nama berkasnya, karena versinya dibaca dari situ:

```bash
docker-compose pull && docker-compose up -d
```

```bash
docker cp apps/web/android/app/build/outputs/apk/release/cashflow-1.1.1-release.apk cash-mrk:/data/apk/
```

Mencoba image sebelum dirilis: `docker build -t ghcr.io/nanangmrk/cash-mrk .` dan `docker build -t ghcr.io/nanangmrk/cash-mrk-ocr services/ocr`, lalu `docker-compose up -d`.

Aplikasi di HP menampilkan "Versi 1.1.1 tersedia" di Beranda. HP yang belum punya aplikasinya: buka `http://IP-SERVER:8080/api/apk`, atau **Akun > Aplikasi Android** di browser.

Memperbarui selalu dipasang **di atas** aplikasi lama. Menghapus aplikasi berarti harus masuk lagi dan catatan yang belum terkirim hilang.

### Kunci tanda tangan

Kuncinya `apps/web/android/cashflow-rilis.jks` dan `apps/web/android/keystore.properties` (berisi password-nya). **Simpan salinan keduanya di tempat lain, misalnya pengelola password atau disk terpisah.** Kalau hilang, APK baru tidak bisa dipasang di atas yang lama: semua HP harus menghapus aplikasinya dulu. Keduanya tidak ikut git; jangan dibagikan.

### Dari APK percobaan ke APK rilis

Hanya sekali. Kuncinya berbeda, jadi APK percobaan harus dihapus dulu:

1. Buka aplikasinya, tunggu sampai tertulis "Tersinkron" dan tidak ada nota yang perlu diperiksa. Yang belum terkirim akan hilang.
2. Hapus aplikasi Cashflow (nama lamanya) dari HP.
3. Buka `http://IP-SERVER:8080/api/apk` di browser HP, unduh, dan pasang.
4. Isi alamat server, lalu masuk.

### APK percobaan

```bash
JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home ANDROID_HOME=/opt/homebrew/share/android-commandlinetools npm run apk -w apps/web
```

Hasilnya di `apps/web/android/app/build/outputs/apk/debug/`. Tidak bisa dipasang di atas APK rilis.

## Uji di HP (tahap 0)

Persiapan: server menyala, akun sudah dibuat, HP dan server di WiFi yang sama. IP Mac bisa dilihat dengan `ipconfig getifaddr en0`.

1. Buka `http://IP-SERVER:8080/api/health` di browser HP. Harus muncul tulisan berisi `"app":"cashflow"`. Kalau tidak, periksa WiFi atau firewall dulu.
2. Unduh APK dari `http://IP-SERVER:8080/api/apk`, buka, dan izinkan pemasangan dari browser itu.
3. Isi `localhost:8080`. Harus muncul peringatan dan tombol mati.
4. Isi `IP-SERVER:8080` tanpa `http://`, tekan **Sambungkan**, lalu masuk. Harus tampil "Tersambung".
5. Saat mengetik password, kolom dan tombol **Masuk** harus tetap terlihat di atas keyboard. Bagian atas tidak boleh tertutup jam atau kamera HP.
6. Tutup aplikasi dari daftar aplikasi, buka lagi. Harus tetap masuk.
7. Restart HP, buka lagi. Harus tetap masuk.
8. Matikan server dengan `docker stop cash-mrk`, lalu tekan **Cek lagi**. Harus "Offline", bukan keluar. Nyalakan lagi dengan `docker start cash-mrk`; harus kembali "Tersambung".
9. Tekan **Ganti alamat server**, isi `https://DOMAIN`. Harus langsung "Tersambung" tanpa login ulang, karena servernya sama. Ulangi dengan WiFi dimatikan (data seluler).
10. Pasang ulang APK yang sama tanpa uninstall. Harus tetap masuk.
11. Tekan **Keluar**. Layar masuk muncul dengan alamat yang masih terisi.

Tahap 0 bagian sambungan selesai bila langkah 4 dan 9 berhasil. Kalau ada yang gagal, catat nomor langkah, tulisan di layar, serta merek dan versi Android HP.

## Uji di HP (tahap 2)

Pasang APK baru di atas yang lama, jangan di-uninstall. Memakai kabel:

```bash
adb install -r apps/web/android/app/build/outputs/apk/release/cashflow-1.0.2-release.apk
```

1. Buka aplikasi. Harus tetap masuk, tanpa mengisi password lagi.
2. Tekan **Ketik**, isi nominal lewat papan angka. HP bergetar pelan, dan angka besar tidak terpotong.
3. Pilih kategori, ganti tanggalnya, isi catatan. Kolom catatan dan tombol **Simpan** harus terlihat di atas keyboard.
4. Simpan. Saldo di Beranda berkurang sesuai nominal. Tekan **Urungkan**; saldo kembali.
5. Catat uang masuk dan **Pindah** dompet. Hitung sendiri saldonya; harus sama.
6. Buka satu catatan di Transaksi, ubah nominalnya, lalu hapus.
7. Buka **Akun > Transaksi terhapus**, pulihkan catatan itu. Catatan dan saldonya kembali.
8. Buka **Akun > Awal bulan**, pilih tanggal lain, lihat contoh periodenya, lalu tekan kembali tanpa menyimpan.
9. Tekan tombol kembali HP dari layar Ketik. Harus mundur satu layar, bukan menutup aplikasi.

Tahap 2 selesai bila langkah 5 dan 7 cocok dengan hitungan manual. Kalau ada yang gagal, catat nomor langkah dan tulisan di layar.

## Uji di HP (tahap 3)

1. Buka aplikasi saat tersambung, tunggu sampai tertulis "Tersinkron". Catat saldo totalnya.
2. Nyalakan mode pesawat. WiFi juga harus mati.
3. Buat 20 catatan, campur uang keluar, masuk, dan pindah. Saldo langsung berubah dan atasnya tertulis "Offline · 20 belum terkirim".
4. Ubah satu catatan, dan hapus satu catatan. Buat satu lagi supaya jumlahnya tetap 20.
5. Tutup aplikasi dari daftar aplikasi, lalu buka lagi. Ke-20 catatan dan saldonya harus masih ada.
6. Matikan mode pesawat dan buka aplikasi. Dalam sekitar 15 detik setelah WiFi tersambung harus tertulis "Tersinkron", tanpa label "Belum terkirim".
7. Buka dari laptop. Harus ada tepat 20 catatan baru, dan saldonya sama dengan di HP.

Tahap 3 selesai bila langkah 7 cocok.

## Uji di HP (tahap 4, bagian A)

1. Ketuk **Foto nota**. Izinkan kamera. Gambar kamera harus tampil di belakang bingkai.
2. Coba **Lampu**, lalu potret satu nota. Isi total dan tokonya, pilih kategori dan celengan, **Simpan**.
3. Dari Beranda, buka catatan itu dan ketuk **Lihat foto nota**. Tulisan kecil di nota harus masih terbaca.
4. Ulangi dengan foto dari **Galeri**.
5. Potret nota, lalu tekan kembali tanpa menyimpan. Di Beranda harus ada "1 nota perlu diperiksa". Buka, ketuk foto kecilnya, lalu **Buang foto**.
6. Nyalakan mode pesawat, potret dan simpan satu nota, tutup aplikasi, lalu buka lagi. Matikan mode pesawat dan tunggu "Tersinkron".
7. Buka dari laptop. Nota langkah 6 harus ada tepat satu, lengkap dengan fotonya.

## Menyalakan baca nota (tahap 4, bagian B)

API key diisi sendiri di aplikasi, jangan ditulis di berkas atau dikirim lewat chat.

1. Buat API key di situs penyedianya: `aistudio.google.com` (Gemini), `platform.claude.com` (Claude), `platform.openai.com` (OpenAI), `platform.deepseek.com` (DeepSeek), `console.x.ai` (Grok), `console.mistral.ai` (Mistral), atau `openrouter.ai` (OpenRouter, satu key untuk banyak model). Pasang batas biaya di sana kalau ada.
2. Masuk sebagai admin, buka **Akun > Baca nota**, ketuk penyedianya, tempel API key, lalu **Pakai**.
3. Ketuk **Tes dengan foto nota** dan pilih foto. Cocokkan hasilnya dengan notanya. Kalau cocok, ketuk **Pakai AI**.
4. Di HP, ketuk **Foto nota** dan potret satu nota. Harus muncul "Membaca nota…", "Ketemu!", lalu layar periksa. Belum ada yang tercatat sebelum **Simpan**.
5. Potret sesuatu yang bukan nota. Harus muncul "Notanya belum terbaca", dan totalnya tetap bisa diisi sendiri.

Lewat `http://IP`, API key melewati WiFi rumah tanpa enkripsi saat diisi. Isi dari jaringan sendiri.

## Baca nota tanpa AI (tahap 4, bagian C)
1. Buka Akun > Baca nota, tekan **Tes dengan foto nota**, pilih foto. Hasil tes tidak dicatat.
2. Kalau cocok, tekan **Pakai Lokal**. Fotonya tidak keluar dari server, dan tidak perlu API key.
3. Foto satu nota dari HP dan periksa hasilnya sebelum menyimpan.
4. Kalau sudah punya API key, pilih **AI, cadangan lokal** supaya nota tetap terbaca saat AI gagal.

Pembacanya jalan di container `ocr` dan butuh memori sekitar 1 GB.

**Uji 20 nota asli:** taruh fotonya di folder `nota-asli/` di proyek ini. Pilih yang beragam: minimarket, pasar, rumah makan, apotek, dan beberapa yang pudar atau kusut. Folder itu tidak ikut git maupun image Docker.

## Uji di HP (tahap 5, bagian A)

1. Buka **Laporan**. Cocokkan "Bulan ini keluar" dengan angka di Beranda.
2. Ketuk satu kategori, lalu satu catatan. Tombol kembali membawa ke Laporan lagi.
3. Ketuk nama bulan di kanan atas, pilih satu dompet, lalu **Lihat**. Hapus saringannya lewat tanda silang.
4. Nyalakan mode pesawat, tambah satu catatan keluar, lalu buka Laporan. Angkanya ikut berubah.

## Uji di HP (tahap 5, bagian B)

1. Sebagai admin, buka **Laporan > Atur anggaran > Tambah anggaran**. Pilih satu kategori dan isi batas kecil, misalnya Rp10.000 di atas yang sudah keluar bulan ini.
2. Catat pengeluaran di kategori itu sampai lewat 80%. Kartu kuning muncul di atas layar, dan HP meminta izin notifikasi. Pilih **Izinkan**, lalu cek notifikasinya.
3. Catat lagi sampai lewat batas. Muncul satu peringatan "sudah lewat". Ketuk notifikasinya: layar Anggaran terbuka.
4. Tutup paksa aplikasi, buka lagi. Peringatan yang sama tidak muncul lagi.
5. Simpan satu nota di kategori itu. Layar "Tercatat!" menampilkan sisa anggarannya.
6. Hapus catatan percobaan, lalu ubah atau hapus anggarannya.

## Uji di HP (tahap 5, bagian C)

1. Sebagai admin, buka **Akun > Transaksi berulang > Tambah jadwal**. Isi "Internet", nominal, kategori, dan jatuh tempo **besok**. Izinkan notifikasi kalau diminta.
2. Buka Beranda. Muncul "Internet, besok", dan saldo belum berubah.
3. Nyalakan mode pesawat, ketuk kartunya, ganti nominalnya, lalu **Catat**. Kartunya hilang dan saldo berubah. Matikan mode pesawat: catatannya tetap satu.
4. Ketuk **Urungkan** atau hapus catatannya. Kartunya muncul lagi.
5. Biarkan sampai besok, aplikasi boleh ditutup. Sekitar jam 08.00 muncul satu pengingat. Ketuk: layar Transaksi berulang terbuka.
6. Supaya tepat jam 08.00, aktifkan **Pengaturan HP > Aplikasi > cash-mrk > Alarm & pengingat**. Tanpa itu HP boleh mengundurnya.
7. Kalau ada dua HP: catat jatuh tempo yang sama di keduanya, salah satunya dalam mode pesawat. Hasilnya satu catatan, dan HP yang belakangan diberi tahu.
8. Hapus catatan dan jadwal percobaannya.

## Uji di HP (tahap 6)

1. Pasang APK rilis (lihat "Dari APK percobaan ke APK rilis"), lalu masuk. Di bawah layar Akun tertulis "Versi 1.1.0". Saldo dan catatan sama seperti sebelumnya.
2. Ulangi yang sering dipakai: Ketik, Foto nota, dan satu catatan dalam mode pesawat.
3. Rilis 1.1.1 seperti di "Merilis APK". Di Beranda muncul "Versi 1.1.1 tersedia".
4. Tekan **Unduh**, tetapi jangan dipasang dulu. Matikan server dengan `docker stop cash-mrk`, buat satu catatan, lalu pasang APK 1.1.1 di atas yang lama. Harus tetap masuk, dan catatannya masih "Belum terkirim".
5. Nyalakan server dengan `docker start cash-mrk`. Catatan itu terkirim tepat satu.
