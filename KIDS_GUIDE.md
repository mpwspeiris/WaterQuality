# 🌊 WaterQuality Classic — The Young Maker's Guide (Ages 10–14)

Welcome, future engineer and environmental scientist! 🚀

This project lets you build your very own **real-time water monitoring station** — just like the ones used by real marine biologists, river conservationists, and data center engineers.

---

## 🧩 How the Pieces Fit Together (Like Lego Blocks!)

```
[ Water Sensors ]
       ↓ (Voltages)
  [ Arduino ]   →  Reads sensor pins and prints: "20.5,8.4,4.2,7.38,395..."
       ↓ (USB Cable)
[ Python Script ] →  Catches numbers, grades them, and saves to:
       ↓
[ telemetry.csv ] →  A simple text file with all your test results!
       ↓
[ Web Dashboard ] →  Reads the CSV and displays clean cards & animated graphs!
```

| Technology | What it is | Real-World Analogy |
| :--- | :--- | :--- |
| **HTML** ([index.html](file:///d:/project/StrykersLab-Clasic/index.html)) | Structure | The **Skeleton & Bones** of the page (titles, cards, buttons, tables). |
| **CSS** ([style.css](file:///d:/project/StrykersLab-Clasic/style.css)) | Appearance | The **Skin & Clothes** (white background, Google blue buttons, font sizes). |
| **JavaScript** ([app.js](file:///d:/project/StrykersLab-Clasic/app.js)) | Brains | The **Brain & Muscles** (calculates scores, draws graph lines on `<canvas>`). |
| **Arduino** ([water_quality.ino](file:///d:/project/StrykersLab-Clasic/arduino/water_quality.ino)) | Hardware Probe | The **Hands & Eyes** touching the water and measuring voltages. |
| **CSV** ([telemetry.csv](file:///d:/project/StrykersLab-Clasic/data/telemetry.csv)) | Data Storage | The **Lab Notebook** where every reading is written down line by line. |

---

## 🗺️ UI Component Map: Where to Make Changes!

Want to customize how the dashboard looks? Here is your cheat sheet:

### 1. Change the Logo Emoji or App Name
- **File:** [index.html](file:///d:/project/StrykersLab-Clasic/index.html#L24-L32)
- Look for `<span class="logo-icon">💧</span>`.
- **Try This:** Change `💧` to `🐟`, `🌊`, `🧪`, or `🚀`!
- You can also change `WaterQuality` to `RiverWatch` or `My Lab`.

### 2. Change the Color Theme
- **File:** [style.css](file:///d:/project/StrykersLab-Clasic/style.css#L18-L45)
- Look for the `:root` section at the top:
  - `--color-blue: #1a73e8;` → Change to `#8e24aa` for Purple, or `#ff6d00` for Bright Orange!
  - `--bg-page: #ffffff;` → Page background color.
  - `--radius-md: 8px;` → Change to `16px` for extra-rounded, bubbly cards!

### 3. Change How Often it Checks for New Data
- **File:** [app.js](file:///d:/project/StrykersLab-Clasic/app.js#L78)
- Look for `pollIntervalMs: 2000` (which means 2,000 milliseconds = 2 seconds).
- You can also pick **"Every 2s"** or **"Every 5s"** in the top dropdown right in your browser!

### 4. Adjust the Safe Sensor Limits
- **File:** [app.js](file:///d:/project/StrykersLab-Clasic/app.js#L23-L68)
- Look at `PARAM_CONFIG`:
  - `safeMin: 15.0`, `safeMax: 24.0` for Temperature.
  - If your local lake is naturally colder or warmer, adjust these numbers to match your environment!

### 5. Change the Canvas Line Graph Colors
- **File:** [app.js](file:///d:/project/StrykersLab-Clasic/app.js#L370-L400)
- Look at `getChartSeriesConfig`:
  - `color: '#137333'` (Green)
  - `color: '#d93025'` (Red)
  - `color: '#1a73e8'` (Blue)
- Swap any hex color code with your favorite color!

---

## 🔬 The 8 Water Quality Parameters Explained

1. **Temperature (°C)**: Fish are cold-blooded! If water gets too warm (over 24°C), it holds much less oxygen.
2. **Dissolved Oxygen (DO mg/L)**: The oxygen gas dissolved in water. Fish gills breathe this! Under 4.0 mg/L is dangerous.
3. **Turbidity (NTU)**: How cloudy the water is. Low numbers (0–5 NTU) mean crystal clear water. High numbers mean mud or erosion.
4. **pH Level (0 to 14)**: 7 is neutral pure water. Under 6.5 is acid rain. Over 8.5 is too alkaline.
5. **Conductivity (µS/cm)**: Tests how easily electricity flows through water. Pure water has low conductivity. Water with road salts or chemical fertilizers has high conductivity!
6. **Nitrates (mg/L)**: Plant food from farm fertilizers or lawn fertilizer.
7. **Phosphates (mg/L)**: Super strong algae trigger! Even 0.05 mg/L can turn a pond bright green with scum.
8. **Flow Rate (m/s)**: How fast the river current is moving.

---

## 🧮 How the Water Quality Index (WQI) Is Calculated

The **Water Quality Index (WQI)** works like a **0–100 report card grade** for the water! Inside [app.js](file:///c:/Project/WaterQuality/app.js#L192-L293), the `calculateWQI()` function takes the live readings from your connected sensors (after any **Sensor Calibration & Live Tuning** offsets are applied) and computes a **dynamically weighted average**.

### Step 1: Each Sensor Gets a Weight (Importance)
Not all water properties affect safety equally, so each of the 5 core sensors has a base weight totaling **100% (`1.00`)**:

| Parameter | Weight | Share of Score |
| :--- | :---: | :---: |
| **pH Level** | `0.30` | **30%** |
| **Turbidity** | `0.25` | **25%** |
| **Temperature** | `0.20` | **20%** |
| **Conductivity** | `0.15` | **15%** |
| **Flow Rate** | `0.10` | **10%** |

### Step 2: Each Reading Gets a Sub-Score (0–100)
Every active sensor is graded against its environmental target brackets to earn an individual sub-score (`sub`):

| Parameter | 100 (Ideal) | 85 / 80 (Good) | 60 / 55 / 50 (Fair) | Low / Critical |
| :--- | :--- | :--- | :--- | :--- |
| **pH** | `7.0 – 7.8` → **100** | `6.5 – 8.5` → **85** | `6.0 – 9.0` → **55** | Outside range → **20** |
| **Turbidity (NTU)** | `≤ 5` → **100** | `≤ 15` → **85** | `≤ 30` → **60** | `≤ 60` → **30**, `> 60` → **10** |
| **Temperature (°C)** | `16 – 21` → **100** | `14 – 24` → **85** | `10 – 27` → **60** | Outside range → **25** |
| **Conductivity (µS/cm)** | `180 – 500` → **100** | `120 – 750` → **80** | `80 – 1100` → **50** | Outside range → **20** |
| **Flow Rate (m/s)** | `0.5 – 2.0` → **100** | `0.2 – 3.0` → **80** | `> 3.0 – 4.5` → **50** | `< 0.2` or `> 4.5` → **30** |

### Step 3: Dynamic Re-Weighting (What if a Sensor Is Unplugged?)
If a sensor is turned off or disconnected (`N/A` / `null`), `calculateWQI()` **skips it** instead of giving it a `0`! It adds up only the weights of the active sensors (`activeWeightSum`) and scales them back up to 100%:

$$\text{WQI} = \text{round}\left(\sum_{k \in \text{active}} \text{sub}_k \times \frac{\text{weight}_k}{\text{activeWeightSum}}\right)$$

* When fewer than 5 sensors are connected, the dashboard adds `(Partial: X/5 Sensors)` to the status label (for example, `(Partial: 2/5 Sensors)`).
* If all 5 sensors are `N/A`, the score is `null` and shows **No Sensor Data**.

### Step 4: Worked Examples

#### Example A — All 5 Sensors Connected
Suppose your Arduino reports:
* **pH:** `7.2` → sub-score = `100` (`weight = 0.30`)
* **Turbidity:** `10 NTU` → sub-score = `85` (`weight = 0.25`)
* **Temperature:** `20 °C` → sub-score = `100` (`weight = 0.20`)
* **Conductivity:** `350 µS/cm` → sub-score = `100` (`weight = 0.15`)
* **Flow Rate:** `1.0 m/s` → sub-score = `100` (`weight = 0.10`)

Since all 5 sensors are active, `activeWeightSum = 0.30 + 0.25 + 0.20 + 0.15 + 0.10 = 1.00`:

$$\text{WQI} = (100 \times 0.30) + (85 \times 0.25) + (100 \times 0.20) + (100 \times 0.15) + (100 \times 0.10)$$
$$\text{WQI} = 30.00 + 21.25 + 20.00 + 15.00 + 10.00 = 96.25 \xrightarrow{\text{round}} \mathbf{96}$$

* **Result:** **96 — Optimal / Pristine** (Green)

#### Example B — Only 2 Sensors Connected (Partial Mode)
Suppose only **pH** (`7.2` → sub-score `100`) and **Turbidity** (`25 NTU` → sub-score `60`) are connected, and the other 3 are `N/A`:

1. Add the active weights: `activeWeightSum = 0.30 + 0.25 = 0.55`
2. Rescale each active weight:
   * pH share: `0.30 / 0.55 ≈ 0.5455` (`54.55%`)
   * Turbidity share: `0.25 / 0.55 ≈ 0.4545` (`45.45%`)
3. Multiply and sum:
   $$\text{WQI} = (100 \times 0.5455) + (60 \times 0.4545) = 54.55 + 27.27 = 81.82 \xrightarrow{\text{round}} \mathbf{82}$$

* **Result:** **82 — Good / Normal (Partial: 2/5 Sensors)** (Blue)

### Step 5: Final Report Card Tiers
| WQI Score | Status Label | Dashboard Color |
| :--- | :--- | :--- |
| **90 – 100** | Optimal / Pristine | Green |
| **75 – 89** | Good / Normal | Blue |
| **55 – 74** | Moderate / Warning | Yellow |
| **0 – 54** | Critical / Non-Compliant | Red |

---

## 🧪 3 Cool Experiments You Can Try Right Now!

### Experiment 1: Run the Live Simulator
1. Open a terminal and run:
   ```bash
   python scripts/sim_arduino.py
   ```
2. Open your browser to `http://localhost:8000`.
3. Set the refresh dropdown at the top to **"Every 2s"**.
4. Watch the numbers and line graphs gently wave up and down like real river water!

### Experiment 2: Trigger an Ecological Alarm!
1. Stop the previous script (press `Ctrl+C`).
2. Run with the anomaly flag:
   ```bash
   python scripts/sim_arduino.py --anomaly
   ```
3. Watch the dashboard:
   - The **Hypoxia Risk** card will turn red!
   - The **WQI score** will drop down into Warning or Critical!
   - The diagnosis explanation will tell you what went wrong.

### Experiment 3: Add Your Own Real Test Sample
1. Click the blue **"+ Manual Entry"** button in the top right.
2. Type in your own numbers (e.g. from an aquarium test kit or swimming pool strip!).
3. Hit **Save to CSV**.
4. Your new reading is instantly graded and saved into `telemetry.csv`!

---

## 💡 Have Fun Building!
Try tinkering with the code! If you ever break something, don't worry — that's how real software engineers learn! You can always hit `Ctrl+Z` to undo, or check this guide. Happy coding! 🚀
