<?php
declare(strict_types=1);
require __DIR__ . '/../api/db.php';

session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/dashboard',
    'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
    'httponly' => true,
    'samesite' => 'Strict',
]);
session_name('sehatki_admin');
session_start();

header('X-Frame-Options: DENY');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

function token_csrf(): string
{
    if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(16));
    return $_SESSION['csrf'];
}

function sudah_masuk(): bool
{
    return !empty($_SESSION['admin']) && ($_SESSION['aktif'] ?? 0) > time() - 4 * 3600;
}

function admin_pass_hash(): string
{
    try {
        $st = sehatki_db()->prepare("SELECT nilai FROM pengaturan WHERE kunci = 'admin_pass_hash'");
        $st->execute();
        $v = $st->fetchColumn();
        if (is_string($v) && $v !== '') return $v;
    } catch (Throwable $e) {
        // fallback ke config.php bila tabel belum siap
    }
    $c = sehatki_config();
    return $c['admin_pass_hash'];
}

function coba_masuk(string $user, string $pass, string $csrf): ?string
{
    if (!hash_equals(token_csrf(), $csrf)) return 'Sesi kedaluwarsa, coba lagi.';
    $gagal = $_SESSION['gagal'] ?? 0;
    if ($gagal >= 5 && ($_SESSION['gagal_waktu'] ?? 0) > time() - 300) return 'Terlalu banyak percobaan. Tunggu 5 menit.';
    $c = sehatki_config();
    $ok = hash_equals($c['admin_user'], $user) && password_verify($pass, admin_pass_hash());
    if (!$ok) {
        sleep(1);
        $_SESSION['gagal'] = $gagal + 1;
        $_SESSION['gagal_waktu'] = time();
        return 'Nama pengguna atau password salah.';
    }
    session_regenerate_id(true);
    $_SESSION['admin'] = true;
    $_SESSION['aktif'] = time();
    unset($_SESSION['gagal'], $_SESSION['gagal_waktu']);
    return null;
}

function ubah_password_admin(string $lama, string $baru, string $konfirmasi, string $csrf): ?string
{
    if (!hash_equals(token_csrf(), $csrf)) return 'Sesi kedaluwarsa, silakan coba lagi.';
    if (!password_verify($lama, admin_pass_hash())) return 'Password saat ini salah.';
    if (strlen($baru) < 6) return 'Password baru minimal 6 karakter.';
    if ($baru !== $konfirmasi) return 'Konfirmasi password baru tidak cocok.';
    $hash = password_hash($baru, PASSWORD_DEFAULT);
    $st = sehatki_db()->prepare("INSERT INTO pengaturan (kunci, nilai) VALUES ('admin_pass_hash', :v) ON DUPLICATE KEY UPDATE nilai = VALUES(nilai)");
    $st->execute(['v' => $hash]);
    return null;
}

function wajib_masuk(): void
{
    if (!sudah_masuk()) { header('Location: ./'); exit; }
    $_SESSION['aktif'] = time();
}

function e($s): string { return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); }

/* Ambil baris sesuai filter GET: lokasi, dari, sampai */
function ambil_filter(): array
{
    $f = [
        'lokasi' => trim((string)($_GET['lokasi'] ?? '')),
        'dari' => preg_match('/^\d{4}-\d{2}-\d{2}$/', $_GET['dari'] ?? '') ? $_GET['dari'] : '',
        'sampai' => preg_match('/^\d{4}-\d{2}-\d{2}$/', $_GET['sampai'] ?? '') ? $_GET['sampai'] : '',
    ];
    return $f;
}

function kondisi_filter(array $f): array
{
    $w = []; $p = [];
    if ($f['lokasi'] === '__kosong__') { $w[] = "lokasi = ''"; }
    elseif ($f['lokasi'] !== '') { $w[] = 'lokasi = :lokasi'; $p['lokasi'] = $f['lokasi']; }
    if ($f['dari'] !== '') { $w[] = 'waktu_isi >= :dari'; $p['dari'] = $f['dari'] . ' 00:00:00'; }
    if ($f['sampai'] !== '') { $w[] = 'waktu_isi <= :sampai'; $p['sampai'] = $f['sampai'] . ' 23:59:59'; }
    return [$w ? ' WHERE ' . implode(' AND ', $w) : '', $p];
}

function ambil_baris(array $f): array
{
    [$where, $p] = kondisi_filter($f);
    $st = sehatki_db()->prepare('SELECT * FROM responden' . $where . ' ORDER BY waktu_isi DESC');
    $st->execute($p);
    return $st->fetchAll();
}

function hapus_responden(?string $kode, array $f): int
{
    $db = sehatki_db();
    if ($kode !== null) {
        $st = $db->prepare('DELETE FROM responden WHERE kode = :kode');
        $st->execute(['kode' => $kode]);
        return $st->rowCount();
    }
    [$where, $p] = kondisi_filter($f);
    $st = $db->prepare('DELETE FROM responden' . $where);
    $st->execute($p);
    return $st->rowCount();
}
