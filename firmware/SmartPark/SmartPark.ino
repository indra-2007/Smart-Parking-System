/*
 * ESP32-S3 Camera + VL53L0X + WS2812B + Firebase — State Machine Capture
 * Smart Parking node — RVCE Bengaluru
 *
 * Capture flow:
 *   1. MONITORING: wait for object within threshold
 *   2. FIRST_BURST: take 2 photos
 *   3. WAIT_30S: wait 30 seconds
 *   4. SECOND_BURST: take 2 more photos
 *   5. WAIT_RESPONSE: poll Firebase for verification
 *   6a. VERIFIED_PARKED: correct car — no captures until it leaves
 *   6b. RETRY_BURST: wrong car — take 2 more photos
 *   7. WAIT_RETRY: wait 1 minute for re-verification
 *
 * LCD FIXES applied (v2):
 *   FIX 1 — Removed Wire.begin() from inside updateLCD().
 *            Re-initializing the I2C bus mid-transaction was the primary
 *            cause of garbage characters on the display.
 *   FIX 2 — Single lcd.init() call. The double-init was resetting
 *            the PCF8574 backpack state that the first init had just set.
 *   FIX 3 — initLCD() now uses the ALREADY-initialized Wire instance
 *            instead of calling Wire.begin() again, avoiding bus conflicts
 *            with the VL53L0X which shares the same SDA/SCL pins.
 *   FIX 4 — Added lcdBusReady flag: LCD writes are skipped entirely if
 *            the bus hasn't been confirmed stable, preventing partial
 *            writes that corrupt the display controller state.
 */

#include "WiFi.h"
#include "esp_camera.h"
#include <Adafruit_NeoPixel.h>
#include <Adafruit_VL53L0X.h>
#include <Firebase_ESP_Client.h>
#include <Preferences.h>
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <addons/TokenHelper.h>

// ── Credentials ──
#define WIFI_SSID "motoedge60fusion_6059"
#define WIFI_PASSWORD "120314201"
#define API_KEY "AIzaSyD95b8bfesbMcxr6RqqTKsKrnPfW66Fsqw"
#define STORAGE_BUCKET_ID "smart-park-v2.firebasestorage.app"
#define FIRESTORE_PROJECT "smart-park-v2"
#define USER_EMAIL "techcdg@gmail.com"
#define USER_PASSWORD "9900##"

// ── Node identity ──
#define SLOT_ID "S001"
#define LOC_CODE "RVB"

// ── WS2812B ──
#define LED_PIN 21
#define NUM_LEDS 8
#define LED_BRIGHTNESS 80
#define STATUS_LED_START 5   // LEDs 0-4 = white ambient, LEDs 5-7 = status

// ── LDR Module (4-pin with LM393 comparator) ──
// GPIO 1 is the ESP32-S3 USB UART TX pin / strapping pin — unreliable for digitalRead.
// GPIO 14 is a safe general-purpose GPIO with no alternate function conflicts.
#define LDR_PIN 14          // GPIO 14 — connected to DO (digital output) pin of LDR module
#define LDR_POLL_MS 100     // check ambient light every 100ms for immediate response
#define LDR_DEBOUNCE_COUNT 3 // require 3 consecutive same readings before acting (prevents glitches)
// ── LM393 DO pin logic:
//   Most modules: LOW = below threshold (DARK), HIGH = above threshold (BRIGHT)
//   Check your module with a multimeter: cover sensor → what does DO read?
//   If covering gives HIGH → isDark = (reading == HIGH)   [default below]
//   If covering gives LOW  → isDark = (reading == LOW)    [flip the == HIGH to == LOW]

// ── Buzzer ──
// GPIO 38 is a strapping pin on ESP32-S3 — it controls boot mode.
// Holding it LOW during boot causes the chip to enter download mode instead of running.
// GPIO 39 is a safe general-purpose output with NO strapping or alternate-function conflicts.
#define BUZZER_PIN 39            // GPIO 39 — safe general-purpose pin for active buzzer
#define BUZZER_ON_MS 200         // how long the buzzer beeps per cycle (ms)
#define BUZZER_OFF_MS 300        // how long the buzzer is silent between beeps (ms)
// ── BUZZER POLARITY NOTE ──
// Active-HIGH buzzer (most common cheap modules): beeps when pin = HIGH
// Active-LOW  buzzer (less common):               beeps when pin = LOW
// If your buzzer doesn't beep, flip BUZZER_BEEP_LEVEL below:
#define BUZZER_BEEP_LEVEL  LOW   // LOW  = beep  (low-level trigger module)
#define BUZZER_QUIET_LEVEL HIGH  // HIGH = quiet (low-level trigger module)

// ── VL53L0X ──
#define VL53L0X_SDA_PIN 47
#define VL53L0X_SCL_PIN 48
#define DETECTION_DISTANCE_MM 600
#define CLEAR_DISTANCE_MM 650
#define SENSOR_POLL_MS 250

// ── Timing (optimized for speed) ──
#define SLOT_POLL_MS 1800
#define WAIT_30S_MS 5000
#define WAIT_RESPONSE_TIMEOUT 30000
#define WAIT_RETRY_TIMEOUT 15000
#define BAY_VACANT_STREAK 3
#define MAX_IMAGE_BYTES 20480
#define BURST_SIZE 2

// ── Camera pins (ESP32-S3 EYE) ──
#define PWDN_GPIO_NUM -1
#define RESET_GPIO_NUM -1
#define XCLK_GPIO_NUM 15
#define SIOD_GPIO_NUM 4
#define SIOC_GPIO_NUM 5
#define Y2_GPIO_NUM 11
#define Y3_GPIO_NUM 9
#define Y4_GPIO_NUM 8
#define Y5_GPIO_NUM 10
#define Y6_GPIO_NUM 12
#define Y7_GPIO_NUM 18
#define Y8_GPIO_NUM 17
#define Y9_GPIO_NUM 16
#define VSYNC_GPIO_NUM 6
#define HREF_GPIO_NUM 7
#define PCLK_GPIO_NUM 13

// ── State machine enum ──
enum CaptureState : uint8_t {
  ST_MONITORING,
  ST_FIRST_BURST,
  ST_WAIT_30S,
  ST_SECOND_BURST,
  ST_WAIT_RESPONSE,
  ST_VERIFIED_PARKED,
  ST_RETRY_BURST,
  ST_WAIT_RETRY
};

// ── Global objects ──
FirebaseData fbdo;
FirebaseData fbdoStream;
FirebaseAuth auth;
FirebaseConfig fbConfig;
Adafruit_VL53L0X lox;
Adafruit_NeoPixel strip(NUM_LEDS, LED_PIN, NEO_GRB + NEO_KHZ800);
LiquidCrystal_I2C lcd(0x27, 16, 2);
bool laserReady = false;
Preferences prefs;

