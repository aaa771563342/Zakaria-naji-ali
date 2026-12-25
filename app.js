var deferredInstall = null;
window.addEventListener("beforeinstallprompt", function (e) {
  e.preventDefault();
  deferredInstall = e;
  document.querySelectorAll("[data-install]").forEach(function (el) {
    el.classList.remove("hidden");
  });
});

document.addEventListener("click", function (e) {
  var target = e.target;
  if (!target || !target.closest) return;
  var installBtn = target.closest("[data-install]");
  if (installBtn && deferredInstall) {
    e.preventDefault();
    deferredInstall.prompt();
    deferredInstall = null;
    installBtn.classList.add("hidden");
  }
});

function numValue(form, name) {
  var el = form.querySelector('[name="' + name + '"]');
  if (!el) return 0;
  var v = parseFloat(el.value);
  return isFinite(v) ? v : 0;
}

// حساب مبلغ البيع تلقائياً من مدة العمل وسعر الساعة الحالي.
function recalculateSaleAmount(form) {
  var rate = parseFloat(form.getAttribute("data-hourly-rate") || "0");
  var minutes = Math.round(numValue(form, "hours") * 60) + Math.round(numValue(form, "minutes"));
  var amount = Math.round(rate * minutes / 60);
  var due = form.querySelector('[name="amount_due"]');
  if (due && due.hasAttribute("readonly")) due.value = String(amount);
}

// حساب المبلغ المتبقي تلقائياً في نموذج المبيعات.
document.addEventListener("input", function (e) {
  var el = e.target;
  if (!el || !el.closest) return;

  var saleForm = el.closest("[data-amount-form]");
  if (saleForm) {
    if (el.name === "hours" || el.name === "minutes") recalculateSaleAmount(saleForm);
    var out = saleForm.querySelector("[data-remaining]");
    if (out) {
      var rest = numValue(saleForm, "amount_due") - numValue(saleForm, "amount_paid");
      out.textContent = (Math.round(rest * 100) / 100).toLocaleString("en-US");
    }
    return;
  }

  // حساب إجمالي تكلفة الديزل = الكمية × سعر اللتر.
  var dieselForm = el.closest("[data-diesel-form]");
  if (dieselForm && (el.name === "liters" || el.name === "price")) {
    var totalEl = dieselForm.querySelector('[name="total_cost"]');
    var liters = numValue(dieselForm, "liters");
    var price = numValue(dieselForm, "price");
    if (totalEl && liters > 0 && price > 0) totalEl.value = Math.round(liters * price * 100) / 100;
  }
});

