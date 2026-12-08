/**
 * AGNEE | SYMPHYSIS'26 Registration Backend
 * Timezone: Asia/Kolkata
 *
 * IMPORTANT:
 * - Deploy this Apps Script project as a Web App.
 * - Execute as: Me
 * - Who has access: Anyone
 * - Keep the admin dashboard URL private.
 */

const CONFIG = Object.freeze({
  editorEmail: "sportsclubvims@gmail.com",
  timezone: "Asia/Kolkata",
  sheetName: "SYMPHYSIS'26 Registrations",
  // Use the exact deployed /exec URL supplied for the live participant portal.
  webAppUrl: "https://script.google.com/macros/s/AKfycbx6-q9XZkt361UFXrWOgn0poxgioHWJifHJZtHhxrOdVVaMGczm0EOz9UwndJ1nfb3f/exec",
  sheetTabName: "Registrations",
  headers: [
    "BR Number", "Timestamp (IST)", "Name", "Batch",
    "Roll No.", "Email ID", "Contact No.", "Terms Accepted"
  ]
});

const PROP = Object.freeze({
  sheetId: "SHEET_ID",
  editorEmail: "EDITOR_EMAIL",
  adminToken: "ADMIN_TOKEN"
});

/**
 * Public registration page; private dashboard requires the secret admin token.
 */