// ── FIX 4: LCD bus-ready guard ──
// Set true only after initLCD() completes successfully.
// updateLCD() checks this before every write — prevents partial writes
// if something initializes out of order.
bool lcdBusReady = false;

// ── LCD state ──
String currentLcdMessage = "";
String lastLcdLine1 = "";
String lastLcdLine2 = "";
unsigned long gLcdMsgReceivedMs = 0;  // when the current custom lcd_message arrived
unsigned long gLastLcdReinitMs = 0;   // last LCD re-init for recovery
#define LCD_MSG_AUTO_EXPIRE_MS 30000  // auto-clear stale custom messages after 30s
#define LCD_REINIT_INTERVAL_MS 60000  // re-init LCD every 60s to recover from I2C glitches

// ── State machine globals ──
CaptureState gState = ST_MONITORING;
unsigned long gStateEnteredMs = 0;
int gBurstCount = 0;
int gLastTriggerDist = 0;

// ── Slot status ──
String currentBookingStatus = "available";
String currentEspLedMode = "idle";
String currentVerificationState = "idle";
String currentSlotStatus = "empty";
unsigned long gLastSlotPollMs = 0;
bool gCaptureEnabled = true;
bool gSlotDocInitDone = false;  // lazy init in loop — don't block setup
int gVacantStreak = 0;
int gGoneStreak = 0;
#define GONE_STREAK_THRESHOLD 2

// ── LDR state ──
bool gWhiteLEDsOn = true;           // current state of ambient LEDs
unsigned long gLastLdrPollMs = 0;   // last time we read the LDR
// Debounce counters — must see the same reading N times before switching state.
// This prevents a single noisy spike from flickering the LEDs on/off.
int gLdrDarkCount  = 0;             // consecutive "dark" readings
int gLdrBrightCount = 0;            // consecutive "bright" readings

// ── Buzzer state ──
bool gBuzzerActive = false;         // should the buzzer be beeping?
bool gBuzzerOn = false;             // is the buzzer currently HIGH?
unsigned long gBuzzerLastToggle = 0; // last toggle time for non-blocking beep

// ── LED colors ──
uint32_t COLOR_WHITE, COLOR_BLUE, COLOR_ORANGE, COLOR_GREEN, COLOR_RED,
    COLOR_YELLOW;

// ── LED keepalive ──
// WS2812B strips can lose their state if the data line sits idle for too long
// while the ESP32 timer interrupts briefly corrupt GPIO output. Sending
// strip.show() every 4 seconds re-asserts the current color over the wire.
unsigned long gLastStripRefreshMs = 0;
#define STRIP_REFRESH_MS 4000   // re-push LED state every 4 seconds

// ── LED animation system ──
enum LedAnim : uint8_t {
  ANIM_SOLID,
  ANIM_BLINK,
  ANIM_PULSE,
  ANIM_BLINK_THEN_SOLID
};
LedAnim gLedAnim = ANIM_SOLID;
uint32_t gLedColor = 0;
uint16_t gLedBlinkInterval = 200;
unsigned long gLedLastToggle = 0;
bool gLedToggleOn = true;
int gLedBlinkRemain = 0;
uint8_t gLedPulseBright = 80;
int8_t gLedPulseDir = 1;
unsigned long gLedLastPulse = 0;
enum LedIntent : uint8_t {
  LED_INTENT_UNKNOWN = 0,
  LED_INTENT_RED_SOLID,
  LED_INTENT_BLUE_SOLID,        // empty/available slot — blue
  LED_INTENT_ORANGE_SOLID,
  LED_INTENT_GREEN_SOLID,
  LED_INTENT_RED_BLINK_FAST
};
LedIntent gLedIntent = LED_INTENT_UNKNOWN;

uint32_t scaleColor(uint32_t color, uint8_t bright) {
  uint8_t r = (uint8_t)(((color >> 16) & 0xFF) * bright / 255);
  uint8_t g = (uint8_t)(((color >> 8) & 0xFF) * bright / 255);
  uint8_t b = (uint8_t)((color & 0xFF) * bright / 255);
  return ((uint32_t)r << 16) | ((uint32_t)g << 8) | (uint32_t)b;
}

void setLedSolid(uint32_t color) {
  gLedAnim = ANIM_SOLID;
  gLedColor = color;
  for (int i = STATUS_LED_START; i < NUM_LEDS; i++)
    strip.setPixelColor(i, color);
  strip.show();
}

void setLedBlink(uint32_t color, uint16_t intervalMs) {
  gLedAnim = ANIM_BLINK;
  gLedColor = color;
  gLedBlinkInterval = intervalMs;
  gLedToggleOn = true;
  gLedLastToggle = millis();
  for (int i = STATUS_LED_START; i < NUM_LEDS; i++)
    strip.setPixelColor(i, color);
  strip.show();
}

void setLedPulse(uint32_t color) {
  gLedAnim = ANIM_PULSE;
  gLedColor = color;
  gLedPulseBright = 80;
  gLedPulseDir = 1;
  gLedLastPulse = millis();
}

void setLedBlinkThenSolid(uint32_t color, int blinkCount) {
  gLedAnim = ANIM_BLINK_THEN_SOLID;
  gLedColor = color;
  gLedBlinkInterval = 300;
  gLedBlinkRemain = blinkCount * 2;
  gLedToggleOn = true;
  gLedLastToggle = millis();
  for (int i = STATUS_LED_START; i < NUM_LEDS; i++)
    strip.setPixelColor(i, color);
  strip.show();
}

