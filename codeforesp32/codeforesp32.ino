#include <SPI.h>
#include <MFRC522.h>
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <WiFi.h>
#include <WiFiManager.h>
#include <HTTPClient.h>
#include <HardwareSerial.h>
#include <Adafruit_Fingerprint.h>

// ---------------- CONFIG ----------------
const char* DEVICE_API_KEY = "2da6e00c1202c0a2e6befc95d1c268020430dfa39b39fa745006eaa40273b04d";
const char* deviceID = "ESP32_01";
char serverURL[256] = "https://attendance-backend-production-cf00.up.railway.app/api/attendance";

// ---------------- RFID ----------------
#define SS_PIN 5
#define RST_PIN 4
MFRC522 rfid(SS_PIN, RST_PIN);

// ---------------- LCD ----------------
LiquidCrystal_I2C lcd(0x27, 16, 2);

// ---------------- WIFI ----------------
const char* WIFI_SSID     = "thaakur";
const char* WIFI_PASSWORD = "23456789";
WiFiManager wm;

// ---------------- Fingerprint ----------------
HardwareSerial mySerial(2);
Adafruit_Fingerprint finger = Adafruit_Fingerprint(&mySerial);
bool fingerprintOK = false;

// ---------------- Buffers ----------------
char uidBuffer[32];
char payload[256];

// ---------------- Timing ----------------
unsigned long lastRFID = 0;
unsigned long lastFinger = 0;
const int cooldown = 3000;
char lastMethodUsed[16] = "RFID";  // Track which method was used for enrollment prompts
unsigned long lastWiFiCheck = 0;
const unsigned long wifiCheckInterval = 30000;  // Check WiFi every 30 seconds instead of 5

// ---------------- SETUP ----------------
void setup()
{
  Serial.begin(115200);

  // LCD
  Wire.begin(21, 22);
  lcd.init();
  lcd.backlight();
  lcd.print("Starting...");

  // WiFi
  connectWiFi();

  // RFID
  SPI.begin();
  rfid.PCD_Init();

  // Fingerprint
  mySerial.begin(57600, SERIAL_8N1, 16, 17);
  finger.begin(57600);

  if (finger.verifyPassword())
  {
    fingerprintOK = true;
  }

  lcd.clear();
  lcd.print("Ready");
  delay(1000);
}

// ---------------- LOOP ----------------
void loop()
{
  monitorWiFi();

  // RFID
  if (rfid.PICC_IsNewCardPresent() && rfid.PICC_ReadCardSerial())
  {
    if (millis() - lastRFID > cooldown)
    {
      lastRFID = millis();

      getUID(uidBuffer);

      lcd.clear();
      lcd.print("RFID:");
      lcd.setCursor(0, 1);
      lcd.print(uidBuffer);

      strncpy(lastMethodUsed, "RFID", sizeof(lastMethodUsed) - 1);
      lastMethodUsed[sizeof(lastMethodUsed) - 1] = '\0';
      
      sendAttendance(uidBuffer, "RFID");
    }

    rfid.PICC_HaltA();
  }

  // Fingerprint
  if (fingerprintOK && millis() - lastFinger > cooldown)
  {
    int id = getFingerprint();

    if (id > 0)
    {
      lastFinger = millis();

      snprintf(uidBuffer, sizeof(uidBuffer), "%d", id);

      lcd.clear();
      lcd.print("Finger ID:");
      lcd.setCursor(0, 1);
      lcd.print(uidBuffer);

      strncpy(lastMethodUsed, "FINGERPRINT", sizeof(lastMethodUsed) - 1);
      lastMethodUsed[sizeof(lastMethodUsed) - 1] = '\0';
      
      sendAttendance(uidBuffer, "FINGER");
    }
  }

  delay(50);
}

// ---------------- WIFI ----------------
void connectWiFi()
{
  WiFi.mode(WIFI_STA);
  WiFi.setSleep(false);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  lcd.clear();
  lcd.print("Connecting WiFi");

  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 40)
  {
    delay(500);
    attempts++;
  }

  if (WiFi.status() != WL_CONNECTED)
  {
    lcd.clear();
    lcd.print("WiFi Failed!");
    delay(2000);
    ESP.restart();
  }

  lcd.clear();
  lcd.print("WiFi OK");
  delay(1000);
}