function doGet(e) {
  const params = (e && e.parameter) ? e.parameter : {};
  const token = String(params.admin || "");

  if (token) {
    if (!isAdminToken_(token)) {
      return HtmlService.createHtmlOutput(
        "<h2>Access denied</h2><p>This dashboard link is invalid or has expired. Contact the event editor.</p>"
      ).setTitle("Access denied");
    }
    const page = HtmlService.createTemplateFromFile("Admin");
    page.adminToken = token;
    return page.evaluate()
      .setTitle("SYMPHYSIS'26 | Editor Dashboard")
      .addMetaTag("viewport", "width=device-width, initial-scale=1");
  }

  if (String(params.page || "").toLowerCase() === "sports") {
    return HtmlService.createHtmlOutputFromFile("Sports")
      .setTitle("Sports Registration | SYMPHYSIS'26")
      .addMetaTag("viewport", "width=device-width, initial-scale=1")
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }

  return HtmlService.createHtmlOutputFromFile("Index")
    .setTitle("Basic Registration for SYMPHYSIS'26")
    .addMetaTag("viewport", "width=device-width, initial-scale=1")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * Run once manually after deploying the Web App.
 * Creates/reuses the spreadsheet, grants editor access, installs the report
 * trigger, rotates the private dashboard token, and emails the new link.
 */
function setupSymphysis() {
  assertConfiguration_();
  assertDeploymentUrl_();

  const props = PropertiesService.getScriptProperties();
  let ss = getSpreadsheet_();

  if (!ss) {
    ss = SpreadsheetApp.create(CONFIG.sheetName);
    props.setProperty(PROP.sheetId, ss.getId());
    const sheet = ss.getSheets()[0];
    sheet.setName(CONFIG.sheetTabName);
    sheet.getRange(1, 1, 1, CONFIG.headers.length).setValues([CONFIG.headers]);
    sheet.setFrozenRows(1);
  } else {
    ensureHeaders_(ss.getSheetByName(CONFIG.sheetTabName) || ss.insertSheet(CONFIG.sheetTabName));
  }

  ss.addEditor(CONFIG.editorEmail);
  props.setProperty(PROP.editorEmail, CONFIG.editorEmail);

  // Replace old copies so only one nightly report trigger remains.
  ScriptApp.getProjectTriggers()
    .filter(trigger => trigger.getHandlerFunction() === "sendNightlyReport")
    .forEach(trigger => ScriptApp.deleteTrigger(trigger));

  ScriptApp.newTrigger("sendNightlyReport")
    .timeBased()
    .atHour(23)
    .nearMinute(59)
    .everyDays(1)
    .inTimezone(CONFIG.timezone)
    .create();

  return rotateAdminAccess_();
}

/**
 * Generates a fresh private dashboard token and emails the dashboard link.
 * Run this if the previous admin link was exposed or does not open.
 */
function refreshAdminAccess() {
  assertConfiguration_();
  assertDeploymentUrl_();
  if (!getSpreadsheet_()) {
    throw new Error("The registration spreadsheet is not set up yet. Run setupSymphysis() first.");
  }
  return rotateAdminAccess_();
}

function rotateAdminAccess_() {
  const props = PropertiesService.getScriptProperties();
  const token = Utilities.getUuid() + Utilities.getUuid();
  props.setProperty(PROP.adminToken, token);

  const dashboardUrl = CONFIG.webAppUrl + "?admin=" + encodeURIComponent(token);
  GmailApp.sendEmail(
    CONFIG.editorEmail,
    "SYMPHYSIS'26 | Private editor dashboard",
    "Your new private registration dashboard is ready:\n\n" +
      dashboardUrl +
      "\n\nKeep this link confidential. It provides access to participant information. " +
      "The previous dashboard token has been invalidated."
  );

  return "A new private dashboard link has been emailed to " + CONFIG.editorEmail +
    ". Spreadsheet: " + getSpreadsheet_().getUrl();
}

/**
 * Called by Index.html through google.script.run.
 */
function submitRegistration(data) {
  const clean = validateRegistration_(data);
  const lock = LockService.getScriptLock();

  lock.waitLock(20000);
  try {
    const ss = getSpreadsheet_();
    if (!ss) {
      throw new Error("Registration is not activated yet. Please contact the event organisers.");
    }
    const sheet = ss.getSheetByName(CONFIG.sheetTabName);
    if (!sheet) {
      throw new Error("Registration database is unavailable. Please contact the event organisers.");
    }

    // Enforce one basic registration per Roll No., email, and contact number.
    // This check runs while holding the script lock, before BR creation or row insertion.
    const duplicate = findBasicRegistrationDuplicate_(sheet, clean);
    if (duplicate) {
      throw new Error(duplicate + " A participant can have only one basic registration. If you need a correction, contact the organisers.");
    }

    const brNumber = createBrNumber_(sheet);
    const timestamp = Utilities.formatDate(new Date(), CONFIG.timezone, "dd-MMM-yyyy HH:mm:ss");
    sheet.appendRow([
      safeSheetValue_(brNumber),
      timestamp,
      safeSheetValue_(clean.name),
      safeSheetValue_(clean.batch),
      safeSheetValue_(clean.rollNo),
      safeSheetValue_(clean.email),
      safeSheetValue_(clean.contact),
      "Yes"
    ]);

    // The row is committed before sending. If mail delivery fails, retain the
    // registration and report the BR number so the participant is not asked
    // to submit repeatedly.
    let emailSent = true;
    let emailError = "";
    try {
      sendParticipantConfirmation_(clean, brNumber);
    } catch (err) {
      emailSent = false;
      emailError = String(err && err.message ? err.message : err);
      console.error("Confirmation email failed for " + brNumber + ": " + emailError);
    }

    return {
      success: true,
      brNumber: brNumber,
      email: clean.email,
      emailSent: emailSent,
      message: emailSent
        ? "Registration saved and confirmation email sent."
        : "Registration saved, but the confirmation email could not be sent. Please contact the organisers with your BR number."
    };
  } finally {
    lock.releaseLock();
  }
}

function sendParticipantConfirmation_(person, brNumber) {
  const subject = "Your SYMPHYSIS'26 Basic Registration | " + brNumber;
  const body =
    "Hi " + person.name + ",\n\n" +
    "You're All Set! Thanks For Being a Participant. Enjoy the Fest and be a good Sportsman.\n\n" +
    "BASIC REGISTRATION DETAILS\n" +
    "Name: " + person.name + "\n" +
    "Batch: " + person.batch + "\n" +
    "Roll No.: " + person.rollNo + "\n" +
    "E-mail ID: " + person.email + "\n" +
    "Contact No.: " + person.contact + "\n\n" +
    "Your Basic Registration Number (BR Number): " + brNumber + "\n\n" +
    "Keep this BR number safe. For sport-specific queries, contact the respective Sports Head below.\n\n" +
    "SPORTS HEADS & CONTACTS\n" +
    "VOLLEYBALL — Ayush Mathur: +91 81302 50006\n" +
    "FOOTBALL — Zaid Quadri: 9768865088\n" +
    "CARROM — Umar Fazal: 7418157986\n" +
    "MEDIA — Umar Fazal: 7418157986\n" +
    "KABADDI — Surya Krishnakumar: 7010425699; Anjali Kumari (contact number not provided)\n" +
    "CHESS — Vazir Quazi: 8010417142\n" +
    "KHO-KHO — Yugal Khandare: 9528482767; Priyanka Singh (contact number not provided)\n" +
    "BADMINTON — Harsh Raj: 9910732607; Vandita Shekhar (contact number not provided)\n" +
    "CRICKET — Pushpender Singh: 8287745568; Rajat Verma: 8299325628\n" +
    "TABLE TENNIS — Bhupender Singh: 8168601312\n" +
    "ATHLETICS — Mihir Dhawale: 7709929739\n" +
    "TUG OF WAR — Mohd. Umair Hashmi: 9520238386\n" +
    "E-SPORTS — Ram Chandra: 9949785017; Akash Alam: 8868852777\n\n" +
    "THROWBALL — Mukta Singh (contact number not provided)\n" +
    "Regards,\nAGNEE | SYMPHYSIS'26";

  GmailApp.sendEmail(person.email, subject, body, {
    name: "AGNEE | SYMPHYSIS'26",
    replyTo: CONFIG.editorEmail
  });
}

function validateRegistration_(data) {
  if (!data || typeof data !== "object") {
    throw new Error("Please complete the registration form.");
  }

  const person = {
    name: String(data.name || "").trim().replace(/\s+/g, " "),
    batch: String(data.batch || "").trim(),
    rollNo: String(data.rollNo || "").trim(),
    email: String(data.email || "").trim().toLowerCase(),
    contact: String(data.contact || "").replace(/[^0-9+]/g, "")
  };

  if (!person.name || person.name.length > 100) throw new Error("Enter a valid name.");
  if (!person.batch || person.batch.length > 30) throw new Error("Enter your batch.");
  if (!person.rollNo || person.rollNo.length > 40) throw new Error("Enter your roll number.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(person.email)) throw new Error("Enter a valid email address.");
  if (!/^\+?[0-9]{10,13}$/.test(person.contact)) throw new Error("Enter a valid contact number.");
  if (data.terms !== true) throw new Error("Please accept the Terms & Conditions.");

  return person;
}

/**
 * Finds an existing basic registration matching any unique participant identifier.
 * Roll numbers are case-insensitive; emails are lowercased; phone numbers are
 * compared by digits only so +91 / spaces / hyphens do not bypass the check.
 */
function findBasicRegistrationDuplicate_(sheet, person) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return "";

  const rows = sheet.getRange(2, 1, lastRow - 1, CONFIG.headers.length).getDisplayValues();
  const rollNo = String(person.rollNo || "").trim().toLowerCase();
  const email = String(person.email || "").trim().toLowerCase();
  const contact = String(person.contact || "").replace(/\\D/g, "");

  for (let i = 0; i < rows.length; i++) {
    const existingRoll = String(rows[i][4] || "").trim().toLowerCase();
    const existingEmail = String(rows[i][5] || "").trim().toLowerCase();
    const existingContact = String(rows[i][6] || "").replace(/\\D/g, "");

    if (rollNo && existingRoll && rollNo === existingRoll) {
      return "This Roll Number is already registered.";
    }
    if (email && existingEmail && email === existingEmail) {
      return "This email address is already registered.";
    }
    if (contact && existingContact && contact === existingContact) {
      return "This contact number is already registered.";
    }
  }
  return "";
}

function createBrNumber_(sheet) {
  let brNumber;
  do {
    brNumber = "SY26-BR-" + Utilities.getUuid().replace(/-/g, "").slice(0, 8).toUpperCase();
  } while (sheet.createTextFinder(brNumber).matchEntireCell(true).findNext());
  return brNumber;
}

/**
 * Nightly Excel workbook emailed to the editor. Google time triggers are
 * approximate and may run a few minutes before/after 23:59 IST.
 */
function sendNightlyReport() {
  const props = PropertiesService.getScriptProperties();
  const editor = props.getProperty(PROP.editorEmail) || CONFIG.editorEmail;
  const ss = getSpreadsheet_();
  if (!ss) throw new Error("Registration spreadsheet is not configured.");

  const date = Utilities.formatDate(new Date(), CONFIG.timezone, "dd-MMM-yyyy");
  const exportUrl = "https://docs.google.com/spreadsheets/d/" + ss.getId() + "/export?format=xlsx";
  const response = UrlFetchApp.fetch(exportUrl, {
    headers: { Authorization: "Bearer " + ScriptApp.getOAuthToken() },
    muteHttpExceptions: true
  });

  if (response.getResponseCode() !== 200) {
    throw new Error("Excel export failed with HTTP " + response.getResponseCode());
  }

  const workbook = response.getBlob().setName("SYMPHYSIS26-Registrations-" + date + ".xlsx");
  const token = props.getProperty(PROP.adminToken) || "";
  const dashboardUrl = CONFIG.webAppUrl + "?admin=" + encodeURIComponent(token);

  GmailApp.sendEmail(
    editor,
    "SYMPHYSIS'26 registrations | " + date,
    "Attached is the Excel workbook containing the registration register.\n\n" +
      "Private dashboard: " + dashboardUrl + "\n\n" +
      "The report is scheduled for approximately 11:59 PM IST. Google time triggers may vary by a few minutes.",
    { attachments: [workbook] }
  );
}

/**
 * Called by Admin.html. A valid private token is required on every request.
 */
function getEditorRegistrations(token) {
  if (!isAdminToken_(String(token || ""))) {
    throw new Error("Access denied. Open the latest private dashboard link emailed to the editor.");
  }

  const ss = getSpreadsheet_();
  if (!ss) throw new Error("Registration spreadsheet is not configured.");
  const sheet = ss.getSheetByName(CONFIG.sheetTabName);
  if (!sheet) throw new Error("Registration sheet is missing.");

  return {
    rows: sheet.getDataRange().getDisplayValues(),
    sheetUrl: ss.getUrl()
  };
}

function isAdminToken_(token) {
  const saved = PropertiesService.getScriptProperties().getProperty(PROP.adminToken);
  return Boolean(saved && token && constantTimeEquals_(saved, token));
}

function constantTimeEquals_(a, b) {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return result === 0;
}

function getSpreadsheet_() {
  const id = PropertiesService.getScriptProperties().getProperty(PROP.sheetId);
  if (!id) return null;
  return SpreadsheetApp.openById(id);
}

function ensureHeaders_(sheet) {
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, CONFIG.headers.length).setValues([CONFIG.headers]);
    sheet.setFrozenRows(1);
    return;
  }
  const existing = sheet.getRange(1, 1, 1, CONFIG.headers.length).getDisplayValues()[0];
  if (existing.join("|") !== CONFIG.headers.join("|")) {
    throw new Error("The existing registration sheet headers do not match the expected format. No data was changed.");
  }
  sheet.setFrozenRows(1);
}

