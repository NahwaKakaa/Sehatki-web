# Sehatki'

> Cek kebiasaanta, lihat masa depanta

Sehatki' adalah web simulasi dampak kebiasaan hidup terhadap risiko diabetes, penyakit jantung, darah tinggi, dan berat badan 10–20 tahun ke depan. Web ini dibuat untuk tugas mahasiswa kesehatan masyarakat dan dipakai langsung di masyarakat, baik diisi sendiri oleh warga maupun didampingi petugas.

## Struktur

```
index.html              semua layar (beranda, persetujuan, kuesioner, hasil)
assets/css/style.css    tampilan (mobile-first)
assets/js/skor.js       SEMUA rumus & angka yang bisa diubah (objek KONFIG)
assets/js/app.js        alur layar, grafik, simpan lokal, bagikan
assets/vendor/          Chart.js 4.4.7 (lokal, tidak perlu internet)
api/                    backend PHP (tahap 3)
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
- Darah tinggi dan berat badan: skor edukatif

## Data

Setiap hasil disimpan anonim di `localStorage` (kunci `sehatki_antrean`). Setelah tahap 3, isi `APP.apiUrl` di `app.js` supaya antrean dikirim ke server saat online.
