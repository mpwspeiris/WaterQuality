/*
 * =============================================================================
 * DIGITEN Water Flow Sensor (Model FL-1208) — Live Diagnostic Tool
 * =============================================================================
 * WIRING:
 *   Red Wire    ---> Arduino 5V
 *   Black Wire  ---> Arduino GND
 *   Yellow Wire ---> Arduino Digital Pin 3 (Interrupt Pin 1)
 *
 * HOW IT WORKS:
 *   Inside the sensor is a magnetic turbine wheel and a Hall-effect sensor.
 *   Every time the water spins the wheel, it pulses the Yellow wire.
 *   - Pulse Factor: Frequency F (Hz) = 7.5 * Q (L/min)
 *   - ~450 pulses = 1 Liter of water (~2.22 mL per pulse)
 *
 * HOW TO TEST (Even without water!):
 *   Gently blow air through the pipe fitting! You will hear the rotor spin
 *   and see the pulses and flow rate jump in the Serial Monitor!
 * =============================================================================
 */

const int FLOW_SENSOR_PIN = 3; // Must be Digital Pin 2 or 3 for Uno interrupts!

volatile unsigned long pulseCount = 0;
unsigned long lastMeasureTime = 0;
float totalVolumeLiters = 0.0;

// Interrupt Service Routine (ISR) runs instantly on every pulse
void countPulse() {
  pulseCount++;
}

void setup() {
  Serial.begin(9600);

  // Digital Pin 3 with internal pull-up resistor
  pinMode(FLOW_SENSOR_PIN, INPUT_PULLUP);

  // Attach hardware interrupt on Digital Pin 3 (Interrupt 1 on Uno)
  attachInterrupt(digitalPinToInterrupt(FLOW_SENSOR_PIN), countPulse, FALLING);

  delay(1000);
  Serial.println(F("\n========================================================"));
  Serial.println(F("     DIGITEN FL-1208 WATER FLOW SENSOR MONITOR          "));
  Serial.println(F("========================================================"));
  Serial.println(F("1. Yellow Wire -> Digital Pin 3"));
  Serial.println(F("2. Red -> 5V, Black -> GND"));
  Serial.println(F("3. Blow air through the pipe to test the spinning wheel!"));
  Serial.println(F("========================================================\n"));

  lastMeasureTime = millis();
}

void loop() {
  unsigned long now = millis();
  unsigned long elapsed = now - lastMeasureTime;

  // Measure every 1000 ms (1 second)
  if (elapsed >= 1000) {
    // Briefly detach interrupt to take a clean snapshot of pulse counter
    detachInterrupt(digitalPinToInterrupt(FLOW_SENSOR_PIN));
    unsigned long currentPulses = pulseCount;
    pulseCount = 0; // Reset counter for next second
    attachInterrupt(digitalPinToInterrupt(FLOW_SENSOR_PIN), countPulse, FALLING);

    lastMeasureTime = now;

    // Calculate pulse frequency (pulses per second = Hz)
    float frequencyHz = (float)currentPulses / (elapsed / 1000.0);

    // DIGITEN FL-1208 Calibration: F = 7.5 * Q (L/min)
    // Flow Rate Q (L/min) = Frequency / 7.5
    float flowRateLpm = frequencyHz / 7.5;

    // Stream flow velocity in m/s (standard 1/2" internal pipe diameter ~10mm)
    float flowVelocityMps = flowRateLpm * 0.212;

    // Accumulate total volume passed
    // Each pulse is approx 2.22 mL = 0.00222 Liters
    float volumePassedLiters = currentPulses / 450.0;
    totalVolumeLiters += volumePassedLiters;

    // Print live report
    Serial.print(F("Pulses/sec: "));
    if (currentPulses < 10) Serial.print(F("  "));
    else if (currentPulses < 100) Serial.print(F(" "));
    Serial.print(currentPulses);

    Serial.print(F(" | Freq: "));
    Serial.print(frequencyHz, 1);
    Serial.print(F(" Hz | Flow: "));
    Serial.print(flowRateLpm, 2);
    Serial.print(F(" L/min | Velocity: "));
    Serial.print(flowVelocityMps, 2);
    Serial.print(F(" m/s | Total: "));
    Serial.print(totalVolumeLiters, 3);
    Serial.println(F(" L"));
  }
}