void tickLedAnimation() {
  unsigned long now = millis();
  switch (gLedAnim) {
  case ANIM_SOLID:
    // ── Keepalive for ANIM_SOLID ──
    // Problem: when ANIM_SOLID is active, strip.show() is NEVER called again
    // after the initial setLedSolid(). If an interrupt or power glitch resets
    // the WS2812B data line, all LEDs go dark and stay dark forever.
    // Fix: re-push the current color to the strip every STRIP_REFRESH_MS.
    if (now - gLastStripRefreshMs >= STRIP_REFRESH_MS) {
      gLastStripRefreshMs = now;
      for (int i = STATUS_LED_START; i < NUM_LEDS; i++)
        strip.setPixelColor(i, gLedColor);  // re-apply the stored color
      strip.show();                          // re-assert color on the wire
    }
    break;
  case ANIM_BLINK:
    if (now - gLedLastToggle >= gLedBlinkInterval) {
      gLedLastToggle = now;
      gLedToggleOn = !gLedToggleOn;
      uint32_t c = gLedToggleOn ? gLedColor : 0;
      for (int i = STATUS_LED_START; i < NUM_LEDS; i++)
        strip.setPixelColor(i, c);
      strip.show();
    }
    break;
  case ANIM_PULSE: {
    if (now - gLedLastPulse >= 15) {
      gLedLastPulse = now;
      gLedPulseBright += gLedPulseDir * 3;
      if (gLedPulseBright >= 250) { gLedPulseBright = 250; gLedPulseDir = -1; }
      if (gLedPulseBright <= 30)  { gLedPulseBright = 30;  gLedPulseDir = 1;  }
      uint32_t sc = scaleColor(gLedColor, gLedPulseBright);
      for (int i = STATUS_LED_START; i < NUM_LEDS; i++)
        strip.setPixelColor(i, sc);
      strip.show();
    }
    break;
  }
  case ANIM_BLINK_THEN_SOLID:
    if (gLedBlinkRemain <= 0) {
      gLedAnim = ANIM_SOLID;
      for (int i = STATUS_LED_START; i < NUM_LEDS; i++)
        strip.setPixelColor(i, gLedColor);
      strip.show();
    } else if (now - gLedLastToggle >= gLedBlinkInterval) {
      gLedLastToggle = now;
      gLedToggleOn = !gLedToggleOn;
      gLedBlinkRemain--;
      uint32_t c = gLedToggleOn ? gLedColor : 0;
      for (int i = STATUS_LED_START; i < NUM_LEDS; i++)
        strip.setPixelColor(i, c);
      strip.show();
    }
    break;
  }
}

void updateLedForMonitoring() {
  if (currentBookingStatus == "reserved")
    setLedSolid(COLOR_ORANGE);
  else
    setLedSolid(COLOR_BLUE);      // available slot = blue
}

void applyLedIntent(LedIntent intent) {
  if (intent == gLedIntent) return;
  gLedIntent = intent;
  switch (intent) {
  case LED_INTENT_GREEN_SOLID:    setLedSolid(COLOR_GREEN);       break;
  case LED_INTENT_RED_BLINK_FAST: setLedBlink(COLOR_RED, 150);    break;
  case LED_INTENT_ORANGE_SOLID:   setLedSolid(COLOR_ORANGE);      break;
  case LED_INTENT_BLUE_SOLID:     setLedSolid(COLOR_BLUE);        break;
  case LED_INTENT_RED_SOLID:
  default:                        setLedSolid(COLOR_RED);         break;
  }
}

void updateLedFromLiveStatus(const String &status) {
  if (status == "unauthorized") {
    if (vehiclePresent()) applyLedIntent(LED_INTENT_RED_BLINK_FAST);
    else                  applyLedIntent(LED_INTENT_RED_SOLID);
    // ── Start buzzer for unauthorized vehicle ──
    // gBuzzerActive is a flag read by tickBuzzer() every loop iteration.
    // Setting it true here causes tickBuzzer() to start the beep pattern
    // on the very next loop tick — no delay, fully non-blocking.
    if (!gBuzzerActive) {
      Serial.println("[BUZZER] Unauthorized — buzzer ON");
      gBuzzerActive     = true;
      gBuzzerOn         = false;           // start in quiet phase so first thing we hear is the beep
      gBuzzerLastToggle = millis();        // start the silence timer from NOW
    }
    return;
  }

  // ── Any non-unauthorized status → stop buzzer immediately ──
  // This covers: empty, booked, parked, cancelled — anything that is NOT unauthorized.
  if (gBuzzerActive) {
    Serial.println("[BUZZER] Status cleared — buzzer OFF");
    gBuzzerActive = false;
    // tickBuzzer() will drive the pin to BUZZER_QUIET_LEVEL on the next call.
    // We also force it here immediately so there's zero extra beep.
    gBuzzerOn = false;
    digitalWrite(BUZZER_PIN, BUZZER_QUIET_LEVEL);  // use the correct polarity constant
  }

  if (status == "parked")  { applyLedIntent(LED_INTENT_GREEN_SOLID);  return; }
  if (status == "booked")  { applyLedIntent(LED_INTENT_ORANGE_SOLID); return; }
  // "empty", "cancelled", or anything else → show blue (slot available)
  applyLedIntent(LED_INTENT_BLUE_SOLID);
}

// ── Non-blocking buzzer beep pattern ──
// Called every loop tick. Toggles buzzer pin between BEEP and QUIET levels
// to produce a repeating alert tone without using any delay().
void tickBuzzer() {
  if (!gBuzzerActive) {
    // Safety: if buzzer was just deactivated, ensure the pin is quiet.
    // Without this, the pin could be stuck HIGH (beeping) from the last toggle.
    if (gBuzzerOn) {
      gBuzzerOn = false;
      digitalWrite(BUZZER_PIN, BUZZER_QUIET_LEVEL);  // force pin to silent
    }
    return;  // nothing more to do when buzzer is off
  }

  unsigned long now = millis();
  // When gBuzzerOn=true  → pin is currently beeping  → wait BUZZER_ON_MS then go quiet
  // When gBuzzerOn=false → pin is currently quiet    → wait BUZZER_OFF_MS then beep
  unsigned long interval = gBuzzerOn ? BUZZER_ON_MS : BUZZER_OFF_MS;

  if (now - gBuzzerLastToggle >= interval) {
    gBuzzerLastToggle = now;         // record the exact moment we switched
    gBuzzerOn = !gBuzzerOn;          // flip the state: beep↔️quiet
    // BUZZER_BEEP_LEVEL  = HIGH for active-HIGH modules (most common)
    // BUZZER_QUIET_LEVEL = LOW  for active-HIGH modules
    // Change these #defines at the top if your buzzer is active-LOW
    digitalWrite(BUZZER_PIN, gBuzzerOn ? BUZZER_BEEP_LEVEL : BUZZER_QUIET_LEVEL);
  }
}

void changeState(CaptureState newState) {
  const char *names[] = {"MONITORING",   "FIRST_BURST",   "WAIT_30S",
                         "SECOND_BURST", "WAIT_RESPONSE", "VERIFIED_PARKED",
                         "RETRY_BURST",  "WAIT_RETRY"};
  Serial.printf("STATE: %s -> %s\n", names[gState], names[newState]);
  gState = newState;
  gStateEnteredMs = millis();
  gBurstCount = 0;
  if (newState == ST_MONITORING) gVacantStreak = 0;

  switch (newState) {
  case ST_MONITORING:      updateLedForMonitoring();              break;
  case ST_VERIFIED_PARKED: setLedBlinkThenSolid(COLOR_GREEN, 3); break;
  case ST_RETRY_BURST:
  case ST_WAIT_RETRY:      setLedBlink(COLOR_RED, 150);          break;
  default: break;
  }
}

