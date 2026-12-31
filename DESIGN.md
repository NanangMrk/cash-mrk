# DESIGN · Cashflow Keluarga

Versi 0.3 · 29 Desember 2026 · Arah visual disetujui
Pasangan dokumen ini: `PRD.md`
Mockup acuan: "Mockup Cashflow Keluarga", halaman **Versi 3**, salinannya di `design/`. Bila berbeda: ukuran, warna, dan susunan mengikuti mockup; perilaku mengikuti dokumen ini.

## 1. Arah

**Rak celengan keluarga.** Terang, ceria, dan rapi. Angka tetap tokoh utama; celengan tanah liat menemani dan bereaksi. Bahasanya sehari-hari: "Uang keluar", bukan "Debit".

**Web adalah dasarnya, HP tetap diutamakan kenyamanannya.** Satu set komponen dipakai di laptop, browser HP, dan aplikasi Android. Tata letak dirancang dari 393 lalu diperluas ke laptop, bukan versi laptop yang dikecilkan.

## 2. Aturan mobile

- Frame 393x852. Margin layar 16, gap antar elemen 12.
- Satu layar = satu pertanyaan utama.
- Angka utama paling atas, sisanya pendukung.
- Maksimal 1 chart besar per layar.
- Tombol utama ada di area jempol.
- Tab bar 4 item, pakai ikon + label.
- Status bar jangan dihilangkan.

## 3. Kerangka layar

| Area | Tinggi | Catatan |
|---|---|---|
| Status bar | 40 | Selalu tampil, ikon gelap di latar terang |
| Header | 56 | Judul kiri, maksimal 1 aksi kanan |
| Isi | sisanya | Lebar 361 (393 − 16 − 16), bisa digulir |
| Tombol utama | 60 | Lebar 361, atau berbagi dengan satu tombol kedua |
| Tab bar | 64 | 4 item sama lebar |
| Area gestur | 24 | Kosong |

Angka status bar dan area gestur hanya untuk frame desain. Di aplikasi, nilainya mengikuti safe area HP. Layar alur (catat, periksa nota, login) tidak menampilkan tab bar.

## 4. Token

### Warna

| Token | Nilai | Dipakai untuk |
|---|---|---|
| `bg` | `#FFFCF5` | Latar layar |
| `zone` | `#DDF1E6` | Area atas tempat angka utama, latar ikon, jalur batang |
| `surface` | `#FFFFFF` | Kartu, input, tab bar |
| `ink` | `#1D3A31` | Teks dan angka utama |
| `muted` | `#4F665D` | Teks pendukung |
| `line` | `#E3E9DF` | Garis pemisah (dekoratif) |
| `field` | `#7C968B` | Garis tepi input |
| `primary` / `primary-dark` | `#0E735A` / `#0A5341` | Tombol utama, tab aktif, uang masuk / tepi bawahnya, latar kamera |
| `danger` | `#A83420` | Teks lewat anggaran, hapus, Keluar |
| `warn-text` di `warn-bg` | `#5E3C00` di `#FFF0CC` | Peringatan, belum terkirim, perlu diperiksa |

Warna celengan dan ikon, masing-masing dengan warna alasnya. Tidak dipakai untuk teks.

| Token | Badan | Alas |
|---|---|---|
| `coral` | `#F0694C` | `#C9482F` |
| `marigold` | `#F7B733` | `#D98F14` |
| `blue` | `#5C8FDD` | `#3F6FBD` |
| `green` | `#2E9E7E` | `#0E735A` |
| `pink` | `#E987A5` | `#C45E80` |
| `clay-cream` | `#FFF3DC` | |
| `wood` | `#EDBE7C` | `#CF9850` |

Semua pasangan teks punya kontras minimal 4,5:1. Warna tidak pernah menjadi satu-satunya penanda: uang masuk selalu memakai `+`, uang keluar memakai `−`. Uang keluar yang biasa memakai `ink`, bukan merah; merah hanya untuk hal yang perlu tindakan.

### Huruf

Plus Jakarta Sans, disertakan di aplikasi supaya tampil saat offline. Angka memakai lebar seragam (`tabular-nums`).

| Peran | Ukuran / tinggi baris | Tebal |
|---|---|---|
| Angka utama | 46/56, jarak huruf −3,5% | 800 |
| Judul pembuka (server, masuk, tersimpan) | 34/42 | 800 |
| Judul layar | 20/28 | 700 |
| Nominal dan nama di daftar | 16/22 | 700 |
| Isi | 16/24 | 400 |
| Label, keterangan | 14/20 | 400–700 |
| Label tab | 12/16 | 600 |

