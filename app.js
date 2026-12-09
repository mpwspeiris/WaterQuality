/**
 * =========================================================================
 * WaterQuality Classic — Pure HTML5 JavaScript Application Engine
 * =========================================================================
 * 🧠 WELCOME TO THE JAVASCRIPT CODE!
 * 
 * Think of:
 * - HTML as the SKELETON (bones)
 * - CSS as the SKIN and CLOTHES (looks and colors)
 * - JavaScript as the BRAIN and MUSCLES (makes things move and calculate)
 * 
 * This file does 5 big jobs:
 * 1. Reads the local telemetry.csv file (where Arduino writes data)
 * 2. Calculates the 0-100 Water Quality Score (WQI) like a report card
 * 3. Checks for ecological alarms (Hypoxia, Muddy Runoff, Algae Blooms)
 * 4. Draws the line graph on the HTML5 <canvas> (like math graph paper!)
 * 5. Updates the numbers on the screen every few seconds
 * =========================================================================
 */

(function () {
  'use strict';

  // -------------------------------------------------------------------------
  // 🔬 1. SCIENTIFIC SENSOR CONFIGURATION & SAFE BOUNDS
  // -------------------------------------------------------------------------
  // KID TIP: Each sensor measures something different in the water.
  // Here we define their friendly names, units (like °C or mg/L), and safe ranges!
  const PARAM_CONFIG = {
    temperature: {
      name: 'Temperature',
      unit: '°C',
      safeMin: 15.0,
      safeMax: 24.0,
      format: (v) => v.toFixed(1) // Shows 1 decimal place, e.g. "20.5"
    },
    turbidity: {
      name: 'Turbidity',
      unit: 'NTU',
      safeMin: 0.0,
      safeMax: 30.0,
      format: (v) => v.toFixed(1) // How clear or cloudy/muddy the water is
    },
    ph: {
      name: 'pH Level',
      unit: 'pH',
      safeMin: 6.5,
      safeMax: 8.5,
      format: (v) => v.toFixed(2) // 7 is pure neutral water. <7 is acid, >7 is alkaline
    },
    conductivity: {
      name: 'Conductivity',
      unit: 'µS/cm',
      safeMin: 100,
      safeMax: 800,
      format: (v) => Math.round(v).toString() // Measures dissolved salts and minerals
    },
    flowRate: {
      name: 'Flow Rate',
      unit: 'm/s',
      safeMin: 0.5,
      safeMax: 2.0,
      format: (v) => v.toFixed(2) // How fast the water is flowing
    }
  };

  // -------------------------------------------------------------------------
  // ⚙️ CALIBRATION NUDGE CONFIGURATION & DEFAULTS
  // -------------------------------------------------------------------------
  const DEFAULT_OFFSETS = {
    temperature: 0.0,
    turbidity: 0.0,
    ph: 0.0,
    conductivity: 0,
    flowRate: 0.0
  };

  const NUDGE_CONFIG = {
    temperature: {
      step: 0.1,
      formatVal: (v) => v !== null && v !== undefined ? v.toFixed(1) + ' °C' : '—',
      formatOffset: (v) => (v >= 0 ? '+' : '') + v.toFixed(1) + ' °C'
    },
    turbidity: {
      step: 0.5,
      formatVal: (v) => v !== null && v !== undefined ? v.toFixed(1) + ' NTU' : '—',
      formatOffset: (v) => (v >= 0 ? '+' : '') + v.toFixed(1) + ' NTU'
    },
    ph: {
      step: 0.05,
      formatVal: (v) => v !== null && v !== undefined ? v.toFixed(2) : '—',
      formatOffset: (v) => (v >= 0 ? '+' : '') + v.toFixed(2)
    },
    conductivity: {
      step: 5,
      formatVal: (v) => v !== null && v !== undefined ? Math.round(v) + ' µS/cm' : '—',
      formatOffset: (v) => (v >= 0 ? '+' : '') + Math.round(v) + ' µS/cm'
    },
    flowRate: {
      step: 0.05,
      formatVal: (v) => v !== null && v !== undefined ? v.toFixed(2) + ' m/s' : '—',
      formatOffset: (v) => (v >= 0 ? '+' : '') + v.toFixed(2) + ' m/s'
    }
  };

  // -------------------------------------------------------------------------
  // 💾 2. APP STATE (The Memory Box)
  // -------------------------------------------------------------------------
  // The computer remembers current readings, selected stations, and settings here.
  let state = {
    allReadings: [],           // Array of all rows loaded from the CSV (calibrated)
    rawRecords: [],            // Pure raw records before calibration offsets
    calibrationOffsets: Object.assign({}, DEFAULT_OFFSETS), // Live +/- calibration offsets
    filteredReadings: [],      // Readings for the currently selected station
    selectedStation: 'all',    // Which station is chosen in the dropdown
    stations: new Set(),       // Unique list of station names (e.g. "station_arduino_01")
    pollIntervalMs: 2000,      // Check the CSV every 2000 ms (2 seconds)
    pollTimer: null,           // The clock timer handle
    lastFetchedHash: null,     // Remembers if the file changed so we don't redraw for nothing
    chartParam: 'wqi',         // Which graph to draw on the canvas
    chartHistoryPoints: 60,    // How many points to display on the graph
    tableFilterQuery: ''       // Text typed into the search box
  };

  // -------------------------------------------------------------------------
  // 🎯 3. GRABBING HTML ELEMENTS (Linking HTML to JavaScript)
  // -------------------------------------------------------------------------
  // document.getElementById searches your HTML for matching id="..." tags
  const elements = {
    statusIndicator: document.getElementById('statusIndicator'),
    statusText: document.getElementById('statusText'),
    pollInterval: document.getElementById('pollInterval'),
    btnRefresh: document.getElementById('btnRefresh'),
    filePicker: document.getElementById('filePicker'),
    btnOpenCalibration: document.getElementById('btnOpenCalibration'),
    btnAddEntry: document.getElementById('btnAddEntry'),
    btnExportCsv: document.getElementById('btnExportCsv'),
    btnOpenHelp: document.getElementById('btnOpenHelp'),

    calibrationModal: document.getElementById('calibrationModal'),
    btnCloseCalModal: document.getElementById('btnCloseCalModal'),
    btnResetCalibration: document.getElementById('btnResetCalibration'),
    btnDoneCalibration: document.getElementById('btnDoneCalibration'),

    helpModal: document.getElementById('helpModal'),
    btnCloseHelpModal: document.getElementById('btnCloseHelpModal'),
    btnDoneHelpModal: document.getElementById('btnDoneHelpModal'),

    stationSelect: document.getElementById('stationSelect'),
    totalReadingsCount: document.getElementById('totalReadingsCount'),
    latestTimestamp: document.getElementById('latestTimestamp'),
    latestSource: document.getElementById('latestSource'),

    wqiBanner: document.getElementById('wqiBanner'),
    wqiScore: document.getElementById('wqiScore'),
    wqiStatusBadge: document.getElementById('wqiStatusBadge'),
    wqiExplanation: document.getElementById('wqiExplanation'),

    diagThermal: document.getElementById('diagThermal'),
    diagThermalStatus: document.getElementById('diagThermalStatus'),
    diagThermalDesc: document.getElementById('diagThermalDesc'),

    diagRunoff: document.getElementById('diagRunoff'),
    diagRunoffStatus: document.getElementById('diagRunoffStatus'),
    diagRunoffDesc: document.getElementById('diagRunoffDesc'),

    diagAcidSalinity: document.getElementById('diagAcidSalinity'),
    diagAcidSalinityStatus: document.getElementById('diagAcidSalinityStatus'),
    diagAcidSalinityDesc: document.getElementById('diagAcidSalinityDesc'),

    metricsGrid: document.getElementById('metricsGrid'),

    chartParamSelect: document.getElementById('chartParamSelect'),
    chartHistoryPoints: document.getElementById('chartHistoryPoints'),
    trendCanvas: document.getElementById('trendCanvas'),
    chartTooltip: document.getElementById('chartTooltip'),
    chartLegend: document.getElementById('chartLegend'),

    tableFilter: document.getElementById('tableFilter'),
    btnClearFilter: document.getElementById('btnClearFilter'),
    telemetryTableBody: document.getElementById('telemetryTableBody'),
    tableRowsInfo: document.getElementById('tableRowsInfo'),

    entryModal: document.getElementById('entryModal'),
    btnCloseModal: document.getElementById('btnCloseModal'),
    btnCancelModal: document.getElementById('btnCancelModal'),
    entryForm: document.getElementById('entryForm')
  };

  // -------------------------------------------------------------------------
  // 🧮 4. THE WQI (WATER QUALITY INDEX) ALGORITHM WITH DYNAMIC WEIGHTING
  // -------------------------------------------------------------------------
  // KID TIP: Think of this like a report card grade!
  // What if you only measured 1 sensor (like just Temperature)?
  // Instead of failing the missing sensors, we dynamically re-weight only
  // the sensors that are plugged in!
  function calculateWQI(metrics) {
    const weights = {
      ph: 0.30,
      turbidity: 0.25,
      temperature: 0.20,
      conductivity: 0.15,
      flowRate: 0.10
    };

    const sub = {};
    let activeWeightSum = 0;
    let activeCount = 0;

    // pH Level
    if (metrics.ph !== null && metrics.ph !== undefined) {
      const phVal = metrics.ph;
      activeCount++;
      activeWeightSum += weights.ph;
      if (phVal >= 7.0 && phVal <= 7.8) sub.ph = 100;
      else if (phVal >= 6.5 && phVal <= 8.5) sub.ph = 85;
      else if (phVal >= 6.0 && phVal <= 9.0) sub.ph = 55;
      else sub.ph = 20;
    }

    // Turbidity (Cloudiness in NTU)
    if (metrics.turbidity !== null && metrics.turbidity !== undefined) {
      const turbVal = metrics.turbidity;
      activeCount++;
      activeWeightSum += weights.turbidity;
      if (turbVal <= 5) sub.turbidity = 100;
      else if (turbVal <= 15) sub.turbidity = 85;
      else if (turbVal <= 30) sub.turbidity = 60;
      else if (turbVal <= 60) sub.turbidity = 30;
      else sub.turbidity = 10;
    }

    // Temperature (°C)
    if (metrics.temperature !== null && metrics.temperature !== undefined) {
      const tempVal = metrics.temperature;
      activeCount++;
      activeWeightSum += weights.temperature;
      if (tempVal >= 16 && tempVal <= 21) sub.temperature = 100;
      else if (tempVal >= 14 && tempVal <= 24) sub.temperature = 85;
      else if (tempVal >= 10 && tempVal <= 27) sub.temperature = 60;
      else sub.temperature = 25;
    }

    // Conductivity (µS/cm)
    if (metrics.conductivity !== null && metrics.conductivity !== undefined) {
      const condVal = metrics.conductivity;
      activeCount++;
      activeWeightSum += weights.conductivity;
      if (condVal >= 180 && condVal <= 500) sub.conductivity = 100;
      else if (condVal >= 120 && condVal <= 750) sub.conductivity = 80;
      else if (condVal >= 80 && condVal <= 1100) sub.conductivity = 50;
      else sub.conductivity = 20;
    }

    // Flow Rate (m/s)
    if (metrics.flowRate !== null && metrics.flowRate !== undefined) {
      const flVal = metrics.flowRate;
      activeCount++;
      activeWeightSum += weights.flowRate;
      if (flVal >= 0.5 && flVal <= 2.0) sub.flowRate = 100;
      else if (flVal >= 0.2 && flVal <= 3.0) sub.flowRate = 80;
      else if (flVal > 3.0 && flVal <= 4.5) sub.flowRate = 50;
      else sub.flowRate = 30;
    }

    // If zero sensors provided:
    if (activeCount === 0 || activeWeightSum === 0) {
      return { score: null, status: 'No Sensor Data', tier: 'none', activeCount: 0, isPartial: false };
    }

    // Calculate score dynamically scaled only across connected sensors!
    let score = 0;
    for (const key of Object.keys(sub)) {
      score += sub[key] * (weights[key] / activeWeightSum);
    }
    score = Math.round(score);

    let status = 'Critical / Non-Compliant';
    let tier = 'critical';

    if (score >= 90) {
      status = 'Optimal / Pristine';
      tier = 'optimal';
    } else if (score >= 75) {
      status = 'Good / Normal';
      tier = 'normal';
    } else if (score >= 55) {
      status = 'Moderate / Warning';
      tier = 'warning';
    }

    const isPartial = activeCount < 5;
    if (isPartial) {
      status = `${status} (Partial: ${activeCount}/5 Sensors)`;
    }

    return { score, status, tier, activeCount, isPartial };
  }

  // -------------------------------------------------------------------------
  // ⚙️ CALIBRATION ENGINE (LIVE +/- SENSOR NUDGE ADJUSTMENTS)
  // -------------------------------------------------------------------------
  function loadCalibrationOffsets() {
    try {
      const saved = localStorage.getItem('water_quality_calibration_offsets');
      if (saved) {
        const parsed = JSON.parse(saved);
        state.calibrationOffsets = Object.assign({}, DEFAULT_OFFSETS, parsed);
      }
    } catch (e) {
      console.warn('Could not read calibration from localStorage:', e);
    }
  }

  function saveCalibrationOffsets() {
    try {
      localStorage.setItem('water_quality_calibration_offsets', JSON.stringify(state.calibrationOffsets));
    } catch (e) {
      console.warn('Could not save calibration to localStorage:', e);
    }
  }

  function applyCalibrationToRecord(rawRec) {
    const offsets = state.calibrationOffsets;
    const rec = Object.assign({}, rawRec);
    rec.raw = {
      temperature: rawRec.temperature,
      turbidity: rawRec.turbidity,
      ph: rawRec.ph,
      conductivity: rawRec.conductivity,
      flowRate: rawRec.flowRate
    };

    if (rawRec.temperature !== null && rawRec.temperature !== undefined) {
      rec.temperature = Number((rawRec.temperature + (offsets.temperature || 0)).toFixed(1));
    }
    if (rawRec.turbidity !== null && rawRec.turbidity !== undefined) {
      rec.turbidity = Math.max(0, Number((rawRec.turbidity + (offsets.turbidity || 0)).toFixed(1)));
    }
    if (rawRec.ph !== null && rawRec.ph !== undefined) {
      rec.ph = Math.min(14, Math.max(0, Number((rawRec.ph + (offsets.ph || 0)).toFixed(2))));
    }
    if (rawRec.conductivity !== null && rawRec.conductivity !== undefined) {
      rec.conductivity = Math.max(0, Math.round(rawRec.conductivity + (offsets.conductivity || 0)));
    }
    if (rawRec.flowRate !== null && rawRec.flowRate !== undefined) {
      rec.flowRate = Math.max(0, Number((rawRec.flowRate + (offsets.flowRate || 0)).toFixed(2)));
    }

    // Run our WQI calculator dynamically on the calibrated numbers!
    const wqiResult = calculateWQI(rec);
    rec.wqi = wqiResult.score;
    rec.score = rec.wqi;
    rec.status = wqiResult.status;
    rec.tier = wqiResult.tier;
    rec.activeCount = wqiResult.activeCount;
    rec.isPartial = wqiResult.isPartial;

    return rec;
  }

  function reapplyCalibration() {
    state.allReadings = state.rawRecords.map(applyCalibrationToRecord);
    applyFilters();
    updateCalibrationModalLivePreview();
  }

  function updateCalibrationModalLivePreview() {
    const count = state.rawRecords.length;
    const latestRaw = count > 0 ? state.rawRecords[count - 1] : null;
    const latestCal = state.allReadings.length > 0 ? state.allReadings[state.allReadings.length - 1] : null;
    const offsets = state.calibrationOffsets;

    for (const [key, conf] of Object.entries(NUDGE_CONFIG)) {
      const rawEl = document.getElementById(`calRaw_${key}`);
      const offsetEl = document.getElementById(`calOffset_${key}`);
      const outEl = document.getElementById(`calOut_${key}`);

      const rawVal = latestRaw ? latestRaw[key] : null;
      const outVal = latestCal ? latestCal[key] : null;
      const offVal = offsets[key] || 0;

      if (rawEl) rawEl.textContent = conf.formatVal(rawVal);
      if (outEl) outEl.textContent = conf.formatVal(outVal);
      if (offsetEl) {
        offsetEl.textContent = conf.formatOffset(offVal);
        const pill = offsetEl.closest('.cal-offset-pill');
        if (pill) {
          if (Math.abs(offVal) > 0.0001) pill.classList.add('has-offset');
          else pill.classList.remove('has-offset');
        }
      }
    }
  }

  function handleNudge(param, direction) {
    const conf = NUDGE_CONFIG[param];
    if (!conf) return;

    let current = state.calibrationOffsets[param] || 0;
    const step = conf.step * direction;
    current = Number((current + step).toFixed(3));

    state.calibrationOffsets[param] = current;
    saveCalibrationOffsets();
    reapplyCalibration();
  }

  function resetAllCalibration() {
    state.calibrationOffsets = Object.assign({}, DEFAULT_OFFSETS);
    saveCalibrationOffsets();
    reapplyCalibration();
  }

  function openCalibrationModal() {
    updateCalibrationModalLivePreview();
    elements.calibrationModal.style.display = 'flex';
  }

  function closeCalibrationModal() {
    elements.calibrationModal.style.display = 'none';
  }

  function openHelpModal() {
    if (elements.helpModal) {
      elements.helpModal.style.display = 'flex';
    }
  }

  function closeHelpModal() {
    if (elements.helpModal) {
      elements.helpModal.style.display = 'none';
    }
  }

  function switchHelpTab(tabId) {
    document.querySelectorAll('.help-tab-btn').forEach((btn) => {
      const isTarget = btn.getAttribute('data-help-tab') === tabId;
      btn.classList.toggle('active', isTarget);
    });
    document.querySelectorAll('.help-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `helpPanel_${tabId}`);
    });
  }

  // -------------------------------------------------------------------------
  // 📄 5. CSV PARSER (Chopping CSV text into JavaScript objects)
  // -------------------------------------------------------------------------
  // Robust helper to parse sensor numbers, handling "N/A", "-", "--", "null", "none", or empty strings
  function parseSensorValue(raw) {
    if (raw === undefined || raw === null) return null;
    const str = String(raw).trim().toLowerCase();
    if (str === '' || str === '-' || str === '--' || str === 'n/a' || str === 'na' || str === 'null' || str === 'none') {
      return null;
    }
    const val = parseFloat(str);
    return isNaN(val) ? null : val;
  }

  function parseCSV(csvText) {
    if (!csvText || typeof csvText !== 'string') return [];

    // Split text into individual lines
    const lines = csvText.trim().split(/\r\n|\n|\r/);
    if (lines.length < 2) return [];

    // The very first line contains the column headers
    const headers = lines[0].split(',').map((h) => h.trim());
    const rawRecords = [];

    // Loop through each line after the header
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      const cols = line.split(',');
      if (cols.length < headers.length) continue;

      const row = {};
      for (let j = 0; j < headers.length; j++) {
        row[headers[j]] = cols[j] ? cols[j].trim() : '';
      }

      // Convert text strings to real numbers or null (if N/A, -, or blank)
      const rec = {
        stationId: row.stationId || 'station_default',
        timestamp: parseInt(row.timestamp, 10) || Date.now(),
        timestamp_iso: row.timestamp_iso || new Date().toISOString(),
        temperature: parseSensorValue(row.temperature),
        turbidity: parseSensorValue(row.turbidity),
        ph: parseSensorValue(row.ph),
        conductivity: parseSensorValue(row.conductivity),
        flowRate: parseSensorValue(row.flowRate),
        source: row.source || 'csv_import',
        enteredBy: row.enteredBy || 'System'
      };

      rawRecords.push(rec);
    }

    // Sort so older readings are first and latest readings are last
    rawRecords.sort((a, b) => a.timestamp - b.timestamp);
    state.rawRecords = rawRecords;

    // Apply live software calibration offsets!
    const records = rawRecords.map(applyCalibrationToRecord);
    return records;
  }

  // -------------------------------------------------------------------------
  // 🔄 6. TELEMETRY FETCHING & POLLING (Asking for new data)
  // -------------------------------------------------------------------------
  // KID TIP: "fetch" asks the local computer to open data/telemetry.csv.
  // We add "?t=..." to make sure the browser doesn't give us old cached data!
  async function fetchTelemetryCSV() {
    try {
      const cacheBuster = Date.now();
      const response = await fetch(`./data/telemetry.csv?t=${cacheBuster}`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} loading telemetry.csv`);
      }
      const text = await response.text();

      // If the file hasn't changed since last check, do nothing!
      if (text === state.lastFetchedHash) {
        return;
      }
      state.lastFetchedHash = text;

      // Parse the new CSV contents
      const records = parseCSV(text);
      if (records.length > 0) {
        updateDataset(records);
        setConnectionStatus(true, `Loaded ${records.length} records from CSV`);
      }
    } catch (err) {
      console.warn('Fetch error:', err.message);
      setConnectionStatus(false, 'Unable to auto-fetch ./data/telemetry.csv (Click "Open CSV")');
    }
  }

  // Updates the green/red indicator dot at the top of the screen
  function setConnectionStatus(online, message) {
    const dot = elements.statusIndicator.querySelector('.status-dot');
    if (online) {
      dot.className = 'status-dot online';
      elements.statusText.textContent = message;
    } else {
      dot.className = 'status-dot error';
      elements.statusText.textContent = message;
    }
  }

  // Starts the recurring timer based on the dropdown (Every 2s, 5s, etc.)
  function setupPolling() {
    if (state.pollTimer) {
      clearInterval(state.pollTimer);
      state.pollTimer = null;
    }
    const interval = parseInt(elements.pollInterval.value, 10);
    state.pollIntervalMs = interval;

    if (interval > 0) {
      state.pollTimer = setInterval(fetchTelemetryCSV, interval);
    }
  }

  // -------------------------------------------------------------------------
  // 🗂️ 7. DATASET UPDATES & STATION FILTERING
  // -------------------------------------------------------------------------
  function updateDataset(records) {
    state.allReadings = records;

    // Find all different station IDs in the file
    state.stations.clear();
    records.forEach((r) => state.stations.add(r.stationId));

    // Fill the Station dropdown menu
    const currentVal = elements.stationSelect.value;
    elements.stationSelect.innerHTML = '<option value="all">All Stations</option>';
    state.stations.forEach((st) => {
      const opt = document.createElement('option');
      opt.value = st;
      opt.textContent = st;
      if (st === currentVal) opt.selected = true;
      elements.stationSelect.appendChild(opt);
    });

    applyFilters();
    updateCalibrationModalLivePreview();
  }

  function applyFilters() {
    const station = elements.stationSelect.value;
    state.selectedStation = station;

    if (station === 'all') {
      state.filteredReadings = [...state.allReadings];
    } else {
      state.filteredReadings = state.allReadings.filter((r) => r.stationId === station);
    }

    renderDashboard();
  }

  // -------------------------------------------------------------------------
  // 🖥️ 8. RENDERING THE DASHBOARD (Putting numbers into HTML)
  // -------------------------------------------------------------------------
  function renderDashboard() {
    const count = state.filteredReadings.length;
    elements.totalReadingsCount.textContent = count;

    if (count === 0) {
      elements.latestTimestamp.textContent = '—';
      elements.latestSource.textContent = '—';
      elements.wqiScore.textContent = '--';
      elements.wqiStatusBadge.textContent = 'No Telemetry';
      elements.wqiStatusBadge.className = 'wqi-badge';
      elements.telemetryTableBody.innerHTML = '<tr><td colspan="10" class="table-empty">No records found.</td></tr>';
      renderEmptyCanvas();
      return;
    }

    // The last item in the array is the most recent sample!
    const latest = state.filteredReadings[count - 1];

    // Format human-friendly timestamp (e.g. 9/25/2026, 10:00:00 AM)
    const dateObj = new Date(latest.timestamp);
    elements.latestTimestamp.textContent = dateObj.toLocaleDateString() + ' ' + dateObj.toLocaleTimeString();
    elements.latestSource.textContent = latest.source + (latest.enteredBy ? ` (${latest.enteredBy})` : '');

    // Display master WQI score
    elements.wqiScore.textContent = latest.wqi !== null ? latest.wqi : '--';
    elements.wqiStatusBadge.textContent = latest.status;
    elements.wqiStatusBadge.className = `wqi-badge ${latest.tier}`;

    // Color the big score number
    if (latest.wqi === null) elements.wqiScore.style.color = 'var(--text-light)';
    else if (latest.tier === 'optimal') elements.wqiScore.style.color = 'var(--color-green)';
    else if (latest.tier === 'normal') elements.wqiScore.style.color = 'var(--color-blue)';
    else if (latest.tier === 'warning') elements.wqiScore.style.color = 'var(--color-yellow)';
    else elements.wqiScore.style.color = 'var(--color-red)';

    let explanation = '';
    if (latest.wqi === null) {
      explanation = 'Awaiting sensor readings. Connect probes or record a manual test sample.';
    } else if (latest.isPartial) {
      explanation = `Partial telemetry active (${latest.activeCount} of 5 sensors). Score dynamically weighted for connected probes.`;
    } else if (latest.wqi >= 90) {
      explanation = 'Ecosystem parameters are optimal. Turbidity, pH, and flow are within pristine limits.';
    } else if (latest.wqi >= 75) {
      explanation = 'Water quality is within normal environmental guidelines. Minor seasonal variations detected.';
    } else if (latest.wqi >= 55) {
      explanation = 'Moderate degradation detected. Check parameter alerts for elevated turbidity or mineral concentrations.';
    } else {
      explanation = 'CRITICAL: Severe non-compliance detected. Runoff surge, thermal shock, or extreme pH event in progress!';
    }
    elements.wqiExplanation.textContent = explanation;

    // Run the 3 science alarms
    evaluateDiagnostics(latest);

    // Build the 5 sensor cards
    renderMetricCards(latest);

    // Draw the trend chart
    renderTrendCanvas();

    // Fill the spreadsheet table
    renderTable();
  }

  // -------------------------------------------------------------------------
  // 🚨 9. ECOLOGICAL DIAGNOSTICS (Science Smart Checks)
  // -------------------------------------------------------------------------
  function evaluateDiagnostics(latest) {
    // Check 1: Thermal Stress (Requires Temperature)
    if (latest.temperature === null || latest.temperature === undefined) {
      elements.diagThermal.className = 'diag-card';
      elements.diagThermalStatus.className = 'diag-status na';
      elements.diagThermalStatus.textContent = 'AWAITING SENSOR';
      elements.diagThermalDesc.textContent = 'Requires Temperature sensor to monitor aquatic thermal stress.';
    } else {
      const isThermalAlert = latest.temperature > 26.0 || latest.temperature < 10.0;
      if (isThermalAlert) {
        elements.diagThermal.className = 'diag-card alert';
        elements.diagThermalStatus.className = 'diag-status alert';
        elements.diagThermalStatus.textContent = 'THERMAL STRESS ALERT';
        elements.diagThermalDesc.textContent = `Abnormal water temperature (${latest.temperature.toFixed(1)}°C). Risk of ecological shock to cold-water species!`;
      } else {
        elements.diagThermal.className = 'diag-card';
        elements.diagThermalStatus.className = 'diag-status normal';
        elements.diagThermalStatus.textContent = 'SAFE / NORMAL';
        elements.diagThermalDesc.textContent = `Water temperature is optimal for aquatic life (${latest.temperature.toFixed(1)}°C).`;
      }
    }

    // Check 2: Sediment Runoff (Requires both Turbidity and Flow Rate)
    if (latest.turbidity === null || latest.flowRate === null) {
      elements.diagRunoff.className = 'diag-card';
      elements.diagRunoffStatus.className = 'diag-status na';
      elements.diagRunoffStatus.textContent = 'AWAITING SENSOR';
      elements.diagRunoffDesc.textContent = 'Requires both Turbidity and Flow Rate sensors to detect sediment surges.';
    } else {
      const isRunoff = latest.turbidity > 25.0 && latest.flowRate > 1.8;
      if (isRunoff) {
        elements.diagRunoff.className = 'diag-card alert';
        elements.diagRunoffStatus.className = 'diag-status alert';
        elements.diagRunoffStatus.textContent = 'SEDIMENT SURGE';
        elements.diagRunoffDesc.textContent = `High flow (${latest.flowRate.toFixed(2)} m/s) carrying suspended solids (${latest.turbidity.toFixed(1)} NTU). Storm runoff or bank erosion!`;
      } else {
        elements.diagRunoff.className = 'diag-card';
        elements.diagRunoffStatus.className = 'diag-status normal';
        elements.diagRunoffStatus.textContent = 'SAFE / NORMAL';
        elements.diagRunoffDesc.textContent = `Water clarity (${latest.turbidity.toFixed(1)} NTU) and flow rate (${latest.flowRate.toFixed(2)} m/s) are stable.`;
      }
    }

    // Check 3: Acid & Salinity Balance (Requires both pH and Conductivity)
    if (latest.ph === null || latest.conductivity === null) {
      elements.diagAcidSalinity.className = 'diag-card';
      elements.diagAcidSalinityStatus.className = 'diag-status na';
      elements.diagAcidSalinityStatus.textContent = 'AWAITING SENSOR';
      elements.diagAcidSalinityDesc.textContent = 'Requires both pH and Conductivity sensors to evaluate chemical balance.';
    } else {
      const isAcid = latest.ph < 6.5 || latest.ph > 8.5;
      const isSaline = latest.conductivity > 800 || latest.conductivity < 100;
      if (isAcid || isSaline) {
        elements.diagAcidSalinity.className = 'diag-card alert';
        elements.diagAcidSalinityStatus.className = 'diag-status alert';
        elements.diagAcidSalinityStatus.textContent = 'BALANCE ALERT';
        elements.diagAcidSalinityDesc.textContent = `Imbalance detected: pH ${latest.ph.toFixed(2)}, EC ${Math.round(latest.conductivity)} µS/cm. Potential chemical or mineral anomaly!`;
      } else {
        elements.diagAcidSalinity.className = 'diag-card';
        elements.diagAcidSalinityStatus.className = 'diag-status normal';
        elements.diagAcidSalinityStatus.textContent = 'SAFE / NORMAL';
        elements.diagAcidSalinityDesc.textContent = `pH is well-buffered (${latest.ph.toFixed(2)}) and mineral conductivity is normal (${Math.round(latest.conductivity)} µS/cm).`;
      }
    }
  }

  // -------------------------------------------------------------------------
  // 🃏 10. DYNAMIC 8 PARAMETER METRIC CARDS
  // -------------------------------------------------------------------------
  function renderMetricCards(latest) {
    elements.metricsGrid.innerHTML = '';

    for (const [key, conf] of Object.entries(PARAM_CONFIG)) {
      const val = latest[key];
      let badgeClass = 'normal';
      let badgeText = 'Normal';
      let valDisplay = '—';
      let safeRangeText = `Safe Range: ${conf.safeMin} – ${conf.safeMax} ${conf.unit}`;

      if (val === null || val === undefined) {
        badgeClass = 'na';
        badgeText = 'No Data';
        valDisplay = '—';
        safeRangeText = `Safe Range: ${conf.safeMin} – ${conf.safeMax} ${conf.unit} (No Sensor)`;
      } else {
        valDisplay = conf.format(val);
        // Check if value is outside safe limits
        if (val < conf.safeMin || val > conf.safeMax) {
          const diff = Math.max(conf.safeMin - val, val - conf.safeMax);
          const range = conf.safeMax - conf.safeMin;
          if (diff > range * 0.4) {
            badgeClass = 'critical';
            badgeText = 'Critical';
          } else {
            badgeClass = 'warning';
            badgeText = 'Warning';
          }
        }
      }

      // Create a new HTML card box for this sensor
      const card = document.createElement('div');
      card.className = 'metric-card';
      card.innerHTML = `
        <div class="metric-top">
          <span class="metric-name">${conf.name}</span>
          <span class="metric-badge ${badgeClass}">${badgeText}</span>
        </div>
        <div class="metric-val-wrap">
          <span class="metric-val">${valDisplay}</span>
          <span class="metric-unit">${conf.unit}</span>
        </div>
        <div class="metric-safe-range">${safeRangeText}</div>
      `;
      elements.metricsGrid.appendChild(card);
    }
  }

  // -------------------------------------------------------------------------
  // 📈 11. PURE NATIVE HTML5 CANVAS TREND CHART
  // -------------------------------------------------------------------------
  // KID TIP: This is like drawing with code!
  // We tell the browser:
  // - Move pen to coordinate (X, Y)
  // - Draw line to next point
  // - Pick a color (ctx.strokeStyle = '#1a73e8')
  // No external chart libraries needed!
  let canvasHoverData = null;

  function renderEmptyCanvas() {
    const canvas = elements.trendCanvas;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  // Defines the colors and labels for each chart option
  function getChartSeriesConfig(mode) {
    switch (mode) {
      case 'temp_flow':
        return [
          { key: 'temperature', label: 'Temperature (°C)', color: '#d93025' },
          { key: 'flowRate', label: 'Flow Rate (m/s)', color: '#137333' }
        ];
      case 'turb_flow':
        return [
          { key: 'turbidity', label: 'Turbidity (NTU)', color: '#b06000' },
          { key: 'flowRate', label: 'Flow Rate (m/s)', color: '#137333' }
        ];
      case 'ph_ec':
        return [
          { key: 'ph', label: 'pH Level', color: '#1a73e8', minBound: 0, maxBound: 14 },
          { key: 'conductivity', label: 'Conductivity (µS/cm x0.01)', color: '#5e35b1', transform: (v) => v * 0.01 }
        ];
      case 'turbidity':
        return [
          { key: 'turbidity', label: 'Turbidity (NTU)', color: '#b06000' }
        ];
      case 'temperature':
        return [
          { key: 'temperature', label: 'Temperature (°C)', color: '#d93025' }
        ];
      case 'flowRate':
        return [
          { key: 'flowRate', label: 'Flow Rate (m/s)', color: '#137333' }
        ];
      case 'ph':
        return [
          { key: 'ph', label: 'pH Level', color: '#1a73e8', minBound: 0, maxBound: 14 }
        ];
      case 'conductivity':
        return [
          { key: 'conductivity', label: 'Conductivity (µS/cm)', color: '#5e35b1' }
        ];
      case 'wqi':
      default:
        return [
          { key: 'wqi', label: 'WQI Composite Score (0-100)', color: '#137333', minBound: 0, maxBound: 100 }
        ];
    }
  }

  function renderTrendCanvas() {
    const canvas = elements.trendCanvas;
    const ctx = canvas.getContext('2d');

    // Handle high-resolution retina screens so lines never look blurry!
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const width = rect.width;
    const height = rect.height;

    // Erase canvas before redrawing
    ctx.clearRect(0, 0, width, height);

    // Pick how many past samples to draw
    const pointsCountChoice = elements.chartHistoryPoints.value;
    let dataPoints = [...state.filteredReadings];
    if (pointsCountChoice !== 'all') {
      const limit = parseInt(pointsCountChoice, 10);
      dataPoints = dataPoints.slice(-limit);
    }

    if (dataPoints.length < 2) {
      ctx.fillStyle = '#5f6368';
      ctx.font = '13px ' + getComputedStyle(document.body).fontFamily;
      ctx.textAlign = 'center';
      ctx.fillText('Awaiting more telemetry data points...', width / 2, height / 2);
      return;
    }

    const mode = elements.chartParamSelect.value;
    const seriesList = getChartSeriesConfig(mode);

    // Build the legend items below the chart
    elements.chartLegend.innerHTML = seriesList
      .map(
        (s) => `
        <div class="legend-item">
          <span class="legend-color-box" style="background-color: ${s.color};"></span>
          <span>${s.label}</span>
        </div>
      `
      )
      .join('');

    // Margins around the graph for axis labels
    const padding = { top: 25, right: 30, bottom: 40, left: 55 };
    const chartW = width - padding.left - padding.right;
    const chartH = height - padding.top - padding.bottom;

    // Find smallest and largest numbers so graph fits automatically
    let minVal = Infinity;
    let maxVal = -Infinity;

    seriesList.forEach((s) => {
      if (s.minBound !== undefined) minVal = Math.min(minVal, s.minBound);
      if (s.maxBound !== undefined) maxVal = Math.max(maxVal, s.maxBound);

      dataPoints.forEach((pt) => {
        let val = pt[s.key] || 0;
        if (s.transform) val = s.transform(val);
        if (val < minVal) minVal = val;
        if (val > maxVal) maxVal = val;
      });
    });

    if (minVal === maxVal) {
      minVal -= 1;
      maxVal += 1;
    }
    // Add 10% breathing space at the top and bottom
    const span = maxVal - minVal;
    if (seriesList[0].minBound === undefined) minVal = Math.max(0, minVal - span * 0.1);
    if (seriesList[0].maxBound === undefined) maxVal = maxVal + span * 0.1;

    // Draw horizontal grid lines and Y-axis numbers
    const ySteps = 4;
    ctx.strokeStyle = '#f1f3f4';
    ctx.lineWidth = 1;
    ctx.fillStyle = '#80868b';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'right';

    for (let i = 0; i <= ySteps; i++) {
      const y = padding.top + (chartH / ySteps) * i;
      const val = maxVal - ((maxVal - minVal) / ySteps) * i;

      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(width - padding.right, y);
      ctx.stroke();

      ctx.fillText(val.toFixed(1), padding.left - 8, y + 4);
    }

    // Draw time stamps along the bottom (X-axis)
    ctx.textAlign = 'center';
    const xSteps = Math.min(5, dataPoints.length - 1);
    for (let i = 0; i <= xSteps; i++) {
      const idx = Math.floor((i / xSteps) * (dataPoints.length - 1));
      const pt = dataPoints[idx];
      const x = padding.left + (chartW / (dataPoints.length - 1)) * idx;

      const date = new Date(pt.timestamp);
      const timeStr = date.getHours().toString().padStart(2, '0') + ':' + date.getMinutes().toString().padStart(2, '0');

      ctx.fillText(timeStr, x, height - padding.bottom + 18);
    }

    // Save positions so mouse hover can show the tooltip
    canvasHoverData = {
      padding,
      chartW,
      chartH,
      minVal,
      maxVal,
      dataPoints,
      seriesList,
      pixelPoints: []
    };

    // Draw the colored line for each series!
    seriesList.forEach((s) => {
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 2;
      ctx.beginPath();

      const pxArray = [];

      for (let i = 0; i < dataPoints.length; i++) {
        const pt = dataPoints[i];
        let val = pt[s.key];
        if (val === null || val === undefined) {
          // If value is missing, skip drawing this point so it doesn't plummet to zero!
          continue;
        }
        if (s.transform) val = s.transform(val);

        // Convert data values into pixel coordinates
        const x = padding.left + (chartW / (dataPoints.length - 1)) * i;
        const normY = (val - minVal) / (maxVal - minVal);
        const y = padding.top + chartH * (1 - normY);

        pxArray.push({ x, y, pt, val, s });

        if (pxArray.length === 1) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      canvasHoverData.pixelPoints.push(pxArray);

      // Draw a neat circle dot on the most recent valid reading
      if (pxArray.length > 0) {
        const lastPx = pxArray[pxArray.length - 1];
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(lastPx.x, lastPx.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  // -------------------------------------------------------------------------
  // 🖱️ 12. CANVAS HOVER TOOLTIP (Shows values under mouse cursor)
  // -------------------------------------------------------------------------
  elements.trendCanvas.addEventListener('mousemove', (e) => {
    if (!canvasHoverData || !canvasHoverData.pixelPoints.length) return;

    const rect = elements.trendCanvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const { padding, chartW, dataPoints, seriesList } = canvasHoverData;
    if (mouseX < padding.left || mouseX > padding.left + chartW) {
      elements.chartTooltip.style.display = 'none';
      return;
    }

    // Find the nearest data point to the cursor
    const frac = (mouseX - padding.left) / chartW;
    const idx = Math.round(frac * (dataPoints.length - 1));
    const pt = dataPoints[idx];
    if (!pt) return;

    const date = new Date(pt.timestamp);
    const dateStr = date.toLocaleDateString() + ' ' + date.toLocaleTimeString();

    let tipHtml = `<strong>${dateStr}</strong><br>`;
    seriesList.forEach((s) => {
      let val = pt[s.key];
      if (val === null || val === undefined) {
        tipHtml += `<span style="color:${s.color};">●</span> ${s.label}: <em style="color:#bdc1c6;">No Data</em><br>`;
      } else {
        if (s.transform) val = s.transform(val);
        tipHtml += `<span style="color:${s.color};">●</span> ${s.label}: <strong>${val.toFixed(2)}</strong><br>`;
      }
    });

    elements.chartTooltip.innerHTML = tipHtml;
    elements.chartTooltip.style.display = 'block';

    const tipX = Math.min(rect.width - 160, Math.max(10, mouseX + 15));
    const tipY = Math.max(10, mouseY - 40);
    elements.chartTooltip.style.left = `${tipX}px`;
    elements.chartTooltip.style.top = `${tipY}px`;
  });

  elements.trendCanvas.addEventListener('mouseleave', () => {
    elements.chartTooltip.style.display = 'none';
  });

  // Automatically redraw graph when browser window is resized
  window.addEventListener('resize', () => {
    if (state.filteredReadings.length > 0) {
      renderTrendCanvas();
    }
  });

  // -------------------------------------------------------------------------
  // 📑 13. SPREADSHEET TABLE & TEXT FILTER
  // -------------------------------------------------------------------------
  function renderTable() {
    const query = state.tableFilterQuery.toLowerCase().trim();
    let rows = [...state.filteredReadings].reverse(); // Most recent first

    if (query) {
      rows = rows.filter((r) => {
        const rowStr = `${r.stationId} ${r.status} ${r.source} ${r.enteredBy} ${r.timestamp_iso}`.toLowerCase();
        return rowStr.includes(query);
      });
    }

    elements.tableRowsInfo.textContent = `Showing ${rows.length} of ${state.filteredReadings.length} entries`;

    if (rows.length === 0) {
      elements.telemetryTableBody.innerHTML = '<tr><td colspan="10" class="table-empty">No matching entries.</td></tr>';
      return;
    }

    // Helper functions to format numbers or display "—" for missing values
    const fmt = (v, digits) => (v !== null && v !== undefined) ? v.toFixed(digits) : '<span style="color:#80868b;">—</span>';
    const fmtInt = (v) => (v !== null && v !== undefined) ? Math.round(v).toString() : '<span style="color:#80868b;">—</span>';

    // Display latest 100 rows for high performance
    const displayRows = rows.slice(0, 100);
    elements.telemetryTableBody.innerHTML = displayRows
      .map((r) => {
        const d = new Date(r.timestamp);
        const timeFmt = d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const wqiDisplay = r.wqi !== null ? `<strong>${r.wqi}</strong>` : '<span style="color:#80868b;">—</span>';
        return `
        <tr>
          <td>${timeFmt}</td>
          <td>${r.stationId}</td>
          <td>${fmt(r.temperature, 1)}</td>
          <td>${fmt(r.turbidity, 1)}</td>
          <td>${fmt(r.ph, 2)}</td>
          <td>${fmtInt(r.conductivity)}</td>
          <td>${fmt(r.flowRate, 2)}</td>
          <td>${wqiDisplay}</td>
          <td><span class="metric-badge ${r.tier}">${r.status}</span></td>
          <td>${r.source}</td>
        </tr>
      `;
      })
      .join('');
  }

  // -------------------------------------------------------------------------
  // 📝 14. MANUAL ENTRY FORM & CSV EXPORT
  // -------------------------------------------------------------------------
  function openModal() {
    elements.entryModal.style.display = 'flex';
  }

  function closeModal() {
    elements.entryModal.style.display = 'none';
  }

  async function handleManualEntrySubmit(e) {
    e.preventDefault();

    const now = Date.now();
    const newRecord = {
      stationId: document.getElementById('formStationId').value.trim() || 'station_manual_01',
      timestamp: now,
      timestamp_iso: new Date(now).toISOString(),
      temperature: parseFloat(document.getElementById('formTemp').value) || 20.0,
      turbidity: parseFloat(document.getElementById('formTurb').value) || 3.0,
      ph: parseFloat(document.getElementById('formPH').value) || 7.4,
      conductivity: parseFloat(document.getElementById('formCond').value) || 390,
      flowRate: parseFloat(document.getElementById('formFlow').value) || 1.2,
      source: 'manual_entry',
      enteredBy: document.getElementById('formEnteredBy').value.trim() || 'Technician'
    };

    const wqi = calculateWQI(newRecord);
    newRecord.wqi = wqi.score;
    newRecord.status = wqi.status;
    newRecord.tier = wqi.tier;

    // Send POST request to serve.py so it saves directly into data/telemetry.csv
    try {
      const resp = await fetch('/api/entry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newRecord)
      });
      if (resp.ok) {
        console.log('Record appended to CSV via local server.');
      }
    } catch {
      // In offline mode without server, keep in browser memory
    }

    state.allReadings.push(newRecord);
    updateDataset(state.allReadings);
    closeModal();
    alert(`Reading recorded! WQI: ${newRecord.wqi} (${newRecord.status})`);
  }

  // Exports the table as a downloadable CSV file
  function exportCSV() {
    if (state.allReadings.length === 0) {
      alert('No data available to export.');
      return;
    }

    const headers = [
      'stationId',
      'timestamp',
      'timestamp_iso',
      'temperature',
      'turbidity',
      'ph',
      'conductivity',
      'flowRate',
      'wqi',
      'status',
      'source',
      'enteredBy'
    ];

    const lines = [headers.join(',')];
    state.allReadings.forEach((r) => {
      const row = [
        r.stationId,
        r.timestamp,
        r.timestamp_iso,
        r.temperature,
        r.turbidity,
        r.ph,
        r.conductivity,
        r.flowRate,
        r.wqi,
        `"${r.status}"`,
        r.source,
        `"${r.enteredBy}"`
      ];
      lines.push(row.join(','));
    });

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `water_quality_telemetry_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  // -------------------------------------------------------------------------
  // 🔌 15. EVENT LISTENERS (Listening for user clicks & keystrokes)
  // -------------------------------------------------------------------------
  function setupEventListeners() {
    // Refresh controls
    elements.pollInterval.addEventListener('change', setupPolling);
    elements.btnRefresh.addEventListener('click', fetchTelemetryCSV);

    // File picker fallback (for opening files from computer)
    elements.filePicker.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (evt) => {
        const text = evt.target.result;
        const records = parseCSV(text);
        if (records.length > 0) {
          updateDataset(records);
          setConnectionStatus(true, `Loaded ${records.length} records from ${file.name}`);
        }
      };
      reader.readAsText(file);
    });

    // Station selector dropdown
    elements.stationSelect.addEventListener('change', applyFilters);

    // Chart controls
    elements.chartParamSelect.addEventListener('change', renderTrendCanvas);
    elements.chartHistoryPoints.addEventListener('change', renderTrendCanvas);

    // Search input
    elements.tableFilter.addEventListener('input', (e) => {
      state.tableFilterQuery = e.target.value;
      renderTable();
    });

    elements.btnClearFilter.addEventListener('click', () => {
      elements.tableFilter.value = '';
      state.tableFilterQuery = '';
      renderTable();
    });

    // Modal popup triggers
    elements.btnAddEntry.addEventListener('click', openModal);
    elements.btnCloseModal.addEventListener('click', closeModal);
    elements.btnCancelModal.addEventListener('click', closeModal);
    elements.entryForm.addEventListener('submit', handleManualEntrySubmit);

    // Calibration modal triggers
    if (elements.btnOpenCalibration) {
      elements.btnOpenCalibration.addEventListener('click', openCalibrationModal);
    }
    if (elements.btnCloseCalModal) {
      elements.btnCloseCalModal.addEventListener('click', closeCalibrationModal);
    }
    if (elements.btnDoneCalibration) {
      elements.btnDoneCalibration.addEventListener('click', closeCalibrationModal);
    }
    if (elements.btnResetCalibration) {
      elements.btnResetCalibration.addEventListener('click', resetAllCalibration);
    }

    // Nudge buttons (+ and -) inside Calibration Modal
    document.querySelectorAll('.btn-nudge-add').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const param = e.currentTarget.getAttribute('data-param');
        if (param) handleNudge(param, +1);
      });
    });

    document.querySelectorAll('.btn-nudge-sub').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const param = e.currentTarget.getAttribute('data-param');
        if (param) handleNudge(param, -1);
      });
    });

    // Export button
    elements.btnExportCsv.addEventListener('click', exportCSV);

    // Help & Calculations modal triggers
    if (elements.btnOpenHelp) {
      elements.btnOpenHelp.addEventListener('click', openHelpModal);
    }
    if (elements.btnCloseHelpModal) {
      elements.btnCloseHelpModal.addEventListener('click', closeHelpModal);
    }
    if (elements.btnDoneHelpModal) {
      elements.btnDoneHelpModal.addEventListener('click', closeHelpModal);
    }
    if (elements.helpModal) {
      elements.helpModal.addEventListener('click', (e) => {
        if (e.target === elements.helpModal) {
          closeHelpModal();
        }
      });
    }
    document.querySelectorAll('.help-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tabId = btn.getAttribute('data-help-tab');
        if (tabId) switchHelpTab(tabId);
      });
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && elements.helpModal && elements.helpModal.style.display !== 'none') {
        closeHelpModal();
      }
    });
  }

  // -------------------------------------------------------------------------
  // 🚀 16. APP LAUNCH!
  // -------------------------------------------------------------------------
  loadCalibrationOffsets(); // Load persistent +/- offsets from localStorage
  setupEventListeners();   // Connect all buttons
  setupPolling();          // Start auto-refresh clock
  fetchTelemetryCSV();     // Load first batch of data!
})();
