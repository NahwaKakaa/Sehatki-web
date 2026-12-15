<?php
declare(strict_types=1);
require __DIR__ . '/auth.php';

$galat = null;
if (!sudah_masuk() && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $galat = coba_masuk((string)($_POST['user'] ?? ''), (string)($_POST['pass'] ?? ''), (string)($_POST['csrf'] ?? ''));
    if ($galat === null) { header('Location: ./'); exit; }
}

if (!sudah_masuk()) { ?>
<!DOCTYPE html>
<html lang="id"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><link rel="icon" type="image/png" href="../assets/img/ki-ikon.png"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;700;800&display=swap"><title>Masuk — Dashboard Ragaku</title><link rel="stylesheet" href="dashboard.css?v=20261215c"></head>
<body class="login"><form method="post" class="kotak-login">
  <img class="logo-ki" src="../assets/img/ki-menyapa.webp" alt="Ki', maskot Ragaku"><h1>Ragaku</h1><p>Dashboard mahasiswa</p>
  <?php if ($galat): ?><p class="galat"><?= e($galat) ?></p><?php endif; ?>
  <label>Nama pengguna<input name="user" autocomplete="username" required></label>
  <label>Password<input name="pass" type="password" autocomplete="current-password" required></label>
  <input type="hidden" name="csrf" value="<?= e(token_csrf()) ?>">
  <button type="submit">Masuk</button>
</form></body></html>
<?php exit; }

$_SESSION['aktif'] = time();
$f = ambil_filter();
$qs = http_build_query(array_filter($f));

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $aksi = (string)($_POST['aksi'] ?? '');
    if (hash_equals(token_csrf(), (string)($_POST['csrf'] ?? ''))) {
        if ($aksi === 'hapus_satu') {
            $kode = (string)($_POST['kode'] ?? '');
            $jml = $kode !== '' ? hapus_responden($kode, $f) : 0;
            $_SESSION['flash'] = $jml > 0 ? "Data responden $kode berhasil dihapus." : 'Data tidak ditemukan.';
        } elseif ($aksi === 'hapus_semua') {
            $jml = hapus_responden(null, $f);
            $_SESSION['flash'] = "$jml data responden berhasil dihapus.";
        }
    } else {
        $_SESSION['flash'] = 'Sesi kedaluwarsa, silakan coba lagi.';
    }
    header('Location: ./' . ($qs ? '?' . $qs : ''));
    exit;
}

$flash = $_SESSION['flash'] ?? null;
unset($_SESSION['flash']);
$baris = ambil_baris($f);
$lokasiSemua = sehatki_db()->query("SELECT lokasi, COUNT(*) n FROM responden GROUP BY lokasi ORDER BY lokasi")->fetchAll();
$n = count($baris);

/* ---------- Agregasi ---------- */
$persen = fn(int $a, int $b) => $b ? round($a / $b * 100) : 0;
$rata = fn(array $xs) => count($xs) ? array_sum($xs) / count($xs) : null;

$tingkat = ['Diabetes' => [], 'Penyakit jantung' => [], 'Darah tinggi' => [], 'Kesehatan mental' => [], 'Berat badan' => []];
$urutTingkat = ['Rendah', 'Sedang', 'Tinggi', 'Terdiagnosis'];
foreach ($tingkat as $k => $_) $tingkat[$k] = array_fill_keys($urutTingkat, 0);
$nJantung = 0;

$kebiasaan = [
    'Merokok' => fn($r) => $r['d1'] === 'ya',
    'Olahraga < 150 menit/minggu' => fn($r) => (int)$r['d4'] < 150,
    'Sayur + buah ≤ 2 porsi/hari' => fn($r) => in_array($r['d7'], ['0', '1-2'], true),
    'Minuman manis ≥ 2 gelas/hari' => fn($r) => (int)$r['d8'] >= 2,
    'Asin/instan ≥ 2x/minggu' => fn($r) => $r['d9'] !== '0-1',
    'Tidur < 7 jam' => fn($r) => in_array($r['d3'], ['<5', '5-6'], true),
    'IMT > 25' => fn($r) => (float)$r['imt_kini'] > 25,
    'Belum pernah cek tensi' => fn($r) => $r['c1'] === 'belum',
    'Belum pernah cek gula darah' => fn($r) => $r['c3'] === 'belum',
];
$kelompok = ['18–29 th' => fn($r) => (int)$r['usia'] < 30, '30+ th' => fn($r) => (int)$r['usia'] >= 30];
$hitKeb = []; $nKel = array_fill_keys(array_keys($kelompok), 0);
foreach ($kebiasaan as $nama => $_) { $hitKeb[$nama] = ['semua' => 0] + array_fill_keys(array_keys($kelompok), 0); }

