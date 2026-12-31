# PRD · Cashflow Keluarga

Versi draf 0.3 · 29 Desember 2026 · Status: menunggu persetujuan
Pasangan dokumen ini: `DESIGN.md`

## 1. Ringkasan

Aplikasi pencatat pemasukan dan pengeluaran keluarga yang berjalan di server sendiri (Docker). Dasarnya aplikasi web yang nyaman di laptop maupun HP, lalu web yang sama dikemas menjadi aplikasi Android. Anggota keluarga bisa mencatat dari keduanya, dan bisa memotret nota supaya isinya terbaca otomatis.

**Masalah yang diselesaikan**
- Pengeluaran kecil sering lupa dicatat karena mengetiknya merepotkan.
- Uang keluarga tersebar di beberapa tempat, sehingga sisa sebenarnya tidak jelas.
- Boros baru terasa di akhir bulan.

**Ukuran berhasil**
- Mencatat pengeluaran manual selesai dalam 10 detik.
- Mencatat dari nota selesai dalam 30 detik, termasuk memeriksa hasilnya.
- Pengguna tidak pernah diminta login ulang tanpa sebab (lihat 5.1).
- Tidak ada catatan yang hilang atau dobel karena sinyal putus.

## 2. Keputusan yang sudah diambil

| Hal | Keputusan |
|---|---|
| Dasar aplikasi | Web responsif; aplikasi Android memakai kode yang sama |
| Pengguna | Satu keluarga per server, banyak akun |
| Dompet | Beberapa dompet bersama, terlihat oleh semua anggota |
| Hak akses | Admin mengelola semua, anggota mengubah catatannya sendiri |
| Baca nota | OCR lokal dan AI (Gemini, Claude, OpenAI, DeepSeek, Grok, Mistral, OpenRouter), dipilih di pengaturan |
| Mobile | Android saja (APK) |
| Offline | Tetap bisa mencatat, terkirim otomatis saat tersambung |
| Tambahan v1 | Anggaran per kategori, transaksi berulang (dikonfirmasi dulu) |
| Awal bulan | Bisa diatur, tanggal 1–28 |
| Kategori | Tersedia kategori awal, lalu bebas ditambah dan diubah |
| Server | Asumsi x86, RAM minimal 4 GB |
| Gaya tampilan | Rak celengan keluarga: terang, ceria, rapi (`DESIGN.md` 0.3) |

**Di luar v1:** iPhone, Play Store, dompet pribadi, ekspor Excel/PDF, laporan Telegram, sambungan ke rekening bank, multi mata uang, utang-piutang, memecah satu nota ke beberapa kategori.

## 3. Peran

| Kemampuan | Admin | Anggota |
|---|---|---|
| Melihat semua dompet, transaksi, laporan | Ya | Ya |
| Menambah transaksi | Ya | Ya |
| Mengubah/menghapus transaksi | Semua | Miliknya |
| Menambah kategori | Ya | Ya |
| Mengubah/mengarsipkan kategori | Ya | Tidak |
| Mengatur dompet, anggaran, transaksi berulang, awal bulan | Ya | Tidak |
| Mengonfirmasi transaksi berulang yang jatuh tempo | Ya | Ya |
| Membuat akun, reset password, mencabut perangkat | Ya | Tidak |
| Mengatur mesin baca nota | Ya | Tidak |

Tidak ada pendaftaran terbuka. Akun admin pertama dibuat sekali lewat halaman setup di web, lalu halaman itu terkunci.

## 4. Arsitektur

```
HP Android (APK) ─┐
                  ├─ http://IP:8080 atau https://domain ─► app ─► SQLite (berkas di volume)
Browser (web) ────┘                                        │
                                                           ├─► ocr (lokal)
                                                           └─► Penyedia AI, lihat 5.3 (opsional)
```

| Bagian | Pilihan |
|---|---|
| Web dan mobile | React, Vite, TypeScript, Tailwind CSS, Shadcn UI |
| Pembungkus Android | Capacitor. Tampilan dikemas di dalam APK supaya bisa dibuka saat offline; data diambil dari link server |
| API | Node.js + Express |
| Database | SQLite + Prisma, mode WAL. Berkasnya di volume; tidak ada container database terpisah |
| OCR lokal | Container terpisah tanpa akses internet. Sementara PaddleOCR (RapidOCR), dipastikan dengan uji nota asli (bagian 9) |
| Deploy | Docker Compose; Cloudflare Tunnel opsional |

**Struktur folder**
```
cashflow/
  apps/web/        React + proyek Android Capacitor
  apps/api/        Express + Prisma
  services/ocr/    OCR lokal
  docker-compose.yml
  .env.example
  PRD.md  DESIGN.md
```