function safeSheetValue_(value) {
  const text = String(value == null ? "" : value);
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function assertConfiguration_() {
  if (!CONFIG.editorEmail || CONFIG.editorEmail.indexOf("@") < 1) {
    throw new Error("Set a valid editor email in CONFIG.editorEmail.");
  }
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/.test(CONFIG.webAppUrl)) {
    throw new Error("CONFIG.webAppUrl must be the deployed Apps Script /exec URL.");
  }
}


/**
 * Prevents sending dashboard links to a different Apps Script deployment.
 * The project being edited must own the same /exec URL used by participants.
 */
function assertDeploymentUrl_() {
  const deployedUrl = ScriptApp.getService().getUrl();
  if (!deployedUrl || deployedUrl.replace(/\/$/, "") !== CONFIG.webAppUrl.replace(/\/$/, "")) {
    throw new Error(
      "Deployment mismatch. This Apps Script project is not serving the participant portal URL configured in CONFIG.webAppUrl. " +
      "Open the Apps Script project whose deployment URL is exactly: " + CONFIG.webAppUrl +
      ". Do not run setup until the deployment IDs match."
    );
  }
}


/* SPORTS REGISTRATION: independent tab; existing basic-registration rows are preserved. */
const SPORTS_CONFIG = Object.freeze({
  tabName: "Sports Registrations",
  headers: ["BR Number","Timestamp (IST)","Sport","Registration Type","Gender Category","Captain / Participant","Captain Roll No.","Captain Batch","Captain Contact","Captain Email","Team Players (JSON)","Approval Status","Event / Format"],
  individualSports: ["Athletics","Chess","Carrom","Table Tennis","Badminton","Fun Games"],
  teamSports: ["Kabaddi","Kho-Kho","Volleyball","Athletics Relay","Table Tennis","Badminton","Chess","Cricket","Football","Tug of War","Throwball","E-Sports – BGMI","Three-Legged Race"],
  individualEvents: {
    "Athletics": ["100m","200m","Shot Put","Long Jump","Javelin Throw","Discus Throw"],
    "Chess": ["Individual"],
    "Carrom": ["Individual"],
    "Table Tennis": ["Men's Singles","Women's Singles"],
    "Badminton": ["Men's Singles","Women's Singles"],
    "Fun Games": ["Musical Chair","Lemon & Spoon Race","Trilaminar Dash","Pass the Parcel","Target Challenge"]
  },
  teamEvents: {
    "Kabaddi": ["Boys Team","Girls Team"],
    "Kho-Kho": ["Boys Team","Girls Team"],
    "Volleyball": ["Boys Team","Girls Team"],
    "Athletics Relay": ["Relay"],
    "Table Tennis": ["Men's Doubles","Women's Doubles","Mixed Doubles"],
    "Badminton": ["Team Entry","Men's Doubles","Women's Doubles","Mixed Doubles"],
    "Chess": ["Team Entry"],
    "Cricket": ["Team Entry"],
    "Football": ["Team Entry"],
    "Tug of War": ["Team Entry"],
    "Throwball": ["Girls Team"],
    "E-Sports – BGMI": ["Team Entry"],
    "Three-Legged Race": ["Team Entry"]
  }
});

