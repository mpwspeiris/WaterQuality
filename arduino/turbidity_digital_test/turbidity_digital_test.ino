/*
 * =============================================================================
 * DFRobot Turbidity Sensor — DIGITAL PORT TEST
 * =============================================================================
 * HOW TO WIRE FOR THIS TEST:
 *   DFRobot (-)   ---> Arduino GND
 *   DFRobot (+)   ---> Arduino 5V
 *   DFRobot (D/A) ---> Arduino Digital Pin 4
 *
 * SENSOR SWITCH SETTING:
 *   👉 Slide the switch on the DFRobot board to "D" (Digital)!
 *
 * HOW IT WORKS:
 *   In Digital Mode, the onboard potentiometer sets a trigger threshold.
 *   - When optical beam is CLEAR: Pin reads HIGH (or LOW).
 *   - When optical beam is BLOCKED (finger/paper): Pin flips to LOW (or HIGH)!
 * =============================================================================
 */

const int TURBIDITY_DIGITAL_PIN = 4; // Plug the D/A wire into Digital Pin 4

void setup() {
  Serial.begin(9600);
  pinMode(TURBIDITY_DIGITAL_PIN, INPUT);

  delay(500);
  Serial.println(F("\n========================================================"));
  Serial.println(F("     TURBIDITY SENSOR - DIGITAL MODE ('D') TEST         "));
  Serial.println(F("========================================================"));
  Serial.println(F("1. Ensure DFRobot switch is set to 'D'."));
  Serial.println(F("2. Plug D/A wire into Digital Pin 4."));
  Serial.println(F("3. Put a finger or paper into the sensor gap."));
  Serial.println(F("4. Watch if State changes between HIGH (1) and LOW (0)!"));
  Serial.println(F("========================================================\n"));
}

int lastState = -1;

void loop() {
  int currentState = digitalRead(TURBIDITY_DIGITAL_PIN);

  // Print on every change, or at least once every 500ms
  Serial.print(F("Digital Pin 4 State: "));
  if (currentState == HIGH) {
    Serial.print(F("HIGH (1)"));
  } else {
    Serial.print(F("LOW  (0)"));
  }

  // Visual helper
  if (currentState != lastState) {
    Serial.println(F("  <--- *** STATE CHANGED! SENSOR IS TRIGGERING! ***"));
    lastState = currentState;
  } else {
    Serial.println();
  }

  delay(200); // Fast 5-times-a-second check
}

