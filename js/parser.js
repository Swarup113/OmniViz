// ===========================
// OMNIVIZ — FILE PARSER
// ===========================

const Parser = (() => {

  /**
   * Parse a File object into { name, columns, rows }
   */
  async function parseFile(file) {
    const ext = file.name.split('.').pop().toLowerCase();
    if (ext === 'csv') return await parseCSV(file);
    if (ext === 'json') return await parseJSON(file);
    if (ext === 'xls' || ext === 'xlsx') return await parseXLS(file);
    throw new Error(`Unsupported file type: .${ext}`);
  }

  function readAsText(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = e => resolve(e.target.result);
      r.onerror = () => reject(new Error('File read failed'));
      r.readAsText(file);
    });
  }

  function readAsArrayBuffer(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = e => resolve(e.target.result);
      r.onerror = () => reject(new Error('File read failed'));
      r.readAsArrayBuffer(file);
    });
  }

  async function parseCSV(file) {
    const text = await readAsText(file);
    const lines = text.trim().split(/\r?\n/);
    if (!lines.length) throw new Error('Empty CSV file');
    const columns = splitCSVLine(lines[0]);
    const rows = [];
    for (let i = 1; i < lines.length; i++) {
      if (!lines[i].trim()) continue;
      const vals = splitCSVLine(lines[i]);
      // Coerce numeric values
      rows.push(vals.map(v => {
        const n = Number(v);
        return isNaN(n) || v.trim() === '' ? v : n;
      }));
    }
    return { name: file.name, columns, rows };
  }

  function splitCSVLine(line) {
    const result = [];
    let cur = '', inQ = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') { inQ = !inQ; continue; }
      if (c === ',' && !inQ) { result.push(cur.trim()); cur = ''; continue; }
      cur += c;
    }
    result.push(cur.trim());
    return result;
  }

  async function parseJSON(file) {
    const text = await readAsText(file);
    let data;
    try { data = JSON.parse(text); } catch { throw new Error('Invalid JSON file'); }
    if (!Array.isArray(data) || !data.length) throw new Error('JSON must be an array of objects');
    const columns = Object.keys(data[0]);
    const rows = data.map(obj => columns.map(c => obj[c] ?? ''));
    return { name: file.name, columns, rows };
  }

  async function parseXLS(file) {
    if (typeof XLSX === 'undefined') throw new Error('XLSX library not loaded');
    const ab = await readAsArrayBuffer(file);
    const wb = XLSX.read(ab, { type: 'array' });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const raw = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
    if (!raw.length) throw new Error('Empty spreadsheet');
    const columns = raw[0].map(String);
    const rows = raw.slice(1)
      .filter(r => r.some(v => v !== ''))
      .map(r => columns.map((_, i) => {
        const v = r[i] ?? '';
        const n = Number(v);
        return (typeof v === 'number') ? v : (isNaN(n) || String(v).trim() === '' ? v : n);
      }));
    return { name: file.name, columns, rows };
  }

  return { parseFile };
})();
