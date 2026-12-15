/*
 * Ragaku — rumus skor risiko
 * --------------------------------------------------------------
 * Semua angka yang bisa diubah mahasiswa kesmas ada di objek KONFIG.
 * Bagian bertanda [CEK] masih nilai default dan menunggu konfirmasi.
 * Sumber: FINDRISC (Lindström & Tuomilehto 2003);
 *         Framingham non-lab (D'Agostino dkk., Circulation 2008).
 */
(function (root) {
  'use strict';

  var KONFIG = {
    // [CEK] Batas FINDRISC versi asli Finlandia
    findrisc: {
      imt: [25, 30],                   // <25 → 0, 25–30 → 1, >30 → 3
      lpLaki: [94, 102],               // <94 → 0, 94–102 → 3, >102 → 4
      lpPerempuan: [80, 88],
      // perkiraan poin lingkar pinggang dari IMT bila warga tidak tahu [CEK]
      poinLpDariImt: function (imt) { return imt < 25 ? 0 : imt <= 30 ? 3 : 4; },
      // kategori → perkiraan risiko 10 tahun (%)
      kategori: [
        { maks: 6, nama: 'Rendah', persen: 1, warna: 'hijau' },
        { maks: 11, nama: 'Sedikit meningkat', persen: 4, warna: 'hijau' },
        { maks: 14, nama: 'Sedang', persen: 17, warna: 'kuning' },
        { maks: 20, nama: 'Tinggi', persen: 33, warna: 'oranye' },
        { maks: 99, nama: 'Sangat tinggi', persen: 50, warna: 'merah' }
      ]
    },

    framingham: {
      usiaMin: 30, usiaMaks: 74,
      L: { usia: 3.11296, imt: 0.79277, sbp: 1.85508, sbpObat: 1.92672, rokok: 0.70953, dm: 0.53160, rata: 23.9388, s0: 0.88431 },
      P: { usia: 2.72107, imt: 0.51125, sbp: 2.81291, sbpObat: 2.88267, rokok: 0.61868, dm: 0.77763, rata: 26.0145, s0: 0.94833 },
      // [CEK] tekanan sistolik pengganti karena hanya wawancara
      sbpPengganti: { tidak: 120, belum: 125, yaTanpaObat: 145, yaDenganObat: 140 },
      batasWarna: [10, 20]             // <10 hijau, 10–20 kuning, >20 merah
    },

    // [CEK] Skor hipertensi edukatif (0–15)
    hipertensi: {
      kategori: [
        { maks: 3, nama: 'Rendah', warna: 'hijau' },
        { maks: 6, nama: 'Sedang', warna: 'kuning' },
        { maks: 9, nama: 'Tinggi', warna: 'oranye' },
        { maks: 99, nama: 'Sangat tinggi', warna: 'merah' }
      ]
    },

    // [CEK] Skor kesehatan mental PHQ-4 (0–12) + proyeksi kebiasaan
    mental: {
      kategori: [
        { maks: 2.49, nama: 'Normal', warna: 'hijau' },
        { maks: 5.49, nama: 'Ringan', warna: 'kuning' },
        { maks: 8.49, nama: 'Sedang', warna: 'oranye' },
        { maks: 99, nama: 'Berat', warna: 'merah' }
      ],
      tidurKurang5: 0.25,
      tidurKurang6: 0.12,
      tidurCukup: -0.15,
      tidurLebih: -0.05,
      olahragaKurang: 0.15,
      olahragaCukup: -0.12,
      olahragaBanyak: -0.22,
      aktifHarian: -0.05,
      tidakAktifHarian: 0.08,
      rokok: 0.15,
      tanpaSayur: 0.05,
      sayurCukup: -0.05,
      manisTinggi: 0.05
    },

    // [CEK] Perubahan berat badan per tahun (kg)
    berat: {
      dasar: 0.5, dasarUsia55: 0,
      olahragaKurang: 0.3,             // < 150 menit/minggu
      olahragaBanyak: -0.2,            // >= 300 menit/minggu
      manis2: 0.3, manis3: 0.5,
      tidurKurang: 0.2,                // < 6 jam
      tanpaSayur: 0.2,
      maksPerTahun: 0.8,               // batas atas kenaikan per tahun
      turunJikaGemuk: -0.5,            // skenario diperbaiki, IMT >= 25
      imtTargetTurun: 23,
      cmPinggangPerKg: 1               // asumsi: 1 kg ≈ 1 cm lingkar pinggang
    },

    // [CEK] Kategori IMT Kemenkes
    kategoriImt: [
      { maks: 18.49, nama: 'Kurus', warna: 'kuning' },
      { maks: 25, nama: 'Normal', warna: 'hijau' },
      { maks: 27, nama: 'Berat badan lebih', warna: 'oranye' },
      { maks: 999, nama: 'Obesitas', warna: 'merah' }
    ],

    titikTahun: [0, 10, 20],   // titik yang dikirim ke server
    tahunMaks: 20              // proyeksi dihitung tiap tahun 0..20
  };

  // urutan pilihan untuk slider coba-coba
  var SKALA = { d3: ['<5', '5-6', '7-8', '>8'], d7: ['0', '1-2', '3-4', '5+'], d9: ['0-1', '2-4', '5+'] };

  var TARGET = [
    { id: 'rokok', label: 'Berhenti merokok' },
    { id: 'olahraga', label: 'Olahraga 150 menit/minggu' },
    { id: 'sayur', label: 'Sayur + buah 3–4 porsi/hari' },
    { id: 'manis', label: 'Minuman manis maks. 1 gelas/hari' },
    { id: 'asin', label: 'Makanan asin/instan maks. 1x/minggu' },
    { id: 'tidur', label: 'Tidur 7–8 jam' },
    { id: 'berat', label: 'Turunkan berat badan pelan-pelan' }
  ];

  function hitungImt(bb, tb) {
    var m = tb / 100;
    return bb / (m * m);
  }

  function kategoriDari(daftar, nilai) {
    for (var i = 0; i < daftar.length; i++) if (nilai <= daftar[i].maks) return daftar[i];
    return daftar[daftar.length - 1];
  }

  /* ---------- Diabetes: FINDRISC ---------- */
  function findrisc(j, usia, imt, lp) {
    var k = KONFIG.findrisc, p = 0;
    p += usia < 45 ? 0 : usia < 55 ? 2 : usia < 65 ? 3 : 4;
    p += imt < k.imt[0] ? 0 : imt <= k.imt[1] ? 1 : 3;
    if (lp == null) {
      p += k.poinLpDariImt(imt);
    } else {
      var b = j.jk === 'L' ? k.lpLaki : k.lpPerempuan;
      p += lp < b[0] ? 0 : lp <= b[1] ? 3 : 4;
    }
    if (!j.d5) p += 2;
    if (!j.d6) p += 1;
    if (j.c2) p += 2;
    if (j.c3 === 'ya') p += 5;
    if (j.c4 === 'jauh') p += 3;
    if (j.c4 === 'dekat') p += 5;
    var kat = kategoriDari(k.kategori, p);
    return { skor: p, persen: kat.persen, kategori: kat.nama, warna: kat.warna };
  }

  /* ---------- Jantung: Framingham non-lab ---------- */
  function sbpPengganti(j) {
    var s = KONFIG.framingham.sbpPengganti;
    if (j.c1 === 'ya') return j.c2 ? { sbp: s.yaDenganObat, obat: true } : { sbp: s.yaTanpaObat, obat: false };
    if (j.c1 === 'belum') return { sbp: s.belum, obat: false };
    return { sbp: s.tidak, obat: false };
  }

  function framingham(j, usia, imt) {
    var f = KONFIG.framingham;
    if (usia < f.usiaMin || usia > f.usiaMaks) return null;
    var c = f[j.jk === 'L' ? 'L' : 'P'];
    var t = sbpPengganti(j);
    var jumlah = c.usia * Math.log(usia) + c.imt * Math.log(imt) +
      (t.obat ? c.sbpObat : c.sbp) * Math.log(t.sbp) +
      (j.d1 === 'ya' ? c.rokok : 0) + (j.c3 === 'ya' ? c.dm : 0);
    var risiko = 1 - Math.pow(c.s0, Math.exp(jumlah - c.rata));
    var persen = Math.round(risiko * 1000) / 10;
    var warna = persen < f.batasWarna[0] ? 'hijau' : persen <= f.batasWarna[1] ? 'kuning' : 'merah';
    var kategori = warna === 'hijau' ? 'Rendah' : warna === 'kuning' ? 'Sedang' : 'Tinggi';
    return { persen: persen, kategori: kategori, warna: warna };
  }

  /* ---------- Hipertensi: skor edukatif ---------- */
  function hipertensi(j, usia, imt) {
    if (j.c1 === 'ya') return { terdiagnosis: true, skor: null, kategori: 'Sudah terdiagnosis', warna: 'merah' };
    var p = 0;
    p += usia < 30 ? 0 : usia < 45 ? 1 : usia < 55 ? 2 : 3;
    p += imt < 23 ? 0 : imt < 25 ? 1 : imt < 30 ? 2 : 3;
    if (j.c5 === 'ya') p += 2;
    if (j.d1 === 'ya') p += 1;
    if (j.d4 < 150) p += 1;
    if (j.d9 === '2-4') p += 1;
    if (j.d9 === '5+') p += 2;
    if (j.d7 === '0' || j.d7 === '1-2') p += 1;
    if (j.d3 === '5-6') p += 1;
    if (j.d3 === '<5') p += 2;
    var kat = kategoriDari(KONFIG.hipertensi.kategori, p);
    return { terdiagnosis: false, skor: p, kategori: kat.nama, warna: kat.warna };
  }

  /* ---------- Kesehatan Mental: PHQ-4 + proyeksi kebiasaan ---------- */
  function mentalSkorAwal(j) {
    return (j.m1 || 0) + (j.m2 || 0) + (j.m3 || 0) + (j.m4 || 0);
  }

  function perubahanMental(j) {
    var m = KONFIG.mental, d = 0;
    if (j.d3 === '<5') d += m.tidurKurang5;
    else if (j.d3 === '5-6') d += m.tidurKurang6;
    else if (j.d3 === '7-8') d += m.tidurCukup;
    else d += m.tidurLebih;

    if (j.d4 < 150) d += m.olahragaKurang;
    else if (j.d4 >= 300) d += m.olahragaBanyak;
    else d += m.olahragaCukup;

    d += j.d5 ? m.aktifHarian : m.tidakAktifHarian;
    if (j.d1 === 'ya') d += m.rokok;
    if (j.d7 === '0') d += m.tanpaSayur;
    else if (j.d7 === '3-4' || j.d7 === '5+') d += m.sayurCukup;
    if (j.d8 >= 2) d += m.manisTinggi;
    return d;
  }

  function mentalDariSkor(skor) {
    var s = Math.max(0, Math.min(12, Math.round(skor * 10) / 10));
    var kat = kategoriDari(KONFIG.mental.kategori, s);
    return { skor: s, kategori: kat.nama, warna: kat.warna };
  }

  /* ---------- Obesitas: perubahan berat per tahun ---------- */
  function perubahanBerat(j, usia) {
    var b = KONFIG.berat, d = usia < 55 ? b.dasar : b.dasarUsia55;
    if (j.d4 < 150) d += b.olahragaKurang;
    else if (j.d4 >= 300) d += b.olahragaBanyak;
    if (j.d8 === 2) d += b.manis2;
    if (j.d8 >= 3) d += b.manis3;
    if (j.d3 === '<5' || j.d3 === '5-6') d += b.tidurKurang;
    if (j.d7 === '0') d += b.tanpaSayur;
    return Math.min(d, b.maksPerTahun);
  }

  /* ---------- Terapkan target "kebiasaan diperbaiki" ---------- */
  function terapkanTarget(j, target) {
    var n = JSON.parse(JSON.stringify(j));
    var on = function (id) { return target.indexOf(id) !== -1; };
    if (on('rokok') && n.d1 === 'ya') { n.d1 = 'berhenti'; n.d2 = 0; }
    if (on('olahraga')) { n.d4 = Math.max(n.d4, 150); n.d5 = true; }
    if (on('sayur')) { n.d6 = true; if (n.d7 === '0' || n.d7 === '1-2') n.d7 = '3-4'; }
    if (on('manis')) n.d8 = Math.min(n.d8, 1);
    if (on('asin')) n.d9 = '0-1';
    if (on('tidur') && (n.d3 === '<5' || n.d3 === '5-6')) n.d3 = '7-8';
    n._turunkanBerat = on('berat');
    return n;
  }

  /* ---------- Coba-coba: kebiasaan diatur bebas lewat slider ---------- */
  function ubahAwal(j) {
    return {
      rokok: j.d1 === 'ya' ? j.d2 : 0, olahraga: j.d4, manis: j.d8,
      sayur: SKALA.d7.indexOf(j.d7), asin: SKALA.d9.indexOf(j.d9), tidur: SKALA.d3.indexOf(j.d3), berat: false
    };
  }
  function ubahTarget(j) {
    var u = ubahAwal(j), rel = targetRelevan(j).map(function (t) { return t.id; });
    if (rel.indexOf('rokok') !== -1) u.rokok = 0;
    if (rel.indexOf('olahraga') !== -1) u.olahraga = Math.max(u.olahraga, 150);
    if (rel.indexOf('sayur') !== -1) u.sayur = Math.max(u.sayur, 2);
    if (rel.indexOf('manis') !== -1) u.manis = Math.min(u.manis, 1);
    if (rel.indexOf('asin') !== -1) u.asin = 0;
    if (rel.indexOf('tidur') !== -1 && u.tidur < 2) u.tidur = 2;
    if (rel.indexOf('berat') !== -1) u.berat = true;
    return u;
  }
  function terapkanUbah(j, u) {
    var n = JSON.parse(JSON.stringify(j));
    if (j.d1 === 'ya') { if (u.rokok <= 0) { n.d1 = 'berhenti'; n.d2 = 0; } else n.d2 = u.rokok; }
    n.d4 = u.olahraga; if (u.olahraga >= 150) n.d5 = true;
    n.d8 = u.manis;
    n.d7 = SKALA.d7[u.sayur]; if (u.sayur >= 2) n.d6 = true;
    n.d9 = SKALA.d9[u.asin];
    n.d3 = SKALA.d3[u.tidur];
    n._turunkanBerat = !!u.berat && hitungImt(j.bb, j.tb) >= 25;
    return n;
  }
  /* Daftar kebiasaan yang berbeda dari kebiasaan sekarang (untuk dicatat) */
  function daftarUbah(j, u) {
    var a = ubahAwal(j), out = [];
    ['rokok', 'olahraga', 'manis', 'sayur', 'asin', 'tidur', 'berat'].forEach(function (k) { if (a[k] !== u[k]) out.push(k); });
    return out;
  }

  /* Target mana saja yang benar-benar mengubah sesuatu untuk warga ini */
  function targetRelevan(j) {
    return TARGET.filter(function (t) {
      switch (t.id) {
        case 'rokok': return j.d1 === 'ya';
        case 'olahraga': return j.d4 < 150 || !j.d5;
        case 'sayur': return !j.d6 || j.d7 === '0' || j.d7 === '1-2';
        case 'manis': return j.d8 > 1;
        case 'asin': return j.d9 !== '0-1';
        case 'tidur': return j.d3 === '<5' || j.d3 === '5-6';
        case 'berat': return hitungImt(j.bb, j.tb) >= 25;
      }
      return false;
    });
  }

  /* ---------- Proyeksi satu skenario ---------- */
  function proyeksi(j) {
    var b = KONFIG.berat, maksTahun = KONFIG.tahunMaks;
    var bb = j.bb, skorM = mentalSkorAwal(j), titik = [];
    var dM = perubahanMental(j);
    for (var t = 0; t <= maksTahun; t++) {
      {
        var usia = j.usia + t;
        var imt = hitungImt(bb, j.tb);
        var lp = j.lp == null ? null : j.lp + (bb - j.bb) * b.cmPinggangPerKg;
        var katImt = kategoriDari(KONFIG.kategoriImt, imt);
        titik.push({
          tahun: t, usia: usia,
          bb: Math.round(bb * 10) / 10,
          imt: Math.round(imt * 10) / 10,
          kategoriImt: katImt.nama, warnaImt: katImt.warna,
          diabetes: findrisc(j, usia, imt, lp),
          jantung: framingham(j, usia, imt),
          hipertensi: hipertensi(j, usia, imt),
          mental: mentalDariSkor(skorM)
        });
      }
      // berat dan skor mental untuk tahun berikutnya
      var imtKini = hitungImt(bb, j.tb);
      var d;
      if (j._turunkanBerat && imtKini > b.imtTargetTurun) d = b.turunJikaGemuk;
      else if (j._turunkanBerat) d = Math.min(0, perubahanBerat(j, j.usia + t));
      else d = perubahanBerat(j, j.usia + t);
      bb += d;
      skorM = Math.max(0, Math.min(12, skorM + dM));
    }
    return titik;
  }

  /* Satu angka gabungan untuk mengurutkan dampak (makin besar makin buruk) */
  function bebanAkhir(titik) {
    var a = titik[titik.length - 1];
    return a.diabetes.persen + (a.jantung ? a.jantung.persen : 0) +
      (a.hipertensi.skor || 0) * 2 + (a.mental ? a.mental.skor * 2 : 0) + Math.max(0, a.imt - 23) * 2;
  }

  /* ---------- Hitung semuanya ---------- */
  function hitung(j, ubah) {
    var relevan = targetRelevan(j).map(function (t) { return t.id; });
    ubah = ubah || ubahTarget(j);
    var tetap = proyeksi(j);
    var baik = proyeksi(terapkanUbah(j, ubah));

    var bebanTetap = bebanAkhir(tetap);
    var dampak = relevan.map(function (id) {
      var p = proyeksi(terapkanTarget(j, [id]));
      return { id: id, label: TARGET.filter(function (t) { return t.id === id; })[0].label,
        selisih: bebanTetap - bebanAkhir(p), titik: p };
    }).filter(function (d) { return d.selisih > 0; })
      .sort(function (a, b) { return b.selisih - a.selisih; })
      .slice(0, 3);

    return {
      imtSekarang: Math.round(hitungImt(j.bb, j.tb) * 10) / 10,
      targetRelevan: TARGET.filter(function (t) { return relevan.indexOf(t.id) !== -1; }),
      ubah: ubah,
      tetap: tetap,
      diperbaiki: baik,
      dampakTeratas: dampak
    };
  }

  var api = {
    KONFIG: KONFIG, TARGET: TARGET, SKALA: SKALA, hitung: hitung,
    ubahAwal: ubahAwal, ubahTarget: ubahTarget, daftarUbah: daftarUbah,
    hitungImt: hitungImt, findrisc: findrisc, framingham: framingham, hipertensi: hipertensi,
    mentalSkorAwal: mentalSkorAwal, mentalDariSkor: mentalDariSkor
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SkorSehatki = api;
})(this);