**Aturan data saat update**
- Database dan foto nota berada di volume, terpisah dari container.
- Migrasi database berjalan otomatis saat `app` menyala, dan backup dibuat lebih dulu.
- Backup database memakai perintah backup SQLite (`.backup`), bukan menyalin berkasnya, karena data terbaru bisa masih berada di berkas WAL.
- Backup harian (database + foto) disimpan 14 hari terakhir. Cara memulihkannya ditulis di README dan diuji.
- Admin bisa mengunduh backup sebagai satu berkas dan memulihkannya dari aplikasi, per tanggal atau dari berkas unduhan, tanpa mematikan server. Isi sebelumnya disimpan dulu, jadi pemulihan bisa dibatalkan. Di server yang sama, perangkat yang sedang masuk tetap masuk selama akunnya ada di backup itu.

## 5. Fitur

### 5.1 Sambung ke server dan login

1. Pertama dibuka, aplikasi menanyakan link server.
2. Aplikasi merapikan link (spasi, garis miring di akhir, `http://` yang tertinggal), lalu memeriksa `GET /api/health`.
3. Kalau servernya benar, lanjut ke username dan password.
4. Setelah masuk, aplikasi langsung membuka Beranda setiap kali dibuka.

**Aturan sesi**
- Sesi tidak punya batas waktu dan tetap ada setelah aplikasi ditutup, HP restart, atau aplikasi diperbarui.
- Sesi berakhir hanya jika: pengguna menekan **Keluar**, password diganti atau direset, admin mencabut perangkat, akun dinonaktifkan, atau data aplikasi dihapus/di-uninstall.
- Server mati atau tidak terjangkau **tidak** membuat pengguna keluar. Aplikasi masuk mode offline.
- Token acak per perangkat, disimpan terenkripsi di HP. Server hanya menyimpan hash-nya.
- Setelah Keluar, link server tetap terisi supaya login berikutnya cepat. Ada pilihan "Ganti server".
- Kalau masih ada catatan belum terkirim, tombol Keluar memberi peringatan dulu.

**Tentang link**
- `localhost` di HP berarti HP itu sendiri. Kalau diisi, aplikasi menjelaskan bahwa yang dibutuhkan adalah IP atau domain server.
- IP lokal lewat `http` diizinkan, tetapi lalu lintasnya tidak terenkripsi, jadi hanya untuk WiFi rumah. Akses dari luar wajib `https`.

### 5.2 Mencatat transaksi

- Jenis: pengeluaran, pemasukan, pindah antar dompet.
- Wajib: nominal, dompet. Kategori wajib untuk pemasukan dan pengeluaran.
- Opsional: catatan, foto nota. Tanggal otomatis hari ini dan bisa diubah.
- Dompet dan kategori terakhir dipakai menjadi pilihan awal.
- Pindah dompet tidak dihitung sebagai pemasukan maupun pengeluaran.
- Transaksi yang dihapus masuk status terhapus dan bisa dipulihkan admin selama 30 hari.

### 5.3 Membaca nota

1. Foto nota atau pilih dari galeri. Gambar dirapikan dan dikecilkan di HP.
2. Server membaca toko, tanggal, daftar item, diskon, pajak/biaya, dan total.
3. Layar periksa menampilkan foto dan hasilnya. Total ada paling atas.
4. Pengguna mengoreksi bila perlu, memilih kategori dan dompet, lalu menyimpan.

**Aturan**
- Hasil bacaan tidak pernah tersimpan tanpa persetujuan pengguna.
- Satu nota menjadi satu transaksi dengan satu kategori. Nota berisi macam-macam barang bisa memakai "Belanja campur" dan kategorinya bisa diganti kapan saja. Daftar item disimpan sebagai rincian, jadi pemecahan kategori bisa ditambahkan nanti tanpa memotret ulang.
- Kalau `item − diskon + pajak/biaya` tidak sama dengan total, layar menandainya.
- Kolom yang tidak terbaca dibiarkan kosong, bukan ditebak.
- Nota dengan toko, tanggal, dan total yang sama memunculkan peringatan kemungkinan dobel.
- Kalau gagal terbaca, foto tetap terlampir dan pengguna mengisi manual.

**Mode mesin baca (diatur admin)**

| Mode | Perilaku |
|---|---|
| AI | Foto dikirim ke penyedia yang dipilih. Butuh internet dan API key |
| Lokal | Foto tidak keluar dari server |
| AI, cadangan lokal | Mencoba AI dulu, pindah ke lokal bila gagal |