uint32_t nextSeq() {
  prefs.begin("smartpark", false);
  uint32_t s = prefs.getUInt("seq", 0) + 1;
  prefs.putUInt("seq", s);
  prefs.end();
  return s;
}

void initLEDs() {
  strip.begin();
  strip.setBrightness(LED_BRIGHTNESS);
  COLOR_WHITE  = strip.Color(255, 255, 255);
  COLOR_BLUE   = strip.Color(0,   0,   255);
  COLOR_ORANGE = strip.Color(255, 165, 0);
  COLOR_GREEN  = strip.Color(0,   255, 0);
  COLOR_RED    = strip.Color(255, 0,   0);
  COLOR_YELLOW = strip.Color(255, 220, 0);
  // LEDs 0-4: ambient white (always on)
  for (int i = 0; i < STATUS_LED_START; i++)
    strip.setPixelColor(i, COLOR_WHITE);
  // LEDs 5-7: status (start blue = available)
  for (int i = STATUS_LED_START; i < NUM_LEDS; i++)
    strip.setPixelColor(i, COLOR_BLUE);
  strip.show();
}

void initCamera() {
  camera_config_t config;
  config.ledc_channel = LEDC_CHANNEL_0;
  config.ledc_timer   = LEDC_TIMER_0;
  config.pin_d0       = Y2_GPIO_NUM;
  config.pin_d1       = Y3_GPIO_NUM;
  config.pin_d2       = Y4_GPIO_NUM;
  config.pin_d3       = Y5_GPIO_NUM;
  config.pin_d4       = Y6_GPIO_NUM;
  config.pin_d5       = Y7_GPIO_NUM;
  config.pin_d6       = Y8_GPIO_NUM;
  config.pin_d7       = Y9_GPIO_NUM;
  config.pin_xclk     = XCLK_GPIO_NUM;
  config.pin_pclk     = PCLK_GPIO_NUM;
  config.pin_vsync    = VSYNC_GPIO_NUM;
  config.pin_href     = HREF_GPIO_NUM;
  config.pin_sccb_sda = SIOD_GPIO_NUM;
  config.pin_sccb_scl = SIOC_GPIO_NUM;
  config.pin_pwdn     = PWDN_GPIO_NUM;
  config.pin_reset    = RESET_GPIO_NUM;
  config.xclk_freq_hz = 20000000;  // 20 MHz — reliable for QVGA captures
  config.frame_size   = FRAMESIZE_QVGA;   // 320x240 — small images (~3-6 KB), uploadable with 32KB heap
  config.pixel_format = PIXFORMAT_JPEG;
  config.grab_mode    = CAMERA_GRAB_WHEN_EMPTY;  // capture only on fb_get() — saves power
  config.fb_location  = psramFound() ? CAMERA_FB_IN_PSRAM : CAMERA_FB_IN_DRAM;
  config.jpeg_quality = 10;   // 0=best 63=worst — 10 gives good quality at ~5-8 KB per QVGA frame
  config.fb_count     = 1;    // single buffer — no continuous DMA
  esp_err_t err = esp_camera_init(&config);
  if (err != ESP_OK) {
    Serial.printf("Cam fail: 0x%x\n", err);
    delay(3000);
    ESP.restart();
  }
  sensor_t *s = esp_camera_sensor_get();
  if (s->id.PID == OV3660_PID) {
    s->set_vflip(s, 1);
    s->set_brightness(s, 1);
    s->set_saturation(s, -2);
  }
  s->set_vflip(s, 1);
  Serial.println("Camera ready!");
}

// ── VL53L0X init ──
void initLaser() {
  // NO Wire.begin() here — bus already up from setup()
  laserReady = lox.begin(0x29, false, &Wire);
  Serial.println(laserReady ? "VL53L0X ready!" : "VL53L0X NOT FOUND!");
}

// ── LCD init ──
void initLCD() {
  // NO Wire.begin() here — bus already up from setup()
  delay(200);
  lcd.init();
  delay(50);
  lcd.backlight();
  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print("SmartPark ");
  lcd.print(SLOT_ID);
  lcd.setCursor(0, 1);
  lcd.print("Initializing...");
  lcdBusReady = true;
  Serial.println("LCD ready!");
}

// ── Update LCD display (flicker-free) ──
// FIX 1: Wire.begin() REMOVED from this function.
//         The original code re-initialized the I2C bus on every display
//         update (every loop tick), which interrupted in-flight I2C
//         transactions and produced garbage characters.
//         The Wire bus stays initialized from initLaser() for the entire
//         runtime — no re-initialization needed here.
// FIX 4: Guard with lcdBusReady so we never write before the bus is stable.
void updateLCD() {
  if (!lcdBusReady) return;  // FIX 4: skip if bus not confirmed stable

  String line1, line2;

  if (currentLcdMessage.length() > 0) {
    line1 = currentLcdMessage.substring(0, 16);
    line2 = currentLcdMessage.length() > 16
                ? currentLcdMessage.substring(16, 32)
                : "";
  } else {
    line1 = "Bay ";
    line1 += SLOT_ID;

    switch (gState) {
    case ST_FIRST_BURST:
    case ST_WAIT_30S:
    case ST_SECOND_BURST:
      line2 = "Detecting...";
      break;
    case ST_WAIT_RESPONSE:
    case ST_RETRY_BURST:
    case ST_WAIT_RETRY:
      line2 = "Verifying...";
      break;
    case ST_VERIFIED_PARKED: {
      unsigned long elapsedSec = (millis() - gStateEnteredMs) / 1000;
      unsigned long h = elapsedSec / 3600;
      unsigned long m = (elapsedSec % 3600) / 60;
      unsigned long s = elapsedSec % 60;
      char tBuf[17];
      if (h > 0) snprintf(tBuf, sizeof(tBuf), "Parked %lu:%02lu:%02lu", h, m, s);
      else       snprintf(tBuf, sizeof(tBuf), "Parked %02lu:%02lu", m, s);
      line2 = String(tBuf);
      break;
    }
    default:
      if      (currentSlotStatus == "parked") {
        unsigned long elapsedSec = (millis() - gStateEnteredMs) / 1000;
        unsigned long h = elapsedSec / 3600;
        unsigned long m = (elapsedSec % 3600) / 60;
        unsigned long s = elapsedSec % 60;
        char tBuf[17];
        if (h > 0) snprintf(tBuf, sizeof(tBuf), "Parked %lu:%02lu:%02lu", h, m, s);
        else       snprintf(tBuf, sizeof(tBuf), "Parked %02lu:%02lu", m, s);
        line2 = String(tBuf);
      }
      else if (currentSlotStatus == "unauthorized")  line2 = "UNAUTHORIZED!";
      else if (currentBookingStatus == "reserved")   line2 = "RESERVED";
      else                                           line2 = "Status: OPEN";
      break;
    }
  }

  // Pad to 16 chars to overwrite any stale characters
  while (line1.length() < 16) line1 += ' ';
  while (line2.length() < 16) line2 += ' ';

  // Only redraw if text actually changed — prevents LCD flicker
  if (line1 != lastLcdLine1 || line2 != lastLcdLine2) {
    // FIX 1: No Wire.begin() call here anymore.
    //        Bus is already initialized and stays stable for the full runtime.
    lcd.setCursor(0, 0);
    lcd.print(line1);
    lcd.setCursor(0, 1);
    lcd.print(line2);
    lastLcdLine1 = line1;
    lastLcdLine2 = line2;
  }
}

