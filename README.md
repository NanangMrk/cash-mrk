<p align="center"><img src="docs/gambar/logo.png" width="112" alt="Logo cash-mrk"></p>

<h1 align="center">cash-mrk</h1>

<p align="center">Catat uang keluarga di server sendiri. Foto notanya, periksa, simpan.<br>Tetap bisa mencatat walau internet mati.</p>

<p align="center"><a href="https://github.com/NanangMrk/cash-mrk/releases/latest"><b>Unduh APK Android</b></a> · <a href="#pasang-server"><b>Pasang server</b></a> · <a href="#casaos"><b>Compose untuk CasaOS</b></a> · <a href="#cara-pakai"><b>Cara pakai</b></a></p>

<p align="center">
<img src="docs/gambar/03-beranda.jpg" width="24%" alt="Beranda">
<img src="docs/gambar/05-periksa-nota.jpg" width="24%" alt="Periksa hasil baca nota">
<img src="docs/gambar/10-laporan.jpg" width="24%" alt="Laporan">
<img src="docs/gambar/11-anggaran.jpg" width="24%" alt="Anggaran">
</p>

## Pasang server

Pilih yang sesuai dengan tempatmu:

| Tempat | Caranya | Docker? |
|---|---|---|
| [CasaOS](#casaos) | Tempel satu berkas, klik Install | Ya, diurus CasaOS |
| [aaPanel](#aapanel) | Proyek Node.js dari panel | Tidak |
| [Ubuntu atau Debian](#ubuntu-atau-debian) | Lewat terminal, menyala otomatis | Tidak |
| [Windows atau Mac](#windows-atau-mac) | Untuk mencoba di komputer sendiri | Tidak |
| [Docker biasa](#docker-biasa) | Satu berkas compose | Ya |

**Pakai PHP versi berapa?** Tidak pakai PHP, dan tidak perlu MySQL. cash-mrk adalah aplikasi web Node.js 24 dengan database SQLite yang sudah termasuk. Karena itu, hosting yang hanya menyediakan PHP tidak bisa dipakai.

Siapkan komputer atau VPS 64-bit dengan RAM 2 GB. Di perintah dan nama berkas kamu masih akan melihat kata `cashflow`; itu nama teknisnya dan jangan diganti.

### CasaOS

1. Buka dasbor CasaOS, klik **+**, lalu **Install a customized app**.
2. Klik ikon panah masuk (**Import**) di kanan atas, di samping tanda silang. Di tab **Docker Compose**, tempel semua isi di bawah ini. Untuk menyalinnya, klik ikon salin di pojok kanan atas kotaknya.

```yaml
name: cash-mrk

services:
  cash-mrk:
    image: ghcr.io/nanangmrk/cash-mrk:latest
    container_name: cash-mrk
    init: true
    restart: unless-stopped
    environment:
      OCR_URL: http://cash-mrk-ocr:3001
    ports:
      - "8080:3000"
    volumes:
      # Database, foto nota, dan backup. Harus folder: layar CasaOS merusak volume bernama.
      - /DATA/AppData/cash-mrk:/data
    networks: [default, dalam]
    healthcheck:
      test: ["CMD", "node", "-e", "fetch('http://localhost:3000/api/health').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
      interval: 10s
      start_period: 30s

  # Pembaca nota lokal. Jaringannya tertutup, jadi foto tidak bisa keluar dari server ini.
  cash-mrk-ocr:
    image: ghcr.io/nanangmrk/cash-mrk-ocr:latest
    container_name: cash-mrk-ocr
    init: true
    restart: unless-stopped
    mem_limit: 1500m
    networks: [dalam]

networks:
  dalam:
    internal: true

x-casaos:
  architectures: [amd64, arm64]
  main: cash-mrk
  title:
    en_us: cash-mrk
  description:
    en_us: Catat uang keluarga di server sendiri.
  icon: https://raw.githubusercontent.com/NanangMrk/cash-mrk/main/docs/gambar/logo.png
  category: Finance
  port_map: "8080"
  scheme: http
  index: /
```

3. Klik **Submit**, lalu **OK** di pemberitahuan yang muncul, lalu **Install**. Tunggu unduhannya selesai, sekitar 350 MB.
4. Klik ikon ayam **cash-mrk** di dasbor, atau buka `http://IP-SERVER:8080`. Isi nama, username, dan password untuk admin pertama.

Kalau port 8080 sudah dipakai, ganti angka `8080` yang di depan (`"8080:3000"`) sebelum Submit.

> [!CAUTION]
> Data keuanganmu ada di folder `/DATA/AppData/cash-mrk`. Saat menghapus aplikasi dari CasaOS, jangan mencentang **Delete userdata**.

### aaPanel

Tanpa Docker. Tulisan menu bisa sedikit berbeda antar versi.

**1. Pasang Node.js 24.** Buka **Website > Node.js Project > Node version manager**, pasang versi 24, lalu pilih versi itu di **Command line ver** supaya bisa dipakai di Terminal.

**2. Ambil dan siapkan aplikasinya** di menu **Terminal**:

```bash
git clone https://github.com/NanangMrk/cash-mrk.git /opt/cash-mrk
cd /opt/cash-mrk
npm run pasang
cp .env.example .env
sed -i 's/^PORT=.*/PORT=127.0.0.1:8080/' .env
chown -R www:www /opt/cash-mrk
chmod 600 .env
```

**3. Isi password admin.** Buka `/opt/cash-mrk/.env` di menu **Files**, isi `ADMIN_PASSWORD` dengan minimal 8 huruf, lalu simpan.

**4. Tambah proyeknya.** Di **Node.js Project**, klik **Add Project > Default Project**:

| Kolom | Isi |
|---|---|
| Path | `/opt/cash-mrk` |
| Project Name | `cash-mrk` |
| Run User | `www` |
| Node.js runtime | versi 24 |
| Pkg Manager | `npm` |
| Install dependencies | jangan dicentang, sudah di langkah 2 |
| Start command | `start` |
| Project Port | `8080` |

**5. Pasang domain dan https.** Arahkan domainmu ke IP VPS lewat catatan DNS jenis A, dan buka port 80 dan 443. Lalu buka pengaturan proyeknya:

1. **Domain Manager**: tambahkan domainnya, misalnya `uang.domainmu.com`.
2. **Mapping**: nyalakan.
3. **SSL**: ajukan sertifikat Let's Encrypt.
4. **Project config**: nyalakan pilihan supaya proyek ikut menyala bersama server.

Buka `https://uang.domainmu.com`, lalu masuk dengan username `admin`.

> [!WARNING]
> Jangan taruh aplikasinya di `/www/wwwroot`. Folder itu bisa terbuka ke internet, termasuk database dan berkas `.env`.

### Ubuntu atau Debian

Tanpa Docker.

**1. Pasang Node.js 24 dan Git.**

```bash
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo bash
sudo apt-get install -y nodejs git
```

**2. Ambil dan siapkan aplikasinya.**

```bash
sudo git clone https://github.com/NanangMrk/cash-mrk.git /opt/cash-mrk
sudo useradd --system --create-home cashmrk
sudo chown -R cashmrk: /opt/cash-mrk
cd /opt/cash-mrk
sudo -u cashmrk -H npm run pasang
sudo -u cashmrk cp .env.example .env
sudo chmod 600 .env
```

**3. Isi password admin.** Isi `ADMIN_PASSWORD` dengan minimal 8 huruf, lalu simpan dengan Ctrl+O, Enter, Ctrl+X. Di VPS dengan domain, ganti juga `PORT` menjadi `127.0.0.1:8080`.

```bash
sudo nano .env
```

**4. Nyalakan.** Setelah ini, aplikasinya ikut menyala setiap server dinyalakan.

```bash
sudo cp server/cash-mrk.service /etc/systemd/system/
sudo systemctl enable --now cash-mrk
```

**5. Buka** `http://IP-SERVER:8080` dari perangkat di WiFi yang sama. Alamat servernya terlihat dengan `hostname -I`. Untuk domain, lihat [Memakai dari luar rumah](#memakai-dari-luar-rumah).

### Windows atau Mac

Server hanya hidup selama komputernya menyala.

1. Pasang [Node.js 24](https://nodejs.org/en/download) dan [Git](https://git-scm.com/downloads).
2. Buka Terminal atau PowerShell, lalu jalankan:

```bash
git clone https://github.com/NanangMrk/cash-mrk.git
cd cash-mrk
npm run pasang
npm start
```

3. Buka `http://localhost:3000` dan buat admin pertama. Dari HP di WiFi yang sama: `http://IP-KOMPUTER:3000`.

Biarkan jendelanya terbuka. Untuk menghentikan, tekan Ctrl+C.

### Docker biasa

Simpan [docker-compose.yml](docker-compose.yml) di sebuah folder, lalu dari folder itu:

```bash
docker compose up -d
```

Buka `http://IP-SERVER:8080` dan buat admin pertama.

> [!WARNING]
> Semua catatan, foto nota, dan backup ada di folder `/DATA/AppData/cash-mrk`. Jangan dihapus. Di Windows atau Mac, ganti folder itu menjadi `./data` di berkas compose-nya. Di VPS, tulis port-nya `"127.0.0.1:8080:3000"`, karena port yang dibuka Docker bisa melewati firewall `ufw`.

### Pembaca nota lokal tanpa Docker

Boleh dilewati. Tanpa ini, nota tetap bisa dibaca AI atau diisi sendiri. Di CasaOS dan Docker, pembacanya sudah termasuk. Untuk Ubuntu, Debian, dan aaPanel (di aaPanel, jalankan sebagai root tanpa `sudo`):

```bash
sudo apt-get install -y python3-venv
sudo python3 -m venv /opt/cash-mrk-ocr
sudo /opt/cash-mrk-ocr/bin/pip install -r /opt/cash-mrk/services/ocr/requirements.txt
sudo cp /opt/cash-mrk/server/cash-mrk-ocr.service /etc/systemd/system/
sudo systemctl enable --now cash-mrk-ocr
```

Lalu pilih **Lokal** di **Akun > Baca nota**.

## Memakai dari luar rumah

Aplikasi HP menolak `http://` untuk alamat internet, karena password bisa terbaca di jalan. Pilih salah satu.

**Domain dengan https.** Pengguna aaPanel cukup mengikuti langkah 5 di atas. Di Ubuntu 24.04 tanpa panel, pakai Caddy. Arahkan dulu domain ke IP server dan buka port 80 dan 443.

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
- Servermu sendiri, di `http://IP-SERVER:8080/api/apk`, kalau APK-nya [ditaruh di sana](#menaruh-apk-di-server)

| 1. Unduh dan izinkan | 2. Isi alamat server | 3. Masuk | 4. Siap dipakai |
|---|---|---|---|
| <img src="docs/gambar/akun-aplikasi.jpg" width="200" alt="Menu Aplikasi Android di Akun"> | <img src="docs/gambar/01-server.jpg" width="200" alt="Layar alamat server"> | <img src="docs/gambar/02-masuk.jpg" width="200" alt="Layar masuk"> | <img src="docs/gambar/03-beranda.jpg" width="200" alt="Beranda"> |
| Unduh lewat browser HP. Izinkan pemasangan dari browser itu saat diminta. | Sama seperti di browser, misalnya `192.168.1.10:8080`. | Pakai username dan password dari admin. Cukup sekali. | Izinkan kamera dan notifikasi saat diminta. |

> [!IMPORTANT]
> Pasang versi baru **di atas** aplikasi lama, jangan dihapus dulu. Menghapus berarti harus masuk lagi, dan catatan yang belum terkirim hilang.

### Menaruh APK di server

Boleh dilewati. Dengan ini HP memberi tahu kalau ada versi baru, dan keluarga bisa mengunduh dari server. Jangan ganti nama berkasnya.

- **Tanpa Docker:** taruh berkasnya di folder `/opt/cash-mrk/data/apk/`.
- **CasaOS atau Docker:** `docker cp cashflow-1.3.0-release.apk cash-mrk:/data/apk/`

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
| Catatan menunggu, lalu terkirim sendiri saat tersambung. | Tambah rekening atau e-wallet dan sesuaikan saldonya. | Tiap orang punya akun sendiri. | Dibuat tiap hari. Bisa diunduh dan dipulihkan. |

Di laptop, buka alamat yang sama di browser. Tekan **N** untuk mencatat dengan cepat.

![Beranda di laptop](docs/gambar/20-laptop-beranda.jpg)

![Tabel transaksi di laptop](docs/gambar/laptop-transaksi.jpg)

### Menambah anggota keluarga

Masuk sebagai admin, buka **Akun > Anggota > Tambah anggota**. Mengatur anggaran, baca nota, dan backup hanya bisa dilakukan admin. Kalau semua admin lupa password, buat admin baru dari server:

```bash
# Ubuntu atau Debian
cd /opt/cash-mrk && sudo -u cashmrk -H npm run akun -- ayah2 "Ayah" admin
# aaPanel
cd /opt/cash-mrk && sudo -u www -H env "PATH=$PATH" npm run akun -- ayah2 "Ayah" admin
# CasaOS atau Docker
sudo docker exec -it cash-mrk node src/buat-akun.ts ayah2 "Ayah" admin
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

## Merawat server

| Untuk apa | Ubuntu atau Debian | CasaOS atau Docker |
|---|---|---|
| Melihat keadaannya | `systemctl status cash-mrk` | `sudo docker ps` |
| Melihat catatan kesalahan | `sudo journalctl -u cash-mrk -n 50` | `sudo docker logs --tail 50 cash-mrk` |
| Menghentikan | `sudo systemctl stop cash-mrk` | `sudo docker stop cash-mrk` |
| Menyalakan lagi | `sudo systemctl start cash-mrk` | `sudo docker start cash-mrk` |

Di aaPanel, semuanya ada di **Website > Node.js Project**.

### Memperbarui

Data dan pengaturan tidak tersentuh. Kalau bentuk database berubah, server membuat backup dulu.

**Ubuntu atau Debian:**

```bash
cd /opt/cash-mrk
sudo -u cashmrk git pull
sudo -u cashmrk -H npm run pasang
sudo systemctl restart cash-mrk
```

**aaPanel**, di Terminal, lalu tekan **Restart** di proyeknya:

```bash
cd /opt/cash-mrk
git config --global --add safe.directory /opt/cash-mrk
git pull && npm run pasang
chown -R www:www /opt/cash-mrk
```

**Docker biasa**, dari folder compose-nya:

```bash
docker compose pull && docker compose up -d
```

**CasaOS:** klik titik tiga di ikon cash-mrk, lalu pilih **Check then update**.

## Backup dan pindah server

Server membuat backup database dan foto nota setiap hari dan menyimpan 14 yang terakhir. Letaknya di disk yang sama dengan datanya, jadi unduh dan simpan di tempat lain secara berkala.

Semuanya ada di **Akun > Backup** (khusus admin):

- **Unduh:** tekan tanggalnya, lalu **Unduh**. Hasilnya satu berkas `cash-mrk-….db` berisi semua catatan, foto nota, dan akun keluarga. Simpan di tempat pribadi.
- **Pulihkan:** tekan tanggalnya, lalu **Pulihkan**. Untuk berkas yang pernah diunduh, pilih **Pulihkan dari berkas**. Semua catatan, anggota, dan password kembali seperti saat backup dibuat; yang dicatat sesudahnya tidak ikut.
- **Batalkan pemulihan:** mengembalikan isi sebelum pemulihan terakhir.

**Pindah server:** pasang cash-mrk di server baru, buat akun admin sementara, lalu **Pulihkan dari berkas**. Setelah itu masuk dengan akun dari server lama. API key AI perlu diisi lagi, dan alamat di HP diganti lewat **Akun > Ganti alamat server**.

### Lewat terminal

Dipakai kalau aplikasinya tidak bisa dibuka.

**1. Salin dari server lama.** Ganti tanggalnya dengan yang ada di **Akun > Backup**.

```bash
# Ubuntu, Debian, atau aaPanel
sudo tar -C /opt/cash-mrk/data/backup/harian -czf ~/cashflow-2026-12-30.tgz 2026-12-30
# CasaOS atau Docker
sudo docker exec cash-mrk tar -C /data/backup/harian -cz 2026-12-30 > ~/cashflow-2026-12-30.tgz
```

**2. Pulihkan di server baru.** Pasang dan nyalakan dulu seperti biasa. Semua yang dicatat setelah tanggal backup tidak ikut.

Ubuntu atau Debian:

```bash
cd /opt/cash-mrk
sudo cat ~/cashflow-2026-12-30.tgz | sudo -u cashmrk tar -C data/backup/harian -xz
sudo systemctl stop cash-mrk
sudo -u cashmrk -H npm run pulihkan -- 2026-12-30
sudo systemctl start cash-mrk
```

CasaOS atau Docker:

```bash
sudo docker exec -i cash-mrk tar -C /data/backup/harian -xz < ~/cashflow-2026-12-30.tgz
sudo docker stop cash-mrk
sudo docker run --rm --volumes-from cash-mrk ghcr.io/nanangmrk/cash-mrk node src/pulihkan.ts 2026-12-30
sudo docker start cash-mrk
```

Di aaPanel, hentikan proyeknya dari panel, jalankan perintah Ubuntu dengan pengguna `www` sebagai ganti `cashmrk`, lalu nyalakan lagi.

**3. Cocokkan** saldo di Beranda. API key AI perlu diisi lagi di server baru, dan alamat di HP diganti lewat **Akun > Ganti alamat server**.

Isi sebelum dipulihkan selalu disimpan sebagai `sebelum-pulih-….db`. Kalau salah pilih tanggal, ulangi langkah 2 dengan nama berkas itu.

## Kalau ada masalah

| Yang terjadi | Yang dilakukan |
|---|---|
| HP tidak bisa menyambung | Buka `http://IP-SERVER:8080/api/health` di browser HP. Kalau tidak muncul, periksa WiFi, IP server, dan firewall. Jangan mengisi `localhost` di HP. |
| "Dari luar rumah harus pakai https://" | Lihat [Memakai dari luar rumah](#memakai-dari-luar-rumah). |
| "address already in use" atau "port is already allocated" | Port-nya sudah dipakai. Ganti `PORT` di `.env`, atau angka depan `"8080:3000"` di compose. |
| Domain menampilkan 502 | Aplikasinya belum menyala, atau port tujuannya bukan 8080. |
| Foto nota gagal terkirim lewat domain | Batas unggah di proxy terlalu kecil. Di nginx, isi `client_max_body_size 5m;` atau lebih. |
| Password di `.env` diganti, tetapi tidak berubah | Isian itu hanya dipakai saat belum ada akun. Ganti lewat **Akun > Ganti password**. |
| APK tidak mau dipasang di atas yang lama | Tanda tangannya berbeda. Sebelum menghapus aplikasi lama, pastikan tertulis "Tersinkron". |
| Nota lokal tidak terbaca | Pastikan pembaca notanya terpasang dan menyala (`cash-mrk-ocr`), dan RAM server cukup. Totalnya tetap bisa diisi sendiri. |

## Dibuat dengan

Node.js 24, Express 5, Prisma 7, SQLite, React 19, Vite 8, Tailwind 4, Capacitor 9, dan RapidOCR untuk pembaca nota lokal. Cara mengembangkan dan merilis ada di [docs/pengembangan.md](docs/pengembangan.md).

## Yang sudah dan belum dicoba

| Tempat | Keadaan |
|---|---|
| Ubuntu 24.04 (ARM), tanpa Docker | Dicoba dari kosong: pasang, menyala otomatis setelah restart, pembaca nota lokal, akun baru, dan pemulihan |
| Docker | Dipakai sehari-hari di Mac |
| aaPanel | Belum dicoba. Langkahnya disusun dari [dokumentasi resminya](https://www.aapanel.com/docs/Function/Node.html) |
| CasaOS 0.4.15 di Debian 12 (ARM) | Dicoba dari kosong lewat layarnya: tempel compose, pasang, admin pertama, restart, dan pemulihan |
| Unduh dan pulihkan backup | Sudah lewat browser, termasuk pindah server dan 406 foto. Dari aplikasi di HP belum dicoba |
| Windows, Debian, domain asli, Tailscale | Belum dicoba |

Gambar layar memakai data contoh.
