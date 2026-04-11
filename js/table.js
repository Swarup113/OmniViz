// ===========================
// OMNIVIZ — TABLE RENDERER
// ===========================

const TableRenderer = (() => {

  const MAX_DISPLAY_COLS = 10;
  const FIRST_COLS = 6;
  const LAST_COLS = 4;
  const PREVIEW_ROWS = 5;

  /**
   * Render dataset summary and first-5 row preview
   * @param {Object} dataset - { name, columns, rows }
   */
  function render(dataset) {
    const { name, columns, rows } = dataset;

    // Update stats
    document.getElementById('datasetName').textContent = name;
    document.getElementById('rowCount').textContent = rows.length.toLocaleString();
    document.getElementById('colCount').textContent = columns.length;

    // Count unique classes (last column heuristic or string columns)
    const classCol = columns.findIndex(c =>
      ['class','label','target','species','category','type'].includes(c.toLowerCase())
    ) ?? columns.length - 1;
    const idx = classCol >= 0 ? classCol : columns.length - 1;
    const uniqueClasses = new Set(rows.map(r => r[idx]));
    document.getElementById('classCount').textContent = uniqueClasses.size;

    // Determine which columns to display
    const { displayCols, hasEllipsis, ellipsisAfter } = getDisplayColumns(columns);

    // Build table header
    const thead = document.getElementById('tableHead');
    const tbody = document.getElementById('tableBody');
    thead.innerHTML = '';
    tbody.innerHTML = '';

    const headerRow = document.createElement('tr');
    displayCols.forEach((col, i) => {
      const th = document.createElement('th');
      if (col === '…') {
        th.textContent = '…';
        th.style.textAlign = 'center';
        th.style.color = '#9CA3AF';
      } else {
        th.textContent = col;
      }
      headerRow.appendChild(th);
    });
    thead.appendChild(headerRow);

    // Build table body (first 5 rows)
    const previewRows = rows.slice(0, PREVIEW_ROWS);
    previewRows.forEach(row => {
      const tr = document.createElement('tr');
      displayCols.forEach((col, i) => {
        const td = document.createElement('td');
        if (col === '…') {
          td.textContent = '…';
          td.className = 'ellipsis';
        } else {
          // Find actual column index
          const actualIdx = columns.indexOf(col);
          const val = row[actualIdx];
          td.textContent = (val === null || val === undefined) ? '' : val;
        }
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });

    // Column note
    const colNote = document.getElementById('colNote');
    if (hasEllipsis) {
      colNote.textContent = `Note: This dataset has ${columns.length} columns. Showing first ${FIRST_COLS} and last ${LAST_COLS} columns; ${columns.length - MAX_DISPLAY_COLS} intermediate columns are hidden.`;
      colNote.classList.remove('hidden');
    } else {
      colNote.classList.add('hidden');
    }

    // Show section
    document.getElementById('dataSummary').classList.remove('hidden');
  }

  function getDisplayColumns(columns) {
    if (columns.length <= MAX_DISPLAY_COLS) {
      return { displayCols: [...columns], hasEllipsis: false };
    }
    // Show first FIRST_COLS, ellipsis, last LAST_COLS
    const first = columns.slice(0, FIRST_COLS);
    const last = columns.slice(columns.length - LAST_COLS);
    return {
      displayCols: [...first, '…', ...last],
      hasEllipsis: true,
      ellipsisAfter: FIRST_COLS
    };
  }

  return { render };
})();
