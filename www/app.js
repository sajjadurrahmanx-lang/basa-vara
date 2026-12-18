(function () {
  "use strict";

  var KEY = "mudi-dokan-ledger-v1";
  var appScriptUrl = document.currentScript.src;
  var state = load();
  var active = "home";
  var toastTimer;
  var installPromptEvent = null;
  var appInstalled = false;
  var tabs = [
    ["home", "হোম", "⌂"],
    ["sale", "বিক্রি", "↗"],
    ["purchase", "কেনা", "↙"],
    ["ledger", "বাকি খাতা", "৳"],
    ["stock", "পণ্য", "▦"]
  ];

  function load() {
    var raw;
    try {
      raw = localStorage.getItem(KEY);
    } catch (error) {
      return { products: [], entries: [], openingCash: 0, storageError: true };
    }
    try {
      var value = JSON.parse(raw || "{}");
      if (!value || typeof value !== "object" || (value.products != null && !Array.isArray(value.products)) || (value.entries != null && !Array.isArray(value.entries))) throw new Error("Invalid saved data");
      return {
        products: Array.isArray(value.products) ? value.products : [],
        entries: Array.isArray(value.entries) ? value.entries : [],
        openingCash: num(value.openingCash),
        storageError: false
      };
    } catch (error) {
      return { products: [], entries: [], openingCash: 0, storageError: true };
    }
  }

  function persist() {
    if (state.storageError) {
      notify("সংরক্ষিত তথ্য পড়া যাচ্ছে না। আগে সঠিক ব্যাকআপ ফিরিয়ে আনুন; নতুন তথ্য সংরক্ষণ বন্ধ আছে।", true);
      return false;
    }
    try {
      localStorage.setItem(KEY, JSON.stringify({ products: state.products, entries: state.entries, openingCash: state.openingCash }));
      return true;
    } catch (error) {
      notify("তথ্য সংরক্ষণ হয়নি। ফোনের জায়গা খালি আছে কি না দেখুন।", true);
      return false;
    }
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (char) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
    });
  }

  function amount(value) {
    return (Number(value) || 0).toLocaleString("bn-BD", { maximumFractionDigits: 2 });
  }

  function money(value) {
    return amount(value) + " ৳";
  }

  function num(value) {
    var parsed = Number(value);
    return Number.isFinite(parsed) ? Math.round((parsed + Number.EPSILON) * 100) / 100 : 0;
  }

  function today() {
    var date = new Date();
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
  }

  function dateLabel(value) {
    if (!value) return "";
    var parts = value.split("-");
    return parts.length === 3 ? parts[2] + "/" + parts[1] + "/" + parts[0] : value;
  }

  function notify(message, error) {
    var box = document.getElementById("toast");
    if (!box) return;
    box.textContent = message;
    box.className = "toast show" + (error ? " error" : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { box.className = "toast"; }, 2800);
  }

  function isAppInstalled() {
    var standalone = window.matchMedia && window.matchMedia("(display-mode: standalone)").matches;
    return appInstalled || standalone || navigator.standalone === true;
  }

  function updateInstallUi() {
    var button = document.querySelector('[data-action="install-app"]');
    if (button) button.hidden = isAppInstalled();
  }

  function showInstallGuide() {
    var modal = document.getElementById("modal");
    if (!modal) return;
    modal.innerHTML = '<div class="modal-backdrop" data-action="backdrop"><section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="install-title" aria-describedby="install-intro"><div class="modal-heading"><div><p class="eyebrow">ফোনে অ্যাপ ব্যবহার</p><h2 id="install-title">Browser থেকে ইনস্টল করুন</h2></div><button type="button" class="icon-button" data-action="close-modal" aria-label="বন্ধ করুন">×</button></div><p id="install-intro">Install করতে অ্যাপটি HTTPS ওয়েবসাইটে খুলুন। শুধু কম্পিউটারের file:// ঠিকানা থেকে PWA install হবে না।</p><ol class="install-steps"><li><strong>Android:</strong> Chrome-এ অ্যাপ খুলে “ইনস্টল” চাপুন; না এলে ⋮ মেনু থেকে “Install app” বা “Add to Home screen” বাছুন।</li><li><strong>iPhone/iPad:</strong> Safari-তে অ্যাপ খুলে Share → “Add to Home Screen” চাপুন।</li><li><strong>কম্পিউটার:</strong> Chrome/Edge-এর address bar-এর Install চিহ্ন বা browser menu-তে “Install” বাছুন।</li></ol><p class="install-note">অ্যাপ install হলেও হিসাব এই browser/device-এই থাকে। অন্য ফোনে নিতে আগে Backup ডাউনলোড করে রাখুন।</p><div class="modal-actions"><button type="button" class="primary-button" data-action="close-modal">বুঝেছি</button></div></section></div>';
    var closeButton = modal.querySelector('[data-action="close-modal"]');
    if (closeButton) closeButton.focus();
  }

  function installApp() {
    if (!installPromptEvent) {
      showInstallGuide();
      return;
    }

    var promptEvent = installPromptEvent;
    installPromptEvent = null;
    try {
      var promptResult = promptEvent.prompt();
      Promise.resolve(promptResult).then(function () {
        return promptEvent.userChoice;
      }).then(function (choice) {
        if (!choice || (choice.outcome !== "accepted" && choice.outcome !== "dismissed")) {
          throw new Error("Browser did not return an install choice.");
        }
        if (choice.outcome === "accepted") {
          appInstalled = true;
          updateInstallUi();
          notify("অ্যাপ ইনস্টল হয়েছে।");
        } else {
          notify("ইনস্টল বাতিল হয়েছে। চাইলে পরে আবার চেষ্টা করুন।");
        }
      }).catch(function (error) {
        notify("Browser-এর install prompt খোলা যায়নি: " + error.message, true);
        showInstallGuide();
      });
    } catch (error) {
      notify("Browser-এর install prompt খোলা যায়নি: " + error.message, true);
      showInstallGuide();
    }
  }

  function allBalances() {
    var parties = {};
    state.entries.forEach(function (entry) {
      if (!entry.party) return;
      var item = parties[entry.party] || { name: entry.party, customer: 0, supplier: 0 };
      if (entry.type === "sale") item.customer += num(entry.due);
      if (entry.type === "receive") item.customer -= num(entry.total);
      if (entry.type === "purchase") item.supplier += num(entry.due);
      if (entry.type === "pay") item.supplier -= num(entry.total);
      parties[entry.party] = item;
    });
    return Object.keys(parties).map(function (name) { return parties[name]; });
  }

  function summary() {
    var date = today();
    var result = { cash: num(state.openingCash), todaySales: 0, todayPurchases: 0, receivable: 0, payable: 0, profit: 0, todayProfit: 0, profitMargin: 0 };
    state.entries.forEach(function (entry) {
      var total = num(entry.total);
      if (entry.type === "sale") {
        result.cash += num(entry.paid);
        result.profit += num(entry.profit);
        if (entry.date === date) {
          result.todaySales += total;
          result.todayProfit += num(entry.profit);
        }
      } else if (entry.type === "purchase") {
        result.cash -= num(entry.paid);
        if (entry.date === date) result.todayPurchases += total;
      } else if (entry.type === "receive") result.cash += total;
      else if (entry.type === "pay") result.cash -= total;
    });
    allBalances().forEach(function (party) {
      result.receivable += Math.max(0, party.customer);
      result.payable += Math.max(0, party.supplier);
    });
    Object.keys(result).forEach(function (key) { result[key] = num(result[key]); });
    result.profitMargin = result.todaySales > 0 ? num(result.todayProfit / result.todaySales * 100) : 0;
    return result;
  }

  function pageTitle() {
    return { home: "আজকের হিসাব", sale: "নতুন বিক্রি", purchase: "নতুন কেনা", ledger: "বাকি খাতা", stock: "পণ্য ও মজুত" }[active];
  }

  function render() {
    var data = summary();
    var nav = tabs.map(function (tab) {
      return '<button class="nav-item' + (active === tab[0] ? " selected" : "") + '" data-tab="' + tab[0] + '"><span class="nav-icon">' + tab[2] + '</span><span>' + tab[1] + '</span></button>';
    }).join("");
    document.getElementById("app").innerHTML =
      '<header class="topbar"><div class="brand"><div class="brand-mark">দো</div><div><strong>দোকান হিসাব</strong><small>মুদি দোকানের ডিজিটাল খাতা</small></div></div><div class="top-actions"><button class="icon-button" data-action="import" aria-label="ব্যাকআপ ফিরিয়ে আনুন">⇩</button><button class="icon-button" data-action="backup" aria-label="ব্যাকআপ ডাউনলোড">⇧</button><input id="import-file" type="file" accept=".json,application/json" hidden></div></header>' +
      '<main><div class="page-heading"><div><p class="eyebrow">' + dateLabel(today()) + '</p><h1>' + pageTitle() + '</h1></div><span class="save-state">● ফোনে সংরক্ষিত</span></div>' +
      (active === "home" ? homePage(data) : active === "sale" ? transactionPage("sale") : active === "purchase" ? transactionPage("purchase") : active === "ledger" ? ledgerPage() : stockPage()) +
      '</main><nav class="bottom-nav">' + nav + '</nav><div id="modal"></div><div id="toast" class="toast" role="status" aria-live="polite" aria-atomic="true"></div>';
    updateInstallUi();
  }

  function homePage(data) {
    var stockCount = state.products.length;
    var low = state.products.filter(function (product) { return num(product.stock) <= num(product.low); }).length;
    return '<section class="install-card"><div class="install-card-copy"><strong>ফোনে অ্যাপ হিসেবে ব্যবহার করুন</strong><small>Browser থেকে Install করে Home Screen-এ রাখুন</small></div><button class="primary-small" data-action="install-app">ইনস্টল</button></section>' +
      '<section class="hero-card"><div class="hero-top"><span>হাতে নগদ</span><span class="hero-mark">৳</span></div><strong class="hero-amount">' + money(data.cash) + '</strong><div class="hero-foot"><span>বাকিতে পাবেন <b>' + money(data.receivable) + '</b></span><span>বাকিতে দেবেন <b>' + money(data.payable) + '</b></span></div><button class="hero-edit" data-action="opening-cash">শুরুর নগদ: ' + money(state.openingCash) + ' · বদলান</button></section>' +
      '<section class="metric-grid"><article class="metric"><span class="metric-icon green">↗</span><div><small>আজকের বিক্রি</small><strong>' + money(data.todaySales) + '</strong><small class="metric-sub">লাভ ' + money(data.todayProfit) + ' · ' + amount(data.profitMargin) + '%</small></div></article><article class="metric"><span class="metric-icon orange">↙</span><div><small>আজকের কেনা</small><strong>' + money(data.todayPurchases) + '</strong></div></article><article class="metric"><span class="metric-icon blue">▦</span><div><small>মোট পণ্য</small><strong>' + amount(stockCount) + 'টি</strong></div></article><article class="metric"><span class="metric-icon red">!</span><div><small>কম মজুত</small><strong>' + amount(low) + 'টি</strong></div></article></section>' +
      '<section class="quick-actions"><button class="action-card sale-action" data-tab="sale"><span>＋</span><div><strong>বিক্রি লিখুন</strong><small>নগদ বা বাকিতে</small></div><b>→</b></button><button class="action-card buy-action" data-tab="purchase"><span>＋</span><div><strong>কেনা লিখুন</strong><small>পাইকারি মাল উঠান</small></div><b>→</b></button></section>' +
      '<section class="section"><div class="section-title"><h2>সাম্প্রতিক লেনদেন</h2><button class="text-button" data-action="ledger">সব দেখুন</button></div>' + recentEntries(5) + '</section>';
  }

  function productOptions() {
    if (!state.products.length) return '<option value="">আগে পণ্য যোগ করুন</option>';
    return '<option value="">পণ্য বাছুন</option>' + state.products.map(function (product) {
      return '<option value="' + escapeHtml(product.id) + '" data-price="' + num(product.price) + '" data-cost="' + num(product.cost) + '" data-stock="' + num(product.stock) + '">' + escapeHtml(product.name) + ' · মজুত ' + amount(product.stock) + ' ' + escapeHtml(product.unit) + '</option>';
    }).join("");
  }

  function transactionPage(type) {
    var sale = type === "sale";
    return '<section class="form-card"><form id="transaction-form" data-type="' + type + '"><div class="form-row"><label>' + (sale ? "ক্রেতার নাম" : "পাইকার / সরবরাহকারীর নাম") + '<input name="party" maxlength="60" placeholder="' + (sale ? "যেমন: রহিম মিয়া" : "যেমন: করিম ট্রেডার্স") + '"></label><label>তারিখ<input name="date" type="date" value="' + today() + '" required></label></div>' +
      '<div class="section-title line-title"><h2>পণ্যের তালিকা</h2><button class="small-button" type="button" data-action="add-line">＋ পণ্য</button></div><div id="lines">' + lineRow(0, sale) + '</div>' +
      '<button class="outline-button full-button" type="button" data-action="add-line">＋ আরেকটি পণ্য যোগ করুন</button>' +
      '<div class="totals-box"><div><span>সর্বমোট</span><strong id="grand-total">০ ৳</strong></div><label>' + (sale ? "জমা পেলাম" : "নগদ পরিশোধ") + '<input name="paid" type="number" min="0" step="0.01" value="0" inputmode="decimal" required></label><div class="due-line"><span>' + (sale ? "ক্রেতার বাকি" : "পাইকারের বাকি") + '</span><strong id="due-total">০ ৳</strong></div></div>' +
      '<button class="primary-button full-button submit-button" type="submit">' + (sale ? "বিক্রি সংরক্ষণ করুন" : "কেনা সংরক্ষণ করুন") + '</button></form></section>' +
      (!state.products.length ? '<div class="empty-hint">লেনদেনের আগে <button class="text-button" data-tab="stock">পণ্য যোগ করুন</button>।</div>' : '');
  }

  function lineRow(index, sale) {
    return '<div class="product-line" data-line="' + index + '"><div class="line-head"><span>পণ্য ' + amount(index + 1) + '</span>' + (index ? '<button type="button" class="remove-line" data-action="remove-line">বাদ দিন</button>' : '') + '</div><select name="product" required>' + productOptions() + '</select><div class="line-fields"><label>পরিমাণ<input name="qty" type="number" min="0.01" step="0.01" placeholder="০" inputmode="decimal" required></label><label>' + (sale ? "দর (বিক্রি)" : "দর (কেনা)") + '<input name="price" type="number" min="0.01" step="0.01" placeholder="০.০০" inputmode="decimal" required></label></div><div class="line-subtotal">লাইন মোট <b>০ ৳</b></div></div>';
  }

  function ledgerPage() {
    var parties = allBalances().filter(function (party) { return party.customer > 0.001 || party.supplier > 0.001; });
    var rows = parties.map(function (party) {
      var buttons = "";
      if (party.customer > 0.001) buttons += '<button class="small-button" data-action="settle" data-kind="receive" data-party="' + escapeHtml(party.name) + '" data-balance="' + num(party.customer) + '">টাকা পেলাম</button>';
      if (party.supplier > 0.001) buttons += '<button class="small-button subtle" data-action="settle" data-kind="pay" data-party="' + escapeHtml(party.name) + '" data-balance="' + num(party.supplier) + '">টাকা দিলাম</button>';
      return '<article class="party-card"><div class="party-info"><span class="avatar">' + escapeHtml(party.name.slice(0, 1)) + '</span><div><strong>' + escapeHtml(party.name) + '</strong><small>' + (party.customer > 0.001 && party.supplier > 0.001 ? "ক্রেতা ও সরবরাহকারী" : party.customer > 0.001 ? "ক্রেতা" : "সরবরাহকারী") + '</small></div></div><div class="party-balances">' + (party.customer > 0.001 ? '<span>পাবেন <b>' + money(party.customer) + '</b></span>' : '') + (party.supplier > 0.001 ? '<span>দেবেন <b>' + money(party.supplier) + '</b></span>' : '') + '</div><div class="party-actions">' + buttons + '</div></article>';
    }).join("");
    return '<div class="ledger-summary"><div><small>মোট পাবেন</small><strong>' + money(summary().receivable) + '</strong></div><div><small>মোট দেবেন</small><strong>' + money(summary().payable) + '</strong></div></div><section class="section"><div class="section-title"><h2>ক্রেতা ও সরবরাহকারী</h2></div>' + (rows || '<div class="empty-state"><span>✓</span><strong>কোনও বাকি নেই</strong><small>বাকির বিক্রি বা কেনা হলে এখানে দেখা যাবে।</small></div>') + '</section><section class="section"><div class="section-title"><h2>সব লেনদেন</h2></div>' + recentEntries(30) + '</section>';
  }

  function stockPage() {
    var rows = state.products.map(function (product) {
      var isLow = num(product.stock) <= num(product.low);
      return '<article class="stock-row"><div class="stock-name"><span class="stock-icon">▦</span><div><strong>' + escapeHtml(product.name) + '</strong><small>কেনা ' + money(product.cost) + ' · বিক্রি ' + money(product.price) + '</small></div></div><div class="stock-count' + (isLow ? " low-stock" : "") + '"><b>' + amount(product.stock) + '</b><small>' + escapeHtml(product.unit) + (isLow ? " · কম" : "") + '</small></div><button class="more-button" data-action="edit-product" data-id="' + escapeHtml(product.id) + '" aria-label="পণ্য সম্পাদনা">···</button></article>';
    }).join("");
    return '<section class="section"><div class="section-title"><div><h2>দোকানের পণ্য</h2><small class="muted">' + amount(state.products.length) + 'টি পণ্য</small></div><button class="primary-small" data-action="add-product">＋ নতুন পণ্য</button></div>' + (rows || '<div class="empty-state"><span>▦</span><strong>এখনও পণ্য যোগ করা হয়নি</strong><small>পণ্যের নাম, মজুত, কেনা দর ও বিক্রি দর দিয়ে শুরু করুন।</small><button class="primary-button" data-action="add-product">＋ পণ্য যোগ করুন</button></div>') + '</section>';
  }

  function entryLabel(entry) {
    return { sale: "বিক্রি", purchase: "কেনা", receive: "বাকি আদায়", pay: "পাইকারকে পরিশোধ" }[entry.type] || "লেনদেন";
  }

  function recentEntries(limit) {
    var entries = state.entries.slice().sort(function (a, b) { return (b.created || b.date).localeCompare(a.created || a.date); }).slice(0, limit);
    if (!entries.length) return '<div class="empty-state compact"><span>৳</span><strong>এখনও কোনও লেনদেন নেই</strong><small>প্রথম বিক্রি বা কেনা লিখলেই হিসাব এখানে দেখা যাবে।</small></div>';
    return '<div class="entry-list">' + entries.map(function (entry) {
      var positive = entry.type === "sale" || entry.type === "receive";
      var detail = entry.party || (entry.items || []).map(function (item) { return item.name; }).join(", ");
      var value = entry.type === "sale" || entry.type === "purchase" ? entry.paid : entry.total;
      var suffix = (entry.type === "sale" && num(entry.due) > 0 ? " · বাকি " + money(entry.due) : entry.type === "purchase" && num(entry.due) > 0 ? " · বাকি " + money(entry.due) : "");
      return '<article class="entry-row"><span class="entry-icon ' + (positive ? "positive" : "negative") + '">' + (positive ? "↗" : "↙") + '</span><div class="entry-main"><strong>' + entryLabel(entry) + (detail ? " · " + escapeHtml(detail) : "") + '</strong><small>' + dateLabel(entry.date) + suffix + '</small></div><b class="entry-amount ' + (positive ? "positive-text" : "negative-text") + '">' + (positive ? "+" : "−") + money(value) + '</b></article>';
    }).join("") + '</div>';
  }

  function showProductModal(product) {
    var editing = !!product;
    document.getElementById("modal").innerHTML = '<div class="modal-backdrop" data-action="backdrop"><section class="modal-card" role="dialog" aria-modal="true"><div class="modal-heading"><div><p class="eyebrow">পণ্যের তথ্য</p><h2>' + (editing ? "পণ্য সম্পাদনা" : "নতুন পণ্য যোগ") + '</h2></div><button class="icon-button" data-action="close-modal">×</button></div><form id="product-form" data-id="' + (editing ? escapeHtml(product.id) : "") + '"><label>পণ্যের নাম<input name="name" required maxlength="60" placeholder="যেমন: মিনিকেট চাল" value="' + (editing ? escapeHtml(product.name) : "") + '"></label><div class="form-row"><label>একক<select name="unit">' + ["পিস", "কেজি", "গ্রাম", "লিটার", "প্যাকেট", "ডজন", "বস্তা"].map(function (unit) { return '<option' + (editing && product.unit === unit ? " selected" : "") + '>' + unit + '</option>'; }).join("") + '</select></label><label>বর্তমান মজুত<input name="stock" type="number" min="0" step="0.01" inputmode="decimal" value="' + (editing ? num(product.stock) : "0") + '" required></label></div><div class="form-row"><label>কেনা দর (৳)<input name="cost" type="number" min="0" step="0.01" inputmode="decimal" value="' + (editing ? num(product.cost) : "") + '" required></label><label>বিক্রি দর (৳)<input name="price" type="number" min="0" step="0.01" inputmode="decimal" value="' + (editing ? num(product.price) : "") + '" required></label></div><label>কম মজুতের সতর্কতা (একক)<input name="low" type="number" min="0" step="0.01" inputmode="decimal" value="' + (editing ? num(product.low) : "5") + '" required></label><div class="modal-actions">' + (editing ? '<button type="button" class="danger-button" data-action="delete-product" data-id="' + escapeHtml(product.id) + '">পণ্য মুছুন</button>' : '') + '<button type="button" class="outline-button" data-action="close-modal">বাতিল</button><button class="primary-button" type="submit">সংরক্ষণ</button></div></form></section></div>';
  }

  function showSettleModal(kind, party, balance) {
    var receive = kind === "receive";
    document.getElementById("modal").innerHTML = '<div class="modal-backdrop" data-action="backdrop"><section class="modal-card" role="dialog" aria-modal="true"><div class="modal-heading"><div><p class="eyebrow">' + (receive ? "ক্রেতার কাছ থেকে টাকা" : "পাইকারকে টাকা") + '</p><h2>' + (receive ? "বাকি আদায়" : "বাকি পরিশোধ") + '</h2></div><button class="icon-button" data-action="close-modal">×</button></div><p class="settle-party">' + escapeHtml(party) + ' · বাকি ' + money(balance) + '</p><form id="settle-form" data-kind="' + kind + '" data-party="' + escapeHtml(party) + '" data-balance="' + num(balance) + '"><label>' + (receive ? "কত টাকা পেলেন?" : "কত টাকা দিলেন?") + '<input name="amount" type="number" min="0.01" max="' + num(balance) + '" step="0.01" inputmode="decimal" required autofocus></label><label>তারিখ<input name="date" type="date" value="' + today() + '" required></label><div class="modal-actions"><button type="button" class="outline-button" data-action="close-modal">বাতিল</button><button class="primary-button" type="submit">হিসাবে যোগ করুন</button></div></form></section></div>';
  }

  function showOpeningCashModal() {
    document.getElementById("modal").innerHTML = '<div class="modal-backdrop" data-action="backdrop"><section class="modal-card" role="dialog" aria-modal="true"><div class="modal-heading"><div><p class="eyebrow">হিসাব শুরুর সময়</p><h2>শুরুর নগদ টাকা</h2></div><button class="icon-button" data-action="close-modal">×</button></div><p class="settle-party">দোকানে আগে থেকে থাকা নগদ লিখুন। এটি হাতে নগদের মোট হিসাবে যোগ হবে।</p><form id="opening-cash-form"><label>শুরুর নগদ (৳)<input name="amount" type="number" min="0" step="0.01" value="' + num(state.openingCash) + '" inputmode="decimal" required></label><div class="modal-actions"><button type="button" class="outline-button" data-action="close-modal">বাতিল</button><button class="primary-button" type="submit">সংরক্ষণ</button></div></form></section></div>';
  }

  function updateTransactionTotals() {
    var form = document.getElementById("transaction-form");
    if (!form) return;
    var total = 0;
    Array.prototype.forEach.call(form.querySelectorAll(".product-line"), function (line) {
      var qty = num(line.querySelector('[name="qty"]').value);
      var price = num(line.querySelector('[name="price"]').value);
      var lineTotal = num(qty * price);
      total += lineTotal;
      line.querySelector(".line-subtotal b").textContent = money(lineTotal);
    });
    total = num(total);
    var paid = Math.min(num(form.querySelector('[name="paid"]').value), total);
    document.getElementById("grand-total").textContent = money(total);
    document.getElementById("due-total").textContent = money(Math.max(0, total - paid));
  }

  function saveTransaction(form) {
    var type = form.dataset.type;
    var party = form.elements.party.value.trim();
    var date = form.elements.date.value;
    var lines = Array.prototype.slice.call(form.querySelectorAll(".product-line"));
    var items = [];
    var quantities = {};
    var error = "";
    lines.forEach(function (line) {
      var product = state.products.find(function (item) { return item.id === line.querySelector('[name="product"]').value; });
      var qty = num(line.querySelector('[name="qty"]').value);
      var price = num(line.querySelector('[name="price"]').value);
      if (!product || qty <= 0 || price <= 0) { error = "প্রতিটি পণ্যের সঠিক পরিমাণ ও দর দিন।"; return; }
      quantities[product.id] = num((quantities[product.id] || 0) + qty);
      if (type === "sale" && quantities[product.id] > num(product.stock)) { error = product.name + " পণ্যের মজুত পর্যাপ্ত নেই।"; return; }
      items.push({ productId: product.id, name: product.name, qty: qty, price: price, cost: num(product.cost), unit: product.unit });
    });
    if (error) { notify(error, true); return; }
    if (type === "purchase" && !party) { notify("পাইকার বা সরবরাহকারীর নাম লিখুন।", true); form.elements.party.focus(); return; }
    if (type === "sale" && !party && num(form.elements.paid.value) < items.reduce(function (sum, item) { return sum + item.qty * item.price; }, 0)) { notify("বাকির বিক্রির জন্য ক্রেতার নাম লিখুন।", true); form.elements.party.focus(); return; }
    var total = num(items.reduce(function (sum, item) { return sum + item.qty * item.price; }, 0));
    var paid = num(form.elements.paid.value);
    if (paid < 0 || paid > total) { notify("জমা বা পরিশোধের টাকা সর্বমোটের বেশি হতে পারবে না।", true); return; }
    state.products.forEach(function (product) {
      var productItems = items.filter(function (item) { return item.productId === product.id; });
      productItems.forEach(function (item) {
        var oldStock = num(product.stock);
        var newStock = num(oldStock + (type === "purchase" ? item.qty : -item.qty));
        if (type === "purchase" && newStock > 0) product.cost = num((oldStock * num(product.cost) + item.qty * item.price) / newStock);
        product.stock = newStock;
      });
    });
    state.entries.push({
      id: makeId(), type: type, party: party, date: date, created: new Date().toISOString(),
      items: items, total: total, paid: paid, due: num(total - paid),
      profit: type === "sale" ? num(items.reduce(function (sum, item) { return sum + item.qty * (item.price - item.cost); }, 0)) : 0
    });
    if (!persist()) return;
    active = "home";
    render();
    notify(type === "sale" ? "বিক্রি ও মজুতের হিসাব সংরক্ষণ হয়েছে।" : "কেনা ও মজুতের হিসাব সংরক্ষণ হয়েছে।");
  }

  function makeId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function saveProduct(form) {
    var name = form.elements.name.value.trim();
    var id = form.dataset.id;
    if (state.products.some(function (item) { return item.name.toLowerCase() === name.toLowerCase() && item.id !== id; })) {
      notify("এই নামে পণ্য আগে থেকেই আছে।", true);
      return;
    }
    var product = {
      id: id || makeId(), name: name, unit: form.elements.unit.value,
      stock: num(form.elements.stock.value), cost: num(form.elements.cost.value),
      price: num(form.elements.price.value), low: num(form.elements.low.value)
    };
    var index = state.products.findIndex(function (item) { return item.id === id; });
    if (index >= 0) state.products[index] = product;
    else state.products.push(product);
    if (!persist()) return;
    closeModal();
    render();
    notify("পণ্যের তথ্য সংরক্ষণ হয়েছে।");
  }

  function settle(form) {
    var value = num(form.elements.amount.value);
    var kind = form.dataset.kind;
    var balance = num(form.dataset.balance);
    if (!value || value > balance) { notify("টাকার পরিমাণ বাকি টাকার বেশি হতে পারবে না।", true); return; }
    state.entries.push({ id: makeId(), type: kind, party: form.dataset.party, date: form.elements.date.value, created: new Date().toISOString(), total: value, paid: value, due: 0, items: [] });
    if (!persist()) return;
    closeModal();
    render();
    notify(kind === "receive" ? "বাকি আদায় নগদ হিসাবে যোগ হয়েছে।" : "পাইকারকে দেওয়া টাকা নগদ হিসাবে যোগ হয়েছে।");
  }

  function closeModal() {
    var modal = document.getElementById("modal");
    if (modal) modal.innerHTML = "";
  }

  function saveOpeningCash(form) {
    var value = Number(form.elements.amount.value);
    if (!Number.isFinite(value) || value < 0) { notify("শুরুর নগদ শূন্য বা তার বেশি হতে হবে।", true); return; }
    state.openingCash = num(value);
    if (!persist()) return;
    closeModal();
    render();
    notify("শুরুর নগদের হিসাব সংরক্ষণ হয়েছে।");
  }

  function backup() {
    var blob = new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), openingCash: state.openingCash, products: state.products, entries: state.entries }, null, 2)], { type: "application/json" });
    var link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "dokan-hisab-" + today() + ".json";
    link.click();
    setTimeout(function () { URL.revokeObjectURL(link.href); }, 1000);
    notify("হিসাবের ব্যাকআপ ডাউনলোড হয়েছে।");
  }

  function importBackup(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(reader.result);
        if (!data || !Array.isArray(data.products) || !Array.isArray(data.entries)) throw new Error("invalid backup");
        if (!window.confirm("বর্তমান হিসাবের বদলে ব্যাকআপের " + data.products.length + "টি পণ্য ও " + data.entries.length + "টি লেনদেন বসাবেন?")) return;
        state = { products: data.products, entries: data.entries, openingCash: num(data.openingCash), storageError: false };
        if (persist()) { active = "home"; render(); notify("ব্যাকআপ ফিরিয়ে আনা হয়েছে।"); }
      } catch (error) {
        notify("ব্যাকআপ ফাইলটি পড়া যাচ্ছে না।", true);
      }
    };
    reader.onerror = function () { notify("ব্যাকআপ ফাইলটি পড়া যাচ্ছে না।", true); };
    reader.readAsText(file);
  }

  document.addEventListener("click", function (event) {
    var tab = event.target.closest("[data-tab]");
    if (tab) { active = tab.dataset.tab; render(); return; }
    var button = event.target.closest("[data-action]");
    if (!button) return;
    var action = button.dataset.action;
    if (action === "install-app") installApp();
    else if (action === "add-product") showProductModal(null);
    else if (action === "edit-product") {
      var product = state.products.find(function (item) { return item.id === button.dataset.id; });
      if (product) showProductModal(product);
    } else if (action === "close-modal") closeModal();
    else if (action === "backdrop" && event.target === button) closeModal();
    else if (action === "add-line") {
      var form = document.getElementById("transaction-form");
      if (!form) return;
      var lines = document.getElementById("lines");
      lines.insertAdjacentHTML("beforeend", lineRow(lines.children.length, form.dataset.type === "sale"));
    } else if (action === "remove-line") {
      button.closest(".product-line").remove();
      Array.prototype.forEach.call(document.querySelectorAll(".product-line"), function (line, index) {
        line.dataset.line = index;
        line.querySelector(".line-head span").textContent = "পণ্য " + amount(index + 1);
      });
      updateTransactionTotals();
    } else if (action === "settle") showSettleModal(button.dataset.kind, button.dataset.party, num(button.dataset.balance));
    else if (action === "delete-product") {
      var id = button.dataset.id;
      var hasHistory = state.entries.some(function (entry) { return (entry.items || []).some(function (item) { return item.productId === id; }); });
      if (hasHistory) { notify("লেনদেনের ইতিহাস আছে, তাই এই পণ্য মুছতে পারবেন না।", true); return; }
      if (window.confirm("এই পণ্যটি মুছে ফেলবেন?")) {
        state.products = state.products.filter(function (item) { return item.id !== id; });
        if (persist()) { closeModal(); render(); notify("পণ্য মুছে ফেলা হয়েছে।"); }
      }
    }     else if (action === "backup") backup();
    else if (action === "opening-cash") showOpeningCashModal();
    else if (action === "import") document.getElementById("import-file").click();
    else if (action === "ledger") { active = "ledger"; render(); }
  });
  document.addEventListener("change", function (event) {
    if (event.target.id === "import-file") {
      importBackup(event.target.files && event.target.files[0]);
      event.target.value = "";
    }
  });

  document.addEventListener("input", function (event) {
    if (event.target.closest("#transaction-form")) updateTransactionTotals();
  });
  document.addEventListener("change", function (event) {
    if (event.target.name !== "product") return;
    var option = event.target.selectedOptions[0];
    var line = event.target.closest(".product-line");
    var form = document.getElementById("transaction-form");
    if (!option || !option.value || !form) return;
    line.querySelector('[name="price"]').value = form.dataset.type === "sale" ? option.dataset.price : option.dataset.cost;
    updateTransactionTotals();
  });
  document.addEventListener("submit", function (event) {
    event.preventDefault();
    if (event.target.id === "transaction-form") saveTransaction(event.target);
    else if (event.target.id === "product-form") saveProduct(event.target);
    else if (event.target.id === "settle-form") settle(event.target);
    else if (event.target.id === "opening-cash-form") saveOpeningCash(event.target);
  });

  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    if (!isAppInstalled()) installPromptEvent = event;
  });
  window.addEventListener("appinstalled", function () {
    appInstalled = true;
    installPromptEvent = null;
    updateInstallUi();
    notify("অ্যাপ ইনস্টল হয়েছে।");
  });

  render();
  if (state.storageError) notify("সংরক্ষিত তথ্য পড়া যাচ্ছে না। আগে ব্যাকআপ ফিরিয়ে আনুন; নতুন তথ্য সংরক্ষণ বন্ধ আছে।", true);
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register(new URL("sw.js", window.location.href)).catch(function () {
        notify("অফলাইন ব্যবহারের সুবিধা চালু হয়নি। ইন্টারনেট থাকলে অ্যাপ ব্যবহার করতে পারবেন।", true);
      });
    });
  }
})();
