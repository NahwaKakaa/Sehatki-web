<?php
declare(strict_types=1);
require __DIR__ . '/auth.php';
wajib_masuk();

$baris = ambil_baris(ambil_filter());
$nama = 'ragaku-responden-' . date('Ymd-Hi') . '.csv';
header('Content-Type: text/csv; charset=utf-8');
header('Content-Disposition: attachment; filename="' . $nama . '"');

$kolom = [
    'kode' => 'Kode', 'waktu_isi' => 'Waktu isi', 'mode' => 'Mode', 'lokasi' => 'Lokasi',
    'usia' => 'Usia', 'jk' => 'Jenis kelamin', 'bb' => 'Berat (kg)', 'tb' => 'Tinggi (cm)', 'lp' => 'Lingkar pinggang (cm)',
    'c1' => 'C1 Pernah darah tinggi', 'c2' => 'C2 Obat darah tinggi', 'c3' => 'C3 Pernah gula darah tinggi',
    'c4' => 'C4 Keluarga diabetes', 'c5' => 'C5 Keluarga darah tinggi',
    'm1' => 'M1 Gugup/cemas', 'm2' => 'M2 Sulit kendalikan khawatir', 'm3' => 'M3 Murung/sedih', 'm4' => 'M4 Kurang bersemangat',
    'd1' => 'D1 Merokok', 'd2' => 'D2 Batang/hari', 'd3' => 'D3 Tidur (jam)', 'd4' => 'D4 Olahraga (menit/minggu)',
    'd5' => 'D5 Aktif 30 menit/hari', 'd6' => 'D6 Sayur/buah tiap hari', 'd7' => 'D7 Porsi sayur+buah/hari',
    'd8' => 'D8 Minuman manis (gelas/hari)', 'd9' => 'D9 Asin/instan per minggu',
    'imt_kini' => 'IMT sekarang', 'diab_kini' => 'Risiko diabetes sekarang (%)', 'jantung_kini' => 'Risiko jantung sekarang (%)',
    'ht_kini' => 'Skor darah tinggi sekarang', 'mental_kini' => 'Skor kesehatan mental sekarang', 'usia_akhir' => 'Usia proyeksi',
    'diab_tetap' => 'Diabetes proyeksi tetap (%)', 'diab_baik' => 'Diabetes proyeksi diperbaiki (%)',
    'jantung_tetap' => 'Jantung proyeksi tetap (%)', 'jantung_baik' => 'Jantung proyeksi diperbaiki (%)',
    'ht_tetap' => 'Skor darah tinggi proyeksi tetap', 'ht_baik' => 'Skor darah tinggi proyeksi diperbaiki',
    'mental_tetap' => 'Skor mental proyeksi tetap', 'mental_baik' => 'Skor mental proyeksi diperbaiki',
    'imt_tetap' => 'IMT proyeksi tetap', 'imt_baik' => 'IMT proyeksi diperbaiki',
    'target_aktif' => 'Kebiasaan yang diubah di coba-coba',
    'coba' => 'Pengaturan coba-coba (JSON)',
    'tantangan' => 'Tantangan 7 hari dipilih',
];

$out = fopen('php://output', 'w');
fwrite($out, "\xEF\xBB\xBF"); // BOM supaya Excel membaca UTF-8
fputcsv($out, array_values($kolom), ';');
foreach ($baris as $r) {
    $isi = [];
    foreach (array_keys($kolom) as $k) {
        $v = $r[$k];
        if (in_array($k, ['c2', 'd5', 'd6'], true)) $v = $v ? 'ya' : 'tidak';
        elseif (in_array($k, ['d3', 'd7', 'd9'], true)) $v = str_replace('-', '–', (string)$v); // cegah Excel membaca "1-2" sebagai tanggal
        elseif (is_string($v) && is_numeric($v) && str_contains($v, '.')) $v = str_replace('.', ',', rtrim(rtrim($v, '0'), '.'));
        $isi[] = $v;
    }
    fputcsv($out, $isi, ';');
}
fclose($out);
