(function () {
  var script = document.currentScript;
  var selector = script.getAttribute("data-reclaim-cancel-selector") || "[data-subscription-cancel]";
  var PROXY = "/apps/reclaim/offers";
  var REASONS = ["Too expensive", "Taking a break", "Not using it", "Found an alternative", "Other"];

  function ctx(el, attrs) {
    for (var i = 0; i < attrs.length; i++) {
      var v = el.getAttribute(attrs[i]) || (el.closest("[" + attrs[i] + "]") && el.closest("[" + attrs[i] + "]").getAttribute(attrs[i]));
      if (v) return v;
    }
    return "";
  }

  function shell(title, subtitle) {
    var bg = document.createElement("div");
    bg.style.cssText = "position:fixed;inset:0;background:rgba(8,20,14,.55);display:flex;align-items:center;justify-content:center;z-index:99999;animation:rcFade .2s ease";
    var card = document.createElement("div");
    card.style.cssText = "background:#fff;border-radius:18px;max-width:400px;width:90%;padding:28px;font-family:system-ui,-apple-system,sans-serif;color:#10231a;box-shadow:0 20px 60px rgba(0,0,0,.25)";
    card.innerHTML = '<h2 style="margin:0 0 6px;font-size:21px;font-weight:700">' + title + '</h2>' +
      '<p style="margin:0 0 18px;color:#566860;font-size:15px">' + subtitle + '</p>';
    bg.appendChild(card);
    if (!document.getElementById("rc-style")) {
      var st = document.createElement("style"); st.id = "rc-style";
      st.textContent = "@keyframes rcFade{from{opacity:0}to{opacity:1}}.rc-btn{display:block;width:100%;text-align:left;margin:0 0 9px;padding:13px 15px;border:1px solid #E0E6E1;border-radius:11px;background:#fff;font-size:15px;cursor:pointer;transition:all .15s}.rc-btn:hover{border-color:#127A45;background:#F6FBF8}";
      document.head.appendChild(st);
    }
    document.body.appendChild(bg);
    return { bg: bg, card: card, close: function () { document.body.removeChild(bg); } };
  }

  function offerBtn(label, onClick) {
    var b = document.createElement("button");
    b.className = "rc-btn"; b.textContent = label; b.onclick = onClick;
    return b;
  }

  document.addEventListener("click", function (e) {
    var el = e.target.closest(selector);
    if (!el || el.dataset.reclaimHandled) return;
    e.preventDefault(); e.stopPropagation();
    var contract = ctx(el, ["data-contract-id", "data-subscription-id"]);
    var value = Number(ctx(el, ["data-monthly-value"]) || 0);

    // Step 1: ask why (feeds churn insights)
    var m1 = shell("Before you go", "Quick one: what's prompting this?");
    REASONS.forEach(function (reason) {
      m1.card.appendChild(offerBtn(reason, function () {
        m1.close();
        loadOffers(el, contract, value, reason);
      }));
    });
    var skip = offerBtn("Just cancel", function () { m1.close(); proceed(el); });
    skip.style.cssText += ";border:none;background:none;color:#566860;text-align:center;margin-top:4px";
    m1.card.appendChild(skip);
  }, true);

  function loadOffers(el, contract, value, reason) {
    fetch(PROXY + "?contract=" + encodeURIComponent(contract) + "&value=" + value + "&reason=" + encodeURIComponent(reason))
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (!data.offers || !data.offers.length) { proceed(el); return; }
        var m2 = shell("Would this work better?", "Keep what you have, on easier terms.");
        data.offers.forEach(function (o) {
          m2.card.appendChild(offerBtn(o.label, function () {
            m2.close(); commit(el, contract, value, o.type);
          }));
        });
        var no = offerBtn("No thanks, cancel anyway", function () { m2.close(); commit(el, contract, value, "cancel"); });
        no.style.cssText += ";border:none;background:none;color:#566860;text-align:center;margin-top:4px";
        m2.card.appendChild(no);
      })
      .catch(function () { proceed(el); });
  }

  function commit(el, contract, value, action) {
    var fd = new FormData();
    fd.append("contract", contract); fd.append("action", action); fd.append("value", value);
    fetch(PROXY, { method: "POST", body: fd })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (action === "cancel" || !res.saved) proceed(el);
        else toast("Great, your subscription stays active.");
      })
      .catch(function () { proceed(el); });
  }

  function proceed(el) { el.dataset.reclaimHandled = "1"; el.click(); }
  function toast(msg) {
    var t = document.createElement("div");
    t.textContent = msg;
    t.style.cssText = "position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:#127A45;color:#fff;padding:13px 20px;border-radius:11px;font-family:system-ui;font-size:15px;z-index:99999;box-shadow:0 8px 24px rgba(0,0,0,.2)";
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 3500);
  }
})();
