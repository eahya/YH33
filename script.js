/**
 * ⚠️ هام جداً: ضع هنا رابط نشر تطبيق الويب من Google Apps Script
 * يجب أن ينتهي الرابط بـ /exec
 */
const APPS_SCRIPT_URL = 'ضع_رابط_نشر_Apps_Script_هنا';

const loginView = document.getElementById('loginView');
const signupView = document.getElementById('signupView');
const welcomeView = document.getElementById('welcomeView');

document.getElementById('goToSignup').addEventListener('click', () => switchView(signupView));
document.getElementById('goToLogin').addEventListener('click', () => switchView(loginView));
document.getElementById('logoutBtn').addEventListener('click', handleLogout);

function switchView(targetView) {
  [loginView, signupView, welcomeView].forEach(v => v.classList.remove('active'));
  targetView.classList.add('active');
  clearAlert('loginAlert');
  clearAlert('signupAlert');
}

document.querySelectorAll('.toggle-password').forEach(btn => {
  btn.addEventListener('click', () => {
    const input = document.getElementById(btn.dataset.target);
    const isPassword = input.type === 'password';
    input.type = isPassword ? 'text' : 'password';
    btn.style.color = isPassword ? '#d4af37' : '#a3a3a3';
  });
});

function showAlert(id, message, type) {
  const el = document.getElementById(id);
  el.textContent = message;
  el.className = `alert ${type}`;
}

function clearAlert(id) {
  const el = document.getElementById(id);
  el.textContent = '';
  el.className = 'alert';
}

function setLoading(button, isLoading, defaultText) {
  button.disabled = isLoading;
  button.classList.toggle('loading', isLoading);
  button.querySelector('.btn-text').textContent = isLoading ? 'جاري التنفيذ...' : defaultText;
}

function checkScriptUrl(alertId) {
  if (!APPS_SCRIPT_URL || APPS_SCRIPT_URL.includes('ضع_رابط')) {
    showAlert(alertId, 'يرجى وضع رابط نشر Google Apps Script داخل المتغير APPS_SCRIPT_URL في ملف script.js.', 'error');
    return false;
  }
  return true;
}

document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  clearAlert('loginAlert');

  if (!checkScriptUrl('loginAlert')) return;

  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  const loginBtn = document.getElementById('loginBtn');

  if (!email || !password) {
    showAlert('loginAlert', 'يرجى إدخال البريد الإلكتروني وكلمة المرور.', 'error');
    return;
  }

  setLoading(loginBtn, true, 'تسجيل الدخول');

  try {
    const response = await fetch(APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'login', email, password })
    });

    const result = await response.json();

    if (result.success) {
      showAlert('loginAlert', result.message, 'success');
      sessionStorage.setItem('starStoreUser', JSON.stringify(result.user));
      setTimeout(() => renderWelcome(result.user), 600);
    } else {
      showAlert('loginAlert', result.message || 'فشل تسجيل الدخول.', 'error');
    }
  } catch (err) {
    showAlert('loginAlert', 'تعذر الاتصال بالخادم. تأكد من صحة رابط النشر واتصالك بالإنترنت.', 'error');
  } finally {
    setLoading(loginBtn, false, 'تسجيل الدخول');
  }
});

document.getElementById('signupForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  clearAlert('signupAlert');

  if (!checkScriptUrl('signupAlert')) return;

  const fullName = document.getElementById('signupName').value.trim();
  const email = document.getElementById('signupEmail').value.trim();
  const phone = document.getElementById('signupPhone').value.trim();
  const password = document.getElementById('signupPassword').value;
  const confirmPassword = document.getElementById('signupConfirmPassword').value;
  const signupBtn = document.getElementById('signupBtn');

  if (fullName.length < 3) {
    showAlert('signupAlert', 'يرجى إدخال الاسم الكامل (3 أحرف على الأقل).', 'error');
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showAlert('signupAlert', 'يرجى إدخال بريد إلكتروني صحيح.', 'error');
    return;
  }
  if (phone.length < 8) {
    showAlert('signupAlert', 'يرجى إدخال رقم هاتف صحيح.', 'error');
    return;
  }
  if (password.length < 6) {
    showAlert('signupAlert', 'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.', 'error');
    return;
  }
  if (password !== confirmPassword) {
    showAlert('signupAlert', 'كلمة المرور وتأكيد كلمة المرور غير متطابقتين.', 'error');
    return;
  }

  setLoading(signupBtn, true, 'إنشاء حساب');

  try {
    const response = await fetch(APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'register',
        fullName,
        email,
        phone,
        password
      })
    });

    const result = await response.json();

    if (result.success) {
      showAlert('signupAlert', result.message, 'success');
      document.getElementById('signupForm').reset();
      setTimeout(() => {
        document.getElementById('loginEmail').value = email;
        switchView(loginView);
        showAlert('loginAlert', 'تم إنشاء حسابك! يمكنك الآن تسجيل الدخول.', 'success');
      }, 1800);
    } else {
      showAlert('signupAlert', result.message || 'حدث خطأ أثناء إنشاء الحساب.', 'error');
    }
  } catch (err) {
    showAlert('signupAlert', 'تعذر الاتصال بالخادم. تأكد من صحة رابط النشر واتصالك بالإنترنت.', 'error');
  } finally {
    setLoading(signupBtn, false, 'إنشاء حساب');
  }
});

function renderWelcome(user) {
  document.getElementById('welcomeUserName').textContent = user.fullName;
  document.getElementById('welcomeUserEmail').textContent = user.email;
  document.getElementById('welcomeUserId').textContent = user.userId;
  switchView(welcomeView);
}

function handleLogout() {
  sessionStorage.removeItem('starStoreUser');
  document.getElementById('loginForm').reset();
  switchView(loginView);
}

window.addEventListener('DOMContentLoaded', () => {
  const savedUser = sessionStorage.getItem('starStoreUser');
  if (savedUser) {
    try {
      renderWelcome(JSON.parse(savedUser));
    } catch (_) {
      sessionStorage.removeItem('starStoreUser');
    }
  }
});
