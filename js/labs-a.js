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
  // 01-1: sql-exec/pipeline
  // ===========================================================================
  DSL.LABS["sql-exec/pipeline"] = function (mount, sublab) {
    var rows0 = [
      { id: 1, dept: "后端", sal: 12000 },
      { id: 2, dept: "后端", sal: 6000 },
      { id: 3, dept: "后端", sal: 15000 },
      { id: 4, dept: "测试", sal: 9000 },
      { id: 5, dept: "算法", sal: 18000 },
      { id: 6, dept: "算法", sal: 16000 }
    ];

    function buildPipeline(bugWhereAgg) {
      if (bugWhereAgg) {
        return [{
          line: 3, skelLine: 2, isBug: true,
          title: "💥 语法/语义报错：Invalid use of group function in WHERE COUNT(*) >= 2！",
          detail: "此时引擎正在第 2 步 WHERE 逐行过滤，GROUP BY 还没运行、分组还没产生，哪来的 COUNT(*)？必须放到 HAVING！",
          vars: { 当前阶段: "2. WHERE", 报错: "Invalid use of group function" },
          telemetry: { alert: true, text: "⚠ 执行阶段冲突：WHERE 无法访问分组聚合" },
          state: { rows: rows0.map(function (r) { return { flipId: "r-" + r.id, label: r.dept + ":" + r.sal, sub: "#" + r.id, tone: "focus-rose" }; }), banner: "💥 WHERE 处于第 2 步，早于第 3 步 GROUP BY！" }
        }];
      }

      return [
        {
          line: 2, skelLine: 2,
          title: "① FROM employees：装载原始 6 行数据进入执行流",
          detail: "SQL 第一步永远是确定数据源表。",
          vars: { 阶段: "1. FROM", 行数: 6 },
          state: { rows: rows0.map(function (r) { return { flipId: "r-" + r.id, label: r.dept + ":" + r.sal, sub: "#" + r.id, tone: "focus-lav" }; }), banner: "阶段 ① FROM 载入全表 6 行" }
        },
        {
          line: 3, skelLine: 2,
          title: "② WHERE salary >= 8000：在分组前提前淘汰 #2 (6000)",
          detail: "#2 行被当场过滤弹出！越早过滤，后续 GROUP BY 要处理的数据越少。",
          vars: { 阶段: "2. WHERE", 淘汰: "#2 (6000)", 剩余: 5 },
          state: { rows: rows0.filter(function (r) { return r.sal >= 8000; }).map(function (r) { return { flipId: "r-" + r.id, label: r.dept + ":" + r.sal, sub: "#" + r.id, tone: "focus-lime" }; }), banner: "阶段 ② WHERE 过滤掉 < 8000 的行" }
        },
        {
          line: 4, skelLine: 2,
          title: "③ GROUP BY dept：按部门聚合成 3 个分组桶",
          detail: "后端(2人)、算法(2人)、测试(1人)。",
          vars: { 阶段: "3. GROUP BY", 分组数: 3 },
          state: {
            rows: [
              { flipId: "g-be", label: "后端 (2)", sub: "组1", tone: "focus-lav" },
              { flipId: "g-alg", label: "算法 (2)", sub: "组2", tone: "focus-lav" },
              { flipId: "g-qa", label: "测试 (1)", sub: "组3", tone: "focus-amber" }
            ],
            banner: "阶段 ③ GROUP BY 归并成 3 组"
          }
        },
        {
          line: 5, skelLine: 2,
          title: "④ HAVING COUNT(*) >= 2：淘汰人数不足 2 的「测试」分组",
          detail: "HAVING 专职过滤分组后的聚合结果！",
          vars: { 阶段: "4. HAVING", 淘汰组: "测试 (1)", 剩余组: 2 },
          state: {
            rows: [
              { flipId: "g-be", label: "后端 (2)", sub: "通过", tone: "focus-lime" },
              { flipId: "g-alg", label: "算法 (2)", sub: "通过", tone: "focus-lime" }
            ],
            banner: "阶段 ④ HAVING 保留 cnt >= 2 的分组"
          }
        },
        {
          line: 6, skelLine: 3,
          title: "⑤ SELECT 投影别名 cnt → ⑥ ORDER BY cnt DESC → ⑦ LIMIT 2",
          detail: "SELECT 生成别名 cnt 后，ORDER BY 才能合法引用 cnt 排序并输出前 2 条！",
          vars: { 阶段: "5~7 收官", 输出行数: 2 },
          state: {
            rows: [
              { flipId: "g-alg", label: "算法 cnt=2", sub: "TOP 1", tone: "focus-lime" },
              { flipId: "g-be", label: "后端 cnt=2", sub: "TOP 2", tone: "focus-lime" }
            ],
            banner: "✓ SELECT → ORDER BY → LIMIT 完成结果集输出"
          }
        }
      ];
    }

    var player = new DSL.Player({
      sublab: sublab, mount: mount,
      setupToolbar: function (bar, pl) {
        bar.innerHTML =
          '<button type="button" class="case-pill active" data-p="ok">标准 5 步 SQL 流水线</button>' +
          '<button type="button" class="case-pill bug-btn" data-p="bug">💥 聚合条件写进 WHERE 报错</button>';
        bar.querySelectorAll("[data-p]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            bar.querySelectorAll("[data-p]").forEach(function (b) { b.classList.toggle("active", b === btn); });
            pl.setSteps(buildPipeline(btn.getAttribute("data-p") === "bug"), true);
          });
        });
      },
      renderCanvas: function (st, step, pl) {
        renderChipsRow(pl.elCanvas, st.rows || [], st.banner);
      }
    });
    player.setSteps(buildPipeline(false), false);
    return player;
  };

  // ===========================================================================
  // 01-2: sql-exec/join
  // ===========================================================================
  DSL.LABS["sql-exec/join"] = function (mount, sublab) {
    function buildJoin(mode) {
      var left = [{ id: 1, name: "Alice" }, { id: 2, name: "Bob" }, { id: 3, name: "Carol" }];
      var right = [{ uid: 1, amt: 200 }, { uid: 2, amt: 500 }];
      var steps = [{
        line: 3, skelLine: 2,
        title: "准备左表 users(3行) 与右表 orders(2行) 按 u.id = o.uid 匹配",
        detail: "注意 #3 Carol 在右表没有任何订单！",
        vars: { 左表: 3, 右表: 2, 模式: mode },
        state: {
          items: [
            { flipId: "u1", label: "Alice (1↔200)", sub: "匹配", tone: "focus-lav" },
            { flipId: "u2", label: "Bob (2↔500)", sub: "匹配", tone: "focus-lav" },
            { flipId: "u3", label: "Carol (3↔?)", sub: "右表无匹配", tone: "focus-amber" }
          ],
          banner: "ON u.id = o.uid 探测匹配中..."
        }
      }];

      if (mode === "inner") {
        steps.push({
          line: 4, skelLine: 2,
          title: "INNER JOIN 结果：失配的 Carol 被直接踢出结果集！",
          detail: "内连接只保留两表交集，Carol 触发 Pop 退场。",
          vars: { 返回行数: 2, 丢弃: "Carol" },
          state: {
            items: [
              { flipId: "u1", label: "Alice | 200", sub: "保留", tone: "focus-lime" },
              { flipId: "u2", label: "Bob | 500", sub: "保留", tone: "focus-lime" }
            ],
            banner: "INNER JOIN：仅保留交集 2 行"
          }
        });
      } else if (mode === "degrade") {
        steps.push({
          line: 5, skelLine: 2, isBug: true,
          title: "💥 LEFT JOIN 右表过滤写进 WHERE o.amt > 100：Carol 的 NULL 行被杀掉，暗中退化成 INNER JOIN！",
          detail: "LEFT JOIN 虽先给 Carol 补了 o.amt = NULL，但紧接着 WHERE NULL > 100 为假被淘汰！",
          vars: { 陷阱: "LEFT JOIN 退化", 剩余: 2 },
          telemetry: { alert: true, text: "⚠ 语义陷阱：WHERE 过滤掉了左连接补出的 NULL 行" },
          state: {
            items: [
              { flipId: "u1", label: "Alice | 200", sub: "保留", tone: "focus-lav" },
              { flipId: "u2", label: "Bob | 500", sub: "保留", tone: "focus-lav" }
            ],
            banner: "💥 Carol 补出的 NULL 行被 WHERE 意外过滤！"
          }
        });
      } else {
        steps.push({
          line: 5, skelLine: 2,
          title: "LEFT JOIN 保全左表：Carol 右侧自动补 NULL，再由 WHERE o.amount IS NULL 精准筛出！",
          detail: "左外连接无条件保留左表所有行，未下单用户 Carol 完整浮现。",
          vars: { 左连接保留: 3, "IS NULL 命中": "Carol" },
          state: {
            items: [
              { flipId: "u1", label: "Alice | 200", sub: "已下单", tone: "focus-lav" },
              { flipId: "u2", label: "Bob | 500", sub: "已下单", tone: "focus-lav" },
              { flipId: "u3", label: "Carol | NULL", sub: "★ 未下单命中!", tone: "focus-lime" }
            ],
            banner: "✓ LEFT JOIN 为失配行补齐 NULL"
          }
        });
      }
      return steps;
    }

    var player = new DSL.Player({
      sublab: sublab, mount: mount,
      setupToolbar: function (bar, pl) {
        bar.innerHTML =
          '<button type="button" class="case-pill active" data-j="left">LEFT JOIN 保留左表</button>' +
          '<button type="button" class="case-pill" data-j="inner">INNER JOIN 取交集</button>' +
          '<button type="button" class="case-pill bug-btn" data-j="degrade">💥 右表条件误放 WHERE 退化</button>';
        bar.querySelectorAll("[data-j]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            bar.querySelectorAll("[data-j]").forEach(function (b) { b.classList.toggle("active", b === btn); });
            pl.setSteps(buildJoin(btn.getAttribute("data-j")), true);
          });
        });
      },
      renderCanvas: function (st, step, pl) { renderChipsRow(pl.elCanvas, st.items || [], st.banner); }
    });
    player.setSteps(buildJoin("left"), false);
    return player;
  };

  // ===========================================================================
  // 02-1: btree/search (Clustered vs Secondary + Back-to-Table)
  // ===========================================================================
  DSL.LABS["btree/search"] = function (mount, sublab) {
    function buildBTreeSteps(mode) {
      if (mode === "clustered") {
        return [
          {
            line: 2, skelLine: 1,
            title: "聚集索引查 id = 25：从根页 [10 | 30] 定位中间子节点",
            detail: "10 <= 25 < 30，顺页指针进入中间分支页。",
            vars: { 目标: "id=25", 当前页: "Root", I_O次数: 1 },
            state: { mode: "clustered", step: 1 }
          },
          {
            line: 2, skelLine: 1,
            title: "直达聚集索引叶子页：当场取出 id=25 完整行数据（零回表）！",
            detail: "InnoDB 聚集索引叶子直接存放全列数据，1 棵树即搞定！",
            vars: { 命中: "(25, Alice, 22)", 回表次数: 0, 总I_O: 2 },
            state: { mode: "clustered", step: 2 }
          }
        ];
      }
      if (mode === "covering") {
        return [
          {
            line: 5, skelLine: 2,
            title: "覆盖索引 SELECT id, age WHERE age = 22：二级索引叶子已包含 (age=22, id=25)",
            detail: "Using index！不需要再回到聚集索引树读整行，直接返回！",
            vars: { 查询列: "id, age", 回表次数: "0 (覆盖索引!)" },
            state: { mode: "secondary", step: 1, cover: true }
          }
        ];
      }
      return [
        {
          line: 6, skelLine: 2,
          title: "① 先查二级索引 idx_age：叶子页只存着 (age=22 → 主键 id=25)",
          detail: "SELECT * 还要 name、addr 等列，二级索引里没有！",
          vars: { 二级索引命中: "age=22 → id=25", 需回表: "是" },
          state: { mode: "secondary", step: 1, cover: false }
        },
        {
          line: 6, skelLine: 2,
          title: "② 回表查询！拿着主键 id = 25 再去聚集索引树查出完整行",
          detail: "两次 B+ 树查找：idx_age 找到主键 → 回聚集索引取整行，这就是“回表”！",
          vars: { 回表主键: 25, 树查找次数: 2 },
          telemetry: { alert: true, text: "⚡ 发生 1 次随机回表 I/O (Using index condition)" },
          state: { mode: "secondary", step: 2, cover: false }
        }
      ];
    }

    var player = new DSL.Player({
      sublab: sublab, mount: mount,
      setupToolbar: function (bar, pl) {
        bar.innerHTML =
          '<button type="button" class="case-pill active" data-bt="back">二级索引 + 回表 (SELECT *)</button>' +
          '<button type="button" class="case-pill" data-bt="cover">覆盖索引免回表 (Using index)</button>' +
          '<button type="button" class="case-pill" data-bt="clus">聚集索引直达 (WHERE id=25)</button>';
        bar.querySelectorAll("[data-bt]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            bar.querySelectorAll("[data-bt]").forEach(function (b) { b.classList.toggle("active", b === btn); });
            var m = btn.getAttribute("data-bt");
            pl.setSteps(buildBTreeSteps(m === "clus" ? "clustered" : m === "cover" ? "covering" : "back"), true);
          });
        });
      },
      renderCanvas: function (st, step, pl) {
        var svg = SVG.el("svg", { viewBox: "0 0 560 220", class: "lab-svg" });
        svg.appendChild(SVG.defs());

        // Draw B+Tree 1 (Clustered)
        var cX = st.mode === "clustered" ? 280 : 410;
        svg.appendChild(SVG.el("text", { x: cX, y: 18, "text-anchor": "middle", fill: "var(--lavender)", "font-size": "11.5", "font-weight": "800", class: "mono" }, "聚集索引 B+Tree (主键 id → 整行)"));
        svg.appendChild(SVG.el("rect", { x: cX - 64, y: 30, width: 128, height: 34, rx: 9, fill: "var(--lavender-soft)", stroke: "var(--lavender)", "stroke-width": 2 }));
        svg.appendChild(SVG.el("text", { x: cX, y: 52, "text-anchor": "middle", fill: "var(--text-main)", "font-size": "12", "font-weight": "800", class: "mono" }, "[ 10 | 30 ]"));
        svg.appendChild(SVG.el("line", { x1: cX, y1: 64, x2: cX, y2: 124, stroke: st.step === 2 ? "#84CC16" : "var(--border-strong)", "stroke-width": 2.2, class: st.step === 2 ? "svg-flow-edge" : "", "marker-end": st.step === 2 ? "url(#arr-lime)" : "" }));

        var cLeaf = SVG.el("g", { "data-flip-id": "clus-leaf", "data-ghost-label": "Row25" });
        if (st.step === 2) {
          cLeaf.appendChild(SVG.el("rect", { x: cX - 88, y: 125, width: 176, height: 50, rx: 12, fill: "none", stroke: "#84CC16", "stroke-width": 1.8, class: "svg-node-halo" }));
        }
        cLeaf.appendChild(SVG.el("rect", { x: cX - 84, y: 129, width: 168, height: 42, rx: 10, fill: st.step === 2 ? "var(--lime-soft)" : "var(--bg-card)", stroke: st.step === 2 ? "#84CC16" : "var(--border-strong)", "stroke-width": 2 }));
        cLeaf.appendChild(SVG.el("text", { x: cX, y: 154, "text-anchor": "middle", fill: "var(--text-main)", "font-size": "11.5", "font-weight": "800", class: "mono" }, "id:25 | Alice | 22岁"));
        svg.appendChild(cLeaf);

        if (st.mode === "secondary") {
          var sX = 145;
          svg.appendChild(SVG.el("text", { x: sX, y: 18, "text-anchor": "middle", fill: "var(--amber)", "font-size": "11.5", "font-weight": "800", class: "mono" }, "二级索引 idx_age (age → id)"));
          svg.appendChild(SVG.el("rect", { x: sX - 58, y: 30, width: 116, height: 34, rx: 9, fill: "var(--amber-soft)", stroke: "var(--amber)", "stroke-width": 2 }));
          svg.appendChild(SVG.el("text", { x: sX, y: 52, "text-anchor": "middle", fill: "var(--text-main)", "font-size": "12", "font-weight": "800", class: "mono" }, "[ 18 | 25 ]"));
          svg.appendChild(SVG.el("line", { x1: sX, y1: 64, x2: sX, y2: 124, stroke: "#84CC16", "stroke-width": 2.2, class: "svg-flow-edge", "marker-end": "url(#arr-lime)" }));

          var sLeaf = SVG.el("g", { "data-flip-id": "sec-leaf" });
          if (st.step === 1) {
            sLeaf.appendChild(SVG.el("rect", { x: sX - 78, y: 125, width: 156, height: 50, rx: 12, fill: "none", stroke: st.cover ? "#84CC16" : "var(--amber)", "stroke-width": 1.8, class: "svg-node-halo" }));
          }
          sLeaf.appendChild(SVG.el("rect", { x: sX - 74, y: 129, width: 148, height: 42, rx: 10, fill: st.cover ? "var(--lime-soft)" : "var(--amber-soft)", stroke: st.cover ? "#84CC16" : "var(--amber)", "stroke-width": 2 }));
          sLeaf.appendChild(SVG.el("text", { x: sX, y: 154, "text-anchor": "middle", fill: "var(--text-main)", "font-size": "11.5", "font-weight": "800", class: "mono" }, "age:22 → id:25"));
          svg.appendChild(sLeaf);

          if (!st.cover && st.step === 2) {
            svg.appendChild(SVG.el("path", {
              d: "M " + (sX + 74) + " 150 Q 278 90 " + (cX - 66) + " 50",
              fill: "none", stroke: "var(--rose)", "stroke-width": 2.6, class: "svg-flow-edge", "marker-end": "url(#arr-rose)"
            }));
            svg.appendChild(SVG.el("text", { x: 278, y: 94, "text-anchor": "middle", fill: "var(--rose)", "font-size": "11.5", "font-weight": "900", class: "mono" }, "回表查 id=25!"));
          }
        }
        pl.elCanvas.innerHTML = "";
        pl.elCanvas.appendChild(svg);
      }
    });
    player.setSteps(buildBTreeSteps("back"), false);
    return player;
  };

  // ===========================================================================
  // 02-2: btree/split
  // ===========================================================================
  DSL.LABS["btree/split"] = function (mount, sublab) {
    function buildSplit(isUuidBug) {
      if (isUuidBug) {
        return [
          {
            line: 5, skelLine: 1, isBug: true,
            title: "💥 随机 UUID 插入 Page[1] 满页 (16KB 已满)：强制 50% 页分裂！",
            detail: "原本紧凑的叶子页被迫裂成两个半空页（填充率跌到 50%），并上推中位数键引起连锁随机写入与索引膨胀！",
            vars: { 页填充率: "50% (碎片!)", 分裂次数: "+1" },
            telemetry: { alert: true, text: "⚠ 页分裂触发：Page[1] 拆成 Page[1A] + Page[1B]" },
            state: {
              items: [
                { flipId: "p1a", label: "Page1A: [12, 18]", sub: "50% 碎片", tone: "focus-rose" },
                { flipId: "p-mid", label: "↑上推 22", sub: "父页分裂", tone: "focus-amber" },
                { flipId: "p1b", label: "Page1B: [22, 29]", sub: "新裂页", tone: "focus-rose" }
              ],
              banner: "💥 随机主键命中满页中间，引发昂贵页分裂！"
            }
          }
        ];
      }
      return [
        {
          line: 2, skelLine: 1,
          title: "自增主键 INSERT (40)：直接定位最右侧尾页 Page[2]",
          detail: "前面已有 Page[1]: [10, 20], Page[2]: [30, 35]。",
          vars: { 插入主键: 40, 目标页: "Page[2]" },
          state: {
            items: [
              { flipId: "pg1", label: "Page1: [10, 20]", sub: "满页稳定", tone: "focus-lav" },
              { flipId: "pg2", label: "Page2: [30, 35]", sub: "尾页可写", tone: "focus-amber" }
            ],
            banner: "顺序自增永远追加在最右叶子页"
          }
        },
        {
          line: 2, skelLine: 1,
          title: "尾页直接追加 40：零数据搬移，旧页 100% 高填充率保持稳定！",
          detail: "写满 Page[2] 后再顺序开 Page[3]，绝不会破坏前面已经写满的页。",
          vars: { Page2: "[30, 35, 40]", 碎片率: "0%" },
          state: {
            items: [
              { flipId: "pg1", label: "Page1: [10, 20]", sub: "满页稳定", tone: "focus-lav" },
              { flipId: "pg2", label: "Page2: [30, 35, 40]", sub: "顺序追加 ✓", tone: "focus-lime" }
            ],
            banner: "✓ 自增主键保持顺序追加，几乎零页分裂！"
          }
        }
      ];
    }

    var player = new DSL.Player({
      sublab: sublab, mount: mount,
      setupToolbar: function (bar, pl) {
        bar.innerHTML =
          '<button type="button" class="case-pill active" data-s="seq">自增主键顺序追加</button>' +
          '<button type="button" class="case-pill bug-btn" data-s="uuid">💥 随机 UUID 插入引发页分裂</button>';
        bar.querySelectorAll("[data-s]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            bar.querySelectorAll("[data-s]").forEach(function (b) { b.classList.toggle("active", b === btn); });
            pl.setSteps(buildSplit(btn.getAttribute("data-s") === "uuid"), true);
          });
        });
      },
      renderCanvas: function (st, step, pl) { renderChipsRow(pl.elCanvas, st.items || [], st.banner); }
    });
    player.setSteps(buildSplit(false), false);
    return player;
  };

  // ===========================================================================
  // 03-1: index-opt/leftmost
  // ===========================================================================
  DSL.LABS["index-opt/leftmost"] = function (mount, sublab) {
    function buildLeftmost(mode) {
      if (mode === "skip") {
        return [{
          line: 7, skelLine: 1, isBug: true,
          title: "💥 跳过首列 a，直接查 WHERE b = 2 AND c = 3：索引彻底失效！",
          detail: "联合索引先按 a 排序，跳开 a 直接看全表，b 在全局是乱序的！EXPLAIN type 直接退化成 ALL 全表扫描！",
          vars: { type: "ALL (全表扫描!)", 命中列: "无" },
          telemetry: { alert: true, text: "⚠ 索引失效！跳过最左列 a 退化为全表扫描" },
          state: {
            cols: [
              { flipId: "ca", label: "a (缺失!)", sub: "最左断档", tone: "focus-rose" },
              { flipId: "cb", label: "b = 2", sub: "全局无序✗", tone: "focus-rose" },
              { flipId: "cc", label: "c = 3", sub: "无法走索引✗", tone: "focus-rose" }
            ],
            banner: "EXPLAIN type = ALL · 联合索引彻底失效"
          }
        }];
      }
      if (mode === "range") {
        return [{
          line: 5, skelLine: 1,
          title: "范围阻断：a = 1 (精确) → b > 2 (范围) → c = 3 被阻断无法继续走二分！",
          detail: "a 命中，b 用上范围扫描；但在 b > 2 的多条记录中 c 已不全局有序，c 无法利用 B+ 树定位。",
          vars: { type: "range", 索引定位列: "a, b", 阻断列: "c" },
          state: {
            cols: [
              { flipId: "ca", label: "a = 1 ✓", sub: "精确 ref", tone: "focus-lime" },
              { flipId: "cb", label: "b > 2 ⚠", sub: "范围 range", tone: "focus-amber" },
              { flipId: "cc", label: "c = 3 ✗", sub: "范围后失序", tone: "focus-rose" }
            ],
            banner: "EXPLAIN type = range · 范围查询右侧列 c 停止树定位"
          }
        }];
      }
      return [{
        line: 3, skelLine: 1,
        title: "✅ 完美匹配最左前缀 (a = 1, b = 2, c = 3)：三列全部走上索引定位！",
        detail: "EXPLAIN type = ref，key_len 拉满，精准直达目标叶子范围。",
        vars: { type: "ref", 命中列: "a, b, c (全命中)" },
        state: {
          cols: [
            { flipId: "ca", label: "a = 1 ✓", sub: "首列命中", tone: "focus-lime" },
            { flipId: "cb", label: "b = 2 ✓", sub: "次列命中", tone: "focus-lime" },
            { flipId: "cc", label: "c = 3 ✓", sub: "末列命中", tone: "focus-lime" }
          ],
          banner: "EXPLAIN type = ref · 最左前缀全量命中！"
        }
      }];
    }

    var player = new DSL.Player({
      sublab: sublab, mount: mount,
      setupToolbar: function (bar, pl) {
        bar.innerHTML =
          '<button type="button" class="case-pill active" data-lm="full">全命中 a=1 &amp; b=2 &amp; c=3</button>' +
          '<button type="button" class="case-pill" data-lm="range">范围阻断 a=1 &amp; b&gt;2 &amp; c=3</button>' +
          '<button type="button" class="case-pill bug-btn" data-lm="skip">💥 跳首列 b=2 &amp; c=3 失效</button>';
        bar.querySelectorAll("[data-lm]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            bar.querySelectorAll("[data-lm]").forEach(function (b) { b.classList.toggle("active", b === btn); });
            pl.setSteps(buildLeftmost(btn.getAttribute("data-lm")), false);
          });
        });
      },
      renderCanvas: function (st, step, pl) { renderChipsRow(pl.elCanvas, st.cols || [], st.banner); }
    });
    player.setSteps(buildLeftmost("full"), false);
    return player;
  };

  // ===========================================================================
  // 03-2: index-opt/covering (ICP)
  // ===========================================================================
  DSL.LABS["index-opt/covering"] = function (mount, sublab) {
    function buildICP(useICP) {
      if (!useICP) {
        return [{
          line: 4, skelLine: 1, isBug: true,
          title: "💥 无 ICP：仅靠 name LIKE '张%' 把 3 个候选人全回表，Server 层才扔掉 age!=20！",
          detail: "白白多做了 2 次昂贵的聚簇索引随机回表 I/O。",
          vars: { 回表次数: 3, 最终保留: 1, 浪费I_O: 2 },
          telemetry: { alert: true, text: "⚠ 无 ICP：发生 3 次盲目回表" },
          state: {
            items: [
              { flipId: "z1", label: "张伟,20 → 回表✓", sub: "命中", tone: "focus-lime" },
              { flipId: "z2", label: "张敏,31 → 回表✗", sub: "浪费回表", tone: "focus-rose" },
              { flipId: "z3", label: "张磊,28 → 回表✗", sub: "浪费回表", tone: "focus-rose" }
            ],
            banner: "无 ICP：3 条姓张全回表"
          }
        }];
      }
      return [{
        line: 5, skelLine: 1,
        title: "✅ 开启 ICP 索引下推：存储引擎在索引叶子直接筛掉 age!=20，仅回表 1 次！",
        detail: "EXPLAIN Extra 显示 Using index condition，回表次数从 3 次砍到 1 次！",
        vars: { 回表次数: "1 (立减 67%!)", Extra: "Using index condition" },
        state: {
          items: [
            { flipId: "z1", label: "张伟,20 → 仅此回表✓", sub: "引擎放行", tone: "focus-lime" }
          ],
          banner: "✓ ICP 在存储引擎层直接拦截淘汰张敏、张磊"
        }
      }];
    }

    var player = new DSL.Player({
      sublab: sublab, mount: mount,
      setupToolbar: function (bar, pl) {
        bar.innerHTML =
          '<button type="button" class="case-pill active" data-icp="on">开启 ICP (Using index condition)</button>' +
          '<button type="button" class="case-pill bug-btn" data-icp="off">💥 关闭 ICP (盲目回表)</button>';
        bar.querySelectorAll("[data-icp]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            bar.querySelectorAll("[data-icp]").forEach(function (b) { b.classList.toggle("active", b === btn); });
            pl.setSteps(buildICP(btn.getAttribute("data-icp") === "on"), true);
          });
        });
      },
      renderCanvas: function (st, step, pl) { renderChipsRow(pl.elCanvas, st.items || [], st.banner); }
    });
    player.setSteps(buildICP(true), false);
    return player;
  };

  // ===========================================================================
  // 04-1: wal-log/wal
  // ===========================================================================
  DSL.LABS["wal-log/wal"] = function (mount, sublab) {
    function buildWAL(crashDemo) {
      var steps = [
        {
          line: 3, skelLine: 1,
          title: "① 修改内存 Buffer Pool 数据页：bal 1000 → 900（标记为脏页 Dirty Page）",
          detail: "此时磁盘 .ibd 数据页还是旧值 1000，随机刷盘太慢，先放内存！",
          vars: { 内存脏页: 900, 磁盘ibd: 1000 },
          state: {
            items: [
              { flipId: "bp", label: "BufferPool: 900", sub: "内存脏页", tone: "focus-amber" },
              { flipId: "rd", label: "RedoLog: (待写)", sub: "顺序日志", tone: "" },
              { flipId: "dk", label: "磁盘 .ibd: 1000", sub: "旧值未刷", tone: "focus-lav" }
            ],
            banner: "第 1 步：只改内存页，避免随机磁盘写"
          }
        },
        {
          line: 4, skelLine: 1,
          title: "② COMMIT 时顺序追加 Redo Log 并 fsync 落盘！",
          detail: "顺序写盘极快！只要 Redo Log 落盘成功，事务立刻返回 COMMITTED！",
          vars: { RedoLog: "id=1,bal=900 (已落盘)", 返回: "COMMIT OK" },
          state: {
            items: [
              { flipId: "bp", label: "BufferPool: 900", sub: "脏页(未刷)", tone: "focus-amber" },
              { flipId: "rd", label: "RedoLog: 900 ✓", sub: "磁盘持久", tone: "focus-lime" },
              { flipId: "dk", label: "磁盘 .ibd: 1000", sub: "后台异步刷", tone: "focus-lav" }
            ],
            banner: "第 2 步：WAL 顺序日志落盘，ACID 持久性已获保证！"
          }
        }
      ];

      if (crashDemo) {
        steps.push({
          line: 5, skelLine: 1, isBug: true,
          title: "⚡ 模拟突然断电重启：内存 Buffer Pool 脏页瞬间清零丢失！",
          detail: "内存里还没来得及刷盘的 900 没了，磁盘 .ibd 还是 1000……别慌！看 Redo Log 怎么救场！",
          vars: { 内存状态: "断电清零!", 磁盘Redo: "完好" },
          telemetry: { alert: true, text: "⚡ 突发断电！正在扫描磁盘 Redo Log 崩溃恢复..." },
          state: {
            items: [
              { flipId: "rd", label: "RedoLog: 900 ✓", sub: "磁盘完好", tone: "focus-lime" },
              { flipId: "dk", label: "磁盘 .ibd: 1000", sub: "待重放恢复", tone: "focus-rose" }
            ],
            banner: "断电重启瞬间：内存脏页已丢，Redo Log 幸存！"
          }
        });
        steps.push({
          line: 5, skelLine: 1,
          title: "✓ 崩溃恢复成功：InnoDB 重放磁盘 Redo Log，将 900 恢复进新 Buffer Pool！",
          detail: "已提交事务一分钱都没丢，这就是 WAL 的力量！",
          vars: { 恢复后数据: 900, 丢失事务: 0 },
          state: {
            items: [
              { flipId: "bp", label: "新BufferPool: 900", sub: "已重放恢复!", tone: "focus-lime" },
              { flipId: "rd", label: "RedoLog: 900 ✓", sub: "持久依据", tone: "focus-lime" },
              { flipId: "dk", label: "磁盘 .ibd: 900", sub: "最终同步", tone: "focus-lime" }
            ],
            banner: "✓ Redo 重放完毕，断电零数据丢失！"
          }
        });
      }
      return steps;
    }

    var player = new DSL.Player({
      sublab: sublab, mount: mount,
      setupToolbar: function (bar, pl) {
        bar.innerHTML =
          '<button type="button" class="case-pill active" data-w="crash">⚡ WAL 正常提交 + 模拟断电重放恢复</button>' +
          '<button type="button" class="case-pill" data-w="norm">标准提交两步曲</button>';
        bar.querySelectorAll("[data-w]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            bar.querySelectorAll("[data-w]").forEach(function (b) { b.classList.toggle("active", b === btn); });
            pl.setSteps(buildWAL(btn.getAttribute("data-w") === "crash"), true);
          });
        });
      },
      renderCanvas: function (st, step, pl) { renderChipsRow(pl.elCanvas, st.items || [], st.banner); }
    });
    player.setSteps(buildWAL(true), false);
    return player;
  };

  // ===========================================================================
  // 04-2: wal-log/two-phase
  // ===========================================================================
  DSL.LABS["wal-log/two-phase"] = function (mount, sublab) {
    function build2PC(crashAt) {
      var steps = [
        {
          line: 2, skelLine: 1,
          title: "阶段 1 (Prepare)：写入 Redo Log (xid=9001) 并标记为 PREPARE 状态",
          detail: "此时事务尚未真正提交，等着 Server 层写完 Binlog。",
          vars: { Redo: "PREPARE (xid=9001)", Binlog: "空" },
          state: {
            items: [
              { flipId: "r", label: "Redo: PREPARE", sub: "xid=9001", tone: "focus-amber" },
              { flipId: "b", label: "Binlog: 未写入", sub: "等待中", tone: "" }
            ],
            banner: "2PC 阶段 ①：Redo 进入 PREPARE"
          }
        }
      ];

      if (crashAt === "beforeBinlog") {
        steps.push({
          line: 3, skelLine: 1, isBug: true,
          title: "⚡ Binlog 尚未落盘前断电！重启仲裁：Redo 是 PREPARE 且 Binlog 缺失 → 自动回滚！",
          detail: "从库也没收到 Binlog，主库也回滚掉——主从数据 100% 保持一致！",
          vars: { 仲裁结果: "ROLLBACK", 主从一致性: "一致 ✓" },
          telemetry: { alert: true, text: "⚡ Binlog 缺失，Redo PREPARE 事务安全回滚" },
          state: {
            items: [
              { flipId: "r", label: "Redo: 回滚丢弃", sub: "无 Binlog", tone: "focus-rose" },
              { flipId: "b", label: "Binlog: 缺失", sub: "从库无记录", tone: "focus-lav" }
            ],
            banner: "仲裁结果：Binlog 未写完 → 主库自动回滚，主从一致！"
          }
        });
        return steps;
      }

      steps.push({
        line: 4, skelLine: 1,
        title: "阶段 2 (Binlog)：Server 层写入完整 Binlog (xid=9001) 并 fsync 落盘",
        detail: "此刻哪怕断电，重启看到 Redo PREPARE + Binlog 完整，也会自动补提交！",
        vars: { Redo: "PREPARE", Binlog: "已落盘 (xid=9001)" },
        state: {
          items: [
            { flipId: "r", label: "Redo: PREPARE", sub: "xid=9001", tone: "focus-amber" },
            { flipId: "b", label: "Binlog: 已落盘 ✓", sub: "xid=9001", tone: "focus-lime" }
          ],
          banner: "2PC 阶段 ②：Binlog 完整落盘"
        }
      });

      steps.push({
        line: 6, skelLine: 1,
        title: "阶段 3 (Commit)：把 Redo Log 标记改写为 COMMIT，两份日志完美对齐！",
        detail: "主库崩溃恢复与从库 Binlog 同步再也不会发生撕裂。",
        vars: { Redo: "COMMIT ✓", Binlog: "COMMIT ✓" },
        state: {
          items: [
            { flipId: "r", label: "Redo: COMMIT ✓", sub: "xid=9001", tone: "focus-lime" },
            { flipId: "b", label: "Binlog: COMMIT ✓", sub: "xid=9001", tone: "focus-lime" }
          ],
          banner: "✓ 两阶段提交完成：Redo 与 Binlog 状态严丝合缝"
        }
      });
      return steps;
    }

    var player = new DSL.Player({
      sublab: sublab, mount: mount,
      setupToolbar: function (bar, pl) {
        bar.innerHTML =
          '<button type="button" class="case-pill active" data-pc="ok">完整 2PC 提交三步</button>' +
          '<button type="button" class="case-pill bug-btn" data-pc="before">⚡ Binlog 落盘前崩溃仲裁</button>';
        bar.querySelectorAll("[data-pc]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            bar.querySelectorAll("[data-pc]").forEach(function (b) { b.classList.toggle("active", b === btn); });
            pl.setSteps(build2PC(btn.getAttribute("data-pc") === "before" ? "beforeBinlog" : "ok"), true);
          });
        });
      },
      renderCanvas: function (st, step, pl) { renderChipsRow(pl.elCanvas, st.items || [], st.banner); }
    });
    player.setSteps(build2PC("ok"), false);
    return player;
  };
})(window);
