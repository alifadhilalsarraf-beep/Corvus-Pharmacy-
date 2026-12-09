/**
 * AFS Timesheet API — Google Apps Script (v5)
 * يعمل بحساب المطوّر ويحفظ كل البيانات في ملف واحد على Google Drive الخاص به.
 * الموظفون لا يحتاجون الوصول إلى الملف؛ الخادم يتحقق من هوية كل مستخدم وصلاحياته.
 * النشر: Deploy > New deployment > Web app | Execute as: Me | Who has access: Anyone
 */
const CLIENT_ID = '765083597836-45587hperaj86u0atou2itt0skkjbngr.apps.googleusercontent.com';
const DEVELOPER_EMAIL = 'ali.fadhil.alsarraf@gmail.com';   // المطوّر (Super Admin)
const FILE_NAME = 'AFS_Timesheet_Data.json';
const TZ = 'Europe/Berlin';

const ADMIN_DEFAULT = {approveTime:true, approveLeave:true, viewAll:true, editBrand:true, manageUsers:false, editSettings:false};
const LISTS = ['people','entries','months','requests'];
const TYPES = ['annual','comp','sick'];
const WIDGET_DEFAULT = ['hours','ot','annual','pend'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/, MONTH_RE = /^\d{4}-\d{2}$/, TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const EMAIL_RE = /^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/;

/* ---------- الإعداد لأول مرة: شغّل هذه الدالة يدوياً من المحرر ---------- */
function setup() {
  const p = PropertiesService.getScriptProperties();
  const id = p.getProperty('FILE_ID');
  if (id) {
    try { Logger.log('ملف البيانات موجود: ' + DriveApp.getFileById(id).getUrl()); return; }
    catch (e) { Logger.log('الملف المحفوظ لم يعد موجوداً، سيتم إنشاء ملف جديد.'); }
  }
  const f = DriveApp.createFile(FILE_NAME, JSON.stringify(norm_({}), null, 1), 'application/json');
  p.setProperty('FILE_ID', f.getId());
  UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?access_token=setup', {muteHttpExceptions: true});
  Logger.log('تم إنشاء ملف البيانات: ' + f.getUrl());
}

/* ---------- نقاط الدخول ---------- */
// عام (بدون تسجيل دخول): يعيد اسم التطبيق وشعاره فقط لعرضهما في شاشة الدخول وعند الحفظ على الشاشة الرئيسية
function doGet() {
  let brand = null;
  try { brand = read_().settings.brand; } catch (e) {}
  return out_({ok: true, service: 'AFS Timesheet API', version: 5, brand: brand});
}

function doPost(e) {
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const email = verify_(req.token);
    if (req.action === 'get') {
      const db = read_();
      return out_({ok: true, me: email, db: view_(db, email)});
    }
    if (req.action === 'apply') {
      if (!Array.isArray(req.ops) || req.ops.length > 500) throw err_('bad', 'طلب غير صالح');
      const lock = LockService.getScriptLock();
      if (!lock.tryLock(20000)) throw err_('busy', 'الخادم مشغول، أعد المحاولة بعد لحظات');
      try {
        const db = read_();
        if (!roleOf_(db, email)) throw err_('denied', 'الحساب غير مسجّل في النظام');
        const errors = [];
        req.ops.forEach(function (op) {
          try { applyOp_(db, email, op); } catch (x) { errors.push(String(x.message || x)); }
        });
        if (errors.length < req.ops.length) write_(db);
        return out_({ok: true, me: email, errors: errors, db: view_(db, email)});
      } finally { lock.releaseLock(); }
    }
    if (req.action === 'fileInfo' || req.action === 'setFile') {
      if (email !== DEVELOPER_EMAIL.toLowerCase()) throw err_('perm', 'إدارة ملف البيانات للمطوّر فقط');
      if (req.action === 'fileInfo') return out_({ok: true, me: email, file: fileInfo_()});
      const lock = LockService.getScriptLock();
      if (!lock.tryLock(20000)) throw err_('busy', 'الخادم مشغول، أعد المحاولة بعد لحظات');
      try {
        const db = setFile_(req);
        return out_({ok: true, me: email, file: fileInfo_(), db: view_(db, email)});
      } finally { lock.releaseLock(); }
    }
    throw err_('bad', 'إجراء غير معروف');
  } catch (x) {
    return out_({ok: false, error: String(x.message || x), code: x.code || 'server'});
  }
}

