# Birrulabs Mail

Antarmuka web email multi-akun & Temp Mail bergaya **Apple Liquid Glass** berbahasa Indonesia penuh, dibangun sebagai **Docker Overlay** permanen di atas [`assast/outlookEmail`](https://github.com/assast/outlookEmail) (`v3.0.38`).

## Fitur Utama

- **Antarmuka Adaptif Liquid Glass (Mobile, Tablet & Desktop):** Mode *Daylight* & *Midnight*, navigasi *thumb-first* di ponsel, *squircle checkbox* & *pill toggle switch*, modal **Pengaturan Sistem** bertab, serta dukungan **PWA** (dapat dipasang ke *Home Screen*).
- **Bahasa Indonesia Penuh Tanpa *Flash* Mandarin:** Inisialisasi tema & translasi *pre-paint* untuk seluruh halaman utama, login, dan halaman berbagi email.
- **Manajemen Temp Mail Lengkap:**
  - **Domain Sendiri (Cloudflare Worker):** Masa aktif fleksibel (*default* 24 jam, kustom menit/hari, atau permanen) dengan pembersihan otomatis di VPS & Cloudflare D1.
  - **Temp-Mail.org (RapidAPI):** Dilengkapi proteksi kuota gratis \$0 (batas keras 80 req/24 jam + cache 7 hari).
  - **DuckMail & GPTMail:** Generator nama acak bergaya Indonesia.
  - **Lampiran Temp Mail:** Dukungan melihat & mengunduh lampiran MIME tunggal maupun arsip `.zip`.
- **REST API Developer Temp Mail Terisolasi (`/api/v1/tempmail/*`):** Token `Bearer brm_live_...` ter-hash SHA-256, terisolasi 100% dari akun utama Outlook/Gmail, mendukung *long-polling* `/wait` untuk ekstraksi kode OTP otomatis.
- **Pencarian Global Lintas Akun (`Ctrl+K`):** Indeks lokal cepat + mode **Pindai Live** paralel lintas akun Outlook, Gmail, dan Temp Mail lengkap dengan pil salin OTP 1-ketuk.
- **Dukungan Gmail / IMAP SMTP:** Kirim email baru dan balas pesan 1-ketuk langsung melalui SMTP TLS/SSL memakai *App Password*.
- **Tautan Berbagi Email Ramah AI Agent:** Mendukung masa berlaku kustom, kode akses opsional, SSR otomatis untuk pembaca non-JS, dan respons `?format=json` / `?wait=20`.
- **Pengerasan Keamanan Produksi:** Header keamanan HTTP (`HSTS`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`), penerusan IP nyata `CF-Connecting-IP`, penonaktifan `/api/external/*` lawas, dan penguncian *self-updater* bawaan.

## Struktur Repositori

```text
.
├── Dockerfile
├── docker-compose.yml
├── app.env.example
├── .gitignore
└── agy-patches/
    ├── docker-build/bake_image_patches.py
    ├── tempmail-org/15_routes_tempmail_org.py
    ├── tempmail-api/16_routes_tempmail_api.py
    ├── lang-id/lang-id.js
    └── mobile-ui/
        ├── mobile-ui.css
        └── mobile-ui.js
```

## Cara Deploy (Docker Compose)

1. *Clone* repositori ini ke server Anda:
   ```bash
   git clone https://github.com/haerubirru1717/birrulabs-mail.git
   cd birrulabs-mail
   ```
2. Buat file konfigurasi environment dari contoh:
   ```bash
   cp app.env.example app.env
   # Edit app.env dan isi SECRET_KEY dengan hasil: openssl rand -hex 32
   ```
3. *Build* dan jalankan container:
   ```bash
   docker compose up -d --build
   ```
4. Secara bawaan layanan mendengarkan di `127.0.0.1:5001` (siap diteruskan melalui Cloudflare Tunnel / Nginx / Caddy). Data persisten tersimpan di `./data/outlook_accounts.db`.

## Cara Menambahkan Domain Temp Mail (Cloudflare)

Birrulabs Mail mendukung satu atau banyak domain pribadi melalui **Cloudflare Email Routing + Cloudflare Temp Email Worker** (misalnya [`dreamhunter2333/cloudflare_temp_email`](https://github.com/dreamhunter2333/cloudflare_temp_email)).

### 1. Pengaturan di Cloudflare (Sekali per Domain Baru)
1. Pastikan domain baru sudah memakai DNS Cloudflare.
2. Buka dashboard Cloudflare untuk domain tersebut → **Email → Email Routing** → aktifkan Email Routing.
3. Pada bagian **Routing Rules → Catch-All Address**, ubah aksi menjadi **Send to a Worker** dan pilih Worker Cloudflare Temp Email Anda.
4. Tambahkan nama domain baru ke variabel `DOMAINS` pada konfigurasi Worker (`wrangler.toml` atau *Environment Variables* di Cloudflare Workers) lalu *deploy* ulang Worker.

### 2. Pengaturan di Web UI Birrulabs Mail
1. Buka **Setelan → Pengaturan Sistem → tab `Cloudflare`**.
2. Pilih salah satu:
   - **Menambah domain ke Worker yang sudah ada:** Klik **Edit** pada kanal Cloudflare yang aktif → tambahkan domain baru pada kolom **Daftar Domain Email** (pisahkan dengan koma, mis. `domainlama.com, domainbaru.com`) → klik **Simpan**.
   - **Menghubungkan Worker Cloudflare baru:** Isi **Nama Kanal**, **Domain Worker**, **Daftar Domain Email**, dan **Sandi Admin** (sesuai `ADMIN_PASSWORD` Worker) → aktifkan → klik **Simpan**.

Setelah tersimpan, domain baru otomatis muncul di menu **`+ Buat Baru` → Domain Sendiri**, filter domain pada tab **Temp Mail**, serta endpoint REST API `GET /api/v1/tempmail/domains`.

## Lisensi & Kredit

Proyek ini merupakan lapisan kustomisasi (*overlay*) di atas image dasar [`assast/outlookEmail`](https://github.com/assast/outlookEmail). Seluruh kredit inti *backend* Outlook/IMAP/Forwarding milik pengembang repositori asli.