$usia = []; $laki = 0; $petugas = 0;
$ingin = array_fill_keys(array_keys(NAMA_UBAH), ['coba' => 0, 'tg' => 0]);
$proy = ['diab_tetap' => [], 'diab_baik' => [], 'jantung_tetap' => [], 'jantung_baik' => [], 'ht_tetap' => [], 'ht_baik' => [], 'mental_tetap' => [], 'mental_baik' => [], 'imt_tetap' => [], 'imt_baik' => []];

foreach ($baris as $r) {
    $usia[] = (int)$r['usia'];
    if ($r['jk'] === 'L') $laki++;
    if ($r['mode'] === 'petugas') $petugas++;
    $tingkat['Diabetes'][tingkat_diabetes((float)$r['diab_kini'])]++;
    if ($r['jantung_kini'] !== null) { $tingkat['Penyakit jantung'][tingkat_jantung((float)$r['jantung_kini'])]++; $nJantung++; }
    $tingkat['Darah tinggi'][tingkat_ht($r['ht_kini'] === null ? null : (int)$r['ht_kini'], $r['c1'])]++;
    if ($r['mental_kini'] !== null) $tingkat['Kesehatan mental'][tingkat_mental((float)$r['mental_kini'])]++;
    $tingkat['Berat badan'][tingkat_imt((float)$r['imt_kini'])]++;
    $kel = null;
    foreach ($kelompok as $kn => $fn) if ($fn($r)) { $kel = $kn; $nKel[$kn]++; }
    foreach ($kebiasaan as $nama => $fn) if ($fn($r)) { $hitKeb[$nama]['semua']++; $hitKeb[$nama][$kel]++; }
    foreach ($proy as $k => $_) if ($r[$k] !== null) $proy[$k][] = (float)$r[$k];
    foreach (array_filter(explode(',', (string)$r['target_aktif'])) as $id) if (isset($ingin[$id])) $ingin[$id]['coba']++;
    foreach (array_filter(explode(',', (string)($r['tantangan'] ?? ''))) as $id) if (isset($ingin[$id])) $ingin[$id]['tg']++;
}

// urutkan kebiasaan dari yang paling banyak
uasort($hitKeb, fn($a, $b) => $b['semua'] <=> $a['semua']);

$dataGrafik = [
    'tingkat' => array_map(fn($k, $v) => ['nama' => $k, 'nilai' => $v, 'total' => array_sum($v)], array_keys($tingkat), $tingkat),
    'urutTingkat' => $urutTingkat,
    'kebiasaan' => array_map(fn($k, $v) => [
        'nama' => $k, 'semua' => $persen($v['semua'], $n),
        'kel' => array_map(fn($kn) => $persen($v[$kn], $nKel[$kn]), array_keys($kelompok)),
    ], array_keys($hitKeb), $hitKeb),
    'ingin' => array_values(array_map(fn($k) => ['nama' => NAMA_UBAH[$k], 'coba' => $persen($ingin[$k]['coba'], $n), 'tg' => $persen($ingin[$k]['tg'], $n)],
        array_keys(array_filter($ingin, fn($x) => $x['coba'] + $x['tg'] > 0)))),
    'kelompok' => array_map(fn($kn) => $kn . ' (n=' . $nKel[$kn] . ')', array_keys($kelompok)),
];
$fmt = fn($x, $d = 1) => $x === null ? '–' : number_format($x, $d, ',', '.');
$pil = fn(?string $t) => $t === null ? '–' : '<span class="pil pil-' . strtolower($t) . '">' . e($t) . '</span>';
?>
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <link rel="icon" type="image/png" href="../assets/img/ki-ikon.png"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;700;800&display=swap">
  <title>Dashboard Ragaku</title>
  <link rel="stylesheet" href="dashboard.css?v=20261215d">
