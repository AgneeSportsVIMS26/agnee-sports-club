/** AGNEE BASE — Apps Script backend
 * Deploy as a web app, execute as owner, access: Anyone.
 * Secrets live only in Script Properties. Never commit credentials.
 */
const PROP = PropertiesService.getScriptProperties();
const REQUEST_HEADERS = ['id','createdAt','createdBy','summary','proposedJson','status','decisionAt','decisionBy','prUrl','notes'];

function isSetupRequired() { return !PROP.getProperty('BASE_SUPERADMIN'); }

function doGet(e) {
  if (String(e && e.parameter && e.parameter.bridge || '') === '1') {
    const bridge = HtmlService.createTemplateFromFile('Bridge');
    bridge.parentOrigin = 'https://agneesportsvims26.github.io';
    return bridge.evaluate()
      .setTitle('AGNEE BASE secure bridge')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  }
  const ticket = String(e && e.parameter && e.parameter.ticket || '');
  if (ticket) {
    const cache = CacheService.getScriptCache();
    const raw = cache.get('portal_ticket_' + ticket);
    cache.remove('portal_ticket_' + ticket);
    if (raw) {
      const session = JSON.parse(raw);
      const actor = requireSession_(session.token);
      const file = actor.role === 'superadmin' && actor.username === PROP.getProperty('BASE_SUPERADMIN')
        ? 'ArchitectPortal' : 'StandardPortal';
      const page = HtmlService.createTemplateFromFile(file);
      page.sessionToken = session.token;
      page.portalUrl = ScriptApp.getService().getUrl();
      return page.evaluate()
        .setTitle(file === 'ArchitectPortal' ? 'Private Administration' : 'AGNEE Admin Portal')
        .addMetaTag('viewport', 'width=device-width, initial-scale=1');
    }
  }
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('AGNEE Admin Portal')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function bootstrapBase(input) {
  input = input || {};
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    if (PROP.getProperty('BASE_SUPERADMIN')) throw new Error('BASE is already initialized.');
    const bootstrapToken = PROP.getProperty('BASE_BOOTSTRAP_TOKEN');
    if (!bootstrapToken || !safeEqual_(String(input.bootstrapToken || ''), bootstrapToken)) throw new Error('Invalid one-time setup key.');
    const username = cleanUsername_(input.username);
    const email = String(input.email || '').trim().toLowerCase();
    const password = String(input.password || '');
    if (!username || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 14) throw new Error('Use a username, valid email, and password of at least 14 characters.');
    const ss = SpreadsheetApp.create('AGNEE BASE — Approval Register');
    const req = ss.getSheets()[0]; req.setName('Requests'); req.appendRow(REQUEST_HEADERS);
    const audit = ss.insertSheet('Audit'); audit.appendRow(['timestamp','actor','action','requestId','details']);
    PROP.setProperty('BASE_SPREADSHEET_ID', ss.getId());
    saveUser_(username, password, email, 'superadmin');
    PROP.setProperty('BASE_SUPERADMIN', username);
    PROP.deleteProperty('BASE_BOOTSTRAP_TOKEN');
    audit_(username, 'BASE_INITIALIZED', '', 'Super Admin initialized BASE');
    return {ok:true, message:'BASE initialized. Sign in and verify your email code.', spreadsheetUrl:ss.getUrl()};
  } finally { lock.releaseLock(); }
}

function loginStart(username, password) {
  username = cleanUsername_(username);
  const cache = CacheService.getScriptCache();
  const key = 'login_attempt_' + username;
  const attempts = Number(cache.get(key) || 0);
  if (attempts >= 6) throw new Error('Too many attempts. Try again in 15 minutes.');
  cache.put(key, String(attempts + 1), 900);
  const user = getUserRecord_(username);
  if (!user || !safeEqual_(passwordHash_(String(password || ''), user.salt), user.hash)) {
    Utilities.sleep(600);
    throw new Error('Invalid credentials.');
  }
  if (!user.email) throw new Error('This account has no recovery email. Ask THE ARCHITECT to update it.');
  const otpSeed = Utilities.getUuid().replace(/-/g, '').slice(0, 8);
  const otp = String(parseInt(otpSeed, 16) % 1000000).padStart(6, '0');
  cache.remove('otp_attempt_' + username);
  cache.put('otp_' + username, passwordHash_(otp, user.salt), 600);
  MailApp.sendEmail(user.email, 'AGNEE BASE sign-in verification', 'Your AGNEE BASE verification code is ' + otp + '. It expires in 10 minutes. If you did not request this, ignore this email.');
  return {ok:true, message:'Verification code sent to your registered email.'};
}

function verifyLogin(username, code) {
  const token = createSessionFromOtp_(username, code);
  const ticket = Utilities.getUuid().replace(/-/g, '');
  CacheService.getScriptCache().put('portal_ticket_' + ticket, JSON.stringify({token:token}), 60);
  return {ok:true, redirect:ScriptApp.getService().getUrl() + '?ticket=' + ticket};
}

