(function (global) {
  "use strict";

  var DSL = global.DSL;
  var esc = DSL.esc;

  var KEY_THEME = "dbl_theme_v1";
  var KEY_MASTER = "dbl_mastered_v1";

  var state = {
    chapterId: "",
    sublabId: "",
    homeCleanup: null,
    mastered: loadMastered(),
    cmdSelectedIdx: 0,
    cmdFiltered: []
  };

  function loadMastered() {
    try {
      var raw = localStorage.getItem(KEY_MASTER);
      return raw ? JSON.parse(raw) : {};
    } catch (e) { return {}; }
  }

  function saveMastered() {
    try { localStorage.setItem(KEY_MASTER, JSON.stringify(state.mastered)); } catch (e) {}
  }

  function getAllRoutes() {
    var list = [];
    DSL.CHAPTERS.forEach(function (ch) {
      ch.sublabs.forEach(function (sl) {
        list.push({ key: ch.id + "/" + sl.id, chapter: ch, sublab: sl });
      });
    });
    return list;
  }

  function showToast(text) {
    var area = document.getElementById("toast-area");
    if (!area) return;
    var el = document.createElement("div");
    el.className = "toast-msg";
    el.textContent = text;
    area.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 2900);
  }

  function initTopControls() {
    var savedTheme = "light";
    try { savedTheme = localStorage.getItem(KEY_THEME) || "light"; } catch (e) {}
    applyTheme(savedTheme, true);

    var themeBtn = document.getElementById("theme-toggle-btn");
    if (themeBtn) {
      themeBtn.addEventListener("click", function () {
        var cur = document.documentElement.getAttribute("data-theme") || "light";
        applyTheme(cur === "dark" ? "light" : "dark", false);
      });
    }

    var audioBtn = document.getElementById("audio-toggle-btn");
    function syncAudioBtn() {
      var on = DSL.Audio.isEnabled();
      var ic = document.getElementById("audio-icon");
      var tx = document.getElementById("audio-text");
      if (ic) ic.textContent = on ? "🔊" : "🔇";
      if (tx) tx.textContent = on ? "音效" : "静音";
    }
    syncAudioBtn();
    if (audioBtn) {
      audioBtn.addEventListener("click", function () {
        var nowOn = DSL.Audio.toggle();
        syncAudioBtn();
        DSL.emit("topAction", {
          tag: nowOn ? "🔊 声学反馈开启" : "🔇 静音模式",
          mood: nowOn ? "eureka" : "guide",
          html: nowOn ? "已开启 Web Audio 合成器！每次查询执行、页分裂与死锁警报均有专属音效~" : "已切换为静音模式。"
        });
      });
    }

    var rmToggle = document.getElementById("roadmap-toggle-btn");
    var backdrop = document.getElementById("sidebar-backdrop");
    if (rmToggle) {
      rmToggle.addEventListener("click", function () {
        if (global.innerWidth <= 900) document.body.classList.toggle("sidebar-open");
        else {
          var collapsed = document.body.classList.toggle("sidebar-collapsed");
          DSL.emit("topAction", {
            tag: collapsed ? "沉浸宽屏" : "目录展开",
            mood: "guide",
            html: collapsed ? "左侧目录已收起，按 <kbd>Ctrl+K</kbd> 随时快速跃迁~" : "目录已展开，共 <strong>8 章 · 16 个数据库内核实验</strong>！"
          });
        }
      });
    }
    if (backdrop) backdrop.addEventListener("click", function () { document.body.classList.remove("sidebar-open"); });
  }

  function applyTheme(t, silent) {
    document.documentElement.setAttribute("data-theme", t);
    try { localStorage.setItem(KEY_THEME, t); } catch (e) {}
    var ic = document.getElementById("theme-icon");
    var tx = document.getElementById("theme-text");
    if (ic) ic.textContent = t === "dark" ? "☀" : "🌙";
    if (tx) tx.textContent = t === "dark" ? "浅色" : "深色";
    if (!silent) {
      DSL.Audio.pop();
      DSL.emit("topAction", {
        tag: t === "dark" ? "🌙 深空黑曜石实验室" : "☀ 工程草稿纸浅色模式",
        mood: "eureka",
        html: t === "dark" ? "已切换至黑曜石深色模式！" : "已切回经典浅色点阵草稿纸模式！"
      });
    }
  }

  function renderRoadmap() {
    var nav = document.getElementById("roadmap-nav");
    if (!nav) return;
    var all = getAllRoutes();
    var doneCount = all.filter(function (r) { return Boolean(state.mastered[r.key]); }).length;
    var pct = all.length ? Math.round((doneCount / all.length) * 100) : 0;

    var ctr = document.getElementById("mastery-counter");
    var fill = document.getElementById("mastery-bar-fill");
    if (ctr) ctr.textContent = doneCount + " / " + all.length + " 实验";
    if (fill) fill.style.width = pct + "%";

    var html = "";
    DSL.MODULES.forEach(function (mod) {
      html += '<div class="rm-module"><div class="rm-module-label">' + esc(mod.title) + "</div>";
      DSL.CHAPTERS.filter(function (c) { return c.moduleId === mod.id; }).forEach(function (ch) {
        var isChActive = ch.id === state.chapterId;
        var chDone = ch.sublabs.filter(function (s) { return Boolean(state.mastered[ch.id + "/" + s.id]); }).length;
        html += '<div class="rm-chapter">' +
          '<a href="#' + ch.id + "/" + ch.sublabs[0].id + '" class="rm-ch-link' + (isChActive ? " active" : "") + '">' +
            '<span class="rm-num">' + esc(ch.num) + "</span>" +
            '<span class="rm-ch-title">' + esc(ch.title) + "</span>" +
            '<span class="rm-count">' + chDone + "/" + ch.sublabs.length + "</span>" +
          "</a>";
        if (isChActive) {
          html += '<div class="rm-sublist">';
          ch.sublabs.forEach(function (sl) {
            var rKey = ch.id + "/" + sl.id;
            var isSub = sl.id === state.sublabId;
            var ok = Boolean(state.mastered[rKey]);
            html += '<a href="#' + rKey + '" class="rm-sublink' + (isSub ? " active" : "") + '">' +
              "<span>" + esc(sl.title) + "</span>" +
              (ok ? '<span class="rm-sub-done">✓</span>' : "") +
            "</a>";
          });
          html += "</div>";
        }
        html += "</div>";
      });
      html += "</div>";
    });
    nav.innerHTML = html;
    nav.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () { document.body.classList.remove("sidebar-open"); });
    });
  }

  function renderActiveLab(chapterChanged) {
    var chIdx = DSL.CHAPTERS.findIndex(function (c) { return c.id === state.chapterId; });
    if (chIdx < 0) chIdx = 0;
    var ch = DSL.CHAPTERS[chIdx];
    var sl = ch.sublabs.find(function (s) { return s.id === state.sublabId; }) || ch.sublabs[0];
    state.chapterId = ch.id;
    state.sublabId = sl.id;
    var routeKey = ch.id + "/" + sl.id;

    document.title = ch.title + " · " + sl.title + " · MySQL 实验室";
    renderRoadmap();

    var main = document.getElementById("lab-main");
    if (!main) return;
    if (state.homeCleanup && typeof state.homeCleanup.destroy === "function") {
      state.homeCleanup.destroy();
      state.homeCleanup = null;
    }

    if (routeKey === "home/keywords" && typeof DSL.renderKeywordHome === "function") {
      state.homeCleanup = DSL.renderKeywordHome(main);
      DSL.emit("routeChange", { routeKey: routeKey, chapter: ch, sublab: sl, chapterChanged: chapterChanged });
      return;
    }

    var tabsHtml = ch.sublabs.map(function (item) {
      var k = ch.id + "/" + item.id;
      var active = item.id === sl.id;
      var done = Boolean(state.mastered[k]);
      return '<a href="#' + k + '" role="tab" aria-selected="' + active + '" class="sublab-tab' + (active ? " active" : "") + '">' +
        "<span>" + esc(item.title) + "</span>" +
        (done ? '<span style="color:#84CC16">✓</span>' : "") +
      "</a>";
    }).join("");

    var prevCh = chIdx > 0 ? DSL.CHAPTERS[chIdx - 1] : null;
    var nextCh = chIdx < DSL.CHAPTERS.length - 1 ? DSL.CHAPTERS[chIdx + 1] : null;

    main.innerHTML =
      '<div class="stage-enter">' +
        '<section class="chapter-hero-banner">' +
          '<div class="hero-copy">' +
            '<div class="hero-ch-no">第 ' + esc(ch.num) + " 章 · MYSQL 8.0 SQL LAB</div>" +
            '<h1 class="hero-ch-title">' + esc(ch.title) + "</h1>" +
            '<p class="hero-ch-motto">' + esc(ch.motto) + "</p>" +
          "</div>" +
          '<div class="hero-emblem" id="hero-emblem-btn" title="点击解读本章核心印记">' +
            '<div class="emblem-back"></div>' +
            '<div class="emblem-front"></div>' +
            '<div class="emblem-pill">' + esc(ch.emblem) + "</div>" +
          "</div>" +
        "</section>" +
        '<div class="sublab-tabs-bar" role="tablist" aria-label="本章实验">' + tabsHtml + "</div>" +
        '<div id="workbench-mount"></div>' +
        '<section class="pedagogy-row">' +
          '<div class="guess-card" id="guess-mount"></div>' +
          '<div class="practice-card">' +
            '<span class="sec-eyebrow">实战要点 · 生产调优清单</span>' +
            '<h3 class="practice-title">在 ' + esc(sl.fileName) + ' 中掌握以下工程细节</h3>' +
            '<ul class="practice-list">' +
              (sl.practice || []).map(function (p) { return "<li>" + esc(p) + "</li>"; }).join("") +
            "</ul>" +
          "</div>" +
        "</section>" +
        '<footer class="chapter-nav-footer">' +
          (prevCh ? '<a class="ch-nav-card prev" href="#' + prevCh.id + "/" + prevCh.sublabs[0].id + '"><span class="ch-nav-dir">← 上一章</span><span class="ch-nav-name">第 ' + esc(prevCh.num) + " 章 · " + esc(prevCh.title) + "</span></a>" : "<div></div>") +
          (nextCh ? '<a class="ch-nav-card next" href="#' + nextCh.id + "/" + nextCh.sublabs[0].id + '"><span class="ch-nav-dir">下一章 →</span><span class="ch-nav-name">第 ' + esc(nextCh.num) + " 章 · " + esc(nextCh.title) + "</span></a>" : "<div></div>") +
        "</footer>" +
      "</div>";

    var emblemBtn = document.getElementById("hero-emblem-btn");
    if (emblemBtn) {
      emblemBtn.addEventListener("click", function () {
        DSL.Audio.pop();
        DSL.emit("topAction", {
          tag: "核心印记 · " + ch.emblem,
          mood: "eureka",
          html: "<strong>第 " + esc(ch.num) + " 章《" + esc(ch.title) + "》</strong>核心心法：<code>" + esc(ch.emblem) + "</code> —— " + esc(ch.motto)
        });
      });
    }

    var wbMount = document.getElementById("workbench-mount");
    var factory = DSL.LABS[routeKey];
    if (wbMount && typeof factory === "function") factory(wbMount, sl);

    renderGuessQuiz(ch, sl, routeKey);
    DSL.emit("routeChange", { routeKey: routeKey, chapter: ch, sublab: sl, chapterChanged: chapterChanged });
  }

  function renderGuessQuiz(ch, sl, routeKey) {
    var box = document.getElementById("guess-mount");
    if (!box || !sl.quiz) return;
    var q = sl.quiz;
    var alreadyDone = Boolean(state.mastered[routeKey]);

    box.innerHTML =
      '<span class="sec-eyebrow">先猜一下 · 即时判题' + (alreadyDone ? " ✓ 已通关" : "") + "</span>" +
      '<p class="guess-q">' + esc(q.q) + "</p>" +
      '<div class="guess-opts">' +
        q.options.map(function (opt, i) {
          return '<button type="button" class="guess-opt-btn' + (alreadyDone && i === q.answer ? " right" : "") + '" data-oi="' + i + '">' + esc(opt) + "</button>";
        }).join("") +
      "</div>" +
      '<div class="guess-feedback" id="guess-fb" ' + (alreadyDone ? "" : "hidden") + ">" + (alreadyDone ? esc(q.rightFeedback) : "") + "</div>";

    var fb = box.querySelector("#guess-fb");
    box.querySelectorAll(".guess-opt-btn").forEach(function (btn) {
      btn.addEventListener("click", function (ev) {
        var picked = Number(btn.getAttribute("data-oi"));
        box.querySelectorAll(".guess-opt-btn").forEach(function (b) { b.classList.remove("right", "wrong"); });
        fb.hidden = false;
        if (picked === q.answer) {
          btn.classList.add("right");
          fb.textContent = q.rightFeedback;
          DSL.Audio.success();
          DSL.Motion.burst(ev && ev.clientX, ev && ev.clientY);
          var chCleared = false;
          if (!state.mastered[routeKey]) {
            state.mastered[routeKey] = true;
            saveMastered();
            renderRoadmap();
            chCleared = ch.sublabs.every(function (s) { return Boolean(state.mastered[ch.id + "/" + s.id]); });
            if (chCleared) showToast("🎉 恭喜满星通关第 " + ch.num + " 章《" + ch.title + "》！");
          }
          DSL.emit("quizAttempt", { correct: true, feedback: q.rightFeedback, chapterCleared: chCleared });
        } else {
          btn.classList.add("wrong");
          var wf = q.wrongFeedback || "再试一次，对照上方动画核对一下。";
          fb.textContent = wf;
          DSL.Audio.wrong();
          DSL.emit("quizAttempt", { correct: false, feedback: wf });
        }
      });
    });
  }

  function initCommandPalette() {
    var modal = document.getElementById("cmd-modal");
    var backdrop = document.getElementById("cmd-backdrop");
    var openBtn = document.getElementById("cmd-open-btn");
    var input = document.getElementById("cmd-input");
    var listEl = document.getElementById("cmd-list");
    if (!modal || !input || !listEl) return;

    function openModal() {
      modal.hidden = false;
      input.value = "";
      updateResults("");
      setTimeout(function () { input.focus(); }, 10);
      DSL.emit("topAction", { tag: "⌨ 快速检索", mood: "think", html: "输入 <code>WHERE</code>、<code>GROUP BY</code>、<code>JOIN</code> 或 <code>ROLLBACK</code> 回车秒跳~" });
    }
    function closeModal() { modal.hidden = true; }
    function updateResults(query) {
      var q = query.trim().toLowerCase();
      state.cmdFiltered = getAllRoutes().filter(function (r) {
        if (!q) return true;
        return (r.chapter.num + " " + r.chapter.title + " " + r.sublab.title + " " + r.sublab.funcName + " " + r.key).toLowerCase().indexOf(q) >= 0;
      });
      state.cmdSelectedIdx = 0;
      drawList();
    }
    function drawList() {
      if (!state.cmdFiltered.length) {
        listEl.innerHTML = '<div style="padding:18px;text-align:center;color:var(--text-muted);font-size:13px;">未找到匹配的实验</div>';
        return;
      }
      listEl.innerHTML = state.cmdFiltered.map(function (r, i) {
        return '<div class="cmd-row' + (i === state.cmdSelectedIdx ? " active" : "") + '" data-k="' + r.key + '">' +
          "<span><strong>" + esc(r.chapter.num + " " + r.chapter.title) + "</strong> / " + esc(r.sublab.title) + "</span>" +
          '<span class="mono" style="font-size:11px;opacity:0.75">' + esc(r.sublab.fileName) + "</span>" +
        "</div>";
      }).join("");
      listEl.querySelectorAll(".cmd-row").forEach(function (row) {
        row.addEventListener("click", function () { global.location.hash = "#" + row.getAttribute("data-k"); closeModal(); });
      });
    }

    if (openBtn) openBtn.addEventListener("click", openModal);
    if (backdrop) backdrop.addEventListener("click", closeModal);
    input.addEventListener("input", function () { updateResults(this.value); });
    input.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { closeModal(); return; }
      if (e.key === "ArrowDown" && state.cmdFiltered.length) { e.preventDefault(); state.cmdSelectedIdx = (state.cmdSelectedIdx + 1) % state.cmdFiltered.length; drawList(); }
      else if (e.key === "ArrowUp" && state.cmdFiltered.length) { e.preventDefault(); state.cmdSelectedIdx = (state.cmdSelectedIdx - 1 + state.cmdFiltered.length) % state.cmdFiltered.length; drawList(); }
      else if (e.key === "Enter" && state.cmdFiltered[state.cmdSelectedIdx]) { e.preventDefault(); global.location.hash = "#" + state.cmdFiltered[state.cmdSelectedIdx].key; closeModal(); }
    });

    document.addEventListener("keydown", function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); if (modal.hidden) openModal(); else closeModal(); return; }
      if (!modal.hidden) { if (e.key === "Escape") closeModal(); return; }
      var tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : "";
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      var pl = DSL.activePlayer;
      if (!pl) return;
      if (e.code === "Space") { e.preventDefault(); pl.togglePlay(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); pl.pause(); pl.goTo(pl.idx + 1, true, "hotkeyNext"); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); pl.pause(); pl.goTo(pl.idx - 1, true, "hotkeyPrev"); }
    });
  }

  function resolveHash() {
    var raw = (global.location.hash || "").replace(/^#/, "").trim() || "home/keywords";
    var parts = raw.split("/");
    var ch = DSL.CHAPTERS.find(function (c) { return c.id === parts[0]; }) || DSL.CHAPTERS[0];
    var sl = ch.sublabs.find(function (s) { return s.id === parts[1]; }) || ch.sublabs[0];
    var prevCh = state.chapterId;
    state.chapterId = ch.id;
    state.sublabId = sl.id;
    renderActiveLab(prevCh !== ch.id);
    global.scrollTo({ top: 0, behavior: "auto" });
  }

  function boot() {
    initTopControls();
    if (DSL.Companion && typeof DSL.Companion.init === "function") DSL.Companion.init();
    initCommandPalette();
    global.addEventListener("hashchange", resolveHash);
    resolveHash();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})(window);