void monitorWiFi()
{
  if (millis() - lastWiFiCheck > wifiCheckInterval)
  {
    lastWiFiCheck = millis();
    
    if (WiFi.status() != WL_CONNECTED)
    {
      Serial.println("WiFi disconnected, attempting to reconnect...");
      lcd.clear();
      lcd.print("WiFi Reconnecting");
      WiFi.reconnect();  // Simple reconnect, no aggressive disconnect
    }
  }
}

// ---------------- RFID ----------------
void getUID(char* buffer)
{
  buffer[0] = '\0';

  for (byte i = 0; i < rfid.uid.size; i++)
  {
    char temp[4];
    sprintf(temp, "%02X", rfid.uid.uidByte[i]);
    strcat(buffer, temp);
  }
}

// ---------------- Fingerprint ----------------
int getFingerprint()
{
  if (finger.getImage() != FINGERPRINT_OK) return -1;
  if (finger.image2Tz() != FINGERPRINT_OK) return -1;
  if (finger.fingerFastSearch() != FINGERPRINT_OK) return 0;

  return finger.fingerID;
}

// ---------------- HTTP ----------------
void sendAttendance(const char* uid, const char* method)
{
  if (WiFi.status() != WL_CONNECTED)
  {
    Serial.println("ERROR: WiFi not connected");
    lcd.clear();
    lcd.print("WiFi Error");
    delay(1000);
    return;
  }

  Serial.print("WiFi Status: ");
  Serial.println(WiFi.status());
  Serial.print("Server URL: ");
  Serial.println(serverURL);

  HTTPClient http;

  // Configure HTTP client with proper timeouts
  http.setConnectTimeout(10000);  // 10 second connection timeout
  http.setTimeout(10000);         // 10 second read timeout
  http.setReuse(false);           // Don't reuse connections

  // Begin connection
  if (!http.begin(serverURL))
  {
    Serial.println("ERROR: Failed to begin HTTP");
    lcd.clear();
    lcd.print("HTTP Init Err");
    delay(1000);
    return;
  }

  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-API-Key", DEVICE_API_KEY);

  snprintf(payload, sizeof(payload),
           "{\"uid\":\"%s\",\"method\":\"%s\",\"device_id\":\"%s\"}",
           uid, method, deviceID);

  Serial.println("Sending payload: ");
  Serial.println(payload);

  int code = http.POST((uint8_t*)payload, strlen(payload));
  
  Serial.print("HTTP Response Code: ");
  Serial.println(code);

  if (code > 0)
  {
    String response = http.getString();
    http.end();
    
    Serial.println("Response received:");
    Serial.println(response);
    
    // Parse status
    char status[32] = {0};
    if (parseJsonString(response.c_str(), "status", status, sizeof(status)))
    {
      if (strcmp(status, "new") == 0)
      {
        lcd.clear();
        lcd.print("Not Registered");
        delay(2000);
        lcd.clear();
        lcd.print("Ask Admin");
        delay(2000);
      }
      else if (strcmp(status, "known") == 0 || strcmp(status, "rejected") == 0)
      {
        // Check if fingerprint enrollment is needed
        char fpEnrolledStr[16] = {0};
        bool fpEnrolled = false;
        bool hasFpField = parseJsonString(response.c_str(), "fingerprint_enrolled", fpEnrolledStr, sizeof(fpEnrolledStr));
        if (hasFpField)
        {
          fpEnrolled = (strcmp(fpEnrolledStr, "true") == 0 || strcmp(fpEnrolledStr, "1") == 0);
        }

        // If RFID method and fingerprint not enrolled, start enrollment
        if (strcmp(lastMethodUsed, "RFID") == 0 && hasFpField && !fpEnrolled)
        {
          lcd.clear();
          lcd.print("Enroll Finger");
          delay(1000);
          lcd.clear();
          lcd.print("Place finger...");
          delay(1000);

          if (fingerprintOK)
          {
            int enrollId = enrollFingerprint();
            if (enrollId > 0)
            {
              lcd.clear();
              lcd.print("Success!");
              lcd.setCursor(0, 1);
              lcd.print("ID: ");
              lcd.print(enrollId);
              delay(1500);

              // Send fingerprint ID back to server to save association
              sendFingerprintEnrollment(uidBuffer, enrollId);
            }
            else
            {
              lcd.clear();
              lcd.print("Enroll Failed");
              delay(2000);
            }
          }
          else
          {
            lcd.clear();
            lcd.print("FP Sensor Error");
            delay(2000);
          }
        }
        else
        {
          // Normal message handling
          if (strcmp(status, "known") == 0)
          {
            char studentName[32] = {0};
            bool hasName = parseJsonString(response.c_str(), "name", studentName, sizeof(studentName));
            
            lcd.clear();
            if (hasName && strlen(studentName) > 0) {
              String greeting = "Hi, " + String(studentName);
              if (greeting.length() > 16) {
                greeting = greeting.substring(0, 16);
              }
              lcd.print(greeting);
              lcd.setCursor(0, 1);
              lcd.print("Attendance Done!");
            } else {
              lcd.print("Attendance Done!");
            }
            delay(2000);
          }
          else if (strcmp(status, "rejected") == 0)
          {
            char msg[32] = {0};
            parseJsonString(response.c_str(), "message", msg, sizeof(msg));
            
            lcd.clear();
            lcd.print("Rejected:");
            lcd.setCursor(0, 1);
            if (strlen(msg) > 0) {
              // Truncate to 16 chars for LCD
              if (strlen(msg) > 16) msg[16] = '\0';
              lcd.print(msg);
            } else {
              lcd.print("Not in class");
            }
            delay(2500);
          }
        }
      }
    }
    else
    {
      Serial.println("ERROR: Failed to parse JSON response");
      lcd.clear();
      lcd.print("Parse Error");
      delay(1000);
    }
  }
  else
  {
    Serial.print("ERROR: HTTP request failed with code: ");
    Serial.println(code);
    
    String errorMsg = http.errorToString(code);
    Serial.print("Error details: ");
    Serial.println(errorMsg);
    
    lcd.clear();
    lcd.print("HTTP Err:");
    lcd.setCursor(0, 1);
    lcd.print(code);
    delay(2000);
    http.end();
  }

  delay(500);

  lcd.clear();
  lcd.print("Ready");
  delay(500);
}