/* ---------- التحقق من هوية المستخدم ---------- */
function verify_(token) {
  if (!token) throw err_('auth', 'يلزم تسجيل الدخول');
  const key = 't_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token));
  const cache = CacheService.getScriptCache();
  const hit = cache.get(key);
  if (hit) return hit;
  const r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?access_token=' + encodeURIComponent(token), {muteHttpExceptions: true});
  if (r.getResponseCode() !== 200) throw err_('auth', 'انتهت الجلسة، سجّل الدخول من جديد');
  const i = JSON.parse(r.getContentText());
  if (i.aud !== CLIENT_ID && i.azp !== CLIENT_ID) throw err_('auth', 'رمز الدخول لا يخص هذا التطبيق');
  if (!i.email || String(i.email_verified) !== 'true') throw err_('auth', 'بريد الحساب غير مُتحقق منه');
  const email = String(i.email).toLowerCase();
  cache.put(key, email, Math.min(300, Math.max(1, Number(i.expires_in) || 0)));
  return email;
}

/* ---------- التخزين ---------- */
function file_() {
  const id = PropertiesService.getScriptProperties().getProperty('FILE_ID');
  if (!id) throw err_('setup', 'الخادم غير مهيأ: شغّل الدالة setup من محرر Apps Script');
  return DriveApp.getFileById(id);
}
function fileInfo_() {
  const f = file_();
  return {id: f.getId(), name: f.getName(), url: f.getUrl(), updated: f.getLastUpdated().toISOString(), size: f.getSize()};
}
function fileIdFrom_(ref) {
  const s = String(ref || '').trim();
  const m = s.match(/\/d\/([A-Za-z0-9_\-]{20,})/) || s.match(/[?&]id=([A-Za-z0-9_\-]{20,})/) || s.match(/^([A-Za-z0-9_\-]{20,})$/);
  if (!m) throw err_('bad', 'رابط أو معرّف الملف غير صالح');
  return m[1];
}
// المطوّر يختار ملف قاعدة البيانات: ملف موجود في Drive الخاص به، أو ملف جديد (فارغ أو نسخة من الحالي)
function setFile_(req) {
  const props = PropertiesService.getScriptProperties();
  if (req.mode === 'existing') {
    const id = fileIdFrom_(req.ref);
    let f;
    try { f = DriveApp.getFileById(id); } catch (e) { throw err_('bad', 'الملف غير موجود أو لا يمكن الوصول إليه من حسابك'); }
    if (String(f.getMimeType()).indexOf('application/vnd.google-apps') === 0) throw err_('bad', 'اختر ملف JSON وليس مستند Google');
    const txt = f.getBlob().getDataAsString('UTF-8').trim();
    let x = {};
    if (txt) {
      try { x = JSON.parse(txt); } catch (e) { throw err_('bad', 'الملف ليس JSON صالحاً'); }
      if (!x || typeof x !== 'object' || !Array.isArray(x.people)) throw err_('bad', 'الملف ليس ملف بيانات AFS Timesheet');
    }
    const db = norm_(x);
    f.setContent(JSON.stringify(db));
    props.setProperty('FILE_ID', id);
    return db;
  }
  if (req.mode === 'new') {
    const base = req.copy ? JSON.parse(JSON.stringify(read_())) : {};
    let name = str_(req.name, 100) || FILE_NAME;
    if (!/\.json$/i.test(name)) name += '.json';
    const db = norm_(base);
    const f = DriveApp.createFile(name, JSON.stringify(db), 'application/json');
    props.setProperty('FILE_ID', f.getId());
    return db;
  }
  throw err_('bad', 'طريقة غير معروفة');
}
function read_() { return norm_(JSON.parse(file_().getBlob().getDataAsString('UTF-8') || '{}')); }
function write_(db) { file_().setContent(JSON.stringify(db)); }

