// ===========================
// OMNIVIZ — CHART ENGINE
// ===========================

const ChartEngine = (() => {

  let currentChart = null;
  let manualColors = [];

  const AUTO_PALETTE = [
    '#3B82F6','#10B981','#F59E0B','#8B5CF6',
    '#EF4444','#06B6D4','#F97316','#6366F1',
    '#84CC16','#EC4899','#14B8A6','#A855F7'
  ];

  function alphaHex(hex) { return hex + 'CC'; }

  const BASE_OPTIONS = {
    responsive: true,
    maintainAspectRatio: true,
    animation: { duration: 600, easing: 'easeInOutQuart' },
    plugins: {
      legend: {
        labels: {
          font: { family: "'DM Sans', sans-serif", size: 12 },
          color: '#1A1816', padding: 14, usePointStyle: true, pointStyleWidth: 10,
        }
      },
      tooltip: {
        backgroundColor: '#1A1816',
        titleFont: { family: "'DM Sans', sans-serif", size: 12, weight: '600' },
        bodyFont: { family: "'DM Sans', sans-serif", size: 11 },
        padding: 9, cornerRadius: 7, titleColor: '#fff', bodyColor: 'rgba(255,255,255,.8)',
      }
    }
  };

  const AXIS_STYLE = {
    grid: { color: 'rgba(0,0,0,.06)', drawBorder: false },
    ticks: { font: { family: "'DM Sans', sans-serif", size: 11 }, color: '#6B6760' },
    border: { display: false }
  };

  function destroy() {
    if (currentChart) { currentChart.destroy(); currentChart = null; }
  }

  function getPalette(count, useManual) {
    const solid = [], alpha = [];
    for (let i = 0; i < count; i++) {
      const c = (useManual && manualColors[i]) ? manualColors[i] : AUTO_PALETTE[i % AUTO_PALETTE.length];
      solid.push(c);
      alpha.push(alphaHex(c));
    }
    return { solid, alpha };
  }

  /**
   * Build and render a chart
   * config: { type, dataset, xCol, yCol, labelCol, xLabel, yLabel, chartTitle, colorMode }
   */
  function render(config) {
    const { type, dataset, xCol, yCol, labelCol, xLabel, yLabel, chartTitle, colorMode } = config;
    const ctx = document.getElementById('mainChart').getContext('2d');
    destroy();

    const useManual = colorMode === 'manual';
    let chartConfig;
    switch (type) {
      case 'bar':     chartConfig = buildBar(dataset, xCol, yCol, labelCol, xLabel, yLabel, chartTitle, useManual); break;
      case 'line':    chartConfig = buildLine(dataset, xCol, yCol, labelCol, xLabel, yLabel, chartTitle, useManual); break;
      case 'scatter': chartConfig = buildScatter(dataset, xCol, yCol, labelCol, xLabel, yLabel, chartTitle, useManual); break;
      case 'pie':     chartConfig = buildPie(dataset, xCol, yCol, labelCol, false, chartTitle, useManual); break;
      case 'donut':   chartConfig = buildPie(dataset, xCol, yCol, labelCol, true, chartTitle, useManual); break;
      case 'radar':   chartConfig = buildRadar(dataset, xCol, yCol, labelCol, chartTitle, useManual); break;
      default: throw new Error('Unknown chart type: ' + type);
    }

    currentChart = new Chart(ctx, chartConfig);
    return currentChart;
  }

  // ---- Helpers ----
  function colValues(dataset, col) {
    const idx = dataset.columns.indexOf(col);
    return dataset.rows.map(r => r[idx]);
  }
  function countByValue(values) {
    const counts = {};
    values.forEach(v => { counts[v] = (counts[v] || 0) + 1; });
    return counts;
  }
  function titlePlugin(chartTitle) {
    if (!chartTitle) return {};
    return {
      title: {
        display: true, text: chartTitle,
        font: { family: "'DM Serif Display', Georgia, serif", size: 15, weight: 'normal' },
        color: '#1A1816', padding: { bottom: 12 }
      }
    };
  }

  // ---- BAR ----
  function buildBar(dataset, xCol, yCol, labelCol, xLabel, yLabel, chartTitle, useManual) {
    let labels, datasets;
    if (labelCol && yCol && xCol) {
      const lIdx = dataset.columns.indexOf(labelCol);
      const xIdx = dataset.columns.indexOf(xCol);
      const yIdx = dataset.columns.indexOf(yCol);
      const classes = [...new Set(dataset.rows.map(r => r[lIdx]))];
      labels = [...new Set(colValues(dataset, xCol))];
      const pal = getPalette(classes.length, useManual);
      datasets = classes.map((cls, ci) => ({
        label: cls,
        data: labels.map(xl => {
          const rows = dataset.rows.filter(r => String(r[lIdx]) === String(cls) && String(r[xIdx]) === String(xl));
          return rows.length ? rows.reduce((s, r) => s + (Number(r[yIdx]) || 0), 0) / rows.length : 0;
        }),
        backgroundColor: pal.alpha[ci], borderColor: pal.solid[ci], borderWidth: 1.5, borderRadius: 5,
      }));
    } else if (xCol) {
      const vals = colValues(dataset, xCol);
      const counts = countByValue(vals);
      labels = Object.keys(counts);
      const pal = getPalette(labels.length, useManual);
      datasets = [{ label: xCol, data: Object.values(counts), backgroundColor: pal.alpha, borderColor: pal.solid, borderWidth: 1.5, borderRadius: 5 }];
    } else throw new Error('Select at least an X-Axis column.');
    return {
      type: 'bar', data: { labels, datasets },
      options: { ...BASE_OPTIONS, plugins: { ...BASE_OPTIONS.plugins, ...titlePlugin(chartTitle) },
        scales: {
          x: { ...AXIS_STYLE, title: { display: !!(xLabel||xCol), text: xLabel||xCol||'', font:{family:"'DM Sans',sans-serif"}, color:'#1A1816' }},
          y: { ...AXIS_STYLE, beginAtZero:true, title: { display: !!(yLabel||yCol), text: yLabel||yCol||'Count', font:{family:"'DM Sans',sans-serif"}, color:'#1A1816' }}
        }
      }
    };
  }

  // ---- LINE ----
  function buildLine(dataset, xCol, yCol, labelCol, xLabel, yLabel, chartTitle, useManual) {
    if (!xCol || !yCol) throw new Error('Select both X and Y columns.');
    const xIdx = dataset.columns.indexOf(xCol);
    const yIdx = dataset.columns.indexOf(yCol);
    const lIdx = labelCol ? dataset.columns.indexOf(labelCol) : -1;
    let datasets;
    if (lIdx >= 0) {
      const classes = [...new Set(dataset.rows.map(r => r[lIdx]))];
      const pal = getPalette(classes.length, useManual);
      datasets = classes.map((cls, ci) => {
        const rows = dataset.rows.filter(r => r[lIdx] === cls).sort((a,b) => a[xIdx]-b[xIdx]);
        return { label: cls, data: rows.map(r => ({x:r[xIdx],y:r[yIdx]})), borderColor: pal.solid[ci], backgroundColor: pal.alpha[ci], pointRadius:4, pointHoverRadius:7, tension:.35, fill:false, borderWidth:2 };
      });
    } else {
      const pal = getPalette(1, useManual);
      const sorted = [...dataset.rows].sort((a,b) => a[xIdx]-b[xIdx]);
      datasets = [{ label:yCol, data:sorted.map(r=>({x:r[xIdx],y:r[yIdx]})), borderColor:pal.solid[0], backgroundColor:pal.alpha[0], pointRadius:4, pointHoverRadius:7, tension:.35, fill:false, borderWidth:2 }];
    }
    return {
      type:'line', data:{datasets},
      options:{ ...BASE_OPTIONS, plugins:{...BASE_OPTIONS.plugins,...titlePlugin(chartTitle)},
        scales:{
          x:{type:'linear',...AXIS_STYLE, title:{display:true,text:xLabel||xCol,font:{family:"'DM Sans',sans-serif"},color:'#1A1816'}},
          y:{...AXIS_STYLE, title:{display:true,text:yLabel||yCol,font:{family:"'DM Sans',sans-serif"},color:'#1A1816'}}
        }
      }
    };
  }

  // ---- SCATTER ----
  function buildScatter(dataset, xCol, yCol, labelCol, xLabel, yLabel, chartTitle, useManual) {
    if (!xCol || !yCol) throw new Error('Select both X and Y columns.');
    const xIdx = dataset.columns.indexOf(xCol);
    const yIdx = dataset.columns.indexOf(yCol);
    const lIdx = labelCol ? dataset.columns.indexOf(labelCol) : -1;
    let datasets;
    if (lIdx >= 0) {
      const classes = [...new Set(dataset.rows.map(r => r[lIdx]))];
      const pal = getPalette(classes.length, useManual);
      datasets = classes.map((cls,ci) => ({
        label:cls, data:dataset.rows.filter(r=>r[lIdx]===cls).map(r=>({x:Number(r[xIdx]),y:Number(r[yIdx])})),
        backgroundColor:pal.alpha[ci], borderColor:pal.solid[ci], borderWidth:1, pointRadius:5, pointHoverRadius:8,
      }));
    } else {
      const pal = getPalette(1, useManual);
      datasets = [{ label:`${xCol} vs ${yCol}`, data:dataset.rows.map(r=>({x:Number(r[xIdx]),y:Number(r[yIdx])})), backgroundColor:pal.alpha[0], borderColor:pal.solid[0], borderWidth:1, pointRadius:5, pointHoverRadius:8 }];
    }
    return {
      type:'scatter', data:{datasets},
      options:{ ...BASE_OPTIONS, plugins:{...BASE_OPTIONS.plugins,...titlePlugin(chartTitle)},
        scales:{
          x:{...AXIS_STYLE, title:{display:true,text:xLabel||xCol,font:{family:"'DM Sans',sans-serif"},color:'#1A1816'}},
          y:{...AXIS_STYLE, title:{display:true,text:yLabel||yCol,font:{family:"'DM Sans',sans-serif"},color:'#1A1816'}}
        }
      }
    };
  }

  // ---- PIE / DONUT ----
  function buildPie(dataset, xCol, yCol, labelCol, isDonut, chartTitle, useManual) {
    const targetCol = xCol || labelCol;
    if (!targetCol) throw new Error('Select an X-Axis or Label column.');
    const vals = colValues(dataset, targetCol);
    const counts = countByValue(vals);
    const labels = Object.keys(counts);
    const pal = getPalette(labels.length, useManual);
    return {
      type:'doughnut', data:{ labels, datasets:[{ data:Object.values(counts), backgroundColor:pal.alpha, borderColor:pal.solid, borderWidth:2, hoverOffset:12 }] },
      options:{ ...BASE_OPTIONS, cutout:isDonut?'60%':'0%', plugins:{...BASE_OPTIONS.plugins,...titlePlugin(chartTitle), legend:{...BASE_OPTIONS.plugins.legend, position:'right'}} }
    };
  }

  // ---- RADAR ----
  function buildRadar(dataset, xCol, yCol, labelCol, chartTitle, useManual) {
    if (!labelCol) throw new Error('Select a Label/Class column for Radar chart.');
    const numericCols = dataset.columns.filter(c => {
      const idx = dataset.columns.indexOf(c);
      return dataset.rows.slice(0,10).some(r => typeof r[idx] === 'number');
    });
    if (numericCols.length < 3) throw new Error('Radar requires at least 3 numeric columns.');
    const lIdx = dataset.columns.indexOf(labelCol);
    const classes = [...new Set(dataset.rows.map(r => r[lIdx]))];
    const pal = getPalette(classes.length, useManual);
    const datasets = classes.map((cls,ci) => {
      const rows = dataset.rows.filter(r => r[lIdx] === cls);
      const data = numericCols.map(col => {
        const idx = dataset.columns.indexOf(col);
        const vals = rows.map(r => Number(r[idx])).filter(v => !isNaN(v));
        return vals.length ? vals.reduce((a,b)=>a+b,0)/vals.length : 0;
      });
      return { label:cls, data, backgroundColor:pal.alpha[ci], borderColor:pal.solid[ci], borderWidth:2, pointRadius:4, pointHoverRadius:7 };
    });
    return {
      type:'radar', data:{ labels:numericCols, datasets },
      options:{ ...BASE_OPTIONS, plugins:{...BASE_OPTIONS.plugins,...titlePlugin(chartTitle)},
        scales:{ r:{ grid:{color:'rgba(0,0,0,.08)'}, pointLabels:{font:{family:"'DM Sans',sans-serif",size:11},color:'#1A1816'}, ticks:{font:{family:"'DM Sans',sans-serif",size:10},color:'#6B6760',backdropColor:'transparent'} } }
      }
    };
  }

  // ---- COLOR SWATCHES UI ----
  function buildColorSwatches(count) {
    const row = document.getElementById('colorSwatchRow');
    if (!row) return;
    row.innerHTML = '';
    manualColors = [];
    for (let i = 0; i < count; i++) {
      manualColors.push(AUTO_PALETTE[i % AUTO_PALETTE.length]);
      const wrap = document.createElement('label');
      wrap.title = `Series ${i+1} color`;
      const inp = document.createElement('input');
      inp.type = 'color';
      inp.value = manualColors[i];
      inp.dataset.idx = i;
      inp.style.cssText = 'width:28px;height:28px;border:2px solid #DDD9D2;border-radius:50%;cursor:pointer;padding:0;';
      inp.addEventListener('input', e => { manualColors[e.target.dataset.idx] = e.target.value; });
      wrap.appendChild(inp);
      row.appendChild(wrap);
    }
  }

  function setManualColors(colors) { manualColors = [...colors]; }
  function getManualColors() { return [...manualColors]; }

  // ---- DOWNLOAD ----
  function download(format) {
    if (!currentChart) return;
    const canvas = document.getElementById('mainChart');
    const tmpCanvas = document.createElement('canvas');
    tmpCanvas.width = canvas.width;
    tmpCanvas.height = canvas.height;
    const tmpCtx = tmpCanvas.getContext('2d');
    tmpCtx.fillStyle = '#FFFFFF';
    tmpCtx.fillRect(0, 0, tmpCanvas.width, tmpCanvas.height);
    tmpCtx.drawImage(canvas, 0, 0);
    const mimeType = format === 'jpg' ? 'image/jpeg' : 'image/png';
    const dataURL = tmpCanvas.toDataURL(mimeType, 0.95);
    const a = document.createElement('a');
    a.href = dataURL;
    a.download = `omniviz_chart.${format}`;
    a.click();
  }

  return { render, destroy, download, buildColorSwatches, setManualColors, getManualColors };
})();