// --- CSV parsing ---

function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter(line => line.trim() !== "");
  if (lines.length === 0) {
    return { columns: [], rows: [] };
  }

  const columns = lines[0].split(",").map(c => c.trim());
  const rows = lines.slice(1).map(line => line.split(",").map(v => v.trim()));
  return { columns, rows };
}

function getShape(df) {
  return [df.rows.length, df.columns.length];
}

function getColumns(df) {
  return df.columns;
}

function getHead(df, n = 3) {
  return df.rows.slice(0, n);
}

// --- Statistics: correlation & regression ---

function pearsonCorrelation(xs, ys) {
  const n = xs.length;
  if (n === 0 || ys.length !== n) return NaN;

  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0, sumY2 = 0;

  for (let i = 0; i < n; i++) {
    const x = xs[i];
    const y = ys[i];
    sumX += x;
    sumY += y;
    sumXY += x * y;
    sumX2 += x * x;
    sumY2 += y * y;
  }

  const numerator = n * sumXY - sumX * sumY;
  const denomPart1 = n * sumX2 - sumX * sumX;
  const denomPart2 = n * sumY2 - sumY * sumY;
  const denominator = Math.sqrt(denomPart1 * denomPart2);

  if (denominator === 0) return NaN;
  return numerator / denominator;
}

function linearRegression(xs, ys) {
  const n = xs.length;
  if (n === 0 || ys.length !== n) return { m: NaN, b: NaN };

  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;

  for (let i = 0; i < n; i++) {
    const x = xs[i];
    const y = ys[i];
    sumX += x;
    sumY += y;
    sumXY += x * y;
    sumX2 += x * x;
  }

  const numeratorM = n * sumXY - sumX * sumY;
  const denominatorM = n * sumX2 - sumX * sumX;

  if (denominatorM === 0) {
    return { m: NaN, b: NaN };
  }

  const m = numeratorM / denominatorM;
  const b = (sumY - m * sumX) / n;
  return { m, b };
}

function analyzeColumns(colNameX, colNameY, df) {
  const colIndexX = df.columns.indexOf(colNameX);
  const colIndexY = df.columns.indexOf(colNameY);

  if (colIndexX === -1) {
    throw new Error(`Column "${colNameX}" not found in CSV.`);
  }
  if (colIndexY === -1) {
    throw new Error(`Column "${colNameY}" not found in CSV.`);
  }

  const xs = [];
  const ys = [];

  df.rows.forEach(row => {
    const v1 = parseFloat(row[colIndexX]);
    const v2 = parseFloat(row[colIndexY]);
    if (!Number.isNaN(v1) && !Number.isNaN(v2)) {
      xs.push(v1);
      ys.push(v2);
    }
  });

  if (xs.length === 0) {
    throw new Error(
      `No valid numeric data found in columns "${colNameX}" and "${colNameY}".`
    );
  }

  const r = pearsonCorrelation(xs, ys);
  const { m, b } = linearRegression(xs, ys);

  let strength;
  const absR = Math.abs(r);
  if (absR >= 0.9) strength = "very strong";
  else if (absR >= 0.7) strength = "strong";
  else if (absR >= 0.5) strength = "moderate";
  else if (absR >= 0.3) strength = "weak";
  else strength = "very weak or no";
  
  
  const lines = [
    `Analysis between X: "${colNameX}" and Y: "${colNameY}"`,
    `Number of valid pairs: ${xs.length}`,
    `*** Pearson correlation (r): ${isNaN(r) ? "NaN" : r.toFixed(4)} ***`,
    `Interpretation: ${strength} linear relationship`,
    "",
    `Linear regression (Y = m*X + b):`,
    `  Slope (m): ${isNaN(m) ? "NaN" : m.toFixed(4)}`,
    `  Intercept (b): ${isNaN(b) ? "NaN" : b.toFixed(4)}`
  ]; 
  return { text: lines.join("\n"), xs, ys, m, b };
}


// --- Plotting on canvas ---

function drawPlot(canvas, xs, ys, m, b, labelX, labelY) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const width = canvas.width;
  const height = canvas.height;

  ctx.clearRect(0, 0, width, height);
  if (xs.length === 0) return;

  const paddingLeft = 50;
  const paddingRight = 20;
  const paddingTop = 20;
  const paddingBottom = 45;

  const innerWidth = width - paddingLeft - paddingRight;
  const innerHeight = height - paddingTop - paddingBottom;

  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const xRange = maxX - minX || 1;
  const yRange = maxY - minY || 1;

  function xToCanvas(x) {
    return paddingLeft + ((x - minX) / xRange) * innerWidth;
  }
  function yToCanvas(y) {
    return paddingTop + innerHeight - ((y - minY) / yRange) * innerHeight;
  }

  // Axes
  ctx.strokeStyle = "#9ca3af";
  ctx.lineWidth = 1;

  // X-axis
  ctx.beginPath();
  ctx.moveTo(paddingLeft, paddingTop + innerHeight);
  ctx.lineTo(paddingLeft + innerWidth, paddingTop + innerHeight);
  ctx.stroke();

  // Y-axis
  ctx.beginPath();
  ctx.moveTo(paddingLeft, paddingTop);
  ctx.lineTo(paddingLeft, paddingTop + innerHeight);
  ctx.stroke();

  // Axis labels
  ctx.fillStyle = "#111827";
  ctx.font = "12px system-ui";

  ctx.textAlign = "center";
  ctx.fillText(labelX || "X", paddingLeft + innerWidth / 2, height - 10);

  ctx.save();
  ctx.translate(15, paddingTop + innerHeight / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(labelY || "Y", 0, 0);
  ctx.restore();

  // Scatter points
  ctx.fillStyle = "rgba(37, 99, 235, 0.8)";
  const pointRadius = 3;
  xs.forEach((x, i) => {
    const y = ys[i];
    ctx.beginPath();
    ctx.arc(xToCanvas(x), yToCanvas(y), pointRadius, 0, 2 * Math.PI);
    ctx.fill();
  });

  // Regression line
  if (!Number.isNaN(m) && !Number.isNaN(b)) {
    const x1 = minX;
    const x2 = maxX;
    const y1 = m * x1 + b;
    const y2 = m * x2 + b;

    ctx.strokeStyle = "rgba(220, 38, 38, 0.9)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(xToCanvas(x1), yToCanvas(y1));
    ctx.lineTo(xToCanvas(x2), yToCanvas(y2));
    ctx.stroke();
  }
}