function norm_(x) {
  x = (x && typeof x === 'object') ? x : {};
  LISTS.forEach(function (k) { if (!Array.isArray(x[k])) x[k] = []; });
  const s = x.settings = Object.assign({u: 0}, x.settings || {});
  s.brand = Object.assign({name: 'AFS Timesheet', logo: '', color: '#103c47'}, s.brand || {});
  s.perms = {admin: Object.assign({}, ADMIN_DEFAULT, (s.perms && s.perms.admin) || {})};
  s.defaults = Object.assign({monthly: 160, annual: 30, daily: 8}, s.defaults || {});
  if (!Array.isArray(s.holidays)) s.holidays = [];
  x.v = 4;
  x.developer = DEVELOPER_EMAIL.toLowerCase();
  const d = x.people.find(function (p) { return p.id === x.developer; });
  if (!d) {
    x.people.push({id: x.developer, email: x.developer, name: 'Developer', title: 'Developer', role: 'developer',
      monthly: 160, annual: 30, start: today_(), carry: 0, openingOT: 0, active: true, widgets: WIDGET_DEFAULT.slice(), u: Date.now()});
  } else { d.role = 'developer'; d.active = true; delete d.del; }
  x.people.forEach(function (p) { if (p.id !== x.developer && p.role === 'developer') p.role = 'admin'; });
  return x;
}

/* ---------- الصلاحيات ---------- */
function personOf_(db, e) { return db.people.find(function (p) { return p.id === e && !p.del; }); }
function roleOf_(db, e) { const p = personOf_(db, e); return (!p || p.active === false) ? '' : p.role; }
function can_(db, e, perm) {
  const r = roleOf_(db, e);
  if (r === 'developer') return true;
  if (r === 'admin') {
    const p = personOf_(db, e);
    const src = (p.perms && typeof p.perms === 'object') ? p.perms : db.settings.perms.admin; // صلاحيات خاصة بهذا الـ Admin أو الافتراضية
    return !!src[perm];
  }
  return false;
}
function canOn_(db, e, target, perm) { return can_(db, e, perm) && (target !== e || roleOf_(db, e) === 'developer'); }
function mstat_(db, e, m) { const r = db.months.find(function (x) { return x.id === e + '|' + m && !x.del; }); return r ? r.status : 'draft'; }

function view_(db, e) {
  if (!roleOf_(db, e)) throw err_('denied', 'الحساب غير مسجّل في النظام أو موقوف');
  const all = ['viewAll', 'approveTime', 'approveLeave', 'manageUsers'].some(function (k) { return can_(db, e, k); });
  if (all) return db;
  const mine = function (x) { return x.email === e; };
  return {v: db.v, developer: db.developer, settings: db.settings,
    people: db.people.filter(function (p) { return p.id === e; }),
    entries: db.entries.filter(mine), months: db.months.filter(mine), requests: db.requests.filter(mine)};
}

/* ---------- تطبيق العمليات ---------- */
function applyOp_(db, e, op) {
  if (!op || typeof op !== 'object') throw err_('bad', 'عملية غير صالحة');
  if (op.t === 'set') return set_(db, e, op.key, op.val || {});
  if (LISTS.indexOf(op.list) < 0 || !op.rec || typeof op.rec !== 'object') throw err_('bad', 'عملية غير صالحة');
  const arr = db[op.list];
  const id = op.list === 'people' ? String(op.rec.id || '').toLowerCase() : String(op.rec.id || '');
  const i = arr.findIndex(function (x) { return x.id === id; });
  const old = i < 0 ? null : arr[i];
  const rec = Object.assign({}, op.rec, {id: id});
  const fn = {people: person_, entries: entry_, months: month_, requests: request_}[op.list];
  const next = fn(db, e, rec, old);
  next.u = Date.now();
  if (i < 0) arr.push(next); else arr[i] = next;
}

