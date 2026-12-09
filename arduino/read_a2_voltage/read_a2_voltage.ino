/*
 * =============================================================================
 * Read Exact Live Voltage on Arduino Pin A2
 * =============================================================================
 * Upload this in Arduino IDE, then open:
 *   Tools -> Serial Monitor (set to 9600 baud)
 * =============================================================================
 */

const int PIN_TARGET = A2;

void setup() {
  Serial.begin(9600);
  pinMode(PIN_TARGET, INPUT);

  delay(500);
  Serial.println(F("\n=============================================="));
  Serial.println(F("       LIVE VOLTAGE MONITOR ON PIN A2         "));
  Serial.println(F("=============================================="));
}

void loop() {
  // Take 10 quick samples to average out high-frequency electrical ripple
  long sum = 0;
  for (int i = 0; i < 10; i++) {
    sum += analogRead(PIN_TARGET);
    delayMicroseconds(100);
  }
  float avgRaw = (float)sum / 10.0;

  // Convert raw 10-bit ADC (0 - 1023) to Voltage (0.000V - 5.000V)
  float voltage = avgRaw * (5.0 / 1023.0);

  // Print raw ADC and exact Voltage with 3 decimal places
  Serial.print(F("Raw ADC: "));
  if (avgRaw < 10) Serial.print(F("   "));
  else if (avgRaw < 100) Serial.print(F("  "));
  else if (avgRaw < 1000) Serial.print(F(" "));
  Serial.print(avgRaw, 1);

  Serial.print(F("  |  Exact Voltage: "));
  Serial.print(voltage, 3);
  Serial.print(F(" V"));

  // Quick visual interpretation
  if (voltage >= 4.0) {
    Serial.println(F("  --> [HIGH VOLTAGE: Clear / Open Light Beam]"));
  } else if (voltage >= 2.5) {
    Serial.println(F("  --> [MID VOLTAGE: Partially Cloudy]"));
  } else if (voltage >= 0.5) {
    Serial.println(F("  --> [LOW VOLTAGE: Murky / Beam Blocked]"));
  } else {
    Serial.println(F("  --> [NEAR 0V: Grounded / Off / Disconnected]"));
  }

  delay(200); // Fast 5-times-a-second refresh
}

