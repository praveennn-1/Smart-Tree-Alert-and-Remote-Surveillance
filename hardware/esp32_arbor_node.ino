/*
 * ARBOR-KK Field Edge Node Sketch Outline (ESP32-CAM + Sensors)
 * Target: Padmanabhapuram Sub-Collectorate Telemetry Network
 *
 * Sensors:
 *  - Acoustic Microphone (I2S INMP441 or analog envelope + FFT chainsaw detector)
 *  - Vibration Sensor (SW-420 / ADXL345 RMS)
 *  - PIR Motion (GPIO 13)
 *  - Night-Vision Camera (OV2640 / IR LED)
 *
 * Note: Sync NTP UTC clock first so X-Device-Timestamp stays inside the 60s replay window.
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <time.h>
#include "mbedtls/md.h"
#include "esp_camera.h"

const char* WIFI_SSID     = "YOUR_WIFI_SSID";
const char* WIFI_PASS     = "YOUR_WIFI_PASS";
const char* SERVER_BASE   = "https://your-arbor-kk-server.example/api";
const char* DEVICE_ID     = "D001";
const char* DEVICE_SECRET = "REPLACE_WITH_PROVISIONED_KEY";

const float FIXED_LAT = 8.2508;
const float FIXED_LNG = 77.3267;

String computeHmacHex(const String& message, const char* secret) {
  byte hmacResult[32];
  mbedtls_md_context_t ctx;
  mbedtls_md_init(&ctx);
  mbedtls_md_setup(&ctx, mbedtls_md_info_from_type(MBEDTLS_MD_SHA256), 1);
  mbedtls_md_hmac_starts(&ctx, (const unsigned char*)secret, strlen(secret));
  mbedtls_md_hmac_update(&ctx, (const unsigned char*)message.c_str(), message.length());
  mbedtls_md_hmac_finish(&ctx, hmacResult);
  mbedtls_md_free(&ctx);

  String hex = "";
  for (int i = 0; i < 32; i++) {
    char buf[3];
    sprintf(buf, "%02x", hmacResult[i]);
    hex += buf;
  }
  return hex;
}

String getIsoUtcNow() {
  struct tm timeinfo;
  getLocalTime(&timeinfo);
  char buf[30];
  strftime(buf, sizeof(buf), "%Y-%m-%dT%H:%M:%SZ", &timeinfo);
  return String(buf);
}

void setup() {
  Serial.begin(115200);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) delay(500);
  configTime(0, 0, "pool.ntp.org"); // UTC time for ISO-8601 + 60s replay window
  // Initialize esp_camera & PIR GPIO here
}

void loop() {
  // 1. Read acoustic dB + FFT pattern, vibration RMS, PIR pin
  float soundDb = 95.0;              // replace with ADC/I2S reading
  const char* pattern = "chainsaw";  // acoustic classifier output
  float vibration = 0.82;
  bool motion = digitalRead(13) == HIGH;

  if (vibration > 0.45 && (motion || soundDb > 68.0)) {
    String ts = getIsoUtcNow();
    String body = String("{\"deviceId\":\"") + DEVICE_ID +
      "\",\"eventTime\":\"" + ts +
      "\",\"sensors\":{\"soundDb\":" + String(soundDb, 1) +
      ",\"soundPattern\":\"" + pattern +
      "\",\"vibrationLevel\":" + String(vibration, 2) +
      ",\"motionDetected\":" + (motion ? "true" : "false") +
      "},\"confidence\":0.91,\"location\":{\"lat\":" + String(FIXED_LAT, 4) +
      ",\"lng\":" + String(FIXED_LNG, 4) + "},\"cameraTriggered\":true}";

    String sig = computeHmacHex(ts + "." + body, DEVICE_SECRET);

    HTTPClient http;
    http.begin(String(SERVER_BASE) + "/device/event");
    http.addHeader("Content-Type", "application/json");
    http.addHeader("X-Device-Id", DEVICE_ID);
    http.addHeader("X-Device-Timestamp", ts);
    http.addHeader("X-Device-Signature", sig);
    int code = http.POST(body);
    String resp = http.getString();
    http.end();

    // 2. Parse eventId from resp, capture camera_fb_t* fb = esp_camera_fb_get(),
    //    compute HMAC of (ts + "." + DEVICE_ID + ":" + eventId), and POST multipart to /device/evidence.
    Serial.printf("Event posted (%d): %s\n", code, resp.c_str());
    delay(10000);
  }

  delay(1000);
}