/* وضع العمل دون اتصال: طابور محلي منفصل لكل حساب + منع تكرار الإرسال عبر client_ref. */
(function () {
  var holder = document.querySelector("[data-user-id]");
  if (!holder || !window.indexedDB) return;
  var userId = String(holder.getAttribute("data-user-id") || "");
  var role = String(holder.getAttribute("data-user-role") || "");
  var dbPromise = new Promise(function (resolve, reject) {
    var req = indexedDB.open("idara-mashareeh-offline-v1", 2);
    req.onupgradeneeded = function (event) {
      var db = req.result;
      var tx = req.transaction;
      if (!db.objectStoreNames.contains("queue")) {
        var store = db.createObjectStore("queue", { keyPath: "id" });
        store.createIndex("userId", "userId", { unique: false });
        store.createIndex("role", "role", { unique: false });
        store.createIndex("createdAt", "createdAt", { unique: false });
      } else {
        var queue = tx.objectStore("queue");
        if (!queue.indexNames.contains("userId")) queue.createIndex("userId", "userId", { unique: false });
        if (!queue.indexNames.contains("role")) queue.createIndex("role", "role", { unique: false });
        if (!queue.indexNames.contains("createdAt")) queue.createIndex("createdAt", "createdAt", { unique: false });
      }
      if (!db.objectStoreNames.contains("snapshots")) {
        var snapshots = db.createObjectStore("snapshots", { keyPath: "key" });
        snapshots.createIndex("userId", "userId", { unique: false });
        snapshots.createIndex("role", "role", { unique: false });
        snapshots.createIndex("updatedAt", "updatedAt", { unique: false });
      }
      if (!db.objectStoreNames.contains("meta")) {
        var meta = db.createObjectStore("meta", { keyPath: "key" });
        meta.createIndex("userId", "userId", { unique: false });
      }
      if (!db.objectStoreNames.contains("conflicts")) {
        var conflicts = db.createObjectStore("conflicts", { keyPath: "id" });
        conflicts.createIndex("userId", "userId", { unique: false });
        conflicts.createIndex("createdAt", "createdAt", { unique: false });
      }
    };
    req.onblocked = function () {
      console.warn("تحديث قاعدة التخزين المحلي ينتظر إغلاق نسخة قديمة من التطبيق.");
    };
    req.onsuccess = function () { resolve(req.result); };
    req.onerror = function () { reject(req.error); };
  });
  function allMine() {
    return dbPromise.then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction("queue", "readonly");
        var req = tx.objectStore("queue").getAll();
        req.onsuccess = function () { resolve((req.result || []).filter(function (x) { return x.userId === userId; })); };
        req.onerror = function () { reject(req.error); };
      });
    });
  }
  function put(item) {
    return dbPromise.then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction("queue", "readwrite");
        tx.objectStore("queue").put(item);
        tx.oncomplete = resolve; tx.onerror = function () { reject(tx.error); };
      });
    });
  }
  function remove(id) {
    return dbPromise.then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction("queue", "readwrite");
        tx.objectStore("queue").delete(id);
        tx.oncomplete = resolve; tx.onerror = function () { reject(tx.error); };
      });
    });
  }
  function status() {
    allMine().then(function (items) {
      var old = document.getElementById("offline-status");
      if (old) old.remove();
      if (!items.length) return;
      var bar = document.createElement("div");
      bar.id = "offline-status";
      bar.className = "alert mb-3";
      bar.textContent = "لديك " + items.length + " تسجيل محفوظ على هذا الهاتف بانتظار المزامنة.";
      var main = document.querySelector("main");
      if (main) main.insertBefore(bar, main.firstChild);
    }).catch(function () {});
  }
  function sync() {
    if (!navigator.onLine) return;
    allMine().then(function (items) {
      return items.reduce(function (chain, item) {
        return chain.then(function () {
          if (item.role !== role) return;
          var body = new FormData();
          Object.keys(item.fields).forEach(function (k) { body.append(k, item.fields[k]); });
          body.set("client_ref", item.id);
          return fetch(item.path, { method: "POST", body: body, credentials: "same-origin", redirect: "follow" })
            .then(function (response) {
              if (response.ok && response.status !== 401 && response.status !== 403 && !response.redirected && response.headers.get("X-App-Action-Saved") === "1" && !/\\/login(?:[?#]|$)/i.test(response.url || "")) return remove(item.id);
              throw new Error("تعذر قبول التسجيل");
            });
        });
      }, Promise.resolve());
    }).then(status).catch(status);
  }
  document.addEventListener("submit", function (event) {
    var form = event.target;
    if (!form || !form.matches || !form.matches('form[hx-post="/sales"],form[hx-post="/diesel"]')) return;
    if (navigator.onLine) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    var path = form.getAttribute("hx-post");
    var allowed = role === "manager" || (path === "/sales" && role === "sales") || (path === "/diesel" && role === "diesel");
    if (!allowed) {
      alert("هذه العملية غير متاحة حسب صلاحية حسابك.");
      return;
    }
    var fields = {};
    new FormData(form).forEach(function (value, key) { fields[key] = String(value); });
    var id = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : ("offline-" + Date.now() + "-" + Math.random().toString(16).slice(2));
    put({ id: id, userId: userId, role: role, path: path, fields: fields, createdAt: new Date().toISOString() })
      .then(function () {
        var box = document.getElementById("msg");
        if (box) box.textContent = "تم حفظ التسجيل على هذا الهاتف. سيُرسل تلقائياً عند عودة الإنترنت.";
        form.reset();
        status();
      }).catch(function () { alert("تعذر الحفظ المحلي. لا تغلق الصفحة وحاول مجدداً."); });
  }, true);
  window.addEventListener("online", sync);
  window.addEventListener("pageshow", function () { status(); sync(); });
  status();
  if (navigator.onLine) sync();
})();


// أزرار الزيادة والنقصان في مدة معاملة العميل.
document.addEventListener("click", function (e) {
  var button = e.target && e.target.closest ? e.target.closest("[data-hours-step]") : null;
  if (!button) return;
  var form = button.closest("form");
  var input = form && form.querySelector("[data-hours-input]");
  if (!input) return;
  e.preventDefault();
  var current = parseFloat(input.value || "0");
  var step = parseFloat(button.getAttribute("data-hours-step") || "0");
  var next = Math.max(0, Math.round((current + step) * 2) / 2);
  input.value = String(next);
  input.dispatchEvent(new Event("input", { bubbles: true }));
});


// نسخ رمز دخول العامل من إشعار المدير.
document.addEventListener("click", function (event) {
  var button = event.target && event.target.closest ? event.target.closest("[data-copy-text]") : null;
  if (!button) return;
  var value = button.getAttribute("data-copy-text") || "";
  function copied() {
    button.textContent = "تم النسخ";
    button.disabled = true;
    setTimeout(function () { button.disabled = false; button.textContent = "نسخ الرمز"; }, 1800);
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(value).then(copied).catch(function () { window.prompt("انسخ رمز العامل:", value); });
  } else {
    window.prompt("انسخ رمز العامل:", value);
  }
});

// إعداد المظهر وتنبيه المتصفح من صفحة الضبط.
document.addEventListener("change", function (event) {
  var el = event.target;
  if (!el) return;
  if (el.matches("[data-theme-setting]")) {
    var theme = el.value === "dark" ? "dark" : "light";
    try { localStorage.setItem("theme", theme); } catch (e) {}
    document.documentElement.setAttribute("data-theme", theme);
  }
  if (el.matches("[data-notifications-setting]")) {
    try { localStorage.setItem("worker-code-notifications", el.checked ? "1" : "0"); } catch (e) {}
    if (el.checked && "Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().then(function () {});
    }
  }
});

// إظهار تنبيه متصفح اختياري عند وصول إشعار رمز عامل، مع بقاء الرمز داخل التطبيق.
document.addEventListener("htmx:afterSwap", function (event) {
  var root = event.target;
  if (!root || !root.querySelector) return;
  var notice = root.matches && root.matches(".worker-code-notice") ? root : root.querySelector(".worker-code-notice");
  if (!notice) return;
  var enabled = false;
  try { enabled = localStorage.getItem("worker-code-notifications") === "1"; } catch (e) {}
  if (!enabled || !("Notification" in window) || Notification.permission !== "granted") return;
  var title = notice.getAttribute("data-notification-title") || "رمز دخول عامل جديد";
  try { new Notification(title, { body: "تم إنشاء رمز دخول. افتح التطبيق لنسخه وإرساله للعامل." }); } catch (e) {}
});

document.addEventListener("submit", function (event) {
  var form = event.target;
  if (!form || !form.matches || !form.matches('form[hx-post="/settings"]')) return;
  var checkbox = form.querySelector("[data-notifications-setting]");
  if (checkbox) {
    try { localStorage.setItem("worker-code-notifications", checkbox.checked ? "1" : "0"); } catch (e) {}
    if (checkbox.checked && "Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().then(function () {});
    }
  }
});

(function () {
  var preference = document.querySelector('[data-theme-setting]');
  if (!preference) return;
  var theme = preference.value === 'dark' ? 'dark' : 'light';
  try { localStorage.setItem('theme', theme); } catch (e) {}
  document.documentElement.setAttribute('data-theme', theme);
})();

(function () {
  var checkbox = document.querySelector('[data-notifications-setting]');
  if (!checkbox) return;
  try { localStorage.setItem('worker-code-notifications', checkbox.checked ? '1' : '0'); } catch (e) {}
})();


// اختيار جهة اتصال من الهاتف — لا تُقرأ قائمة الأسماء إلا بعد ضغط العامل على الزر.
document.addEventListener("click", function (event) {
  var button = event.target && event.target.closest ? event.target.closest("[data-contact-picker]") : null;
  if (!button) return;
  event.preventDefault();
  var nameTarget = button.getAttribute("data-name-target");
  var phoneTarget = button.getAttribute("data-phone-target");
  var form = button.closest("form");
  var nameInput = form && form.querySelector(nameTarget || "");
  var phoneInput = form && form.querySelector(phoneTarget || "");
  if (!nameInput || !phoneInput) return;
  if (!navigator.contacts || typeof navigator.contacts.select !== "function") {
    var msg = document.getElementById("msg");
    if (msg) msg.textContent = "اختيار جهات الاتصال غير مدعوم في هذا المتصفح. يمكنك كتابة الاسم والرقم يدوياً.";
    else window.alert("اختيار جهات الاتصال غير مدعوم في هذا المتصفح. أدخل الاسم والرقم يدوياً.");
    return;
  }
  navigator.contacts.select(["name", "tel"], { multiple: false }).then(function (contacts) {
    if (!contacts || !contacts.length) return;
    var contact = contacts[0] || {};
    var names = Array.isArray(contact.name) ? contact.name : [];
    var phones = Array.isArray(contact.tel) ? contact.tel : [];
    if (names.length) nameInput.value = String(names[0] || "").trim();
    if (phones.length) phoneInput.value = String(phones[0] || "").trim();
    nameInput.dispatchEvent(new Event("input", { bubbles: true }));
    phoneInput.dispatchEvent(new Event("input", { bubbles: true }));
  }).catch(function (error) {
    if (error && error.name !== "AbortError") {
      var msg = document.getElementById("msg");
      if (msg) msg.textContent = "تعذر فتح جهات الاتصال. يمكنك إدخال البيانات يدوياً.";
    }
  });
});