Angka utama mengecil sampai 28 bila tidak muat satu baris. Nominal tidak pernah dipotong dengan "…".

### Bentuk

- Jarak: 4, 8, 12, 16, 24, 32. Antar elemen 12, isi kartu 16.
- Sudut: 24 untuk kartu, 40 untuk tepi bawah `zone` dan tepi atas lembar, penuh untuk tombol, input, dan chip.
- **Tepi tanah liat:** tombol, papan angka, dan batang chart punya sisi bawah lebih gelap setebal 4–5 (`inset 0 -5px 0`). Ini penanda "bisa ditekan" atau "berisi".
- Tidak memakai bayangan lain. Kartu dipisahkan garis `line` 1,5.
- Pola kawung hanya di `zone` dan latar kamera, kepekatan 6%.
- Area sentuh minimal 48x48.
- Ikon garis Lucide 24 untuk aksi dan navigasi. Kategori memakai ikon tanah liat, lihat "Celengan dan ikon".

### Celengan dan ikon

**Satu dompet, satu celengan.** Ayam (coral), gajah (biru), dan ikan (marigold) sudah ada. Kura-kura, kelinci, dan kucing disiapkan untuk dompet berikutnya. Pengguna memilih hewannya saat membuat dompet, dan hewan itu tampil di mana pun dompet dipilih.

**E-wallet dan bank** (GoPay, DANA, ShopeePay, OVO, LinkAja, Bank, DBS, BCA, Jago, Mandiri) memakai celengan orisinal berbentuk dompet atau gedung: warna dan namanya mengikuti merek, bukan logo resminya. Masing-masing punya satu hiasan yang bergerak pelan. Gambar sendiri tampil sebagai kotak bersudut bulat.

**Ciri yang wajib sama:** badan bulat, alas lebih gelap, lubang koin di punggung, bidang krem berisi satu bunga kawung, deretan titik krem di bawah, satu mata terlihat, pipi merona, berdiri di rak kayu.

**Ayam adalah juru bicara.** Ia muncul saat aplikasi bertanya atau memberi tahu.

| Ekspresi | Kapan |
|---|---|
| Biasa, berkedip | Beranda, bertanya, sedang membaca nota |
| Senang, mata terpejam | Tersimpan, lebih hemat dari bulan lalu |
| Khawatir (belum digambar) | Anggaran di atas 80% atau lewat |

Maksimal satu adegan rak per layar. Celengan tidak pernah menutupi angka dan tidak tampil di layar hapus atau Keluar.

**Ikon kategori** memakai kotak 40, bentuk benda rumah, badan + alas gelap + aksen krem. Kategori buatan pengguna memilih dari ikon yang tersedia. Semua gambar orisinal, bukan salinan aplikasi lain.

### Format

- Rupiah: `Rp1.250.000`. Tanggal: `Sel, 29 Des`. Daftar dikelompokkan: Hari ini, Kemarin, lalu tanggal.
- Nominal tidak disingkat, kecuali label chart (`1,2 jt`).

## 5. Navigasi

| Tab | Ikon | Pertanyaan | Angka utama |
|---|---|---|---|
| Beranda | rumah | Uang kita sisa berapa? | Total saldo semua dompet |
| Transaksi | daftar | Uangnya ke mana saja? | Total keluar bulan ini |
| Laporan | batang | Lebih boros atau hemat? | Selisih dari bulan lalu |
| Akun | orang | Aku tersambung ke mana? | Nama pengguna dan status server |

Beranda dan Transaksi punya dua tombol: **Foto nota** (utama, lebar) dan **Ketik** (kedua, lebar 118). Pindah dompet ada di layar Ketik, sejajar dengan uang keluar dan uang masuk.

## 6. Layar

### 6.1 Sambungkan server: "Alamat servernya apa?"
Tiga celengan di rak pada `zone`, lalu satu input link dengan contoh `http://192.168.1.10:8080`. Tombol: **Sambungkan**, naik di atas keyboard. Kesalahan tampil di bawah input.

### 6.2 Masuk: "Siapa yang masuk?"
Nama server yang tersambung, username, password dengan tombol lihat. Tombol: **Masuk**. Tombol kembali membuka layar server. Keterangan: "Cukup sekali. Kamu tetap masuk sampai menekan Keluar."

