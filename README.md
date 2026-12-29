<p align="center"><img src="docs/gambar/logo.png" width="112" alt="Logo cash-mrk"></p>

<h1 align="center">cash-mrk</h1>

<p align="center">Catat uang keluarga di server sendiri. Foto notanya, periksa, simpan.<br>Tetap bisa mencatat walau internet mati.</p>

<p align="center"><a href="https://github.com/NanangMrk/cash-mrk/releases/latest"><b>Unduh APK Android</b></a> · <a href="#pasang-di-ubuntu"><b>Pasang server</b></a> · <a href="#cara-pakai"><b>Cara pakai</b></a></p>

<p align="center">
<img src="docs/gambar/03-beranda.jpg" width="24%" alt="Beranda">
<img src="docs/gambar/05-periksa-nota.jpg" width="24%" alt="Periksa hasil baca nota">
<img src="docs/gambar/10-laporan.jpg" width="24%" alt="Laporan">
<img src="docs/gambar/11-anggaran.jpg" width="24%" alt="Anggaran">
</p>

## Isi panduan

| Memasang | Memakai | Merawat |
|---|---|---|
| [Yang perlu disiapkan](#yang-perlu-disiapkan) | [Unduh dan pasang APK](#unduh-dan-pasang-apk) | [Perintah Docker](#perintah-docker) |
| [Ubuntu](#pasang-di-ubuntu) | [Cara pakai](#cara-pakai) | [Memperbarui](#memperbarui) |
| [aaPanel](#pasang-di-aapanel) | [Baca nota](#baca-nota) | [Backup dan pindah server](#backup-dan-pindah-server) |
| [CasaOS](#pasang-di-casaos) | [Anggota keluarga](#menambah-anggota-keluarga) | [Kalau ada masalah](#kalau-ada-masalah) |
| [Mac dan Windows](#pasang-di-mac-dan-windows) | [Dari luar rumah](#memakai-dari-luar-rumah) | [Mengembangkan](docs/pengembangan.md) |

## Pakai PHP versi berapa?

**Tidak pakai PHP.** Tidak perlu memasang PHP, MySQL, atau Composer. Semua yang dibutuhkan sudah ada di dalam Docker, jadi di server kamu hanya memasang Docker.

| Bagian | Dibuat dengan |
|---|---|
| Server (API) | Node.js 24, Express 5.3, Prisma 7.10 |
| Database | SQLite 3.53, satu berkas di volume Docker |
| Halaman web | React 19, Vite 8, Tailwind 4, TypeScript 7, nginx 1.29 |
| Baca nota lokal | Python 3.13, RapidOCR 3.10 |
| Aplikasi Android | Capacitor 9, untuk Android 8.0 ke atas |

```mermaid
flowchart LR
  A[HP Android dan browser] --> B[Container web]
  B --> C[Container api]
  C --> D[Container ocr<br>baca nota lokal]
  C --> E[(Volume cashflow_data<br>database, foto, backup, APK)]
```

Di perintah dan nama berkas kamu masih akan melihat kata `cashflow`. Itu nama teknisnya. Jangan diganti, karena HP dan datanya mengenali server dari nama itu.

## Yang perlu disiapkan

- Komputer atau VPS 64-bit (Intel/AMD atau ARM), RAM 2 GB, ruang kosong sekitar 10 GB. Pembaca nota lokal dibatasi 1,5 GB.
- Internet saat memasang. Setelah itu server bisa berjalan di WiFi rumah saja.
- Kalau repo ini privat, `git clone` meminta login: isi username GitHub, lalu [personal access token](https://github.com/settings/tokens) sebagai password-nya.

## Pasang di Ubuntu

Untuk Ubuntu 22.04, 24.04, atau 26.04. Ganti `IP-SERVER` dengan alamat servermu; di server, alamatnya terlihat dengan `hostname -I`.

**1. Pasang Docker.** Lewati kalau `docker compose version` sudah menampilkan angka.

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl git
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
```

**2. Ambil cash-mrk.**

```bash
sudo git clone https://github.com/NanangMrk/cash-mrk.git /opt/cash-mrk
cd /opt/cash-mrk
sudo cp .env.example .env
sudo chmod 600 .env
```

**3. Isi password admin.** Buka pengaturannya, isi `ADMIN_PASSWORD` dengan minimal 8 huruf, lalu simpan dengan Ctrl+O, Enter, Ctrl+X.

```bash
sudo nano .env
```

> [!WARNING]
> **Di VPS, ganti juga `PORT=8080` menjadi `PORT=127.0.0.1:8080`.** Port yang dibuka Docker bisa melewati firewall `ufw`. Dengan isian ini, aplikasi hanya bisa dibuka lewat [domain https](#memakai-dari-luar-rumah). Di server rumah, biarkan `8080`.

**4. Nyalakan.** Yang pertama butuh beberapa menit karena mengunduh dan membangun.

```bash
sudo docker compose up -d --build
```

**5. Cek.** Harus muncul tulisan yang memuat `"app":"cashflow"`.

```bash
curl http://localhost:8080/api/health
```

Dari HP atau laptop di WiFi yang sama, buka `http://IP-SERVER:8080`, lalu masuk dengan username `admin` dan password tadi. Setelah server dinyalakan ulang, aplikasinya menyala sendiri.

**6. Taruh APK di server** (boleh dilewati). Dengan ini keluarga bisa mengunduh aplikasi dari server, dan HP memberi tahu kalau ada versi baru. Unduh APK dari [halaman Releases](https://github.com/NanangMrk/cash-mrk/releases/latest), kirim ke server, lalu:

```bash
sudo docker compose cp ~/cashflow-1.0.2-release.apk api:/data/apk/
```

Jangan ganti nama berkasnya, karena versinya dibaca dari situ.

## Pasang di aaPanel

aaPanel dipakai untuk memasang Docker serta mengurus domain dan https. Aplikasinya sendiri berjalan sebagai Docker, bukan sebagai situs PHP. Tulisan menu bisa sedikit berbeda antar versi.

**1. Pasang aaPanel** kalau belum ada. Salin perintah untuk Ubuntu dari [panduan resminya](https://www.aapanel.com/docs/guide/quickstart.html) dan jalankan sebagai root.

**2. Siapkan Docker.** Buka menu **Docker** dan ikuti ajakan memasangnya. Lalu cek di menu **Terminal**. Kalau perintah ini tidak dikenal, pakai [langkah 1 di bagian Ubuntu](#pasang-di-ubuntu).

```bash
docker compose version
```

**3. Ambil cash-mrk** lewat **Terminal**:

```bash
git clone https://github.com/NanangMrk/cash-mrk.git /opt/cash-mrk
cd /opt/cash-mrk
cp .env.example .env
chmod 600 .env
sed -i 's/^PORT=.*/PORT=127.0.0.1:8080/' .env
nano .env
```

> [!WARNING]
> Jangan menaruhnya di `/www/wwwroot`. Isi folder itu bisa terbuka ke internet, termasuk berkas `.env`.

**4. Nyalakan.** Isi `ADMIN_PASSWORD`, simpan, lalu jalankan perintah ini. Tiga container `cashflow` akan terlihat di **Docker > Container**.

```bash
docker compose up -d --build
```

**5. Arahkan domain ke VPS.** Di tempat kamu membeli domain, buat catatan DNS jenis A, misalnya `uang.domainmu.com`, ke IP VPS. Buka port 80 dan 443 di firewall aaPanel dan di penyedia VPS.

**6. Buat reverse proxy.** Buka **Website > Proxy Project > Add proxy > Default project**, lalu isi:

| Kolom | Isi |
|---|---|
| Domain name | `uang.domainmu.com` |
| Target (URL address) | `http://127.0.0.1:8080` |

**7. Pasang https.** Klik domainnya, buka tab **SSL**, pilih **Let's Encrypt** dengan **File verification**, lalu ajukan. Setelah jadi, nyalakan pengalihan ke https dan buka `https://uang.domainmu.com`.

## Pasang di CasaOS

Pasang lewat terminal, bukan lewat **Install a customized app**. Layar itu cocok untuk aplikasi yang tinggal diunduh, sedangkan cash-mrk dibangun dari kodenya.

**1. Pasang CasaOS** kalau belum ada. CasaOS menyarankan Debian 12; Ubuntu yang disebut didukung resmi hanya 20.04.

```bash
curl -fsSL https://get.casaos.io | sudo bash
```

**2. Ambil cash-mrk.** Masuk ke server dengan `ssh user@IP-SERVER`, lalu:

```bash
sudo apt-get install -y git
sudo git clone https://github.com/NanangMrk/cash-mrk.git /DATA/AppData/cash-mrk
cd /DATA/AppData/cash-mrk
sudo cp .env.example .env
sudo chmod 600 .env
sudo nano .env
```

**3. Nyalakan.** Isi `ADMIN_PASSWORD`. Kalau port 8080 sudah dipakai aplikasi lain, ganti `PORT`, misalnya `8090`. Lalu:

```bash
sudo docker compose up -d --build
```

**4. Buka** `http://IP-SERVER:8080` dari perangkat di WiFi yang sama.

> [!WARNING]
> Jangan ubah atau hapus container `cashflow` dari dasbor CasaOS. Perbarui dan hentikan lewat terminal, supaya susunan container dan volume datanya tidak berubah.

## Pasang di Mac dan Windows

Cocok untuk mencoba. Server hanya hidup selama komputernya menyala.

1. Pasang [Docker Desktop](https://docs.docker.com/get-started/get-docker/) dan [Git](https://git-scm.com/downloads), lalu buka Docker sampai siap.
2. Ambil kodenya:

```bash
git clone https://github.com/NanangMrk/cash-mrk.git
cd cash-mrk
```

3. Salin `.env.example` menjadi `.env` dan isi `ADMIN_PASSWORD`.
4. Nyalakan, lalu buka `http://localhost:8080`. Dari HP di WiFi yang sama: `http://IP-KOMPUTER:8080`.

```bash
docker compose up -d --build
```

Memakai Colima di Mac: jalankan `colima start` setiap Mac dinyalakan ulang. Kalau muncul "unknown command", tulis `docker-compose` dengan tanda hubung.

## Memakai dari luar rumah

Aplikasi HP menolak `http://` untuk alamat internet, karena password bisa terbaca di jalan. Pilih salah satu.

**Domain dengan https.** Pengguna aaPanel cukup mengikuti langkah 5 sampai 7 di atas. Di Ubuntu 24.04 tanpa panel, pakai Caddy. Arahkan dulu domain ke IP server dan buka port 80 dan 443.

```bash
sudo apt-get install -y caddy
printf 'uang.domainmu.com {\n  reverse_proxy 127.0.0.1:8080\n}\n' | sudo tee /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

Caddy mengurus sertifikatnya sendiri. Perintah kedua mengganti isi `Caddyfile`. Kalau Caddy sudah melayani situs lain, tambahkan bagiannya dengan tangan.

**Tanpa domain, lewat Tailscale.** Untuk server di rumah. Pasang [Tailscale](https://tailscale.com/download) di server dan di tiap HP dengan akun yang sama, lalu isi alamat server dengan IP Tailscale-nya, misalnya `http://100.101.102.103:8080`.

Pindah alamat tidak perlu masuk lagi: buka **Akun > Ganti alamat server**. Selama servernya sama, akunnya tetap tersambung.

## Unduh dan pasang APK

APK-nya tidak ada di Play Store. Ada dua tempat mengunduh:

- [Halaman Releases di GitHub](https://github.com/NanangMrk/cash-mrk/releases/latest)
- Servermu sendiri, di `http://IP-SERVER:8080/api/apk` atau **Akun > Aplikasi Android** (setelah APK [ditaruh di server](#pasang-di-ubuntu))

| 1. Unduh dan izinkan | 2. Isi alamat server | 3. Masuk | 4. Siap dipakai |
|---|---|---|---|
| <img src="docs/gambar/akun-aplikasi.jpg" width="200" alt="Menu Aplikasi Android di Akun"> | <img src="docs/gambar/01-server.jpg" width="200" alt="Layar alamat server"> | <img src="docs/gambar/02-masuk.jpg" width="200" alt="Layar masuk"> | <img src="docs/gambar/03-beranda.jpg" width="200" alt="Beranda"> |
| Unduh lewat browser HP. Izinkan pemasangan dari browser itu saat diminta. | Sama seperti di browser, misalnya `192.168.1.10:8080`. | Pakai username dan password dari admin. Cukup sekali. | Izinkan kamera dan notifikasi saat diminta. |

> [!IMPORTANT]
> Pasang versi baru **di atas** aplikasi lama, jangan dihapus dulu. Menghapus berarti harus masuk lagi, dan catatan yang belum terkirim hilang.

iPhone belum punya aplikasinya, tetapi bisa memakai semuanya lewat Safari selama tersambung ke server.

## Cara pakai

| Ketik nominalnya | Pilih untuk apa | Atau foto notanya | Periksa hasilnya |
|---|---|---|---|
| <img src="docs/gambar/07-ketik-berapa.jpg" width="200" alt="Papan angka"> | <img src="docs/gambar/08-ketik-untuk-apa.jpg" width="200" alt="Pilihan kategori"> | <img src="docs/gambar/04-foto-nota.jpg" width="200" alt="Kamera nota"> | <img src="docs/gambar/05-periksa-nota.jpg" width="200" alt="Periksa nota"> |
| Tekan **Ketik**. Pilih uang keluar, masuk, atau pindah dompet. | Ketuk kategori dan celengannya, lalu **Simpan**. | Tekan **Foto nota** dan paskan di dalam bingkai. | Betulkan yang kurang pas. Belum tercatat sebelum **Simpan**. |

| Cari dan ubah | Uangnya ke mana | Batas belanja | Tagihan rutin |
|---|---|---|---|
| <img src="docs/gambar/09-transaksi.jpg" width="200" alt="Daftar transaksi"> | <img src="docs/gambar/10-laporan.jpg" width="200" alt="Laporan"> | <img src="docs/gambar/11-anggaran.jpg" width="200" alt="Anggaran"> | <img src="docs/gambar/berulang.jpg" width="200" alt="Transaksi berulang"> |
| Ketuk satu catatan untuk mengubah atau menghapus. | Per kategori, bisa disaring menurut bulan dan dompet. | HP memberi tahu saat hampir habis atau lewat. | Diingatkan sekitar jam 08.00. Saldo berubah setelah dicatat. |

| Tanpa internet | Dompet | Anggota | Backup |
|---|---|---|---|
| <img src="docs/gambar/beranda-offline.jpg" width="200" alt="Beranda saat offline"> | <img src="docs/gambar/dompet.jpg" width="200" alt="Dompet"> | <img src="docs/gambar/anggota.jpg" width="200" alt="Anggota"> | <img src="docs/gambar/backup.jpg" width="200" alt="Backup"> |
| Catatan menunggu, lalu terkirim sendiri saat tersambung. | Tambah rekening atau e-wallet dan sesuaikan saldonya. | Tiap orang punya akun sendiri. | Dibuat tiap hari, atau tekan **Backup sekarang**. |

Di laptop, buka alamat yang sama di browser. Tekan **N** untuk mencatat dengan cepat.

![Beranda di laptop](docs/gambar/20-laptop-beranda.jpg)

![Tabel transaksi di laptop](docs/gambar/laptop-transaksi.jpg)

### Menambah anggota keluarga

Masuk sebagai admin, buka **Akun > Anggota > Tambah anggota**. Mengatur anggaran, baca nota, dan backup hanya bisa dilakukan admin. Kalau semua admin lupa password, buat admin baru dari server:

```bash
sudo docker compose exec api node src/buat-akun.ts ayah2 "Ayah" admin
```

### Baca nota

Buka **Akun > Baca nota** sebagai admin. Coba dulu dengan **Tes dengan foto nota**; hasil tes tidak dicatat.

| Pilihan | Cara kerjanya |
|---|---|
| AI | Foto dikirim ke penyedia AI yang kamu pilih. Butuh API key dan biasanya berbayar. |
| Lokal | Dibaca di server sendiri. Gratis, dan foto tidak keluar dari server. |
| AI, cadangan lokal | AI dulu. Kalau gagal, dibaca di server. |
| Isi sendiri | Foto disimpan, angkanya diketik. |

API key ditempel di halaman itu, disimpan terkunci di server, dan tidak pernah dikirim ke HP.

## Perintah Docker

Jalankan dari folder aplikasinya: `/opt/cash-mrk`, atau `/DATA/AppData/cash-mrk` di CasaOS.

| Untuk apa | Perintah |
|---|---|
| Melihat keadaannya | `sudo docker compose ps` |
| Melihat catatan kesalahan | `sudo docker compose logs --tail 50 api` |
| Menghentikan | `sudo docker compose stop` |
| Menyalakan lagi | `sudo docker compose start` |
| Menerapkan `.env` yang diubah | `sudo docker compose up -d` |

> [!CAUTION]
> Jangan pernah menjalankan `docker compose down -v`. Huruf `-v` menghapus semua catatan, foto nota, dan backup di dalamnya.

## Memperbarui

```bash
sudo git pull
sudo docker compose up -d --build
```

Berkas `.env` dan datanya tidak tersentuh. Kalau bentuk database berubah, server membuat backup dulu.

## Backup dan pindah server

Server membuat backup database dan foto nota setiap hari dan menyimpan 14 yang terakhir. Letaknya di disk yang sama dengan datanya, jadi salin ke tempat lain secara berkala. Ganti tanggalnya dengan yang ada di **Akun > Backup**:

```bash
sudo docker compose exec -T api tar -C /data/backup/harian -cz 2026-12-30 > ~/cashflow-2026-12-30.tgz
```

Berkas itu berisi semua catatan dan foto nota keluarga. Simpan di tempat pribadi.

**Memulihkan, atau pindah ke server baru.** Semua yang dicatat setelah tanggal backup tidak ikut.

1. Hanya untuk server baru: pasang dan nyalakan dulu seperti biasa, lalu masukkan berkasnya.

```bash
sudo docker compose exec -T api tar -C /data/backup/harian -xz < ~/cashflow-2026-12-30.tgz
```

2. Hentikan, pulihkan, lalu nyalakan lagi.

```bash
sudo docker compose stop api
sudo docker compose run --rm --no-deps api node src/pulihkan.ts 2026-12-30
sudo docker compose start api
```

3. Cocokkan saldo di Beranda. API key AI perlu diisi lagi di server baru, dan alamat di HP diganti lewat **Akun > Ganti alamat server**.

Isi sebelum dipulihkan selalu disimpan sebagai `sebelum-pulih-….db`. Kalau salah pilih tanggal, ulangi langkah 2 dengan nama berkas itu.

## Kalau ada masalah

| Yang terjadi | Yang dilakukan |
|---|---|
| HP tidak bisa menyambung | Buka `http://IP-SERVER:8080/api/health` di browser HP. Kalau tidak muncul, periksa WiFi, IP server, dan firewall. Jangan mengisi `localhost` di HP. |
| "Dari luar rumah harus pakai https://" | Lihat [Memakai dari luar rumah](#memakai-dari-luar-rumah). |
| "port is already allocated" | Ganti `PORT` di `.env`, misalnya `8090`, lalu `sudo docker compose up -d`. |
| Domain menampilkan 502 | Cek `sudo docker compose ps`, dan pastikan target proxy `http://127.0.0.1:8080`. |
| Foto nota gagal terkirim lewat domain | Batas unggah di proxy terlalu kecil. Di nginx, isi `client_max_body_size 5m;` atau lebih. |
| Password di `.env` diganti, tetapi tidak berubah | Isian itu hanya dipakai saat belum ada akun. Ganti lewat **Akun > Ganti password**. |
| APK tidak mau dipasang di atas yang lama | Tanda tangannya berbeda. Sebelum menghapus aplikasi lama, pastikan tertulis "Tersinkron". |
| Nota lokal tidak terbaca | Pastikan container `ocr` menyala dan RAM server cukup. Totalnya tetap bisa diisi sendiri. |

## Yang sudah dan belum dicoba

| Tempat | Keadaan |
|---|---|
| Ubuntu 24.04 (ARM) | Dicoba dari kosong di dalam container: Docker, pasang, perbarui, port tertutup, APK, backup, pemulihan, dan https lewat Caddy dengan sertifikat uji |
| Mac dengan Colima | Dipakai sehari-hari |
| aaPanel dan CasaOS | Belum dicoba. Langkahnya disusun dari dokumentasi resmi keduanya, sedangkan perintah Docker-nya sama dengan Ubuntu |
| Prosesor Intel/AMD, Windows, domain asli, Tailscale | Belum dicoba |

Gambar layar memakai data contoh.