int readDistanceMM() {
  if (!laserReady) return -1;
  VL53L0X_RangingMeasurementData_t measure;
  lox.rangingTest(&measure, false);
  return (measure.RangeStatus != 4) ? measure.RangeMilliMeter : 9999;
}

void connectWiFi() {
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  WiFi.setSleep(false);  // full power always — modem sleep causes SSL failures with 33KB heap
  Serial.print("WiFi connecting");
  uint32_t startMs = millis();
  while (WiFi.status() != WL_CONNECTED) {
    delay(200);
    Serial.print(".");
    yield();
    if (millis() - startMs > 20000) ESP.restart();
  }
  Serial.println("\nWiFi connected: " + WiFi.localIP().toString());
}

String pollSlotStatus(unsigned long nowMs) {
  if (nowMs - gLastSlotPollMs < SLOT_POLL_MS) return currentSlotStatus;
  gLastSlotPollMs = nowMs;
  if (!Firebase.ready()) return currentSlotStatus;

  String docPath = "parking_slots/" + String(SLOT_ID);
  if (!Firebase.Firestore.getDocument(&fbdoStream, FIRESTORE_PROJECT, "",
                                      docPath.c_str())) {       
    Serial.println("Firestore read fail: " + fbdoStream.errorReason());
    return currentSlotStatus;
  }

  FirebaseJson payload;
  payload.setJsonData(fbdoStream.payload());
  FirebaseJsonData data;

  if (payload.get(data, "fields/booking/mapValue/fields/status/stringValue") && data.success) {
    String newBooking = data.to<String>();
    newBooking.toLowerCase();

    // ── Normalize booking status for cancellation ──
    // When a user cancels a booking, the app may write "cancelled" OR "available".
    // We normalize both to "available" so the rest of the logic treats them the same.
    // Without this, "cancelled" would not match the "available" check in the Admin Reset
    // detection block, leaving the ESP stuck in a non-MONITORING state forever.
    if (newBooking == "cancelled" || newBooking == "canceled") {
      Serial.println("[POLL] Booking cancelled — normalizing to 'available'");
      newBooking = "available";   // treat cancelled == available for all downstream logic
    }

    if (newBooking != currentBookingStatus) {
      Serial.printf("[POLL] booking/status: '%s' -> '%s'\n",
                    currentBookingStatus.c_str(), newBooking.c_str());
      currentBookingStatus = newBooking;

      // ── Force LED intent refresh on ANY booking change ──
      // applyLedIntent() has a guard: "if (intent == gLedIntent) return".
      // When a booking is cancelled (reserved→available), the derived status
      // goes from "booked" to "empty". Both would call applyLedIntent(BLUE_SOLID).
      // If the LED was ALREADY blue from before the booking was made, gLedIntent
      // is already BLUE_SOLID, so applyLedIntent() returns without doing anything —
      // the LED stays whatever color it was, looking like the cancellation was ignored.
      // Fix: reset gLedIntent to UNKNOWN when booking changes, forcing a full refresh.
      Serial.println("[POLL] Booking changed — forcing LED intent refresh");
      gLedIntent = LED_INTENT_UNKNOWN;  // invalidate cached intent → applyLedIntent will re-apply

      if (gState == ST_MONITORING) updateLedForMonitoring();
    }
  }

  if (payload.get(data, "fields/esp_led_mode/stringValue") && data.success) {
    String newMode = data.to<String>();
    newMode.toLowerCase();
    if (newMode != currentEspLedMode) {
      Serial.printf("[POLL] esp_led_mode: '%s' -> '%s'\n",
                    currentEspLedMode.c_str(), newMode.c_str());
      currentEspLedMode = newMode;
    }
  }

  if (payload.get(data, "fields/hardware/mapValue/fields/verification_state/stringValue") && data.success) {
    String newVerify = data.to<String>();
    newVerify.toLowerCase();
    if (newVerify != currentVerificationState) {
      Serial.printf("[POLL] verification_state: '%s' -> '%s'\n",
                    currentVerificationState.c_str(), newVerify.c_str());
      currentVerificationState = newVerify;
    }
  }

  String hwLed = "";
  if (payload.get(data, "fields/hardware/mapValue/fields/led_mode/stringValue") && data.success) {
    hwLed = data.to<String>();
    hwLed.toLowerCase();
  }

  String derived;
  if (currentEspLedMode == "verified" || currentVerificationState == "verified" ||
      hwLed == "verified" || currentBookingStatus == "occupied")
    derived = "parked";
  else if (currentEspLedMode == "mismatch" || currentVerificationState == "failed" ||
           hwLed == "mismatch")
    derived = "unauthorized";
  else if (currentBookingStatus == "reserved" || currentBookingStatus == "occupied")
    derived = "booked";
  else
    derived = "empty";

  if (derived != currentSlotStatus) {
    Serial.printf("[POLL] Derived status: '%s' -> '%s'\n",
                  currentSlotStatus.c_str(), derived.c_str());
    currentSlotStatus = derived;
  }

  // ── BOOKING CANCELLATION / ADMIN RESET DETECTION ──
  // Triggers when the slot is fully reset from the app side:
  //   • User cancels booking  → booking/status goes to "available" (normalized above)
  //   • Admin hits Reset Slot → esp_led_mode/verification_state go to "idle"
  // In BOTH cases, if the ESP is stuck in a non-MONITORING state, we force it back.
  //
  // Condition breakdown:
  //   gState != ST_MONITORING         → ESP is currently in a busy state (not just idling)
  //   currentEspLedMode == "idle"     → server says no active capture session
  //   currentVerificationState == "idle" → server says no pending verification
  //   hwLed == "idle" || hwLed == "" → hardware LED field is cleared
  //   currentBookingStatus == "available" → booking cancelled or never made
  //   derived == "empty"              → derived status is now empty (consistent)
  //
  // We also trigger if we're IN monitoring but the LED is wrong (e.g., stuck orange
  // after a cancellation while in MONITORING). The gLedIntent reset handles that.
  bool slotFullyReset = (
      currentEspLedMode        == "idle" &&
      currentVerificationState == "idle" &&
      (hwLed == "idle" || hwLed == "") &&
      currentBookingStatus     == "available" &&
      derived                  == "empty"
  );

  if (slotFullyReset) {
    if (gState != ST_MONITORING) {
      // ESP is mid-capture or mid-verification — force back to idle
      Serial.println("[POLL] *** SLOT RESET DETECTED — forcing back to MONITORING ***");
      gGoneStreak   = 0;
      gVacantStreak = 0;
      changeState(ST_MONITORING);  // also resets gLedIntent inside changeState()
    }
    // Whether we were in MONITORING or not, always force a full LED refresh.
    // This catches the case where we were already in MONITORING but the LED
    // was still showing orange (reserved) after a cancellation.
    Serial.println("[POLL] Slot reset — refreshing LED to BLUE (available)");
    gLedIntent = LED_INTENT_UNKNOWN;   // bust the cache
    currentLcdMessage = "";            // clear any stale LCD message
    updateLedForMonitoring();          // immediately apply the correct color
  }

  if (payload.get(data, "fields/esp_capture_enabled/booleanValue") && data.success)
    gCaptureEnabled = data.boolValue;
  else
    gCaptureEnabled = true;

  if (payload.get(data, "fields/lcd_message/stringValue") && data.success) {
    String newMsg = data.to<String>();
    if (newMsg != currentLcdMessage) {
      Serial.println("[POLL] lcd_message: '" + newMsg + "'");
      currentLcdMessage = newMsg;
      // Start the auto-expire timer for non-empty custom messages
      gLcdMsgReceivedMs = (newMsg.length() > 0) ? millis() : 0;
    }
  } else {
    currentLcdMessage = "";
    gLcdMsgReceivedMs = 0;
  }

  return currentSlotStatus;
}

