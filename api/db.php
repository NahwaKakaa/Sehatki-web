<?php
// Koneksi database + pembuatan tabel otomatis. Tidak diakses langsung (diblokir .htaccess).
declare(strict_types=1);
date_default_timezone_set('Asia/Makassar');

function sehatki_config(): array
{
    static $cfg = null;
    if ($cfg === null) {
        $file = __DIR__ . '/config.php';
        if (!is_file($file)) {
            http_response_code(500);
            exit('config.php belum ada. Lihat api/config.example.php.');
        }
        $cfg = require $file;
    }
    return $cfg;
}

function sehatki_db(): PDO
{
    static $pdo = null;
    if ($pdo !== null) return $pdo;
    $c = sehatki_config();
    $dsn = sprintf('mysql:host=%s;dbname=%s;charset=utf8mb4', $c['db_host'], $c['db_name']);
    $pdo = new PDO($dsn, $c['db_user'], $c['db_pass'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    $pdo->exec("SET time_zone = '+08:00'");
    sehatki_siapkan_tabel($pdo);
    return $pdo;
}

function sehatki_siapkan_tabel(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS responden (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        kode VARCHAR(20) NOT NULL UNIQUE,
        waktu_isi DATETIME NOT NULL,
        diterima TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        mode VARCHAR(10) NOT NULL,
        lokasi VARCHAR(60) NOT NULL DEFAULT '',
        usia TINYINT UNSIGNED NOT NULL,
        jk CHAR(1) NOT NULL,
        bb DECIMAL(5,1) NOT NULL,
        tb DECIMAL(5,1) NOT NULL,
        lp DECIMAL(5,1) NULL,
        c1 VARCHAR(8) NOT NULL, c2 TINYINT(1) NOT NULL, c3 VARCHAR(8) NOT NULL,
        c4 VARCHAR(8) NOT NULL, c5 VARCHAR(10) NOT NULL,
        d1 VARCHAR(10) NOT NULL, d2 TINYINT UNSIGNED NOT NULL, d3 VARCHAR(4) NOT NULL,
        d4 SMALLINT UNSIGNED NOT NULL, d5 TINYINT(1) NOT NULL, d6 TINYINT(1) NOT NULL,
        d7 VARCHAR(4) NOT NULL, d8 TINYINT UNSIGNED NOT NULL, d9 VARCHAR(4) NOT NULL,
        target_aktif VARCHAR(120) NOT NULL DEFAULT '',
        imt_kini DECIMAL(4,1) NOT NULL,
        diab_kini DECIMAL(4,1) NOT NULL,
        jantung_kini DECIMAL(4,1) NULL,
        ht_kini TINYINT NULL,
        usia_akhir TINYINT UNSIGNED NOT NULL,
        diab_tetap DECIMAL(4,1) NOT NULL, diab_baik DECIMAL(4,1) NOT NULL,
        jantung_tetap DECIMAL(4,1) NULL, jantung_baik DECIMAL(4,1) NULL,
        ht_tetap TINYINT NULL, ht_baik TINYINT NULL,
        imt_tetap DECIMAL(4,1) NOT NULL, imt_baik DECIMAL(4,1) NOT NULL,
        INDEX idx_lokasi (lokasi), INDEX idx_waktu (waktu_isi)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    // Migrasi: kolom coba-coba & tantangan (ditambahkan setelah versi pertama)
    if (!$pdo->query("SHOW COLUMNS FROM responden LIKE 'coba'")->fetch()) {
        $pdo->exec("ALTER TABLE responden ADD COLUMN coba VARCHAR(255) NOT NULL DEFAULT '', ADD COLUMN tantangan VARCHAR(120) NOT NULL DEFAULT ''");
    }
    // Migrasi: kolom kesehatan mental PHQ-4
    if (!$pdo->query("SHOW COLUMNS FROM responden LIKE 'mental_kini'")->fetch()) {
        $pdo->exec("ALTER TABLE responden
            ADD COLUMN m1 TINYINT UNSIGNED NULL DEFAULT NULL,
            ADD COLUMN m2 TINYINT UNSIGNED NULL DEFAULT NULL,
            ADD COLUMN m3 TINYINT UNSIGNED NULL DEFAULT NULL,
            ADD COLUMN m4 TINYINT UNSIGNED NULL DEFAULT NULL,
            ADD COLUMN mental_kini DECIMAL(4,1) NULL DEFAULT NULL,
            ADD COLUMN mental_tetap DECIMAL(4,1) NULL DEFAULT NULL,
            ADD COLUMN mental_baik DECIMAL(4,1) NULL DEFAULT NULL");
    }
    // Tabel pengaturan (mis. password admin yang diubah dari dashboard)
    $pdo->exec("CREATE TABLE IF NOT EXISTS pengaturan (
        kunci VARCHAR(40) PRIMARY KEY,
        nilai TEXT NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
}

/* Nama kebiasaan yang bisa diubah warga (coba-coba & tantangan) */
const NAMA_UBAH = [
    'rokok' => 'Berhenti/kurangi rokok', 'olahraga' => 'Olahraga', 'sayur' => 'Sayur + buah',
    'manis' => 'Minuman manis', 'asin' => 'Makanan asin/instan', 'tidur' => 'Tidur', 'berat' => 'Turunkan berat badan',
];

/* Kategori tiga tingkat untuk dashboard (selaras dengan assets/js/skor.js) */
function tingkat_diabetes(float $p): string { return $p <= 4 ? 'Rendah' : ($p <= 17 ? 'Sedang' : 'Tinggi'); }
function tingkat_jantung(?float $p): ?string { return $p === null ? null : ($p < 10 ? 'Rendah' : ($p <= 20 ? 'Sedang' : 'Tinggi')); }
function tingkat_ht(?int $s, string $c1): string { if ($c1 === 'ya') return 'Terdiagnosis'; return $s <= 3 ? 'Rendah' : ($s <= 6 ? 'Sedang' : 'Tinggi'); }
function tingkat_mental(?float $s): ?string { return $s === null ? null : ($s <= 2.49 ? 'Rendah' : ($s <= 5.49 ? 'Sedang' : 'Tinggi')); }
function tingkat_imt(float $i): string { return $i > 27 ? 'Tinggi' : (($i > 25 || $i < 18.5) ? 'Sedang' : 'Rendah'); }
