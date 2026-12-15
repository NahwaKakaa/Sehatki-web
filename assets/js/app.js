/* Ragaku — logika tampilan */
(function () {
  'use strict';

  var APP = {
    // Alamat API penyimpan data (tidak dipakai saat file dibuka langsung tanpa server)
    apiUrl: /^https?:$/.test(location.protocol) ? 'api/simpan.php' : null,
    kunciAntrean: 'sehatki_antrean',
    kunciTantangan: 'sehatki_tantangan',
    warnaTetap: '#c2410c',
    warnaBaik: '#2563eb'
  };

  var S = window.SkorSehatki;
  var state = {
    mode: null, lokasi: '', pilihan: {}, jawaban: null, kode: null,
    ubah: null, tahun: 20, hasil: null, grafik: {}, tantanganDipilih: [], tingkatBaik: null
  };
  var gerakDikurangi = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var angka = function (n, d) { return Number(n).toLocaleString('id-ID', { maximumFractionDigits: d == null ? 1 : d }); };
  var pct = function (v) { return angka(v) + '%'; };
  function getar() { try { if (navigator.vibrate) navigator.vibrate(8); } catch (e) { /* tidak didukung */ } }
  function gambarKi(nama) { return 'assets/img/' + nama + '.webp'; }
  function ikon(nama, kelas) { return '<svg class="ik' + (kelas ? ' ' + kelas : '') + '" aria-hidden="true"><use href="#i-' + nama + '"/></svg>'; }

  /* Ikon di setiap kartu pertanyaan */
  $$('.kartu[data-ikon]').forEach(function (k) {
    var d = k.dataset.ikon.split(':'), lab = $('.label, .label-kecil', k);
    if (!lab) return;
    lab.classList.add('dengan-ikon');
    lab.innerHTML = '<span class="ikon-bulat w-ik-' + d[1] + '">' + ikon(d[0]) + '</span><span>' + lab.innerHTML + '</span>';
  });

  /* ================= NAVIGASI ================= */
  var LAYAR_KUESIONER = ['profil', 'riwayat', 'kebiasaan'];
  function tampilkan(nama) {
    $$('.layar').forEach(function (l) { l.classList.toggle('aktif', l.dataset.layar === nama); });
    window.scrollTo(0, 0);
    if (nama === 'beranda' || nama === 'persetujuan') perbaruiStatus();
    if (nama === 'beranda') perbaruiKartuTantangan();
    if (nama !== 'hasil') hentikanPutar();
    var adaKi = LAYAR_KUESIONER.indexOf(nama) !== -1;
    $('#ki-melayang').hidden = !adaKi;
    if (adaKi) kiBicara(SAPA_LAYAR[nama].img, SAPA_LAYAR[nama].teks);
  }
  $$('[data-ke]').forEach(function (b) { b.addEventListener('click', function () { tampilkan(b.dataset.ke); }); });

  /* ================= KI' BEREAKSI DI KUESIONER ================= */
  var SAPA_LAYAR = {
    profil: { img: 'ki-menyapa', teks: 'Kenalan dulu, ya!' },
    riwayat: { img: 'ki-jempol', teks: 'Jawab jujur, datanya tanpa nama kok.' },
    kebiasaan: { img: 'ki-jempol', teks: 'Sedikit lagi!' }
  };
  var C = 'ki-cemas', J = 'ki-jempol', R = 'ki-rayakan', M = 'ki-menyapa';
  var REAKSI = {
    jk: { L: [M, 'Salam kenal!'], P: [M, 'Salam kenal!'] },
    c1: { ya: [C, 'Rutin kontrol tensi, ya.'], tidak: [J, 'Bagus!'], belum: [J, 'Nanti coba cek tensi di Posbindu, gratis.'] },
    c2: { ya: [J, 'Minum obatnya teratur, ya.'], tidak: [J, 'Oke, dicatat.'] },
    c3: { ya: [C, 'Gula darah perlu dipantau rutin.'], tidak: [J, 'Mantap!'], belum: [J, 'Cek gula darah juga bisa di Posbindu.'] },
    c4: { tidak: [J, 'Oke!'], jauh: [J, 'Dicatat, kita lebih waspada.'], dekat: [C, 'Riwayat keluarga bikin kita perlu lebih waspada.'] },
    c5: { ya: [C, 'Jaga garam dan cek tensi rutin, nah.'], tidak: [J, 'Oke!'], tidaktahu: [J, 'Tidak apa-apa.'] },
    m1: { '0': [J, 'Syukurlah, tetap jaga pikiran tenang.'], '1': [J, 'Wajar kok sesekali merasa cemas.'], '2': [C, 'Jangan dipendam sendiri, cerita ke orang terdekat ya.'], '3': [C, 'Terima kasih sudah jujur. Kamu tidak sendirian.'] },
    m2: { '0': [J, 'Bagus, rasa khawatir masih terkendali.'], '1': [J, 'Coba luangkan waktu istirahat sejenak.'], '2': [C, 'Tarik napas pelan, dan jangan ragu mencari dukungan.'], '3': [C, 'Beban pikiranmu cukup berat, yuk cari teman bicara atau konseling.'] },
    m3: { '0': [R, 'Senang mendengarnya!'], '1': [J, 'Perasaan naik-turun itu manusiawi.'], '2': [C, 'Jaga tidur dan aktivitas fisik, ya.'], '3': [C, 'Kamu berharga. Pertimbangkan konsultasi ke puskesmas atau layanan konseling.'] },
    m4: { '0': [R, 'Semangatmu masih terjaga, mantap!'], '1': [J, 'Istirahat cukup bisa bantu mengembalikan semangat.'], '2': [C, 'Coba mulai dari aktivitas ringan yang kamu suka.'], '3': [C, 'Terima kasih sudah berbagi. Jangan ragu minta bantuan tenaga kesehatan.'] },
    d1: { tidak: [R, 'Hebat, bebas rokok!'], berhenti: [R, 'Keren, sudah berhenti!'], ya: [C, 'Rokok bikin jantung kerja lebih keras.'] },
    d3: { '<5': [C, 'Kurang tidur bisa menaikkan tekanan darah.'], '5-6': [C, 'Coba tambah sedikit jam tidurnya.'], '7-8': [J, 'Tidur cukup, mantap!'], '>8': [J, 'Tidurnya cukup panjang.'] },
    d5: { ya: [R, 'Aktif tiap hari, keren!'], tidak: [C, 'Jalan kaki 30 menit sehari sudah cukup.'] },
    d6: { ya: [J, 'Sayur dan buah tiap hari, mantap!'], tidak: [C, 'Yuk, tambah sayur atau buah tiap hari.'] },
    d7: { '0': [C, 'Usahakan 3 sampai 4 porsi sehari.'], '1-2': [C, 'Sedikit lagi ke 3 sampai 4 porsi.'], '3-4': [R, 'Pas sekali!'], '5+': [R, 'Luar biasa!'] },
    d8: { '0': [R, 'Tanpa minuman manis, hebat!'], '1': [J, 'Masih wajar.'], '2': [C, 'Gula berlebih bikin berat naik.'], '3': [C, 'Coba kurangi pelan-pelan, ya.'] },
    d9: { '0-1': [J, 'Bagus, garam terkendali.'], '2-4': [C, 'Kurangi sedikit, ya.'], '5+': [C, 'Garam tinggi bikin tensi naik.'] }
  };
  var timerBalon = null;
  function kiBicara(img, teks) {
    var gb = $('#ki-gambar'), bl = $('#ki-balon');
    gb.src = gambarKi(img);
    bl.textContent = teks;
    bl.classList.add('tampil');
    var wadah = $('#ki-melayang');
    wadah.classList.remove('pantul'); void wadah.offsetWidth; wadah.classList.add('pantul');
    clearTimeout(timerBalon);
    timerBalon = setTimeout(function () { bl.classList.remove('tampil'); }, 3600);
  }
  $('#ki-gambar').addEventListener('click', function () { $('#ki-balon').classList.toggle('tampil'); });

  function gulirKeBerikut(kartu) {
    var layar = kartu.closest('.layar');
    var semua = $$('.kartu', layar), mulai = semua.indexOf(kartu);
    for (var i = mulai + 1; i < semua.length; i++) {
      var g = $('.pilihan', semua[i]);
      if (g && !state.pilihan[g.dataset.nama] && semua[i].offsetParent !== null) {
        var el = semua[i];
        setTimeout(function () { el.scrollIntoView({ behavior: gerakDikurangi ? 'auto' : 'smooth', block: 'center' }); }, 260);
        return;
      }
    }
    var tombol = $('[data-lanjut]', layar);
    if (tombol) setTimeout(function () { tombol.scrollIntoView({ behavior: gerakDikurangi ? 'auto' : 'smooth', block: 'center' }); }, 260);
  }

  /* ================= TOMBOL PILIHAN ================= */
  $$('.pilihan').forEach(function (grup) {
    var nama = grup.dataset.nama;
    grup.setAttribute('role', 'group');
    $$('button', grup).forEach(function (btn) {
      btn.setAttribute('aria-pressed', 'false');
      btn.addEventListener('click', function () {
        var pertamaKali = !state.pilihan[nama];
        $$('button', grup).forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
        btn.setAttribute('aria-pressed', 'true');
        state.pilihan[nama] = btn.dataset.nilai;
        getar();
        var kartu = grup.closest('.kartu');
        if (kartu) kartu.classList.remove('kosong');
        if (nama === 'mode') { state.mode = btn.dataset.nilai; $('#btn-mulai').disabled = false; return; }
        if (nama === 'd1') $('#blok-d2').hidden = btn.dataset.nilai !== 'ya';
        var r = REAKSI[nama] && REAKSI[nama][btn.dataset.nilai];
        if (r) kiBicara(r[0], r[1]);
        if (pertamaKali && kartu && !(nama === 'd1' && btn.dataset.nilai === 'ya')) gulirKeBerikut(kartu);
      });
    });
  });

  /* ================= BERANDA ================= */
  var TIPS = [
    'Jalan kaki 30 menit sehari sudah termasuk olahraga.',
    'Ganti teh manis dengan air putih, gulanya berkurang banyak.',
    'Tidur 7 sampai 8 jam membantu menjaga tekanan darah.',
    'Isi setengah piring dengan sayur dan buah.',
    'Cek tensi dan gula darah gratis di Posbindu.',
    'Kurangi mi instan dan ikan asin, garamnya tinggi.',
    'Berhenti merokok kapan pun tetap ada manfaatnya.',
    'Naik tangga lebih sehat daripada lift.',
    'Satu gelas minuman manis bisa berisi 4 sendok gula.',
    'Turun 5% berat badan saja sudah menurunkan risiko diabetes.'
  ];
  var tipKe = -1;
  $('#hero-ki').addEventListener('click', function () {
    var b = $('#hero-ki');
    b.classList.remove('lompat'); void b.offsetWidth; b.classList.add('lompat');
    getar();
    tipKe = (tipKe + 1 + Math.floor(Math.random() * (TIPS.length - 1))) % TIPS.length;
    $('#balon-beranda').textContent = TIPS[tipKe];
  });
  $('#btn-mulai').addEventListener('click', function () {
    $('#blok-lokasi').hidden = state.mode !== 'petugas';
    tampilkan('persetujuan');
  });
  $('#cek-setuju').addEventListener('change', function (e) { $('#btn-setuju').disabled = !e.target.checked; });
  $('#btn-setuju').addEventListener('click', function () {
    state.lokasi = $('#lokasi').value.trim();
    tampilkan('profil');
  });

  /* ================= SLIDER KUESIONER ================= */
  $('#d2').addEventListener('input', function (e) { $('#out-d2').textContent = e.target.value; });
  var timerD4 = null;
  function perbaruiD4(bicara) {
    var v = +$('#d4').value, ket = $('#ket-d4');
    $('#out-d4').textContent = v + ' menit';
    if (v < 150) { ket.textContent = 'Kurang'; ket.className = 'ket w-oranye'; }
    else if (v < 300) { ket.textContent = 'Cukup'; ket.className = 'ket w-hijau'; }
    else { ket.textContent = 'Sangat baik'; ket.className = 'ket w-hijau'; }
    if (bicara) {
      clearTimeout(timerD4);
      timerD4 = setTimeout(function () {
        if (v < 150) kiBicara(C, 'Targetnya 150 menit per minggu. Pasti bisa!');
        else if (v < 300) kiBicara(J, 'Sudah memenuhi target, mantap!');
        else kiBicara(R, 'Aktif sekali, luar biasa!');
      }, 350);
    }
  }
  $('#d4').addEventListener('input', function () { perbaruiD4(true); });
  perbaruiD4(false);

  $('#lp-tidak-tahu').addEventListener('change', function (e) {
    $('#lp').disabled = e.target.checked;
    if (e.target.checked) $('#lp').value = '';
  });

  /* ================= VALIDASI ================= */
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
    kiBicara(C, 'Ada yang belum diisi, ya.');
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
    riwayat: function () { return ['c1', 'c2', 'c3', 'c4', 'c5', 'm1', 'm2', 'm3', 'm4'].map(wajibPilih).every(Boolean); },
    kebiasaan: function () { return ['d1', 'd3', 'd5', 'd6', 'd7', 'd8', 'd9'].map(wajibPilih).every(Boolean); }
  };
  var berikut = { profil: 'riwayat', riwayat: 'kebiasaan', kebiasaan: 'hasil' };
  $$('[data-lanjut]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var layar = btn.dataset.lanjut;
      if (!validasi[layar]()) { gulirKeMasalah(layar); return; }
      tampilkan(berikut[layar]);
      // grafik digambar setelah layar hasil tampil supaya ukurannya benar
      if (berikut[layar] === 'hasil') { kumpulkanJawaban(); bangunHasil(); }
    });
  });

  function kumpulkanJawaban() {
    var p = state.pilihan, lp = $('#lp').value;
    state.jawaban = {
      usia: +$('#usia').value, jk: p.jk, bb: +$('#bb').value, tb: +$('#tb').value,
      lp: ($('#lp-tidak-tahu').checked || lp === '') ? null : +lp,
      c1: p.c1, c2: p.c2 === 'ya', c3: p.c3, c4: p.c4, c5: p.c5,
      m1: +p.m1, m2: +p.m2, m3: +p.m3, m4: +p.m4,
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

  /* ================= TINGKAT & KI' DI HASIL ================= */
  function idxJantung(titik) {
    for (var i = titik.length - 1; i >= 0; i--) if (titik[i].jantung) return i;
    return -1;
  }
  function tingkatTitik(t) {
    var w = [t.diabetes.warna, t.warnaImt];
    if (t.jantung) w.push(t.jantung.warna);
    if (!t.hipertensi.terdiagnosis) w.push(t.hipertensi.warna);
    if (t.mental) w.push(t.mental.warna);
    if (w.indexOf('merah') !== -1 || w.indexOf('oranye') !== -1) return 'tinggi';
    if (w.indexOf('kuning') !== -1) return 'sedang';
    return 'rendah';
  }
  function tingkatKi(h) { return tingkatTitik(h.tetap[h.tetap.length - 1]); }
  var KI = {
    tinggi: { img: 'ki-cemas', pesan: 'Wah, risikomu cukup tinggi kalau kebiasaan tetap.', sub: 'Tapi tenang, masih bisa diperbaiki. Coba geser pengaturan di bawah.' },
    sedang: { img: 'ki-jempol', pesan: 'Sudah lumayan, tinggal sedikit lagi!', sub: 'Coba atur kebiasaan di bawah dan lihat bedanya.' },
    rendah: { img: 'ki-rayakan', pesan: 'Mantap! Kebiasaanta sudah bagus.', sub: 'Pertahankan, dan tetap cek kesehatan rutin, nah.' }
  };
  function renderKi(h) {
    var k = KI[tingkatKi(h)];
    $('#ki-hasil').innerHTML = '<img src="' + gambarKi(k.img) + '" alt="Ki\', maskot Ragaku" width="112" height="112">' +
      '<div><div class="pesan-ki">' + k.pesan + '</div><div class="sub-ki">' + k.sub + '</div></div>';
  }

  /* ================= COBA-COBA ================= */
  function daftarKontrol(j) {
    var imt = S.hitungImt(j.bb, j.tb);
    return [
      { k: 'rokok', label: 'Rokok per hari', min: 0, max: Math.max(1, j.d2), ada: j.d1 === 'ya',
        tampil: function (v) { return v === 0 ? 'Berhenti' : v + ' batang'; },
        catatan: 'Model risiko hanya membedakan merokok atau tidak. Mengurangi tetap baik, tapi risiko turun paling besar saat berhenti.' },
      { k: 'olahraga', label: 'Olahraga per minggu', min: 0, max: 600, step: 15, ada: true, tampil: function (v) { return v + ' menit'; } },
      { k: 'manis', label: 'Minuman manis per hari', min: 0, max: 3, ada: true, tampil: function (v) { return v === 3 ? '3+ gelas' : v + ' gelas'; } },
      { k: 'sayur', label: 'Sayur + buah per hari', min: 0, max: 3, ada: true, tampil: function (v) { return ['0', '1–2', '3–4', '5+'][v] + ' porsi'; } },
      { k: 'asin', label: 'Asin/instan per minggu', min: 0, max: 2, ada: true, tampil: function (v) { return ['0–1', '2–4', '5+'][v] + ' kali'; } },
      { k: 'tidur', label: 'Tidur per malam', min: 0, max: 3, ada: true, tampil: function (v) { return ['< 5', '5–6', '7–8', '> 8'][v] + ' jam'; } },
      { k: 'berat', jenis: 'saklar', label: 'Turunkan berat badan pelan-pelan', ada: imt >= 25 }
    ].filter(function (x) { return x.ada; });
  }
  function bangunCoba() {
    var j = state.jawaban, awal = S.ubahAwal(j), wadah = $('#coba-isi');
    wadah.innerHTML = '';
    daftarKontrol(j).forEach(function (kt) {
      var el = document.createElement('div');
      el.className = 'coba-baris'; el.dataset.k = kt.k;
      if (kt.jenis === 'saklar') {
        el.innerHTML = '<label class="saklar"><span><strong>' + kt.label + '</strong><span class="coba-sekarang">Sekitar 0,5 kg per tahun sampai IMT 23</span></span>' +
          '<input type="checkbox" role="switch"><i aria-hidden="true"></i></label>';
        var cb = $('input', el);
        cb.checked = !!state.ubah.berat;
        cb.addEventListener('change', function () { state.ubah.berat = cb.checked; getar(); jadwalPerbarui(); tandaiBaris(); });
      } else {
        el.innerHTML = '<div class="coba-atas"><label for="coba-' + kt.k + '"><strong>' + kt.label + '</strong>' +
          '<span class="coba-sekarang">Sekarang: ' + kt.tampil(awal[kt.k]) + '</span></label><output>' + kt.tampil(state.ubah[kt.k]) + '</output></div>' +
          '<input type="range" id="coba-' + kt.k + '" min="' + kt.min + '" max="' + kt.max + '" step="' + (kt.step || 1) + '" value="' + state.ubah[kt.k] + '">' +
          (kt.catatan ? '<p class="coba-catatan">' + kt.catatan + '</p>' : '');
        var rg = $('input', el), out = $('output', el);
        rg.addEventListener('input', function () {
          state.ubah[kt.k] = +rg.value;
          out.textContent = kt.tampil(+rg.value);
          jadwalPerbarui(); tandaiBaris();
        });
        rg.addEventListener('change', getar);
      }
      wadah.appendChild(el);
    });
    tandaiBaris();
  }
  function tandaiBaris() {
    var awal = S.ubahAwal(state.jawaban);
    $$('.coba-baris').forEach(function (el) {
      var k = el.dataset.k;
      el.classList.toggle('berubah', awal[k] !== state.ubah[k]);
    });
  }
  function setUbah(u) {
    state.ubah = JSON.parse(JSON.stringify(u));
    bangunCoba();
    perbarui();
  }
  $('#btn-target').addEventListener('click', function () { getar(); setUbah(S.ubahTarget(state.jawaban)); });
  $('#btn-sekarang').addEventListener('click', function () { getar(); setUbah(S.ubahAwal(state.jawaban)); });

  var rafPerbarui = null;
  function jadwalPerbarui() {
    if (rafPerbarui) return;
    rafPerbarui = requestAnimationFrame(function () { rafPerbarui = null; perbarui(); });
  }

  /* ================= GRAFIK ================= */
  var PENYAKIT = [
    { id: 'diabetes', ikon: 'tetes', warna: 'ungu', judul: 'Diabetes', satuan: ' poin', judulY: 'Risiko 10 tahun', fmt: pct, nilai: function (t) { return t.diabetes.persen; },
      batas: function () { return { min: 0, max: 55 }; } },
    { id: 'jantung', ikon: 'jantung', warna: 'merah', judul: 'Penyakit jantung', satuan: ' poin', judulY: 'Risiko 10 tahun', fmt: pct, nilai: function (t) { return t.jantung ? t.jantung.persen : null; },
      batas: function (h) { var m = 0; h.tetap.concat(h.diperbaiki).forEach(function (t) { if (t.jantung) m = Math.max(m, t.jantung.persen); }); return { min: 0, max: Math.max(10, Math.ceil(m / 5) * 5 + 5) }; } },
    { id: 'hipertensi', ikon: 'pengukur', warna: 'oranye', judul: 'Darah tinggi', satuan: ' poin', judulY: 'Skor (0–15)', fmt: function (v) { return String(v); }, nilai: function (t) { return t.hipertensi.skor; },
      batas: function () { return { min: 0, max: 15 }; } },
    { id: 'mental', ikon: 'mental', warna: 'hijau', judul: 'Kesehatan mental', satuan: ' poin', judulY: 'Skor PHQ-4 (0–12)', fmt: function (v) { return angka(v); }, nilai: function (t) { return t.mental.skor; },
      batas: function () { return { min: 0, max: 12 }; } },
    { id: 'imt', ikon: 'timbangan', warna: 'biru', judul: 'Berat badan', satuan: ' kg', judulY: 'IMT (kg/m²)', fmt: function (v) { return angka(v); }, nilai: function (t) { return t.imt; },
      batas: function (h) { var s = h.tetap.concat(h.diperbaiki).map(function (t) { return t.imt; }); return { min: Math.max(10, Math.floor(Math.min.apply(null, s) - 3)), max: Math.ceil(Math.max.apply(null, s) + 3) }; } }
  ];

  function labelTahun(titik) {
    return titik.map(function (t) { return t.tahun === 0 ? ['Sekarang', '(' + t.usia + ' th)'] : ['+' + t.tahun + ' th', '(' + t.usia + ')']; });
  }

  // Garis "mesin waktu" + label nilai di tahun yang dipilih
  var pluginTahun = {
    id: 'garisTahun',
    afterDatasetsDraw: function (chart, args, opt) {
      var ctx = chart.ctx, x = chart.scales.x.getPixelForValue(state.tahun), area = chart.chartArea;
      ctx.save();
      ctx.strokeStyle = 'rgba(124, 58, 237, .55)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x, area.top); ctx.lineTo(x, area.bottom); ctx.stroke();
      ctx.setLineDash([]);
      var d0 = chart.data.datasets[0].data[state.tahun], d1 = chart.data.datasets[1].data[state.tahun];
      [[0, d0, d1], [1, d1, d0]].forEach(function (z) {
        var v = z[1]; if (v == null) return;
        var pt = chart.getDatasetMeta(z[0]).data[state.tahun]; if (!pt) return;
        if (z[0] === 1 && z[2] != null && Math.abs(z[2] - v) < 1e-9) return;
        var atas = z[2] == null ? true : (z[0] === 0 ? v >= z[2] : v > z[2]);
        if (!atas && pt.y + 20 > area.bottom - 2) atas = true;
        ctx.font = '800 12px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillStyle = chart.data.datasets[z[0]].borderColor;
        ctx.textAlign = x > area.right - 30 ? 'right' : (x < area.left + 30 ? 'left' : 'center');
        ctx.fillText(opt.format(v), x + (ctx.textAlign === 'right' ? -6 : ctx.textAlign === 'left' ? 6 : 0), atas ? pt.y - 10 : pt.y + 20);
      });
      ctx.restore();
    }
  };

  function buatGrafik(kanvas, p, h, animasi) {
    var b = p.batas(h);
    return new Chart(kanvas, {
      type: 'line',
      data: {
        labels: labelTahun(h.tetap),
        datasets: [
          { label: 'Kalau kebiasaan tetap', data: h.tetap.map(p.nilai), borderColor: APP.warnaTetap, backgroundColor: APP.warnaTetap,
            borderDash: [6, 4], borderWidth: 3, tension: 0.3, pointStyle: 'rectRot', spanGaps: false,
            pointRadius: function (c) { return c.dataIndex === state.tahun ? 6 : 0; } },
          { label: 'Kalau seperti pengaturan', data: h.diperbaiki.map(p.nilai), borderColor: APP.warnaBaik, backgroundColor: APP.warnaBaik,
            borderWidth: 3, tension: 0.3, spanGaps: false,
            fill: { target: 0, above: 'rgba(194, 65, 12, .10)', below: 'rgba(37, 99, 235, .12)' },
            pointRadius: function (c) { return c.dataIndex === state.tahun ? 6 : 0; } }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        animation: animasi && !gerakDikurangi ? { duration: 1100, easing: 'easeOutQuart' } : false,
        interaction: { mode: 'index', intersect: false },
        layout: { padding: { top: 20, bottom: 4, left: 4, right: 14 } },
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: function (c) { return c.parsed.y == null ? '' : c.dataset.label + ': ' + p.fmt(c.parsed.y); } } },
          garisTahun: { format: p.fmt }
        },
        scales: {
          y: { min: b.min, max: b.max, ticks: { maxTicksLimit: 5, callback: function (v) { return p.fmt(v); } },
               title: { display: true, text: p.judulY, font: { size: 11 } }, grid: { color: '#eef1f8' } },
          x: { grid: { display: false }, ticks: { autoSkip: false, maxRotation: 0, font: { size: 11 },
               callback: function (v, i) { return i % 10 === 0 ? this.getLabelForValue(v) : ''; } } }
        },
        onClick: function (e, el, chart) {
          var i = chart.scales.x.getValueForPixel(e.x);
          if (i != null) aturTahun(Math.max(0, Math.min(20, Math.round(i))));
        }
      },
      plugins: [pluginTahun]
    });
  }

  function lencanaSekarang(warna, teks) { return '<span class="lencana w-' + warna + '">Sekarang: ' + teks + '</span>'; }

  function bangunGrafik(h) {
    Object.keys(state.grafik).forEach(function (k) { state.grafik[k].destroy(); });
    state.grafik = {};
    var wadah = $('#grafik-daftar');
    wadah.innerHTML = '';
    PENYAKIT.forEach(function (p) {
      var el = document.createElement('div');
      el.className = 'kartu grafik-kartu aksen-' + p.warna + ' bertahap';
      el.id = 'kartu-' + p.id;
      var t0 = h.tetap[0], lencana = '';
      if (p.id === 'diabetes') lencana = lencanaSekarang(t0.diabetes.warna, t0.diabetes.kategori);
      if (p.id === 'jantung' && t0.jantung) lencana = lencanaSekarang(t0.jantung.warna, pct(t0.jantung.persen));
      if (p.id === 'hipertensi' && !t0.hipertensi.terdiagnosis) lencana = lencanaSekarang(t0.hipertensi.warna, t0.hipertensi.kategori);
      if (p.id === 'mental') lencana = lencanaSekarang(t0.mental.warna, t0.mental.kategori);
      if (p.id === 'imt') lencana = lencanaSekarang(t0.warnaImt, t0.kategoriImt);
      if (p.id === 'hipertensi' && t0.hipertensi.terdiagnosis) {
        el.innerHTML = '<h3><span class="judul-ik"><span class="ikon-bulat w-ik-' + p.warna + '">' + ikon(p.ikon) + '</span>' + p.judul + '</span></h3><div class="info-khusus">Kamu sudah pernah dinyatakan darah tinggi. Yang terpenting sekarang: rutin cek tensi dan kontrol ke puskesmas, serta minum obat sesuai anjuran.</div>';
        wadah.appendChild(el);
        return;
      }
      el.innerHTML = '<h3><span class="judul-ik"><span class="ikon-bulat w-ik-' + p.warna + '">' + ikon(p.ikon) + '</span>' + p.judul + '</span>' + lencana + '</h3><p class="kalimat"></p>' +
        '<div class="kanvas"><canvas role="img"></canvas></div><div class="banding"></div>' +
        (p.id === 'mental' ? '<p class="bantu" style="margin:8px 0 0">Skrining PHQ-4 (0–12): normal 0–2, ringan 3–5, sedang 6–8, berat 9–12.</p>' : '') +
        (p.id === 'imt' ? '<p class="bantu" style="margin:8px 0 0">IMT normal 18,5–25 (Kemenkes). Di atas 27 termasuk obesitas.</p>' : '') +
        (p.id === 'jantung' ? '<p class="bantu jantung-catatan" style="margin:8px 0 0"></p>' : '');
      wadah.appendChild(el);
      state.grafik[p.id] = buatGrafik($('canvas', el), p, h, true);
    });
  }

  function kotakBanding(judul, a, b, selisih, satuan) {
    var d = '';
    if (selisih != null) {
      var bulat = Math.round(selisih * 10) / 10;
      if (bulat < 0) d = '<em class="delta turun">' + ikon('turun') + 'turun ' + angka(-bulat) + satuan + '</em>';
      else if (bulat > 0) d = '<em class="delta naik">' + ikon('naik') + 'naik ' + angka(bulat) + satuan + '</em>';
      else d = '<em class="delta sama">sama</em>';
    }
    return '<div class="w-' + a.warna + '"><span>Kalau tetap</span><strong>' + a.nilai + '</strong>' + a.kat + '</div>' +
      '<div class="w-' + b.warna + '"><span>Pengaturanmu</span><strong>' + b.nilai + '</strong>' + b.kat + d + '</div>';
  }

  function perbaruiTeks(h) {
    var i = state.tahun, T = h.tetap[i], B = h.diperbaiki[i], u = 'usia ' + T.usia;
    var el;
    el = $('#kartu-diabetes');
    $('.kalimat', el).innerHTML = 'Di ' + u + ', sekitar <strong>' + T.diabetes.persen + ' dari 100 orang</strong> dengan kebiasaan sepertimu terkena diabetes dalam 10 tahun. Dengan pengaturanmu: <strong>' + B.diabetes.persen + ' dari 100</strong>.';
    $('.banding', el).innerHTML = kotakBanding(u, { warna: T.diabetes.warna, nilai: pct(T.diabetes.persen), kat: T.diabetes.kategori }, { warna: B.diabetes.warna, nilai: pct(B.diabetes.persen), kat: B.diabetes.kategori }, B.diabetes.persen - T.diabetes.persen, ' poin');

    el = $('#kartu-jantung');
    var cat = $('.jantung-catatan', el);
    if (T.jantung) {
      $('.kalimat', el).innerHTML = 'Di ' + u + ', risiko serangan jantung atau stroke dalam 10 tahun sekitar <strong>' + pct(T.jantung.persen) + '</strong>. Dengan pengaturanmu: <strong>' + pct(B.jantung.persen) + '</strong>.';
      $('.banding', el).innerHTML = kotakBanding(u, { warna: T.jantung.warna, nilai: pct(T.jantung.persen), kat: T.jantung.kategori }, { warna: B.jantung.warna, nilai: pct(B.jantung.persen), kat: B.jantung.kategori }, B.jantung.persen - T.jantung.persen, ' poin');
    } else {
      $('.kalimat', el).innerHTML = 'Di ' + u + ', model risiko jantung belum bisa dipakai karena hanya berlaku untuk usia 30–74 tahun. Geser mesin waktu ke usia 30 ke atas.';
      $('.banding', el).innerHTML = '';
    }
    cat.textContent = !h.tetap[0].jantung ? 'Risiko jantung baru dihitung mulai usia 30.' : (idxJantung(h.tetap) < h.tetap.length - 1 ? 'Model ini hanya berlaku sampai usia 74.' : '');

    el = $('#kartu-hipertensi');
    if (!T.hipertensi.terdiagnosis) {
      $('.kalimat', el).innerHTML = 'Skor faktor risiko darah tinggi di ' + u + ': <strong>' + T.hipertensi.skor + ' dari 15 (' + T.hipertensi.kategori.toLowerCase() + ')</strong>. Dengan pengaturanmu: <strong>' + B.hipertensi.skor + ' (' + B.hipertensi.kategori.toLowerCase() + ')</strong>.';
      $('.banding', el).innerHTML = kotakBanding(u, { warna: T.hipertensi.warna, nilai: T.hipertensi.skor + '/15', kat: T.hipertensi.kategori }, { warna: B.hipertensi.warna, nilai: B.hipertensi.skor + '/15', kat: B.hipertensi.kategori }, B.hipertensi.skor - T.hipertensi.skor, ' poin');
    }

    el = $('#kartu-mental');
    $('.kalimat', el).innerHTML = 'Perkiraan skor kesehatan mental di ' + u + ': <strong>' + angka(T.mental.skor) + ' dari 12 (' + T.mental.kategori.toLowerCase() + ')</strong>. Dengan pengaturanmu: <strong>' + angka(B.mental.skor) + ' (' + B.mental.kategori.toLowerCase() + ')</strong>.';
    $('.banding', el).innerHTML = kotakBanding(u, { warna: T.mental.warna, nilai: angka(T.mental.skor) + '/12', kat: T.mental.kategori }, { warna: B.mental.warna, nilai: angka(B.mental.skor) + '/12', kat: B.mental.kategori }, B.mental.skor - T.mental.skor, ' poin');

    el = $('#kartu-imt');
    $('.kalimat', el).innerHTML = 'Di ' + u + ', berat badanmu diperkirakan <strong>' + angka(T.bb) + ' kg</strong> (IMT ' + angka(T.imt) + '). Dengan pengaturanmu: <strong>' + angka(B.bb) + ' kg</strong> (IMT ' + angka(B.imt) + ').';
    $('.banding', el).innerHTML = kotakBanding(u, { warna: T.warnaImt, nilai: 'IMT ' + angka(T.imt), kat: T.kategoriImt }, { warna: B.warnaImt, nilai: 'IMT ' + angka(B.imt), kat: B.kategoriImt }, B.bb - T.bb, ' kg');
  }

  /* ================= MESIN WAKTU ================= */
  var KI_MW = { tinggi: ['ki-cemas', 'kalau tetap, risikomu tinggi'], sedang: ['ki-jempol', 'kalau tetap, risikomu sedang'], rendah: ['ki-rayakan', 'kalau tetap, risikomu rendah'] };
  function perbaruiMesinWaktu(h) {
    var i = state.tahun, t = h.tetap[i], k = KI_MW[tingkatTitik(t)];
    $('#mw-usia').textContent = 'Usia ' + t.usia + (i === 0 ? ' (sekarang)' : ' (' + i + ' tahun lagi)');
    $('#mw-ket').textContent = k[1];
    var img = $('#mw-ki');
    if (img.getAttribute('src') !== gambarKi(k[0])) img.src = gambarKi(k[0]);
    $('#mw-tahun').value = i;
    $('#mw-tahun').style.setProperty('--isi', (i / 20 * 100) + '%');
  }
  function aturTahun(i) {
    state.tahun = i;
    Object.keys(state.grafik).forEach(function (k) { state.grafik[k].update('none'); });
    perbaruiTeks(state.hasil);
    perbaruiMesinWaktu(state.hasil);
  }
  $('#mw-tahun').addEventListener('input', function (e) { hentikanPutar(); aturTahun(+e.target.value); });
  $('#mw-tahun').addEventListener('change', getar);
  var timerPutar = null;
  function hentikanPutar() {
    if (!timerPutar) return;
    clearInterval(timerPutar); timerPutar = null;
    $('#mw-ikon').setAttribute('d', 'M8 5v14l11-7z');
    $('#mw-putar').setAttribute('aria-label', 'Putar mesin waktu');
  }
  $('#mw-putar').addEventListener('click', function () {
    getar();
    if (timerPutar) { hentikanPutar(); return; }
    if (state.tahun >= 20) aturTahun(0);
    $('#mw-ikon').setAttribute('d', 'M7 5h4v14H7zM13 5h4v14h-4z');
    $('#mw-putar').setAttribute('aria-label', 'Jeda mesin waktu');
    timerPutar = setInterval(function () {
      if (state.tahun >= 20) { hentikanPutar(); return; }
      aturTahun(state.tahun + 1);
    }, 180);
  });

  /* ================= HASIL: BANGUN & PERBARUI ================= */
  function renderRapor(h) {
    var t = h.tetap[0];
    $('#rapor-imt').textContent = 'Usia ' + t.usia + ' · IMT ' + angka(h.imtSekarang);
    var kotak = [
      { id: 'diabetes', ikon: 'tetes', nama: 'Diabetes', warna: t.diabetes.warna, nilai: t.diabetes.kategori },
      t.jantung ? { id: 'jantung', ikon: 'jantung', nama: 'Jantung', warna: t.jantung.warna, nilai: pct(t.jantung.persen) }
                : { id: 'jantung', ikon: 'jantung', nama: 'Jantung', warna: 'abu', nilai: 'Mulai usia 30' },
      t.hipertensi.terdiagnosis ? { id: 'hipertensi', ikon: 'pengukur', nama: 'Tensi', warna: 'merah', nilai: 'Terdiagnosis' }
                : { id: 'hipertensi', ikon: 'pengukur', nama: 'Tensi', warna: t.hipertensi.warna, nilai: t.hipertensi.kategori },
      { id: 'mental', ikon: 'mental', nama: 'Mental', warna: t.mental.warna, nilai: t.mental.kategori },
      { id: 'imt', ikon: 'timbangan', nama: 'Berat', warna: t.warnaImt, nilai: t.kategoriImt }
    ];
    $('#rapor').innerHTML = kotak.map(function (k) {
      return '<button type="button" class="rapor-kotak r-' + k.warna + '" data-ke-kartu="kartu-' + k.id + '">' + ikon(k.ikon) +
        '<span class="rapor-nama">' + k.nama + '</span><strong>' + k.nilai + '</strong></button>';
    }).join('');
    $$('#rapor .rapor-kotak').forEach(function (b) {
      b.addEventListener('click', function () { getar(); gulirKe($('#' + b.dataset.keKartu)); });
    });
  }

  /* ================= TAB NAVIGASI HASIL ================= */
  function gulirKe(el) {
    if (!el) return;
    var y = el.getBoundingClientRect().top + window.scrollY - 70;
    window.scrollTo({ top: y, behavior: gerakDikurangi ? 'auto' : 'smooth' });
  }
  $$('.tab-hasil a').forEach(function (a) {
    a.addEventListener('click', function (e) { e.preventDefault(); getar(); gulirKe($(a.getAttribute('href'))); });
  });
  function tandaiTab() {
    if (!$('[data-layar="hasil"]').classList.contains('aktif')) return;
    var aktif = 'sek-ringkasan';
    ['sek-ringkasan', 'sek-coba', 'sek-grafik', 'sek-tantangan'].forEach(function (id) {
      if ($('#' + id).getBoundingClientRect().top < 140) aktif = id;
    });
    if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 4) aktif = 'sek-tantangan';
    $$('.tab-hasil a').forEach(function (a) {
      var on = a.getAttribute('href') === '#' + aktif;
      if (on && !a.classList.contains('aktif')) { var nav = a.parentNode; nav.scrollTo({ left: a.offsetLeft - nav.clientWidth / 2 + a.clientWidth / 2, behavior: 'smooth' }); }
      a.classList.toggle('aktif', on);
    });
  }
  var rafTab = null;
  window.addEventListener('scroll', function () {
    if (rafTab) return;
    rafTab = requestAnimationFrame(function () { rafTab = null; tandaiTab(); });
  }, { passive: true });

  function bangunHasil() {
    var j = state.jawaban;
    var h = S.hitung(j, null);
    state.ubah = JSON.parse(JSON.stringify(h.ubah));
    state.tahun = 20;
    state.hasil = h;
    state.tantanganDipilih = [];
    $('#kode').textContent = state.kode;
    renderKi(h);
    renderRapor(h);
    bangunCoba();
    bangunGrafik(h);
    perbaruiTeks(h);
    perbaruiMesinWaktu(h);
    renderDampak(h);
    renderPilihTantangan(h);
    renderSaran(h);
    $('#btn-baru').textContent = state.mode === 'petugas' ? 'Responden berikutnya' : 'Ulangi dari awal';
    state.tingkatBaik = tingkatTitik(h.diperbaiki[20]);
    pembukaan(h);
    simpanRekaman();
  }

  function perbarui() {
    var h = S.hitung(state.jawaban, state.ubah);
    state.hasil = h;
    PENYAKIT.forEach(function (p) {
      var g = state.grafik[p.id]; if (!g) return;
      g.data.datasets[1].data = h.diperbaiki.map(p.nilai);
      var b = p.batas(h); g.options.scales.y.min = b.min; g.options.scales.y.max = b.max;
      g.update('none');
    });
    perbaruiTeks(h);
    perbaruiMesinWaktu(h);
    var tb = tingkatTitik(h.diperbaiki[20]);
    if (tb === 'rendah' && state.tingkatBaik !== 'rendah') konfeti(60);
    state.tingkatBaik = tb;
    simpanTertunda();
  }

  /* ================= PEMBUKAAN HASIL ================= */
  function pembukaan(h) {
    $$('[data-layar="hasil"] .bertahap').forEach(function (el, i) {
      el.classList.remove('muncul'); void el.offsetWidth;
      el.style.setProperty('--tunda', Math.min(i, 8) * 90 + 'ms');
      el.classList.add('muncul');
    });
    $$('[data-layar="hasil"] [data-naik], #grafik-daftar .banding strong').forEach(hitungNaik);
    if (tingkatKi(h) === 'rendah') setTimeout(function () { konfeti(120); }, 500);
  }
  function hitungNaik(el) {
    if (gerakDikurangi) return;
    var asli = el.textContent, m = asli.match(/\d+(?:[.,]\d+)?/);
    if (!m) return;
    var target = parseFloat(m[0].replace('.', '').replace(',', '.')), desimal = m[0].indexOf(',') !== -1 ? 1 : 0;
    var mulai = performance.now(), lama = 900;
    (function langkah(t) {
      var p = Math.min(1, (t - mulai) / lama), e = 1 - Math.pow(1 - p, 3);
      el.textContent = asli.replace(m[0], angka(target * e, desimal));
      if (p < 1) requestAnimationFrame(langkah); else el.textContent = asli;
    })(mulai);
  }
  function konfeti(jumlah) {
    if (gerakDikurangi) return;
    var c = document.createElement('canvas');
    c.className = 'konfeti';
    c.width = innerWidth * devicePixelRatio; c.height = innerHeight * devicePixelRatio;
    document.body.appendChild(c);
    var x = c.getContext('2d'), w = c.width, hh = c.height, warna = ['#2563eb', '#7c3aed', '#facc15', '#60a5fa', '#a78bfa'];
    var p = [];
    for (var i = 0; i < jumlah; i++) p.push({ x: w / 2 + (Math.random() - .5) * w * .3, y: hh * .35, vx: (Math.random() - .5) * 18 * devicePixelRatio, vy: (-Math.random() * 16 - 6) * devicePixelRatio, r: (4 + Math.random() * 5) * devicePixelRatio, a: Math.random() * 6, va: (Math.random() - .5) * .4, w: warna[i % warna.length] });
    var mulai = performance.now();
    (function gambar(t) {
      x.clearRect(0, 0, w, hh);
      p.forEach(function (q) {
        q.vy += .55 * devicePixelRatio; q.x += q.vx; q.y += q.vy; q.vx *= .99; q.a += q.va;
        x.save(); x.translate(q.x, q.y); x.rotate(q.a); x.fillStyle = q.w; x.fillRect(-q.r, -q.r / 2, q.r * 2, q.r); x.restore();
      });
      if (t - mulai < 2200) requestAnimationFrame(gambar); else c.remove();
    })(mulai);
  }

  /* ================= DAMPAK & SARAN ================= */
  function rincianDampak(d, h) {
    var a = h.tetap[h.tetap.length - 1], b = d.titik[d.titik.length - 1];
    var kandidat = [
      { s: a.diabetes.persen - b.diabetes.persen, t: 'risiko diabetes ' + a.diabetes.persen + '% → ' + b.diabetes.persen + '%' },
      { s: a.jantung && b.jantung ? a.jantung.persen - b.jantung.persen : 0, t: a.jantung && b.jantung ? 'risiko jantung ' + angka(a.jantung.persen) + '% → ' + angka(b.jantung.persen) + '%' : '' },
      { s: ((a.hipertensi.skor || 0) - (b.hipertensi.skor || 0)) * 2, t: 'skor darah tinggi ' + a.hipertensi.skor + ' → ' + b.hipertensi.skor },
      { s: ((a.mental.skor || 0) - (b.mental.skor || 0)) * 2, t: 'skor mental ' + angka(a.mental.skor) + ' → ' + angka(b.mental.skor) },
      { s: (a.imt - b.imt) * 2, t: 'berat ' + angka(a.bb) + ' → ' + angka(b.bb) + ' kg' }
    ].filter(function (x) { return x.s > 0; }).sort(function (x, y) { return y.s - x.s; });
    return 'Di usia ' + a.usia + ': ' + kandidat.slice(0, 2).map(function (x) { return x.t; }).join(', ');
  }
  function renderDampak(h) {
    if (!h.dampakTeratas.length) { $('#blok-dampak').hidden = true; return; }
    $('#blok-dampak').hidden = false;
    $('#dampak').innerHTML = h.dampakTeratas.map(function (d) {
      return '<li><strong>' + d.label + '</strong><span>' + rincianDampak(d, h) + '</span></li>';
    }).join('');
  }
  function renderSaran(h) {
    var j = state.jawaban, s = h.tetap[0], out = [];
    var tinggi = s.diabetes.skor >= 12 || (s.jantung && s.jantung.persen >= 10) || (!s.hipertensi.terdiagnosis && s.hipertensi.skor >= 7);
    if (tinggi) out.push('<strong>Risikomu saat ini sudah perlu perhatian.</strong> Sebaiknya periksa tekanan darah dan gula darah di puskesmas atau Posbindu terdekat.');
    if (s.mental.skor >= 6) out.push('<strong>Kesehatan mentalmu perlu perhatian.</strong> Ceritakan bebanmu ke orang terdekat, atau konsultasi ke puskesmas / layanan konseling (SEJIWA 119 ext. 8).');
    else if (s.mental.skor >= 3) out.push('Skor kesehatan mentalmu tergolong ringan. Jaga tidur 7–8 jam dan luangkan waktu untuk aktivitas yang menenangkan pikiran.');
    if (j.c1 === 'belum' || j.c3 === 'belum') out.push('Kamu belum pernah cek tensi atau gula darah. Pemeriksaan ini bisa dilakukan gratis di Posbindu atau puskesmas.');
    if (j.c1 === 'ya' || j.c3 === 'ya') out.push('Karena sudah pernah dinyatakan darah tinggi atau gula darah tinggi, rutinlah kontrol ke fasilitas kesehatan.');
    if (!out.length) out.push('Pertahankan kebiasaan baikmu, dan tetap cek kesehatan rutin minimal setahun sekali.');
    out.push('Ingat: ini perkiraan, bukan diagnosis.');
    $('#saran').innerHTML = out.map(function (p) { return '<p>' + p + '</p>'; }).join('');
  }

  /* ================= TANTANGAN 7 HARI ================= */
  function tanggalIni(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function hariKe(tg) {
    var a = new Date(tg.mulai + 'T00:00:00'), b = new Date(tanggalIni() + 'T00:00:00');
    return Math.round((b - a) / 86400000) + 1;
  }
  function tanggalHari(tg, n) {
    var a = new Date(tg.mulai + 'T00:00:00'); a.setDate(a.getDate() + n - 1); return tanggalIni(a);
  }
  function bacaTg() { try { return JSON.parse(localStorage.getItem(APP.kunciTantangan)); } catch (e) { return null; } }
  function tulisTg(tg) { try { if (tg) localStorage.setItem(APP.kunciTantangan, JSON.stringify(tg)); else localStorage.removeItem(APP.kunciTantangan); } catch (e) { /* diblokir */ } }

  function renderPilihTantangan(h) {
    var blok = $('#blok-tantangan');
    var calon = h.dampakTeratas.length ? h.dampakTeratas.map(function (d) { return { id: d.id, label: d.label }; }) : h.targetRelevan.slice(0, 3);
    if (!calon.length) { blok.hidden = true; return; }
    blok.hidden = false;
    var petugas = state.mode === 'petugas';
    blok.innerHTML = '<h3>Tantangan 7 hari</h3>' +
      '<p class="bantu">' + (petugas ? 'Pilih 1–3 perubahan untuk dicoba warga selama seminggu, lalu kirim daftarnya ke WhatsApp warga.' : 'Pilih 1–3 perubahan, lalu centang setiap hari selama 7 hari. Ki\' akan menemanimu.') + '</p>' +
      '<div class="chip-daftar">' + calon.map(function (c) { return '<button type="button" class="chip" aria-pressed="false" data-id="' + c.id + '">' + c.label + '</button>'; }).join('') + '</div>' +
      '<button type="button" class="tombol utama" id="btn-mulai-tg" disabled>' + (petugas ? 'Kirim tantangan ke WhatsApp' : 'Mulai tantangan') + '</button>';
    $$('.chip', blok).forEach(function (b) {
      b.addEventListener('click', function () {
        var on = b.getAttribute('aria-pressed') === 'true';
        var aktif = $$('.chip[aria-pressed="true"]', blok).length;
        if (!on && aktif >= 3) { b.classList.add('goyang'); setTimeout(function () { b.classList.remove('goyang'); }, 400); return; }
        b.setAttribute('aria-pressed', on ? 'false' : 'true'); getar();
        state.tantanganDipilih = $$('.chip[aria-pressed="true"]', blok).map(function (x) { return x.dataset.id; });
        $('#btn-mulai-tg').disabled = state.tantanganDipilih.length === 0;
      });
    });
    $('#btn-mulai-tg').addEventListener('click', function () {
      var item = calon.filter(function (c) { return state.tantanganDipilih.indexOf(c.id) !== -1; });
      simpanRekaman();
      if (petugas) {
        var teks = "Tantangan 7 hari dari Ragaku:\n" + item.map(function (c, i) { return (i + 1) + '. ' + c.label; }).join('\n') + '\n\nCentang setiap hari yang berhasil. Cek kebiasaanta, lihat masa depanta.';
        window.open('https://wa.me/?text=' + encodeURIComponent(teks), '_blank', 'noopener');
        return;
      }
      tulisTg({ mulai: tanggalIni(), item: item, centang: {}, kode: state.kode });
      konfeti(50);
      tampilkan('tantangan');
      renderTantangan();
    });
  }

  var TG_KI = {
    awal: ['ki-menyapa', 'Ayo mulai tantangan hari ini!', 'Centang yang sudah kamu lakukan hari ini.'],
    sebagian: ['ki-jempol', 'Sedikit lagi untuk hari ini!', 'Tinggal beberapa lagi, kamu pasti bisa.'],
    selesaiHari: ['ki-rayakan', 'Tantangan hari ini selesai!', 'Sampai jumpa besok, ya.'],
    tamat: ['ki-rayakan', 'Kamu menuntaskan tantangan 7 hari!', 'Kebiasaan baru sudah mulai terbentuk. Pertahankan!'],
    lewat: ['ki-jempol', 'Tantangan 7 hari sudah berakhir.', 'Isi ulang Ragaku untuk memulai tantangan baru.']
  };
  function renderTantangan() {
    var tg = bacaTg();
    if (!tg) { tampilkan('beranda'); return; }
    var n = hariKe(tg), hariIni = tanggalIni();
    var penuh = function (tgl) { var c = tg.centang[tgl] || []; return tg.item.every(function (it) { return c.indexOf(it.id) !== -1; }); };
    var selesai = 0; for (var d = 1; d <= 7; d++) if (penuh(tanggalHari(tg, d))) selesai++;
    var cHariIni = tg.centang[hariIni] || [];
    var k = selesai === 7 ? TG_KI.tamat : n > 7 ? TG_KI.lewat : penuh(hariIni) ? TG_KI.selesaiHari : cHariIni.length ? TG_KI.sebagian : TG_KI.awal;
    $('#tg-ki').innerHTML = '<img src="' + gambarKi(k[0]) + '" alt="Ki\'" width="112" height="112"><div><div class="pesan-ki">' + k[1] + '</div><div class="sub-ki">' + k[2] + '</div></div>';
    $('#tg-bar').style.width = (selesai / 7 * 100) + '%';
    $('#tg-ket').textContent = (n <= 7 ? 'Hari ke-' + n + ' dari 7. ' : '') + selesai + ' dari 7 hari tuntas.';
    var html = '<div class="tg-tabel"><div class="tg-baris tg-kepala"><span></span>';
    for (d = 1; d <= 7; d++) html += '<span class="' + (d === n ? 'hari-ini' : '') + '">H' + d + '</span>';
    html += '</div>';
    tg.item.forEach(function (it) {
      html += '<div class="tg-baris"><span class="tg-label">' + it.label + '</span>';
      for (var d2 = 1; d2 <= 7; d2++) {
        var tgl = tanggalHari(tg, d2), sudah = (tg.centang[tgl] || []).indexOf(it.id) !== -1, depan = d2 > n;
        html += '<button type="button" class="tg-cek' + (sudah ? ' sudah' : '') + (d2 === n ? ' hari-ini' : '') + '" data-tgl="' + tgl + '" data-id="' + it.id + '"' +
          (depan ? ' disabled' : '') + ' aria-pressed="' + sudah + '" aria-label="' + it.label + ', hari ' + d2 + '"></button>';
      }
      html += '</div>';
    });
    html += '</div><p class="bantu" style="margin:10px 0 0">Lupa mencentang kemarin? Boleh menyusul.</p>';
    $('#tg-grid').innerHTML = html;
    $$('.tg-cek', $('#tg-grid')).forEach(function (b) {
      b.addEventListener('click', function () {
        var t = bacaTg(), c = t.centang[b.dataset.tgl] || [], i = c.indexOf(b.dataset.id);
        if (i === -1) c.push(b.dataset.id); else c.splice(i, 1);
        t.centang[b.dataset.tgl] = c; tulisTg(t); getar();
        var sebelum = selesai;
        renderTantangan();
        var sesudah = 0, tt = bacaTg(); for (var d3 = 1; d3 <= 7; d3++) { var cc = tt.centang[tanggalHari(tt, d3)] || []; if (tt.item.every(function (it) { return cc.indexOf(it.id) !== -1; })) sesudah++; }
        if (sesudah > sebelum) konfeti(sesudah === 7 ? 160 : 50);
      });
    });
    $('#tg-lencana').hidden = selesai !== 7;
    $('#tg-baru').hidden = !(selesai === 7 || n > 7);
    $('#tg-henti').textContent = 'Hentikan tantangan';
    $('#tg-henti').dataset.yakin = '';
  }
  $('#tg-henti').addEventListener('click', function () {
    var b = $('#tg-henti');
    if (!b.dataset.yakin) { b.dataset.yakin = '1'; b.textContent = 'Yakin? Ketuk sekali lagi untuk menghentikan'; return; }
    tulisTg(null); tampilkan('beranda');
  });
  $('#tg-baru').addEventListener('click', function () { tulisTg(null); resetForm(); tampilkan('beranda'); });
  $('#btn-tg-lanjut').addEventListener('click', function () { tampilkan('tantangan'); renderTantangan(); });
  function perbaruiKartuTantangan() {
    var tg = bacaTg(), b = $('#btn-tg-lanjut');
    if (!tg) { b.hidden = true; return; }
    var n = hariKe(tg);
    b.hidden = false;
    $('#tg-lanjut-ket').textContent = n <= 7 ? 'Hari ke-' + n + ' dari 7' : 'Lihat hasil tantanganmu';
  }

  /* ================= SIMPAN ANONIM (ANTREAN LOKAL) ================= */
  function bacaAntrean() { try { return JSON.parse(localStorage.getItem(APP.kunciAntrean)) || []; } catch (e) { return []; } }
  function tulisAntrean(a) { try { localStorage.setItem(APP.kunciAntrean, JSON.stringify(a)); } catch (e) { /* penuh/diblokir */ } }
  var timerSimpan = null;
  function simpanTertunda() { clearTimeout(timerSimpan); timerSimpan = setTimeout(simpanRekaman, 1500); }
  function simpanRekaman() {
    clearTimeout(timerSimpan);
    var h = state.hasil, pilih = S.KONFIG.titikTahun;
    var ringkas = function (arr) {
      return pilih.map(function (i) { var t = arr[i]; return { usia: t.usia, imt: t.imt, diabetes: t.diabetes.persen, jantung: t.jantung ? t.jantung.persen : null, hipertensi: t.hipertensi.skor, mental: t.mental.skor }; });
    };
    var rek = {
      kode: state.kode, waktu: new Date().toISOString(), mode: state.mode, lokasi: state.lokasi,
      jawaban: state.jawaban, targetAktif: S.daftarUbah(state.jawaban, state.ubah), coba: state.ubah,
      tantangan: state.tantanganDipilih, tetap: ringkas(h.tetap), diperbaiki: ringkas(h.diperbaiki), terkirim: false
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
        var waktuKirim = {};
        belum.forEach(function (r) { waktuKirim[r.kode] = r.waktu; });
        var a = bacaAntrean().map(function (r) { if (kode.indexOf(r.kode) !== -1 && r.waktu === waktuKirim[r.kode]) r.terkirim = true; return r; });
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
  perbaruiKartuTantangan();

  /* ================= BAGIKAN ================= */
  function teksRingkas() {
    var h = state.hasil, a = h.tetap[h.tetap.length - 1], b = h.diperbaiki[h.diperbaiki.length - 1];
    var baris = [
      "Hasil Ragaku — perkiraan di usia " + a.usia + ':',
      '',
      '- Diabetes: ' + a.diabetes.persen + '% → ' + b.diabetes.persen + '% kalau kebiasaan diperbaiki'
    ];
    var ij = idxJantung(h.tetap);
    if (ij !== -1) baris.push('- Jantung (usia ' + h.tetap[ij].usia + '): ' + angka(h.tetap[ij].jantung.persen) + '% → ' + angka(h.diperbaiki[ij].jantung.persen) + '%');
    if (!a.hipertensi.terdiagnosis) baris.push('- Skor darah tinggi: ' + a.hipertensi.skor + '/15 → ' + b.hipertensi.skor + '/15');
    baris.push('- Kesehatan mental: ' + angka(a.mental.skor) + '/12 → ' + angka(b.mental.skor) + '/12');
    baris.push('- Berat badan: ' + angka(a.bb) + ' kg → ' + angka(b.bb) + ' kg');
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
    gbr.src = gambarKi(k.img);
  });

  function gambarHasil(h, ki) {
    var c = document.createElement('canvas'), W = 1080, H = 1460;
    c.width = W; c.height = H;
    var x = c.getContext('2d'), a = h.tetap[h.tetap.length - 1], b = h.diperbaiki[h.diperbaiki.length - 1];
    var f = '"Plus Jakarta Sans", system-ui, sans-serif';
    x.fillStyle = '#f5f7ff'; x.fillRect(0, 0, W, H);
    var g = x.createLinearGradient(0, 0, W, 300); g.addColorStop(0, '#2563eb'); g.addColorStop(1, '#7c3aed');
    x.fillStyle = g; x.fillRect(0, 0, W, 300);
    if (ki) x.drawImage(ki, W - 330, 20, 290, 290 * ki.height / ki.width);
    x.fillStyle = '#fff'; x.font = '800 84px ' + f; x.fillText("Ragaku", 70, 140);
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
      ['Kesehatan mental', angka(a.mental.skor) + '/12', angka(b.mental.skor) + '/12'],
      ['Berat badan', angka(a.bb) + ' kg', angka(b.bb) + ' kg']
    ];
    baris.forEach(function (r, i) {
      var y = 490 + i * 114;
      x.fillStyle = '#fff'; x.beginPath();
      if (x.roundRect) x.roundRect(60, y, W - 120, 96, 22); else x.rect(60, y, W - 120, 96);
      x.fill();
      x.fillStyle = '#0f172a'; x.font = '700 36px ' + f; x.fillText(r[0], 96, y + 61);
      x.fillStyle = APP.warnaTetap; x.font = '800 40px ' + f; x.fillText(r[1], 560, y + 63);
      x.fillStyle = APP.warnaBaik; x.fillText(r[2], 840, y + 63);
    });

    var y0 = 1110;
    if (h.dampakTeratas.length) {
      x.fillStyle = '#6d28d9'; x.font = '800 34px ' + f; x.fillText('Perubahan paling berdampak:', 70, y0);
      x.fillStyle = '#0f172a'; x.font = '600 32px ' + f;
      h.dampakTeratas.forEach(function (d, i) { x.fillText((i + 1) + '. ' + d.label, 90, y0 + 58 + i * 50); });
    }
    x.fillStyle = '#475569'; x.font = '500 26px ' + f;
    x.fillText('Perkiraan edukatif, bukan diagnosis. Periksa rutin ke puskesmas/Posbindu.', 70, H - 60);

    var link = document.createElement('a');
    link.download = 'hasil-ragaku-' + state.kode + '.png';
    link.href = c.toDataURL('image/png');
    link.click();
  }

  /* ================= RESPONDEN BERIKUTNYA ================= */
  function resetForm() {
    state.pilihan = { mode: state.mode };
    state.jawaban = null; state.kode = null; state.ubah = null; state.hasil = null; state.tantanganDipilih = [];
    $$('.pilihan').forEach(function (g) {
      if (g.dataset.nama === 'mode') return;
      $$('button', g).forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
    });
    ['usia', 'bb', 'tb', 'lp'].forEach(function (id) { $('#' + id).value = ''; });
    $('#lp').disabled = false; $('#lp-tidak-tahu').checked = false;
    $('#d2').value = 10; $('#out-d2').textContent = '10'; $('#blok-d2').hidden = true;
    $('#d4').value = 60; perbaruiD4(false);
    $('#cek-setuju').checked = false; $('#btn-setuju').disabled = true;
    $$('.kosong').forEach(function (k) { k.classList.remove('kosong'); });
    $$('.galat').forEach(function (g) { g.classList.remove('tampil'); });
  }
  $('#btn-baru').addEventListener('click', function () {
    simpanRekaman();
    resetForm();
    // lokasi dipertahankan untuk mode petugas (satu sesi kegiatan)
    tampilkan(state.mode === 'petugas' ? 'persetujuan' : 'beranda');
  });
})();
