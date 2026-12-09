#!/usr/bin/env python3
"""
=============================================================================
WaterQuality Classic — Arduino Serial to CSV Logger (5 Core Sensors)
=============================================================================
What this script does:
1. Connects to your Arduino Uno over USB Serial (e.g. COM6).
2. Listens for incoming 5-parameter lines from Arduino:
   "<temperature>,<turbidity>,<ph>,<conductivity>,<flowRate>"
   Example: "21.4,1.2,7.38,395,1.25"
3. Attaches station name and UTC timestamp.
4. Appends clean 8-column records to data/telemetry.csv.
5. Displays live formatted readings in the terminal console.
=============================================================================
"""

import argparse
import os
import sys
import time
from datetime import datetime, timezone

# Clean 8-Column CSV Schema (5 Physical Parameters)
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

def parse_val(raw):
    """Safely converts incoming serial text to a float or None if missing/NA."""
    if raw is None:
        return None
    s = str(raw).strip().lower()
    if s in ("", "-", "--", "n/a", "na", "null", "none"):
        return None
    try:
        return float(s)
    except ValueError:
        return None

def fmt(v, prec=1):
    """Helper to format a float with precision, or return 'N/A' if missing."""
    return f"{v:.{prec}f}" if v is not None else "N/A"

def fmt_int(v):
    """Helper to format integer conductivity, or return 'N/A' if missing."""
    return f"{round(v)}" if v is not None else "N/A"

def ensure_csv_file(csv_path):
    """Creates the target CSV file with header row if it doesn't exist yet."""
    os.makedirs(os.path.dirname(csv_path), exist_ok=True)
    if not os.path.exists(csv_path) or os.path.getsize(csv_path) == 0:
        with open(csv_path, 'w', encoding='utf-8') as f:
            f.write(','.join(CSV_HEADERS) + '\n')
            f.flush()

# Known USB Vendor IDs for Arduino & common USB-to-Serial chips
ARDUINO_VIDS = {0x2341, 0x2A03, 0x1A86, 0x10C4, 0x0403}
POSITIVE_PORT_KEYWORDS = (
    "arduino", "uno", "mega", "nano",
    "ch340", "ch341", "cp210", "ftdi",
    "usb-serial", "usb serial"
)
NEGATIVE_PORT_KEYWORDS = ("bluetooth", "bth", "intel", "amt", "sol", "communications port")


def score_port(port_info):
    """Ranks a serial port candidate so real Arduino/USB ports beat Bluetooth/system ports."""
    desc = (getattr(port_info, "description", None) or "").lower()
    hwid = (getattr(port_info, "hwid", None) or "").lower()
    mfg = (getattr(port_info, "manufacturer", None) or "").lower()
    vid = getattr(port_info, "vid", None)

    combined_id = f"{desc} {hwid}"
    if any(kw in combined_id for kw in NEGATIVE_PORT_KEYWORDS):
        return -1

    combined_pos = f"{desc} {mfg}"
    if vid in ARDUINO_VIDS or any(kw in combined_pos for kw in POSITIVE_PORT_KEYWORDS):
        return 3

    if vid is not None or "usb" in hwid:
        return 1

    return 0


def probe_port_for_telemetry(device, baud, probe_seconds=4.5):
    """Briefly opens a serial port to verify it streams 5-field CSV telemetry."""
    import serial

    ser = None
    try:
        ser = serial.Serial(device, baud, timeout=1)
        ser.reset_input_buffer()
        time.sleep(2.0)  # Wait for Arduino Uno auto-reset on serial open
        deadline = time.time() + probe_seconds
        while time.time() < deadline:
            line = ser.readline().decode("utf-8", errors="ignore").strip()
            if not line:
                continue
            parts = line.split(",")
            if len(parts) == 5:
                return True
        return False
    except Exception:
        return False
    finally:
        if ser is not None and ser.is_open:
            try:
                ser.close()
            except Exception:
                pass


