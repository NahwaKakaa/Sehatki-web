<?php
// Salin menjadi config.php untuk uji lokal. Di hosting, config.php dibuat otomatis oleh GitHub Actions dari Secrets.
return [
    'db_host' => 'localhost',
    'db_name' => 'sehatki',
    'db_user' => 'sehatki',
    'db_pass' => 'ganti-password',
    'admin_user' => 'admin',
    // hasil password_hash('passwordmu', PASSWORD_DEFAULT)
    'admin_pass_hash' => '$2y$10$ganti.dengan.hash',
];
