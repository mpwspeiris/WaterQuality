# WaterQuality Classic

A lightweight, local-first water quality monitoring platform built with **100% pure native HTML5, CSS, and JavaScript** (zero external frameworks or third-party libraries). 

Features a clean, minimalist Google-style interface on a crisp white background that continuously reads and visualizes water quality telemetry logged by an Arduino directly into a local CSV file.

---

## Key Features

- **Pure HTML5 / Zero Dependencies**: No Node.js, npm, React, Vite, or external CDN dependencies. Runs immediately in any web browser.
- **Minimalist Clean Aesthetic**: Clean white background (`#ffffff`), crisp dark typography (`#202124`), subtle borders (`#dadce0`), Google flat buttons, and zero clutter.
- **Direct Arduino-to-CSV Ingestion**: Arduino logs raw sensor readings over USB Serial; `scripts/arduino_logger.py` formats and appends them to `data/telemetry.csv` in real time.
- **8 Scientific Parameters**:
  - Temperature (°C)
  - Dissolved Oxygen (mg/L)
  - Turbidity (NTU)
  - pH Level (0.00 – 14.00)
  - Electrical Conductivity (µS/cm)
  - Nitrates ($NO_3^-$ mg/L)
  - Phosphates ($PO_4^{3-}$ mg/L)
  - Flow Rate (m/s)
- **Domain Intelligence**:
  - Continuous **Water Quality Index (WQI)** weighted calculation (0–100 score with Optimal, Good, Moderate, and Critical condition tiers).
  - Real-time **Ecological Diagnostics**:
    - *Hypoxia Risk*: Detects thermal stratification and low oxygen ($T > 23^\circ\text{C}$ and $DO < 5.0\text{ mg/L}$).
    - *Sediment Runoff*: Detects storm flow surges and turbidity spikes ($Turb > 15\text{ NTU}$).
    - *Eutrophication*: Flags algal bloom triggers ($NO_3 > 5.0\text{ mg/L}$ and $PO_4 > 0.05\text{ mg/L}$).
- **Pure Native `<canvas>` Trend Visualizer**: 100% vanilla JavaScript 2D canvas drawing historical trends with mouse hover tooltips.
- **Manual Data Logging**: Technician modal form with safe range validation that can append records directly to the CSV.

---

## Directory Structure

```
d:/project/StrykersLab-Clasic/
├── index.html               # Pure HTML5 dashboard
├── style.css                # Minimalist Google-style clean white CSS
├── app.js                   # Vanilla JS engine: CSV parsing, WQI, native Canvas chart, polling
├── serve.py                 # Zero-dependency local server runner (Python standard library)
├── arduino/
│   └── water_quality.ino    # Arduino sketch template for reading 8 sensors
├── scripts/
│   ├── arduino_logger.py    # Listens to Arduino USB COM port and appends to CSV
│   └── sim_arduino.py       # Virtual Arduino generator (for testing without hardware)
└── data/
    ├── telemetry.csv        # Active single-source-of-truth CSV file
    └── sample_telemetry.csv # Backup/reference dataset
```

---

## Quick Start Guide

### 1. Launch the Web Dashboard

You can start the local server with Python (standard library only, no packages needed):
```bash
python serve.py
```
This automatically launches your default browser at `http://localhost:8000/index.html`.

*Alternatively: You can also open `index.html` directly in your browser. If browser local file restrictions block auto-fetching, click **"Open CSV"** to select `data/telemetry.csv`.*

---

### 2. Connect Your Arduino

1. Upload `arduino/water_quality.ino` to your Arduino board (Uno, Mega, Nano, or ESP32) using the Arduino IDE.
2. Connect your Arduino to your PC via USB.
3. Start the serial logger:
   ```bash
   # Auto-detects the COM port
   python scripts/arduino_logger.py

   # Or specify your port explicitly (e.g. COM3 or COM4)
   python scripts/arduino_logger.py --port COM3 --baud 9600
   ```
4. The script will listen to the serial stream, calculate WQI, and append each reading to `data/telemetry.csv`. The web dashboard will update automatically!

---

### 3. Test Without Hardware (Virtual Simulator)

To test the live streaming dashboard immediately without plugging in an Arduino:
```bash
python scripts/sim_arduino.py
```
This will append simulated water quality readings into `data/telemetry.csv` every 2.5 seconds. Set the dashboard's refresh dropdown to **"Every 2s"** to see live real-time updates!

To simulate an ecological anomaly (hypoxia and sediment spike):
```bash
python scripts/sim_arduino.py --anomaly
```

---

## CSV Telemetry Schema

Each record in `data/telemetry.csv` adheres to the 15-field standard:
```csv
stationId,timestamp,timestamp_iso,temperature,dissolvedOxygen,turbidity,ph,conductivity,nitrates,phosphates,flowRate,wqi,status,source,enteredBy
```
