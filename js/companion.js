/* ═══════════════════════════════════════════════════════════════
   SQL-01 · MySQL 精灵 — 极简版悬浮讲解
   ═══════════════════════════════════════════════════════════════ */
(function (global) {
  "use strict";
  var DSL = global.DSL;
  var esc = DSL.esc;

  var INTRO = {
    "home":   "点任意 MySQL 关键字，下面表格会马上演示它的作用。",
    "insert": "<code>INSERT INTO</code> 加新行，<code>VALUES</code> 用逗号接多组就是批量插。",
    "delete": "<code>DELETE FROM</code> 一定要写 <code>WHERE</code>，不然整张表清空！",
    "update": "<code>UPDATE</code> 配 <code>SET</code> 改值，配 <code>WHERE</code> 选行。",
    "select": "<code>SELECT</code> 选列，<code>WHERE</code> 筛选，<code>ORDER BY</code> 排序，<code>LIMIT</code> 截断。",
    "batch":  "用 <code>IN (...)</code>、<code>CASE WHEN</code> 和 <code>ON DUPLICATE KEY</code> 一条搞定批量操作。"
  };

  var TIPS = {
    "home/keywords":  { aha: "点上面的关键字药丸，看下面表格实时变化！", trap: "写 DELETE / UPDATE 前永远记得加 WHERE。" },
    "insert/single":  { aha: "列名和 VALUES 里的顺序必须一一对应。", trap: "漏写必填字段（NOT NULL）会报错。" },
    "insert/batch":   { aha: "多组括号用逗号隔开，最后一行才加分号。", trap: "主键重复可用 ON DUPLICATE KEY UPDATE 转更新。" },
    "delete/single":  { aha: "删之前先用同样 WHERE SELECT 一眼最安全。", trap: "DROP 是删表，DELETE 是删行。" },
    "delete/batch":   { aha: "WHERE id IN (2, 4) 一次精准删多行。", trap: "漏写 WHERE 会清空整张表！" },
    "update/single":  { aha: "SET 列名 = 新值，改多列用逗号隔开。", trap: "忘写 WHERE 会把全表改成同一个值。" },
    "update/batch":   { aha: "CASE id WHEN ... THEN ... END 可以同时改不同值。", trap: "一定加上外层 WHERE id IN (...)。" },
    "select/where":   { aha: "LIKE '张%' 匹配所有张开头的名字。", trap: "判空用 IS NULL，不用 = NULL。" },
    "select/order":   { aha: "DESC 降序（大→小），ASC 升序（小→大）。", trap: "LIMIT 1, 2 是跳过 1 行再取 2 行。" },
    "batch/all":      { aha: "Upsert：不存在就插入，主键冲突就更新。", trap: "批量删改前先确认影响行数。" }
  };

  function buildAvatarSVG() {
    return (
      '<svg class="cp-svg" viewBox="0 0 64 64" width="52" height="52" fill="none">' +
        '<line x1="32" y1="5" x2="32" y2="13" stroke="#A599FF" stroke-width="2.5" stroke-linecap="round"/>' +
        '<circle id="cp-ant-bulb" cx="32" cy="5" r="3.5" fill="#BEF264"/>' +
        '<rect x="8" y="13" width="48" height="42" rx="14" fill="#1E2436" stroke="#A599FF" stroke-width="2.2"/>' +
        '<rect x="14" y="19" width="36" height="26" rx="9" fill="#0B0F1A" stroke="rgba(190,242,100,0.3)" stroke-width="1.2"/>' +
        '<g id="cp-eyes-group">' +
          '<circle class="cp-pupil" cx="24" cy="31" r="3.8" fill="#BEF264"/>' +
          '<circle class="cp-pupil" cx="40" cy="31" r="3.8" fill="#BEF264"/>' +
        "</g>" +
        '<path id="cp-mouth" d="M 27 39 Q 32 42.5 37 39" stroke="#BEF264" stroke-width="2" stroke-linecap="round" fill="none"/>' +
        '<rect x="4" y="27" width="4" height="12" rx="2" fill="#6D5CE7"/>' +
        '<rect x="56" y="27" width="4" height="12" rx="2" fill="#6D5CE7"/>' +
      "</svg>"
    );
  }

  DSL.Companion = (function () {
    var podEl, eyesEl, mouthEl, bulbEl, avatarWrap, tagEl, speechEl, modeBtn;
    var currentMood = "guide", currentRoute = "home/keywords", subtitleMode = false, minimized = false;

    function wrapBouncyHtml(html, stepMs) {
      var tokens = String(html || "").match(/<[^>]+>|&[a-zA-Z0-9#]+;|[\s\S]/g) || [];
      var ms = stepMs || 13, charIdx = 0, out = "";
      for (var i = 0; i < tokens.length; i++) {
        var tk = tokens[i];
        if (tk.charAt(0) === "<" || tk === " " || tk === "\t" || tk === "\n") out += tk;
        else { out += '<span class="cp-char" style="--cd:' + (Math.min(charIdx, 52) * ms) + 'ms">' + tk + "</span>"; charIdx++; }
      }
      return out;
    }

    function init() {
      var root = typeof document !== "undefined" && document.getElementById("companion-root");
      if (!root) return;
      root.innerHTML =
        '<aside id="companion-pod" class="companion-pod" aria-label="MySQL 精灵">' +
          '<div class="cp-topbar" id="cp-drag-bar" title="可拖动">' +
            '<div class="cp-agent-id"><span class="cp-live-dot"></span><span>' + wrapBouncyHtml("SQL-01 · MySQL 精灵", 20) + '</span><span class="cp-context-tag" id="cp-tag">关键字</span></div>' +
            '<div class="cp-win-btns"><button type="button" class="cp-icon-btn" id="cp-mode-btn">🎬 字幕</button><button type="button" class="cp-icon-btn" id="cp-min-btn">－</button></div>' +
          "</div>" +
          '<div class="cp-body">' +
            '<div class="cp-avatar-wrap" id="cp-avatar">' + buildAvatarSVG() + "</div>" +
            '<div class="cp-content-col"><div class="cp-speech" id="cp-speech">' + wrapBouncyHtml("点一个关键字，看表格怎么变！", 18) + "</div></div>" +
          "</div>" +
          '<div class="cp-footer">' +
            '<button type="button" class="cp-chip" id="cp-btn-aha">💡 要点</button>' +
            '<button type="button" class="cp-chip chip-danger" id="cp-btn-trap">⚡ 易错点</button>' +
          "</div>" +
        "</aside>";

      podEl = document.getElementById("companion-pod");
      eyesEl = document.getElementById("cp-eyes-group");
      mouthEl = document.getElementById("cp-mouth");
      bulbEl = document.getElementById("cp-ant-bulb");
      avatarWrap = document.getElementById("cp-avatar");
      tagEl = document.getElementById("cp-tag");
      speechEl = document.getElementById("cp-speech");
      modeBtn = document.getElementById("cp-mode-btn");
      if (!podEl) return;

      _bindDragging(); _bindControls(); _bindEyeTracking(); _bindEvents();
    }

    function setMood(mood) {
      currentMood = mood || "guide";
      if (!podEl || !eyesEl || !mouthEl || !bulbEl) return;
      podEl.classList.remove("mood-warn", "mood-party", "mood-eureka");
      if (mood === "warn" || mood === "party" || mood === "eureka") podEl.classList.add("mood-" + mood);
      if (mood === "warn") {
        bulbEl.setAttribute("fill", "#FB7185");
        eyesEl.innerHTML = '<text x="24" y="35" text-anchor="middle" fill="#FB7185" font-size="14" font-weight="900">!</text><text x="40" y="35" text-anchor="middle" fill="#FB7185" font-size="14" font-weight="900">!</text>';
        mouthEl.setAttribute("d", "M 26 41 Q 32 36.5 38 41"); mouthEl.setAttribute("stroke", "#FB7185");
      } else {
        bulbEl.setAttribute("fill", "#BEF264");
        eyesEl.innerHTML = '<circle class="cp-pupil" cx="24" cy="31" r="3.8" fill="#BEF264"/><circle class="cp-pupil" cx="40" cy="31" r="3.8" fill="#BEF264"/>';
        mouthEl.setAttribute("d", "M 27 39 Q 32 42.5 37 39"); mouthEl.setAttribute("stroke", "#BEF264");
      }
    }

    function say(opts) {
      if (!speechEl || !podEl) return;
      if (tagEl) tagEl.textContent = opts.tag || "MySQL";
      setMood(opts.mood || "guide");
      speechEl.classList.remove("instant-reveal");
      speechEl.innerHTML = wrapBouncyHtml(opts.html || "", 12);
    }

    function _bindControls() {
      var minBtn = document.getElementById("cp-min-btn");
      var ahaBtn = document.getElementById("cp-btn-aha");
      var trapBtn = document.getElementById("cp-btn-trap");
      if (speechEl && speechEl.addEventListener) speechEl.addEventListener("click", function () { speechEl.classList.add("instant-reveal"); });
      if (modeBtn) modeBtn.addEventListener("click", function (e) {
        e.stopPropagation(); subtitleMode = !subtitleMode; podEl.classList.toggle("subtitle-mode", subtitleMode);
        modeBtn.textContent = subtitleMode ? "💬 卡片" : "🎬 字幕";
        if (subtitleMode) { var w = Math.min(740, (global.innerWidth || 1200) - 32); podEl.style.left = Math.max(16, Math.round(((global.innerWidth || 1200) - w) / 2)) + "px"; podEl.style.top = ""; podEl.style.right = "auto"; podEl.style.bottom = "18px"; }
        else { podEl.style.left = ""; podEl.style.top = ""; podEl.style.right = "24px"; podEl.style.bottom = "22px"; }
      });
      if (minBtn) minBtn.addEventListener("click", function (e) { e.stopPropagation(); minimized = true; podEl.classList.add("minimized"); podEl.style.left = ""; podEl.style.top = ""; podEl.style.right = "22px"; podEl.style.bottom = "22px"; });
      if (avatarWrap) avatarWrap.addEventListener("click", function () { if (minimized) { minimized = false; podEl.classList.remove("minimized"); } });
      if (ahaBtn) ahaBtn.addEventListener("click", function () { var t = TIPS[currentRoute] || {}; say({ tag: "💡 要点", mood: "eureka", html: t.aha || "增删改查先记熟 4 个关键字。" }); });
      if (trapBtn) trapBtn.addEventListener("click", function () { var t = TIPS[currentRoute] || {}; say({ tag: "⚡ 易错点", mood: "warn", html: t.trap || "别漏写 WHERE。" }); });
    }

    function _bindDragging() {
      var dragBar = document.getElementById("cp-drag-bar");
      if (!dragBar || !podEl || !podEl.addEventListener) return;
      var dragging = false, startX = 0, startY = 0, origLeft = 0, origTop = 0;
      podEl.addEventListener("pointerdown", function (e) {
        if (e.target && e.target.closest && e.target.closest("button")) return;
        if (!minimized && !(e.target && e.target.closest && e.target.closest("#cp-drag-bar"))) return;
        var rect = podEl.getBoundingClientRect(); dragging = true;
        startX = e.clientX; startY = e.clientY; origLeft = rect.left; origTop = rect.top;
        podEl.classList.add("is-dragging");
      });
      podEl.addEventListener("pointermove", function (e) {
        if (!dragging) return;
        var vw = global.innerWidth || 1280, vh = global.innerHeight || 800, rect = podEl.getBoundingClientRect();
        podEl.style.left = Math.max(8, Math.min(vw - rect.width - 8, origLeft + (e.clientX - startX))) + "px";
        podEl.style.top = Math.max(60, Math.min(vh - rect.height - 8, origTop + (e.clientY - startY))) + "px";
        podEl.style.right = "auto"; podEl.style.bottom = "auto";
      });
      function endDrag() { dragging = false; podEl.classList.remove("is-dragging"); }
      podEl.addEventListener("pointerup", endDrag); podEl.addEventListener("pointercancel", endDrag);
    }

    function _bindEyeTracking() {
      if (typeof document === "undefined" || !document.addEventListener) return;
      document.addEventListener("pointermove", function (e) {
        if (currentMood !== "guide" || !podEl || !eyesEl) return;
        var r = podEl.getBoundingClientRect(); if (!r.width) return;
        var ang = Math.atan2(e.clientY - (r.top + 45), e.clientX - (r.left + 38));
        var dist = Math.min(2.4, Math.hypot(e.clientX - (r.left + 38), e.clientY - (r.top + 45)) / 90);
        var ox = Math.cos(ang) * dist, oy = Math.sin(ang) * dist;
        var pupils = eyesEl.querySelectorAll(".cp-pupil");
        if (pupils[0]) { pupils[0].setAttribute("cx", (24 + ox).toFixed(1)); pupils[0].setAttribute("cy", (31 + oy).toFixed(1)); }
        if (pupils[1]) { pupils[1].setAttribute("cx", (40 + ox).toFixed(1)); pupils[1].setAttribute("cy", (31 + oy).toFixed(1)); }
      });
    }

    function _bindEvents() {
      DSL.on("routeChange", function (p) {
        currentRoute = p.routeKey;
        say({ tag: p.sublab.title, mood: "guide", html: INTRO[p.chapter.id] || "" });
      });
      DSL.on("stepChange", function (p) {
        var st = p.step; if (!st) return;
        say({ tag: st.isBug ? "💥 注意" : "步骤 " + (p.idx + 1) + "/" + p.total, mood: st.isBug ? "warn" : "eureka", html: "<strong>" + esc(st.title) + "</strong>：" + esc(st.detail) });
      });
      DSL.on("quizAttempt", function (p) {
        say(p.correct ? { tag: "✓ 答对", mood: "party", html: esc(p.feedback) } : { tag: "再想想", mood: "warn", html: esc(p.feedback) });
      });
      DSL.on("topAction", function (p) { say({ tag: p.tag || "MySQL", mood: p.mood || "guide", html: p.html || "" }); });
    }

    return { init: init, say: say, wrapBouncyHtml: wrapBouncyHtml };
  })();
})(window);
