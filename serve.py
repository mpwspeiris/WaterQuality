#!/usr/bin/env python3
"""
WaterQuality Classic — Zero-Dependency Local Server & CSV Bridge

Runs a lightweight HTTP server on http://localhost:8000 using only Python's standard library.
Enables instant browser access and handles direct manual CSV record appending.
"""

import http.server
import json
import os
import socketserver
import sys
import webbrowser
from datetime import datetime, timezone

PORT = 8000
DIRECTORY = os.path.dirname(os.path.abspath(__file__))
DATA_FILE = os.path.join(DIRECTORY, "data", "telemetry.csv")

class CustomHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)

    def do_POST(self):
        if self.path == '/api/entry':
            try:
                content_len = int(self.headers.get('Content-Length', 0))
                post_body = self.rfile.read(content_len)
                data = json.loads(post_body.decode('utf-8'))

                # Validate required fields
                station_id = data.get('stationId', 'station_manual_01')
                now_dt = datetime.now(timezone.utc)
                ts_ms = data.get('timestamp', int(now_dt.timestamp() * 1000))
                ts_iso = data.get('timestamp_iso', now_dt.isoformat())

                row = [
                    str(station_id),
                    str(ts_ms),
                    str(ts_iso),
                    str(data.get('temperature', 20.0)),
                    str(data.get('turbidity', 3.0)),
                    str(data.get('ph', 7.4)),
                    str(data.get('conductivity', 390)),
                    str(data.get('flowRate', 1.2))
                ]

                # Append to CSV
                os.makedirs(os.path.dirname(DATA_FILE), exist_ok=True)
                with open(DATA_FILE, 'a', encoding='utf-8') as f:
                    f.write(','.join(row) + '\n')
                    f.flush()

                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'success': True, 'message': 'Entry saved to CSV'}).encode('utf-8'))
                print(f"[API] Manual entry appended: Station {station_id}, WQI {data.get('wqi')}")
                return
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'error': str(e)}).encode('utf-8'))
                return

        self.send_error(404, "Endpoint not found")

    def end_headers(self):
        # Disable caching for instant live code and CSV reflection
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()

def main():
    os.chdir(DIRECTORY)
    # Enable address reuse
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(("", PORT), CustomHandler) as httpd:
        url = f"http://localhost:{PORT}/index.html"
        print("==================================================")
        print(" WaterQuality — Pure HTML5 Server")
        print(f" URL:        {url}")
        print(f" Directory:  {DIRECTORY}")
        print(f" Target CSV: {DATA_FILE}")
        print(" Press Ctrl+C to stop.")
        print("==================================================")

        try:
            # Auto-open browser
            webbrowser.open(url)
        except Exception:
            pass

        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n[INFO] Server stopped.")

if __name__ == "__main__":
    main()