/** Used only by the origin-locked hosted portal bridge. Token is returned by postMessage, never placed in a URL. */
function bridgeVerifyLogin(username, code) {
  const token = createSessionFromOtp_(username, code);
  return {ok:true, token:token, actor:requireSession_(token)};
}

function createSessionFromOtp_(username, code) {
  username = cleanUsername_(username);
  const user = getUserRecord_(username);
  const cache = CacheService.getScriptCache();
  const attemptKey = 'otp_attempt_' + username;
  const attempts = Number(cache.get(attemptKey) || 0);
  if (attempts >= 5) {
    cache.remove('otp_' + username);
    throw new Error('Too many verification attempts. Request a new code.');
  }
  const saved = cache.get('otp_' + username);
  if (!user || !saved || !safeEqual_(passwordHash_(String(code || ''), user.salt), saved)) {
    cache.put(attemptKey, String(attempts + 1), 600);
    throw new Error('Invalid or expired verification code.');
  }
  cache.remove('otp_' + username);
  cache.remove(attemptKey);
  cache.remove('login_attempt_' + username);
  const token = Utilities.getUuid() + Utilities.getUuid();
  cache.put('session_' + token, JSON.stringify({username:username, role:user.role}), 21600);
  audit_(username, 'LOGIN', '', 'Email verification completed');
  return token;
}

function getDashboard(token) {
  const actor = requireSession_(token);
  if (actor.role !== 'superadmin' || actor.username !== PROP.getProperty('BASE_SUPERADMIN')) throw new Error('Access denied.');
  const ss = getBaseSpreadsheet_();
  const sheet = ss.getSheetByName('Requests');
  const rows = sheet.getDataRange().getValues();
  const items = rows.slice(1).filter(r => r[0]).map(r => ({
    id:String(r[0]), createdAt:String(r[1]), createdBy:String(r[2]), summary:String(r[3]),
    proposedJson: actor.role === 'superadmin' ? String(r[4]) : '',
    status:String(r[5]), decisionAt:String(r[6] || ''), decisionBy:String(r[7] || ''),
    prUrl:String(r[8] || ''), notes:String(r[9] || '')
  })).reverse();
  const pending = items.filter(x => x.status === 'PENDING').length;
  return {actor:actor, requests:items, pending:pending};
}

function getAuditLog(token) {
  const actor = requireSession_(token);
  if (actor.role !== 'superadmin' || actor.username !== PROP.getProperty('BASE_SUPERADMIN')) throw new Error('Only THE ARCHITECT can view the audit log.');
  const rows = getBaseSpreadsheet_().getSheetByName('Audit').getDataRange().getValues();
  return rows.slice(1).reverse().slice(0,100).map(r => ({
    timestamp:String(r[0]), actor:String(r[1]), action:String(r[2]), requestId:String(r[3] || ''), details:String(r[4] || '')
  }));
}

function submitChange(token, summary, proposedJson) {
  const actor = requireSession_(token);
  summary = String(summary || '').trim();
  proposedJson = String(proposedJson || '').trim();
  if (summary.length < 8 || summary.length > 500) throw new Error('Describe the change in 8–500 characters.');
  if (proposedJson) {
    const parsed = JSON.parse(proposedJson);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('The proposed website content must be a JSON object.');
  }
  const id = 'AGB-' + Utilities.getUuid().slice(0,8).toUpperCase();
  getBaseSpreadsheet_().getSheetByName('Requests').appendRow([id,new Date(),actor.username,summary,proposedJson,'PENDING','','','','']);
  audit_(actor.username, 'CHANGE_SUBMITTED', id, summary);
  return {ok:true, id:id};
}

