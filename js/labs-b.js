(function (global) {
  "use strict";

  var DSL = global.DSL;
  var SVG = DSL.SVG;
  var esc = DSL.esc;

  function renderChipsRow(canvas, items, banner) {
    var wrap = document.createElement("div");
    wrap.style.cssText = "width:100%;display:flex;flex-direction:column;align-items:center;gap:14px;";
    if (banner) {
      var bn = document.createElement("div");
      bn.style.cssText = "font-size:12.5px;font-weight:700;padding:5px 12px;border-radius:8px;background:var(--bg-subtle);";
      bn.innerHTML = banner;
      wrap.appendChild(bn);
    }
    var strip = document.createElement("div");
    strip.className = "arr-strip";
    items.forEach(function (it) {
      var slot = document.createElement("div");
      slot.className = "arr-slot";
      var box = document.createElement("div");
      box.className = "slot-box " + (it.tone || "");
      box.style.cssText = "min-width:74px;width:auto;padding:0 10px;height:46px;font-size:12.5px;";
      if (it.flipId) {
        box.setAttribute("data-flip-id", it.flipId);
        box.setAttribute("data-ghost-label", it.ghost || it.label);
      }
      box.textContent = it.label;
      slot.appendChild(box);
      if (it.sub) {
        var sub = document.createElement("div");
        sub.className = "slot-idx";
        sub.textContent = it.sub;
        slot.appendChild(sub);
      }
      strip.appendChild(slot);
    });
    wrap.appendChild(strip);
    canvas.innerHTML = "";
    canvas.appendChild(wrap);
  }

  // ===========================================================================
  // 05-1: mvcc/readview
  // ===========================================================================
  DSL.LABS["mvcc/readview"] = function (mount, sublab) {
    function buildReadView(mIds) {
      // Version chain: latest(trx=12, val=300) -> mid(trx=11, val=200) -> old(trx=8, val=100)
      var chain = [
        { trx: 12, val: 300 },
        { trx: 11, val: 200 },
        { trx: 8, val: 100 }
      ];
      var rv = { creator: 10, min: 10, max: 13, m_ids: mIds };
      var steps = [{
        line: 1, skelLine: 1,
        title: "事务 10 生成快照 ReadView { min=10, max=13, 活跃列表 m_ids=[" + mIds.join(",") + "] }",
        detail: "顺着 roll_ptr 从最新版本链头往下逐一检验可见性！",
        vars: { creator: 10, min: 10, max: 13, m_ids: "[" + mIds.join(",") + "]" },
        state: { chain: chain, cursor: -1, hit: -1, rv: rv }
      }];

      for (var i = 0; i < chain.length; i++) {
        var v = chain[i];
        var visible = false;
        var line = 6;
        var reason = "";
        if (v.trx === rv.creator) { visible = true; line = 2; reason = "等于自己 creator_trx_id"; }
        else if (v.trx < rv.min) { visible = true; line = 3; reason = "小于 min_trx_id (快照前早已提交)"; }
        else if (v.trx >= rv.max) { visible = false; line = 4; reason = "大于等于 max_trx_id (快照后才开启)"; }
        else if (mIds.indexOf(v.trx) >= 0) { visible = false; line = 5; reason = "仍在活跃列表 m_ids=[" + mIds.join(",") + "] 中未提交"; }
        else { visible = true; line = 6; reason = "落在 [10, 13) 且不在 m_ids 中 → 快照前已提交！"; }

        steps.push({
          line: line, skelLine: 1,
          title: visible ? ("✓ 命中可见版本：trx_id = " + v.trx + ", val = " + v.val) : ("✗ 版本 trx_id = " + v.trx + " 不可见（" + reason + "），顺 roll_ptr 找下一版"),
          detail: reason,
          vars: { 检查版本: "trx=" + v.trx + ", val=" + v.val, 判定: visible ? "VISIBLE ✓" : "HIDDEN ✗" },
          state: { chain: chain, cursor: i, hit: visible ? i : -1, rv: rv }
        });
        if (visible) break;
      }
      return steps;
    }

    var player = new DSL.Player({
      sublab: sublab, mount: mount,
      setupToolbar: function (bar, pl) {
        bar.innerHTML =
          '<button type="button" class="case-pill active" data-rv="10,12">活跃 m_ids=[10, 12] (命中 trx=11)</button>' +
          '<button type="button" class="case-pill" data-rv="10,11,12">活跃 m_ids=[10, 11, 12] (退到 trx=8)</button>';
        bar.querySelectorAll("[data-rv]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            bar.querySelectorAll("[data-rv]").forEach(function (b) { b.classList.toggle("active", b === btn); });
            var arr = btn.getAttribute("data-rv").split(",").map(Number);
            pl.setSteps(buildReadView(arr), true);
          });
        });
      },
      renderCanvas: function (st, step, pl) {
        var svg = SVG.el("svg", { viewBox: "0 0 560 155", class: "lab-svg" });
        svg.appendChild(SVG.defs());
        st.chain.forEach(function (node, i) {
          var x = 28 + i * 180, y = 48;
          var isHit = st.hit === i;
          var isCur = st.cursor === i && !isHit;
          var g = SVG.el("g", { "data-flip-id": "mv-" + node.trx });
          if (isHit) {
            g.appendChild(SVG.el("rect", { x: x - 4, y: y - 4, width: 138, height: 64, rx: 14, fill: "none", stroke: "#84CC16", "stroke-width": 2, class: "svg-node-halo" }));
          }
          g.appendChild(SVG.el("rect", { x: x, y: y, width: 130, height: 56, rx: 12, fill: isHit ? "var(--lime-soft)" : isCur ? "var(--rose-soft)" : "var(--bg-card)", stroke: isHit ? "#84CC16" : isCur ? "var(--rose)" : "var(--lavender)", "stroke-width": 2 }));
          g.appendChild(SVG.el("text", { x: x + 65, y: y + 23, "text-anchor": "middle", fill: "var(--text-main)", "font-size": "13", "font-weight": "800", class: "mono" }, "val = " + node.val));
          g.appendChild(SVG.el("text", { x: x + 65, y: y + 43, "text-anchor": "middle", fill: "var(--text-sec)", "font-size": "11", "font-weight": "700", class: "mono" }, "trx_id = " + node.trx));
          svg.appendChild(g);
          if (i < st.chain.length - 1) {
            svg.appendChild(SVG.el("line", { x1: x + 130, y1: y + 28, x2: x + 176, y2: y + 28, stroke: "var(--lavender)", "stroke-width": 2.2, class: isCur ? "svg-flow-edge" : "", "marker-end": "url(#arr-lav)" }));
            svg.appendChild(SVG.el("text", { x: x + 153, y: y + 18, "text-anchor": "middle", fill: "var(--text-muted)", "font-size": "9.5", class: "mono" }, "roll_ptr"));
          }
        });
        pl.elCanvas.innerHTML = "";
        pl.elCanvas.appendChild(svg);
      }
    });
    player.setSteps(buildReadView([10, 12]), false);
    return player;
  };

  // ===========================================================================
  // 05-2: mvcc/isolation (RC vs RR)
  // ===========================================================================
  DSL.LABS["mvcc/isolation"] = function (mount, sublab) {
    function buildIso(level) {
      return [
        {
          line: 2, skelLine: 1,
          title: "① 事务 A 第一次 SELECT：生成 ReadView_1，读出旧值 val = 100",
          detail: "此时并发事务 B 尚未提交修改。",
          vars: { 隔离级别: level, 首次读取: 100 },
          state: { items: [{ flipId: "rv1", label: "ReadView_1 → 100", sub: "首次快照读", tone: "focus-lav" }], banner: "事务 A 首次 SELECT 得 100" }
        },
        {
          line: 3, skelLine: 1,
          title: "② 并发事务 B 修改 val = 999 并 COMMIT 提交！",
          detail: "Undo 版本链新增了已提交版本 (trx=21, val=999)。",
          vars: { 事务B: "已提交 999", Undo链头: 999 },
          state: {
            items: [
              { flipId: "rv1", label: "ReadView_1 (100)", sub: "A 的旧视图", tone: "focus-lav" },
              { flipId: "txb", label: "Tx B COMMIT: 999", sub: "新提交版本", tone: "focus-amber" }
            ],
            banner: "事务 B 提交了 999"
          }
        },
        {
          line: 5, skelLine: 1, isBug: level === "RC",
          title: level === "RC" ? "💥 ③ RC 模式重建 ReadView_2 → 读出 999！（同一事务两次读不一样）" : "✓ ③ RR 模式复用 ReadView_1 → 依然读出 100！（可重复读达成）",
          detail: level === "RC" ? "READ COMMITTED 每次查询生成新快照，因此立刻看见了 B 新提交的 999。" : "REPEATABLE READ 复用第一次快照，B 的 999 在 ReadView_1 眼中仍属未来事务不可见！",
          vars: { 第二次读取: level === "RC" ? 999 : 100, 隔离级别: level },
          telemetry: level === "RC" ? { alert: true, text: "⚠ RC 出现不可重复读 (100 → 999)" } : null,
          state: {
            items: [
              { flipId: "res", label: level === "RC" ? "第二次读: 999!" : "第二次读: 100 ✓", sub: level === "RC" ? "不可重复读" : "可重复读", tone: level === "RC" ? "focus-rose" : "focus-lime" }
            ],
            banner: level === "RC" ? "RC：100 → 999（视图刷新）" : "RR：100 → 100（视图锁定）"
          }
        }
      ];
    }

    var player = new DSL.Player({
      sublab: sublab, mount: mount,
      setupToolbar: function (bar, pl) {
        bar.innerHTML =
          '<button type="button" class="case-pill active" data-iso="RR">REPEATABLE READ (复用 ReadView)</button>' +
          '<button type="button" class="case-pill bug-btn" data-iso="RC">💥 READ COMMITTED (重建 ReadView)</button>';
        bar.querySelectorAll("[data-iso]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            bar.querySelectorAll("[data-iso]").forEach(function (b) { b.classList.toggle("active", b === btn); });
            pl.setSteps(buildIso(btn.getAttribute("data-iso")), true);
          });
        });
      },
      renderCanvas: function (st, step, pl) { renderChipsRow(pl.elCanvas, st.items || [], st.banner); }
    });
    player.setSteps(buildIso("RR"), false);
    return player;
  };

  // ===========================================================================
  // 06-1: locks/nextkey
  // ===========================================================================
  DSL.LABS["locks/nextkey"] = function (mount, sublab) {
    function buildLock(mode) {
      if (mode === "record") {
        return [{
          line: 6, skelLine: 1,
          title: "唯一主键等值查 id = 10 命中：Next-Key Lock 自动退化为精准 Record Lock [10]！",
          detail: "只锁住 id=10 这一行，旁边的缝隙 (5, 10) 和 (10, 20) 依然允许并发插入！",
          vars: { 锁类型: "Record Lock [10]", 锁间隙: "无" },
          state: {
            items: [
              { flipId: "k5", label: "id = 5", sub: "自由", tone: "" },
              { flipId: "g1", label: "(5, 10)", sub: "开放", tone: "" },
              { flipId: "k10", label: "🔒 [10]", sub: "精准行锁", tone: "focus-lime" },
              { flipId: "g2", label: "(10, 20)", sub: "开放", tone: "" },
              { flipId: "k20", label: "id = 20", sub: "自由", tone: "" }
            ],
            banner: "唯一键等值命中 → 退化为单行 Record Lock"
          }
        }];
      }
      return [
        {
          line: 4, skelLine: 1,
          title: "查不存在的 id = 15 FOR UPDATE：退化为 Gap Lock 间隙锁住开区间 (10, 20)！",
          detail: "把 10 到 20 之间的“空气缝隙”死死锁住，准备防御一切幻读插入！",
          vars: { 锁类型: "Gap Lock (10, 20)", 封锁范围: "11..19" },
          state: {
            items: [
              { flipId: "k10", label: "id = 10", sub: "未锁行", tone: "focus-lav" },
              { flipId: "g2", label: "🔒 间隙 (10, 20)", sub: "Gap Lock", tone: "focus-amber" },
              { flipId: "k20", label: "id = 20", sub: "未锁行", tone: "focus-lav" }
            ],
            banner: "Gap Lock 封死开区间 (10, 20)"
          }
        },
        {
          line: 5, skelLine: 1, isBug: true,
          title: "⚡ 并发事务尝试 INSERT(16) → 落入间隙锁 (10, 20) 被阻塞挂起，幻读被堵死！",
          detail: "只要本事务不提交释放 Gap Lock，并发事务绝不可能插进 11~19 之间的任何“幻影行”。",
          vars: { 并发插入: "id=16", 状态: "LOCK WAIT 阻塞" },
          telemetry: { alert: true, text: "🛡 间隙锁生效：成功拦截并发 INSERT(16) 幻读" },
          state: {
            items: [
              { flipId: "k10", label: "id = 10", sub: "边界", tone: "focus-lav" },
              { flipId: "g2", label: "🛡 INSERT(16) 阻塞!", sub: "Gap (10, 20)", tone: "focus-rose" },
              { flipId: "k20", label: "id = 20", sub: "边界", tone: "focus-lav" }
            ],
            banner: "🛡 当前读靠间隙锁彻底消灭幻读！"
          }
        }
      ];
    }

    var player = new DSL.Player({
      sublab: sublab, mount: mount,
      setupToolbar: function (bar, pl) {
        bar.innerHTML =
          '<button type="button" class="case-pill active" data-lk="gap">查空档 id=15 (间隙锁防幻读)</button>' +
          '<button type="button" class="case-pill" data-lk="rec">命中主键 id=10 (退化行锁)</button>';
        bar.querySelectorAll("[data-lk]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            bar.querySelectorAll("[data-lk]").forEach(function (b) { b.classList.toggle("active", b === btn); });
            pl.setSteps(buildLock(btn.getAttribute("data-lk") === "rec" ? "record" : "gap"), true);
          });
        });
      },
      renderCanvas: function (st, step, pl) { renderChipsRow(pl.elCanvas, st.items || [], st.banner); }
    });
    player.setSteps(buildLock("gap"), false);
    return player;
  };

  // ===========================================================================
  // 06-2: locks/deadlock
  // ===========================================================================
  DSL.LABS["locks/deadlock"] = function (mount, sublab) {
    function buildDeadlock(safeOrder) {
      if (safeOrder) {
        return [{
          line: 2, skelLine: 1,
          title: "✅ 统一按 id 升序加锁 (先锁 Row[1] 再锁 Row[2])：等待图无环，零死锁！",
          detail: "Tx2 必须先拿到 Row[1] 才能往后走，只需短暂排队，永远不会互相卡死。",
          vars: { 加锁顺序: "id 升序 (1→2)", 等待图: "无环 DAG" },
          state: { cycle: false, step: 1 }
        }];
      }
      return [
        {
          line: 3, skelLine: 1,
          title: "① Tx1 锁住 Row[1]，同时并发 Tx2 锁住 Row[2]",
          detail: "双方各自握紧对方接下来想要的资源。",
          vars: { Tx1持有: "Row[1]", Tx2持有: "Row[2]" },
          state: { cycle: true, step: 1 }
        },
        {
          line: 5, skelLine: 1, isBug: true,
          title: "💥 ② Tx1 请求 Row[2] 阻塞，Tx2 请求 Row[1] 阻塞 → Wait-For 形成死锁闭环！",
          detail: "InnoDB 死锁检测立刻发现闭环，主动选回滚代价更小的 Tx2 牺牲回滚，帮 Tx1 脱困！",
          vars: { 等待环: "Tx1 ⇄ Tx2", 牺牲回滚: "Tx2 (UNDO)" },
          telemetry: { alert: true, text: "💥 Deadlock found! Wait-For 检测到环，回滚 Tx2 解锁" },
          state: { cycle: true, step: 2 }
        }
      ];
    }

    var player = new DSL.Player({
      sublab: sublab, mount: mount,
      setupToolbar: function (bar, pl) {
        bar.innerHTML =
          '<button type="button" class="case-pill bug-btn active" data-dl="cycle">💥 交叉加锁引发死锁环</button>' +
          '<button type="button" class="case-pill" data-dl="safe">✅ 统一按 id 升序加锁防死锁</button>';
        bar.querySelectorAll("[data-dl]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            bar.querySelectorAll("[data-dl]").forEach(function (b) { b.classList.toggle("active", b === btn); });
            pl.setSteps(buildDeadlock(btn.getAttribute("data-dl") === "safe"), true);
          });
        });
      },
      renderCanvas: function (st, step, pl) {
        var svg = SVG.el("svg", { viewBox: "0 0 460 190", class: "lab-svg", style: "max-width:460px" });
        svg.appendChild(SVG.defs());
        var nodes = [
          { id: "tx1", x: 110, y: 45, lbl: "Tx1", tone: st.step === 2 ? "rose" : "lav" },
          { id: "r1", x: 340, y: 45, lbl: "Row[1]", tone: "lime" },
          { id: "tx2", x: 340, y: 145, lbl: "Tx2", tone: st.step === 2 ? "rose" : "amber" },
          { id: "r2", x: 110, y: 145, lbl: "Row[2]", tone: "lime" }
        ];
        // Edges
        svg.appendChild(SVG.el("line", { x1: 155, y1: 45, x2: 295, y2: 45, stroke: "#84CC16", "stroke-width": 2.2, "marker-end": "url(#arr-lime)" }));
        svg.appendChild(SVG.el("text", { x: 225, y: 36, "text-anchor": "middle", fill: "var(--emerald)", "font-size": "10", class: "mono" }, "持有"));
        if (st.cycle) {
          svg.appendChild(SVG.el("line", { x1: 295, y1: 145, x2: 155, y2: 145, stroke: "#84CC16", "stroke-width": 2.2, "marker-end": "url(#arr-lime)" }));
          if (st.step === 2) {
            svg.appendChild(SVG.el("line", { x1: 110, y1: 70, x2: 110, y2: 118, stroke: "var(--rose)", "stroke-width": 2.6, class: "svg-flow-edge", "marker-end": "url(#arr-rose)" }));
            svg.appendChild(SVG.el("line", { x1: 340, y1: 120, x2: 340, y2: 72, stroke: "var(--rose)", "stroke-width": 2.6, class: "svg-flow-edge", "marker-end": "url(#arr-rose)" }));
          }
        }
        nodes.forEach(function (n) {
          var g = SVG.el("g", { "data-flip-id": "dl-" + n.id });
          var fill = n.tone === "rose" ? "var(--rose-soft)" : n.tone === "lime" ? "var(--lime-soft)" : n.tone === "amber" ? "var(--amber-soft)" : "var(--lavender-soft)";
          var strk = n.tone === "rose" ? "var(--rose)" : n.tone === "lime" ? "#84CC16" : n.tone === "amber" ? "var(--amber)" : "var(--lavender)";
          g.appendChild(SVG.el("rect", { x: n.x - 42, y: n.y - 20, width: 84, height: 40, rx: 11, fill: fill, stroke: strk, "stroke-width": 2.2 }));
          g.appendChild(SVG.el("text", { x: n.x, y: n.y + 5, "text-anchor": "middle", fill: "var(--text-main)", "font-size": "13", "font-weight": "800", class: "mono" }, n.lbl));
          svg.appendChild(g);
        });
        pl.elCanvas.innerHTML = "";
        pl.elCanvas.appendChild(svg);
      }
    });
    player.setSteps(buildDeadlock(false), false);
    return player;
  };

  // ===========================================================================
  // 07-1: schema/normal
  // ===========================================================================
  DSL.LABS["schema/normal"] = function (mount, sublab) {
    var steps = [
      {
        line: 1, skelLine: 1,
        title: "0NF 原始大宽表：多值列 + 重复商品名称 + 重复客户地址（更新异常）",
        detail: "改一次客户电话要扫描更新一万条历史订单！",
        vars: { 当前范式: "0NF (冗余严重)", 表数: 1 },
        state: { items: [{ flipId: "t0", label: "大宽表 (订单, 商品s, 客户+地址)", sub: "冗余高", tone: "focus-rose" }], banner: "0NF：全部信息揉成一团" }
      },
      {
        line: 2, skelLine: 1,
        title: "1NF 原子列化 + 2NF 拆出 Products(商品id, 商品名)",
        detail: "消除非主属性对联合主键的部分依赖。",
        vars: { 当前范式: "2NF", 表数: 2 },
        state: {
          items: [
            { flipId: "t1", label: "Orders(oid, uid, pid)", sub: "订单事实", tone: "focus-lav" },
            { flipId: "t2", label: "Products(pid, pname)", sub: "独立商品表 ✓", tone: "focus-lime" }
          ],
          banner: "2NF：商品属性独立拆表"
        }
      },
      {
        line: 4, skelLine: 1,
        title: "3NF 消除传递依赖 oid → uid → addr：拆出 Customers(uid, addr)！",
        detail: "客户改地址只需更新 Customers 的 1 行，彻底根除更新/插入/删除异常。",
        vars: { 当前范式: "3NF ✓", 表数: 3 },
        state: {
          items: [
            { flipId: "t1", label: "Orders(oid, uid, pid)", sub: "纯关联外键", tone: "focus-lime" },
            { flipId: "t2", label: "Products(pid, pname)", sub: "商品表", tone: "focus-lime" },
            { flipId: "t3", label: "Customers(uid, addr)", sub: "独立客户表 ✓", tone: "focus-lime" }
          ],
          banner: "✓ 三大范式拆解完成：零冗余高内聚"
        }
      }
    ];
    var player = new DSL.Player({ sublab: sublab, mount: mount, renderCanvas: function (st, step, pl) { renderChipsRow(pl.elCanvas, st.items || [], st.banner); } });
    player.setSteps(steps, false);
    return player;
  };

  // ===========================================================================
  // 07-2: schema/sharding (Consistent Hash Ring)
  // ===========================================================================
  DSL.LABS["schema/sharding"] = function (mount, sublab) {
    function buildRing(addShard3) {
      if (!addShard3) {
        return [{
          line: 4, skelLine: 1,
          title: "3 个分片 Shard0(0°), Shard1(120°), Shard2(240°) 均匀瓜分哈希环",
          detail: "数据 key 顺时针落向最近分片节点。",
          vars: { 分片数: 3, 路由策略: "顺时针最近 Shard" },
          state: { shards: [0, 120, 240], keys: [45, 90, 160, 210, 300], newlyAdded: -1 }
        }];
      }
      return [{
        line: 5, skelLine: 1,
        title: "平滑扩容：在 60° 插入 Shard3，仅顺时针逆邻 (0°~60°) 的 key=45 迁移到 Shard3！",
        detail: "其余 key=90, 160, 210, 300 路由纹丝不动！对比普通取模 % 3 → % 4 高达 75% 的大搬迁，简直是天壤之别！",
        vars: { 新分片: "Shard3 (60°)", 迁移键数: "仅 1/5 (20%!)" },
        state: { shards: [0, 120, 240, 60], keys: [45, 90, 160, 210, 300], newlyAdded: 3 }
      }];
    }

    var player = new DSL.Player({
      sublab: sublab, mount: mount,
      setupToolbar: function (bar, pl) {
        bar.innerHTML =
          '<button type="button" class="case-pill active" data-sh="3">3 节点初始哈希环</button>' +
          '<button type="button" class="case-pill" data-sh="4">+1 扩容 Shard3 (仅迁 1 段弧!)</button>';
        bar.querySelectorAll("[data-sh]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            bar.querySelectorAll("[data-sh]").forEach(function (b) { b.classList.toggle("active", b === btn); });
            pl.setSteps(buildRing(btn.getAttribute("data-sh") === "4"), true);
          });
        });
      },
      renderCanvas: function (st, step, pl) {
        var svg = SVG.el("svg", { viewBox: "0 0 260 220", class: "lab-svg", style: "max-width:260px" });
        var cx = 130, cy = 110, R = 76;
        svg.appendChild(SVG.el("circle", { cx: cx, cy: cy, r: R, fill: "none", stroke: "var(--border-strong)", "stroke-width": 2.4, "stroke-dasharray": "5 4" }));

        st.keys.forEach(function (deg, idx) {
          var rad = (deg - 90) * Math.PI / 180;
          var kx = cx + Math.cos(rad) * R, ky = cy + Math.sin(rad) * R;
          var moved = st.newlyAdded === 3 && deg <= 60;
          svg.appendChild(SVG.el("circle", { cx: kx, cy: ky, r: 7, fill: moved ? "var(--amber)" : "var(--lavender-soft)", stroke: moved ? "var(--amber)" : "var(--lavender)", "stroke-width": 1.6 }));
          svg.appendChild(SVG.el("text", { x: cx + Math.cos(rad) * (R - 20), y: cy + Math.sin(rad) * (R - 20) + 4, "text-anchor": "middle", fill: moved ? "var(--amber)" : "var(--text-muted)", "font-size": "9.5", "font-weight": "700", class: "mono" }, "k" + deg));
        });

        st.shards.forEach(function (deg, i) {
          var rad = (deg - 90) * Math.PI / 180;
          var sx = cx + Math.cos(rad) * R, sy = cy + Math.sin(rad) * R;
          var isNew = i === st.newlyAdded;
          var g = SVG.el("g", { "data-flip-id": "shard-" + i, "data-ghost-label": "S" + i });
          if (isNew) g.appendChild(SVG.el("circle", { cx: sx, cy: sy, r: 21, fill: "none", stroke: "#84CC16", "stroke-width": 1.8, class: "svg-node-halo" }));
          g.appendChild(SVG.el("circle", { cx: sx, cy: sy, r: 16, fill: isNew ? "var(--lime-soft)" : "var(--bg-card)", stroke: isNew ? "#84CC16" : "var(--lavender)", "stroke-width": 2.3 }));
          g.appendChild(SVG.el("text", { x: sx, y: sy + 4, "text-anchor": "middle", fill: "var(--text-main)", "font-size": "11", "font-weight": "800", class: "mono" }, "S" + i));
          svg.appendChild(g);
        });
        pl.elCanvas.innerHTML = "";
        pl.elCanvas.appendChild(svg);
      }
    });
    player.setSteps(buildRing(false), false);
    return player;
  };

  // ===========================================================================
  // 08-1: cache-db/lru (InnoDB Young/Old LRU)
  // ===========================================================================
  DSL.LABS["cache-db/lru"] = function (mount, sublab) {
    function buildLRU(naivePollute) {
      if (naivePollute) {
        return [{
          line: 3, skelLine: 1, isBug: true,
          title: "💥 朴素 LRU 遭遇全表扫描：冷页 P91, P92, P93 冲入头部，热页 P1, P2 全被淘汰 Pop！",
          detail: "白天高频热页瞬间全失，次日查询命中率雪崩！",
          vars: { 淘汰热页: "P1, P2", Young保护: "无" },
          telemetry: { alert: true, text: "💥 缓存污染！热页 P1, P2 被一次性冷页踢出内存" },
          state: {
            items: [
              { flipId: "p93", label: "冷P93", sub: "刚扫入", tone: "focus-rose" },
              { flipId: "p92", label: "冷P92", sub: "刚扫入", tone: "focus-rose" },
              { flipId: "p91", label: "冷P91", sub: "刚扫入", tone: "focus-rose" },
              { flipId: "p3", label: "热P3", sub: "濒临淘汰", tone: "focus-amber" }
            ],
            banner: "💥 朴素 LRU：P1, P2 热页惨遭淘汰"
          }
        }];
      }
      return [
        {
          line: 3, skelLine: 1,
          title: "✅ InnoDB 改进型 LRU：Young 热区 [P1, P2] 与 Old 观察区 [P3, P4] 隔离",
          detail: "全表扫描新加载的冷页 P91 只允许进入 Old 区头部排队。",
          vars: { Young区: "P1, P2 (受保护)", Old区新入: "P91" },
          state: {
            items: [
              { flipId: "p1", label: "Young: P1", sub: "热页 5/8", tone: "focus-lime" },
              { flipId: "p2", label: "Young: P2", sub: "热页 5/8", tone: "focus-lime" },
              { flipId: "p91", label: "Old: P91", sub: "新冷页 3/8", tone: "focus-amber" },
              { flipId: "p3", label: "Old: P3", sub: "等待淘汰", tone: "" }
            ],
            banner: "Young / Old 分段隔离开关：P91 无法挤掉 Young 热页！"
          }
        },
        {
          line: 5, skelLine: 1,
          title: "冷页 P92 进来也只在 Old 区循环淘汰，Young 区 P1, P2 稳如磐石！",
          detail: "只有停留超 1s 再次被访问的真热点，才有资格晋升 Young 区。",
          vars: { Young热页存活率: "100%", P91结局: "Old 区自动淘汰" },
          state: {
            items: [
              { flipId: "p1", label: "Young: P1", sub: "稳居热区 ✓", tone: "focus-lime" },
              { flipId: "p2", label: "Young: P2", sub: "稳居热区 ✓", tone: "focus-lime" },
              { flipId: "p92", label: "Old: P92", sub: "在 Old 区轮换", tone: "focus-lav" },
              { flipId: "p3", label: "Old: P3", sub: "Old 区", tone: "" }
            ],
            banner: "✓ InnoDB 成功抵御全表扫描缓存污染"
          }
        }
      ];
    }

    var player = new DSL.Player({
      sublab: sublab, mount: mount,
      setupToolbar: function (bar, pl) {
        bar.innerHTML =
          '<button type="button" class="case-pill active" data-lr="safe">InnoDB Young/Old 双段 LRU</button>' +
          '<button type="button" class="case-pill bug-btn" data-lr="bug">💥 朴素 LRU 被全表扫描冲垮</button>';
        bar.querySelectorAll("[data-lr]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            bar.querySelectorAll("[data-lr]").forEach(function (b) { b.classList.toggle("active", b === btn); });
            pl.setSteps(buildLRU(btn.getAttribute("data-lr") === "bug"), true);
          });
        });
      },
      renderCanvas: function (st, step, pl) { renderChipsRow(pl.elCanvas, st.items || [], st.banner); }
    });
    player.setSteps(buildLRU(false), false);
    return player;
  };

  // ===========================================================================
  // 08-2: cache-db/slow (Deferred Join)
  // ===========================================================================
  DSL.LABS["cache-db/slow"] = function (mount, sublab) {
    function buildSlow(deferred) {
      if (!deferred) {
        return [{
          line: 2, skelLine: 1, isBug: true,
          title: "💥 传统 LIMIT 1000000, 10：对 1000010 行全部回表取整行，然后扔掉前 100 万行！",
          detail: "白白做了 100 万次随机磁盘回表 I/O，耗时数秒甚至拖垮 DB！",
          vars: { 回表次数: "1,000,010 次!", 丢弃: "1,000,000 行" },
          telemetry: { alert: true, text: "💥 百万级无效随机回表 I/O" },
          state: {
            items: [
              { flipId: "s1", label: "回表 100万行", sub: "全丢弃! ✗", tone: "focus-rose" },
              { flipId: "s2", label: "回表最后 10行", sub: "仅要这 10 行", tone: "focus-amber" }
            ],
            banner: "💥 传统深分页：1,000,010 次回表"
          }
        }];
      }
      return [
        {
          line: 6, skelLine: 1,
          title: "① 子查询先在瘦二级索引树覆盖扫描 1000010 个 id（0 次回表！）",
          detail: "索引页小、内存命中极高，迅速拿到目标第 1000001~1000010 行的 10 个主键 id。",
          vars: { 子查询回表: 0, 选出主键数: 10 },
          state: {
            items: [
              { flipId: "d1", label: "覆盖索引扫 id", sub: "0 回表!", tone: "focus-lav" },
              { flipId: "d2", label: "得出 10 个目标 id", sub: "过滤 100万", tone: "focus-lime" }
            ],
            banner: "延迟关联 ①：覆盖索引极速定位 10 个 id"
          }
        },
        {
          line: 7, skelLine: 1,
          title: "② 外层 INNER JOIN 仅对最终 10 个 id 精准回表取整行，提速百倍！",
          detail: "总回表次数从 1,000,010 降至 10 次！",
          vars: { 总回表次数: "仅 10 次 ✓", 提速: "~100×" },
          state: {
            items: [
              { flipId: "d2", label: "10 个目标 id", sub: "JOIN 主表", tone: "focus-lav" },
              { flipId: "d3", label: "回表 10 次出结果 ✓", sub: "性能起飞", tone: "focus-lime" }
            ],
            banner: "✓ 延迟关联完成：总回表次数 1,000,010 → 10！"
          }
        }
      ];
    }

    var player = new DSL.Player({
      sublab: sublab, mount: mount,
      setupToolbar: function (bar, pl) {
        bar.innerHTML =
          '<button type="button" class="case-pill active" data-sl="ok">✅ 延迟关联 (仅 10 次回表)</button>' +
          '<button type="button" class="case-pill bug-btn" data-sl="bad">💥 传统 LIMIT 100万偏移</button>';
        bar.querySelectorAll("[data-sl]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            bar.querySelectorAll("[data-sl]").forEach(function (b) { b.classList.toggle("active", b === btn); });
            pl.setSteps(buildSlow(btn.getAttribute("data-sl") === "ok"), true);
          });
        });
      },
      renderCanvas: function (st, step, pl) { renderChipsRow(pl.elCanvas, st.items || [], st.banner); }
    });
    player.setSteps(buildSlow(true), false);
    return player;
  };
})(window);