def detect_arduino_port(baud):
    """Finds and returns the best serial port for the Arduino Uno."""
    try:
        import serial.tools.list_ports
        ports = list(serial.tools.list_ports.comports())
    except ImportError:
        return None

    if not ports:
        return None

    print("[INFO] Scanning serial ports:")
    scored = []
    for p in ports:
        s = score_port(p)
        print(f"       - {p.device}: {p.description}")
        scored.append((s, p))

    # Exclude negative-scored ports (e.g. Bluetooth / Intel AMT) unless nothing else exists
    candidates = [item for item in scored if item[0] >= 0]
    if not candidates:
        candidates = scored

    candidates.sort(key=lambda item: item[0], reverse=True)
    high_conf = [p for s, p in candidates if s == 3]

    if len(high_conf) == 1:
        chosen = high_conf[0]
        print(f"[INFO] Auto-detected Arduino on port: {chosen.device} ({chosen.description})")
        return chosen.device

    # Multiple USB candidates or ambiguous port names: probe each ranked candidate for 5-field CSV
    print("[INFO] Checking candidate ports for live 5-sensor telemetry...")
    for _, p in candidates:
        if probe_port_for_telemetry(p.device, baud):
            print(f"[INFO] Confirmed 5-sensor telemetry stream on port: {p.device} ({p.description})")
            return p.device

    fallback = candidates[0][1]
    print(
        f"[WARN] Could not verify live 5-field telemetry while probing; "
        f"falling back to {fallback.device} ({fallback.description})."
    )
    return fallback.device


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")

    parser = argparse.ArgumentParser(description="Arduino Serial Water Quality Logger to CSV (5 Sensors)")
    parser.add_argument("--port", "-p", type=str, default=None, help="Serial port (e.g. COM3)")
    parser.add_argument("--baud", "-b", type=int, default=9600, help="Baud rate (default: 9600)")
    parser.add_argument("--station", "-s", type=str, default="station_arduino_01", help="Station ID tag")
    parser.add_argument("--file", "-f", type=str, default=None, help="Target CSV file path")
    args = parser.parse_args()

    # Check if pyserial is installed
    try:
        import serial
    except ImportError:
        print("[ERROR] 'pyserial' library is not installed.")
        print("Please install it by running: pip install pyserial")
        sys.exit(1)

    # Locate telemetry.csv path
    base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    csv_path = args.file or os.path.join(base_dir, "data", "telemetry.csv")
    ensure_csv_file(csv_path)

    # Auto-detect COM port if user didn't specify one
    port = args.port
    if not port:
        port = detect_arduino_port(args.baud)
        if not port:
            print("[ERROR] No serial ports found! Please plug in your Arduino USB cable.")
            sys.exit(1)

    print(f"==================================================")
    print(f" 💧 WaterQuality Classic — Serial Logger (5 Sensors)")
    print(f" Port:        {port} @ {args.baud} baud")
    print(f" Station ID:  {args.station}")
    print(f" Target CSV:  {csv_path}")
    print(f" Sensors:     Temp, Turbidity, pH, TDS/EC, Flow")
    print(f" Press Ctrl+C in this terminal to stop.")
    print(f"==================================================")

    # Open the serial port
    try:
        ser = serial.Serial(port, args.baud, timeout=2)
        ser.reset_input_buffer()
        time.sleep(2)  # Give Arduino 2 seconds to reboot after connecting
        print("[INFO] Serial connection established! Listening for readings...")
    except Exception as e:
        print(f"[ERROR] Failed to open port {port}: {e}")
        sys.exit(1)

    # Main read loop
    try:
        with open(csv_path, 'a', encoding='utf-8') as f:
            while True:
                # Read a line of text ending with '\n'
                line = ser.readline().decode('utf-8', errors='ignore').strip()
                if not line:
                    continue

                # Expecting 5 comma-separated sensor numbers:
                # temp,turb,ph,ec,flow
                parts = line.split(',')
                if len(parts) != 5:
                    print(f"[SKIP] Non-5-field data line: {line}")
                    continue

                temp = parse_val(parts[0])
                turb = parse_val(parts[1])
                ph   = parse_val(parts[2])
                ec   = parse_val(parts[3])
                fl   = parse_val(parts[4])

                # Get PC clock timestamp
                now_dt = datetime.now(timezone.utc)
                ts_ms = int(now_dt.timestamp() * 1000)
                ts_iso = now_dt.isoformat()

                # Build the clean 8-column CSV row
                row = [
                    args.station,
                    str(ts_ms),
                    ts_iso,
                    fmt(temp, 1),
                    fmt(turb, 1),
                    fmt(ph, 2),
                    fmt_int(ec),
                    fmt(fl, 2)
                ]

                # Write line and flush buffer immediately to disk
                f.write(','.join(row) + '\n')
                f.flush()

                # Print formatted message to terminal console
                temp_str = f"{temp:.1f}°C" if temp is not None else "N/A"
                turb_str = f"{turb:.1f} NTU" if turb is not None else "N/A"
                ph_str   = f"{ph:.2f}" if ph is not None else "N/A"
                ec_str   = f"{round(ec)} µS/cm" if ec is not None else "N/A"
                fl_str   = f"{fl:.2f} m/s" if fl is not None else "N/A"

                print(
                    f"[{ts_iso[11:19]}] "
                    f"Temp: {temp_str} | Turb: {turb_str} | pH: {ph_str} | "
                    f"TDS/EC: {ec_str} | Flow: {fl_str} -> CSV"
                )

    except KeyboardInterrupt:
        print("\n[INFO] Logger stopped by user.")
    finally:
        ser.close()

if __name__ == "__main__":
    main()