function decideChange(token, id, decision, note) {
  const actor = requireSession_(token);
  if (actor.role !== 'superadmin' || actor.username !== PROP.getProperty('BASE_SUPERADMIN')) throw new Error('Only THE ARCHITECT can decide requests.');
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getBaseSpreadsheet_().getSheetByName('Requests');
    const values = sheet.getDataRange().getValues();
    const index = values.findIndex((r,i) => i > 0 && String(r[0]) === String(id));
    if (index < 1) throw new Error('Request not found.');
    const row = values[index];
    if (row[5] !== 'PENDING') throw new Error('This request has already been decided.');
    decision = String(decision || '').toUpperCase();
    if (decision === 'REJECT') {
      sheet.getRange(index+1,6,1,5).setValues([['REJECTED',new Date(),actor.username,'',String(note || 'Rejected by THE ARCHITECT')]]);
      audit_(actor.username, 'CHANGE_REJECTED', id, String(note || ''));
      return {ok:true,status:'REJECTED'};
    }
    if (decision !== 'APPROVE') throw new Error('Unknown decision.');
    let payload;
    try { payload = JSON.parse(String(row[4] || '')); } catch(e) { throw new Error('This request has no valid website-content JSON.'); }
    const dispatchResult = createWebsitePullRequest_(id, String(row[3]), payload);
    sheet.getRange(index+1,6,1,5).setValues([['APPROVED — PR REQUESTED',new Date(),actor.username,'',String(note || 'Approved by THE ARCHITECT. GitHub Actions will open a PR; the Architect must review and merge it.') ]]);
    audit_(actor.username, 'CHANGE_APPROVED_PR_DISPATCHED', id, dispatchResult);
    return {ok:true,status:'APPROVED — PR REQUESTED',prUrl:''};
  } finally {
    lock.releaseLock();
  }
}
function createAdmin(token, username, email, temporaryPassword) {
  const actor = requireSession_(token);
  if (actor.role !== 'superadmin' || actor.username !== PROP.getProperty('BASE_SUPERADMIN')) throw new Error('Only THE ARCHITECT can create administrators.');
  username = cleanUsername_(username); email = String(email || '').trim().toLowerCase();
  if (!username || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || String(temporaryPassword || '').length < 14) throw new Error('Provide a username, valid email and password of at least 14 characters.');
  if (getUserRecord_(username)) throw new Error('That username already exists.');
  saveUser_(username, temporaryPassword, email, 'admin');
  audit_(actor.username, 'ADMIN_CREATED', '', username);
  return {ok:true};
}

function logout(token) {
  const cache = CacheService.getScriptCache(); cache.remove('session_' + String(token || ''));
  return {ok:true};
}

function createWebsitePullRequest_(requestId, summary, payload) {
  const githubToken = PROP.getProperty('BASE_GITHUB_TOKEN');
  const owner = PROP.getProperty('BASE_GITHUB_OWNER') || 'AgneeSportsVIMS26';
  const repo = PROP.getProperty('BASE_GITHUB_REPO') || 'agnee-sports-club';
  if (!githubToken) throw new Error('GitHub dispatch is not configured. Add BASE_GITHUB_TOKEN in Script Properties.');
  const url = 'https://api.github.com/repos/' + owner + '/' + repo + '/dispatches';
  const headers = {Authorization:'Bearer ' + githubToken, Accept:'application/vnd.github+json', 'X-GitHub-Api-Version':'2022-11-28'};
  const response = UrlFetchApp.fetch(url, {
    method:'post', headers:headers, contentType:'application/json', muteHttpExceptions:true,
    payload:JSON.stringify({event_type:'agnee_base_approved_change', client_payload:{requestId:requestId, summary:summary, proposedContent:payload}})
  });
  const status = response.getResponseCode();
  if (status !== 204) throw new Error('GitHub dispatch returned ' + status + ': ' + response.getContentText().slice(0,300));
  return 'GITHUB_ACTIONS_DISPATCHED';
}

function githubRequest_(url, method, body, headers) {
  const options = {method:method,headers:headers,muteHttpExceptions:true};
  if (body) { options.contentType='application/json'; options.payload=JSON.stringify(body); }
  const response = UrlFetchApp.fetch(url, options);
  const status = response.getResponseCode();
  const text = response.getContentText();
  if (status < 200 || status >= 300) throw new Error('GitHub API returned ' + status + ': ' + text.slice(0,300));
  return JSON.parse(text);
}

function saveUser_(username, password, email, role) {
  const salt = Utilities.getUuid() + Utilities.getUuid();
  PROP.setProperty('BASE_USER_' + username, JSON.stringify({salt:salt,hash:passwordHash_(password,salt),email:email,role:role}));
}
function getUserRecord_(username) {
  const raw = PROP.getProperty('BASE_USER_' + username);
  return raw ? JSON.parse(raw) : null;
}
function passwordHash_(password, salt) {
  let value = salt + ':' + password;
  for (let i=0;i<5000;i++) value = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value, Utilities.Charset.UTF_8));
  return value;
}
function cleanUsername_(value) { return String(value || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g,'').slice(0,40); }
function safeEqual_(a,b) {
  a=String(a); b=String(b); if (a.length !== b.length) return false;
  let diff=0; for(let i=0;i<a.length;i++) diff |= a.charCodeAt(i)^b.charCodeAt(i); return diff===0;
}
function requireSession_(token) {
  const raw = CacheService.getScriptCache().get('session_' + String(token || ''));
  if (!raw) throw new Error('Session expired. Sign in again.');
  return JSON.parse(raw);
}
function getBaseSpreadsheet_() {
  const id = PROP.getProperty('BASE_SPREADSHEET_ID');
  if (!id) throw new Error('BASE has not been initialized.');
  return SpreadsheetApp.openById(id);
}
function audit_(actor, action, requestId, details) {
  const ss = getBaseSpreadsheet_();
  ss.getSheetByName('Audit').appendRow([new Date(),actor,action,requestId,details]);
}
