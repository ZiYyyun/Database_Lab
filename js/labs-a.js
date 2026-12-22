/* ═══════════════════════════════════════════════════════════════
   MySQL 实验室 — Labs Module A (Homepage 关键字动画 + 增/删/改)
   ═══════════════════════════════════════════════════════════════ */
(function (global) {
  "use strict";
  var DSL = global.DSL;
  var esc = DSL.esc;

  var BASE = [
    { id: 1, name: "张伟", age: 21, score: 88 },
    { id: 2, name: "李敏", age: 22, score: 76 },
    { id: 3, name: "张琳", age: 20, score: 92 },
    { id: 4, name: "赵雷", age: 23, score: 54 }
  ];

  var SqlUI = DSL.SqlUI = {
    btn: function (label, cls, onClick) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = cls === "bug" ? "case-pill bug-btn" : (cls === "run" ? "run-custom-btn" : "case-pill");
      b.textContent = label;
      b.addEventListener("click", function () { if (onClick) onClick(b); });
      return b;
    },
    table: function (opts) {
      var ths = opts.cols.map(function (c) {
        return '<th class="' + (c.cls || "") + '">' + esc(c.label) + "</th>";
      }).join("");
      var trs = (opts.rows && opts.rows.length) ? opts.rows.map(function (r, idx) {
        var tds = opts.cols.map(function (c) {
          var v = r.cells[c.key];
          var cls = (r.cellCls && r.cellCls[c.key]) || "";
          var badge = (r.badge && r.badge.col === c.key) ? ' <span class="sql-row-badge ' + (r.badge.kind || "") + '">' + esc(r.badge.text) + "</span>" : "";
          return '<td class="' + cls + '">' + esc(v) + badge + "</td>";
        }).join("");
        return '<tr class="' + (r.cls || "") + '" style="animation-delay:' + (idx * 40) + 'ms">' + tds + "</tr>";
      }).join("") : '<tr><td colspan="' + opts.cols.length + '" style="text-align:center;color:var(--text-muted);padding:12px;">(Empty set)</td></tr>';
      return '<div class="sql-table-wrap ' + (opts.wrapClass || "") + '">' +
        '<div class="sql-table-cap"><span>📋 ' + esc(opts.title || "users") + "</span>" +
        (opts.tag ? '<span class="sql-cap-tag ' + (opts.tagKind || "") + '">' + esc(opts.tag) + "</span>" : "") + "</div>" +
        '<table class="sql-table"><thead><tr>' + ths + "</tr></thead><tbody>" + trs + "</tbody></table></div>";
    },
    cli: function (sql, msg, kind) {
      var cls = kind === "err" ? "cli-err" : (kind === "ok" ? "cli-ok" : "cli-dim");
      return '<div class="sql-cli-box"><span class="cli-prompt">mysql&gt; </span>' + esc(sql) +
        "\n<span class=\"" + cls + "\">" + esc(msg) + "</span></div>";
    }
  };

  var COLS = [
    { key: "id", label: "id" },
    { key: "name", label: "name" },
    { key: "age", label: "age" },
    { key: "score", label: "score" }
  ];

  /* ═══════════════════════════════════════════════════════════════
     HOMEPAGE: MySQL 关键字实时动画总览 (home/keywords)
     ═══════════════════════════════════════════════════════════════ */
  var KEYWORDS = [
    {
      kw: "INSERT", zh: "新增", cat: "k-ins",
      desc: "往表里插入新记录",
      sql: "INSERT INTO users (id, name, age, score) VALUES (5, '林可', 21, 91);",
      msg: "Query OK, 1 row affected  (末尾新增 id=5 林可)",
      kind: "ok", tag: "+1 行", tagKind: "ok",
      rows: BASE.map(function (r) { return { cells: r }; }).concat([
        { cls: "row-new", cells: { id: 5, name: "林可", age: 21, score: 91 }, badge: { col: "name", kind: "new", text: "+NEW" } }
      ])
    },
    {
      kw: "INTO", zh: "目标表", cat: "k-ins",
      desc: "指定要把数据插进哪张表",
      sql: "INSERT INTO users VALUES (...);",
      msg: "指向目标表 users",
      kind: "ok", tag: "锁定 users 表", tagKind: "ok",
      rows: BASE.map(function (r) { return { cls: "row-scan", cells: r }; })
    },
    {
      kw: "VALUES", zh: "填入值", cat: "k-ins",
      desc: "写出每一列对应的新值（逗号多组=批量插入）",
      sql: "INSERT INTO users VALUES (5,'林可',21,91), (6,'周宁',22,85);",
      msg: "Query OK, 2 rows affected  (一次插入 2 行)",
      kind: "ok", tag: "批量 +2 行", tagKind: "ok",
      rows: BASE.map(function (r) { return { cells: r }; }).concat([
        { cls: "row-new", cells: { id: 5, name: "林可", age: 21, score: 91 }, badge: { col: "id", kind: "new", text: "组1" } },
        { cls: "row-new", cells: { id: 6, name: "周宁", age: 22, score: 85 }, badge: { col: "id", kind: "new", text: "组2" } }
      ])
    },
    {
      kw: "DELETE", zh: "删除", cat: "k-del",
      desc: "从表里删掉符合条件的行",
      sql: "DELETE FROM users WHERE id = 4;",
      msg: "Query OK, 1 row affected  (赵雷已被删除)",
      kind: "err", tag: "-1 行", tagKind: "bad", wrapClass: "is-danger",
      rows: BASE.map(function (r) {
        return r.id === 4 ? { cls: "row-drop", cells: r, badge: { col: "name", kind: "no", text: "已删" } } : { cells: r };
      })
    },
    {
      kw: "TRUNCATE", zh: "清空表", cat: "k-del",
      desc: "一键清空整张表数据并重置自增 ID",
      sql: "TRUNCATE TABLE users;",
      msg: "Query OK, 0 rows affected  (整表瞬间清空)",
      kind: "err", tag: "全表清空", tagKind: "bad", wrapClass: "is-danger",
      rows: []
    },
    {
      kw: "UPDATE", zh: "修改", cat: "k-upd",
      desc: "修改表中已有的记录",
      sql: "UPDATE users SET score = 95 WHERE id = 2;",
      msg: "Query OK, 1 row affected  (李敏 76 → 95)",
      kind: "ok", tag: "更新 1 行", tagKind: "ok",
      rows: BASE.map(function (r) {
        return r.id === 2
          ? { cls: "row-match", cells: { id: 2, name: "李敏", age: 22, score: "76 → 95" }, cellCls: { score: "cell-mod" } }
          : { cells: r };
      })
    },
    {
      kw: "SET", zh: "新值", cat: "k-upd",
      desc: "给指定列赋新值（多列用逗号隔开）",
      sql: "UPDATE users SET age = 23, score = 95 WHERE id = 2;",
      msg: "SET 决定把哪些列改成什么值",
      kind: "ok", tag: "修改 age, score", tagKind: "ok",
      rows: BASE.map(function (r) {
        return r.id === 2
          ? { cls: "row-match", cells: { id: 2, name: "李敏", age: "22 → 23", score: "76 → 95" }, cellCls: { age: "cell-mod", score: "cell-mod" } }
          : { cells: r };
      })
    },
    {
      kw: "SELECT", zh: "查询", cat: "k-sel",
      desc: "挑出想看的列（* 代表全部列）",
      sql: "SELECT name, score FROM users;",
      msg: "4 rows in set  (只返回 name 和 score 两列)",
      kind: "ok", tag: "选 2 列", tagKind: "ok",
      cols: [{ key: "name", label: "name", cls: "col-idx" }, { key: "score", label: "score", cls: "col-idx" }],
      rows: BASE.map(function (r) { return { cls: "row-match", cells: { name: r.name, score: r.score } }; })
    },
    {
      kw: "FROM", zh: "来源表", cat: "k-sel",
      desc: "指明从哪张表里读数据或删数据",
      sql: "SELECT * FROM users;",
      msg: "读入 users 表的全部 4 行",
      kind: "dim", tag: "users · 4 行",
      rows: BASE.map(function (r) { return { cls: "row-scan", cells: r }; })
    },
    {
      kw: "WHERE", zh: "筛选条件", cat: "k-sel",
      desc: "只留下满足条件的行（删/改/查通用！）",
      sql: "SELECT * FROM users WHERE score >= 80;",
      msg: "保留 2 行 (张伟, 张琳)，过滤 2 行",
      kind: "ok", tag: "保留 2 / 4", tagKind: "ok",
      rows: BASE.map(function (r) {
        var ok = r.score >= 80;
        return { cls: ok ? "row-match" : "row-drop", cells: r, badge: { col: "score", kind: ok ? "ok" : "no", text: ok ? "保留" : "排除" } };
      })
    },
    {
      kw: "IN", zh: "多选匹配", cat: "k-sel",
      desc: "一次匹配括号里的多个值（批量操作神器）",
      sql: "SELECT * FROM users WHERE id IN (1, 3);",
      msg: "同时命中 id=1 和 id=3",
      kind: "ok", tag: "命中 2 行", tagKind: "ok",
      rows: BASE.map(function (r) {
        var ok = r.id === 1 || r.id === 3;
        return { cls: ok ? "row-match" : "row-drop", cells: r, badge: { col: "id", kind: ok ? "ok" : "no", text: ok ? "命中" : "—" } };
      })
    },
    {
      kw: "LIKE", zh: "模糊匹配", cat: "k-sel",
      desc: "按文字模板查找（% 代表任意个字符）",
      sql: "SELECT * FROM users WHERE name LIKE '张%';",
      msg: "找到所有姓「张」的同学 (2 行)",
      kind: "ok", tag: "姓张 · 2 行", tagKind: "ok",
      rows: BASE.map(function (r) {
        var ok = r.name.indexOf("张") === 0;
        return { cls: ok ? "row-match" : "row-drop", cells: r, badge: { col: "name", kind: ok ? "ok" : "no", text: ok ? "张%" : "—" } };
      })
    },
    {
      kw: "ORDER BY", zh: "排序", cat: "k-sel",
      desc: "按某列重新排列（ASC 升序 / DESC 降序）",
      sql: "SELECT * FROM users ORDER BY score DESC;",
      msg: "已按 score 从高到低排好序",
      kind: "ok", tag: "降序 DESC", tagKind: "ok",
      rows: BASE.slice().sort(function (a, b) { return b.score - a.score; }).map(function (r, i) {
        return { cls: "row-scan", cells: r, badge: { col: "score", kind: "ok", text: "#" + (i + 1) } };
      })
    },
    {
      kw: "LIMIT", zh: "截取条数", cat: "k-sel",
      desc: "限制只返回几行（常用于 TOP N 和分页）",
      sql: "SELECT * FROM users ORDER BY score DESC LIMIT 2;",
      msg: "只取前 2 名 (张琳 92, 张伟 88)",
      kind: "ok", tag: "仅取 2 行", tagKind: "ok",
      rows: BASE.slice().sort(function (a, b) { return b.score - a.score; }).map(function (r, i) {
        return { cls: i < 2 ? "row-match" : "row-drop", cells: r, badge: { col: "score", kind: i < 2 ? "ok" : "no", text: i < 2 ? "输出" : "截断" } };
      })
    }
  ];

  DSL.renderKeywordHome = function (mount) {
    var idx = 0;
    var timer = null;

    mount.innerHTML =
      '<div class="kw-home stage-enter">' +
        '<section class="kw-hero">' +
          '<div>' +
            '<h1>MySQL 增删改查 · 关键字动画</h1>' +
            '<p>点任意关键字，下面表格马上演示它干了什么。</p>' +
          '</div>' +
          '<div style="display:flex;gap:8px;align-items:center;">' +
            '<button type="button" class="run-custom-btn" id="kw-auto-btn">⏸ 暂停轮播</button>' +
            '<button type="button" class="case-pill" id="kw-next-btn">下一个 →</button>' +
          '</div>' +
        '</section>' +
        '<div class="kw-chip-wall" id="kw-wall"></div>' +
        '<div class="kw-stage-card" id="kw-stage"></div>' +
        '<div class="kw-quick-grid">' +
          '<a class="kw-quick-card" href="#insert/single"><strong>01 · 增</strong><span>INSERT INTO / VALUES</span></a>' +
          '<a class="kw-quick-card" href="#delete/single"><strong>02 · 删</strong><span>DELETE / TRUNCATE</span></a>' +
          '<a class="kw-quick-card" href="#update/single"><strong>03 · 改</strong><span>UPDATE / SET</span></a>' +
          '<a class="kw-quick-card" href="#select/where"><strong>04 · 查</strong><span>SELECT / WHERE / LIMIT</span></a>' +
          '<a class="kw-quick-card" href="#batch/all"><strong>05 · 批量</strong><span>IN / CASE / UPSERT</span></a>' +
        '</div>' +
      '</div>';

    var wall = mount.querySelector("#kw-wall");
    var stage = mount.querySelector("#kw-stage");
    var autoBtn = mount.querySelector("#kw-auto-btn");
    var nextBtn = mount.querySelector("#kw-next-btn");

    wall.innerHTML = KEYWORDS.map(function (k, i) {
      return '<button type="button" class="kw-chip ' + k.cat + '" data-ki="' + i + '">' +
        "<span>" + esc(k.kw) + '</span><span class="kw-zh">' + esc(k.zh) + "</span></button>";
    }).join("");

    function show(i) {
      idx = (i + KEYWORDS.length) % KEYWORDS.length;
      var item = KEYWORDS[idx];
      wall.querySelectorAll(".kw-chip").forEach(function (b, bi) {
        b.classList.toggle("active", bi === idx);
      });
      stage.innerHTML =
        '<div class="kw-explain-bar">' +
          '<span class="kw-explain-word">' + esc(item.kw) + "</span>" +
          '<span class="kw-explain-zh">' + esc(item.zh) + " — " + esc(item.desc) + "</span>" +
          '<span class="mono" style="font-size:11px;color:var(--text-muted);">' + (idx + 1) + " / " + KEYWORDS.length + "</span>" +
        "</div>" +
        SqlUI.table({
          title: "users",
          tag: item.tag,
          tagKind: item.tagKind,
          wrapClass: item.wrapClass || "is-result",
          cols: item.cols || COLS,
          rows: item.rows
        }) +
        SqlUI.cli(item.sql, item.msg, item.kind);
    }

    function stop() {
      if (timer) { clearInterval(timer); timer = null; }
      if (autoBtn) autoBtn.textContent = "▶ 自动演示";
    }

    function start() {
      stop();
      if (autoBtn) autoBtn.textContent = "⏸ 暂停轮播";
      timer = setInterval(function () {
        if (!document.getElementById("kw-wall")) { stop(); return; }
        show(idx + 1);
      }, 2400);
    }

    wall.querySelectorAll(".kw-chip").forEach(function (b) {
      b.addEventListener("click", function () {
        stop();
        show(Number(b.getAttribute("data-ki")));
        DSL.Audio.pop();
        DSL.emit("topAction", {
          tag: KEYWORDS[idx].kw + " · " + KEYWORDS[idx].zh,
          mood: KEYWORDS[idx].kind === "err" ? "warn" : "eureka",
          html: "<strong>" + esc(KEYWORDS[idx].kw) + "</strong>：" + esc(KEYWORDS[idx].desc)
        });
      });
    });

    autoBtn.addEventListener("click", function () { if (timer) stop(); else start(); });
    nextBtn.addEventListener("click", function () { stop(); show(idx + 1); DSL.Audio.pop(); });

    show(0);
    start();
    return { destroy: stop };
  };

  /* ═══════════════════════════════════════════════════════════════
     LAB 1-1: 单行插入 (insert/single)
     ═══════════════════════════════════════════════════════════════ */
  DSL.LABS["insert/single"] = function (mount, sublab) {
    var player = new DSL.Player({
      sublab: sublab, mount: mount,
      setupToolbar: function (bar, pl) {
        bar.appendChild(SqlUI.btn("▶ 演示单行插入", "run", function () { pl.setSteps(steps, true); }));
      },
      renderCanvas: function (st, step, pl) {
        pl.elCanvas.innerHTML = '<div class="sql-stage">' +
          SqlUI.table({ title: "users", tag: st.tag, tagKind: st.ok ? "ok" : "", wrapClass: st.ok ? "is-result" : "", cols: COLS, rows: st.rows }) +
          SqlUI.cli(st.sql, st.msg, st.ok ? "ok" : "dim") + "</div>";
      }
    });
    var steps = [
      {
        line: 1, skelLine: 1, title: "1. INSERT INTO users 指定表与列", detail: "准备好要插入的新行字段顺序：id, name, age, score。",
        vars: { rows: 4 },
        state: { tag: "4 行", rows: BASE.map(function (r) { return { cells: r }; }), sql: "INSERT INTO users (id, name, age, score)", msg: "等待 VALUES 数据..." }
      },
      {
        line: 2, skelLine: 1, title: "2. VALUES 追加新行 id=5 林可", detail: "新记录直接出现在表末尾，共 5 行。",
        vars: { rows: 5, affected: 1 },
        state: { ok: true, tag: "5 行 (+1)", rows: BASE.map(function (r) { return { cells: r }; }).concat([{ cls: "row-new", cells: { id: 5, name: "林可", age: 21, score: 91 }, badge: { col: "name", kind: "new", text: "+NEW" } }]), sql: "INSERT INTO users (id, name, age, score) VALUES (5, '林可', 21, 91);", msg: "Query OK, 1 row affected" }
      }
    ];
    player.setSteps(steps);
    return player;
  };

  /* ═══════════════════════════════════════════════════════════════
     LAB 1-2: 批量插入 (insert/batch)
     ═══════════════════════════════════════════════════════════════ */
  DSL.LABS["insert/batch"] = function (mount, sublab) {
    var player = new DSL.Player({
      sublab: sublab, mount: mount,
      setupToolbar: function (bar, pl) {
        bar.appendChild(SqlUI.btn("▶ 一次批量插入 3 行", "run", function () { pl.setSteps(steps, true); }));
      },
      renderCanvas: function (st, step, pl) {
        pl.elCanvas.innerHTML = '<div class="sql-stage">' +
          SqlUI.table({ title: "users", tag: st.tag, tagKind: st.ok ? "ok" : "", wrapClass: st.ok ? "is-result" : "", cols: COLS, rows: st.rows }) +
          SqlUI.cli(st.sql, st.msg, st.ok ? "ok" : "dim") + "</div>";
      }
    });
    var steps = [
      {
        line: 1, skelLine: 1, title: "1. 准备批量插入 3 组 VALUES", detail: "一条 SQL 用逗号连接多组括号。",
        vars: { batch: 3 },
        state: { tag: "原 4 行", rows: BASE.map(function (r) { return { cells: r }; }), sql: "INSERT INTO users (id, name, age, score) VALUES (...), (...), (...);", msg: "准备一次写入 3 行" }
      },
      {
        line: 5, skelLine: 2, title: "2. 一次性追加 3 行 (id=5, 6, 7)", detail: "只用 1 次执行就把 3 位新同学全部写入。",
        vars: { rows: 7, affected: 3 },
        state: {
          ok: true, tag: "7 行 (+3)",
          rows: BASE.map(function (r) { return { cells: r }; }).concat([
            { cls: "row-new", cells: { id: 5, name: "林可", age: 21, score: 91 }, badge: { col: "id", kind: "new", text: "+1" } },
            { cls: "row-new", cells: { id: 6, name: "周宁", age: 22, score: 85 }, badge: { col: "id", kind: "new", text: "+2" } },
            { cls: "row-new", cells: { id: 7, name: "吴迪", age: 20, score: 78 }, badge: { col: "id", kind: "new", text: "+3" } }
          ]),
          sql: "INSERT INTO users VALUES (5,'林可',21,91), (6,'周宁',22,85), (7,'吴迪',20,78);",
          msg: "Query OK, 3 rows affected"
        }
      }
    ];
    player.setSteps(steps);
    return player;
  };

  /* ═══════════════════════════════════════════════════════════════
     LAB 2-1: 条件删除 (delete/single)
     ═══════════════════════════════════════════════════════════════ */
  DSL.LABS["delete/single"] = function (mount, sublab) {
    var player = new DSL.Player({
      sublab: sublab, mount: mount,
      setupToolbar: function (bar, pl) {
        bar.appendChild(SqlUI.btn("▶ 精准删除 id=4", "run", function () { pl.setSteps(steps, true); }));
      },
      renderCanvas: function (st, step, pl) {
        pl.elCanvas.innerHTML = '<div class="sql-stage">' +
          SqlUI.table({ title: "users", tag: st.tag, tagKind: st.ok ? "ok" : "", wrapClass: st.danger ? "is-danger" : "", cols: COLS, rows: st.rows }) +
          SqlUI.cli(st.sql, st.msg, st.danger ? "err" : "dim") + "</div>";
      }
    });
    var steps = [
      {
        line: 2, skelLine: 2, title: "1. WHERE id = 4 锁定赵雷", detail: "先定位目标行，确认不会误伤 id=1,2,3。",
        vars: { match: "id=4" },
        state: { danger: true, tag: "锁定 1 行", rows: BASE.map(function (r) { return r.id === 4 ? { cls: "row-danger", cells: r, badge: { col: "name", kind: "no", text: "待删" } } : { cells: r }; }), sql: "DELETE FROM users WHERE id = 4;", msg: "命中 1 行 (赵雷)" }
      },
      {
        line: 1, skelLine: 2, title: "2. 执行删除，剩下 3 行", detail: "id=4 移除，其他 3 行完好无损。",
        vars: { remaining: 3, affected: 1 },
        state: { ok: true, tag: "剩 3 行 (-1)", rows: BASE.filter(function (r) { return r.id !== 4; }).map(function (r) { return { cells: r }; }), sql: "DELETE FROM users WHERE id = 4;", msg: "Query OK, 1 row affected" }
      }
    ];
    player.setSteps(steps);
    return player;
  };

  /* ═══════════════════════════════════════════════════════════════
     LAB 2-2: 批量删除 / 清空 (delete/batch)
     ═══════════════════════════════════════════════════════════════ */
  DSL.LABS["delete/batch"] = function (mount, sublab) {
    var player = new DSL.Player({
      sublab: sublab, mount: mount,
      setupToolbar: function (bar, pl) {
        bar.appendChild(SqlUI.btn("✓ WHERE id IN (2, 4)", "run", function () { pl.setSteps(build("in"), true); }));
        bar.appendChild(SqlUI.btn("💥 漏写 WHERE (全表清空)", "bug", function () { pl.setSteps(build("all"), true); }));
      },
      renderCanvas: function (st, step, pl) {
        pl.elCanvas.innerHTML = '<div class="sql-stage">' +
          SqlUI.table({ title: "users", tag: st.tag, tagKind: step.isBug ? "bad" : "ok", wrapClass: step.isBug ? "is-danger" : "is-result", cols: COLS, rows: st.rows }) +
          SqlUI.cli(st.sql, st.msg, step.isBug ? "err" : "ok") + "</div>";
      }
    });
    function build(mode) {
      if (mode === "all") {
        return [{
          line: 4, isBug: true, skelLine: 1, title: "💥 漏写 WHERE：整张表被清空！", detail: "DELETE FROM users; 或 TRUNCATE TABLE users; 会删光全部 4 行。",
          vars: { affected: 4 },
          state: { tag: "0 行 (已清空!)", rows: [], sql: "DELETE FROM users;  -- 忘了写 WHERE!", msg: "Query OK, 4 rows affected! 整表空了!" }
        }];
      }
      return [{
        line: 2, skelLine: 2, title: "WHERE id IN (2, 4) 一次批量删除 2 行", detail: "李敏(2) 和赵雷(4) 被划线移除，保留张伟(1) 和张琳(3)。",
        vars: { affected: 2, remaining: 2 },
        state: {
          tag: "批量删 2 行",
          rows: BASE.map(function (r) {
            return (r.id === 2 || r.id === 4)
              ? { cls: "row-drop", cells: r, badge: { col: "name", kind: "no", text: "已删" } }
              : { cls: "row-match", cells: r };
          }),
          sql: "DELETE FROM users WHERE id IN (2, 4);",
          msg: "Query OK, 2 rows affected"
        }
      }];
    }
    player.setSteps(build("in"));
    return player;
  };

  /* ═══════════════════════════════════════════════════════════════
     LAB 3-1: 单行修改 (update/single)
     ═══════════════════════════════════════════════════════════════ */
  DSL.LABS["update/single"] = function (mount, sublab) {
    var player = new DSL.Player({
      sublab: sublab, mount: mount,
      setupToolbar: function (bar, pl) {
        bar.appendChild(SqlUI.btn("▶ 修改 id=2 的 score", "run", function () { pl.setSteps(steps, true); }));
      },
      renderCanvas: function (st, step, pl) {
        pl.elCanvas.innerHTML = '<div class="sql-stage">' +
          SqlUI.table({ title: "users", tag: st.tag, tagKind: "ok", wrapClass: "is-result", cols: COLS, rows: st.rows }) +
          SqlUI.cli(st.sql, st.msg, "ok") + "</div>";
      }
    });
    var steps = [
      {
        line: 3, skelLine: 2, title: "1. WHERE id = 2 锁定李敏", detail: "只准备修改这一行，其余 3 行不动。",
        vars: { target: "id=2" },
        state: { tag: "锁定 1 行", rows: BASE.map(function (r) { return r.id === 2 ? { cls: "row-scan", cells: r } : { cells: r }; }), sql: "UPDATE users SET score = 95 WHERE id = 2;", msg: "定位到 id=2 李敏 (当前 score=76)" }
      },
      {
        line: 2, skelLine: 2, title: "2. SET score = 95 完成改写", detail: "李敏的成绩从 76 变成 95。",
        vars: { old: 76, now: 95 },
        state: {
          tag: "更新 1 行",
          rows: BASE.map(function (r) { return r.id === 2 ? { cls: "row-match", cells: { id: 2, name: "李敏", age: 22, score: "76 → 95" }, cellCls: { score: "cell-mod" } } : { cells: r }; }),
          sql: "UPDATE users SET score = 95 WHERE id = 2;",
          msg: "Query OK, 1 row affected (Changed: 1)"
        }
      }
    ];
    player.setSteps(steps);
    return player;
  };
})(window);
