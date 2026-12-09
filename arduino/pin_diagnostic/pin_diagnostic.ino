/*
 * =============================================================================
 * Arduino Uno R3 — Complete Pin Diagnostic Scanner
 * =============================================================================
 * Tests all Analog pins (A0 - A5) and Digital pins (D2 - D13) with nothing
 * plugged in.
 *
 * HOW TO RUN:
 * 1. Upload this sketch in Arduino IDE.
 * 2. Open Tools -> Serial Monitor (set to 9600 baud).
 * =============================================================================
 */

const int analogPins[] = {A0, A1, A2, A3, A4, A5};
const char* analogNames[] = {"A0", "A1", "A2", "A3", "A4", "A5"};

const int digitalPins[] = {2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13};

void setup() {
  Serial.begin(9600);
  delay(1000);

  Serial.println(F("\n========================================================"));
  Serial.println(F("       ARDUINO UNO R3 - FULL PIN DIAGNOSTIC SCANNER     "));
  Serial.println(F("========================================================"));
  Serial.println(F("NOTE ON FLOATING PINS:"));
  Serial.println(F("When nothing is plugged in, analog pins float like antennas"));
  Serial.println(F("and pick up stray static (reading anywhere from 0 to 1023)."));
  Serial.println(F("This is completely normal physics for high-impedance inputs."));
  Serial.println(F("========================================================\n"));
}

void loop() {
  Serial.println(F("--- [ANALOG PINS: A0 - A5] ---"));
  Serial.println(F("Pin   | Raw ADC (0-1023) | Voltage (0.00V - 5.00V)"));
  Serial.println(F("------+------------------+-------------------------"));

  for (int i = 0; i < 6; i++) {
    int pin = analogPins[i];
    // Take 5 samples to average out momentary RF noise
    long sum = 0;
    for (int s = 0; s < 5; s++) {
      sum += analogRead(pin);
      delayMicroseconds(200);
    }
    int raw = sum / 5;
    float voltage = raw * (5.0 / 1023.0);

    Serial.print(F(" "));
    Serial.print(analogNames[i]);
    Serial.print(F("   |      "));
    if (raw < 10) Serial.print(F("   "));
    else if (raw < 100) Serial.print(F("  "));
    else if (raw < 1000) Serial.print(F(" "));
    Serial.print(raw);
    Serial.print(F("        |         "));
    Serial.print(voltage, 2);
    Serial.print(F(" V"));

    // Quick sanity note
    if (raw == 0) {
      Serial.println(F("  (Tied to GND or uncharged)"));
    } else if (raw >= 1020) {
      Serial.println(F("  (Tied to 5V / Saturated)"));
    } else {
      Serial.println(F("  (Floating normally)"));
    }
  }

  Serial.println();
  Serial.println(F("--- [DIGITAL PINS: D2 - D13 (Internal Pull-Up Test)] ---"));
  Serial.println(F("Pin   | State with Pull-Up | Status"));
  Serial.println(F("------+--------------------+----------------------------"));

  for (int i = 0; i < 12; i++) {
    int pin = digitalPins[i];
    // Activate internal 20k-50k ohm pull-up resistor
    pinMode(pin, INPUT_PULLUP);
    delayMicroseconds(50);
    int state = digitalRead(pin);

    Serial.print(F(" D"));
    if (pin < 10) Serial.print(F(" "));
    Serial.print(pin);
    Serial.print(F("  |        "));
    Serial.print(state == HIGH ? F("HIGH (1)") : F("LOW  (0)"));
    Serial.print(F("    | "));

    if (state == HIGH) {
      Serial.println(F("PASS (Internal pull-up works)"));
    } else {
      Serial.println(F("ATTENTION: Held LOW externally"));
    }

    // Return pin to standard input to leave it floating
    pinMode(pin, INPUT);
  }

  Serial.println(F("\n========================================================"));
  Serial.println(F("Scan complete. Next scan in 2 seconds...\n"));
  delay(2000);
}

