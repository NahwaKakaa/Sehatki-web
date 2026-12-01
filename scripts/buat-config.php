<?php
// Dipanggil GitHub Actions: membuat api/config.php dari environment (GitHub Secrets).
$wajib = ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASS', 'ADMIN_USER', 'ADMIN_PASS'];
foreach ($wajib as $k) {
    if (getenv($k) === false || getenv($k) === '') { fwrite(STDERR, "Secret $k belum diisi\n"); exit(1); }
}
$cfg = [
    'db_host' => getenv('DB_HOST'),
    'db_name' => getenv('DB_NAME'),
    'db_user' => getenv('DB_USER'),
    'db_pass' => getenv('DB_PASS'),
    'admin_user' => getenv('ADMIN_USER'),
    'admin_pass_hash' => password_hash(getenv('ADMIN_PASS'), PASSWORD_DEFAULT),
];
file_put_contents(__DIR__ . '/../api/config.php', "<?php\nreturn " . var_export($cfg, true) . ";\n");
echo "api/config.php dibuat\n";
