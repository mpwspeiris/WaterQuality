/*
 * =========================================================================
 * WaterQuality Classic — 5-Sensor Rig Firmware
 * =========================================================================
 * 🔌 HARDWARE CONFIGURATION (5 Core Water Quality Sensors):
 *   1. Digital Pin 2 : Temperature Sensor (DS18B20 1-Wire Waterproof Probe)
 *   2. Analog Pin A2 : Turbidity Optical Sensor (DFRobot SEN0189)
 *   3. Analog Pin A0 : pH Level Probe (Logo_Sensor V2.0 / pH-4502C)
 *   4. Analog Pin A1 : TDS / Electrical Conductivity Probe
 *   5. Digital Pin 3 : Water Flow Sensor (DIGITEN FL-1208, Interrupt 1)
 *
 * 📤 SERIAL CSV STREAM (9600 Baud):
 *   Outputs 5 comma-separated values every 2 seconds:
 *   Format: <temperature>,<turbidity>,<ph>,<conductivity>,<flowRate>
 *   Example: 21.4,1.2,7.38,395,1.25
 * =========================================================================
 */

// =========================================================================
// 1. HARDWARE SWITCHES & PIN DEFINITIONS (5 Active Sensors)
// =========================================================================
// Set any of these to 'false' if a probe is not physically connected.
// When false, the firmware cleanly outputs "N/A" for that position.
const bool ENABLE_TEMP = true;   // Digital Pin 2  (DS18B20 Temperature Probe)
const bool ENABLE_TURB = true;   // Analog Pin A2  (DFRobot SEN0189 Turbidity)
const bool ENABLE_PH   = true;    // Analog Pin A0  (pH-4502C Probe)
const bool ENABLE_TDS  = true;   // Analog Pin A1  (TDS / Conductivity Probe)
const bool ENABLE_FLOW = true;   // Digital Pin 3  (DIGITEN FL-1208 Flow Meter)

const int PIN_DS18B20_TEMP = 2;   // Digital Pin 2: Temperature (DS18B20 1-Wire)
const int PIN_TURB_ANALOG  = A2;  // Analog Pin A2: Turbidity Optical Sensor
const int PIN_PH_ANALOG    = A0;  // Analog Pin A0: pH Level Probe
const int PIN_TDS_ANALOG   = A1;  // Analog Pin A1: TDS / Conductivity Sensor
const int PIN_FLOW_DIGITAL = 3;   // Digital Pin 3: DIGITEN Flow Meter (Interrupt 1)

// Baud rate for computer serial connection
const long SERIAL_BAUD_RATE = 9600;

// Sampling interval in milliseconds (2000 ms = 2 seconds)
const unsigned long SAMPLING_INTERVAL_MS = 2000;

// Tracker for flow meter pulses (DIGITEN FL-1208)
volatile unsigned long flowPulseCount = 0;
void flowPulseISR() {
  flowPulseCount++;
}

unsigned long lastSampleTime = 0;

// =========================================================================
// 2. SENSOR 1: NATIVE 1-WIRE BIT-BANG DRIVER FOR DS18B20 (Digital Pin 2)
// =========================================================================
void oneWireInitPin() {
  pinMode(PIN_DS18B20_TEMP, INPUT_PULLUP);
}

bool oneWireReset() {
  pinMode(PIN_DS18B20_TEMP, OUTPUT);
  digitalWrite(PIN_DS18B20_TEMP, LOW);
  delayMicroseconds(490);

  pinMode(PIN_DS18B20_TEMP, INPUT_PULLUP);
  delayMicroseconds(68);

  bool presence = (digitalRead(PIN_DS18B20_TEMP) == LOW);
  delayMicroseconds(420);
  return presence;
}

void oneWireWriteBit(uint8_t bit) {
  if (bit & 1) {
    pinMode(PIN_DS18B20_TEMP, OUTPUT);
    digitalWrite(PIN_DS18B20_TEMP, LOW);
    delayMicroseconds(5);
    pinMode(PIN_DS18B20_TEMP, INPUT_PULLUP);
    delayMicroseconds(60);
  } else {
    pinMode(PIN_DS18B20_TEMP, OUTPUT);
    digitalWrite(PIN_DS18B20_TEMP, LOW);
    delayMicroseconds(60);
    pinMode(PIN_DS18B20_TEMP, INPUT_PULLUP);
    delayMicroseconds(10);
  }
}

uint8_t oneWireReadBit() {
  pinMode(PIN_DS18B20_TEMP, OUTPUT);
  digitalWrite(PIN_DS18B20_TEMP, LOW);
  delayMicroseconds(2);
  pinMode(PIN_DS18B20_TEMP, INPUT_PULLUP);
  delayMicroseconds(10);
  uint8_t bit = digitalRead(PIN_DS18B20_TEMP);
  delayMicroseconds(50);
  return bit;
}

