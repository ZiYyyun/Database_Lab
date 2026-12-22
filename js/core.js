(function (global) {
  "use strict";

  var DSL = global.DSL || (global.DSL = {});
  DSL.MODULES = DSL.MODULES || [];
  DSL.CHAPTERS = DSL.CHAPTERS || [];
  DSL.LABS = DSL.LABS || {};

  function esc(s) {
    return String(s === undefined || s === null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
  DSL.esc = esc;

  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }
  DSL.clone = clone;

  var listeners = {};
  DSL.on = function (event, fn) {
    (listeners[event] || (listeners[event] = [])).push(fn);
  };
  DSL.emit = function (event, payload) {
    var arr = listeners[event];
    if (!arr) return;
    for (var i = 0; i < arr.length; i++) {
      try { arr[i](payload || {}); } catch (e) {}
    }
  };

  DSL.Audio = (function () {
    var ctx = null;
    var enabled = true;
    try {
      var saved = localStorage.getItem("dbl_audio");
      if (saved === "0") enabled = false;
    } catch (e) {}

    function ensureCtx() {
      if (!enabled) return null;
      var AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      if (!ctx) { try { ctx = new AC(); } catch (e) { return null; } }
      if (ctx && ctx.state === "suspended") ctx.resume().catch(function () {});
      return ctx;
    }

    function tone(freq, dur, type, vol, delay) {
      var c = ensureCtx();
      if (!c) return;
      try {
        var now = c.currentTime + (delay || 0);
        var osc = c.createOscillator();
        var gain = c.createGain();
        osc.type = type || "sine";
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(vol || 0.042, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + (dur || 0.09));
        osc.connect(gain);
        gain.connect(c.destination);
        osc.start(now);
        osc.stop(now + (dur || 0.09) + 0.015);
      } catch (e) {}
    }

    return {
      isEnabled: function () { return enabled; },
      toggle: function () {
        enabled = !enabled;
        try { localStorage.setItem("dbl_audio", enabled ? "1" : "0"); } catch (e) {}
        if (enabled) tone(587.33, 0.08, "triangle", 0.05);
        return enabled;
      },
      step: function (idx) {
        var scale = [392, 440, 493.88, 523.25, 587.33, 659.25, 783.99];
        tone(scale[(idx || 0) % scale.length], 0.075, "triangle", 0.036);
      },
      pop: function () { tone(660, 0.055, "sine", 0.028); },
      bug: function () {
        tone(220, 0.14, "sawtooth", 0.045, 0);
        tone(185, 0.18, "sawtooth", 0.045, 0.09);
      },
      success: function () {
        tone(523.25, 0.1, "triangle", 0.05, 0);
        tone(659.25, 0.11, "triangle", 0.05, 0.07);
        tone(783.99, 0.16, "sine", 0.055, 0.14);
      },
      wrong: function () { tone(246.94, 0.12, "triangle", 0.04, 0); }
    };
  })();

  // ===========================================================================
  // Universal 60fps FLIP + Appear / Pop Ghost Engine
  // ===========================================================================
  DSL.Motion = {
    capture: function (container, viewport) {
      var map = {};
      if (!container || typeof container.querySelectorAll !== "function") return map;
      var vpRect = (viewport && typeof viewport.getBoundingClientRect === "function")
        ? viewport.getBoundingClientRect()
        : { left: 0, top: 0 };
      var nodes = container.querySelectorAll("[data-flip-id]");
      for (var i = 0; i < nodes.length; i++) {
        var el = nodes[i];
        var id = el.getAttribute("data-flip-id");
        if (id && typeof el.getBoundingClientRect === "function") {
          var r = el.getBoundingClientRect();
          if (r.width > 0 || r.height > 0) {
            var lbl = el.getAttribute("data-ghost-label") || (el.textContent || "").trim().slice(0, 8);
            map[id] = {
              left: r.left, top: r.top, width: r.width, height: r.height,
              relLeft: r.left - vpRect.left, relTop: r.top - vpRect.top, label: lbl
            };
          }
        }
      }
      return map;
    },

    _spawnPopGhost: function (viewport, item) {
      if (!viewport || typeof document === "undefined" || typeof viewport.appendChild !== "function") return;
      var ghost = document.createElement("div");
      ghost.className = "ghost-pop-chip";
      ghost.style.left = item.relLeft.toFixed(1) + "px";
      ghost.style.top = item.relTop.toFixed(1) + "px";
      ghost.style.width = Math.max(36, item.width).toFixed(1) + "px";
      ghost.style.height = Math.max(28, item.height).toFixed(1) + "px";
      ghost.textContent = item.label || "EVICT";
      viewport.appendChild(ghost);

      if (typeof ghost.animate === "function") {
        var anim = ghost.animate([
          { transform: "scale(1) translateY(0px) rotate(0deg)", opacity: 0.95 },
          { transform: "scale(1.2) translateY(-14px) rotate(5deg)", opacity: 0.85, offset: 0.35 },
          { transform: "scale(0.28) translateY(-38px) rotate(14deg)", opacity: 0 }
        ], { duration: 460, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
        anim.onfinish = function () { if (ghost.parentNode) ghost.parentNode.removeChild(ghost); };
      } else {
        setTimeout(function () { if (ghost.parentNode) ghost.parentNode.removeChild(ghost); }, 460);
      }
    },

    play: function (container, viewport, prevMap, allowPopGhost) {
      if (!container || !prevMap || typeof container.querySelectorAll !== "function") return;
      var prevKeys = Object.keys(prevMap);
      if (!prevKeys.length) return;

      var nodes = container.querySelectorAll("[data-flip-id]");
      var nextIds = {};
      var survivedCount = 0;

      for (var i = 0; i < nodes.length; i++) {
        var el = nodes[i];
        var id = el.getAttribute("data-flip-id");
        nextIds[id] = true;
        if (typeof el.animate !== "function" || typeof el.getBoundingClientRect !== "function") continue;
        var next = el.getBoundingClientRect();
        var prev = prevMap[id];

        if (prev) {
          survivedCount++;
          var dx = prev.left - next.left;
          var dy = prev.top - next.top;
          if (Math.abs(dx) > 1.5 || Math.abs(dy) > 1.5) {
            var isHorizSwap = Math.abs(dx) > 26 && Math.abs(dy) < 16;
            var frames = isHorizSwap
              ? [
                  { transform: "translate(" + dx.toFixed(1) + "px, " + dy.toFixed(1) + "px)" },
                  { transform: "translate(" + (dx * 0.45).toFixed(1) + "px, " + (dy * 0.45 - 14).toFixed(1) + "px) scale(1.06)", offset: 0.48 },
                  { transform: "translate(0px, 0px) scale(1)" }
                ]
              : [
                  { transform: "translate(" + dx.toFixed(1) + "px, " + dy.toFixed(1) + "px)" },
                  { transform: "translate(0px, 0px)" }
                ];
            try { el.animate(frames, { duration: 380, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }); } catch (e) {}
          }
        } else {
          try {
            el.animate([
              { opacity: 0, transform: "translateY(-20px) scale(0.45)" },
              { opacity: 1, transform: "translateY(4px) scale(1.14)", offset: 0.65 },
              { opacity: 1, transform: "translateY(0px) scale(1)" }
            ], { duration: 430, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" });
          } catch (e) {}
        }
      }

      if (allowPopGhost && (survivedCount > 0 || (prevKeys.length <= 8 && nodes.length < prevKeys.length))) {
        var popBudget = 0;
        for (var j = 0; j < prevKeys.length; j++) {
          var oldId = prevKeys[j];
          if (!nextIds[oldId] && oldId.indexOf("ptr-") !== 0) {
            DSL.Motion._spawnPopGhost(viewport, prevMap[oldId]);
            popBudget++;
            if (popBudget >= 6) break;
          }
        }
      }
    },

    burst: function (x, y) {
      var layer = typeof document !== "undefined" && document.getElementById("fx-layer");
      if (!layer || typeof layer.appendChild !== "function") return;
      var cx = x || (global.innerWidth ? global.innerWidth * 0.5 : 500);
      var cy = y || (global.innerHeight ? global.innerHeight * 0.55 : 400);
      var colors = ["#BEF264", "#84CC16", "#6D5CE7", "#A599FF", "#34D399", "#FBBF24"];
      for (var i = 0; i < 24; i++) {
        (function (idx) {
          var sp = document.createElement("div");
          sp.className = "fx-spark";
          sp.style.left = cx + "px";
          sp.style.top = cy + "px";
          sp.style.background = colors[idx % colors.length];
          sp.style.borderRadius = idx % 2 === 0 ? "50%" : "2px";
          layer.appendChild(sp);
          var angle = (Math.PI * 2 * idx) / 24 + (Math.random() - 0.5) * 0.3;
          var dist = 48 + Math.random() * 88;
          var tx = Math.cos(angle) * dist;
          var ty = Math.sin(angle) * dist - 22;
          if (typeof sp.animate === "function") {
            var anim = sp.animate([
              { transform: "translate(0, 0) scale(1) rotate(0deg)", opacity: 1 },
              { transform: "translate(" + tx.toFixed(1) + "px, " + (ty + 34).toFixed(1) + "px) scale(0.2) rotate(220deg)", opacity: 0 }
            ], { duration: 680 + Math.random() * 240, easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
            anim.onfinish = function () { if (sp.parentNode) sp.parentNode.removeChild(sp); };
          } else {
            setTimeout(function () { if (sp.parentNode) sp.parentNode.removeChild(sp); }, 700);
          }
        })(i);
      }
    }
  };

  // ===========================================================================
  // Cinema Camera Controller ("放缩 + 视角居中平移")
  // ===========================================================================
  DSL.Camera = {
    computeTransform: function (vpRect, rigRect, targetRect, curScale, targetScale) {
      var vw = vpRect.width || 600;
      var vh = vpRect.height || 300;
      var rw = rigRect.width ? (rigRect.width / (curScale || 1)) : vw;
      var rh = rigRect.height ? (rigRect.height / (curScale || 1)) : vh;
      var localX = (targetRect.left + targetRect.width / 2 - rigRect.left) / (curScale || 1);
      var localY = (targetRect.top + targetRect.height / 2 - rigRect.top) / (curScale || 1);
      var tx = vw / 2 - localX * targetScale;
      var ty = vh / 2 - localY * targetScale;
      var minTx = Math.min(-18, vw - rw * targetScale - 18);
      var maxTx = Math.max(18, (vw - rw * targetScale) * 0.5 + 48);
      var minTy = Math.min(-14, vh - rh * targetScale - 14);
      var maxTy = Math.max(14, (vh - rh * targetScale) * 0.5 + 36);
      tx = Math.max(minTx, Math.min(maxTx, tx));
      ty = Math.max(minTy, Math.min(maxTy, ty));
      return { tx: tx, ty: ty, scale: targetScale };
    },

    focusStep: function (player, step, idx, total, allowZoom) {
      var rig = player.elCanvas;
      var vp = player.elViewport;
      if (!rig || !vp || !rig.style) return;

      var resetWide = !player.camEnabled || player.disableAutoZoom || !allowZoom ||
        (idx === 0 && !step.isBug && total > 1) ||
        (idx === total - 1 && total > 1 && !step.isBug);

      var target = null;
      if (!resetWide && typeof rig.querySelector === "function") {
        var selectors = [".focus-rose", ".svg-node-halo", ".focus-lime", ".pivot-lime", ".focus-amber", ".mat-cell.hl"];
        for (var s = 0; s < selectors.length; s++) {
          target = rig.querySelector(selectors[s]);
          if (target) break;
        }
      }

      if (resetWide || !target || typeof vp.getBoundingClientRect !== "function" || typeof target.getBoundingClientRect !== "function") {
        player.camState = { tx: 0, ty: 0, scale: 1 };
        rig.style.transform = "translate(0px, 0px) scale(1)";
        if (player.elCamBtn) {
          player.elCamBtn.textContent = player.camEnabled ? "🎥 运镜: 全景" : "🎥 运镜: 关";
          player.elCamBtn.classList.toggle("active", player.camEnabled);
        }
        return;
      }

      var vpRect = vp.getBoundingClientRect();
      var rigRect = rig.getBoundingClientRect();
      var tRect = target.getBoundingClientRect();
      if (!vpRect.width || !rigRect.width || (!tRect.width && !tRect.height)) return;

      var desiredScale = step.isBug ? 1.24 : 1.15;
      var nextCam = DSL.Camera.computeTransform(vpRect, rigRect, tRect, player.camState.scale || 1, desiredScale);
      player.camState = nextCam;
      rig.style.transform = "translate(" + nextCam.tx.toFixed(1) + "px, " + nextCam.ty.toFixed(1) + "px) scale(" + nextCam.scale + ")";
      if (player.elCamBtn) {
        player.elCamBtn.textContent = "🎥 " + nextCam.scale.toFixed(2) + "×";
        player.elCamBtn.classList.add("active");
      }
    }
  };

  // ===========================================================================
  // Single-Pass SQL & InnoDB Engine Syntax Highlighter
  // ===========================================================================
  var SQL_KW = new Set([
    "SELECT", "FROM", "WHERE", "JOIN", "INNER", "LEFT", "RIGHT", "ON", "AS",
    "GROUP", "BY", "HAVING", "ORDER", "ASC", "DESC", "LIMIT", "OFFSET",
    "INSERT", "INTO", "VALUES", "UPDATE", "SET", "DELETE", "CREATE", "TABLE",
    "INDEX", "PRIMARY", "KEY", "UNIQUE", "BEGIN", "START", "TRANSACTION",
    "COMMIT", "ROLLBACK", "FOR", "SHARE", "EXPLAIN", "AND", "OR", "NOT", "IN",
    "IS", "NULL", "IF", "ELSE", "RETURN", "WHILE", "TRUE", "FALSE", "PREPARE", "XA"
  ]);
  var SQL_TY = new Set([
    "INT", "BIGINT", "VARCHAR", "TEXT", "COUNT", "SUM", "AVG", "MAX", "MIN",
    "BufferPool", "RedoLog", "Binlog", "UndoLog", "ReadView", "BPlusPage",
    "NextKeyLock", "GapLock", "RecordLock", "LRUList", "Young", "Old", "trx_id"
  ]);

  var SQL_TOKEN_RE = /(--\s*TODO:.*$)|(--.*$|\/\/.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(0x[0-9A-Fa-f]+|\d+)\b|\b([A-Za-z_][A-Za-z0-9_]*)\b(?=\s*\()|\b([A-Za-z_][A-Za-z0-9_]*)\b/gm;

  DSL.Syntax = {
    highlightLine: function (line) {
      var re = new RegExp(SQL_TOKEN_RE.source, "g");
      var out = "";
      var last = 0;
      var m;
      while ((m = re.exec(line)) !== null) {
        if (m.index > last) out += esc(line.slice(last, m.index));
        var tok = m[0];
        var up = tok.toUpperCase();
        if (m[1] !== undefined) out += '<span class="tk-td">' + esc(tok) + "</span>";
        else if (m[2] !== undefined) out += '<span class="tk-cm">' + esc(tok) + "</span>";
        else if (m[3] !== undefined) out += '<span class="tk-st">' + esc(tok) + "</span>";
        else if (m[4] !== undefined) out += '<span class="tk-nu">' + esc(tok) + "</span>";
        else if (m[5] !== undefined) {
          if (SQL_KW.has(up)) out += '<span class="tk-kw">' + esc(tok) + "</span>";
          else if (SQL_TY.has(tok) || SQL_TY.has(up)) out += '<span class="tk-ty">' + esc(tok) + "</span>";
          else out += '<span class="tk-fn">' + esc(tok) + "</span>";
        } else if (m[6] !== undefined) {
          if (SQL_KW.has(up)) out += '<span class="tk-kw">' + esc(tok) + "</span>";
          else if (SQL_TY.has(tok) || SQL_TY.has(up)) out += '<span class="tk-ty">' + esc(tok) + "</span>";
          else out += esc(tok);
        } else out += esc(tok);
        last = re.lastIndex;
      }
      if (last < line.length) out += esc(line.slice(last));
      return out;
    },
    highlightLines: function (lines) {
      return (lines || []).map(DSL.Syntax.highlightLine);
    }
  };

  var SVG_NS = "http://www.w3.org/2000/svg";
  DSL.SVG = {
    el: function (tag, attrs, text) {
      var n = document.createElementNS(SVG_NS, tag);
      if (attrs) {
        Object.keys(attrs).forEach(function (k) {
          if (attrs[k] !== undefined && attrs[k] !== null) n.setAttribute(k, String(attrs[k]));
        });
      }
      if (text !== undefined && text !== null) n.textContent = String(text);
      return n;
    },
    defs: function () {
      var d = DSL.SVG.el("defs");
      [["arr-lav", "#6D5CE7"], ["arr-lime", "#84CC16"], ["arr-rose", "#E11D48"], ["arr-muted", "#94A3B8"], ["arr-amber", "#D97706"]].forEach(function (pair) {
        var mk = DSL.SVG.el("marker", {
          id: pair[0], viewBox: "0 0 10 10", refX: "8.5", refY: "5",
          markerWidth: "6", markerHeight: "6", orient: "auto-start-reverse"
        });
        mk.appendChild(DSL.SVG.el("path", { d: "M 0 1.5 L 9 5 L 0 8.5 z", fill: pair[1] }));
        d.appendChild(mk);
      });
      return d;
    }
  };

  // ===========================================================================
  // Unified Workbench & Synchronized Player
  // ===========================================================================
  DSL.activePlayer = null;

  function Player(opts) {
    this.sublab = opts.sublab;
    this.mount = opts.mount;
    this.renderCanvas = opts.renderCanvas;
    this.steps = [];
    this.idx = 0;
    this.playing = false;
    this.speed = 1;
    this.timer = null;
    this.skeletonMode = false;
    this.camEnabled = false;
    this.disableAutoZoom = false;
    this.camState = { tx: 0, ty: 0, scale: 1 };

    if (DSL.activePlayer && DSL.activePlayer !== this) {
      DSL.activePlayer.destroy();
    }
    DSL.activePlayer = this;
    this._buildDOM(opts);
  }

  Player.prototype._buildDOM = function (opts) {
    var self = this;
    var sl = self.sublab;
    var hasSkeleton = Array.isArray(sl.skeletonCode) && sl.skeletonCode.length > 0;

    self.mount.innerHTML =
      '<div class="lab-workbench">' +
        '<div class="viz-card" id="wb-viz-card">' +
          '<div class="viz-card-head">' +
            '<span class="viz-card-title" id="wb-stage-title">' + esc(sl.stageTitle || sl.title) + "</span>" +
            '<span class="step-fraction-pill" id="wb-step-frac">1 / 1</span>' +
          "</div>" +
          '<div class="case-toolbar" id="wb-case-bar"></div>' +
          '<div class="dot-canvas" id="wb-canvas">' +
            '<button type="button" class="camera-hud-btn active" id="wb-cam-btn" title="切换智能放缩+居中平移运镜">🎥 运镜: 全景</button>' +
            '<div class="stage-camera-rig" id="wb-rig"></div>' +
          "</div>" +
          '<div class="live-telemetry-strip">' +
            '<div class="state-chips" id="wb-vars"></div>' +
            '<div id="wb-heap-box"></div>' +
          "</div>" +
          '<div class="viz-controls">' +
            '<div class="ctrl-row">' +
              '<div class="ctrl-btns">' +
                '<button type="button" class="c-btn" id="wb-prev" title="上一步 (←)">← 上一步</button>' +
                '<button type="button" class="c-btn play-primary" id="wb-play" title="播放 / 暂停 (Space)">▶ 播放</button>' +
                '<button type="button" class="c-btn" id="wb-next" title="下一步 (→)">下一步 →</button>' +
                '<button type="button" class="c-btn" id="wb-reset" title="回到开头">↺</button>' +
              "</div>" +
              '<select class="speed-select" id="wb-speed" aria-label="播放倍速">' +
                '<option value="0.7">0.7×</option>' +
                '<option value="1" selected>1.0×</option>' +
                '<option value="1.5">1.5×</option>' +
                '<option value="2">2.0×</option>' +
              "</select>" +
            "</div>" +
            '<div class="seg-progress" id="wb-segs" role="group" aria-label="跳转到指定步骤"></div>' +
          "</div>" +
        "</div>" +

        '<div class="cpp-card">' +
          '<div class="cpp-card-top">' +
            '<div>' +
              '<span class="cpp-source-tag">' + esc(sl.badgeType || "SQL / InnoDB 内核演示") + "</span>" +
              '<span class="cpp-fn-name">' + esc(sl.funcName || sl.title) + "</span>" +
            "</div>" +
            '<div class="cpp-actions">' +
              (hasSkeleton ? '<button type="button" class="cpp-mini-btn" id="wb-skel-btn" title="切换完整 SQL 与 -- TODO 练习骨架">练习骨架</button>' : "") +
              '<button type="button" class="cpp-mini-btn" id="wb-copy-btn">复制 SQL</button>' +
            "</div>" +
          "</div>" +
          '<div class="cpp-file-bar">' +
            '<span>' + esc(sl.fileName || "query.sql") + "</span>" +
            '<span id="wb-mode-hint">' + (hasSkeleton ? "完整可执行 SQL / 逻辑" : "InnoDB 引擎执行轨") + "</span>" +
          "</div>" +
          '<div class="cpp-code-scroll" id="wb-code"></div>' +
        "</div>" +
      "</div>" +

      '<div class="step-callout-bar" id="wb-callout">' +
        '<div class="callout-arrow">↳</div>' +
        '<div class="callout-body">' +
          '<div class="callout-headline" id="wb-callout-head">准备就绪</div>' +
          '<div class="callout-detail" id="wb-callout-body">点击播放或单步按钮观察数据库内核与查询计划的每一步演化。</div>' +
        "</div>" +
      "</div>";

    self.elVizCard = self.mount.querySelector("#wb-viz-card");
    self.elViewport = self.mount.querySelector("#wb-canvas");
    self.elCanvas = self.mount.querySelector("#wb-rig");
    self.elCamBtn = self.mount.querySelector("#wb-cam-btn");
    self.elCaseBar = self.mount.querySelector("#wb-case-bar");
    self.elFrac = self.mount.querySelector("#wb-step-frac");
    self.elVars = self.mount.querySelector("#wb-vars");
    self.elHeap = self.mount.querySelector("#wb-heap-box");
    self.elSegs = self.mount.querySelector("#wb-segs");
    self.elCode = self.mount.querySelector("#wb-code");
    self.elCallout = self.mount.querySelector("#wb-callout");
    self.elCalloutHead = self.mount.querySelector("#wb-callout-head");
    self.elCalloutBody = self.mount.querySelector("#wb-callout-body");
    self.btnPrev = self.mount.querySelector("#wb-prev");
    self.btnPlay = self.mount.querySelector("#wb-play");
    self.btnNext = self.mount.querySelector("#wb-next");
    self.btnReset = self.mount.querySelector("#wb-reset");
    self.selSpeed = self.mount.querySelector("#wb-speed");

    if (self.elViewport && self.elViewport.addEventListener) {
      self.elViewport.addEventListener("pointermove", function (e) {
        if (typeof self.elViewport.getBoundingClientRect !== "function") return;
        var r = self.elViewport.getBoundingClientRect();
        if (!r.width || !r.height) return;
        var x = Math.round(((e.clientX - r.left) / r.width) * 100);
        var y = Math.round(((e.clientY - r.top) / r.height) * 100);
        if (self.elViewport.style && self.elViewport.style.setProperty) {
          self.elViewport.style.setProperty("--mx", x + "%");
          self.elViewport.style.setProperty("--my", y + "%");
        }
      });
    }

    if (self.elCamBtn && self.elCamBtn.addEventListener) {
      self.elCamBtn.addEventListener("click", function () {
        self.camEnabled = !self.camEnabled;
        DSL.Audio.pop();
        DSL.Camera.focusStep(self, self.steps[self.idx] || {}, self.idx, self.steps.length, self.camEnabled);
        DSL.emit("topAction", {
          tag: self.camEnabled ? "🎥 智能运镜开启" : "🎥 锁定全景视角",
          mood: "guide",
          html: self.camEnabled ? "开启<strong>放缩 + 居中平移</strong>运镜！焦点页/锁行自动推进特写~" : "已锁定 <code>1.00×</code> 全景视图。"
        });
      });
    }

    self.btnPrev.addEventListener("click", function () { self.pause(); self.goTo(self.idx - 1, true, "prev"); });
    self.btnNext.addEventListener("click", function () { self.pause(); self.goTo(self.idx + 1, true, "next"); });
    self.btnReset.addEventListener("click", function () { self.pause(); self.goTo(0, true, "reset"); });
    self.btnPlay.addEventListener("click", function () { self.togglePlay(); });
    self.selSpeed.addEventListener("change", function () {
      self.speed = Number(this.value) || 1;
      if (self.playing) self.play();
      DSL.emit("speedChange", { speed: self.speed, sublab: sl });
    });

    var skelBtn = self.mount.querySelector("#wb-skel-btn");
    var modeHint = self.mount.querySelector("#wb-mode-hint");
    if (skelBtn) {
      skelBtn.addEventListener("click", function () {
        self.skeletonMode = !self.skeletonMode;
        skelBtn.classList.toggle("active", self.skeletonMode);
        skelBtn.textContent = self.skeletonMode ? "显示答案" : "练习骨架";
        if (modeHint) modeHint.textContent = self.skeletonMode ? "待补全 · -- TODO 骨架" : "完整可执行 SQL / 逻辑";
        self._renderCodeLines();
        self._highlightActiveLine();
        DSL.emit("skeletonToggle", { skeletonMode: self.skeletonMode, sublab: sl });
      });
    }

    var copyBtn = self.mount.querySelector("#wb-copy-btn");
    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        var lines = (self.skeletonMode && sl.skeletonCode) ? sl.skeletonCode : sl.code;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText((lines || []).join("\n")).then(function () {
            copyBtn.textContent = "已复制 ✓";
            setTimeout(function () { copyBtn.textContent = "复制 SQL"; }, 1200);
          }).catch(function () {});
        }
        DSL.emit("copyCode", { sublab: sl, skeletonMode: self.skeletonMode });
      });
    }

    if (typeof opts.setupToolbar === "function") opts.setupToolbar(self.elCaseBar, self);

    if (self.elCaseBar && self.elCaseBar.addEventListener) {
      self.elCaseBar.addEventListener("click", function (e) {
        var btn = e.target && e.target.closest ? e.target.closest("button") : null;
        if (!btn) return;
        setTimeout(function () {
          DSL.emit("toolbarAction", {
            label: (btn.textContent || "").trim(),
            isBugBtn: btn.classList && btn.classList.contains("bug-btn"),
            step: self.steps[self.idx],
            sublab: sl
          });
        }, 0);
      });
    }

    self._renderCodeLines();
  };

  Player.prototype._renderCodeLines = function () {
    var sl = this.sublab;
    var lines = (this.skeletonMode && sl.skeletonCode && sl.skeletonCode.length) ? sl.skeletonCode : (sl.code || []);
    var htmlLines = DSL.Syntax.highlightLines(lines);
    this.elCode.innerHTML = htmlLines.map(function (h, i) {
      return '<div class="cpp-line" data-ln="' + (i + 1) + '">' +
        '<span class="cpp-ln">' + (i + 1) + "</span>" +
        '<span class="cpp-txt">' + (h || " ") + "</span>" +
      "</div>";
    }).join("");
  };

  Player.prototype.setSteps = function (steps, autoPlay) {
    this.pause();
    this.steps = Array.isArray(steps) && steps.length ? steps : [{ line: 1, title: "就绪", detail: "暂无步骤", vars: {}, state: {} }];
    this.idx = 0;
    this._renderSegs();
    this._renderCurrent(false, "init");
    if (autoPlay && this.steps.length > 1) this.play();
  };

  Player.prototype._renderSegs = function () {
    var self = this;
    self.elSegs.innerHTML = self.steps.map(function (st, i) {
      return '<button type="button" class="seg-tick" data-i="' + i + '" title="跳到第 ' + (i + 1) + ' 步"></button>';
    }).join("");
    self.elSegs.querySelectorAll(".seg-tick").forEach(function (btn) {
      btn.addEventListener("click", function () {
        self.pause();
        self.goTo(Number(btn.getAttribute("data-i")), true, "seek");
      });
    });
  };

  Player.prototype._highlightActiveLine = function () {
    var step = this.steps[this.idx];
    if (!step) return;
    var targetLine = this.skeletonMode && step.skelLine ? step.skelLine : (step.line || 1);
    var rows = this.elCode.querySelectorAll(".cpp-line");
    if (targetLine > rows.length) targetLine = rows.length;

    var oldPills = this.elCode.querySelectorAll(".inline-exec-pill");
    for (var p = 0; p < oldPills.length; p++) {
      if (oldPills[p].parentNode) oldPills[p].parentNode.removeChild(oldPills[p]);
    }

    var vars = step.vars || {};
    var vPairs = Object.keys(vars).slice(0, 2).map(function (k) { return k + "=" + vars[k]; });
    var activeRow = null;
    rows.forEach(function (r) {
      var on = Number(r.getAttribute("data-ln")) === targetLine;
      r.classList.toggle("active", on);
      if (on) activeRow = r;
    });

    if (activeRow) {
      if (vPairs.length && typeof activeRow.appendChild === "function") {
        var pill = document.createElement("span");
        pill.className = "inline-exec-pill" + (step.isBug ? " bug-pill" : "");
        pill.textContent = (step.isBug ? "💥 " : "⚡ ") + vPairs.join(", ");
        activeRow.appendChild(pill);
      }
      if (typeof activeRow.scrollIntoView === "function") {
        activeRow.scrollIntoView({ block: "nearest", behavior: "smooth" });
      }
    }
  };

  Player.prototype._renderCurrent = function (withSound, source) {
    var total = this.steps.length;
    var step = this.steps[this.idx];
    if (!step) return;

    this.elFrac.textContent = (this.idx + 1) + " / " + total;
    this.btnPrev.disabled = this.idx <= 0;
    this.btnNext.disabled = this.idx >= total - 1;
    this.btnPlay.textContent = this.playing ? "⏸ 暂停" : (this.idx >= total - 1 && total > 1 ? "↻ 重播" : "▶ 播放");

    if (this.elVizCard && this.elVizCard.classList) {
      this.elVizCard.classList.toggle("bug-alert-card", Boolean(step.isBug));
    }

    var self = this;
    this.elSegs.querySelectorAll(".seg-tick").forEach(function (t, i) {
      t.className = "seg-tick" + (i < self.idx ? " passed" : "") + (i === self.idx ? (step.isBug ? " bug-step current" : " current") : "");
    });

    var isInitRender = source === "init";
    var flipBefore = isInitRender ? {} : DSL.Motion.capture(this.elCanvas, this.elViewport);
    if (typeof this.renderCanvas === "function") this.renderCanvas(step.state || {}, step, this);
    DSL.Motion.play(this.elCanvas, this.elViewport, flipBefore, !isInitRender);
    DSL.Camera.focusStep(this, step, this.idx, total, !isInitRender || Boolean(step.isBug));

    var vars = step.vars || {};
    var vKeys = Object.keys(vars);
    this.elVars.innerHTML = vKeys.length
      ? vKeys.map(function (k) { return '<span class="st-chip"><b>' + esc(k) + "</b> " + esc(vars[k]) + "</span>"; }).join("")
      : '<span class="st-chip">引擎状态：就绪</span>';

    if (step.telemetry) {
      this.elHeap.innerHTML = '<span class="heap-radar' + (step.telemetry.alert ? " leak" : "") + '">' + esc(step.telemetry.text) + "</span>";
    } else {
      this.elHeap.innerHTML = '<span class="heap-radar">Buffer Pool 命中 · 事务安全</span>';
    }

    this.elCallout.classList.toggle("bug-callout", Boolean(step.isBug));
    this.elCalloutHead.textContent = step.title || ("第 " + (this.idx + 1) + " 步");
    this.elCalloutBody.textContent = step.detail || "";
    this._highlightActiveLine();

    if (withSound) {
      if (step.isBug) DSL.Audio.bug();
      else DSL.Audio.step(this.idx);
    }

    if (source && source !== "init") {
      DSL.emit("stepChange", { step: step, idx: this.idx, total: total, source: source, sublab: this.sublab });
    }
  };

  Player.prototype.goTo = function (i, withSound, source) {
    if (!this.steps.length) return;
    this.idx = Math.max(0, Math.min(this.steps.length - 1, i));
    this._renderCurrent(withSound, source || "step");
  };

  Player.prototype.play = function () {
    var self = this;
    if (self.steps.length <= 1) return;
    if (self.idx >= self.steps.length - 1) {
      self.idx = 0;
      self._renderCurrent(true, "replay");
    } else {
      DSL.emit("playToggle", { playing: true, step: self.steps[self.idx], idx: self.idx, total: self.steps.length, sublab: self.sublab });
    }
    self.playing = true;
    self._renderCurrent(false);
    clearInterval(self.timer);
    var ms = Math.max(280, Math.round(980 / self.speed));
    self.timer = setInterval(function () {
      if (self.idx < self.steps.length - 1) {
        self.idx += 1;
        self._renderCurrent(true, "auto");
      } else {
        self.pause();
        self._renderCurrent(false);
      }
    }, ms);
  };

  Player.prototype.pause = function () {
    var wasPlaying = this.playing;
    this.playing = false;
    clearInterval(this.timer);
    this.timer = null;
    if (this.btnPlay && this.steps.length) {
      this.btnPlay.textContent = (this.idx >= this.steps.length - 1 && this.steps.length > 1) ? "↻ 重播" : "▶ 播放";
    }
    if (wasPlaying) {
      DSL.emit("playToggle", { playing: false, step: this.steps[this.idx], idx: this.idx, total: this.steps.length, sublab: this.sublab });
    }
  };

  Player.prototype.togglePlay = function () {
    if (this.playing) this.pause(); else this.play();
  };

  Player.prototype.destroy = function () {
    this.playing = false;
    clearInterval(this.timer);
    this.timer = null;
    if (DSL.activePlayer === this) DSL.activePlayer = null;
  };

  DSL.Player = Player;
})(window);