function person_(db, e, rec, old) {
  const isDev = roleOf_(db, e) === 'developer';
  const tgtRole = old ? old.role : 'employee';
  if (!(isDev || (can_(db, e, 'manageUsers') && tgtRole === 'employee'))) {
    if (old && rec.id === e) return Object.assign({}, old, {widgets: widgets_(rec.widgets)});
    throw err_('perm', 'لا تملك صلاحية تعديل بيانات ' + (old ? old.name : rec.id));
  }
  if (!old && !EMAIL_RE.test(rec.id)) throw err_('bad', 'بريد غير صالح: ' + rec.id);
  const next = Object.assign({}, old || {id: rec.id, email: rec.id, active: true, widgets: WIDGET_DEFAULT.slice()}, {
    name: str_(rec.name, 80), title: str_(rec.title, 80),
    monthly: num_(rec.monthly, 1, 744), annual: num_(rec.annual, 0, 366),
    start: DATE_RE.test(rec.start) ? rec.start : (old ? old.start : ''),
    carry: num_(rec.carry, -1000, 1000), openingOT: num_(rec.openingOT, -10000, 10000),
    widgets: widgets_(rec.widgets !== undefined ? rec.widgets : (old && old.widgets))
  });
  if (!next.name) throw err_('bad', 'الاسم مطلوب');
  if (!next.start) throw err_('bad', 'تاريخ المباشرة مطلوب');
  if (tgtRole === 'developer') { next.role = 'developer'; next.active = true; }
  else { next.role = (isDev && rec.role === 'admin') ? 'admin' : (old && old.role === 'admin' && !isDev ? 'admin' : 'employee'); next.active = rec.active !== false; }
  if (next.role === 'admin' && isDev && rec.perms !== undefined) {
    if (rec.perms === null) delete next.perms;
    else { const a = {}; Object.keys(ADMIN_DEFAULT).forEach(function (k) { a[k] = !!(rec.perms && rec.perms[k]); }); next.perms = a; }
  }
  if (next.role !== 'admin') delete next.perms;
  delete next.del;
  return next;
}

function entry_(db, e, rec, old) {
  const date = String(rec.date || '');
  if (!DATE_RE.test(date)) throw err_('bad', 'تاريخ غير صالح');
  if (String(rec.email || '').toLowerCase() !== e || rec.id !== e + '|' + date || (old && old.email !== e))
    throw err_('perm', 'يمكنك تعديل التايم شيت الخاص بك فقط');
  const st = mstat_(db, e, date.slice(0, 7));
  if (st === 'pending' || st === 'approved') throw err_('locked', 'شهر ' + date.slice(0, 7) + ' مُرسَل أو معتمد ولا يمكن تعديله');
  if (rec.del) return Object.assign({}, old || {id: rec.id, email: e, date: date}, {del: true});
  if (!TIME_RE.test(rec.start) || !TIME_RE.test(rec.end)) throw err_('bad', 'وقت غير صالح في ' + date);
  return {id: rec.id, email: e, date: date, start: rec.start, end: rec.end, break: num_(rec.break, 0, 600), note: str_(rec.note, 500)};
}

function month_(db, e, rec, old) {
  const owner = String(rec.email || '').toLowerCase(), m = String(rec.month || '');
  if (!MONTH_RE.test(m) || rec.id !== owner + '|' + m || !personOf_(db, owner)) throw err_('bad', 'شهر غير صالح');
  const cur = old ? old.status : 'draft', to = rec.status, at = new Date().toISOString();
  const base = Object.assign({id: rec.id, email: owner, month: m}, old || {});
  if (owner === e && to === 'pending' && (cur === 'draft' || cur === 'rejected'))
    return Object.assign(base, {status: 'pending', note: '', by: '', at: at});
  if (canOn_(db, e, owner, 'approveTime')) {
    if (cur === 'pending' && (to === 'approved' || to === 'rejected'))
      return Object.assign(base, {status: to, note: str_(rec.note, 500), by: e, at: at});
    if (cur === 'approved' && to === 'draft')
      return Object.assign(base, {status: 'draft', note: str_(rec.note, 500) || 'أُعيد فتح الشهر', by: e, at: at});
  }
  throw err_('perm', 'لا يمكن تغيير حالة شهر ' + m);
}