**Penyedia AI:** Gemini, Claude, OpenAI, DeepSeek, Grok, Mistral, dan OpenRouter (empat terakhir ditambah atas permintaan pemilik, 29 Desember 2026). Admin mengisi API key salah satu atau semuanya, memilih yang aktif beserta modelnya, lalu menekan "Tes" dengan satu foto nota. Semuanya memakai format hasil yang sama, jadi bisa diganti tanpa mengubah alur atau data lama.

API key disimpan terenkripsi di server dan tidak pernah dikirim balik ke web atau HP. Pengaturan memuat penjelasan bahwa mode AI mengirim foto ke pihak luar, plus batas jumlah nota per bulan untuk menjaga biaya.

### 5.4 Offline

- Dompet, kategori, anggaran, dan transaksi 90 hari terakhir tersimpan di HP.
- Transaksi baru dan foto nota masuk antrean, lalu terkirim otomatis saat server terjangkau.
- Setiap catatan membawa ID unik dari HP, sehingga pengiriman ulang tidak membuatnya dobel.
- Nota yang difoto saat offline dibaca setelah tersambung, lalu muncul sebagai "Perlu diperiksa".
- Catatan yang belum terkirim masih bisa diubah. Catatan yang sudah ada di server hanya bisa diubah saat tersambung, supaya tidak saling menimpa.
- Saldo saat offline mengikutkan catatan di antrean HP tersebut dan diberi keterangan waktu sinkron terakhir.

### 5.5 Dompet

Nama, ikon, dan saldo awal. Ikonnya hewan celengan, celengan e-wallet atau bank, atau gambar sendiri dari galeri. Saldo dihitung dari saldo awal ditambah semua transaksi, bukan angka yang diedit langsung. Kalau berbeda dengan uang asli, ada tombol "Sesuaikan saldo" yang mencatat selisihnya. Dompet yang sudah punya transaksi hanya bisa diarsipkan.

### 5.6 Anggaran per kategori

- Batas per kategori per periode bulan (lihat 5.10), otomatis berlanjut ke periode berikutnya.
- Peringatan pada 80% dan 100%, masing-masing sekali per kategori per periode.
- Peringatan muncul di aplikasi dan sebagai notifikasi HP saat aplikasi melakukan sinkron. V1 tidak memakai layanan push, jadi tidak dijamin langsung muncul ketika aplikasi tertutup.

### 5.7 Transaksi berulang

- Jadwal mingguan, bulanan, atau tahunan. Tanggal 29–31 jatuh di hari terakhir bila bulannya lebih pendek.
- Saat jatuh tempo, muncul sebagai "Menunggu konfirmasi" dan baru memengaruhi saldo setelah dikonfirmasi. Nominalnya bisa diubah dulu, misalnya untuk listrik.
- Pengingat dijadwalkan di HP, jadi tetap muncul saat offline.

### 5.8 Laporan

- Selisih pengeluaran periode ini dengan periode lalu, dibandingkan sampai hari ke-sekian yang sama.
- Satu chart: pengeluaran per kategori. Kategori bisa dibuka untuk melihat transaksinya.
- Pilih bulan; saring menurut dompet atau anggota.

### 5.9 Web

Web adalah bentuk utama; setiap fitur dibuat dan diuji di web pada lebar HP dan laptop sebelum masuk APK.

- Fitur sama dengan aplikasi Android, ditambah halaman admin (akun, perangkat, mesin baca nota, backup) dan halaman unduh APK dari server.
- Nota bisa diunggah lewat pilih berkas atau seret-lepas di laptop, dan lewat kamera di browser HP.
- Di laptop, transaksi tampil sebagai tabel dengan pencarian, saringan, dan pintasan `N` untuk mencatat.
- Login di web juga bertahan sampai Keluar, kecuali browser menghapus datanya.
- Mencatat saat offline dan pengingat terjadwal hanya dijamin di aplikasi Android. Lewat `http://IP`, browser membatasi fitur tersebut.

### 5.10 Awal bulan

- Admin memilih tanggal mulai 1–28, bawaan tanggal 1. Contoh: tanggal 25 membuat periode Januari berjalan 25 Desember–24 Januari.
- Nama periode mengikuti bulan tempat periode itu berakhir. Dengan tanggal 1, sama seperti kalender biasa.
- Dipakai seragam oleh Beranda, Transaksi, Laporan, dan Anggaran.
- Perubahan berlaku mulai periode berikutnya, dan layar menampilkan tanggalnya sebelum disimpan. Periode lama tidak berubah; satu periode peralihan bisa lebih pendek atau lebih panjang.

### 5.11 Kategori

Kategori awal, semuanya bisa diganti nama, ikon, atau diarsipkan:

- **Keluar:** Makan, Belanja dapur, Belanja campur, Transport, Listrik & air, Internet & pulsa, Rumah, Kesehatan, Pendidikan, Hiburan, Sosial, Lain-lain.
- **Masuk:** Gaji, Usaha, Hadiah, Lain-lain.

