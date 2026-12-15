<?php
declare(strict_types=1);
require __DIR__ . '/auth.php';
wajib_masuk();

$galat = null;
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $galat = ubah_password_admin(
        (string)($_POST['lama'] ?? ''),
        (string)($_POST['baru'] ?? ''),
        (string)($_POST['konfirmasi'] ?? ''),
        (string)($_POST['csrf'] ?? '')
    );
    if ($galat === null) {
        $_SESSION['flash'] = 'Password admin berhasil diubah.';
        header('Location: ./');
        exit;
    }
}
?>
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <link rel="icon" type="image/png" href="../assets/img/ki-ikon.png">
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;700;800&display=swap">
  <title>Ubah Password — Dashboard Ragaku</title>
  <link rel="stylesheet" href="dashboard.css?v=20261215d">
</head>
<body class="login">
  <form method="post" class="kotak-login">
    <h1>Ubah Password</h1>
    <p>Ganti password login dashboard admin</p>
    <?php if ($galat): ?><p class="galat"><?= e($galat) ?></p><?php endif; ?>
    <label>Password saat ini<input name="lama" type="password" autocomplete="current-password" required></label>
    <label>Password baru <small style="font-weight:500;color:var(--teks-2)">(minimal 6 karakter)</small><input name="baru" type="password" autocomplete="new-password" minlength="6" required></label>
    <label>Konfirmasi password baru<input name="konfirmasi" type="password" autocomplete="new-password" minlength="6" required></label>
    <input type="hidden" name="csrf" value="<?= e(token_csrf()) ?>">
    <button type="submit">Simpan password baru</button>
    <p style="margin:16px 0 0"><a href="./" style="text-decoration:none;font-weight:700">&larr; Kembali ke dashboard</a></p>
  </form>
</body>
</html>
