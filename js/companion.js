/* ═══════════════════════════════════════════════════════════════
   SQL-01 · MySQL 精灵 — 全局可拖拽悬浮交互伴侣（MySQL 语句实战版）
   ═══════════════════════════════════════════════════════════════ */
(function (global) {
  "use strict";

  var DSL = global.DSL;
  var esc = DSL.esc;

  var CHAPTER_INTRO = {
    "ddl-dml":       "先用 <code>CREATE TABLE</code> 立好字段和约束规矩，再用 <code>INSERT/UPDATE/DELETE</code> 安全操作表数据。",
    "select-basic":  "读懂任何一条 SELECT 的秘诀：看清每一行怎么经过 <code>FROM → WHERE → ORDER BY → LIMIT</code>！",
    "group-agg":     "记住铁律：<code>WHERE</code> 筛原始行，<code>GROUP BY</code> 装分组桶，<code>HAVING</code> 筛整只桶！",
    "multi-join":    "拆开的表靠 <code>ON</code> 条件重新拼起来；想看未匹配行补 NULL 就用 <code>LEFT JOIN</code>。",
    "builtin-fn":    "<code>CONCAT/COALESCE/DATE_FORMAT</code> 原地清洗列值，<code>CASE WHEN</code> 按分支从上到下打标！",
    "window-fn":     "窗口函数最大的魔法：<b>不压扁明细行</b>，把排名和累计余额直接贴在每一行旁边。",
    "index-explain": "用 <code>EXPLAIN</code> 看清查询是翻完 10 万行书页（ALL），还是直奔索引目录（ref）。",
    "tx-lock":       "转账必须放进事务：要么 <code>COMMIT</code> 一起成功，要么 <code>ROLLBACK</code> 一键回到起点！"
  };

  var SUBLAB_INSIGHT = {
    "ddl-dml/create-table": { enter: "逐列搭建 <code>students</code> 表结构，观察主键、唯一、非空和 CHECK 约束如何保护数据。", aha: "UNIQUE 约束会拒绝重复值并抛 1062 错误，宁可在入库时报错也绝不放进脏数据！", trap: "生产环境用 <code>ALTER TABLE</code> 改大表前要注意是否会触发锁表或重建。" },
    "ddl-dml/crud": { enter: "实时看着每一行被 INSERT 新增、UPDATE 改写、DELETE 删除。", aha: "每次写 UPDATE / DELETE 前，先用同一个 WHERE 做一次 SELECT 确认行数！", trap: "点击「💥 漏写 WHERE」体验一键清零整张表的生产噩梦。" },
    "select-basic/where-filter": { enter: "直接盯着表格里的 6 行数据：绿色保留，灰色划线被淘汰！", aha: "多值等值判断优先用 <code>IN ('后端','算法')</code>，清晰又好走索引。", trap: "判断空值必须用 <code>IS NULL</code>，不能写 <code>= NULL</code>。" },
    "select-basic/order-limit": { enter: "先按 score DESC 排好序，再用 <code>LIMIT offset, count</code> 框出分页窗口。", aha: "<code>LIMIT 1, 2</code> = 跳过第 1 行，取接下来的 2 行！", trap: "分页排序若有同分，记得加上第二排序列 <code>id ASC</code> 防止翻页乱序重复。" },
    "group-agg/group-by": { enter: "6 行明细按 dept 分进 3 个彩色桶，每只桶自己算 COUNT / AVG / MAX。", aha: "<code>COUNT(*)</code> 算总行数，<code>COUNT(col)</code> 会跳过 NULL！", trap: "开启 <code>ONLY_FULL_GROUP_BY</code> 时，SELECT 非聚合列必须出现在 GROUP BY 里。" },
    "group-agg/having-vs-where": { enter: "双道闸门动画：WHERE 先挡单行，GROUP BY 装桶，HAVING 再挡整桶！", aha: "执行 WHERE 时还没分组，所以聚合条件必须写在 HAVING 里！", trap: "能放 WHERE 的行级条件尽量别拖到 HAVING，提前减行更快。" },
    "multi-join/inner-left": { enter: "左右两张真实表横向对齐：观察周新(dept_id=NULL) 在两种 JOIN 下的命运。", aha: "<code>LEFT JOIN</code> 保住左表所有行，右表没匹配上的列自动补 <code>NULL</code>。", trap: "把右表过滤条件误写进 WHERE 会让 LEFT JOIN 退化成 INNER JOIN！" },
    "multi-join/subquery-cte": { enter: "先把各部门平均分放进临时表 <code>dept_avg</code>，主查询再 JOIN 它筛选超均分学生。", aha: "MySQL 8 的 <code>WITH cte AS (...)</code> 让复杂 SQL 像写函数一样模块化。", trap: "子查询含 NULL 时慎用 <code>NOT IN</code>，容易整条返回空集！" },
    "builtin-fn/str-date": { enter: "看字符串、手机号 NULL、日期单元格如何被 SQL 函数原地转换。", aha: "<code>COALESCE(phone, '未绑定')</code> 是防 CONCAT 变 NULL 的神器。", trap: "不要在 WHERE 里给索引列套函数（如 <code>YEAR(col)</code>），会失效走全表扫！" },
    "builtin-fn/case-when": { enter: "每行按顺序匹配 WHEN 分支，命中第一个为真的就停下并打标。", aha: "阈值必须从严到宽写（先 >=90 再 >=80 再 >=60），别放反！", trap: "忘写 ELSE 时未匹配行会变成 NULL。" },
    "window-fn/row-rank": { enter: "同分 [95, 88, 88, 80] 直观对比三大排位函数的数字差异！", aha: "记住口诀：<code>ROW_NUMBER=1234</code>，<code>RANK=1224</code>，<code>DENSE_RANK=1223</code>。", trap: "窗口函数不能直接写在 WHERE 里，需包一层 CTE 或子查询过滤。" },
    "window-fn/lag-sum": { enter: "不丢掉任何月份明细，直接在旁边算出上月营收、环比 diff 和滚动累计总额！", aha: "<code>LAG(rev, 1, 0)</code> 第三个参数可以在第一行没前驱时自动补 0。", trap: "按部门各自累计时别忘了加 <code>PARTITION BY dept</code>。" },
    "index-explain/btree-lookup": { enter: "同一条 SELECT 在加索引前后，<code>EXPLAIN</code> 的 type 与 rows 发生天翻地覆的变化！", aha: "<code>type=ALL</code> 是全表扫警报；加索引后直接变 <code>type=ref</code>、rows 从 10 万骤降至 2！", trap: "索引不是越多越好，每次写入都要同步维护索引树。" },
    "index-explain/leftmost-prefix": { enter: "联合索引 <code>(dept, age, score)</code> 就像先按部门、再按年龄排的电话簿。", aha: "缺少最左列 <code>dept</code> 时整个 B+ 树无法精确定位，直接失效！", trap: "遇到 <code>&gt;</code>、<code>&lt;</code>、<code>BETWEEN</code> 范围条件后，后面的列无法继续二分定位。" },
    "tx-lock/acid-rollback": { enter: "Alice 与 Bob 的 1000 元总账本：要么一起 COMMIT，要么 ROLLBACK 原路复原！", aha: "未提交的事务断开或异常会自动回滚，保证转账绝不丢钱（原子性）。", trap: "DDL 语句（CREATE/ALTER TABLE）会隐式 COMMIT，不能被 ROLLBACK 撤销！" },
    "tx-lock/row-lock": { enter: "并发事务 T1/T2 抢同一行锁时如何排队 vs 交叉加锁引发 ERROR 1213 死锁。", aha: "所有事务统一按主键升序（先 id=1 再 id=2）加锁，彻底消灭死锁环！", trap: "<code>FOR UPDATE</code> 若 WHERE 没命中索引，可能升级锁住整张表！" }
  };

  var JOKES = [
    "DBA 的终极自律：写 <code>DELETE</code> 前先念三遍 WHERE 在哪！",
    "为什么 MySQL 里的 <code>NULL = NULL</code> 不是 TRUE？因为未知和未知不一定相等~",
    "按住我的顶栏可以拖来拖去，点「🎬 字幕」还能切底部宽屏字幕条模式！"
  ];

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
    var currentMood = "guide", currentRoute = "select-basic/where-filter", subtitleMode = false, minimized = false, jokeIdx = 0;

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
        '<aside id="companion-pod" class="companion-pod" aria-label="MySQL 精灵对话框">' +
          '<div class="cp-topbar" id="cp-drag-bar" title="按住可任意拖动对话框位置">' +
            '<div class="cp-agent-id"><span class="cp-live-dot"></span><span>' + wrapBouncyHtml("SQL-01 · MySQL 精灵", 22) + '</span><span class="cp-context-tag" id="cp-tag">SQL 导览</span></div>' +
            '<div class="cp-win-btns"><button type="button" class="cp-icon-btn" id="cp-mode-btn">🎬 字幕</button><button type="button" class="cp-icon-btn" id="cp-min-btn">－</button></div>' +
          "</div>" +
          '<div class="cp-body">' +
            '<div class="cp-avatar-wrap" id="cp-avatar" title="戳我试试彩蛋">' + buildAvatarSVG() + "</div>" +
            '<div class="cp-content-col"><div class="cp-speech" id="cp-speech">' + wrapBouncyHtml("正在连接 MySQL 8.0...", 20) + "</div></div>" +
          "</div>" +
          '<div class="cp-footer">' +
            '<button type="button" class="cp-chip" id="cp-btn-aha">💡 一句话秒懂</button>' +
            '<button type="button" class="cp-chip chip-danger" id="cp-btn-trap">⚡ 避坑/演示错误</button>' +
            '<button type="button" class="cp-chip" id="cp-btn-quiz">🎯 考考我</button>' +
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
      } else if (mood === "eureka" || mood === "party") {
        bulbEl.setAttribute("fill", "#BEF264");
        eyesEl.innerHTML = '<text x="24" y="35" text-anchor="middle" fill="#BEF264" font-size="13" font-weight="900">✦</text><text x="40" y="35" text-anchor="middle" fill="#BEF264" font-size="13" font-weight="900">✦</text>';
        mouthEl.setAttribute("d", "M 25 38 Q 32 44 39 38"); mouthEl.setAttribute("stroke", "#BEF264");
      } else {
        bulbEl.setAttribute("fill", "#BEF264");
        eyesEl.innerHTML = '<circle class="cp-pupil" cx="24" cy="31" r="3.8" fill="#BEF264"/><circle class="cp-pupil" cx="40" cy="31" r="3.8" fill="#BEF264"/>';
        mouthEl.setAttribute("d", "M 27 39 Q 32 42.5 37 39"); mouthEl.setAttribute("stroke", "#BEF264");
      }
    }

    function say(opts) {
      if (!speechEl || !podEl) return;
      if (tagEl) tagEl.textContent = opts.tag || "SQL 解说";
      setMood(opts.mood || "guide");
      speechEl.classList.remove("instant-reveal");
      speechEl.innerHTML = wrapBouncyHtml(opts.html || "", 13);
    }

    function _bindControls() {
      var minBtn = document.getElementById("cp-min-btn");
      var ahaBtn = document.getElementById("cp-btn-aha");
      var trapBtn = document.getElementById("cp-btn-trap");
      var quizBtn = document.getElementById("cp-btn-quiz");
      if (speechEl && speechEl.addEventListener) speechEl.addEventListener("click", function () { speechEl.classList.add("instant-reveal"); });
      if (modeBtn) modeBtn.addEventListener("click", function (e) {
        e.stopPropagation(); subtitleMode = !subtitleMode; podEl.classList.toggle("subtitle-mode", subtitleMode);
        modeBtn.textContent = subtitleMode ? "💬 卡片" : "🎬 字幕";
        if (subtitleMode) { var w = Math.min(740, (global.innerWidth || 1200) - 32); podEl.style.left = Math.max(16, Math.round(((global.innerWidth || 1200) - w) / 2)) + "px"; podEl.style.top = ""; podEl.style.right = "auto"; podEl.style.bottom = "18px"; }
        else { podEl.style.left = ""; podEl.style.top = ""; podEl.style.right = "24px"; podEl.style.bottom = "22px"; }
        DSL.Audio.pop();
      });
      if (minBtn) minBtn.addEventListener("click", function (e) { e.stopPropagation(); minimized = true; podEl.classList.add("minimized"); podEl.style.left = ""; podEl.style.top = ""; podEl.style.right = "22px"; podEl.style.bottom = "22px"; });
      if (avatarWrap) avatarWrap.addEventListener("click", function () {
        if (podEl._wasDragged) return;
        if (minimized) { minimized = false; podEl.classList.remove("minimized"); return; }
        say({ tag: "🎲 MySQL 彩蛋", mood: "party", html: JOKES[jokeIdx++ % JOKES.length] });
      });
      if (ahaBtn) ahaBtn.addEventListener("click", function () { var info = SUBLAB_INSIGHT[currentRoute] || {}; say({ tag: "💡 一句话秒懂", mood: "eureka", html: info.aha || "盯紧表格每一行的去留变化！" }); });
      if (trapBtn) trapBtn.addEventListener("click", function () {
        var bugBtn = typeof document !== "undefined" && document.querySelector("#wb-case-bar .bug-btn");
        if (bugBtn && !bugBtn.classList.contains("active")) { bugBtn.click(); return; }
        var info = SUBLAB_INSIGHT[currentRoute] || {};
        say({ tag: "⚡ 高频避坑", mood: "warn", html: info.trap || "小心漏写 WHERE、索引失效与死锁！" });
      });
      if (quizBtn) quizBtn.addEventListener("click", function () { var g = typeof document !== "undefined" && document.getElementById("guess-mount"); if (g && g.scrollIntoView) g.scrollIntoView({ behavior: "smooth", block: "center" }); say({ tag: "🎯 随堂挑战", mood: "eureka", html: "来试试下方的<strong>「先猜一下」</strong>！" }); });
    }

    function _bindDragging() {
      var dragBar = document.getElementById("cp-drag-bar");
      if (!dragBar || !podEl || !podEl.addEventListener) return;
      var dragging = false, startX = 0, startY = 0, origLeft = 0, origTop = 0;
      podEl.addEventListener("pointerdown", function (e) {
        if (e.target && e.target.closest && e.target.closest("button")) return;
        if (!minimized && !(e.target && e.target.closest && e.target.closest("#cp-drag-bar"))) return;
        var rect = podEl.getBoundingClientRect(); dragging = true; podEl._wasDragged = false;
        startX = e.clientX; startY = e.clientY; origLeft = rect.left; origTop = rect.top;
        podEl.classList.add("is-dragging");
        if (podEl.setPointerCapture && e.pointerId !== undefined) try { podEl.setPointerCapture(e.pointerId); } catch (err) {}
      });
      podEl.addEventListener("pointermove", function (e) {
        if (!dragging) return;
        var dx = e.clientX - startX, dy = e.clientY - startY;
        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) podEl._wasDragged = true;
        var vw = global.innerWidth || 1280, vh = global.innerHeight || 800, rect = podEl.getBoundingClientRect();
        podEl.style.left = Math.max(8, Math.min(vw - rect.width - 8, origLeft + dx)) + "px";
        podEl.style.top = Math.max(60, Math.min(vh - rect.height - 8, origTop + dy)) + "px";
        podEl.style.right = "auto"; podEl.style.bottom = "auto";
      });
      function endDrag(e) { if (!dragging) return; dragging = false; podEl.classList.remove("is-dragging"); setTimeout(function () { podEl._wasDragged = false; }, 60); }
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
        var info = SUBLAB_INSIGHT[p.routeKey] || {};
        say({ tag: "第 " + p.chapter.num + " 章 · " + p.sublab.title, mood: "guide", html: (p.chapterChanged && CHAPTER_INTRO[p.chapter.id] ? CHAPTER_INTRO[p.chapter.id] + "<br/>" : "") + (info.enter || "") });
      });
      DSL.on("stepChange", function (p) {
        var st = p.step; if (!st) return;
        say({ tag: (st.isBug ? "💥 错误/陷阱 · " : "SQL 步骤 ") + (p.idx + 1) + "/" + p.total, mood: st.isBug ? "warn" : (p.idx === p.total - 1 ? "eureka" : "think"), html: "<strong>" + esc(st.title) + "</strong>：" + esc(st.detail) });
      });
      DSL.on("quizAttempt", function (p) {
        say(p.correct ? { tag: "🎉 答对啦！", mood: "party", html: "<strong>" + esc(p.feedback) + "</strong>" } : { tag: "🤔 再看一眼表格", mood: "think", html: "<strong>" + esc(p.feedback) + "</strong>" });
      });
      DSL.on("topAction", function (p) { say({ tag: p.tag || "控制台", mood: p.mood || "guide", html: p.html || "" }); });
      DSL.on("copyCode", function (p) { say({ tag: "📋 SQL 已复制", mood: "eureka", html: "已复制 <code>" + esc(p.sublab.fileName) + "</code>，快去 MySQL 终端里跑一遍！" }); });
    }

    return { init: init, say: say, wrapBouncyHtml: wrapBouncyHtml };
  })();
})(window);