/**
 * Email the complete sports registration to the editor and each relevant
 * sports-head mailbox. Multiple selected events for the same mailbox are
 * combined into one email. A saved registration remains successful even if
 * one or more notification emails fail.
 */
const SPORT_HEAD_EMAILS = Object.freeze({
  "Volleyball": "Ayushmathur2004@gmail.com",
  "Football": "quadrizaid570@gmail.com",
  "Badminton": "Gamershorizon007@gmail.com",
  "Cricket": "rajrjrvat1@gmail.com",
  "Table Tennis": "Bhupendersinghydv@gmail.com",
  "Carrom": "fazalmaraikayar@gmail.com",
  "Chess": "fazalmaraikayar@gmail.com",
  "Kabaddi": "suryak7040@gmail.com",
  "Athletics": "mihirdhawale146@gmail.com",
  "Kho-Kho": "khandareyugal@gmail.com",
  "Tug of War": "25umair1999@gmail.com",
  "E-Sports": "akashalam3007@gmail.com,Esports-Chrama2000@gmail.com",
  "Fun Games": "parularora40407@gmail.com",
  "Throwball": "mukta.singh2808@gmail.com"
});


/**
 * Creates one private-to-the-sport Google workbook per configured sports head.
 * Run once manually after deploying this version of Code.gs.
 */