void oneWireWriteByte(uint8_t byte) {
  for (uint8_t i = 0; i < 8; i++) {
    oneWireWriteBit(byte & 0x01);
    byte >>= 1;
  }
}

uint8_t oneWireReadByte() {
  uint8_t byte = 0;
  for (uint8_t i = 0; i < 8; i++) {
    if (oneWireReadBit()) {
      byte |= (1 << i);
    }
  }
  return byte;
}

bool readDS18B20(float &tempC) {
  if (!oneWireReset()) {
    return false; // No sensor presence detected
  }
  oneWireWriteByte(0xCC); // Skip ROM
  oneWireWriteByte(0x44); // Convert T command

  unsigned long startWait = millis();
  while (millis() - startWait < 750) {
    if (oneWireReadBit() == 1) break;
  }

  if (!oneWireReset()) return false;
  oneWireWriteByte(0xCC); // Skip ROM
  oneWireWriteByte(0xBE); // Read Scratchpad

  uint8_t scratchpad[9];
  for (uint8_t i = 0; i < 9; i++) {
    scratchpad[i] = oneWireReadByte();
  }

  int16_t raw = (scratchpad[1] << 8) | scratchpad[0];
  if (raw == 0x0550) return false; // Power-on uninitialized reset value

  tempC = (float)raw / 16.0;
  if (tempC < -20.0 || tempC > 85.0) return false;

  return true;
}

// =========================================================================
// 3. ANALOG SAMPLING HELPER
// =========================================================================
float readAverageAnalogVoltage(int pin) {
  const int SAMPLES = 15;
  long sum = 0;
  for (int i = 0; i < SAMPLES; i++) {
    sum += analogRead(pin);
    delayMicroseconds(200);
  }
  return ((float)sum / SAMPLES) * (5.0 / 1023.0);
}

// =========================================================================
// 4. SENSOR 2: TURBIDITY (Analog Pin A2 - DFRobot SEN0189)
// =========================================================================
bool readTurbidity(float &turbNtu) {
  float voltage = readAverageAnalogVoltage(PIN_TURB_ANALOG);

  // Optical turbidity: High voltage (~4.2V) = clear water (0 NTU)
  // Low voltage (~0.5V) = blocked / murky water (100 NTU)
  float ntu = (4.2 - voltage) * (100.0 / 3.7);
  turbNtu = constrain(ntu, 0.0, 100.0);
  return true;
}

// =========================================================================
// 5. SENSOR 3: pH LEVEL (Analog Pin A0 - HW-828 Calibrated)
// =========================================================================
// HW-828 measured hardware limits: Low = 3.95V, High = 4.95V
// Exact midpoint for neutral pH 7.00 water = (3.95 + 4.95) / 2 = 4.45V
const float PH_NEUTRAL_VOLTAGE = 4.45;
const float PH_SLOPE           = 7.0; // Maps 3.95V..4.95V cleanly across pH 10.5..3.5

bool readPH(float &ph) {
  float voltage = readAverageAnalogVoltage(PIN_PH_ANALOG);
  if (voltage < 0.10 || voltage > 4.98) return false; // Disconnected or pegged
  // Calibrated linear pH formula centered at 4.45V:
  ph = 7.00 - ((voltage - PH_NEUTRAL_VOLTAGE) * PH_SLOPE);
  ph = constrain(ph, 0.0, 14.0);
  return true;
}

// =========================================================================
// 6. SENSOR 4: ANALOG TDS & CONDUCTIVITY (Analog Pin A1)
// =========================================================================
bool readTDSAndConductivity(float waterTempC, float &tdsPpm, float &conductivityEc) {
  float voltage = readAverageAnalogVoltage(PIN_TDS_ANALOG);

  if (voltage < 0.05 || voltage > 4.95) {
    tdsPpm = 0.0;
    conductivityEc = 0.0;
    return false;
  }

  // Real-time temperature compensation using live DS18B20 temperature
  float safeTemp = (waterTempC > 0.0 && waterTempC < 60.0) ? waterTempC : 25.0;
  float compensationCoefficient = 1.0 + 0.02 * (safeTemp - 25.0);
  float compVoltage = voltage / compensationCoefficient;

  tdsPpm = (133.42 * compVoltage * compVoltage * compVoltage
           - 255.86 * compVoltage * compVoltage
           + 857.39 * compVoltage) * 0.5;

  if (tdsPpm < 0.0) tdsPpm = 0.0;
  conductivityEc = tdsPpm * 2.0; // Fresh water conversion: EC (µS/cm) ≈ TDS * 2.0
  return true;
}