// --- UI wiring ---

document.addEventListener("DOMContentLoaded", () => {
  const fileInput = document.getElementById("csvFile");
  const csvInfoEl = document.getElementById("csvInfo");
  const resultEl = document.getElementById("result");
  const columnListEl = document.getElementById("columnList");
  const selectedXEl = document.getElementById("selectedX");
  const selectedYEl = document.getElementById("selectedY");
  const runButton = document.getElementById("runButton");
  const plotCanvas = document.getElementById("plotCanvas");

  let df = null;
  let selectedX = null;
  let selectedY = null;

  function renderColumnList(columns) {
    columnListEl.innerHTML = "";
    columns.forEach(col => {
      const pill = document.createElement("button");
      pill.type = "button";
      pill.textContent = col;
      pill.className = "column-pill";
      pill.dataset.colName = col;
      pill.addEventListener("click", () => handleColumnClick(col));
      columnListEl.appendChild(pill);
    });
  }

  function updatePillSelection() {
    const pills = columnListEl.querySelectorAll(".column-pill");
    pills.forEach(pill => {
      const name = pill.dataset.colName;
      pill.classList.remove("selected-x", "selected-y");
      if (name === selectedX) pill.classList.add("selected-x");
      if (name === selectedY) pill.classList.add("selected-y");
    });
    selectedXEl.textContent = selectedX || "(none)";
    selectedYEl.textContent = selectedY || "(none)";
  }

  function handleColumnClick(col) {
    if (!selectedX) {
      selectedX = col;
    } else if (!selectedY && col !== selectedX) {
      selectedY = col;
    } else if (col === selectedX) {
      selectedX = null;
    } else if (col === selectedY) {
      selectedY = null;
    }
    updatePillSelection();
  }

  fileInput.addEventListener("change", () => {
    const file = fileInput.files[0];
    if (!file) {
      csvInfoEl.textContent = "No file selected.";
      df = null;
      columnListEl.innerHTML = "";
      selectedX = null;
      selectedY = null;
      updatePillSelection();
      drawPlot(plotCanvas, [], [], NaN, NaN);
      return;
    }

    const reader = new FileReader();
    reader.onload = e => {
      const csvText = e.target.result;
      df = parseCsv(csvText);

      const shape = getShape(df);
      const columns = getColumns(df);
      const headRows = getHead(df, 3);

      let info = "";
      info += `df.shape:\n(${shape[0]}, ${shape[1]})\n\n`;
      info += "df.columns:\n";
      info += columns.join("\n") + "\n\n";
      info += "df.head(3):\n";
      info += columns.join("\t") + "\n";
      headRows.forEach(row => {
        info += row.join("\t") + "\n";
      });

      csvInfoEl.textContent = info;

      renderColumnList(columns);
      selectedX = null;
      selectedY = null;
      updatePillSelection();
      resultEl.textContent = "";
      drawPlot(plotCanvas, [], [], NaN, NaN);
    };

    reader.onerror = () => {
      csvInfoEl.textContent = "Error reading file.";
      df = null;
      columnListEl.innerHTML = "";
      selectedX = null;
      selectedY = null;
      updatePillSelection();
      drawPlot(plotCanvas, [], [], NaN, NaN);
    };

    reader.readAsText(file);
  });

  runButton.addEventListener("click", () => {
    if (!df) {
      resultEl.textContent = "Please select a CSV file first.";
      return;
    }
    if (!selectedX || !selectedY) {
      resultEl.textContent = "Please select both X and Y columns by clicking the column names.";
      return;
    }

    try {
      const analysis = analyzeColumns(selectedX, selectedY, df);
      resultEl.textContent = analysis.text;
      drawPlot(
        plotCanvas,
        analysis.xs,
        analysis.ys,
        analysis.m,
        analysis.b,
        selectedX,
        selectedY
      );
    } catch (err) {
      console.error(err);
      resultEl.textContent = err.message || "An error occurred.";
      drawPlot(plotCanvas, [], [], NaN, NaN);
    }
  });
});