function setupSportsHeadWorkbooks() {
  const ss = getSpreadsheet_();
  if (!ss) throw new Error("Run the existing registration setup before creating sports-head workbooks.");
  const props = PropertiesService.getScriptProperties();
  const results = [];

  Object.keys(SPORT_HEAD_EMAILS).forEach(function(sport) {
    const email = SPORT_HEAD_EMAILS[sport];
    const propertyKey = "SPORT_HEAD_SHEET_ID_" + sport.replace(/[^A-Za-z0-9]/g, "_").toUpperCase();
    let headBook = null;
    const savedId = props.getProperty(propertyKey);
    if (savedId) {
      try { headBook = SpreadsheetApp.openById(savedId); } catch (ignored) {}
    }
    if (!headBook) {
      headBook = SpreadsheetApp.create("SYMPHYSIS'26 — " + sport + " Registrations");
      props.setProperty(propertyKey, headBook.getId());
      const tab = headBook.getSheets()[0];
      tab.setName("Registrations");
      tab.getRange(1, 1, 1, SPORTS_CONFIG.headers.length).setValues([SPORTS_CONFIG.headers]);
      tab.setFrozenRows(1);
      tab.getRange(1, 1, 1, SPORTS_CONFIG.headers.length).setFontWeight("bold");
    }
    email.split(",").map(function(address) { headBook.addViewer(address.trim()); });
    results.push({ sport: sport, email: email, url: headBook.getUrl() });
  });

  ScriptApp.getProjectTriggers()
    .filter(function(trigger) { return trigger.getHandlerFunction() === "sendDailySportsHeadReports"; })
    .forEach(function(trigger) { ScriptApp.deleteTrigger(trigger); });
  ScriptApp.newTrigger("sendDailySportsHeadReports")
    .timeBased().atHour(23).nearMinute(59).everyDays(1).inTimezone(CONFIG.timezone).create();

  return results;
}

/**
 * Copies each submitted sport entry into that sport's separate live workbook.
 * The central master workbook remains the authoritative all-sports register.
 */
function syncSportsEntriesToHeadWorkbooks_(person, br, entries, timestamp) {
  const props = PropertiesService.getScriptProperties();
  const grouped = {};
  const failures = [];
  entries.forEach(function(entry) {
    const sportKey = getSportsHeadEmailKey_(entry.sport);
    if (!SPORT_HEAD_EMAILS[sportKey]) {
      failures.push("No configured sports-head email for " + entry.sport);
      return;
    }
    if (!grouped[sportKey]) grouped[sportKey] = [];
    grouped[sportKey].push(entry);
  });

  Object.keys(grouped).forEach(function(sportKey) {
    try {
      const propertyKey = "SPORT_HEAD_SHEET_ID_" + sportKey.replace(/[^A-Za-z0-9]/g, "_").toUpperCase();
      const id = props.getProperty(propertyKey);
      if (!id) throw new Error("Sports-head workbook has not been initialized. Run setupSportsHeadWorkbooks().");
      const book = SpreadsheetApp.openById(id);
      const tab = book.getSheetByName("Registrations");
      if (!tab) throw new Error("Registrations tab is missing.");
      const rows = grouped[sportKey].map(function(entry) {
        return [
          safeSheetValue_(br), timestamp, safeSheetValue_(entry.sport),
          entry.type === "team" ? "Team" : "Individual", entry.gender,
          safeSheetValue_(person.name), safeSheetValue_(person.rollNo),
          safeSheetValue_(person.batch), safeSheetValue_(person.contact),
          safeSheetValue_(person.email),
          entry.type === "team" ? JSON.stringify(entry.players) : "",
          "Approved", safeSheetValue_(entry.event)
        ];
      });
      tab.getRange(tab.getLastRow() + 1, 1, rows.length, SPORTS_CONFIG.headers.length).setValues(rows);
    } catch (error) {
      failures.push(sportKey + ": " + String(error && error.message ? error.message : error));
      console.error("Live sports-head sheet sync failed for " + sportKey + ": " + error);
    }
  });
  return failures;
}

/**
 * Emails each configured sports head a daily Excel export of their live workbook.
 */
function sendDailySportsHeadReports() {
  const props = PropertiesService.getScriptProperties();
  const date = Utilities.formatDate(new Date(), CONFIG.timezone, "dd-MMM-yyyy");
  const failures = [];
  Object.keys(SPORT_HEAD_EMAILS).forEach(function(sport) {
    const email = SPORT_HEAD_EMAILS[sport];
    const propertyKey = "SPORT_HEAD_SHEET_ID_" + sport.replace(/[^A-Za-z0-9]/g, "_").toUpperCase();
    const id = props.getProperty(propertyKey);
    if (!id) {
      failures.push(sport + ": workbook not initialized");
      return;
    }
    try {
      const book = SpreadsheetApp.openById(id);
      const exportUrl = "https://docs.google.com/spreadsheets/d/" + id + "/export?format=xlsx";
      const response = UrlFetchApp.fetch(exportUrl, {
        headers: { Authorization: "Bearer " + ScriptApp.getOAuthToken() },
        muteHttpExceptions: true
      });
      if (response.getResponseCode() !== 200) throw new Error("Excel export HTTP " + response.getResponseCode());
      const attachment = response.getBlob().setName("SYMPHYSIS26-" + sport.replace(/[^A-Za-z0-9]+/g, "-") + "-" + date + ".xlsx");
      GmailApp.sendEmail(
        email,
        "SYMPHYSIS'26 | " + sport + " daily registrations | " + date,
        "Attached is today's Excel report for " + sport + ".\n\n" +
          "Live Google Sheet: " + book.getUrl() + "\n\n" +
          "The live sheet updates when new registrations are submitted.",
        { attachments: [attachment], name: "AGNEE | SYMPHYSIS'26", replyTo: CONFIG.editorEmail }
      );
    } catch (error) {
      failures.push(sport + " (" + email + "): " + String(error && error.message ? error.message : error));
      console.error("Daily sports-head report failed for " + sport + ": " + error);
    }
  });
  if (failures.length) throw new Error("Some sports-head reports failed: " + failures.join("; "));
  return "Daily Excel reports sent to all configured sports-head email addresses.";
}