// Parse JSON string value
bool parseJsonString(const char* json, const char* key, char* value, size_t maxLen)
{
  if (!json || !key) return false;

  char searchKey[64];
  snprintf(searchKey, sizeof(searchKey), "\"%s\":", key);

  const char* pos = strstr(json, searchKey);
  if (!pos) return false;

  // Skip past the key
  pos += strlen(searchKey);

  // Skip whitespace
  while (*pos && (*pos == ' ' || *pos == '\n' || *pos == '\r' || *pos == '\t')) pos++;

  // Handle string values (quoted)
  if (*pos == '"')
  {
    pos++;  // Skip opening quote
    size_t i = 0;
    while (*pos && *pos != '"' && i < maxLen - 1)
    {
      value[i++] = *pos++;
    }
    value[i] = '\0';
    return true;
  }
  // Handle boolean/number values (unquoted)
  else if (*pos)
  {
    size_t i = 0;
    while (*pos && *pos != ',' && *pos != '}' && i < maxLen - 1)
    {
      value[i++] = *pos++;
    }
    value[i] = '\0';
    return true;
  }

  return false;
}

// Enroll new fingerprint (2-scan approach — sensor only has 2 character buffers)
int enrollFingerprint()
{
  // Find next available slot
  uint16_t id = 1;
  for (id = 1; id <= 127; id++)
  {
    if (finger.loadModel(id) != FINGERPRINT_OK)
    {
      break;  // Found empty slot
    }
  }

  if (id > 127)
  {
    Serial.println("No free slots");
    return -1;
  }

  Serial.print("Enrolling ID: ");
  Serial.println(id);

  // === SCAN 1 — into character buffer 1 ===
  lcd.clear();
  lcd.print("Scan 1/2");
  lcd.setCursor(0, 1);
  lcd.print("Place finger...");

  int attempts = 0;
  int p = -1;
  while (attempts < 20 && p != FINGERPRINT_OK)
  {
    p = finger.getImage();
    if (p == FINGERPRINT_OK) break;
    delay(300);
    attempts++;
  }
  if (p != FINGERPRINT_OK) return -1;

  p = finger.image2Tz(1);  // Store in buffer 1
  if (p != FINGERPRINT_OK) return -1;

  lcd.clear();
  lcd.print("Good!");
  lcd.setCursor(0, 1);
  lcd.print("Remove finger");
  delay(2000);

  // Wait for finger to be removed
  while (finger.getImage() != FINGERPRINT_NOFINGER)
  {
    delay(100);
  }

  // === SCAN 2 — into character buffer 2 ===
  lcd.clear();
  lcd.print("Scan 2/2");
  lcd.setCursor(0, 1);
  lcd.print("Place again...");

  attempts = 0;
  p = -1;
  while (attempts < 20 && p != FINGERPRINT_OK)
  {
    p = finger.getImage();
    if (p == FINGERPRINT_OK) break;
    delay(300);
    attempts++;
  }
  if (p != FINGERPRINT_OK) return -1;

  p = finger.image2Tz(2);  // Store in buffer 2
  if (p != FINGERPRINT_OK) return -1;

  // Create model from the two buffers
  p = finger.createModel();
  if (p != FINGERPRINT_OK)
  {
    Serial.println("Fingerprints did not match");
    lcd.clear();
    lcd.print("No Match!");
    delay(2000);
    return -1;
  }

  // Store model at the found slot
  p = finger.storeModel(id);
  if (p != FINGERPRINT_OK) return -1;

  Serial.print("Enrolled ID: ");
  Serial.println(id);
  return id;
}