</head>
<body>
<header class="atas">
  <div class="merek"><img src="../assets/img/ki-ikon.png" alt=""><div><strong>Ragaku</strong><span>Dashboard mahasiswa</span></div></div>
  <nav><a href="../" target="_blank" rel="noopener">Buka web warga</a> <a href="password.php">Ubah password</a> <a href="keluar.php">Keluar</a></nav>
</header>
<main class="isi">

  <form class="filter" method="get">
    <label>Lokasi
      <select name="lokasi">
        <option value="">Semua lokasi</option>
        <?php foreach ($lokasiSemua as $l): ?>
          <?php $nilai = $l['lokasi'] !== '' ? $l['lokasi'] : '__kosong__'; ?>
          <option value="<?= e($nilai) ?>" <?= $f['lokasi'] === $nilai ? 'selected' : '' ?>><?= e($l['lokasi'] !== '' ? $l['lokasi'] : '(tanpa lokasi)') ?> (<?= (int)$l['n'] ?>)</option>
        <?php endforeach; ?>
      </select>
    </label>
    <label>Dari <input type="date" name="dari" value="<?= e($f['dari']) ?>"></label>
    <label>Sampai <input type="date" name="sampai" value="<?= e($f['sampai']) ?>"></label>
    <button type="submit">Terapkan</button>
    <a class="tombol-sek" href="./">Reset</a>
    <a class="tombol-utama" href="ekspor.php<?= $qs ? '?' . e($qs) : '' ?>">Ekspor Excel (CSV)</a>
  </form>

  <?php if ($flash): ?>
    <div class="flash"><?= e($flash) ?></div>
  <?php endif; ?>

  <?php if ($n === 0): ?>
    <div class="kartu kosong">Belum ada data responden<?= $qs ? ' untuk filter ini' : '' ?>.</div>
  <?php else: ?>

  <section class="angka-ringkas">
    <div class="kartu"><svg class="ik" aria-hidden="true"><use href="../assets/img/ikon.svg#i-keluarga"/></svg><span>Responden</span><strong><?= $n ?></strong></div>
    <div class="kartu"><svg class="ik" aria-hidden="true"><use href="../assets/img/ikon.svg#i-kalender"/></svg><span>Rata-rata usia</span><strong><?= $fmt($rata($usia)) ?> th</strong></div>
    <div class="kartu"><svg class="ik" aria-hidden="true"><use href="../assets/img/ikon.svg#i-user"/></svg><span>Laki-laki / perempuan</span><strong><?= $persen($laki, $n) ?>% / <?= 100 - $persen($laki, $n) ?>%</strong></div>
    <div class="kartu"><svg class="ik" aria-hidden="true"><use href="../assets/img/ikon.svg#i-perisai"/></svg><span>Didampingi petugas</span><strong><?= $persen($petugas, $n) ?>%</strong></div>
  </section>

  <div class="grid-2">
    <section class="kartu">
      <h2>Tingkat risiko saat ini</h2>
      <p class="ket">Persentase responden per tingkat. Jantung usia 30+ (n=<?= $nJantung ?>).</p>
      <div class="kanvas" style="height:260px"><canvas id="g-tingkat" role="img" aria-label="Sebaran tingkat risiko per penyakit"></canvas></div>
    </section>

    <section class="kartu">
      <h2>Rata-rata proyeksi: tetap vs diperbaiki</h2>
      <p class="ket">Di usia proyeksi terakhir (+20 tahun; jantung maks. usia 74).</p>
      <table class="tabel">
        <thead><tr><th>Ukuran</th><th class="kanan">Tetap</th><th class="kanan">Diperbaiki</th><th class="kanan">Selisih</th></tr></thead>
        <tbody>
          <?php foreach ([
              ['Risiko diabetes (%)', 'diab', 1], ['Risiko penyakit jantung (%)', 'jantung', 1],
              ['Skor darah tinggi (0–15)', 'ht', 1], ['Skor kesehatan mental (0–12)', 'mental', 1], ['IMT (kg/m²)', 'imt', 1]] as [$label, $k, $d]):
              $t = $rata($proy[$k . '_tetap']); $b = $rata($proy[$k . '_baik']); ?>
            <tr><td><?= $label ?></td><td class="kanan"><?= $fmt($t, $d) ?></td><td class="kanan"><?= $fmt($b, $d) ?></td>
                <td class="kanan turun"><?= $t === null ? '–' : '−' . $fmt($t - $b, $d) ?></td></tr>
          <?php endforeach; ?>
        </tbody>
      </table>
    </section>
  </div>

  <div class="grid-2">
    <section class="kartu">
      <h2>Kebiasaan yang perlu diperbaiki</h2>
      <p class="ket">Persentase responden per kelompok usia.</p>
      <div class="kanvas" style="height:<?= 60 + 42 * count($dataGrafik['kebiasaan']) ?>px"><canvas id="g-kebiasaan" role="img" aria-label="Persentase kebiasaan berisiko per kelompok usia"></canvas></div>
    </section>

    <?php if ($dataGrafik['ingin']): ?>
    <section class="kartu">
      <h2>Kebiasaan yang ingin diubah warga</h2>
      <p class="ket">Persentase responden di mode coba-coba dan tantangan 7 hari.</p>
      <div class="kanvas" style="height:<?= 60 + 42 * count($dataGrafik['ingin']) ?>px"><canvas id="g-ingin" role="img" aria-label="Kebiasaan yang paling ingin diubah warga"></canvas></div>
    </section>
    <?php endif; ?>
  </div>

  <section class="kartu">
    <div class="kepala-tabel">
      <div>
        <h2>20 responden terbaru</h2>
        <p class="ket" style="margin-bottom:0">Menampilkan maksimal 20 dari <?= $n ?> data<?= $qs ? ' sesuai filter' : '' ?>.</p>
      </div>
      <form method="post" onsubmit="return confirm('Yakin ingin menghapus <?= $qs ? $n . ' data sesuai filter ini' : 'SEMUA ' . $n . ' data responden' ?>? Tindakan ini tidak bisa dibatalkan.')">
        <input type="hidden" name="csrf" value="<?= e(token_csrf()) ?>">
        <input type="hidden" name="aksi" value="hapus_semua">
        <button type="submit" class="tombol-hapus-semua"><?= $qs ? 'Hapus data terfilter (' . $n . ')' : 'Hapus semua data (' . $n . ')' ?></button>
      </form>
    </div>
    <div class="gulir">
    <table class="tabel">
      <thead><tr><th>Kode</th><th>Waktu</th><th>Lokasi</th><th class="kanan">Usia</th><th>JK</th><th class="kanan">IMT</th><th>Diabetes</th><th>Jantung</th><th>Darah tinggi</th><th>Mental</th><th class="kanan">Aksi</th></tr></thead>
      <tbody>
      <?php foreach (array_slice($baris, 0, 20) as $r): ?>
        <tr>
          <td><?= e($r['kode']) ?></td><td><?= e(date('d/m H:i', strtotime($r['waktu_isi']))) ?></td><td><?= e($r['lokasi']) ?></td>
          <td class="kanan"><?= (int)$r['usia'] ?></td><td><?= e($r['jk']) ?></td><td class="kanan"><?= $fmt((float)$r['imt_kini']) ?></td>
          <td><?= $pil(tingkat_diabetes((float)$r['diab_kini'])) ?></td>
          <td><?= $pil($r['jantung_kini'] === null ? null : tingkat_jantung((float)$r['jantung_kini'])) ?></td>
          <td><?= $pil(tingkat_ht($r['ht_kini'] === null ? null : (int)$r['ht_kini'], $r['c1'])) ?></td>
          <td><?= $pil($r['mental_kini'] === null ? null : tingkat_mental((float)$r['mental_kini'])) ?></td>
          <td class="kanan">
            <form method="post" style="display:inline" onsubmit="return confirm('Hapus data <?= e($r['kode']) ?>?')">
              <input type="hidden" name="csrf" value="<?= e(token_csrf()) ?>">
              <input type="hidden" name="aksi" value="hapus_satu">
              <input type="hidden" name="kode" value="<?= e($r['kode']) ?>">
              <button type="submit" class="tombol-hapus">Hapus</button>
            </form>
          </td>
        </tr>
      <?php endforeach; ?>
      </tbody>
    </table>
    </div>
  </section>
  <?php endif; ?>
</main>
<script id="data-grafik" type="application/json"><?= json_encode($dataGrafik, JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_UNICODE) ?></script>
<script src="../assets/vendor/chart.umd.min.js"></script>
<script src="dashboard.js?v=20261215c"></script>
</body>
</html>
