/**
 * الخادم الخلفي لموقع متجر النجم ⭐
 * يتصل بملف Google Sheets المحدد لإدارة تسجيل المستخدمين والدخول.
 */

const SPREADSHEET_ID = '1ou1yulTl62QVNBLnK_uqM6qA7yb1n6JjeR6629Fpz3s';
const SHEET_NAME = 'Users';
const MAX_LOGIN_ATTEMPTS = 5;       // الحد الأقصى للمحاولات الفاشلة
const LOCKOUT_TIME_SECONDS = 300;   // مدة الحظر (5 دقائق)

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return createJsonResponse({ success: false, message: 'لا توجد بيانات مرسلة.' });
    }

    const data = JSON.parse(e.postData.contents);
    const action = data.action;

    if (action === 'register') {
      return handleRegister(data);
    } else if (action === 'login') {
      return handleLogin(data);
    } else {
      return createJsonResponse({ success: false, message: 'إجراء غير معروف.' });
    }
  } catch (error) {
    return createJsonResponse({ success: false, message: 'حدث خطأ في الخادم: ' + error.message });
  }
}

function doGet() {
  return createJsonResponse({ success: true, message: 'واجهة برمجة التطبيقات لمتجر النجم تعمل بنجاح!' });
}

function handleRegister(data) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);

    const fullName = sanitize(data.fullName);
    const email = sanitize(data.email).toLowerCase();
    const phone = sanitize(data.phone);
    const password = String(data.password || '');

    if (!fullName || fullName.length < 3) {
      return createJsonResponse({ success: false, message: 'يرجى إدخال الاسم الكامل بشكل صحيح (3 أحرف على الأقل).' });
    }
    if (!isValidEmail(email)) {
      return createJsonResponse({ success: false, message: 'صيغة البريد الإلكتروني غير صحيحة.' });
    }
    if (!phone || phone.length < 8) {
      return createJsonResponse({ success: false, message: 'يرجى إدخال رقم هاتف صحيح.' });
    }
    if (password.length < 6) {
      return createJsonResponse({ success: false, message: 'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.' });
    }

    const sheet = getOrCreateUsersSheet();
    const rows = sheet.getDataRange().getValues();

    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][2]).toLowerCase() === email) {
        return createJsonResponse({ success: false, message: 'هذا البريد الإلكتروني مسجل بالفعل. يرجى تسجيل الدخول.' });
      }
    }

    const userId = 'USR-' + Utilities.getUuid().slice(0, 8).toUpperCase();
    const salt = Utilities.getUuid().replace(/-/g, '');
    const passwordHash = hashPassword(password, salt);
    const createdAt = new Date().toISOString();

    sheet.appendRow([userId, fullName, email, phone, passwordHash, salt, createdAt]);

    return createJsonResponse({
      success: true,
      message: 'تم إنشاء حسابك بنجاح! جاري تحويلك لتسجيل الدخول...'
    });

  } catch (err) {
    return createJsonResponse({ success: false, message: 'فشل تسجيل الحساب: ' + err.message });
  } finally {
    lock.releaseLock();
  }
}

function handleLogin(data) {
  const email = sanitize(data.email).toLowerCase();
  const password = String(data.password || '');

  if (!isValidEmail(email) || !password) {
    return createJsonResponse({ success: false, message: 'يرجى إدخال البريد الإلكتروني وكلمة المرور.' });
  }

  const cache = CacheService.getScriptCache();
  const attemptKey = 'login_attempts_' + email;
  const attempts = Number(cache.get(attemptKey) || 0);

  if (attempts >= MAX_LOGIN_ATTEMPTS) {
    return createJsonResponse({
      success: false,
      message: 'تم إيقاف المحاولات مؤقتاً بسبب كثرة المحاولات الخاطئة. يرجى الانتظار 5 دقائق.'
    });
  }

  const sheet = getOrCreateUsersSheet();
  const rows = sheet.getDataRange().getValues();

  let userFound = null;
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][2]).toLowerCase() === email) {
      userFound = {
        userId: rows[i][0],
        fullName: rows[i][1],
        email: rows[i][2],
        phone: rows[i][3],
        passwordHash: rows[i][4],
        salt: rows[i][5]
      };
      break;
    }
  }

  if (!userFound) {
    incrementLoginAttempts(cache, attemptKey, attempts);
    return createJsonResponse({ success: false, message: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.' });
  }

  const calculatedHash = hashPassword(password, userFound.salt);
  if (calculatedHash !== userFound.passwordHash) {
    incrementLoginAttempts(cache, attemptKey, attempts);
    return createJsonResponse({ success: false, message: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.' });
  }

  cache.remove(attemptKey);

  return createJsonResponse({
    success: true,
    message: 'تم تسجيل الدخول بنجاح!',
    user: {
      userId: userFound.userId,
      fullName: userFound.fullName,
      email: userFound.email
    }
  });
}

function hashPassword(password, salt) {
  let value = salt + ':' + password + ':' + salt;
  for (let i = 0; i < 1000; i++) {
    const rawHash = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value, Utilities.Charset.UTF_8);
    value = rawHash.map(function(byte) {
      const v = (byte < 0) ? 256 + byte : byte;
      return ('0' + v.toString(16)).slice(-2);
    }).join('');
  }
  return value;
}

function incrementLoginAttempts(cache, key, currentAttempts) {
  cache.put(key, String(currentAttempts + 1), LOCKOUT_TIME_SECONDS);
}

function getOrCreateUsersSheet() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    const headers = ['User ID', 'Full Name', 'Email', 'Phone', 'Password Hash', 'Salt', 'Created At'];
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#111111').setFontColor('#D4AF37');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function sanitize(str) {
  return String(str || '').trim();
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function createJsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}
