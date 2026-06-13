(function () {
  "use strict";
  var script = document.currentScript;
  var selector = (script && script.getAttribute("data-reclaim-cancel-selector")) || "[data-subscription-cancel]";
  var PROXY = "/apps/reclaim/offers";

  // ---- tiny DOM helpers -------------------------------------------------
  function h(tag, props, children) {
    var el = document.createElement(tag);
    if (props) Object.keys(props).forEach(function (k) {
      if (k === "style") el.style.cssText = props[k];
      else if (k === "html") el.innerHTML = props[k];
      else if (k.indexOf("on") === 0) el.addEventListener(k.slice(2), props[k]);
      else el.setAttribute(k, props[k]);
    });
    (children || []).forEach(function (c) { if (c) el.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return el;
  }
  function ctx(el, attrs) {
    for (var i = 0; i < attrs.length; i++) {
      var owner = el.closest("[" + attrs[i] + "]");
      var v = el.getAttribute(attrs[i]) || (owner && owner.getAttribute(attrs[i]));
      if (v) return v;
    }
    return "";
  }

  // ---- one-time styles --------------------------------------------------
  function injectStyles(brand) {
    if (document.getElementById("rc-style")) {
      document.documentElement.style.setProperty("--rc-brand", brand);
      return;
    }
    document.documentElement.style.setProperty("--rc-brand", brand);
    var css =
      "@keyframes rcFade{from{opacity:0}to{opacity:1}}" +
      "@keyframes rcPop{0%{opacity:0;transform:translateY(24px) scale(.96)}100%{opacity:1;transform:translateY(0) scale(1)}}" +
      "@keyframes rcOut{to{opacity:0;transform:translateY(16px) scale(.97)}}" +
      "@keyframes rcSpin{to{transform:rotate(360deg)}}" +
      "@keyframes rcCheck{to{stroke-dashoffset:0}}" +
      "@keyframes rcRise{0%{opacity:0;transform:translateY(10px)}100%{opacity:1;transform:translateY(0)}}" +
      ".rc-bg{position:fixed;inset:0;background:rgba(8,20,14,.55);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;z-index:2147483000;animation:rcFade .22s ease;padding:16px}" +
      ".rc-card{background:#fff;border-radius:20px;max-width:430px;width:100%;padding:26px 26px 22px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',system-ui,sans-serif;color:#10231a;box-shadow:0 24px 70px rgba(0,0,0,.32);animation:rcPop .34s cubic-bezier(.22,1,.36,1);max-height:92vh;overflow-y:auto}" +
      ".rc-card.rc-leaving{animation:rcOut .2s ease forwards}" +
      ".rc-dots{display:flex;gap:6px;margin-bottom:16px}" +
      ".rc-dot{height:4px;flex:1;border-radius:3px;background:#E4EAE5;transition:background .3s}" +
      ".rc-dot.on{background:var(--rc-brand)}" +
      ".rc-h{margin:0 0 4px;font-size:22px;font-weight:750;letter-spacing:-.01em;line-height:1.2}" +
      ".rc-sub{margin:0 0 18px;color:#5d6f66;font-size:15px;line-height:1.45}" +
      ".rc-btn{display:flex;align-items:center;gap:12px;width:100%;text-align:left;margin:0 0 10px;padding:14px 15px;border:1.5px solid #E4EAE5;border-radius:14px;background:#fff;font-size:15px;font-family:inherit;color:#10231a;cursor:pointer;transition:border-color .16s,background .16s,transform .12s;animation:rcRise .35s cubic-bezier(.22,1,.36,1) backwards}" +
      ".rc-btn:hover{border-color:var(--rc-brand);background:#F6FBF8}" +
      ".rc-btn:active{transform:scale(.985)}" +
      ".rc-btn .rc-emoji{font-size:22px;line-height:1;flex:none}" +
      ".rc-btn .rc-tt{font-weight:650;display:block;margin-bottom:1px}" +
      ".rc-btn .rc-dd{color:#5d6f66;font-size:13px;line-height:1.35}" +
      ".rc-btn .rc-arrow{margin-left:auto;color:#c2ccc6;font-size:18px;transition:transform .16s,color .16s}" +
      ".rc-btn:hover .rc-arrow{color:var(--rc-brand);transform:translateX(2px)}" +
      ".rc-ghost{display:block;width:100%;border:none;background:none;color:#8a978f;font-size:14px;font-family:inherit;text-align:center;padding:10px;margin-top:2px;cursor:pointer;border-radius:10px;transition:background .15s,color .15s}" +
      ".rc-ghost:hover{background:#f3f5f4;color:#5d6f66}" +
      ".rc-spin{width:30px;height:30px;border:3px solid #E4EAE5;border-top-color:var(--rc-brand);border-radius:50%;animation:rcSpin .8s linear infinite;margin:26px auto}" +
      ".rc-ok-wrap{text-align:center;padding:14px 0 6px}" +
      ".rc-ok{width:64px;height:64px;margin:0 auto 14px}" +
      ".rc-ok circle{stroke:var(--rc-brand);stroke-width:3;fill:none;opacity:.18}" +
      ".rc-ok path{stroke:var(--rc-brand);stroke-width:3.5;fill:none;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:48;stroke-dashoffset:48;animation:rcCheck .5s .15s cubic-bezier(.65,0,.45,1) forwards}" +
      "@media(max-width:480px){.rc-bg{align-items:flex-end;padding:0}.rc-card{max-width:100%;border-radius:20px 20px 0 0;padding-bottom:28px;animation:rcPop .3s cubic-bezier(.22,1,.36,1)}}" +
      "@media(prefers-reduced-motion:reduce){.rc-card,.rc-btn,.rc-bg{animation-duration:.01ms!important}.rc-ok path{animation:none;stroke-dashoffset:0}}";
    document.head.appendChild(h("style", { id: "rc-style", html: css }));
  }

  // ---- modal controller -------------------------------------------------
  function Modal(brand) {
    injectStyles(brand || "#127A45");
    var lastFocus = document.activeElement;
    var card = h("div", { "class": "rc-card", role: "dialog", "aria-modal": "true", "aria-label": "Subscription save offer" });
    var bg = h("div", { "class": "rc-bg" }, [card]);
    bg.addEventListener("click", function (e) { if (e.target === bg) api.dismiss(); });
    function onKey(e) { if (e.key === "Escape") api.dismiss(); }
    document.addEventListener("keydown", onKey);
    document.body.appendChild(bg);
    document.body.style.overflow = "hidden";

    var api = {
      el: card,
      render: function (step, total, build) {
        card.innerHTML = "";
        if (total) {
          var dots = h("div", { "class": "rc-dots" });
          for (var i = 0; i < total; i++) dots.appendChild(h("div", { "class": "rc-dot" + (i <= step ? " on" : "") }));
          card.appendChild(dots);
        }
        build(card);
        var first = card.querySelector("button");
        if (first) try { first.focus(); } catch (e) {}
      },
      close: function () {
        card.className = "rc-card rc-leaving";
        document.removeEventListener("keydown", onKey);
        document.body.style.overflow = "";
        setTimeout(function () { if (bg.parentNode) bg.parentNode.removeChild(bg); if (lastFocus && lastFocus.focus) try { lastFocus.focus(); } catch (e) {} }, 200);
      },
      dismiss: function () { api.close(); } // dismiss = stay subscribed, do nothing
    };
    return api;
  }

  function stagger(buttons) {
    buttons.forEach(function (b, i) { b.style.animationDelay = (i * 45) + "ms"; });
  }

  // ---- flow -------------------------------------------------------------
  document.addEventListener("click", function (e) {
    var el = e.target.closest(selector);
    if (!el || el.dataset.reclaimHandled) return;
    e.preventDefault();
    e.stopPropagation();
    start(el);
  }, true);

  function start(el) {
    var contract = ctx(el, ["data-contract-id", "data-subscription-id"]);
    var value = Number(ctx(el, ["data-monthly-value"]) || 0);

    fetch(PROXY + "?contract=" + encodeURIComponent(contract) + "&value=" + value)
      .then(function (r) { return r.json(); })
      .then(function (data) {
        var m = Modal(data.brandColor);
        reasonStep(m, el, contract, value, data);
      })
      .catch(function () { proceed(el); });
  }

  function reasonStep(m, el, contract, value, data) {
    var reasons = data.reasons || [{ key: "other", label: "Something else" }];
    m.render(0, 3, function (card) {
      card.appendChild(h("h2", { "class": "rc-h", html: data.headline || "Before you go" }));
      card.appendChild(h("p", { "class": "rc-sub" }, ["Quick one: what's prompting this? We may be able to help."]));
      var btns = reasons.map(function (rs) {
        return h("button", { "class": "rc-btn", type: "button", onclick: function () {
          offerStep(m, el, contract, value, rs.key, rs.label);
        } }, [
          h("span", { "class": "rc-tt", style: "font-weight:600" }, [rs.label]),
          h("span", { "class": "rc-arrow", html: "&rsaquo;" })
        ]);
      });
      stagger(btns);
      btns.forEach(function (b) { card.appendChild(b); });
      card.appendChild(h("button", { "class": "rc-ghost", type: "button", onclick: function () { m.close(); proceed(el); } }, ["Just cancel my subscription"]));
    });
  }

  function offerStep(m, el, contract, value, reasonKey, reasonLabel) {
    m.render(1, 3, function (card) { card.appendChild(h("div", { "class": "rc-spin" })); });
    fetch(PROXY + "?contract=" + encodeURIComponent(contract) + "&value=" + value + "&reason=" + encodeURIComponent(reasonKey))
      .then(function (r) { return r.json(); })
      .then(function (data) {
        var offers = data.offers || [];
        if (!offers.length) { m.close(); proceed(el); return; }
        m.render(1, 3, function (card) {
          card.appendChild(h("h2", { "class": "rc-h" }, ["Wait — would this work better?"]));
          card.appendChild(h("p", { "class": "rc-sub" }, ["Keep what you love, on terms that fit. Pick one and you're sorted."]));
          var btns = offers.map(function (o) {
            return h("button", { "class": "rc-btn", type: "button", onclick: function () { commit(m, el, contract, value, o.type); } }, [
              h("span", { "class": "rc-emoji" }, [o.emoji || "✅"]),
              h("span", {}, [
                h("span", { "class": "rc-tt" }, [o.title]),
                h("span", { "class": "rc-dd" }, [o.desc || ""])
              ]),
              h("span", { "class": "rc-arrow", html: "&rsaquo;" })
            ]);
          });
          stagger(btns);
          btns.forEach(function (b) { card.appendChild(b); });
          card.appendChild(h("button", { "class": "rc-ghost", type: "button", onclick: function () { commit(m, el, contract, value, "cancel"); } }, ["No thanks, cancel anyway"]));
        });
      })
      .catch(function () { m.close(); proceed(el); });
  }

  function commit(m, el, contract, value, action) {
    m.render(2, 3, function (card) { card.appendChild(h("div", { "class": "rc-spin" })); });
    var fd = new FormData();
    fd.append("contract", contract);
    fd.append("action", action);
    fd.append("value", value);
    fetch(PROXY, { method: "POST", body: fd })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (action === "cancel" || !res.saved) { m.close(); proceed(el); return; }
        successStep(m);
      })
      .catch(function () { m.close(); proceed(el); });
  }

  function successStep(m) {
    m.render(2, 3, function (card) {
      var svg = '<svg class="rc-ok" viewBox="0 0 66 66"><circle cx="33" cy="33" r="30"/><path d="M20 34 l9 9 l17 -19"/></svg>';
      card.appendChild(h("div", { "class": "rc-ok-wrap" }, [
        h("div", { html: svg }),
        h("h2", { "class": "rc-h", style: "margin-bottom:6px" }, ["You're all set 🎉"]),
        h("p", { "class": "rc-sub", style: "margin-bottom:6px" }, ["Your subscription stays active with your new terms. Thanks for staying with us!"])
      ]));
    });
    setTimeout(function () { m.close(); }, 3200);
  }

  function proceed(el) {
    el.dataset.reclaimHandled = "1";
    el.click();
  }
})();