function getSportsHeadEmailKey_(sport) {
  if (sport === "Athletics Relay") return "Athletics";
  if (sport === "Three-Legged Race") return "Fun Games";
  if (sport === "E-Sports – BGMI") return "E-Sports";
  return sport;
}

function formatSportsNotificationEntry_(entry) {
  const lines = [
    "Sport: " + entry.sport,
    "Event / Format: " + entry.event,
    "Registration type: " + (entry.type === "team" ? "Team" : "Individual"),
    "Gender category: " + entry.gender
  ];
  if (entry.type === "team") {
    lines.push("Team roster:");
    entry.players.forEach(function(player, index) {
      lines.push(
        "  " + (index + 1) + ". " + player.name +
        " | Batch: " + player.batch +
        " | Category: " + (player.role || "Playing") +
        (player.gender ? " | Gender: " + player.gender : "") +
        (player.verifiedBrNumber || player.brNumber
          ? " | BR: " + (player.verifiedBrNumber || player.brNumber)
          : "")
      );
    });
  }
  return lines.join("\n");
}

function buildSportsNotificationBody_(person, br, entries, heading) {
  return [
    heading,
    "",
    "SYMPHYSIS'26 SPORTS REGISTRATION",
    "BR Number: " + br,
    "Participant / Captain: " + person.name,
    "Batch: " + person.batch,
    "Roll No.: " + person.rollNo,
    "Email: " + person.email,
    "Contact: " + person.contact,
    "",
    entries.map(formatSportsNotificationEntry_).join("\n\n"),
    "",
    "Status: Approved",
    "This notification was generated automatically after the registration was saved."
  ].join("\n");
}

function sendSportsRegistrationNotifications_(person, br, entries) {
  const grouped = {};
  entries.forEach(function(entry) {
    const key = getSportsHeadEmailKey_(entry.sport);
    const email = SPORT_HEAD_EMAILS[key];
    if (!email) {
      console.error("No sports-head email configured for: " + entry.sport);
      return;
    }
    if (!grouped[email]) grouped[email] = { sports: [], entries: [] };
    if (grouped[email].sports.indexOf(key) < 0) grouped[email].sports.push(key);
    grouped[email].entries.push(entry);
  });

  let sent = 0;
  const failed = [];
  const adminSubject = "SYMPHYSIS'26 sports registration | " + br;
  try {
    GmailApp.sendEmail(
      CONFIG.editorEmail,
      adminSubject,
      buildSportsNotificationBody_(person, br, entries, "New sports registration received")
    );
    sent++;
  } catch (error) {
    failed.push(CONFIG.editorEmail + ": " + String(error && error.message ? error.message : error));
    console.error("Sports registration email to editor failed for " + br + ": " + error);
  }

  Object.keys(grouped).forEach(function(email) {
    const group = grouped[email];
    const subject = "SYMPHYSIS'26 sports entry | " + group.sports.join(", ") + " | " + br;
    try {
      GmailApp.sendEmail(
        email,
        subject,
        buildSportsNotificationBody_(person, br, group.entries, "New entry for your sport")
      );
      sent++;
    } catch (error) {
      failed.push(email + ": " + String(error && error.message ? error.message : error));
      console.error("Sports-head email failed for " + email + " / " + br + ": " + error);
    }
  });

  return { sent: sent, failed: failed };
}

function verifyBrNumber(brNumber) {
  const br=String(brNumber||"").trim().toUpperCase();
  if(!/^SY26-BR-[A-F0-9]{8}$/.test(br)) return {valid:false,message:"Enter a valid SY26 BR number."};
  const ss=getSpreadsheet_();
  if(!ss) return {valid:false,message:"Registration database is not available. Contact the organisers."};
  const sheet=ss.getSheetByName(CONFIG.sheetTabName);
  if(!sheet||sheet.getLastRow()<2) return {valid:false,message:"No basic registrations were found yet."};
  const found=sheet.createTextFinder(br).matchEntireCell(true).findNext();
  if(!found||found.getColumn()!==1) return {valid:false,message:"BR number not found. Check the number and try again."};
  const row=sheet.getRange(found.getRow(),1,1,CONFIG.headers.length).getDisplayValues()[0];
  return {valid:true,participant:{brNumber:row[0],name:row[2],batch:row[3],rollNo:row[4],email:row[5],contact:row[6]}};
}

