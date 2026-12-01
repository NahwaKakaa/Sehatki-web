/* Sehatki' — logika tampilan */
(function () {
  'use strict';

  var APP = {
    // Alamat API penyimpan data (tidak dipakai saat file dibuka langsung tanpa server)
    apiUrl: /^https?:$/.test(location.protocol) ? 'api/simpan.php' : null,
    kunciAntrean: 'sehatki_antrean',
    warnaTetap: '#c2410c',
    warnaBaik: '#2563eb'
  };

  var S = window.SkorSehatki;
  var state = { mode: null, lokasi: '', pilihan: {}, jawaban: null, kode: null, targetAktif: null, hasil: null, grafik: [] };

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var angka = function (n, d) { return Number(n).toLocaleString('id-ID', { maximumFractionDigits: d == null ? 1 : d }); };

  /* ---------- Navigasi ---------- */
  function tampilkan(nama) {
    $$('.layar').forEach(function (l) { l.classList.toggle('aktif', l.dataset.layar === nama); });
    window.scrollTo(0, 0);
    if (nama === 'beranda' || nama === 'persetujuan') perbaruiStatus();
  }
  $$('[data-ke]').forEach(function (b) { b.addEventListener('click', function () { tampilkan(b.dataset.ke); }); });

  /* ---------- Tombol pilihan ---------- */
  $$('.pilihan').forEach(function (grup) {
    var nama = grup.dataset.nama;
    grup.setAttribute('role', 'group');
    $$('button', grup).forEach(function (btn) {
      btn.setAttribute('aria-pressed', 'false');
      btn.addEventListener('click', function () {
        $$('button', grup).forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
        btn.setAttribute('aria-pressed', 'true');
        state.pilihan[nama] = btn.dataset.nilai;
        var kartu = grup.closest('.kartu');
        if (kartu) kartu.classList.remove('kosong');
        if (nama === 'mode') { state.mode = btn.dataset.nilai; $('#btn-mulai').disabled = false; }
        if (nama === 'd1') $('#blok-d2').hidden = btn.dataset.nilai !== 'ya';
      });
    });
  });

  /* ---------- Beranda & persetujuan ---------- */
  $('#btn-mulai').addEventListener('click', function () {
    $('#blok-lokasi').hidden = state.mode !== 'petugas';
    tampilkan('persetujuan');
  });
  $('#cek-setuju').addEventListener('change', function (e) { $('#btn-setuju').disabled = !e.target.checked; });
  $('#btn-setuju').addEventListener('click', function () {
    state.lokasi = $('#lokasi').value.trim();
    tampilkan('profil');
  });

  /* ---------- Slider ---------- */
  $('#d2').addEventListener('input', function (e) { $('#out-d2').textContent = e.target.value; });
  function perbaruiD4() {
    var v = +$('#d4').value, ket = $('#ket-d4');
    $('#out-d4').textContent = v + ' menit';
    if (v < 150) { ket.textContent = 'Kurang'; ket.className = 'ket w-oranye'; }
    else if (v < 300) { ket.textContent = 'Cukup'; ket.className = 'ket w-hijau'; }
    else { ket.textContent = 'Sangat baik'; ket.className = 'ket w-hijau'; }
  }
  $('#d4').addEventListener('input', perbaruiD4);
  perbaruiD4();

  $('#lp-tidak-tahu').addEventListener('change', function (e) {
    $('#lp').disabled = e.target.checked;
    if (e.target.checked) $('#lp').value = '';
  });

  /* ---------- Validasi tiap layar ---------- */
  function wajibPilih(nama) {
    var ok = !!state.pilihan[nama];
    var kartu = $('.pilihan[data-nama="' + nama + '"]').closest('.kartu');
    kartu.classList.toggle('kosong', !ok);
    return ok;
  }
  function galat(nama, tampil) { $('[data-galat="' + nama + '"]').classList.toggle('tampil', tampil); }
  function gulirKeMasalah(layar) {
    var el = $('.kosong, .galat.tampil', $('[data-layar="' + layar + '"]'));
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  var validasi = {
    profil: function () {
      var ok = true, usia = +$('#usia').value, bb = +$('#bb').value, tb = +$('#tb').value;
      var usiaOk = Number.isInteger(usia) && usia >= 18 && usia <= 69;
      galat('usia', !usiaOk); ok = ok && usiaOk;
      var bbtbOk = bb >= 30 && bb <= 200 && tb >= 120 && tb <= 210;
      galat('bbtb', !bbtbOk); ok = ok && bbtbOk;
      ok = wajibPilih('jk') && ok;
      return ok;
    },
    riwayat: function () {
      return ['c1', 'c2', 'c3', 'c4', 'c5'].map(wajibPilih).every(Boolean);
    },
    kebiasaan: function () {
      return ['d1', 'd3', 'd5', 'd6', 'd7', 'd8', 'd9'].map(wajibPilih).every(Boolean);
    }
  };
  var berikut = { profil: 'riwayat', riwayat: 'kebiasaan', kebiasaan: 'hasil' };

  $$('[data-lanjut]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var layar = btn.dataset.lanjut;
      if (!validasi[layar]()) { gulirKeMasalah(layar); return; }
      tampilkan(berikut[layar]);
      // grafik digambar setelah layar hasil tampil supaya ukurannya benar
      if (berikut[layar] === 'hasil') { kumpulkanJawaban(); state.targetAktif = null; renderHasil(true); }
    });
  });

  /* ---------- Kumpulkan jawaban ---------- */
  function kumpulkanJawaban() {
    var p = state.pilihan, lp = $('#lp').value;
    state.jawaban = {
      usia: +$('#usia').value, jk: p.jk, bb: +$('#bb').value, tb: +$('#tb').value,
      lp: ($('#lp-tidak-tahu').checked || lp === '') ? null : +lp,
      c1: p.c1, c2: p.c2 === 'ya', c3: p.c3, c4: p.c4, c5: p.c5,
      d1: p.d1, d2: p.d1 === 'ya' ? +$('#d2').value : 0, d3: p.d3, d4: +$('#d4').value,
      d5: p.d5 === 'ya', d6: p.d6 === 'ya', d7: p.d7, d8: +p.d8, d9: p.d9
    };
    if (!state.kode) state.kode = buatKode();
  }

  function buatKode() {
    var d = new Date(), pad = function (n) { return String(n).padStart(2, '0'); };
    return 'SK-' + String(d.getFullYear()).slice(2) + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' +
      Math.random().toString(36).slice(2, 6).toUpperCase();
  }

  /* ---------- Hasil ---------- */
  var labelPenyakit = { diabetes: 'Diabetes', jantung: 'Penyakit jantung', hipertensi: 'Darah tinggi', imt: 'Berat badan' };

  function renderHasil(simpanBaru) {
    var j = state.jawaban;
    var h = S.hitung(j, state.targetAktif);
    state.hasil = h;
    if (state.targetAktif === null) state.targetAktif = h.targetAktif.slice();

    $('#kode').textContent = state.kode;
    var awal = h.tetap[0], akhir = h.tetap[h.tetap.length - 1];
    $('#ringkas').innerHTML =
      '<div><div class="sub">IMT sekarang</div><div class="angka">' + angka(h.imtSekarang) + '</div></div>' +
      '<span class="lencana w-' + awal.warnaImt + '">' + awal.kategoriImt + '</span>' +
      '<div style="text-align:right"><div class="sub">Proyeksi</div><strong>Usia ' + awal.usia + ' → ' + akhir.usia + '</strong></div>';

    renderKi(h);
    renderChip(h);
    renderGrafik(h);
    renderDampak(h);
    renderSaran(h);
    $('#btn-baru').textContent = state.mode === 'petugas' ? 'Responden berikutnya' : 'Ulangi dari awal';
    simpanRekaman(simpanBaru);
  }

  /* Ki' menyesuaikan ekspresi dengan tingkat risiko di akhir proyeksi (kebiasaan tetap) */
  function tingkatKi(h) {
    var a = h.tetap[h.tetap.length - 1];
    var w = [a.diabetes.warna, a.warnaImt];
    var ij = idxJantung(h.tetap);
    if (ij !== -1) w.push(h.tetap[ij].jantung.warna);
    if (!a.hipertensi.terdiagnosis) w.push(a.hipertensi.warna);
    if (w.indexOf('merah') !== -1 || w.indexOf('oranye') !== -1) return 'tinggi';
    if (w.indexOf('kuning') !== -1) return 'sedang';
    return 'rendah';
  }
  var KI = {
    tinggi: { img: 'ki-cemas', pesan: 'Wah, risikomu cukup tinggi kalau kebiasaan tetap.', sub: 'Tapi tenang, masih bisa diperbaiki. Ayo mi, mulai dari satu kebiasaan dulu!' },
    sedang: { img: 'ki-jempol', pesan: 'Sudah lumayan, tinggal sedikit lagi!', sub: 'Lihat perubahan kecil yang paling berdampak di bawah.' },
    rendah: { img: 'ki-rayakan', pesan: 'Mantap! Kebiasaanta sudah bagus.', sub: 'Pertahankan, dan tetap cek kesehatan rutin, nah.' }
  };
  function renderKi(h) {
    var k = KI[tingkatKi(h)];
    $('#ki-hasil').innerHTML = '<img src="assets/img/' + k.img + '.webp" alt="Ki\', maskot Sehatki\'" width="112" height="112">' +
      '<div><div class="pesan-ki">' + k.pesan + '</div><div class="sub-ki">' + k.sub + '</div></div>';
  }

  function renderChip(h) {
    var blok = $('#blok-target');
    if (!h.targetRelevan.length) {
      blok.innerHTML = '<p class="label">Kebiasaanmu sudah bagus</p><p class="bantu" style="margin:0">Tidak ada kebiasaan utama yang perlu diperbaiki, jadi kedua garis sama. Pertahankan!</p>';
      return;
    }
    blok.innerHTML = '<p class="label">Perbaikan yang dihitung</p><p class="bantu">Matikan yang terasa belum sanggup. Grafik langsung berubah.</p><div class="chip-daftar"></div>';
    var wadah = $('.chip-daftar', blok);
    h.targetRelevan.forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'chip'; b.textContent = t.label;
      b.setAttribute('aria-pressed', state.targetAktif.indexOf(t.id) !== -1 ? 'true' : 'false');
      b.addEventListener('click', function () {
        var i = state.targetAktif.indexOf(t.id);
        if (i === -1) state.targetAktif.push(t.id); else state.targetAktif.splice(i, 1);
        renderHasil(false);
      });
      wadah.appendChild(b);
    });
  }

  // indeks titik terakhir yang punya nilai jantung (Framingham hanya 30–74 th)
  function idxJantung(titik) {
    for (var i = titik.length - 1; i >= 0; i--) if (titik[i].jantung) return i;
    return -1;
  }

  function labelX(titik) {
    return titik.map(function (t) { return t.tahun === 0 ? ['Sekarang', '(' + t.usia + ' th)'] : ['+' + t.tahun + ' tahun', '(' + t.usia + ' th)']; });
  }

  // Plugin kecil: tulis nilai di dekat titik
  var labelTitik = {
    id: 'labelTitik',
    afterDatasetsDraw: function (chart, args, opt) {
      var ctx = chart.ctx;
      chart.data.datasets.forEach(function (ds, i) {
        var meta = chart.getDatasetMeta(i);
        meta.data.forEach(function (pt, k) {
          var v = ds.data[k];
          if (v == null) return;
          ctx.save();
          ctx.font = '700 12px system-ui, sans-serif';
          ctx.fillStyle = ds.borderColor;
          ctx.textAlign = 'center';
          var lain = chart.data.datasets[i === 0 ? 1 : 0].data[k];
          if (i === 1 && lain != null && Math.abs(lain - v) < 1e-9) { ctx.restore(); return; } // nilai sama: cukup satu label
          // garis yang lebih tinggi labelnya di atas, yang lebih rendah di bawah
          var atas = lain == null ? true : (i === 0 ? v >= lain : v > lain);
          if (!atas && pt.y + 20 > chart.chartArea.bottom - 2) atas = true; // jangan menabrak sumbu bawah
          ctx.fillText(opt.format(v), pt.x, atas ? pt.y - 10 : pt.y + 20);
          ctx.restore();
        });
      });
    }
  };

  function buatGrafik(kanvas, titikTetap, titikBaik, ambil, opsi) {
    return new Chart(kanvas, {
      type: 'line',
      data: {
        labels: labelX(titikTetap),
        datasets: [
          { label: 'Kalau kebiasaan tetap', data: titikTetap.map(ambil), borderColor: APP.warnaTetap, backgroundColor: APP.warnaTetap,
            borderDash: [6, 4], borderWidth: 3, pointRadius: 5, pointStyle: 'rectRot', tension: 0.25, spanGaps: false },
          { label: 'Kalau kebiasaan diperbaiki', data: titikBaik.map(ambil), borderColor: APP.warnaBaik, backgroundColor: APP.warnaBaik,
            borderWidth: 3, pointRadius: 5, tension: 0.25, spanGaps: false }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false, animation: false,
        layout: { padding: { top: 18, bottom: 6, left: 4, right: 16 } },
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': ' + opsi.format(c.parsed.y); } } },
          labelTitik: { format: opsi.format }
        },
        scales: {
          y: { min: opsi.min, max: opsi.max, ticks: { callback: function (v) { return opsi.tick ? opsi.tick(v) : v; }, maxTicksLimit: 5 },
               title: { display: true, text: opsi.judulY, font: { size: 11 } }, grid: { color: '#eef0ee' } },
          x: { grid: { display: false }, ticks: { font: { size: 11 } } }
        }
      },
      plugins: [labelTitik]
    });
  }

  function kotakBanding(judul, a, b) {
    return '<div class="banding">' +
      '<div class="w-' + a.warna + '"><span>Tetap, ' + judul + '</span><strong>' + a.nilai + '</strong>' + a.kat + '</div>' +
      '<div class="w-' + b.warna + '"><span>Diperbaiki, ' + judul + '</span><strong>' + b.nilai + '</strong>' + b.kat + '</div></div>';
  }

  function renderGrafik(h) {
    state.grafik.forEach(function (g) { g.destroy(); });
    state.grafik = [];
    var wadah = $('#grafik-daftar');
    wadah.innerHTML = '';
    var T = h.tetap, B = h.diperbaiki, n = T.length - 1, uA = T[n].usia;
    var pct = function (v) { return angka(v) + '%'; };

    function kartu(id, judul, lencana, kalimat, isiBawah, tanpaGrafik) {
      var el = document.createElement('div');
      el.className = 'kartu grafik-kartu';
      el.innerHTML = '<h3>' + judul + lencana + '</h3><p class="kalimat">' + kalimat + '</p>' +
        (tanpaGrafik ? '' : '<div class="kanvas"><canvas id="g-' + id + '" role="img"></canvas></div>') + isiBawah;
      wadah.appendChild(el);
      return el;
    }
    function lencana(warna, teks) { return '<span class="lencana w-' + warna + '">Sekarang: ' + teks + '</span>'; }

    // Diabetes
    var dT = T[n].diabetes, dB = B[n].diabetes;
    kartu('diabetes', 'Diabetes', lencana(T[0].diabetes.warna, T[0].diabetes.kategori),
      'Di usia ' + uA + ', sekitar <strong>' + dT.persen + ' dari 100 orang</strong> dengan kebiasaan sepertimu terkena diabetes dalam 10 tahun. Kalau diperbaiki: <strong>' + dB.persen + ' dari 100</strong>.',
      kotakBanding('usia ' + uA, { warna: dT.warna, nilai: dT.persen + '%', kat: dT.kategori }, { warna: dB.warna, nilai: dB.persen + '%', kat: dB.kategori }));
    var g1 = $('#g-diabetes');
    g1.setAttribute('aria-label', 'Risiko diabetes: kebiasaan tetap ' + T.map(function (t) { return t.diabetes.persen + '%'; }).join(', ') + '; diperbaiki ' + B.map(function (t) { return t.diabetes.persen + '%'; }).join(', '));
    state.grafik.push(buatGrafik(g1, T, B, function (t) { return t.diabetes.persen; }, { min: 0, max: 55, format: pct, tick: pct, judulY: 'Risiko 10 tahun' }));

    // Jantung
    var ij = idxJantung(T);
    if (ij === -1) {
      kartu('jantung', 'Penyakit jantung', '', '', '<p class="bantu" style="margin:0">Model risiko jantung hanya berlaku untuk usia 30–74 tahun.</p>', true);
    } else {
      var jT = T[ij].jantung, jB = B[ij].jantung, uJ = T[ij].usia;
      var catatan = '';
      if (!T[0].jantung) catatan = '<p class="bantu" style="margin:8px 0 0">Risiko jantung baru bisa dihitung mulai usia 30, jadi titik "sekarang" tidak ditampilkan.</p>';
      else if (ij < n) catatan = '<p class="bantu" style="margin:8px 0 0">Model ini hanya berlaku sampai usia 74, jadi titik setelahnya tidak ditampilkan.</p>';
      kartu('jantung', 'Penyakit jantung', T[0].jantung ? lencana(T[0].jantung.warna, angka(T[0].jantung.persen) + '%') : '',
        'Di usia ' + uJ + ', risiko serangan jantung atau stroke dalam 10 tahun sekitar <strong>' + pct(jT.persen) + '</strong>. Kalau diperbaiki: <strong>' + pct(jB.persen) + '</strong>.',
        kotakBanding('usia ' + uJ, { warna: jT.warna, nilai: pct(jT.persen), kat: jT.kategori }, { warna: jB.warna, nilai: pct(jB.persen), kat: jB.kategori }) + catatan);
      var maxJ = Math.max(10, Math.ceil(Math.max(jT.persen, jB.persen) / 5) * 5 + 5);
      var g2 = $('#g-jantung');
      g2.setAttribute('aria-label', 'Risiko penyakit jantung di usia ' + uJ + ': tetap ' + pct(jT.persen) + ', diperbaiki ' + pct(jB.persen));
      state.grafik.push(buatGrafik(g2, T, B, function (t) { return t.jantung ? t.jantung.persen : null; }, { min: 0, max: maxJ, format: pct, tick: pct, judulY: 'Risiko 10 tahun' }));
    }

    // Hipertensi
    if (T[0].hipertensi.terdiagnosis) {
      kartu('hipertensi', 'Darah tinggi', '', '',
        '<div class="info-khusus">Kamu sudah pernah dinyatakan darah tinggi. Yang terpenting sekarang: rutin cek tensi dan kontrol ke puskesmas, serta minum obat sesuai anjuran.</div>', true);
    } else {
      var hT = T[n].hipertensi, hB = B[n].hipertensi;
      kartu('hipertensi', 'Darah tinggi', lencana(T[0].hipertensi.warna, T[0].hipertensi.kategori),
        'Skor faktor risiko darah tinggi di usia ' + uA + ': <strong>' + hT.skor + ' dari 15 (' + hT.kategori.toLowerCase() + ')</strong>. Kalau diperbaiki: <strong>' + hB.skor + ' (' + hB.kategori.toLowerCase() + ')</strong>.',
        kotakBanding('usia ' + uA, { warna: hT.warna, nilai: hT.skor + '/15', kat: hT.kategori }, { warna: hB.warna, nilai: hB.skor + '/15', kat: hB.kategori }));
      var g3 = $('#g-hipertensi');
      g3.setAttribute('aria-label', 'Skor darah tinggi di usia ' + uA + ': tetap ' + hT.skor + ', diperbaiki ' + hB.skor + ' dari 15');
      state.grafik.push(buatGrafik(g3, T, B, function (t) { return t.hipertensi.skor; }, { min: 0, max: 15, format: function (v) { return String(v); }, judulY: 'Skor (0–15)' }));
    }

    // Berat badan
    var iT = T[n], iB = B[n];
    kartu('imt', 'Berat badan', lencana(T[0].warnaImt, T[0].kategoriImt),
      'Di usia ' + uA + ', berat badanmu diperkirakan <strong>' + angka(iT.bb) + ' kg</strong> (IMT ' + angka(iT.imt) + '). Kalau diperbaiki: <strong>' + angka(iB.bb) + ' kg</strong> (IMT ' + angka(iB.imt) + ').',
      kotakBanding('usia ' + uA, { warna: iT.warnaImt, nilai: 'IMT ' + angka(iT.imt), kat: iT.kategoriImt }, { warna: iB.warnaImt, nilai: 'IMT ' + angka(iB.imt), kat: iB.kategoriImt }) +
      '<p class="bantu" style="margin:8px 0 0">IMT normal 18,5–25 (Kemenkes). Di atas 27 termasuk obesitas.</p>');
    var semua = T.concat(B).map(function (t) { return t.imt; });
    var g4 = $('#g-imt');
    g4.setAttribute('aria-label', 'IMT di usia ' + uA + ': tetap ' + angka(iT.imt) + ', diperbaiki ' + angka(iB.imt));
    state.grafik.push(buatGrafik(g4, T, B, function (t) { return t.imt; }, {
      min: Math.max(10, Math.floor(Math.min.apply(null, semua) - 3)), max: Math.ceil(Math.max.apply(null, semua) + 3),
      format: function (v) { return angka(v); }, judulY: 'IMT (kg/m²)' }));
  }

  function rincianDampak(d, h) {
    var a = h.tetap[h.tetap.length - 1], b = d.titik[d.titik.length - 1];
    var kandidat = [
      { k: 'diabetes', s: a.diabetes.persen - b.diabetes.persen, t: 'risiko diabetes ' + a.diabetes.persen + '% → ' + b.diabetes.persen + '%' },
      { k: 'jantung', s: a.jantung ? a.jantung.persen - b.jantung.persen : 0, t: a.jantung ? 'risiko jantung ' + angka(a.jantung.persen) + '% → ' + angka(b.jantung.persen) + '%' : '' },
      { k: 'hipertensi', s: ((a.hipertensi.skor || 0) - (b.hipertensi.skor || 0)) * 2, t: 'skor darah tinggi ' + a.hipertensi.skor + ' → ' + b.hipertensi.skor },
      { k: 'imt', s: (a.imt - b.imt) * 2, t: 'berat ' + angka(a.bb) + ' → ' + angka(b.bb) + ' kg' }
    ].filter(function (x) { return x.s > 0; }).sort(function (x, y) { return y.s - x.s; });
    return 'Di usia ' + a.usia + ': ' + kandidat.slice(0, 2).map(function (x) { return x.t; }).join(', ');
  }

  function renderDampak(h) {
    var ol = $('#dampak');
    if (!h.dampakTeratas.length) { $('#blok-dampak').hidden = true; return; }
    $('#blok-dampak').hidden = false;
    ol.innerHTML = h.dampakTeratas.map(function (d) {
      return '<li><strong>' + d.label + '</strong><span>' + rincianDampak(d, h) + '</span></li>';
    }).join('');
  }

  function renderSaran(h) {
    var j = state.jawaban, s = h.tetap[0], out = [];
    var tinggi = s.diabetes.skor >= 12 || (s.jantung && s.jantung.persen >= 10) || (!s.hipertensi.terdiagnosis && s.hipertensi.skor >= 7);
    if (tinggi) out.push('<strong>Risikomu saat ini sudah perlu perhatian.</strong> Sebaiknya periksa tekanan darah dan gula darah di puskesmas atau Posbindu terdekat.');
    if (j.c1 === 'belum' || j.c3 === 'belum') out.push('Kamu belum pernah cek tensi atau gula darah. Pemeriksaan ini bisa dilakukan gratis di Posbindu atau puskesmas.');
    if (j.c1 === 'ya' || j.c3 === 'ya') out.push('Karena sudah pernah dinyatakan darah tinggi atau gula darah tinggi, rutinlah kontrol ke fasilitas kesehatan.');
    if (!out.length) out.push('Pertahankan kebiasaan baikmu, dan tetap cek kesehatan rutin minimal setahun sekali.');
    out.push('Ingat: ini perkiraan, bukan diagnosis.');
    $('#saran').innerHTML = out.map(function (p) { return '<p>' + p + '</p>'; }).join('');
  }

  /* ---------- Simpan anonim (antrean lokal) ---------- */
  function bacaAntrean() {
    try { return JSON.parse(localStorage.getItem(APP.kunciAntrean)) || []; } catch (e) { return []; }
  }
  function tulisAntrean(a) {
    try { localStorage.setItem(APP.kunciAntrean, JSON.stringify(a)); } catch (e) { /* penyimpanan penuh/diblokir */ }
  }
  function simpanRekaman() {
    var h = state.hasil, ringkas = function (arr) {
      return arr.map(function (t) {
        return { usia: t.usia, imt: t.imt, diabetes: t.diabetes.persen, jantung: t.jantung ? t.jantung.persen : null, hipertensi: t.hipertensi.skor };
      });
    };
    var rek = {
      kode: state.kode, waktu: new Date().toISOString(), mode: state.mode, lokasi: state.lokasi,
      jawaban: state.jawaban, targetAktif: state.targetAktif, tetap: ringkas(h.tetap), diperbaiki: ringkas(h.diperbaiki), terkirim: false
    };
    var a = bacaAntrean().filter(function (r) { return r.kode !== rek.kode; });
    a.push(rek);
    tulisAntrean(a);
    kirimAntrean();
  }
  var sedangKirim = false;
  function kirimAntrean() {
    perbaruiStatus();
    if (!APP.apiUrl || !navigator.onLine || sedangKirim) return;
    var belum = bacaAntrean().filter(function (r) { return !r.terkirim; }).slice(0, 100);
    if (!belum.length) return;
    sedangKirim = true;
    fetch(APP.apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(belum) })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (hasil) {
        var kode = hasil.diterima || [];
        var a = bacaAntrean().map(function (r) { if (kode.indexOf(r.kode) !== -1) r.terkirim = true; return r; });
        // simpan paling banyak 300 data yang sudah terkirim di HP
        var terkirim = a.filter(function (r) { return r.terkirim; });
        if (terkirim.length > 300) { var buang = terkirim.slice(0, terkirim.length - 300).map(function (r) { return r.kode; }); a = a.filter(function (r) { return buang.indexOf(r.kode) === -1; }); }
        tulisAntrean(a);
      })
      .catch(function () { /* dicoba lagi saat online */ })
      .then(function () { sedangKirim = false; perbaruiStatus(); });
  }
  function perbaruiStatus() {
    var el = $('#status-sinkron');
    if (!el) return;
    var belum = bacaAntrean().filter(function (r) { return !r.terkirim; }).length;
    el.hidden = belum === 0;
    el.textContent = belum + ' hasil belum terkirim ke server. Akan dikirim otomatis saat ada internet.';
  }
  window.addEventListener('online', kirimAntrean);
  kirimAntrean();

  /* ---------- Bagikan ---------- */
  function teksRingkas() {
    var h = state.hasil, a = h.tetap[h.tetap.length - 1], b = h.diperbaiki[h.diperbaiki.length - 1];
    var baris = [
      "Hasil Sehatki' — perkiraan di usia " + a.usia + ':',
      '',
      '• Diabetes: ' + a.diabetes.persen + '% → ' + b.diabetes.persen + '% kalau kebiasaan diperbaiki',
    ];
    var ij = idxJantung(h.tetap);
    if (ij !== -1) baris.push('• Jantung (usia ' + h.tetap[ij].usia + '): ' + angka(h.tetap[ij].jantung.persen) + '% → ' + angka(h.diperbaiki[ij].jantung.persen) + '%');
    if (!a.hipertensi.terdiagnosis) baris.push('• Skor darah tinggi: ' + a.hipertensi.skor + '/15 → ' + b.hipertensi.skor + '/15');
    baris.push('• Berat badan: ' + angka(a.bb) + ' kg → ' + angka(b.bb) + ' kg');
    if (h.dampakTeratas.length) {
      baris.push('', 'Perubahan paling berdampak:');
      h.dampakTeratas.forEach(function (d, i) { baris.push((i + 1) + '. ' + d.label); });
    }
    baris.push('', 'Ini perkiraan, bukan diagnosis. Cek kebiasaanta, lihat masa depanta.');
    return baris.join('\n');
  }
  $('#btn-wa').addEventListener('click', function () {
    window.open('https://wa.me/?text=' + encodeURIComponent(teksRingkas()), '_blank', 'noopener');
  });

  $('#btn-unduh').addEventListener('click', function () {
    var h = state.hasil, k = KI[tingkatKi(h)];
    var gbr = new Image();
    gbr.onload = function () { gambarHasil(h, gbr); };
    gbr.onerror = function () { gambarHasil(h, null); };
    gbr.src = 'assets/img/' + k.img + '.webp';
  });

  function gambarHasil(h, ki) {
    var c = document.createElement('canvas'), W = 1080, H = 1350;
    c.width = W; c.height = H;
    var x = c.getContext('2d'), a = h.tetap[h.tetap.length - 1], b = h.diperbaiki[h.diperbaiki.length - 1];
    var f = '"Plus Jakarta Sans", system-ui, sans-serif';
    x.fillStyle = '#f5f7ff'; x.fillRect(0, 0, W, H);
    var g = x.createLinearGradient(0, 0, W, 300); g.addColorStop(0, '#2563eb'); g.addColorStop(1, '#7c3aed');
    x.fillStyle = g; x.fillRect(0, 0, W, 300);
    if (ki) x.drawImage(ki, W - 330, 20, 290, 290 * ki.height / ki.width);
    x.fillStyle = '#fff'; x.font = '800 84px ' + f; x.fillText("Sehatki'", 70, 140);
    x.font = '700 34px ' + f; x.fillText('Cek kebiasaanta, lihat masa depanta', 70, 200);

    x.fillStyle = '#0f172a'; x.font = '800 42px ' + f;
    x.fillText('Perkiraan di usia ' + a.usia + ' tahun', 70, 390);
    x.font = '700 28px ' + f;
    x.fillStyle = APP.warnaTetap; x.fillText('Kebiasaan tetap', 560, 455);
    x.fillStyle = APP.warnaBaik; x.fillText('Diperbaiki', 840, 455);

    var ij = idxJantung(h.tetap);
    var baris = [
      ['Diabetes', a.diabetes.persen + '%', b.diabetes.persen + '%'],
      ij === -1 ? ['Penyakit jantung', '–', '–'] : ['Penyakit jantung', angka(h.tetap[ij].jantung.persen) + '%', angka(h.diperbaiki[ij].jantung.persen) + '%'],
      ['Darah tinggi', a.hipertensi.terdiagnosis ? 'Terdiagnosis' : a.hipertensi.skor + '/15', b.hipertensi.terdiagnosis ? 'Kontrol rutin' : b.hipertensi.skor + '/15'],
      ['Berat badan', angka(a.bb) + ' kg', angka(b.bb) + ' kg']
    ];
    baris.forEach(function (r, i) {
      var y = 490 + i * 116;
      x.fillStyle = '#fff'; x.beginPath();
      if (x.roundRect) x.roundRect(60, y, W - 120, 98, 22); else x.rect(60, y, W - 120, 98);
      x.fill();
      x.fillStyle = '#0f172a'; x.font = '700 36px ' + f; x.fillText(r[0], 96, y + 62);
      x.fillStyle = APP.warnaTetap; x.font = '800 40px ' + f; x.fillText(r[1], 560, y + 64);
      x.fillStyle = APP.warnaBaik; x.fillText(r[2], 840, y + 64);
    });

    var y0 = 1000;
    if (h.dampakTeratas.length) {
      x.fillStyle = '#6d28d9'; x.font = '800 34px ' + f; x.fillText('Perubahan paling berdampak:', 70, y0);
      x.fillStyle = '#0f172a'; x.font = '600 32px ' + f;
      h.dampakTeratas.forEach(function (d, i) { x.fillText((i + 1) + '. ' + d.label, 90, y0 + 58 + i * 50); });
    }
    x.fillStyle = '#475569'; x.font = '500 26px ' + f;
    x.fillText('Perkiraan edukatif, bukan diagnosis. Periksa rutin ke puskesmas/Posbindu.', 70, H - 60);

    var link = document.createElement('a');
    link.download = 'hasil-sehatki-' + state.kode + '.png';
    link.href = c.toDataURL('image/png');
    link.click();
  }

  /* ---------- Responden berikutnya ---------- */
  $('#btn-baru').addEventListener('click', function () {
    state.pilihan = { mode: state.mode };
    state.jawaban = null; state.kode = null; state.targetAktif = null; state.hasil = null;
    $$('.pilihan').forEach(function (g) {
      if (g.dataset.nama === 'mode') return;
      $$('button', g).forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
    });
    ['usia', 'bb', 'tb', 'lp'].forEach(function (id) { $('#' + id).value = ''; });
    $('#lp').disabled = false; $('#lp-tidak-tahu').checked = false;
    $('#d2').value = 10; $('#out-d2').textContent = '10'; $('#blok-d2').hidden = true;
    $('#d4').value = 60; perbaruiD4();
    $('#cek-setuju').checked = false; $('#btn-setuju').disabled = true;
    $$('.kosong').forEach(function (k) { k.classList.remove('kosong'); });
    $$('.galat').forEach(function (g) { g.classList.remove('tampil'); });
    // lokasi dipertahankan untuk mode petugas (satu sesi kegiatan)
    tampilkan(state.mode === 'petugas' ? 'persetujuan' : 'beranda');
  });
})();
