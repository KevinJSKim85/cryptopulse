(function () {
  'use strict';

  let mainChart = null;
  let candleSeries = null;
  let volumeSeries = null;
  let corrChart = null;
  let crosshairCallback = null;
  let mainChartEl = null;
  let mainChartResizeObserver = null;

  function initMainChart(el) {
    if (mainChart) { try { mainChart.remove(); } catch (_) {} mainChart = null; }
    if (mainChartResizeObserver) {
      try { mainChartResizeObserver.disconnect(); } catch (_) {}
      mainChartResizeObserver = null;
    }
    mainChartEl = el;
    mainChart = LightweightCharts.createChart(el, {
      layout: {
        background: { type: 'solid', color: '#10141f' },
        textColor: '#7c8497',
        fontFamily: "'JetBrains Mono', ui-monospace, monospace",
        fontSize: 11
      },
      grid: {
        vertLines: { color: 'rgba(255,255,255,0.025)' },
        horzLines: { color: 'rgba(255,255,255,0.025)' }
      },
      timeScale: {
        borderColor: '#1c2230',
        timeVisible: true,
        secondsVisible: false
      },
      rightPriceScale: {
        visible: true,
        borderColor: '#1c2230',
        scaleMargins: { top: 0.08, bottom: 0.22 },
        minimumWidth: 74,
        ticksVisible: true,
        entireTextOnly: true,
        alignLabels: true
      },
      crosshair: {
        vertLine: { color: '#4cc9f0', width: 1, style: 2, labelBackgroundColor: '#0a0d15', labelVisible: true },
        horzLine: { color: '#4cc9f0', width: 1, style: 2, labelBackgroundColor: '#0a0d15', labelVisible: true }
      },
      localization: {
        priceFormatter: function (v) {
          if (v == null || isNaN(v)) return '';
          if (v >= 1000) return '$' + Math.round(v).toLocaleString();
          if (v >= 1) return '$' + v.toFixed(2);
          return '$' + v.toFixed(4);
        }
      },
      handleScroll: true,
      handleScale: true
    });
    candleSeries = mainChart.addCandlestickSeries({
      upColor: '#00d9a3',
      downColor: '#ff4d6d',
      wickUpColor: '#00d9a3',
      wickDownColor: '#ff4d6d',
      borderVisible: false
    });
    volumeSeries = mainChart.addHistogramSeries({
      priceFormat: { type: 'volume' },
      priceScaleId: '',
      scaleMargins: { top: 0.85, bottom: 0 }
    });
    mainChart.subscribeCrosshairMove(function (param) {
      if (!crosshairCallback) return;
      const bar = param && param.seriesData ? param.seriesData.get(candleSeries) : null;
      if (bar && bar.close != null) {
        crosshairCallback({
          time: param.time,
          open: bar.open,
          high: bar.high,
          low: bar.low,
          close: bar.close
        });
        return;
      }
      crosshairCallback(null);
    });
    // Resize with window
    const ro = new ResizeObserver(() => {
      if (!mainChart) return;
      mainChart.applyOptions({ width: el.clientWidth, height: el.clientHeight });
    });
    ro.observe(el);
    mainChartResizeObserver = ro;
    mainChart.applyOptions({ width: el.clientWidth, height: el.clientHeight });
    return { mainChart, candleSeries, volumeSeries };
  }

  function setKlines(klines) {
    if (!candleSeries) return;
    candleSeries.setData(
      klines.map((k) => ({ time: k.time, open: k.open, high: k.high, low: k.low, close: k.close }))
    );
    volumeSeries.setData(
      klines.map((k) => ({
        time: k.time,
        value: k.volume,
        color: k.close >= k.open ? 'rgba(0,217,163,0.3)' : 'rgba(255,77,109,0.3)'
      }))
    );
    mainChart.timeScale().fitContent();
  }

  function renderSparkline(el, prices, up) {
    if (!prices || !prices.length) return;
    const w = el.clientWidth || 180;
    const h = el.clientHeight || 30;
    const min = Math.min.apply(null, prices);
    const max = Math.max.apply(null, prices);
    const range = (max - min) || 1;
    const step = w / (prices.length - 1);
    let d = '';
    let area = '';
    prices.forEach((p, i) => {
      const x = i * step;
      const y = h - ((p - min) / range) * (h - 2) - 1;
      d += (i === 0 ? 'M' : 'L') + x.toFixed(1) + ',' + y.toFixed(1);
      area += (i === 0 ? 'M' + x.toFixed(1) + ',' + h + ' L' : ' L') + x.toFixed(1) + ',' + y.toFixed(1);
    });
    area += ' L' + w + ',' + h + ' Z';
    const color = up ? '#00d9a3' : '#ff4d6d';
    const gid = 'g' + Math.random().toString(36).slice(2, 9);
    el.innerHTML =
      '<svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" style="width:100%;height:100%">' +
        '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" stop-color="' + color + '" stop-opacity="0.3"/>' +
          '<stop offset="1" stop-color="' + color + '" stop-opacity="0"/>' +
        '</linearGradient></defs>' +
        '<path d="' + area + '" fill="url(#' + gid + ')"/>' +
        '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</svg>';
  }

  function renderFngGauge(svg, value) {
    const cx = 100, cy = 100, r = 74;
    const toXY = (v) => {
      const angle = Math.PI * (1 - v / 100);
      return [cx + r * Math.cos(angle), cy - r * Math.sin(angle)];
    };
    const segs = [
      [0, 25, '#ff4d6d'],
      [25, 50, '#ffb547'],
      [50, 75, '#4cc9f0'],
      [75, 100, '#00d9a3']
    ];
    let html = '';
    // Background track
    const [bx1, by1] = toXY(0);
    const [bx2, by2] = toXY(100);
    html += '<path d="M' + bx1.toFixed(1) + ' ' + by1.toFixed(1) +
            ' A' + r + ' ' + r + ' 0 0 1 ' + bx2.toFixed(1) + ' ' + by2.toFixed(1) +
            '" stroke="#1a2030" stroke-width="12" fill="none" stroke-linecap="round"/>';
    segs.forEach(function (s) {
      const [x1, y1] = toXY(s[0] + 1);
      const [x2, y2] = toXY(s[1] - 1);
      html += '<path d="M' + x1.toFixed(1) + ' ' + y1.toFixed(1) +
              ' A' + r + ' ' + r + ' 0 0 1 ' + x2.toFixed(1) + ' ' + y2.toFixed(1) +
              '" stroke="' + s[2] + '" stroke-width="10" fill="none" stroke-linecap="butt" opacity="0.85"/>';
    });
    // Ticks every 25
    [0, 25, 50, 75, 100].forEach(function (v) {
      const [tx, ty] = toXY(v);
      const [txi, tyi] = [cx + (r - 14) * Math.cos(Math.PI * (1 - v / 100)), cy - (r - 14) * Math.sin(Math.PI * (1 - v / 100))];
      html += '<line x1="' + txi.toFixed(1) + '" y1="' + tyi.toFixed(1) + '" x2="' + tx.toFixed(1) + '" y2="' + ty.toFixed(1) + '" stroke="#4a5166" stroke-width="1"/>';
    });
    // Needle
    const [nx, ny] = toXY(Math.max(0, Math.min(100, value)));
    html += '<line x1="' + cx + '" y1="' + cy + '" x2="' + nx.toFixed(1) + '" y2="' + ny.toFixed(1) + '" stroke="#e4e7f0" stroke-width="2" stroke-linecap="round"/>';
    html += '<circle cx="' + cx + '" cy="' + cy + '" r="5" fill="#e4e7f0"/>';
    html += '<circle cx="' + cx + '" cy="' + cy + '" r="2.5" fill="#10141f"/>';
    svg.innerHTML = html;
  }

  function initCorrChart(ctx) {
    if (corrChart) corrChart.destroy();
    corrChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: [],
        datasets: [
          {
            label: 'News', data: [], borderColor: '#4cc9f0',
            backgroundColor: 'rgba(76,201,240,0.08)', yAxisID: 'y',
            tension: 0.38, borderWidth: 2, pointRadius: 0, fill: true
          },
          {
            label: 'Social', data: [], borderColor: '#9d6dfa',
            backgroundColor: 'rgba(157,109,250,0.05)', yAxisID: 'y',
            tension: 0.38, borderWidth: 2, pointRadius: 0, fill: false, borderDash: [5, 3]
          },
          {
            label: 'BTC', data: [], borderColor: '#ffb547',
            backgroundColor: 'rgba(255,181,71,0.05)', yAxisID: 'y1',
            tension: 0.32, borderWidth: 2, pointRadius: 0, fill: false
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { intersect: false, mode: 'index' },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#0c0f18',
            borderColor: '#1c2230',
            borderWidth: 1,
            titleColor: '#e4e7f0',
            bodyColor: '#7c8497',
            titleFont: { family: "'JetBrains Mono'", size: 11 },
            bodyFont: { family: "'JetBrains Mono'", size: 11 },
            padding: 10
          }
        },
        scales: {
          x: {
            ticks: { color: '#4a5166', font: { family: "'JetBrains Mono'", size: 10 }, maxRotation: 0 },
            grid: { color: 'rgba(255,255,255,0.02)' }
          },
          y: {
            position: 'left', min: -1, max: 1,
            ticks: { color: '#4a5166', font: { family: "'JetBrains Mono'", size: 10 }, stepSize: 0.5 },
            grid: { color: 'rgba(255,255,255,0.02)' },
            title: { display: true, text: 'SENTIMENT', color: '#4a5166', font: { size: 9, weight: '600' } }
          },
          y1: {
            position: 'right',
            ticks: {
              color: '#4a5166', font: { family: "'JetBrains Mono'", size: 10 },
              callback: function (v) { return v >= 1000 ? (v / 1000).toFixed(0) + 'k' : v; }
            },
            grid: { display: false },
            title: { display: true, text: 'BTC USD', color: '#4a5166', font: { size: 9, weight: '600' } }
          }
        }
      }
    });
    return corrChart;
  }

  function setCorrData(labels, news, social, btc) {
    if (!corrChart) return;
    corrChart.data.labels = labels;
    corrChart.data.datasets[0].data = news;
    corrChart.data.datasets[1].data = social;
    corrChart.data.datasets[2].data = btc;
    corrChart.update('none');
  }

  function resizeAll() {
    if (mainChart && mainChartEl) {
      mainChart.applyOptions({ width: mainChartEl.clientWidth, height: mainChartEl.clientHeight });
      try { mainChart.timeScale().fitContent(); } catch (_) {}
    }
    if (corrChart) {
      corrChart.resize();
      corrChart.update('none');
    }
  }

  function subscribeCrosshair(cb) {
    crosshairCallback = typeof cb === 'function' ? cb : null;
  }

  window.Charts = { initMainChart, setKlines, renderSparkline, renderFngGauge, initCorrChart, setCorrData, subscribeCrosshair, resizeAll };
})();
