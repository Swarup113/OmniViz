// ===========================
// OMNIVIZ — APP CONTROLLER
// ===========================

(function () {
  'use strict';

  let currentDataset = null;

  const dropZone      = document.getElementById('dropZone');
  const fileInput     = document.getElementById('fileInput');
  const loadSampleBtn = document.getElementById('loadSampleBtn');
  const dataSummary   = document.getElementById('dataSummary');
  const chartConfig   = document.getElementById('chartConfig');
  const chartOutput   = document.getElementById('chartOutput');
  const chartTypeEl   = document.getElementById('chartType');
  const xAxisEl       = document.getElementById('xAxis');
  const yAxisEl       = document.getElementById('yAxis');
  const labelColEl    = document.getElementById('labelCol');
  const xLabelEl      = document.getElementById('xLabel');
  const yLabelEl      = document.getElementById('yLabel');
  const chartTitleInp = document.getElementById('chartTitleInput');
  const colorModeEl   = document.getElementById('colorMode');
  const manualSection = document.getElementById('manualColorSection');
  const renderBtn     = document.getElementById('renderBtn');
  const resetBtn      = document.getElementById('resetBtn');
  const downloadPng   = document.getElementById('downloadPng');
  const downloadJpg   = document.getElementById('downloadJpg');
  const chartTitleEl  = document.getElementById('chartTitle');
  const instToggle    = document.getElementById('instToggle');
  const instBody      = document.getElementById('instBody');
  const footerYear    = document.getElementById('footerYear');

  if (footerYear) footerYear.textContent = new Date().getFullYear();

  // Instructions toggle
  if (instToggle && instBody) {
    instToggle.addEventListener('click', () => {
      const hidden = instBody.style.display === 'none';
      instBody.style.display = hidden ? '' : 'none';
      instToggle.textContent = hidden ? 'Hide ▲' : 'Show ▼';
    });
  }

  // Drop zone
  dropZone.addEventListener('click', () => fileInput.click());
  dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('dragover'); });
  dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
  dropZone.addEventListener('drop', e => { e.preventDefault(); dropZone.classList.remove('dragover'); const f = e.dataTransfer.files[0]; if (f) handleFile(f); });
  fileInput.addEventListener('change', () => { if (fileInput.files[0]) handleFile(fileInput.files[0]); });
  loadSampleBtn.addEventListener('click', () => loadDataset(SAMPLE_DATA));

  chartTypeEl.addEventListener('change', updateAxisVisibility);

  colorModeEl.addEventListener('change', () => {
    const isManual = colorModeEl.value === 'manual';
    manualSection.style.display = isManual ? '' : 'none';
    if (isManual) buildSwatchesForCurrentSeries();
  });

  renderBtn.addEventListener('click', renderChart);
  resetBtn.addEventListener('click', () => {
    chartOutput.classList.add('hidden');
    ChartEngine.destroy();
    xAxisEl.value = ''; yAxisEl.value = '';
    labelColEl.value = ''; xLabelEl.value = '';
    yLabelEl.value = ''; chartTitleInp.value = '';
    colorModeEl.value = 'auto';
    manualSection.style.display = 'none';
  });

  downloadPng.addEventListener('click', () => ChartEngine.download('png'));
  downloadJpg.addEventListener('click', () => ChartEngine.download('jpg'));

  // ---- Handlers ----
  async function handleFile(file) {
    try {
      loadSampleBtn.textContent = 'Loading...';
      loadSampleBtn.disabled = true;
      const dataset = await Parser.parseFile(file);
      loadDataset(dataset);
    } catch (err) {
      alert('Error reading file: ' + err.message);
    } finally {
      loadSampleBtn.innerHTML = '<span>⬡</span> Load Sample Dataset (Iris Classification)';
      loadSampleBtn.disabled = false;
    }
  }

  function loadDataset(dataset) {
    currentDataset = dataset;
    TableRenderer.render(dataset);
    populateSelects(dataset.columns);
    chartConfig.classList.remove('hidden');
    chartOutput.classList.add('hidden');
    ChartEngine.destroy();
    updateAxisVisibility();
    autoDetectLabel(dataset.columns);
    dataSummary.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function populateSelects(columns) {
    const empty = '<option value="">— Select —</option>';
    const opts = columns.map(c => `<option value="${c}">${c}</option>`).join('');
    xAxisEl.innerHTML = empty + opts;
    yAxisEl.innerHTML = empty + opts;
    labelColEl.innerHTML = empty + opts;
  }

  function autoDetectLabel(columns) {
    const kw = ['class','label','target','species','category','type','output'];
    const detected = columns.find(c => kw.includes(c.toLowerCase()));
    if (detected) labelColEl.value = detected;
    if (!xAxisEl.value && columns.length > 0) xAxisEl.value = columns[0];
    if (!yAxisEl.value && columns.length > 1) yAxisEl.value = columns[1];
  }

  function updateAxisVisibility() {
    const type = chartTypeEl.value;
    const xG = document.getElementById('xAxisGroup');
    const yG = document.getElementById('yAxisGroup');
    const lG = document.getElementById('labelGroup');
    switch (type) {
      case 'pie': case 'donut': xG.style.display=''; yG.style.display='none'; lG.style.display=''; break;
      case 'radar': xG.style.display='none'; yG.style.display='none'; lG.style.display=''; break;
      default: xG.style.display=''; yG.style.display=''; lG.style.display='';
    }
  }

  function buildSwatchesForCurrentSeries() {
    if (!currentDataset) return;
    const labelCol = labelColEl.value;
    let count = 6;
    if (labelCol) {
      const idx = currentDataset.columns.indexOf(labelCol);
      count = new Set(currentDataset.rows.map(r => r[idx])).size;
    }
    ChartEngine.buildColorSwatches(Math.min(count, 12));
  }

  function renderChart() {
    if (!currentDataset) { alert('Please load a dataset first.'); return; }
    try {
      ChartEngine.render({
        type: chartTypeEl.value,
        dataset: currentDataset,
        xCol: xAxisEl.value || null,
        yCol: yAxisEl.value || null,
        labelCol: labelColEl.value || null,
        xLabel: xLabelEl.value.trim(),
        yLabel: yLabelEl.value.trim(),
        chartTitle: chartTitleInp.value.trim(),
        colorMode: colorModeEl.value,
      });

      const typeNames = { bar:'Bar Chart', line:'Line Chart', scatter:'Scatter Plot', pie:'Pie Chart', donut:'Donut Chart', radar:'Radar Chart' };
      const xCol = xAxisEl.value, yCol = yAxisEl.value, labelCol = labelColEl.value;
      const userTitle = chartTitleInp.value.trim();
      let titleStr = userTitle || typeNames[chartTypeEl.value] || 'Chart';
      if (!userTitle) {
        if (xCol && yCol && !['pie','donut','radar'].includes(chartTypeEl.value)) titleStr += ` — ${xCol} vs ${yCol}`;
        else if (xCol) titleStr += ` — ${xCol}`;
        if (labelCol) titleStr += ` by ${labelCol}`;
      }
      chartTitleEl.textContent = titleStr;
      chartOutput.classList.remove('hidden');
      chartOutput.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      alert('Chart error: ' + err.message);
    }
  }

  // Auto-load sample
  loadDataset(SAMPLE_DATA);
})();