String buildPath(uint32_t seq) {
  char buf[96];
  snprintf(buf, sizeof(buf), "parking_images/%s/%06lu_%s.jpg", SLOT_ID,
           (unsigned long)seq, LOC_CODE);
  return String(buf);
}

void writeFirestoreLog(uint32_t seq, const String &path, const String &url, int distMM) {
  FirebaseJson json;
  json.set("fields/device_id/stringValue",  SLOT_ID);
  json.set("fields/slot_id/stringValue",    SLOT_ID);
  json.set("fields/loc_code/stringValue",   LOC_CODE);
  json.set("fields/seq_index/integerValue", String((int)seq));
  json.set("fields/image_path/stringValue", path);
  json.set("fields/image_url/stringValue",  url);
  json.set("fields/status/stringValue",     "detected");
  json.set("fields/distance_mm/integerValue", String(distMM));
  if (!Firebase.Firestore.createDocument(&fbdo, FIRESTORE_PROJECT, "",
                                         "parking_logs", json.raw()))
    Serial.println("Log FAIL: " + fbdo.errorReason());
}

bool captureOnePhoto(int distMM) {
  if (!Firebase.ready()) { Serial.println("Firebase not ready"); return false; }
  camera_fb_t *fb = esp_camera_fb_get();
  if (!fb) { Serial.println("Capture failed"); return false; }
  Serial.printf("Captured: %d bytes (%dx%d)\n", fb->len, fb->width, fb->height);

  uint32_t seq  = nextSeq();
  String path   = buildPath(seq);
  bool ok       = false;

  if (Firebase.Storage.upload(&fbdo, STORAGE_BUCKET_ID, fb->buf, fb->len,
                              path.c_str(), "image/jpeg")) {
    String url = fbdo.downloadURL();
    Serial.println("Upload OK -> " + url);
    // Reset SSL connection before Firestore write — Storage upload leaves
    // the socket in a dirty state that causes "payload read timed out"
    fbdo.clear();
    fbdo.stopWiFiClient();
    writeFirestoreLog(seq, path, url, distMM);
    ok = true;
  } else {
    Serial.println("Upload FAIL: " + fbdo.errorReason());
  }
  esp_camera_fb_return(fb);
  return ok;
}

int captureNPhotos(int n, int distMM) {
  int success = 0;
  for (int i = 0; i < n; i++) {
    // Guard: skip if free heap is too low for a new SSL session (~40-50 KB each)
    uint32_t freeHeap = ESP.getFreeHeap();
    Serial.printf("Burst photo %d/%d  (free heap: %u bytes)\n", i + 1, n, freeHeap);
    if (freeHeap < 25000) {
      Serial.println("WARNING: heap too low for SSL — skipping this shot");
      continue;
    }

    if (captureOnePhoto(distMM)) success++;

    // Force-close the ENTIRE TCP + SSL connection.
    // fbdo.clear() alone only clears stored data — the socket stays half-open.
    // stopWiFiClient() kills the keep-alive SSL connection so the next
    // upload creates a fresh connection instead of writing to a dead socket.
    fbdo.clear();
    fbdo.stopWiFiClient();

    if (i < n - 1) delay(500);   // brief pause before fresh SSL handshake
  }
  Serial.printf("Burst complete: %d/%d successful\n", success, n);
  return success;
}

bool vehiclePresent() {
  int d = readDistanceMM();
  if (d < 0)    return true;
  if (d >= 8000) return false;
  return d <= CLEAR_DISTANCE_MM;
}

bool bayEmpty() {
  int d = readDistanceMM();
  if (d < 0)    return false;
  if (d >= 8000) return true;
  return d > CLEAR_DISTANCE_MM;
}

bool patchBayVacant(int lastDist) {
  if (!Firebase.ready()) return false;
  String rel = "parking_slots/" + String(SLOT_ID);
  FirebaseJson content;
  content.set("fields/esp_led_mode/stringValue",        "idle");
  content.set("fields/esp_capture_enabled/booleanValue", true);
  content.set("fields/lcd_message/stringValue",         "");
  content.set("fields/esp_trigger_id/integerValue",     String(millis()));
  // CRITICAL: also reset the nested hardware fields so the next booking cycle
  // doesn't see stale "verified"/"mismatch" and immediately derive "parked"
  content.set("fields/hardware/mapValue/fields/verification_state/stringValue", "idle");
  content.set("fields/hardware/mapValue/fields/led_mode/stringValue",           "idle");

  if (Firebase.Firestore.patchDocument(
          &fbdo, FIRESTORE_PROJECT, "", rel.c_str(), content.raw(),
          "esp_led_mode,esp_capture_enabled,lcd_message,esp_trigger_id,hardware.verification_state,hardware.led_mode")) {
    Serial.println("Firestore: bay vacant signal sent");
    currentEspLedMode          = "idle";
    currentVerificationState   = "idle";   // MUST reset — was staying "verified"!
    currentBookingStatus       = "available";
    currentSlotStatus          = "empty";
    gLedIntent                 = LED_INTENT_UNKNOWN; // force LED refresh
    return true;
  } else {
    Serial.println("Firestore patch fail: " + fbdo.errorReason());
    return false;
  }
}

