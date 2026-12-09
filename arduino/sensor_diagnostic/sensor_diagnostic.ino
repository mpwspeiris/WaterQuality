/*
 * =============================================================================
 * Quick Hardware Diagnostic Tool for Arduino IDE Serial Monitor
 * =============================================================================
 * Upload this sketch in Arduino IDE, then open:
 *   Tools -> Serial Monitor (set baud rate to 9600)
 * 
 * Pins:
 *   - Pin A2: Turbidity Sensor (VCC->5V, GND->GND, Signal->A2)
 *   - Pin A1: TDS Sensor (VCC->5V, GND->GND, Signal->A1)
 * =============================================================================
 */

const int PIN_TURBIDITY = A2;
const int PIN_TDS       = A1;

void setup() {
  Serial.begin(9600);
  pinMode(PIN_TURBIDITY, INPUT);
  pinMode(PIN_TDS, INPUT);

  delay(1000);
  Serial.println(F("=================================================="));
  Serial.println(F(" 🔬 SENSOR HARDWARE DIAGNOSTIC MONITOR"));
  Serial.println(F("=================================================="));
}

void loop() {
  // 1. Read Turbidity on Pin A2
  int turbRaw = analogRead(PIN_TURBIDITY);
  float turbVolt = turbRaw * (5.0 / 1023.0);
  float turbNTU = (4.2 - turbVolt) * (100.0 / 3.7);
  turbNTU = constrain(turbNTU, 0.0, 100.0);

  // 2. Read TDS on Pin A1
  int tdsRaw = analogRead(PIN_TDS);
  float tdsVolt = tdsRaw * (5.0 / 1023.0);
  float tdsPpm = (133.42 * pow(tdsVolt, 3) - 255.86 * pow(tdsVolt, 2) + 857.39 * tdsVolt) * 0.5;
  if (tdsPpm < 0.0) tdsPpm = 0.0;
  float tdsEc = tdsPpm * 2.0;

  // 3. Print clean live readings every 1 second
  Serial.print(F("[TURBIDITY A2] Raw: "));
  Serial.print(turbRaw);
  Serial.print(F(" | Volt: "));
  Serial.print(turbVolt, 2);
  Serial.print(F("V | NTU: "));
  Serial.print(turbNTU, 1);

  if (turbVolt >= 3.8) {
    Serial.print(F(" (Clear / Open)"));
  } else if (turbVolt < 1.5) {
    Serial.print(F(" (BLOCKED / Murky!)"));
  } else {
    Serial.print(F(" (Partial)"));
  }

  Serial.print(F("   ---   [TDS A1] Raw: "));
  Serial.print(tdsRaw);
  Serial.print(F(" | Volt: "));
  Serial.print(tdsVolt, 2);
  Serial.print(F("V | EC: "));
  Serial.print(round(tdsEc));
  Serial.println(F(" uS/cm"));

  delay(1000);
}