### 6.3 Beranda
```
┌─────────────────────────────┐
│ 16.45                ▲ ▮   │ status bar
│ Sore, sekeluarga  Tersinkron│
│ Uang kita sisa              │ zone
│ Rp4.850.000                 │ angka utama
│ Masuk +Rp…    Keluar −Rp…   │
│   (ayam)   (gajah)  (ikan)  │
│ ═══════════════════════════ │ rak
│    Kas      Bank   E-wallet │
│                             │
│ Internet, besok     Catat > │ maks. 1 pemberitahuan
│ Terakhir dicatat            │ 2 baris
│ Toko Sumber Rejeki −Rp185.000
│ Bensin              −Rp50.000
│ [  Foto nota   ] [ + Ketik ]│ area jempol
│ Beranda Transaksi Laporan Akun
└─────────────────────────────┘
```
Mengetuk celengan mengganti angka utama menjadi isi dompet itu; mengetuk lagi mengembalikan ke total. Rak menampilkan 3 dompet dan bisa digeser bila lebih. Tanpa chart. Bila ada beberapa pemberitahuan, tampilkan yang paling mendesak dan "lihat 2 lainnya".

### 6.4 Catat manual
Dua langkah, satu pertanyaan per layar.
1. **"Berapa?"** Nominal besar di atas, pilihan uang keluar/masuk/pindah, papan angka di bawah. Tombol: **Lanjut**.
2. **"Untuk apa?"** Nominal tetap di atas, kisi kategori bergambar 3 kolom, lalu dompet, tanggal, catatan. Tombol kedua **+ Baru** membuat kategori, dibuka sebagai lembar bawah berisi nama dan ikon. Tombol: **Simpan**.

Setelah tersimpan dari Ketik, kembali ke layar asal dengan pesan "Tersimpan" dan pilihan **Urungkan**.

### 6.5 Foto nota
Kamera layar penuh dengan bingkai panduan; status bar tetap tampil. Tombol potret di tengah bawah, galeri di kiri, lampu di kanan. Saat dibaca, garis cahaya menyapu foto, lalu Toko, Isi nota, dan Total muncul satu per satu begitu terbaca, dengan pilihan **Isi manual saja**. Garis mengikuti proses sebenarnya; jangan menahan hasil demi animasi.

### 6.6 Periksa nota: "Sudah benar?"
1. Total di paling atas, bisa diketuk untuk diubah.
2. Potongan foto nota, ketuk untuk memperbesar.
3. Toko, tanggal, kategori, dompet.
4. Rincian item, terlipat: "8 item".

Bila ada yang meragukan, ayam menanyakannya di kartu `warn-bg`, misalnya "Tanggalnya agak buram. Betul 29 Desember?" dengan tombol **Ganti**. Kategori dan dompet dipilih lewat chip bergambar. Tombol: **Simpan**.

**Layar Tersimpan** muncul setelah nota disimpan: bunga mekar, koin masuk celengan, nominal, dan sisa anggaran kategori itu. Tombol: **Selesai** dan **Foto lagi**.

### 6.7 Transaksi
Total keluar bulan ini di atas, lalu saringan Semua/Keluar/Masuk dan daftar per hari. Pencarian di kanan header. Memilih Masuk mengganti angka utama menjadi total masuk. Setiap baris: ikon kategori, nama, dompet dan pencatat, nominal. Catatan di antrean memakai label "Belum terkirim".

### 6.8 Laporan
Selisih sebagai angka utama, misalnya "Rp320.000 lebih hemat", dengan keterangan rentang tanggal pembandingnya, misalnya "dibanding 1–29 Nov". Satu chart batang mendatar pengeluaran per kategori, terurut dari terbesar, warna batang mengikuti ikon kategorinya. Tombol ke layar **Anggaran**.

### 6.9 Anggaran: "Masih boleh belanja berapa?"
Sisa anggaran bulan ini di atas, lalu daftar kategori, yang paling mendesak paling atas. Batang `green` di bawah 80%, `marigold` 80–100%, `coral` bila lewat, selalu disertai teks "Sisa Rp…" atau "Lewat Rp…".

### 6.10 Akun
Nama, peran, alamat server, status dan waktu sinkron terakhir. Menu: Dompet, Kategori, Transaksi berulang, Ganti password. Admin juga melihat Anggota, Awal bulan, Baca nota, dan Backup (unduh, pulihkan, batalkan pemulihan). **Keluar** di paling bawah, warna `danger`, dengan konfirmasi.

### 6.11 Awal bulan: "Bulanmu mulai tanggal berapa?"
Tanggal terpilih sebagai angka utama, kisi 1–28 di bawahnya, lalu contoh langsung: "Periode berikutnya: 25 Jan–24 Feb". Tombol: **Simpan**.