void initSlotDocument() {
  if (!Firebase.ready()) { Serial.println("Firebase not ready — skipping slot init"); return; }
  String docPath = "parking_slots/" + String(SLOT_ID);

  // If the document already exists, we're done — no need to patch every boot.
  if (Firebase.Firestore.getDocument(&fbdo, FIRESTORE_PROJECT, "", docPath.c_str())) {
    Serial.println("Slot document OK");
    return;
  }

  // Document doesn't exist yet — create it with defaults.
  Serial.println("Slot document not found — creating...");
  FirebaseJson content;
  content.set("fields/status/stringValue",    "empty");
  content.set("fields/slot_id/stringValue",   SLOT_ID);
  content.set("fields/loc_code/stringValue",  LOC_CODE);
  content.set("fields/esp_capture_enabled/booleanValue", true);
  content.set("fields/hardware/mapValue/fields/bay_occupied/booleanValue", false);
  content.set("fields/hardware/mapValue/fields/tof_bay_state/stringValue", "empty");
  content.set("fields/hardware/mapValue/fields/last_tof_mm/integerValue",  "0");

  if (Firebase.Firestore.patchDocument(&fbdo, FIRESTORE_PROJECT, "", docPath.c_str(),
                                       content.raw(),
                                       "status,slot_id,loc_code,esp_capture_enabled,hardware"))
    Serial.println("Slot document created!");
  else
    Serial.println("Slot document create FAILED: " + fbdo.errorReason());
}