// =========================================================================
// 7. SENSOR 5: WATER FLOW RATE (Digital Pin 3 - DIGITEN FL-1208)
// =========================================================================
bool readFlowRate(unsigned long durationMs, float &flowMps) {
  detachInterrupt(digitalPinToInterrupt(PIN_FLOW_DIGITAL));
  unsigned long pulses = flowPulseCount;
  flowPulseCount = 0;
  attachInterrupt(digitalPinToInterrupt(PIN_FLOW_DIGITAL), flowPulseISR, FALLING);

  // DIGITEN FL-1208 calibration: F (Hz) = 7.5 * Q (L/min)
  float freqHz = (float)pulses / (durationMs / 1000.0);
  float flowLpm = freqHz / 7.5;

  // Stream velocity in m/s (1/2" pipe)
  flowMps = flowLpm * 0.212;
  return true;
}

// =========================================================================
// 8. ARDUINO SETUP
// =========================================================================
void setup() {
  Serial.begin(SERIAL_BAUD_RATE);

  // Initialize Pin 2 (DS18B20 1-Wire) if enabled
  if (ENABLE_TEMP) {
    oneWireInitPin();
  }

  // Initialize Analog inputs if enabled
  if (ENABLE_TURB) pinMode(PIN_TURB_ANALOG, INPUT);
  if (ENABLE_PH)   pinMode(PIN_PH_ANALOG, INPUT);
  if (ENABLE_TDS)  pinMode(PIN_TDS_ANALOG, INPUT);

  // Initialize Pin 3 for DIGITEN Flow Meter interrupt if enabled
  if (ENABLE_FLOW) {
    pinMode(PIN_FLOW_DIGITAL, INPUT_PULLUP);
    attachInterrupt(digitalPinToInterrupt(PIN_FLOW_DIGITAL), flowPulseISR, FALLING);
  }

  delay(1000);
  lastSampleTime = millis();
}

// =========================================================================
// 9. ARDUINO MAIN LOOP: READS 5 SENSORS & PRINTS CLEAN CSV
// =========================================================================
void loop() {
  unsigned long now = millis();
  unsigned long elapsed = now - lastSampleTime;

  if (elapsed >= SAMPLING_INTERVAL_MS) {
    lastSampleTime = now;

    // 1. Temperature (Digital Pin 2)
    float waterTempC = 20.0;
    bool tempSuccess = false;
    if (ENABLE_TEMP) {
      tempSuccess = readDS18B20(waterTempC);
    }

    // 2. Turbidity (Analog Pin A2)
    float turbVal = 0.0;
    bool turbSuccess = false;
    if (ENABLE_TURB) {
      turbSuccess = readTurbidity(turbVal);
    }

    // 3. pH Level (Analog Pin A0)
    float phVal = 0.0;
    bool phSuccess = false;
    if (ENABLE_PH) {
      phSuccess = readPH(phVal);
    }

    // 4. TDS & Conductivity (Analog Pin A1)
    float tdsPpm = 0.0;
    float conductivityEc = 0.0;
    bool tdsSuccess = false;
    if (ENABLE_TDS) {
      tdsSuccess = readTDSAndConductivity(tempSuccess ? waterTempC : 25.0, tdsPpm, conductivityEc);
    }

    // 5. Water Flow Rate (Digital Pin 3)
    float flowVal = 0.0;
    bool flowSuccess = false;
    if (ENABLE_FLOW) {
      flowSuccess = readFlowRate(elapsed, flowVal);
    }

    // ---------------------------------------------------------------------
    // CLEAN 5-PARAMETER SERIAL CSV: temp,turb,ph,ec,flow
    // ---------------------------------------------------------------------

    // [1] Temperature (°C)
    if (tempSuccess) Serial.print(waterTempC, 1);
    else Serial.print(F("N/A"));
    Serial.print(F(","));

    // [2] Turbidity (NTU)
    if (turbSuccess) Serial.print(turbVal, 1);
    else Serial.print(F("N/A"));
    Serial.print(F(","));

    // [3] pH Level
    if (phSuccess) Serial.print(phVal, 2);
    else Serial.print(F("N/A"));
    Serial.print(F(","));

    // [4] Electrical Conductivity (µS/cm)
    if (tdsSuccess) Serial.print(round(conductivityEc));
    else Serial.print(F("N/A"));
    Serial.print(F(","));

    // [5] Flow Rate (m/s)
    if (flowSuccess) Serial.println(flowVal, 2);
    else Serial.println(F("N/A"));
  }
}
