# Ragaku

> Cek kebiasaanta, lihat masa depanta

Ragaku adalah web simulasi dampak kebiasaan hidup terhadap risiko diabetes, penyakit jantung, darah tinggi, kesehatan mental, dan berat badan 10–20 tahun ke depan. Web ini dibuat untuk tugas mahasiswa kesehatan masyarakat dan dipakai langsung di masyarakat, baik diisi sendiri oleh warga maupun didampingi petugas.

## Struktur

```
index.html              semua layar (beranda, persetujuan, kuesioner, hasil)
assets/css/style.css    tampilan (mobile-first)
assets/js/skor.js       SEMUA rumus & angka yang bisa diubah (objek KONFIG)
assets/js/app.js        alur layar, grafik, simpan lokal, bagikan
assets/vendor/          Chart.js 4.4.7 (lokal, tidak perlu internet)
api/simpan.php          menerima data responden (JSON) → MySQL; tabel dibuat otomatis
dashboard/              dashboard mahasiswa (login, grafik, ekspor CSV)
.github/workflows/      deploy otomatis ke hosting
```

## Menjalankan

Buka `index.html` langsung di browser, atau jalankan server lokal:

```
php -S localhost:8000
```

## Mengubah rumus

Semua bobot dan batas ada di `KONFIG` di `assets/js/skor.js`. Bagian bertanda `[CEK]` masih nilai default dan menunggu konfirmasi mahasiswa kesmas.

- Diabetes: FINDRISC
- Jantung: Framingham non-lab (D'Agostino dkk., 2008), dengan tekanan sistolik pengganti
- Kesehatan mental: PHQ-4 (Kroenke dkk., 2009) + proyeksi kebiasaan
- Darah tinggi dan berat badan: skor edukatif

## Data

Setiap hasil disimpan anonim di HP (`localStorage`, kunci `sehatki_antrean`), lalu dikirim ke `api/simpan.php` saat ada internet. Kode responden dipakai sebagai kunci, jadi kiriman ganda tidak tercatat dua kali.

Dashboard: `https://sehatki.my.id/dashboard/`

## Deploy otomatis

Setiap push ke branch **`deploy`** menjalankan GitHub Actions: cek sintaks PHP → buat `api/config.php` dari Secrets → upload file yang berubah ke hosting via FTP.

```
git checkout deploy
git merge main
git push
```

Secrets yang dibutuhkan (Settings → Secrets and variables → Actions):

| Secret | Isi |
| --- | --- |
| `FTP_SERVER` | host FTP Rumahweb |
| `FTP_USERNAME` / `FTP_PASSWORD` | akun FTP yang mengarah ke folder web |
| `DB_HOST` | biasanya `localhost` |
| `DB_NAME` / `DB_USER` / `DB_PASS` | database MySQL dari cPanel |
| `ADMIN_USER` / `ADMIN_PASS` | login dashboard (password di-hash saat deploy) |

## Uji lokal

```
cp api/config.example.php api/config.php   # isi data database lokal
php -S localhost:8000
```
