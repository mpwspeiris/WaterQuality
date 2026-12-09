/*
 * =============================================================================
 * ISOLATED TURBIDITY SENSOR TEST (DFRobot SEN0189)
 * =============================================================================
 * WIRING:
 *   DFRobot Board (-)   ---> Arduino GND
 *   DFRobot Board (+)   ---> Arduino 5V
 *   DFRobot Board (D/A) ---> Arduino Analog Pin A2
 * 
 * In Arduino IDE:
 *   1. Upload this code.
 *   2. Open Tools -> Serial Monitor (set to 9600 baud).
 *   (Or open Tools -> Serial Plotter for a real-time graph!)
 * =============================================================================
 */

const int TURBIDITY_PIN = A2;

void setup() {
  Serial.begin(9600);
  pinMode(TURBIDITY_PIN, INPUT);

  delay(500);
  Serial.println(F("\n--- DFRobot Turbidity Sensor Live Monitor ---"));
  Serial.println(F("Watching Pin A2... Place a finger or paper in the probe!"));
}

void loop() {
  // Read raw 10-bit analog-to-digital converter (0 to 1023)
  int rawADC = analogRead(TURBIDITY_PIN);

  // Convert to voltage (0.00V to 5.00V)
  float voltage = rawADC * (5.0 / 1023.0);

  // Print exact raw numbers
  Serial.print(F("Raw ADC: "));
  if (rawADC < 10) Serial.print(F("   "));
  else if (rawADC < 100) Serial.print(F("  "));
  else if (rawADC < 1000) Serial.print(F(" "));
  Serial.print(rawADC);

  Serial.print(F("  |  Voltage: "));
  Serial.print(voltage, 2);
  Serial.print(F(" V  |  "));

  // Status indicator
  if (voltage >= 3.80) {
    Serial.println(F("[ CLEAR / OPEN ]"));
  } else if (voltage >= 1.50) {
    Serial.println(F("[ PARTIALLY CLOUDY ]"));
  } else if (voltage >= 0.20) {
    Serial.println(F("[ BLOCKED / MURKY ]"));
  } else {
    Serial.println(F("[ 0.00V - No Signal / Disconnected / Mode D ]"));
  }

  delay(250); // Updates 4 times a second for fast real-time response!
}