### 6.12 Baca nota: "Nota dibaca pakai apa?"
Pilihan mode (AI, Lokal, AI dengan cadangan lokal), lalu kartu Gemini, Claude, OpenAI, DeepSeek, Grok, Mistral, dan OpenRouter dengan status "Aktif", "Siap", atau "Belum ada API key". Key yang tersimpan hanya tampil empat karakter terakhir. Tombol: **Tes dengan foto nota**.

## 7. Keadaan yang wajib didesain

| Keadaan | Tampilan |
|---|---|
| Kosong | "Belum ada catatan. Mulai dari belanja terakhir." dan tombol Foto nota |
| Memuat | Data terakhir dari HP; kerangka abu hanya saat pertama kali |
| Offline | Label di header: "Offline · 3 belum terkirim". Tidak menutupi isi |
| Server tidak ditemukan | "Server tidak terjangkau. Pastikan HP di WiFi yang sama atau cek alamatnya." |
| Link berisi localhost | "localhost di HP berarti HP ini sendiri. Pakai IP server, contoh 192.168.1.10." |
| Nota gagal dibaca | "Notanya belum terbaca. Fotonya tetap tersimpan, isi totalnya saja." |
| Keluar dengan antrean | "Ada 3 catatan belum terkirim. Kalau keluar sekarang, catatan itu hilang." Pilihan: **Batal**, **Tetap keluar** |

## 8. Gerak dan aksesibilitas

- Perpindahan 200 ms, lembar bawah 250 ms.
- Angka utama berhitung ke nilai baru dalam 600 ms. Batang tumbuh 700 ms, sekali saat layar dibuka.
- Celengan berkedip tiap 4 detik dan melompat 500 ms saat dipilih. Perayaan Tersimpan selesai dalam 2 detik dan tidak menghalangi tombol.
- Bila HP memakai "kurangi animasi", semua langsung tampil di keadaan akhir.
- Getar halus saat berhasil menyimpan.
- Tampilan tetap utuh pada ukuran huruf HP 130%.
- Semua ikon tanpa teks punya label untuk pembaca layar.

## 9. Web

| Lebar | Navigasi | Tata letak |
|---|---|---|
| Di bawah 768 | Tab bar bawah | Sama dengan mobile, bagian 3 dan 6 |
| 768–1023 | Menu samping ikon + label, lebar 88 | Satu kolom, isi maksimal 720 |
| 1024 ke atas | Menu samping lebar 240 | Isi maksimal 1120, margin 32, kolom utama + samping 320 |

Di browser HP, status bar dan bilah alamat milik browser; tab bar mengikuti area yang terlihat supaya tidak tertutup.

**Beranda di laptop:** panel `zone` selebar isi, angka utama dan dua tombol di kiri, rak celengan di kanan. Di bawahnya "Terakhir dicatat" (kolom utama) serta "Segera" dan area lepas foto nota (kolom samping).

**Penyesuaian di laptop**
- Foto nota dan Ketik ada di panel atas pada layar utama. Pintasan `N` untuk mencatat, `Esc` untuk menutup.
- Lembar bawah menjadi dialog di tengah, lebar 480. Dua langkah mencatat digabung dalam satu dialog, nominal tetap paling atas.
- Nominal diketik lewat keyboard dan titik ribuan muncul otomatis; papan angka hanya di HP.
- Transaksi menjadi tabel: tanggal, keterangan, kategori, dompet, pencatat, nominal rata kanan. Detail terbuka di panel kanan.
- Periksa nota menjadi dua kolom: foto di kiri, isian di kanan.
- Nota bisa diseret ke halaman; tampilkan area lepas "Lepaskan foto nota di sini".
- Fokus keyboard terlihat jelas: garis 2 `primary`, jarak 2.

Satu pertanyaan utama, satu angka utama, dan maksimal satu chart besar tetap berlaku di laptop.

## 10. Daftar periksa per layar

- [ ] Bisa disebut pertanyaannya dalam satu kalimat
- [ ] Angka utama paling atas dan paling besar
- [ ] Maksimal satu chart besar dan satu adegan celengan
- [ ] Tombol utama terjangkau jempol dan tidak tertutup keyboard
- [ ] Margin 16, gap 12, status bar tampil
- [ ] Diperiksa di lebar 393, 768, dan 1280
- [ ] Keadaan kosong, memuat, offline, dan gagal sudah ada