Kategori baru bisa dibuat langsung dari layar mencatat atau memeriksa nota tanpa meninggalkan isian. Kategori yang sudah dipakai diarsipkan, bukan dihapus, supaya laporan lama tetap utuh.

## 6. Model data

| Tabel | Isi utama |
|---|---|
| `users` | nama, username, hash password, peran, aktif |
| `devices` | user, nama perangkat, hash token, terakhir aktif, dicabut |
| `wallets` | nama, ikon (nama bawaan atau gambar JPEG kecil), saldo awal, diarsipkan |
| `categories` | nama, ikon, jenis (masuk/keluar), diarsipkan |
| `transactions` | id dari HP, jenis, nominal, dompet, dompet tujuan, kategori, tanggal, catatan, pembuat, dihapus |
| `receipts` | transaksi, berkas foto, status, mesin, toko, total terbaca, hasil mentah |
| `receipt_items` | nota, nama, jumlah, harga, subtotal |
| `budgets` | kategori, batas, berlaku mulai periode |
| `recurring_rules` | jenis, nominal, dompet, kategori, jadwal, jatuh tempo berikutnya |
| `recurring_skips` | aturan, jatuh tempo yang dilewati. Yang dicatat dikenali dari `transactions` (aturan, jatuh tempo), unik per jatuh tempo |
| `period_rules` | tanggal mulai, berlaku sejak |
| `ai_providers` | penyedia, model, API key terenkripsi, aktif |
| `settings` | mode baca nota, batas bulanan, dan lainnya |

Nominal disimpan sebagai bilangan bulat rupiah (`BigInt` di Prisma), tanpa desimal. Zona waktu bawaan Asia/Jakarta.

## 7. Kebutuhan non-fungsional

- **Keamanan:** password di-hash kuat, percobaan login dibatasi, foto nota hanya bisa dibuka setelah login, berkas database hanya bisa diunduh admin sebagai backup, lewat alamat acak yang berlaku 10 menit.
- **Kecepatan:** Beranda tampil dari data HP dalam 1 detik, tanpa menunggu server.
- **Kompatibilitas:** versi aplikasi diperiksa terhadap versi server. Aplikasi lama mendapat ajakan memperbarui dan antreannya tidak hilang.
- **Rilis APK:** kunci penandatanganan sama untuk semua versi dan dicadangkan. Tanpa kunci itu APK baru tidak bisa menimpa yang lama.

## 8. Risiko teknis

| Risiko | Penanganan |
|---|---|
| Android memblokir `http` secara bawaan, dan WebView menolak konten campuran | Permintaan dikirim lewat HTTP native Capacitor, cleartext diizinkan. Diuji paling awal |
| IP server berubah | Sarankan IP tetap di router. "Ganti alamat server" tersedia tanpa kehilangan sesi atau antrean, selama servernya sama (dicek lewat ID server) |
| OCR lokal lemah untuk nota thermal pudar | Layar periksa wajib, mode AI tersedia, mesin dipilih dari hasil uji |
| Cloudflare Access memblokir aplikasi | Pakai Tunnel saja, tanpa halaman login tambahan di depannya |

## 9. Tahap pengerjaan

| Tahap | Isi | Selesai jika |
|---|---|---|
| 0. Uji risiko | APK kosong tersambung ke `http://IP` dan `https://domain`; uji mesin OCR dengan 20 nota asli | Dua jenis link berhasil; mesin OCR dipilih |
| 1. Fondasi | Docker, database, login, sesi permanen, akun | HP restart dan server mati tidak membuat keluar |
| 2. Pencatatan | Dompet, kategori, awal bulan, transaksi, Beranda | Saldo cocok dengan hitungan manual; nyaman di lebar 393 dan 1280 |
| 3. Offline | Data lokal, antrean, sinkron | 20 catatan dalam mode pesawat terkirim tepat sekali |
| 4. Nota | Kamera, unggah, 3 penyedia AI, OCR lokal, layar periksa | Semua mode dan penyedia berjalan; gagal baca tetap bisa disimpan |
| 5. Anggaran, berulang, laporan | Bagian 5.6 sampai 5.8 | Peringatan dan jatuh tempo muncul sekali saja |
| 6. Rilis | Backup, pemulihan, APK bertanda tangan, README | Update server dan APK tanpa kehilangan data |

## 10. Yang masih perlu diputuskan

| # | Pertanyaan | Asumsi sementara |
|---|---|---|
| 1 | Nama aplikasi? | "Cashflow" |
| 2 | Penyedia AI yang diuji pertama? | Yang API key-nya tersedia lebih dulu |