function submitSportsRegistration(data) {
  if(!data||typeof data!=="object") throw new Error("Please complete the sports registration.");
  const br=String(data.brNumber||"").trim().toUpperCase();
  const verified=verifyBrNumber(br);
  if(!verified.valid) throw new Error(verified.message);
  if(!Array.isArray(data.entries)||!data.entries.length||data.entries.length>30) throw new Error("Select at least one event (maximum 30).");
  const person=verified.participant,seen={};
  const rosterRules={
    "Kabaddi":{playing:7,subs:4},"Kho-Kho":{playing:9,subs:3},
    "Volleyball":{playing:6,subs:4},"Athletics Relay":{playing:4,subs:1},
    "Table Tennis|Men's Doubles":{playing:2,subs:0},
    "Table Tennis|Women's Doubles":{playing:2,subs:0},
    "Table Tennis|Mixed Doubles":{playing:2,subs:0},
    "Badminton|Team Entry":{playing:5,subs:1},
    "Badminton|Men's Doubles":{playing:2,subs:0},
    "Badminton|Women's Doubles":{playing:2,subs:0},
    "Badminton|Mixed Doubles":{playing:2,subs:0},
    "Chess|Team Entry":{playing:4,subs:0},
    "Cricket":{playing:11,subs:5},"Football":{playing:7,subs:3},
    "Throwball":{playing:7,subs:3},"E-Sports – BGMI":{playing:4,subs:0},
    "Three-Legged Race":{playing:2,subs:0}
  };
  const entries=data.entries.map(function(entry) {
    const sport=String(entry.sport||"").trim(),type=String(entry.type||"").trim().toLowerCase();
    const event=String(entry.event||"").trim(),gender=String(entry.gender||"").trim();
    const key=sport+"|"+type+"|"+event;
    if(seen[key]) throw new Error("This event has been selected more than once: "+sport+" — "+event+".");
    seen[key]=true;
    if(type==="individual"&&SPORTS_CONFIG.individualSports.indexOf(sport)<0) throw new Error(sport+" is not available under Individual Sports.");
    if(type==="team"&&SPORTS_CONFIG.teamSports.indexOf(sport)<0) throw new Error(sport+" is not available under Team Sports.");
    if(type!=="individual"&&type!=="team") throw new Error("Choose a valid registration type for "+sport+".");
    if(!event||event.length>80) throw new Error("Choose a valid event for "+sport+".");
    const eventList=(type==="individual"?SPORTS_CONFIG.individualEvents:SPORTS_CONFIG.teamEvents)[sport]||[];
    if(eventList.indexOf(event)<0) throw new Error("That event is not available for "+sport+" under "+type+" sports.");
    let allowedGenders=["Open"];
    if(sport==="Table Tennis"||sport==="Badminton"){if(event.indexOf("Men's")===0)allowedGenders=["Men"];else if(event.indexOf("Women's")===0)allowedGenders=["Women"];else if(event==="Mixed Doubles")allowedGenders=["Mixed"];}
    else if(event==="Boys Team")allowedGenders=["Boys"];
    else if(event==="Girls Team"||sport==="Throwball")allowedGenders=["Girls"];
    else if(sport==="Chess"&&type==="team")allowedGenders=["Mixed"];
    if(allowedGenders.indexOf(gender)<0) throw new Error("Choose a valid gender category for "+sport+".");
    if((sport==="Table Tennis"||sport==="Badminton")&&((event.indexOf("Men's")===0&&gender!=="Men")||(event.indexOf("Women's")===0&&gender!=="Women")||(event==="Mixed Doubles"&&gender!=="Mixed"))) throw new Error("The gender category must match the selected doubles or singles event.");
    if(sport==="Chess"&&type==="team"&&gender!=="Mixed") throw new Error("Chess team entry must be mixed: 3 boys + 1 girl or 3 girls + 1 boy.");
    let players=[];
    if(type==="team") {
      if(!Array.isArray(entry.players)||entry.players.length<1||entry.players.length>60) throw new Error("Enter the team roster for "+sport+".");
      const isDoubles=(sport==="Table Tennis"||sport==="Badminton")&&["Men's Doubles","Women's Doubles","Mixed Doubles"].indexOf(event)>=0;
      const submittedPlayers=entry.players.filter(function(player,index){
        return index===0||String(player.name||"").trim()||String(player.batch||"").trim()||String(player.brNumber||"").trim()||String(player.gender||"").trim();
      });
      players=submittedPlayers.map(function(player,index) {
        const p={name:String(player.name||"").trim().replace(/\s+/g," "),batch:String(player.batch||"").trim(),brNumber:String(player.brNumber||"").trim().toUpperCase(),gender:String(player.gender||""),role:String(player.role||"Playing")};
        if(!p.name||p.name.length>100||!p.batch||p.batch.length>30||["Playing","Substitute"].indexOf(p.role)<0) throw new Error("Complete the name and batch for each player you have started entering in "+sport+".");
        if(isDoubles&&index===1){const second=verifyBrNumber(p.brNumber);if(!second.valid)throw new Error("Second doubles player: "+second.message);if(second.participant.name.toLowerCase()!==p.name.toLowerCase()||second.participant.batch.toLowerCase()!==p.batch.toLowerCase())throw new Error("The second player's name and batch must match the verified BR record.");p.verifiedBrNumber=second.participant.brNumber;}
        return p;
      });
      if(players[0].name.toLowerCase()!==person.name.toLowerCase()||players[0].batch.toLowerCase()!==person.batch.toLowerCase()) throw new Error("The verified BR holder must be the team captain/first player for "+sport+".");
      if(isDoubles&&players.length!==2)throw new Error("Doubles requires exactly two verified participants.");
      if((sport==="Table Tennis"||sport==="Badminton")&&event==="Mixed Doubles"&&(players.length!==2||players.filter(function(p){return p.gender==="Male";}).length!==1||players.filter(function(p){return p.gender==="Female";}).length!==1)) throw new Error("Mixed Doubles requires exactly 2 players: 1 male + 1 female.");
      if((sport==="Table Tennis"||sport==="Badminton")&&event==="Men's Doubles"&&(players.length!==2||players.some(function(p){return p.gender!=="Male";}))) throw new Error("Men's Doubles requires exactly 2 male players.");
      if((sport==="Table Tennis"||sport==="Badminton")&&event==="Women's Doubles"&&(players.length!==2||players.some(function(p){return p.gender!=="Female";}))) throw new Error("Women's Doubles requires exactly 2 female players.");
      if(event==="Boys Team"&&players.some(function(p){return p.gender!=="Male";})) throw new Error("Boys Team can include male players only.");
      if(event==="Girls Team"&&players.some(function(p){return p.gender!=="Female";})) throw new Error("Girls Team can include female players only.");
      if(sport==="Chess"&&event==="Team Entry") {const boys=players.filter(function(p){return p.gender==="Male";}).length,girls=players.filter(function(p){return p.gender==="Female";}).length;if(!((boys===3&&girls===1)||(boys===1&&girls===3))) throw new Error("Chess team requires either 3 boys + 1 girl or 3 girls + 1 boy.");}
      const rule=rosterRules[sport+"|"+event]||rosterRules[sport];
      if(rule) {
        const playing=players.filter(function(p){return p.role==="Playing";}).length;
        const subs=players.filter(function(p){return p.role==="Substitute";}).length;
        if(playing<rule.playing) throw new Error(sport+" — "+event+" requires at least "+rule.playing+" playing players. Substitutes are optional.");
      }
    }
    return {sport:sport,type:type,event:event,gender:gender,players:players};
  });
  const lock=LockService.getScriptLock();lock.waitLock(20000);
  try {
    const ss=getSpreadsheet_();if(!ss) throw new Error("Registration database is unavailable.");
    let sheet=ss.getSheetByName(SPORTS_CONFIG.tabName);
    if(!sheet){sheet=ss.insertSheet(SPORTS_CONFIG.tabName);sheet.getRange(1,1,1,SPORTS_CONFIG.headers.length).setValues([SPORTS_CONFIG.headers]);sheet.setFrozenRows(1);}
    else if(sheet.getLastColumn()<SPORTS_CONFIG.headers.length){sheet.getRange(1,sheet.getLastColumn()+1,1,SPORTS_CONFIG.headers.length-sheet.getLastColumn()).setValues([SPORTS_CONFIG.headers.slice(sheet.getLastColumn())]);}
    const existing=sheet.getLastRow()>1?sheet.getRange(2,1,sheet.getLastRow()-1,SPORTS_CONFIG.headers.length).getDisplayValues():[];
    entries.forEach(function(entry){if(existing.some(function(row){return row[0]===br&&row[2]===entry.sport&&row[3]===(entry.type==="team"?"Team":"Individual")&&row[12]===entry.event;})) throw new Error("Your BR is already registered for "+entry.sport+" — "+entry.event+". Contact the sports head for corrections.");});
    const timestamp=Utilities.formatDate(new Date(),CONFIG.timezone,"dd-MMM-yyyy HH:mm:ss");
    const rows=entries.map(function(entry){return [safeSheetValue_(br),timestamp,safeSheetValue_(entry.sport),entry.type==="team"?"Team":"Individual",entry.gender,safeSheetValue_(person.name),safeSheetValue_(person.rollNo),safeSheetValue_(person.batch),safeSheetValue_(person.contact),safeSheetValue_(person.email),entry.type==="team"?JSON.stringify(entry.players):"","Approved",safeSheetValue_(entry.event)];});
    sheet.getRange(sheet.getLastRow()+1,1,rows.length,SPORTS_CONFIG.headers.length).setValues(rows);

    // Sync the same entries into each sport's separate live workbook.
    // A workbook/mail issue must not undo a successfully saved registration.
    const liveSheetFailures = syncSportsEntriesToHeadWorkbooks_(person, br, entries, timestamp);

    // Notify the editor and the head(s) for every selected sport. The rows are
    // already saved, so mail failures must never cause participants to resubmit.
    const notification = sendSportsRegistrationNotifications_(person, br, entries);
    return {
      success: true,
      count: rows.length,
      sports: entries.map(function(e){return e.sport+" — "+e.event;}),
      status: "Approved",
      notificationsSent: notification.sent,
      notificationFailures: notification.failed,
      liveSheetFailures: liveSheetFailures
    };
  } finally {lock.releaseLock();}
}
