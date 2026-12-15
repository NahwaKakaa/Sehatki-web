<?php
// Menerima antrean jawaban dari HP warga (array JSON), menyimpan tanpa duplikat (kunci: kode).
declare(strict_types=1);
require __DIR__ . '/db.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

function balas(int $kode, array $isi): void { http_response_code($kode); echo json_encode($isi); exit; }

if ($_SERVER['REQUEST_METHOD'] !== 'POST') balas(405, ['ok' => false, 'pesan' => 'Gunakan POST']);
$mentah = file_get_contents('php://input', false, null, 0, 300000);
$data = json_decode($mentah ?: '', true);
if (!is_array($data) || !array_is_list($data) || count($data) === 0 || count($data) > 100) {
    balas(400, ['ok' => false, 'pesan' => 'Format tidak valid']);
}

function pilih($v, array $boleh) { return in_array($v, $boleh, true) ? $v : null; }
function angka($v, float $min, float $max): ?float { return (is_int($v) || is_float($v)) && $v >= $min && $v <= $max ? (float)$v : null; }

function bersihkan(array $r): ?array
{
    $j = $r['jawaban'] ?? null;
    $t = $r['tetap'] ?? null; $b = $r['diperbaiki'] ?? null;
    if (!is_array($j) || !is_array($t) || !is_array($b) || count($t) < 1 || count($t) !== count($b)) return null;

    $kode = is_string($r['kode'] ?? null) && preg_match('/^SK-\d{6}-[A-Z0-9]{4}$/', $r['kode']) ? $r['kode'] : null;
    $waktu = is_string($r['waktu'] ?? null) ? strtotime($r['waktu']) : false;
    $v = [
        'kode' => $kode,
        'waktu_isi' => $waktu ? date('Y-m-d H:i:s', $waktu) : null,
        'mode' => pilih($r['mode'] ?? null, ['sendiri', 'petugas']),
        'lokasi' => mb_substr(trim(strip_tags((string)($r['lokasi'] ?? ''))), 0, 60),
        'usia' => angka($j['usia'] ?? null, 18, 69),
        'jk' => pilih($j['jk'] ?? null, ['L', 'P']),
        'bb' => angka($j['bb'] ?? null, 30, 200),
        'tb' => angka($j['tb'] ?? null, 120, 210),
        'lp' => ($j['lp'] ?? null) === null ? null : angka($j['lp'], 50, 160),
        'c1' => pilih($j['c1'] ?? null, ['ya', 'tidak', 'belum']),
        'c2' => is_bool($j['c2'] ?? null) ? (int)$j['c2'] : null,
        'c3' => pilih($j['c3'] ?? null, ['ya', 'tidak', 'belum']),
        'c4' => pilih($j['c4'] ?? null, ['tidak', 'jauh', 'dekat']),
        'c5' => pilih($j['c5'] ?? null, ['ya', 'tidak', 'tidaktahu']),
        'm1' => ($j['m1'] ?? null) === null ? null : (int)angka($j['m1'], 0, 3),
        'm2' => ($j['m2'] ?? null) === null ? null : (int)angka($j['m2'], 0, 3),
        'm3' => ($j['m3'] ?? null) === null ? null : (int)angka($j['m3'], 0, 3),
        'm4' => ($j['m4'] ?? null) === null ? null : (int)angka($j['m4'], 0, 3),
        'd1' => pilih($j['d1'] ?? null, ['tidak', 'berhenti', 'ya']),
        'd2' => angka($j['d2'] ?? null, 0, 40),
        'd3' => pilih($j['d3'] ?? null, ['<5', '5-6', '7-8', '>8']),
        'd4' => angka($j['d4'] ?? null, 0, 600),
        'd5' => is_bool($j['d5'] ?? null) ? (int)$j['d5'] : null,
        'd6' => is_bool($j['d6'] ?? null) ? (int)$j['d6'] : null,
        'd7' => pilih($j['d7'] ?? null, ['0', '1-2', '3-4', '5+']),
        'd8' => angka($j['d8'] ?? null, 0, 3),
        'd9' => pilih($j['d9'] ?? null, ['0-1', '2-4', '5+']),
    ];
    foreach ($v as $k => $x) if ($x === null && !in_array($k, ['lp', 'm1', 'm2', 'm3', 'm4'], true)) return null;

    $target = array_filter((array)($r['targetAktif'] ?? []), fn($x) => is_string($x) && preg_match('/^[a-z]{3,10}$/', $x));
    $v['target_aktif'] = implode(',', array_slice($target, 0, 10));
    $coba = [];
    foreach ((array)($r['coba'] ?? []) as $k => $x) {
        if (preg_match('/^[a-z]{3,10}$/', (string)$k) && (is_int($x) || is_float($x) || is_bool($x))) $coba[$k] = $x;
    }
    $v['coba'] = mb_substr(json_encode(array_slice($coba, 0, 10, true)), 0, 255);
    $tg = array_filter((array)($r['tantangan'] ?? []), fn($x) => is_string($x) && preg_match('/^[a-z]{3,10}$/', $x));
    $v['tantangan'] = implode(',', array_slice(array_values($tg), 0, 5));

    $a = $t[0]; $zt = $t[count($t) - 1]; $zb = $b[count($b) - 1];
    // titik jantung terakhir yang ada (model berlaku 30–74 th)
    $jt = null; $jb = null;
    for ($i = count($t) - 1; $i >= 0; $i--) {
        if (isset($t[$i]['jantung']) && $t[$i]['jantung'] !== null) { $jt = $t[$i]['jantung']; $jb = $b[$i]['jantung'] ?? null; break; }
    }
    $num = fn($x) => is_int($x) || is_float($x) ? (float)$x : null;
    $v += [
        'imt_kini' => $num($a['imt'] ?? null), 'diab_kini' => $num($a['diabetes'] ?? null),
        'jantung_kini' => $num($a['jantung'] ?? null), 'ht_kini' => isset($a['hipertensi']) ? (int)$a['hipertensi'] : null,
        'mental_kini' => $num($a['mental'] ?? null),
        'usia_akhir' => (int)($zt['usia'] ?? 0),
        'diab_tetap' => $num($zt['diabetes'] ?? null), 'diab_baik' => $num($zb['diabetes'] ?? null),
        'jantung_tetap' => $num($jt), 'jantung_baik' => $num($jb),
        'ht_tetap' => isset($zt['hipertensi']) ? (int)$zt['hipertensi'] : null,
        'ht_baik' => isset($zb['hipertensi']) ? (int)$zb['hipertensi'] : null,
        'mental_tetap' => $num($zt['mental'] ?? null), 'mental_baik' => $num($zb['mental'] ?? null),
        'imt_tetap' => $num($zt['imt'] ?? null), 'imt_baik' => $num($zb['imt'] ?? null),
    ];
    foreach (['imt_kini', 'diab_kini', 'diab_tetap', 'diab_baik', 'imt_tetap', 'imt_baik'] as $k) if ($v[$k] === null) return null;
    return $v;
}

try {
    $db = sehatki_db();
    $kolom = null; $stmt = null; $diterima = []; $ditolak = 0;
    foreach ($data as $r) {
        $v = is_array($r) ? bersihkan($r) : null;
        if ($v === null) { $ditolak++; continue; }
        if ($stmt === null) {
            $kolom = array_keys($v);
            $ubah = implode(', ', array_map(fn($k) => "$k = VALUES($k)", array_diff($kolom, ['kode'])));
            $stmt = $db->prepare('INSERT INTO responden (' . implode(', ', $kolom) . ') VALUES (:' . implode(', :', $kolom) . ') ON DUPLICATE KEY UPDATE ' . $ubah);
        }
        $stmt->execute($v);
        $diterima[] = $v['kode'];
    }
    balas(200, ['ok' => true, 'diterima' => $diterima, 'ditolak' => $ditolak]);
} catch (Throwable $e) {
    error_log('Sehatki simpan: ' . $e->getMessage());
    balas(500, ['ok' => false, 'pesan' => 'Gagal menyimpan']);
}
