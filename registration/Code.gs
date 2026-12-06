const CONFIG = {
  editorEmail: "REPLACE_WITH_EDITOR_EMAIL",
  timezone: "Asia/Kolkata",
  sheetName: "SYMPHYSIS'26 Registrations"
};

function doGet(e) {
  const token = e && e.parameter ? e.parameter.admin : "";
  if (token) {
    if (!isAdminToken_(token)) return HtmlService.createHtmlOutput("Access denied.");
    const t = HtmlService.createTemplateFromFile("Admin");
    t.adminToken = token;
    return t.evaluate().setTitle("SYMPHYSIS'26 | Editor Dashboard");
  }
  return HtmlService.createHtmlOutputFromFile("Index")
    .setTitle("Basic Registration for SYMPHYSIS'26")
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}

function setupSymphysis() {
  if (!CONFIG.editorEmail || CONFIG.editorEmail.indexOf("REPLACE_") === 0) {
    throw new Error("Add the editor's email in CONFIG.editorEmail before running setupSymphysis().");
  }
  const props = PropertiesService.getScriptProperties();
  let sheetId = props.getProperty("SHEET_ID");
  let ss;
  if (sheetId) {
    ss = SpreadsheetApp.openById(sheetId);
  } else {
    ss = SpreadsheetApp.create(CONFIG.sheetName);
    sheetId = ss.getId();
    props.setProperty("SHEET_ID", sheetId);
    const sh = ss.getSheets()[0];
    sh.setName("Registrations");
    sh.appendRow(["BR Number","Timestamp (IST)","Name","Batch","Roll No.","Email ID","Contact No.","Terms Accepted"]);
    sh.setFrozenRows(1);
  }
  props.setProperty("EDITOR_EMAIL", CONFIG.editorEmail.trim());
  ss.addEditor(CONFIG.editorEmail.trim());
  if (!props.getProperty("ADMIN_TOKEN")) props.setProperty("ADMIN_TOKEN", Utilities.getUuid()+Utilities.getUuid());
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === "sendNightlyReport")
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("sendNightlyReport").timeBased().atHour(23).nearMinute(59)
    .everyDays(1).inTimezone(CONFIG.timezone).create();

  const url = ScriptApp.getService().getUrl();
  if (!url) throw new Error("Deploy this project as a web app first, then run setupSymphysis() again.");
  const adminUrl = url + "?admin=" + props.getProperty("ADMIN_TOKEN");
  GmailApp.sendEmail(CONFIG.editorEmail, "SYMPHYSIS'26 editor access", 
    "Your private instant-access registration dashboard:\n" + adminUrl +
    "\nKeep this link private. It gives access to participant data.");
  return "Setup complete. Spreadsheet: " + ss.getUrl() + " | Editor access link emailed to " + CONFIG.editorEmail;
}

function submitRegistration(data) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const clean = validateRegistration_(data);
    const ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty("SHEET_ID"));
    const sh = ss.getSheetByName("Registrations");
    const br = createBrNumber_();
    const timestamp = Utilities.formatDate(new Date(), CONFIG.timezone, "dd-MMM-yyyy HH:mm:ss");
    sh.appendRow([br, timestamp, clean.name, clean.batch, clean.rollNo, clean.email, clean.contact, "Yes"]);
    const subject = "Your SYMPHYSIS'26 Basic Registration | " + br;
    const body = "Hi " + clean.name + ",\n\nYou're All Set! Thanks For Being a Participant. Enjoy the Fest and be a good Sportsman.\n\nBASIC REGISTRATION DETAILS\nName: " + clean.name + "\nBatch: " + clean.batch + "\nRoll No.: " + clean.rollNo + "\nE-mail ID: " + clean.email + "\nContact No.: " + clean.contact + "\n\nYour Basic Registration Number (BR Number): " + br + "\n\nKeep this BR number safe. Sports-specific registration details will be shared by the respective sports heads.\n\nRegards,\nAGNEE | SYMPHYSIS'26";
    GmailApp.sendEmail(clean.email, subject, body, {name:"AGNEE | SYMPHYSIS'26"});
    return {success:true, brNumber:br, email:clean.email};
  } finally {
    lock.releaseLock();
  }
}

function validateRegistration_(d) {
  if (!d) throw new Error("Please complete the form.");
  const v = {
    name: String(d.name || "").trim().replace(/\\s+/g," "),
    batch: String(d.batch || "").trim(),
    rollNo: String(d.rollNo || "").trim(),
    email: String(d.email || "").trim().toLowerCase(),
    contact: String(d.contact || "").replace(/[^0-9+]/g,"")
  };
  if (!v.name || v.name.length > 100) throw new Error("Enter a valid name.");
  if (!v.batch || v.batch.length > 30) throw new Error("Enter your batch.");
  if (!v.rollNo || v.rollNo.length > 40) throw new Error("Enter your roll number.");
  if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(v.email)) throw new Error("Enter a valid email address.");
  if (!/^\\+?[0-9]{10,13}$/.test(v.contact)) throw new Error("Enter a valid contact number.");
  if (d.terms !== true) throw new Error("Please accept the Terms & Conditions.");
  return v;
}

function createBrNumber_() {
  const sh = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty("SHEET_ID")).getSheetByName("Registrations");
  let br;
  do {
    br = "SY26-BR-" + Utilities.getUuid().replace(/-/g,"").slice(0,8).toUpperCase();
  } while (sh.createTextFinder(br).matchEntireCell(true).findNext());
  return br;
}

function sendNightlyReport() {
  const props = PropertiesService.getScriptProperties();
  const editor = props.getProperty("EDITOR_EMAIL");
  const id = props.getProperty("SHEET_ID");
  if (!editor || !id) throw new Error("Run setupSymphysis() first.");
  const ss = SpreadsheetApp.openById(id);
  const sh = ss.getSheetByName("Registrations");
  const rows = sh.getDataRange().getDisplayValues();
  const date = Utilities.formatDate(new Date(), CONFIG.timezone, "dd-MMM-yyyy");
  const xlsx = UrlFetchApp.fetch("https://docs.google.com/spreadsheets/d/" + id + "/export?format=xlsx", {
    headers: {Authorization: "Bearer " + ScriptApp.getOAuthToken()}
  }).getBlob().setName("SYMPHYSIS26-Registrations-" + date + ".xlsx");
  GmailApp.sendEmail(editor, "SYMPHYSIS'26 registrations | " + date,
    "Attached is the Excel workbook containing the current registration register.\nInstant access: " +
    ScriptApp.getService().getUrl() + "?admin=" + props.getProperty("ADMIN_TOKEN") +
    "\n\nThis automated report is scheduled for approximately 11:59 PM IST; Google time triggers may vary by a few minutes.",
    {attachments:[xlsx]});
}

function getEditorRegistrations(token) {
  if (!isAdminToken_(token)) throw new Error("Access denied.");
  const id = PropertiesService.getScriptProperties().getProperty("SHEET_ID");
  const sh = SpreadsheetApp.openById(id).getSheetByName("Registrations");
  return {rows: sh.getDataRange().getDisplayValues(), sheetUrl: SpreadsheetApp.openById(id).getUrl()};
}
function isAdminToken_(token) {
  const saved = PropertiesService.getScriptProperties().getProperty("ADMIN_TOKEN");
  return !!saved && !!token && token === saved;
}