// Send fingerprint enrollment back to server so it can save the association
void sendFingerprintEnrollment(const char* rfidUid, int fingerprintId)
{
  if (WiFi.status() != WL_CONNECTED)
  {
    Serial.println("ERROR: WiFi not connected, cannot send fingerprint enrollment");
    return;
  }

  HTTPClient http;
  http.setConnectTimeout(10000);
  http.setTimeout(10000);
  http.setReuse(false);

  // Build the enrollment URL (same base as attendance, different path)
  char enrollURL[256];
  // Extract base URL from serverURL (remove /api/attendance and add /api/device/fingerprint-enroll)
  String baseURL = String(serverURL);
  int apiIdx = baseURL.indexOf("/api/attendance");
  if (apiIdx > 0)
  {
    baseURL = baseURL.substring(0, apiIdx);
  }
  snprintf(enrollURL, sizeof(enrollURL), "%s/api/device/fingerprint-enroll", baseURL.c_str());

  Serial.print("Enrollment URL: ");
  Serial.println(enrollURL);

  if (!http.begin(enrollURL))
  {
    Serial.println("ERROR: Failed to begin HTTP for enrollment");
    return;
  }

  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-API-Key", DEVICE_API_KEY);

  char enrollPayload[256];
  snprintf(enrollPayload, sizeof(enrollPayload),
           "{\"rfid_uid\":\"%s\",\"fingerprint_id\":\"%d\",\"device_id\":\"%s\"}",
           rfidUid, fingerprintId, deviceID);

  Serial.print("Sending enrollment: ");
  Serial.println(enrollPayload);

  int code = http.POST((uint8_t*)enrollPayload, strlen(enrollPayload));

  Serial.print("Enrollment HTTP code: ");
  Serial.println(code);

  if (code > 0)
  {
    String response = http.getString();
    Serial.print("Enrollment response: ");
    Serial.println(response);

    lcd.clear();
    lcd.print("FP Saved!");
    delay(1500);
  }
  else
  {
    Serial.println("ERROR: Enrollment HTTP failed");
    lcd.clear();
    lcd.print("Save Failed");
    delay(1500);
  }

  http.end();
}