function request_(db, e, rec, old) {
  if (!old) {
    if (String(rec.email || '').toLowerCase() !== e) throw err_('perm', 'يمكنك طلب إجازة لنفسك فقط');
    if (TYPES.indexOf(rec.type) < 0 || !DATE_RE.test(rec.from) || !DATE_RE.test(rec.to) || rec.from > rec.to) throw err_('bad', 'طلب إجازة غير صالح');
    if (!/^[A-Za-z0-9_\-]{6,64}$/.test(rec.id)) throw err_('bad', 'معرّف غير صالح');
    return {id: rec.id, email: e, type: rec.type, from: rec.from, to: rec.to, note: str_(rec.note, 500),
      status: 'pending', review: '', created: new Date().toISOString()};
  }
  const cur = old.status, to = rec.status;
  if (old.email === e) {
    if (to === 'cancelled' && (cur === 'pending' || cur === 'proposed')) return Object.assign({}, old, {status: 'cancelled'});
    if (cur === 'proposed' && to === 'approved')
      return Object.assign({}, old, {from: old.propFrom, to: old.propTo, status: 'approved', review: str_(rec.review, 500)});
  }
  if (canOn_(db, e, old.email, 'approveLeave')) {
    const review = str_(rec.review, 500);
    if (cur === 'pending' && (to === 'approved' || to === 'rejected')) return Object.assign({}, old, {status: to, review: review, by: e});
    if (cur === 'pending' && to === 'proposed') {
      if (!DATE_RE.test(rec.propFrom) || !DATE_RE.test(rec.propTo) || rec.propFrom > rec.propTo) throw err_('bad', 'الموعد المقترح غير صالح');
      return Object.assign({}, old, {status: 'proposed', propFrom: rec.propFrom, propTo: rec.propTo, review: review, by: e});
    }
    if (cur === 'approved' && to === 'cancelled') return Object.assign({}, old, {status: 'cancelled', review: review, by: e});
  }
  throw err_('perm', 'لا يمكن تنفيذ هذا الإجراء على طلب الإجازة');
}

function set_(db, e, key, val) {
  const s = db.settings;
  if (key === 'perms') {
    if (roleOf_(db, e) !== 'developer') throw err_('perm', 'تعديل الصلاحيات للمطوّر فقط');
    const a = {};
    Object.keys(ADMIN_DEFAULT).forEach(function (k) { a[k] = !!(val.admin && val.admin[k]); });
    s.perms = {admin: a};
  } else if (key === 'defaults') {
    if (!can_(db, e, 'editSettings')) throw err_('perm', 'لا تملك صلاحية تعديل القواعد');
    s.defaults = {daily: num_(val.daily, 1, 24), monthly: num_(val.monthly, 1, 744), annual: num_(val.annual, 0, 366)};
  } else if (key === 'holidays') {
    if (!can_(db, e, 'editSettings')) throw err_('perm', 'لا تملك صلاحية تعديل العطل');
    if (!Array.isArray(val) || val.length > 300) throw err_('bad', 'قائمة عطل غير صالحة');
    s.holidays = val.filter(function (h) { return h && DATE_RE.test(h.date); }).map(function (h) { return {date: h.date, name: str_(h.name, 80)}; });
  } else if (key === 'brand') {
    if (!can_(db, e, 'editBrand')) throw err_('perm', 'لا تملك صلاحية تغيير الهوية');
    const logo = String(val.logo || '');
    if (logo && (!/^data:image\/(png|jpeg|webp);base64,/.test(logo) || logo.length > 400000)) throw err_('bad', 'صورة الشعار غير صالحة أو كبيرة جداً');
    s.brand = {name: str_(val.name, 40) || 'AFS Timesheet', color: /^#[0-9a-fA-F]{6}$/.test(val.color) ? val.color : '#103c47', logo: logo};
  } else throw err_('bad', 'إعداد غير معروف');
  s.u = Date.now();
}

/* ---------- أدوات ---------- */
function str_(v, max) { return String(v == null ? '' : v).trim().slice(0, max); }
function num_(v, min, max) { const n = Number(v); if (!isFinite(n) || n < min || n > max) throw err_('bad', 'قيمة رقمية غير صالحة'); return n; }
function widgets_(w) { return Array.isArray(w) ? w.filter(function (k) { return /^[a-z]{1,20}$/.test(k); }).slice(0, 20) : WIDGET_DEFAULT.slice(); }
function today_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function err_(code, msg) { const e = new Error(msg); e.code = code; return e; }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
