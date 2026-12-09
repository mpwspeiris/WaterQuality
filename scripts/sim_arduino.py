#!/usr/bin/env python3
"""
=============================================================================
WaterQuality Classic — Virtual Arduino Simulator
=============================================================================
🧪 WELCOME TO THE VIRTUAL ARDUINO SENSOR SIMULATOR!

No physical Arduino board plugged in right now? NO PROBLEM!
This Python script mimics an Arduino:
1. Generates realistic temperature, turbidity, pH, conductivity/TDS, and flow readings.
2. Changes smoothly like day-and-night cycles (warmer in afternoon, cooler at night).
3. Appends a new 8-column sensor row to data/telemetry.csv every 2.5 seconds.
4. The HTML5 web dashboard reads the CSV and calculates the WQI score live in your browser!

KID EXPERIMENT:
Run this script with:
    python scripts/sim_arduino.py
Or simulate ecological alerts (thermal stress, sediment surge & acid/salinity balance) with:
    python scripts/sim_arduino.py --anomaly
=============================================================================
"""

import argparse
import math
import os
import random
import sys
import time
from datetime import datetime, timezone

# Clean 8-Column CSV Schema (5 Core Parameters)
CSV_HEADERS = [
    "stationId",
    "timestamp",
    "timestamp_iso",
    "temperature",
    "turbidity",
    "ph",
    "conductivity",
    "flowRate"
]

def ensure_csv_file(csv_path):
    """Creates the target CSV file with header row if it doesn't exist yet."""
    os.makedirs(os.path.dirname(csv_path), exist_ok=True)
    if not os.path.exists(csv_path) or os.path.getsize(csv_path) == 0:
        with open(csv_path, 'w', encoding='utf-8') as f:
            f.write(','.join(CSV_HEADERS) + '\n')
            f.flush()

def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")

    parser = argparse.ArgumentParser(description="Simulate Arduino Water Quality Telemetry into CSV")
    parser.add_argument("-i", "--interval", type=float, default=2.5, help="Seconds between readings (default: 2.5s)")
    parser.add_argument("-s", "--station", type=str, default="station_sim_01", help="Station ID (default: station_sim_01)")
    parser.add_argument("-a", "--anomaly", action="store_true", help="Simulate thermal stress, sediment runoff, and pH/salinity anomalies")
    args = parser.parse_args()

    # Find the telemetry.csv file
    base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    csv_path = os.path.join(base_dir, "data", "telemetry.csv")
    ensure_csv_file(csv_path)

    print(f"==================================================")
    print(f" 🤖 Virtual Arduino Simulator Active")
    print(f" Station:    {args.station}")
    print(f" Interval:   {args.interval}s per reading")
    print(f" Target CSV: {csv_path}")
    print(f" Columns:    8 (5 Active Parameters; WQI computed by dashboard)")
    print(f" Anomaly:    {'ON (Testing Alerts!)' if args.anomaly else 'OFF (Normal River)'}")
    print(f" Open http://localhost:8000 to watch it live!")
    print(f" Press Ctrl+C in this terminal to stop.")
    print(f"==================================================")

    step = 0
    try:
        while True:
            step += 1
            now_dt = datetime.now(timezone.utc)
            ts_ms = int(now_dt.timestamp() * 1000)
            ts_iso = now_dt.isoformat()

            # Using math.sin() creates smooth natural daily temperature waves
            sine_wave = math.sin(step * 0.15)
            noise = random.uniform(-0.15, 0.15)

            # If anomaly flag is on, inject ecological alerts (4 readings every 10 steps, starting at step 6)
            if args.anomaly and (step % 10 >= 6):
                # Thermal stress (>26°C), sediment runoff (>25 NTU & >1.8 m/s), and acid/salinity imbalance (pH <6.5, EC >800)
                temp = 27.2 + random.uniform(0.0, 1.5)
                turb = 32.0 + random.uniform(0.0, 8.0)
                fl   = 2.2 + random.uniform(0.0, 0.5)
                ph   = 5.85 + random.uniform(-0.15, 0.15)
                ec   = 920 + random.randint(-30, 50)
            else:
                # Normal healthy clean water
                temp = 19.5 + (sine_wave * 1.8) + noise
                turb = 3.8 + random.uniform(-0.4, 0.8)
                fl   = 1.26 + random.uniform(-0.05, 0.08)
                ph   = 7.42 + (math.cos(step * 0.1) * 0.1) + random.uniform(-0.03, 0.03)
                ec   = 392 + int(sine_wave * 12) + random.randint(-4, 4)

            # Build 8-column row (5 physical parameters)
            row = [
                args.station,
                str(ts_ms),
                ts_iso,
                f"{temp:.1f}",
                f"{turb:.1f}",
                f"{ph:.2f}",
                str(ec),
                f"{fl:.2f}"
            ]

            # Write row to CSV
            with open(csv_path, 'a', encoding='utf-8') as f:
                f.write(','.join(row) + '\n')
                f.flush()

            # Print to terminal
            print(f"[{ts_iso[:19]}] Temp: {temp:.1f}°C | Turb: {turb:.1f} NTU | pH: {ph:.2f} | TDS/EC: {ec} µS/cm | Flow: {fl:.2f} m/s -> Logged")
            
            # Wait before next reading
            time.sleep(args.interval)

    except KeyboardInterrupt:
        print("\n[INFO] Simulation stopped.")

if __name__ == "__main__":
    main()
