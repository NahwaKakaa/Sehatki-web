(function () {
  'use strict';
  var el = document.getElementById('data-grafik');
  if (!el || !window.Chart) return;
  var D = JSON.parse(el.textContent);
  Chart.defaults.font.family = '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  Chart.defaults.color = '#3d4744';

  // Tingkat risiko: batang bertumpuk 100% per penyakit
  var warnaTingkat = { Rendah: '#15803d', Sedang: '#ca8a04', Tinggi: '#b91c1c', Terdiagnosis: '#57534e' };
  var cT = document.getElementById('g-tingkat');
  if (cT) {
    var urut = D.urutTingkat.filter(function (t) { return D.tingkat.some(function (p) { return p.nilai[t] > 0; }); });
    new Chart(cT, {
      type: 'bar',
      data: {
        labels: D.tingkat.map(function (p) { return p.nama + ' (n=' + p.total + ')'; }),
        datasets: urut.map(function (t) {
          return {
            label: t, backgroundColor: warnaTingkat[t], borderColor: '#fff', borderWidth: 1,
            data: D.tingkat.map(function (p) { return p.total ? Math.round(p.nilai[t] / p.total * 100) : 0; })
          };
        })
      },
      options: {
        indexAxis: 'y', responsive: true, maintainAspectRatio: false, animation: false,
        scales: { x: { stacked: true, max: 100, ticks: { callback: function (v) { return v + '%'; } } }, y: { stacked: true, grid: { display: false } } },
        plugins: {
          legend: { position: 'bottom' },
          tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': ' + c.parsed.x + '%'; } } }
        }
      },
      plugins: [{
        id: 'labelSegmen',
        afterDatasetsDraw: function (chart) {
          var ctx = chart.ctx;
          chart.data.datasets.forEach(function (ds, i) {
            chart.getDatasetMeta(i).data.forEach(function (bar, k) {
              var v = ds.data[k];
              if (v < 8) return;
              ctx.save(); ctx.fillStyle = '#fff'; ctx.font = '700 12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
              ctx.fillText(v + '%', (bar.x + bar.base) / 2, bar.y); ctx.restore();
            });
          });
        }
      }]
    });
  }

  // Kebiasaan berisiko: batang horizontal, dua kelompok usia
  var cK = document.getElementById('g-kebiasaan');
  if (cK) {
    var warnaKel = ['#2563eb', '#7c3aed'];
    new Chart(cK, {
      type: 'bar',
      data: {
        labels: D.kebiasaan.map(function (k) { return k.nama + ' (' + k.semua + '%)'; }),
        datasets: D.kelompok.map(function (nama, i) {
          return { label: nama, backgroundColor: warnaKel[i], data: D.kebiasaan.map(function (k) { return k.kel[i]; }), barPercentage: 0.85, categoryPercentage: 0.75 };
        })
      },
      options: {
        indexAxis: 'y', responsive: true, maintainAspectRatio: false, animation: false,
        scales: { x: { min: 0, max: 100, ticks: { callback: function (v) { return v + '%'; } } }, y: { grid: { display: false } } },
        plugins: {
          legend: { position: 'bottom' },
          tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': ' + c.parsed.x + '%'; } } }
        }
      }
    });
  }
  // Kebiasaan yang ingin diubah warga
  var cI = document.getElementById('g-ingin');
  if (cI && D.ingin && D.ingin.length) {
    var urutI = D.ingin.slice().sort(function (a, b) { return (b.coba + b.tg) - (a.coba + a.tg); });
    new Chart(cI, {
      type: 'bar',
      data: {
        labels: urutI.map(function (k) { return k.nama; }),
        datasets: [
          { label: 'Diubah di coba-coba', backgroundColor: '#2563eb', data: urutI.map(function (k) { return k.coba; }), barPercentage: 0.85, categoryPercentage: 0.75 },
          { label: 'Dipilih jadi tantangan 7 hari', backgroundColor: '#7c3aed', data: urutI.map(function (k) { return k.tg; }), barPercentage: 0.85, categoryPercentage: 0.75 }
        ]
      },
      options: {
        indexAxis: 'y', responsive: true, maintainAspectRatio: false, animation: false,
        scales: { x: { min: 0, max: 100, ticks: { callback: function (v) { return v + '%'; } } }, y: { grid: { display: false } } },
        plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': ' + c.parsed.x + '%'; } } } }
      }
    });
  }
})();
