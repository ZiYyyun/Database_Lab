/* ═══════════════════════════════════════════════════════════════
   MySQL 实验室 — Labs Module B (批量改 / 查 / 排序分页 / 批量增删改)
   ═══════════════════════════════════════════════════════════════ */
(function (global) {
  "use strict";
  var DSL = global.DSL;
  var SqlUI = DSL.SqlUI;

  var BASE = [
    { id: 1, name: "张伟", age: 21, score: 88 },
    { id: 2, name: "李敏", age: 22, score: 76 },
    { id: 3, name: "张琳", age: 20, score: 92 },
    { id: 4, name: "赵雷", age: 23, score: 54 }
  ];
  var COLS = [
    { key: "id", label: "id" },
    { key: "name", label: "name" },
    { key: "age", label: "age" },
    { key: "score", label: "score" }
  ];

  /* ═══════════════════════════════════════════════════════════════
     LAB 3-2: 批量修改 (update/batch)
     ═══════════════════════════════════════════════════════════════ */
  DSL.LABS["update/batch"] = function (mount, sublab) {
    var player = new DSL.Player({
      sublab: sublab, mount: mount,
      setupToolbar: function (bar, pl) {
        bar.appendChild(SqlUI.btn("统一加 5 分 (IN)", "run", function () { pl.setSteps(build("in"), true); }));
        bar.appendChild(SqlUI.btn("各改不同分 (CASE WHEN)", "", function () { pl.setSteps(build("case"), true); }));
      },
      renderCanvas: function (st, step, pl) {
        pl.elCanvas.innerHTML = '<div class="sql-stage">' +
          SqlUI.table({ title: "users", tag: st.tag, tagKind: "ok", wrapClass: "is-result", cols: COLS, rows: st.rows }) +
          SqlUI.cli(st.sql, st.msg, "ok") + "</div>";
      }
    });
    function build(mode) {
      if (mode === "case") {
        return [{
          line: 7, skelLine: 3, title: "CASE WHEN 批量给不同 id 改不同值", detail: "id=1 改为 99，id=4 改为 70，一条 SQL 同时完成！",
          vars: { affected: 2 },
          state: {
            tag: "更新 2 行",
            rows: BASE.map(function (r) {
              if (r.id === 1) return { cls: "row-match", cells: { id: 1, name: "张伟", age: 21, score: "88 → 99" }, cellCls: { score: "cell-mod" } };
              if (r.id === 4) return { cls: "row-match", cells: { id: 4, name: "赵雷", age: 23, score: "54 → 70" }, cellCls: { score: "cell-mod" } };
              return { cells: r };
            }),
            sql: "UPDATE users SET score = CASE id WHEN 1 THEN 99 WHEN 4 THEN 70 END WHERE id IN (1, 4);",
            msg: "Query OK, 2 rows affected"
          }
        }];
      }
      return [{
        line: 4, skelLine: 3, title: "WHERE id IN (2, 3) 批量统一加 5 分", detail: "李敏 76→81，张琳 92→97。",
        vars: { affected: 2 },
        state: {
          tag: "更新 2 行",
          rows: BASE.map(function (r) {
            if (r.id === 2 || r.id === 3) return { cls: "row-match", cells: { id: r.id, name: r.name, age: r.age, score: r.score + " → " + (r.score + 5) }, cellCls: { score: "cell-mod" } };
            return { cells: r };
          }),
          sql: "UPDATE users SET score = score + 5 WHERE id IN (2, 3);",
          msg: "Query OK, 2 rows affected"
        }
      }];
    }
    player.setSteps(build("in"));
    return player;
  };

  /* ═══════════════════════════════════════════════════════════════
     LAB 4-1: 条件查询 (select/where)
     ═══════════════════════════════════════════════════════════════ */
  DSL.LABS["select/where"] = function (mount, sublab) {
    var player = new DSL.Player({
      sublab: sublab, mount: mount,
      setupToolbar: function (bar, pl) {
        bar.appendChild(SqlUI.btn("score>=80 AND 姓张", "run", function () { pl.setSteps(build("zhang"), true); }));
        bar.appendChild(SqlUI.btn("score >= 70", "", function () { pl.setSteps(build("70"), true); }));
      },
      renderCanvas: function (st, step, pl) {
        pl.elCanvas.innerHTML = '<div class="sql-stage">' +
          SqlUI.table({ title: "users", tag: st.tag, tagKind: "ok", wrapClass: "is-result", cols: st.cols || COLS, rows: st.rows }) +
          SqlUI.cli(st.sql, st.msg, "ok") + "</div>";
      }
    });
    function build(mode) {
      if (mode === "70") {
        return [{
          line: 3, skelLine: 3, title: "WHERE score >= 70 过滤掉赵雷", detail: "保留 3 行，排除 54 分的赵雷。",
          vars: { matched: 3 },
          state: {
            tag: "3 / 4 行",
            rows: BASE.map(function (r) {
              var ok = r.score >= 70;
              return { cls: ok ? "row-match" : "row-drop", cells: r, badge: { col: "score", kind: ok ? "ok" : "no", text: ok ? "保留" : "排除" } };
            }),
            sql: "SELECT id, name, score FROM users WHERE score >= 70;",
            msg: "3 rows in set"
          }
        }];
      }
      return [
        {
          line: 3, skelLine: 3, title: "1. WHERE score >= 80 筛选高分", detail: "张伟(88)、张琳(92) 保留；李敏(76)、赵雷(54) 剔除。",
          vars: { matched: 2 },
          state: {
            tag: "剩 2 / 4 行",
            rows: BASE.map(function (r) {
              var ok = r.score >= 80;
              return { cls: ok ? "row-match" : "row-drop", cells: r, badge: { col: "score", kind: ok ? "ok" : "no", text: ok ? "保留" : "排除" } };
            }),
            sql: "WHERE score >= 80",
            msg: "2 行通过条件 1"
          }
        },
        {
          line: 4, skelLine: 3, title: "2. AND name LIKE '张%' 输出最终 2 行", detail: "同时满足 ≥80 分且姓张，返回张伟和张琳。",
          vars: { rows: 2 },
          state: {
            tag: "2 rows in set",
            cols: [{ key: "id", label: "id" }, { key: "name", label: "name", cls: "col-idx" }, { key: "score", label: "score", cls: "col-idx" }],
            rows: BASE.filter(function (r) { return r.score >= 80; }).map(function (r) { return { cls: "row-match", cells: r }; }),
            sql: "SELECT id, name, score FROM users WHERE score >= 80 AND name LIKE '张%';",
            msg: "2 rows in set (0.00 sec)"
          }
        }
      ];
    }
    player.setSteps(build("zhang"));
    return player;
  };

  /* ═══════════════════════════════════════════════════════════════
     LAB 4-2: 排序分页 (select/order)
     ═══════════════════════════════════════════════════════════════ */
  DSL.LABS["select/order"] = function (mount, sublab) {
    var player = new DSL.Player({
      sublab: sublab, mount: mount,
      setupToolbar: function (bar, pl) {
        bar.appendChild(SqlUI.btn("DESC 取前 2 (TOP 2)", "run", function () { pl.setSteps(build(true, 2), true); }));
        bar.appendChild(SqlUI.btn("ASC 升序取前 2", "", function () { pl.setSteps(build(false, 2), true); }));
      },
      renderCanvas: function (st, step, pl) {
        pl.elCanvas.innerHTML = '<div class="sql-stage">' +
          SqlUI.table({ title: "users", tag: st.tag, tagKind: "ok", wrapClass: "is-result", cols: COLS, rows: st.rows }) +
          SqlUI.cli(st.sql, st.msg, "ok") + "</div>";
      }
    });
    function build(desc, lim) {
      var sorted = BASE.slice().sort(function (a, b) { return desc ? b.score - a.score : a.score - b.score; });
      var dir = desc ? "DESC" : "ASC";
      return [
        {
          line: 3, skelLine: 2, title: "1. ORDER BY score " + dir + " 重排行序", detail: desc ? "从高到低排好序。" : "从低到高排好序。",
          vars: { order: dir },
          state: { tag: "已排序 " + dir, rows: sorted.map(function (r, i) { return { cls: "row-scan", cells: r, badge: { col: "score", kind: "ok", text: "#" + (i + 1) } }; }), sql: "ORDER BY score " + dir, msg: "4 行已重新排列" }
        },
        {
          line: 4, skelLine: 2, title: "2. LIMIT " + lim + " 只取前 " + lim + " 行", detail: "高亮绿色的前 " + lim + " 行返回，其余截断。",
          vars: { limit: lim },
          state: {
            tag: "返回 " + lim + " 行",
            rows: sorted.map(function (r, i) {
              return { cls: i < lim ? "row-match" : "row-drop", cells: r, badge: { col: "score", kind: i < lim ? "ok" : "no", text: i < lim ? "输出" : "截断" } };
            }),
            sql: "SELECT id, name, score FROM users ORDER BY score " + dir + " LIMIT " + lim + ";",
            msg: lim + " rows in set (0.00 sec)"
          }
        }
      ];
    }
    player.setSteps(build(true, 2));
    return player;
  };

  /* ═══════════════════════════════════════════════════════════════
     LAB 5-1: 批量增删改综合 (batch/all)
     ═══════════════════════════════════════════════════════════════ */
  DSL.LABS["batch/all"] = function (mount, sublab) {
    var player = new DSL.Player({
      sublab: sublab, mount: mount,
      setupToolbar: function (bar, pl) {
        bar.appendChild(SqlUI.btn("▶ 连跑批量增 / 改 / 删", "run", function () { pl.setSteps(steps, true); }));
      },
      renderCanvas: function (st, step, pl) {
        pl.elCanvas.innerHTML = '<div class="sql-stage">' +
          SqlUI.table({ title: "users", tag: st.tag, tagKind: st.kind || "ok", wrapClass: st.wrap || "is-result", cols: COLS, rows: st.rows }) +
          SqlUI.cli(st.sql, st.msg, st.msgKind || "ok") + "</div>";
      }
    });
    var steps = [
      {
        line: 3, skelLine: 1, title: "1. 批量插入/冲突更新 (UPSERT)", detail: "id=2 已存在则更新分数 76→90；id=5 不存在则直接新增林可！",
        vars: { updated: 1, inserted: 1 },
        state: {
          tag: "UPSERT: 1改 1增",
          rows: [
            { cells: { id: 1, name: "张伟", age: 21, score: 88 } },
            { cls: "row-match", cells: { id: 2, name: "李敏", age: 22, score: "76 → 90" }, cellCls: { score: "cell-mod" }, badge: { col: "id", kind: "ok", text: "冲突改" } },
            { cells: { id: 3, name: "张琳", age: 20, score: 92 } },
            { cells: { id: 4, name: "赵雷", age: 23, score: 54 } },
            { cls: "row-new", cells: { id: 5, name: "林可", age: 21, score: 88 }, badge: { col: "id", kind: "new", text: "+NEW" } }
          ],
          sql: "INSERT INTO users (id,name,score) VALUES (2,'李敏',90),(5,'林可',88) ON DUPLICATE KEY UPDATE score=VALUES(score);",
          msg: "Query OK, 3 rows affected (1 插入, 1 更新)"
        }
      },
      {
        line: 5, skelLine: 1, title: "2. 批量修改 WHERE id IN (1, 3)", detail: "张伟 88→93，张琳 92→97。",
        vars: { affected: 2 },
        state: {
          tag: "批量 +5 分",
          rows: [
            { cls: "row-match", cells: { id: 1, name: "张伟", age: 21, score: "88 → 93" }, cellCls: { score: "cell-mod" } },
            { cells: { id: 2, name: "李敏", age: 22, score: 90 } },
            { cls: "row-match", cells: { id: 3, name: "张琳", age: 20, score: "92 → 97" }, cellCls: { score: "cell-mod" } },
            { cells: { id: 4, name: "赵雷", age: 23, score: 54 } },
            { cells: { id: 5, name: "林可", age: 21, score: 88 } }
          ],
          sql: "UPDATE users SET score = score + 5 WHERE id IN (1, 3);",
          msg: "Query OK, 2 rows affected"
        }
      },
      {
        line: 7, skelLine: 1, title: "3. 批量删除 WHERE score < 60", detail: "剔除不及格的赵雷(54 分)，保留其余 4 人！",
        vars: { remaining: 4 },
        state: {
          tag: "删除 1 行 · 剩 4 行", kind: "bad", wrap: "is-danger", msgKind: "err",
          rows: [
            { cells: { id: 1, name: "张伟", age: 21, score: 93 } },
            { cells: { id: 2, name: "李敏", age: 22, score: 90 } },
            { cells: { id: 3, name: "张琳", age: 20, score: 97 } },
            { cls: "row-drop", cells: { id: 4, name: "赵雷", age: 23, score: 54 }, badge: { col: "name", kind: "no", text: "已删" } },
            { cells: { id: 5, name: "林可", age: 21, score: 88 } }
          ],
          sql: "DELETE FROM users WHERE score < 60;",
          msg: "Query OK, 1 row affected"
        }
      }
    ];
    player.setSteps(steps);
    return player;
  };
})(window);