// ── Setup ──
void setup() {
  Serial.begin(115200);
  Serial.println("\n=== ESP32-S3 Smart Park Node (State Machine v2) ===");
  Serial.printf("SLOT_ID=%s LOC_CODE=%s\n", SLOT_ID, LOC_CODE);

  initLEDs();
  pinMode(LDR_PIN, INPUT);      // LDR DO pin — digital input, no internal pull-up
                                 // The LM393 module has its own pull-up on the DO line
  pinMode(BUZZER_PIN, OUTPUT);  // Buzzer — digital output, driven HIGH or LOW by tickBuzzer()
  digitalWrite(BUZZER_PIN, BUZZER_QUIET_LEVEL); // Start silent using the correct polarity level

  // ONE Wire.begin() for the entire bus — both LCD and VL53L0X share it
  Wire.begin(VL53L0X_SDA_PIN, VL53L0X_SCL_PIN);
  delay(100);

  initLaser();   // VL53L0X FIRST — let it do all its I2C firmware chatter
  delay(200);    // let bus fully settle after lox.begin()
  initLCD();     // LCD AFTER — now it gets a clean, quiet bus

  connectWiFi();  // radio fires up here, can corrupt LCD via power rail noise

  delay(200);     // let power rail settle after WiFi radio stabilizes   

  fbConfig.api_key                = API_KEY;
  auth.user.email                 = USER_EMAIL;
  auth.user.password              = USER_PASSWORD;
  fbConfig.token_status_callback  = tokenStatusCallback;
  fbConfig.timeout.serverResponse = 15 * 1000;  // 15s — give SSL handshake enough time on slow WiFi
  fbdoStream.setResponseSize(2048);

  while (WiFi.localIP().toString() == "0.0.0.0") { delay(100); yield(); }
  Firebase.begin(&fbConfig, &auth);
  Firebase.reconnectWiFi(true);
  Serial.println("Firebase init done");

  Serial.println("Waiting for Firebase auth token...");
  unsigned long authWait = millis();
  while (!Firebase.ready() && millis() - authWait < 10000) { delay(200); yield(); }
  Serial.println(Firebase.ready() ? "Firebase token ready!" : "WARNING: token not ready yet");

  // Camera init AFTER auth — the DMA/PSRAM buffers eat ~50 KB of internal heap.
  // By deferring, the SSL auth handshake gets max heap and succeeds on first try.
  initCamera();

  delay(300);
  initLCD();  // ← ADD THIS — final reinit after all power spikes are done

  changeState(ST_MONITORING);
  Serial.println("Setup complete — entering loop");

}
void loop() {
  unsigned long now     = millis();
  String status         = pollSlotStatus(now);
  unsigned long elapsed = now - gStateEnteredMs;

  // Lazy slot document init — runs once, doesn't block setup.
  // If it fails (SSL not ready yet), it silently retries on the next loop.
  if (!gSlotDocInitDone) {
    if (Firebase.ready()) {
      initSlotDocument();
      gSlotDocInitDone = true;
    }
  }

  updateLedFromLiveStatus(status);
  tickLedAnimation();
  tickBuzzer();       // non-blocking buzzer beep pattern
  updateLCD();

  // ── LDR Module: auto-control white ambient LEDs (0-4) ──
  // DO pin logic (LM393 comparator module, pot-adjustable threshold):
  //   HIGH = DARK  (output goes high when light falls below threshold)
  //   LOW  = BRIGHT (output goes low when light is above threshold)
  //
  // We use a debounce counter: the reading must be the same for
  // LDR_DEBOUNCE_COUNT consecutive polls (= 300ms at 100ms interval)
  // before we change the LED state. This prevents a single noisy spike
  // from flickering the ambient LEDs on and off.
  if (now - gLastLdrPollMs >= LDR_POLL_MS) {
    gLastLdrPollMs = now;

    // Read the DO pin. HIGH means dark (light below the pot threshold).
    // If your LEDs react backwards (on in bright, off in dark), change
    // == HIGH  to  == LOW  on the next line:
    bool readingDark = (digitalRead(LDR_PIN) == HIGH);

    if (readingDark) {
      gLdrDarkCount++;                // increment dark counter
      gLdrBrightCount = 0;           // reset opposite counter
    } else {
      gLdrBrightCount++;             // increment bright counter
      gLdrDarkCount = 0;             // reset opposite counter
    }

    // Only act once we've seen LDR_DEBOUNCE_COUNT same readings in a row.
    // This ensures we don't react to a 1-loop glitch spike.
    if (gWhiteLEDsOn && gLdrBrightCount >= LDR_DEBOUNCE_COUNT) {
      // Confirmed bright → turn OFF ambient white LEDs to save power
      gWhiteLEDsOn   = false;
      gLdrBrightCount = 0;  // reset so we don't keep re-applying
      Serial.println("[LDR] Bright confirmed — ambient LEDs OFF");
      for (int i = 0; i < STATUS_LED_START; i++)
        strip.setPixelColor(i, 0);   // pixel 0-4 off
      strip.show();
    } else if (!gWhiteLEDsOn && gLdrDarkCount >= LDR_DEBOUNCE_COUNT) {
      // Confirmed dark → turn ON ambient white LEDs for illumination
      gWhiteLEDsOn  = true;
      gLdrDarkCount = 0;   // reset so we don't keep re-applying
      Serial.println("[LDR] Dark confirmed — ambient LEDs ON");
      for (int i = 0; i < STATUS_LED_START; i++)
        strip.setPixelColor(i, COLOR_WHITE);  // pixel 0-4 bright white
      strip.show();
    }
  }

  // Periodic LCD recovery — re-init every 60s to recover from I2C bus glitches.
  // The I2C bus is shared with VL53L0X and can get stuck, causing the LCD to go blank.
  if (now - gLastLcdReinitMs > LCD_REINIT_INTERVAL_MS) {
    gLastLcdReinitMs = now;
    lcdBusReady = false;        // block writes during reinit
    lastLcdLine1 = "";
    lastLcdLine2 = "";
    lcd.init();
    delay(50);
    lcd.backlight();
    lcdBusReady = true;         // re-enable writes
  }

  // Auto-expire stale custom LCD messages after 30 seconds.
  // Prevents old booking messages from persisting across sessions.
  if (currentLcdMessage.length() > 0 && gLcdMsgReceivedMs > 0 &&
      now - gLcdMsgReceivedMs > LCD_MSG_AUTO_EXPIRE_MS) {
    Serial.println("[LCD] Auto-expiring stale custom message");
    currentLcdMessage = "";
    gLcdMsgReceivedMs = 0;
    // Clear the stale message in Firestore so it doesn't come back on next poll
    if (Firebase.ready()) {
      FirebaseJson clr;
      clr.set("fields/lcd_message/stringValue", "");
      Firebase.Firestore.patchDocument(&fbdo, FIRESTORE_PROJECT, "",
        ("parking_slots/" + String(SLOT_ID)).c_str(), clr.raw(), "lcd_message");
    }
  }

  switch (gState) {

  case ST_MONITORING: {
    if (status == "parked" || status == "unauthorized") {
      if (bayEmpty()) {
        Serial.println("Ghost session detected — bay empty, killing server state...");
        patchBayVacant(readDistanceMM());
      }
    }
    if (!gCaptureEnabled) break;
    int d = readDistanceMM();
    if (d >= 0 && d <= DETECTION_DISTANCE_MM) {
      Serial.printf("*** VEHICLE DETECTED at %d mm ***\n", d);
      gLastTriggerDist = d;
      changeState(ST_FIRST_BURST);
    }
    break;
  }

  case ST_FIRST_BURST: {
    Serial.println("=== FIRST BURST: capturing 2 photos ===");
    captureNPhotos(BURST_SIZE, gLastTriggerDist);
    changeState(ST_WAIT_30S);
    break;
  }

  case ST_WAIT_30S: {
    if (elapsed >= WAIT_30S_MS) {
      gGoneStreak = 0;
      changeState(ST_SECOND_BURST);
    } else {
      if (!vehiclePresent()) {
        gGoneStreak++;
        Serial.printf("Gone streak: %d/%d\n", gGoneStreak, GONE_STREAK_THRESHOLD);
        if (gGoneStreak >= GONE_STREAK_THRESHOLD) {
          Serial.println("Vehicle gone during 30s wait — aborting");
          gGoneStreak = 0;
          patchBayVacant(readDistanceMM());
          changeState(ST_MONITORING);
        }
      } else {
        gGoneStreak = 0;
        if ((elapsed / 1000) % 5 == 0 && (elapsed % 1000) < SENSOR_POLL_MS)
          Serial.printf("Waiting... %lus / 30s\n", elapsed / 1000);
      }
    }
    break;
  }

  case ST_SECOND_BURST: {
    Serial.println("=== SECOND BURST: capturing 2 photos ===");
    gLastTriggerDist = readDistanceMM();
    captureNPhotos(BURST_SIZE, gLastTriggerDist);
    changeState(ST_WAIT_RESPONSE);
    break;
  }

  case ST_WAIT_RESPONSE: {
    if (status == "parked") {
      Serial.println(">>> VERIFIED: correct vehicle <<<");
      changeState(ST_VERIFIED_PARKED);
    } else if (status == "unauthorized") {
      Serial.println(">>> MISMATCH: unidentified vehicle <<<");
      changeState(ST_RETRY_BURST);
    } else if (elapsed >= WAIT_RESPONSE_TIMEOUT) {
      Serial.println("Response timeout (2 min) — marking unverified RED");
      changeState(ST_VERIFIED_PARKED);
      setLedBlink(COLOR_RED, 150);
    } else {
      if (!vehiclePresent()) {
        Serial.println("Vehicle left while waiting for response");
        patchBayVacant(readDistanceMM());
        changeState(ST_MONITORING);
      }
    }
    break;
  }

  case ST_VERIFIED_PARKED: {
    if (bayEmpty()) {
      gVacantStreak++;
      Serial.printf("Bay empty streak: %d/%d\n", gVacantStreak, BAY_VACANT_STREAK);
      if (gVacantStreak >= BAY_VACANT_STREAK) {
        Serial.println(">>> VEHICLE DEPARTED after verification <<<");
        int lastDist = readDistanceMM();
        if (patchBayVacant(lastDist)) {
          changeState(ST_MONITORING);
        } else {
          Serial.println("Patch failed! Will retry...");
        }
      }
    } else {
      gVacantStreak = 0;
    }
    break;
  }

  case ST_RETRY_BURST: {
    Serial.println("=== RETRY BURST: capturing 2 verification photos ===");
    gLastTriggerDist = readDistanceMM();
    captureNPhotos(BURST_SIZE, gLastTriggerDist);
    changeState(ST_WAIT_RETRY);
    break;
  }

  case ST_WAIT_RETRY: {
    if (status == "parked") {
      Serial.println(">>> RETRY VERIFIED: vehicle confirmed <<<");
      changeState(ST_VERIFIED_PARKED);
    } else if (!vehiclePresent()) {
      Serial.println("Vehicle left during retry wait");
      patchBayVacant(readDistanceMM());  // full Firestore + local cleanup
      changeState(ST_MONITORING);
    } else if (elapsed >= WAIT_RETRY_TIMEOUT) {
      Serial.println("Retry timeout — vehicle still present, continuing red blink");
      gStateEnteredMs = now;
      setLedBlink(COLOR_RED, 150);
    }
    break;
  }
  }

  delay(SENSOR_POLL_MS);
}