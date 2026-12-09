/*
 * =========================================================================
 * HW-828 / pH-4502C Direct Voltage Diagnostic & Calibration Tool
 * =========================================================================
 * Wiring:
 *   HW-828 'U+' (or VCC) -> Arduino 5V
 *   HW-828 'G'  (or GND) -> Arduino GND
 *   HW-828 'Po' (or AOUT) -> Arduino Analog Pin A0
 *
 * Instructions:
 * 1. Upload this sketch.
 * 2. Open Serial Monitor at 9600 baud.
 * 3. Watch the "Voltage (V)" column:
 *    - Ideal pH 7.0 neutral voltage is ~2.50 V.
 *    - If Voltage is > 4.50 V, the pH formula calculates to 0.00!
 * 4. Calibration:
 *    - Dip probe in clean tap water (or pH 7 buffer).
 *    - Use a small flathead screwdriver on the blue potentiometer
 *      (trimpot closest to the round BNC connector) and gently rotate it
 *      until Voltage reads between 2.45 V and 2.55 V.
 * =========================================================================
 */

const int PIN_PH = A0;

void setup() {
  Serial.begin(9600);
  pinMode(PIN_PH, INPUT);
  Serial.println(F("=================================================="));
  Serial.println(F("HW-828 pH Sensor Direct Voltage & ADC Monitor"));
  Serial.println(F("Measured Range: 3.95V - 4.95V | TARGET MIDPOINT: 4.45 V"));
  Serial.println(F("=================================================="));
  Serial.println(F("Raw ADC\tVoltage (V)\tCalculated pH\tTuning Guidance"));
  Serial.println(F("--------------------------------------------------"));
}

void loop() {
  // Take 20 rapid analog samples to smooth out electrical noise
  long sum = 0;
  for (int i = 0; i < 20; i++) {
    sum += analogRead(PIN_PH);
    delay(10);
  }
  float avgAdc = (float)sum / 20.0;

  // Convert ADC reading (0-1023) directly to Voltage (0.00 - 5.00V)
  float voltage = avgAdc * (5.0 / 1023.0);

  // Calibrated formula: Midpoint 4.45V = pH 7.00
  const float PH_NEUTRAL_VOLTAGE = 4.45;
  const float PH_SLOPE           = 7.0;
  float ph = 7.00 - ((voltage - PH_NEUTRAL_VOLTAGE) * PH_SLOPE);
  ph = constrain(ph, 0.0, 14.0);

  // Print results formatted in clean columns
  Serial.print(avgAdc, 1);
  Serial.print(F("\t"));
  Serial.print(voltage, 3);
  Serial.print(F(" V\t"));
  Serial.print(ph, 2);
  Serial.print(F("\t\t"));

  if (voltage > 4.50) {
    Serial.println(F("Turn screw to lower voltage toward 4.45 V"));
  } else if (voltage < 4.40) {
    Serial.println(F("Turn screw to raise voltage toward 4.45 V"));
  } else {
    Serial.println(F("PERFECT! Midpoint reached (~4.45 V = pH 7.00)"));
  }

  delay(1000);
}

