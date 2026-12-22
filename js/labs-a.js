/* ═══════════════════════════════════════════════════════════════
   MySQL 语句实战实验室 — Labs Module A (Ch 01 - 04)
   Real Relational Tables + Row/Bucket/JOIN Step Animations
   ═══════════════════════════════════════════════════════════════ */
(function (global) {
  "use strict";
  var DSL = global.DSL;
  var esc = DSL.esc;

  // Shared MySQL Table UI Renderer (also used by labs-b.js)
  var SqlUI = DSL.SqlUI = {
    btn: function (label, cls, onClick) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = cls === "bug" ? "case-pill bug-btn" : (cls === "run" ? "run-custom-btn" : "case-pill");
      b.textContent = label;
      b.addEventListener("click", function () { if (onClick) onClick(b); });
      return b;
    },
    pipeline: function (steps, activeIdx) {
      return '<div class="sql-pipeline-bar">' + steps.map(function (s, i) {
        var cls = i < activeIdx ? "done" : (i === activeIdx ? "active" : "");
        return '<span class="sql-pipe-pill ' + cls + '">' + esc(s) + '</span>' + (i < steps.length - 1 ? '<span style="color:var(--text-muted)">→</span>' : "");
      }).join("") + '</div>';
    },
    table: function (opts) {
      // opts: { title, tag, tagKind, wrapClass, cols:[{key,label,type,cls}], rows:[{cls,cells:{},badges:{}}], emptyMsg }
      var ths = opts.cols.map(function (c) {
        return '<th class="' + (c.cls || "") + '">' + esc(c.label) + (c.type ? '<span class="col-type">' + esc(c.type) + '</span>' : "") + '</th>';
      }).join("");
      var trs = (opts.rows && opts.rows.length) ? opts.rows.map(function (r) {
        var tds = opts.cols.map(function (c) {
          var v = r.cells ? r.cells[c.key] : r[c.key];
          var isNull = v === null || v === undefined || v === "NULL";
          var cellCls = (r.cellCls && r.cellCls[c.key]) ? r.cellCls[c.key] : (isNull ? "cell-null" : "");
          var content = isNull ? "NULL" : (r.rawHtml && r.rawHtml[c.key] ? v : esc(v));
          var badge = (r.badge && r.badge.col === c.key) ? ' <span class="sql-row-badge ' + (r.badge.kind || "") + '">' + esc(r.badge.text) + '</span>' : "";
          return '<td class="' + cellCls + '">' + content + badge + '</td>';
        }).join("");
        return '<tr class="' + (r.cls || "") + '">' + tds + '</tr>';
      }).join("") : '<tr><td colspan="' + opts.cols.length + '" style="text-align:center;color:var(--text-muted);padding:12px;">' + esc(opts.emptyMsg || "(Empty set)") + '</td></tr>';

      return '<div class="sql-table-wrap ' + (opts.wrapClass || "") + '">' +
        '<div class="sql-table-cap"><span>📋 ' + esc(opts.title) + '</span>' +
        (opts.tag ? '<span class="sql-cap-tag ' + (opts.tagKind || "") + '">' + esc(opts.tag) + '</span>' : "") +
        '</div>' +
        '<table class="sql-table"><thead><tr>' + ths + '</tr></thead><tbody>' + trs + '</tbody></table>' +
      '</div>';
    },
    cli: function (prompt, lines) {
      return '<div class="sql-cli-box"><span class="cli-prompt">mysql&gt; </span>' + esc(prompt) + "\n" + lines.map(function (l) {
        if (l.kind === "err") return '<span class="cli-err">' + esc(l.text) + '</span>';
        if (l.kind === "ok") return '<span class="cli-ok">' + esc(l.text) + '</span>';
        return '<span class="cli-dim">' + esc(l.text) + '</span>';
      }).join("\n") + '</div>';
    },
    note: function (left, right) {
      return '<div class="sql-note"><span>' + left + '</span><span class="mono" style="font-size:11px;color:var(--lavender);font-weight:700;">' + esc(right || "") + '</span></div>';
    }
  };

  var BASE_STUDENTS = [
    { id: 1, name: "张伟", dept: "后端", score: 88 },
    { id: 2, name: "李敏", dept: "前端", score: 76 },
    { id: 3, name: "张琳", dept: "后端", score: 92 },
    { id: 4, name: "王浩", dept: "算法", score: 95 },
    { id: 5, name: "陈雪", dept: "算法", score: 84 },
    { id: 6, name: "赵雷", dept: "前端", score: 54 }
  ];

  /* ═══════════════════════════════════════════════════════════════
     LAB 1-1: CREATE / ALTER TABLE 建表与约束 (ddl-dml/create-table)
     ═══════════════════════════════════════════════════════════════ */
  DSL.LABS["ddl-dml/create-table"] = function (mount, sublab) {
    var player = new DSL.Player({
      sublab: sublab,
      mount: mount,
      setupToolbar: function (bar, pl) {
        bar.appendChild(SqlUI.btn("▶ 逐列搭建表结构", "run", function () { pl.setSteps(buildSteps(false), true); }));
        bar.appendChild(SqlUI.btn("💥 测试 UNIQUE 重复邮箱报错", "bug", function () { pl.setSteps(buildSteps(true), true); }));
      },
      renderCanvas: function (st, step, pl) {
        var html = '<div class="sql-stage">';
        html += SqlUI.table({
          title: "表结构: students (InnoDB)",
          tag: st.tag,
          tagKind: step.isBug ? "bad" : "ok",
          wrapClass: step.isBug ? "is-danger" : (st.done ? "is-result" : ""),
          cols: st.cols,
          rows: st.rows
        });
        html += SqlUI.cli(st.cmd, st.cli);
        html += '</div>';
        pl.elCanvas.innerHTML = html;
      }
    });

    function buildSteps(testDup) {
      var cols = [
        { key: "id", label: "id", type: "INT PK" },
        { key: "name", label: "name", type: "VARCHAR(30) NN" },
        { key: "email", label: "email", type: "UNIQUE" },
        { key: "dept", label: "dept", type: "DEFAULT '未分配'" },
        { key: "score", label: "score", type: "DECIMAL(5,2)" }
      ];
      var steps = [
        {
          line: 2, skelLine: 2,
          title: "定义自增主键 id 与非空姓名 name",
          detail: "id 作为 PRIMARY KEY AUTO_INCREMENT 保证每行唯一标识；name 加 NOT NULL 杜绝空姓名。",
          vars: { cols: 2, PK: "id" },
          state: {
            tag: "搭建中 · 2 列",
            cols: cols.slice(0, 2),
            rows: [{ cls: "row-new", cells: { id: 1, name: "张伟" } }],
            cmd: "CREATE TABLE students (id INT PRIMARY KEY AUTO_INCREMENT, name VARCHAR(30) NOT NULL ...);",
            cli: [{ kind: "dim", text: "→ 主键索引 PRIMARY (id) 已创建，自动从 1 递增" }]
          }
        },
        {
          line: 4, skelLine: 3,
          title: "添加 UNIQUE 唯一邮箱与 DEFAULT 默认部门",
          detail: "email 添加 UNIQUE 防止重复注册；dept 不填值时自动回填默认字符串 '未分配'。",
          vars: { unique: "email", defaultDept: "未分配" },
          state: {
            tag: "搭建中 · 4 列",
            cols: cols.slice(0, 4),
            rows: [
              { cls: "row-match", cells: { id: 1, name: "张伟", email: "zw@lab.cn", dept: "未分配" }, badge: { col: "dept", kind: "ok", text: "默认值" } }
            ],
            cmd: "INSERT INTO students (name, email) VALUES ('张伟', 'zw@lab.cn');",
            cli: [{ kind: "ok", text: "Query OK, 1 row affected (dept 自动填充 '未分配')" }]
          }
        },
        {
          line: 6, skelLine: 4,
          title: "加上 CHECK 分数范围约束 (0~100)",
          detail: "MySQL 8.0 支持原生 CHECK 约束，超出 0~100 的非法成绩会被数据库直接拦截。",
          vars: { cols: 5, check: "0..100" },
          state: {
            tag: "表结构就绪 · 5 列",
            cols: cols,
            rows: [
              { cls: "row-match", cells: { id: 1, name: "张伟", email: "zw@lab.cn", dept: "后端", score: "88.00" } }
            ],
            cmd: "SHOW CREATE TABLE students;",
            cli: [{ kind: "ok", text: "✓ CHECK (score BETWEEN 0 AND 100) 约束已生效" }]
          }
        },
        {
          line: 8, skelLine: 4,
          title: "ALTER TABLE 动态新增 status 状态列",
          detail: "表建好后业务需要增加字段，用 ALTER TABLE ... ADD COLUMN 无需删表重建，旧行自动获得默认值 1。",
          vars: { cols: 6, addedCol: "status" },
          state: {
            tag: "已新增列 · 6 列",
            done: true,
            cols: cols.concat([{ key: "status", label: "status", type: "TINYINT=1", cls: "col-idx" }]),
            rows: [
              { cls: "row-new", cells: { id: 1, name: "张伟", email: "zw@lab.cn", dept: "后端", score: "88.00", status: 1 } }
            ],
            cmd: "ALTER TABLE students ADD COLUMN status TINYINT DEFAULT 1;",
            cli: [{ kind: "ok", text: "Query OK, 0 rows affected · 所有历史行 status 默认置 1" }]
          }
        }
      ];

      if (testDup) {
        steps.push({
          line: 4, isBug: true,
          title: "💥 Duplicate entry：重复 email 被 UNIQUE 拦截！",
          detail: "再次插入已存在的 'zw@lab.cn' 时，MySQL 唯一约束立即拒绝写入并返回 1062 错误。",
          vars: { error: "1062", constraint: "UNIQUE email" },
          telemetry: { alert: true, text: "💥 UNIQUE 约束保护生效：拒绝写入重复邮箱！" },
          state: {
            tag: "约束拦截!",
            cols: cols.slice(0, 4),
            rows: [
              { cells: { id: 1, name: "张伟", email: "zw@lab.cn", dept: "后端" } },
              { cls: "row-danger", cells: { id: 2, name: "王五", email: "zw@lab.cn", dept: "前端" }, badge: { col: "email", kind: "no", text: "重复!" } }
            ],
            cmd: "INSERT INTO students (name, email) VALUES ('王五', 'zw@lab.cn');",
            cli: [{ kind: "err", text: "ERROR 1062 (23000): Duplicate entry 'zw@lab.cn' for key 'students.email'" }]
          }
        });
      }
      return steps;
    }

    player.setSteps(buildSteps(false));
    return player;
  };

  /* ═══════════════════════════════════════════════════════════════
     LAB 1-2: INSERT / UPDATE / DELETE 增删改 (ddl-dml/crud)
     ═══════════════════════════════════════════════════════════════ */
  DSL.LABS["ddl-dml/crud"] = function (mount, sublab) {
    var player = new DSL.Player({
      sublab: sublab,
      mount: mount,
      setupToolbar: function (bar, pl) {
        bar.appendChild(SqlUI.btn("▶ 正常安全 CRUD 演示", "run", function () { pl.setSteps(buildSteps(false), true); }));
        bar.appendChild(SqlUI.btn("💥 漏写 WHERE 全表误改灾难", "bug", function () { pl.setSteps(buildSteps(true), true); }));
      },
      renderCanvas: function (st, step, pl) {
        var html = '<div class="sql-stage">';
        html += SqlUI.table({
          title: "students 实时表数据",
          tag: st.tag,
          tagKind: step.isBug ? "bad" : "ok",
          wrapClass: step.isBug ? "is-danger" : (st.done ? "is-result" : ""),
          cols: [
            { key: "id", label: "id", type: "PK" },
            { key: "name", label: "name" },
            { key: "dept", label: "dept" },
            { key: "score", label: "score" }
          ],
          rows: st.rows
        });
        html += SqlUI.cli(st.cmd, st.cli);
        html += '</div>';
        pl.elCanvas.innerHTML = html;
      }
    });

    function buildSteps(disaster) {
      if (disaster) {
        return [
          {
            line: 8, isBug: true,
            title: "💥 漏写 WHERE：全表所有行 score 被一键清零！",
            detail: "原本只想改 id=2 的同学，忘记加 `WHERE id = 2`，结果 4 条记录无一幸免全部被改成 0！",
            vars: { affected: 4, danger: "NO WHERE!" },
            telemetry: { alert: true, text: "💥 生产事故警报：UPDATE 漏写 WHERE 导致全表 4 行被覆盖！" },
            state: {
              tag: "全表被误改!",
              rows: [
                { cls: "row-danger", cells: { id: 1, name: "张伟", dept: "后端", score: "88 → 0" }, cellCls: { score: "cell-mod" } },
                { cls: "row-danger", cells: { id: 2, name: "李敏", dept: "前端", score: "76 → 0" }, cellCls: { score: "cell-mod" } },
                { cls: "row-danger", cells: { id: 3, name: "张琳", dept: "后端", score: "92 → 0" }, cellCls: { score: "cell-mod" } },
                { cls: "row-danger", cells: { id: 4, name: "赵雷", dept: "前端", score: "54 → 0" }, cellCls: { score: "cell-mod" } }
              ],
              cmd: "UPDATE students SET score = 0;   -- 忘记写 WHERE!",
              cli: [{ kind: "err", text: "Query OK, 4 rows affected! Rows matched: 4  Changed: 4  (全表沦陷!)" }]
            }
          }
        ];
      }
      return [
        {
          line: 1, skelLine: 1,
          title: "初始 students 表 (4 行)",
          detail: "观察初始记录：id=1 张伟、id=2 李敏、id=3 张琳、id=4 赵雷（54 分不及格）。",
          vars: { rows: 4 },
          state: {
            tag: "初始状态 · 4 行",
            rows: [
              { cells: { id: 1, name: "张伟", dept: "后端", score: 88 } },
              { cells: { id: 2, name: "李敏", dept: "前端", score: 76 } },
              { cells: { id: 3, name: "张琳", dept: "后端", score: 92 } },
              { cells: { id: 4, name: "赵雷", dept: "前端", score: 54 } }
            ],
            cmd: "SELECT * FROM students;",
            cli: [{ kind: "dim", text: "4 rows in set (0.00 sec)" }]
          }
        },
        {
          line: 2, skelLine: 1,
          title: "INSERT INTO 新增 id=5 林可",
          detail: "新行直接追加进表末尾，字段顺序与 VALUES 值一一对应。",
          vars: { op: "INSERT", affected: 1 },
          state: {
            tag: "新增 1 行 · 共 5 行",
            rows: [
              { cells: { id: 1, name: "张伟", dept: "后端", score: 88 } },
              { cells: { id: 2, name: "李敏", dept: "前端", score: 76 } },
              { cells: { id: 3, name: "张琳", dept: "后端", score: 92 } },
              { cells: { id: 4, name: "赵雷", dept: "前端", score: 54 } },
              { cls: "row-new", cells: { id: 5, name: "林可", dept: "后端", score: 91 }, badge: { col: "name", kind: "new", text: "+NEW" } }
            ],
            cmd: "INSERT INTO students (id, name, dept, score) VALUES (5, '林可', '后端', 91);",
            cli: [{ kind: "ok", text: "Query OK, 1 row affected" }]
          }
        },
        {
          line: 5, skelLine: 2,
          title: "UPDATE ... WHERE id = 2 精准改写单行",
          detail: "只有满足 WHERE id = 2 的「李敏」被修改：score 从 76→95，dept 从 前端→算法，其他 4 行纹丝不动！",
          vars: { op: "UPDATE", affected: 1 },
          state: {
            tag: "更新 1 行",
            rows: [
              { cells: { id: 1, name: "张伟", dept: "后端", score: 88 } },
              { cls: "row-match", cells: { id: 2, name: "李敏", dept: "前端→算法", score: "76→95" }, cellCls: { dept: "cell-mod", score: "cell-mod" } },
              { cells: { id: 3, name: "张琳", dept: "后端", score: 92 } },
              { cells: { id: 4, name: "赵雷", dept: "前端", score: 54 } },
              { cells: { id: 5, name: "林可", dept: "后端", score: 91 } }
            ],
            cmd: "UPDATE students SET score = 95, dept = '算法' WHERE id = 2;",
            cli: [{ kind: "ok", text: "Query OK, 1 row affected (Rows matched: 1  Changed: 1)" }]
          }
        },
        {
          line: 7, skelLine: 3,
          title: "DELETE ... WHERE score < 60 移除不及格行",
          detail: "命中 id=4 赵雷（54 分）标记删除并移出表，其余 4 条记录安全保留。",
          vars: { op: "DELETE", remaining: 4 },
          telemetry: { alert: false, text: "✓ 安全 CRUD 完毕：每次 UPDATE/DELETE 都带精准 WHERE 条件！" },
          state: {
            tag: "删除 1 行 · 剩 4 行",
            done: true,
            rows: [
              { cells: { id: 1, name: "张伟", dept: "后端", score: 88 } },
              { cells: { id: 2, name: "李敏", dept: "算法", score: 95 } },
              { cells: { id: 3, name: "张琳", dept: "后端", score: 92 } },
              { cls: "row-drop", cells: { id: 4, name: "赵雷", dept: "前端", score: 54 }, badge: { col: "score", kind: "no", text: "已删" } },
              { cells: { id: 5, name: "林可", dept: "后端", score: 91 } }
            ],
            cmd: "DELETE FROM students WHERE score < 60;",
            cli: [{ kind: "ok", text: "Query OK, 1 row affected (id=4 赵雷 已删除)" }]
          }
        }
      ];
    }

    player.setSteps(buildSteps(false));
    return player;
  };

  /* ═══════════════════════════════════════════════════════════════
     LAB 2-1: SELECT ... WHERE 条件逐行筛选 (select-basic/where-filter)
     ═══════════════════════════════════════════════════════════════ */
  DSL.LABS["select-basic/where-filter"] = function (mount, sublab) {
    var player = new DSL.Player({
      sublab: sublab,
      mount: mount,
      setupToolbar: function (bar, pl) {
        bar.appendChild(SqlUI.btn("dept='后端' AND score>=80 AND LIKE '张%'", "run", function () {
          pl.setSteps(buildSteps("zhang"), true);
        }));
        bar.appendChild(SqlUI.btn("dept IN ('后端','算法')", "", function () {
          pl.setSteps(buildSteps("in"), true);
        }));
        bar.appendChild(SqlUI.btn("score >= 85", "", function () {
          pl.setSteps(buildSteps("score"), true);
        }));
      },
      renderCanvas: function (st, step, pl) {
        var html = '<div class="sql-stage">';
        html += SqlUI.pipeline(["FROM students", "WHERE 逐行判断", "SELECT 输出列"], st.pipeIdx);
        html += SqlUI.table({
          title: st.tableTitle || "students",
          tag: st.tag,
          tagKind: st.done ? "ok" : "",
          wrapClass: st.done ? "is-result" : "",
          cols: [
            { key: "id", label: "id" },
            { key: "name", label: "name", cls: st.hlName ? "col-hl" : "" },
            { key: "dept", label: "dept", cls: st.hlDept ? "col-hl" : "" },
            { key: "score", label: "score", cls: st.hlScore ? "col-hl" : "" }
          ],
          rows: st.rows
        });
        html += SqlUI.cli(st.cmd, st.cli);
        html += '</div>';
        pl.elCanvas.innerHTML = html;
      }
    });

    function buildSteps(mode) {
      if (mode === "in") {
        var r1 = BASE_STUDENTS.map(function (s) {
          var ok = s.dept === "后端" || s.dept === "算法";
          return { cls: ok ? "row-match" : "row-drop", cells: s, badge: { col: "dept", kind: ok ? "ok" : "no", text: ok ? "命中" : "排除" } };
        });
        return [
          {
            line: 2, skelLine: 1,
            title: "FROM students 读取全部 6 行原始数据",
            detail: "首先将整张 students 表加载为待筛选的输入行集合。",
            vars: { total: 6 },
            state: { pipeIdx: 0, tableTitle: "students (原始全表)", tag: "6 行", rows: BASE_STUDENTS.map(function (s) { return { cells: s }; }), cmd: "SELECT id, name, dept, score FROM students;", cli: [{ kind: "dim", text: "准备执行 WHERE dept IN ('后端', '算法')..." }] }
          },
          {
            line: 3, skelLine: 2,
            title: "WHERE dept IN ('后端', '算法') 筛选出 4 行",
            detail: "「后端」和「算法」两类部门行亮起绿灯保留；2 名「前端」同学被划线剔除。",
            vars: { matched: 4, dropped: 2 },
            state: { pipeIdx: 1, hlDept: true, tableTitle: "WHERE 逐行判定结果", tag: "保留 4 / 6", rows: r1, cmd: "WHERE dept IN ('后端', '算法')", cli: [{ kind: "ok", text: "✓ 4 行满足条件，2 行被过滤" }] }
          },
          {
            line: 1, skelLine: 2,
            title: "SELECT 输出最终结果集 (4 rows)",
            detail: "最终只返回通过 WHERE 的 4 条记录给客户端。",
            vars: { resultRows: 4 },
            state: { pipeIdx: 2, done: true, tableTitle: "查询结果集 Result Set", tag: "4 rows", rows: r1.filter(function (x) { return x.cls === "row-match"; }), cmd: "SELECT id, name, dept, score FROM students WHERE dept IN ('后端','算法');", cli: [{ kind: "ok", text: "4 rows in set (0.00 sec)" }] }
          }
        ];
      }
      if (mode === "score") {
        var r2 = BASE_STUDENTS.map(function (s) {
          var ok = s.score >= 85;
          return { cls: ok ? "row-match" : "row-drop", cells: s, badge: { col: "score", kind: ok ? "ok" : "no", text: ok ? "≥85" : "<85" } };
        });
        return [
          {
            line: 4, skelLine: 2,
            title: "WHERE score >= 85 逐行比较成绩",
            detail: "张伟(88)、张琳(92)、王浩(95) 满足 >=85 保留；其余 3 行低于 85 剔除。",
            vars: { matched: 3, dropped: 3 },
            state: { pipeIdx: 1, hlScore: true, tableTitle: "WHERE score >= 85 判定", tag: "保留 3 / 6", rows: r2, cmd: "SELECT id, name, dept, score FROM students WHERE score >= 85;", cli: [{ kind: "ok", text: "3 rows in set (0.00 sec)" }] }
          }
        ];
      }
      // Default: zhang + backend + >=80
      return [
        {
          line: 2, skelLine: 1,
          title: "1. FROM students：读入全部 6 行数据",
          detail: "执行任何 SELECT 都从 FROM 表名开始，表里目前有 6 位不同部门与分数的学生。",
          vars: { step: "FROM", rows: 6 },
          state: { pipeIdx: 0, tableTitle: "students (原始 6 行)", tag: "6 行", rows: BASE_STUDENTS.map(function (s) { return { cells: s }; }), cmd: "FROM students", cli: [{ kind: "dim", text: "共读入 6 行待逐条检验 WHERE 条件" }] }
        },
        {
          line: 3, skelLine: 2,
          title: "2. WHERE 条件①：dept = '后端'",
          detail: "只有 id=1 张伟、id=3 张琳是后端部门；其余 4 人不满足直接置灰划掉。",
          vars: { cond: "dept='后端'", pass: 2 },
          state: {
            pipeIdx: 1, hlDept: true, tableTitle: "过滤①: dept = '后端'", tag: "剩 2 / 6",
            rows: BASE_STUDENTS.map(function (s) {
              var ok = s.dept === "后端";
              return { cls: ok ? "row-scan" : "row-drop", cells: s, badge: { col: "dept", kind: ok ? "ok" : "no", text: ok ? "✓ 后端" : "排除" } };
            }),
            cmd: "WHERE dept = '后端'",
            cli: [{ kind: "dim", text: "筛掉 4 行非后端学生，剩 id=1, 3 继续检查" }]
          }
        },
        {
          line: 4, skelLine: 2,
          title: "3. WHERE 条件② & ③：score >= 80 AND name LIKE '张%'",
          detail: "id=1 张伟(88) 和 id=3 张琳(92) 不仅分数 ≥80，而且都姓张（匹配 '张%'）！两行全部亮绿通过。",
          vars: { matched: 2, pattern: "张%" },
          state: {
            pipeIdx: 1, hlName: true, hlScore: true, tableTitle: "过滤②③: score>=80 AND name LIKE '张%'", tag: "命中 2 行",
            rows: BASE_STUDENTS.map(function (s) {
              var ok = s.dept === "后端" && s.score >= 80 && s.name.indexOf("张") === 0;
              return { cls: ok ? "row-match" : "row-drop", cells: s, badge: { col: "name", kind: ok ? "ok" : "no", text: ok ? "保留" : "排除" } };
            }),
            cmd: "WHERE dept = '后端' AND score >= 80 AND name LIKE '张%';",
            cli: [{ kind: "ok", text: "✓ 两行同时满足全部 AND 条件！" }]
          }
        },
        {
          line: 1, skelLine: 1,
          title: "4. SELECT 输出最终 2 行结果集",
          detail: "MySQL 把通过全部筛选的 2 条完整记录整理成结果表格返回给你。",
          vars: { returned: 2 },
          telemetry: { alert: false, text: "✓ 2 rows in set — 每一行去留都清晰可见！" },
          state: {
            pipeIdx: 2, done: true, tableTitle: "最终结果集 Result Set", tag: "2 rows in set",
            rows: BASE_STUDENTS.filter(function (s) { return s.dept === "后端"; }).map(function (s) { return { cls: "row-match", cells: s }; }),
            cmd: "SELECT id, name, dept, score FROM students WHERE dept='后端' AND score>=80 AND name LIKE '张%';",
            cli: [{ kind: "ok", text: "2 rows in set (0.00 sec)" }]
          }
        }
      ];
    }

    player.setSteps(buildSteps("zhang"));
    return player;
  };

  /* ═══════════════════════════════════════════════════════════════
     LAB 2-2: ORDER BY 排序与 LIMIT 分页 (select-basic/order-limit)
     ═══════════════════════════════════════════════════════════════ */
  DSL.LABS["select-basic/order-limit"] = function (mount, sublab) {
    var player = new DSL.Player({
      sublab: sublab,
      mount: mount,
      setupToolbar: function (bar, pl) {
        bar.appendChild(SqlUI.btn("LIMIT 1, 2 (跳过1取2)", "run", function () { pl.setSteps(buildSteps(1, 2), true); }));
        bar.appendChild(SqlUI.btn("LIMIT 0, 3 (第1页TOP3)", "", function () { pl.setSteps(buildSteps(0, 3), true); }));
        bar.appendChild(SqlUI.btn("LIMIT 3, 2 (第2页)", "", function () { pl.setSteps(buildSteps(3, 2), true); }));
      },
      renderCanvas: function (st, step, pl) {
        var html = '<div class="sql-stage">';
        html += SqlUI.pipeline(["FROM", "WHERE score>=70", "ORDER BY score DESC", "LIMIT " + st.off + ", " + st.cnt], st.pipeIdx);
        html += SqlUI.table({
          title: st.title,
          tag: st.tag,
          tagKind: st.done ? "ok" : "",
          wrapClass: st.done ? "is-result" : "",
          cols: [
            { key: "pos", label: "位次" },
            { key: "id", label: "id" },
            { key: "name", label: "name" },
            { key: "dept", label: "dept" },
            { key: "score", label: "score", cls: st.pipeIdx >= 2 ? "col-idx" : "" }
          ],
          rows: st.rows
        });
        html += SqlUI.cli(st.cmd, st.cli);
        html += '</div>';
        pl.elCanvas.innerHTML = html;
      }
    });

    function buildSteps(off, cnt) {
      var passed = BASE_STUDENTS.filter(function (s) { return s.score >= 70; });
      var sorted = passed.slice().sort(function (a, b) { return b.score - a.score || a.id - b.id; });
      return [
        {
          line: 3, skelLine: 1,
          title: "1. WHERE score >= 70：剔除赵雷 (54 分)",
          detail: "先过滤不及格行，剩下 5 条记录进入排序阶段。",
          vars: { remaining: 5, dropped: "赵雷(54)" },
          state: {
            off: off, cnt: cnt, pipeIdx: 1, title: "WHERE score >= 70 过滤后", tag: "剩 5 / 6",
            rows: BASE_STUDENTS.map(function (s, i) {
              var ok = s.score >= 70;
              return { cls: ok ? "" : "row-drop", cells: Object.assign({ pos: i + 1 }, s), badge: ok ? null : { col: "score", kind: "no", text: "<70 排除" } };
            }),
            cmd: "WHERE score >= 70",
            cli: [{ kind: "dim", text: "排除 1 行 (赵雷 54 分)，其余 5 行待排序" }]
          }
        },
        {
          line: 4, skelLine: 2,
          title: "2. ORDER BY score DESC, id ASC：按分数从高到低重排",
          detail: "5 条记录按 score 降序排列：王浩(95) → 张琳(92) → 张伟(88) → 陈雪(84) → 李敏(76)。",
          vars: { order: "score DESC" },
          state: {
            off: off, cnt: cnt, pipeIdx: 2, title: "ORDER BY 排序完成 (前 5 名)", tag: "已降序",
            rows: sorted.map(function (s, i) {
              return { cls: "row-scan", cells: Object.assign({ pos: "#" + (i + 1) }, s) };
            }),
            cmd: "ORDER BY score DESC, id ASC",
            cli: [{ kind: "dim", text: "已排好序，准备用 LIMIT " + off + ", " + cnt + " 截取分页窗口" }]
          }
        },
        {
          line: 5, skelLine: 3,
          title: "3. LIMIT " + off + ", " + cnt + "：跳过前 " + off + " 行，取接下来 " + cnt + " 行",
          detail: "亮绿色行就是最终返回的分页窗口，前面被跳过和后面超出的行都会被丢弃。",
          vars: { offset: off, count: cnt },
          telemetry: { alert: false, text: "✓ LIMIT " + off + ", " + cnt + " 精准截取第 " + (off + 1) + "~" + Math.min(sorted.length, off + cnt) + " 名！" },
          state: {
            off: off, cnt: cnt, pipeIdx: 3, done: true, title: "LIMIT " + off + ", " + cnt + " 分页截取窗口", tag: "返回 " + cnt + " 行",
            rows: sorted.map(function (s, i) {
              var inWin = i >= off && i < off + cnt;
              var lbl = i < off ? "跳过" : (inWin ? "输出" : "截断");
              return { cls: inWin ? "row-match" : "row-drop", cells: Object.assign({ pos: "#" + (i + 1) }, s), badge: { col: "pos", kind: inWin ? "ok" : "no", text: lbl } };
            }),
            cmd: "SELECT id, name, dept, score FROM students WHERE score >= 70 ORDER BY score DESC LIMIT " + off + ", " + cnt + ";",
            cli: [{ kind: "ok", text: Math.min(cnt, Math.max(0, sorted.length - off)) + " rows in set (0.00 sec)" }]
          }
        }
      ];
    }

    player.setSteps(buildSteps(1, 2));
    return player;
  };

  /* ═══════════════════════════════════════════════════════════════
     LAB 3-1: GROUP BY 分组桶与聚合函数 (group-agg/group-by)
     ═══════════════════════════════════════════════════════════════ */
  DSL.LABS["group-agg/group-by"] = function (mount, sublab) {
    var player = new DSL.Player({
      sublab: sublab,
      mount: mount,
      setupToolbar: function (bar, pl) {
        bar.appendChild(SqlUI.btn("▶ 分桶聚合演示", "run", function () { pl.setSteps(buildSteps(), true); }));
      },
      renderCanvas: function (st, step, pl) {
        var html = '<div class="sql-stage">';
        html += SqlUI.pipeline(["FROM students", "GROUP BY dept (分桶)", "COUNT / AVG / MAX", "ORDER BY avg_score DESC"], st.pipeIdx);
        if (st.phase === "raw") {
          html += SqlUI.table({
            title: "students (原始明细 6 行)", tag: "未分组",
            cols: [{ key: "id", label: "id" }, { key: "name", label: "name" }, { key: "dept", label: "dept", cls: "col-hl" }, { key: "score", label: "score" }],
            rows: BASE_STUDENTS.map(function (s) { return { cells: s }; })
          });
        } else if (st.phase === "buckets") {
          html += '<div class="sql-buckets">' + st.buckets.map(function (b) {
            return '<div class="sql-bucket bucket-pass">' +
              '<div class="sql-bucket-head"><span>dept = \'' + esc(b.dept) + '\'</span><span>' + b.members.length + ' 人</span></div>' +
              '<table class="sql-table"><tbody>' + b.members.map(function (m) {
                return '<tr><td>' + esc(m.name) + '</td><td style="text-align:right;font-weight:700;">' + m.score + ' 分</td></tr>';
              }).join("") + '</tbody></table>' +
              '<div class="sql-bucket-foot">' + esc(b.summary) + '</div>' +
            '</div>';
          }).join("") + '</div>';
        } else {
          html += SqlUI.table({
            title: "GROUP BY 最终聚合结果表", tag: "3 rows in set", tagKind: "ok", wrapClass: "is-result",
            cols: [{ key: "dept", label: "dept" }, { key: "cnt", label: "COUNT(*) AS cnt" }, { key: "avg", label: "AVG(score)" }, { key: "max", label: "MAX(score)" }],
            rows: st.resultRows
          });
        }
        html += SqlUI.cli(st.cmd, st.cli);
        html += '</div>';
        pl.elCanvas.innerHTML = html;
      }
    });

    function buildSteps() {
      return [
        {
          line: 5, skelLine: 1,
          title: "1. FROM students：读入 6 行原始明细",
          detail: "这 6 名学生分散在「后端」「算法」「前端」3 个部门中，接下来按 dept 列归桶。",
          vars: { rows: 6, depts: 3 },
          state: { pipeIdx: 0, phase: "raw", cmd: "SELECT dept, score FROM students;", cli: [{ kind: "dim", text: "准备按 dept 列的值分成 3 个独立分组桶" }] }
        },
        {
          line: 6, skelLine: 1,
          title: "2. GROUP BY dept：把相同的 dept 装进同一只桶",
          detail: "算法桶(王浩 95, 陈雪 84)、后端桶(张伟 88, 张琳 92)、前端桶(李敏 76, 赵雷 54)。",
          vars: { buckets: 3 },
          state: {
            pipeIdx: 1, phase: "buckets",
            buckets: [
              { dept: "后端", members: [{ name: "张伟", score: 88 }, { name: "张琳", score: 92 }], summary: "等待聚合计算..." },
              { dept: "算法", members: [{ name: "王浩", score: 95 }, { name: "陈雪", score: 84 }], summary: "等待聚合计算..." },
              { dept: "前端", members: [{ name: "李敏", score: 76 }, { name: "赵雷", score: 54 }], summary: "等待聚合计算..." }
            ],
            cmd: "GROUP BY dept",
            cli: [{ kind: "dim", text: "6 条明细已归类到 3 个 dept 分组桶中" }]
          }
        },
        {
          line: 3, skelLine: 2,
          title: "3. 每只桶内部各自算出 COUNT(*) / AVG / MAX",
          detail: "后端 AVG=(88+92)/2=90.0；算法 AVG=(95+84)/2=89.5；前端 AVG=(76+54)/2=65.0。",
          vars: { agg: "COUNT, AVG, MAX" },
          state: {
            pipeIdx: 2, phase: "buckets",
            buckets: [
              { dept: "后端", members: [{ name: "张伟", score: 88 }, { name: "张琳", score: 92 }], summary: "cnt=2 | avg=90.0 | max=92" },
              { dept: "算法", members: [{ name: "王浩", score: 95 }, { name: "陈雪", score: 84 }], summary: "cnt=2 | avg=89.5 | max=95" },
              { dept: "前端", members: [{ name: "李敏", score: 76 }, { name: "赵雷", score: 54 }], summary: "cnt=2 | avg=65.0 | max=76" }
            ],
            cmd: "SELECT dept, COUNT(*), ROUND(AVG(score),1), MAX(score)",
            cli: [{ kind: "ok", text: "✓ 每个分组桶已浓缩成 1 条聚合统计值" }]
          }
        },
        {
          line: 7, skelLine: 2,
          title: "4. ORDER BY avg_score DESC 输出最终 3 行",
          detail: "后端(90.0) 排第一，算法(89.5) 第二，前端(65.0) 第三。",
          vars: { resultRows: 3 },
          telemetry: { alert: false, text: "✓ 6 行明细通过 GROUP BY 浓缩为 3 行部门汇总报表！" },
          state: {
            pipeIdx: 3, phase: "final",
            resultRows: [
              { cls: "row-match", cells: { dept: "后端", cnt: 2, avg: "90.0", max: 92 } },
              { cls: "row-match", cells: { dept: "算法", cnt: 2, avg: "89.5", max: 95 } },
              { cells: { dept: "前端", cnt: 2, avg: "65.0", max: 76 } }
            ],
            cmd: "SELECT dept, COUNT(*) cnt, ROUND(AVG(score),1) avg_score, MAX(score) FROM students GROUP BY dept ORDER BY avg_score DESC;",
            cli: [{ kind: "ok", text: "3 rows in set (0.00 sec)" }]
          }
        }
      ];
    }

    player.setSteps(buildSteps());
    return player;
  };

  /* ═══════════════════════════════════════════════════════════════
     LAB 3-2: WHERE vs HAVING 执行顺序对比 (group-agg/having-vs-where)
     ═══════════════════════════════════════════════════════════════ */
  DSL.LABS["group-agg/having-vs-where"] = function (mount, sublab) {
    var player = new DSL.Player({
      sublab: sublab,
      mount: mount,
      setupToolbar: function (bar, pl) {
        bar.appendChild(SqlUI.btn("▶ 分步透视双闸过滤", "run", function () { pl.setSteps(buildSteps(), true); }));
      },
      renderCanvas: function (st, step, pl) {
        var html = '<div class="sql-stage">';
        html += SqlUI.pipeline(["FROM", "WHERE score>=70 (筛行)", "GROUP BY dept", "HAVING cnt>=2 & avg>=85 (筛组)"], st.pipeIdx);
        if (st.mode === "table") {
          html += SqlUI.table({
            title: "第 1 道闸: WHERE score >= 70 (分组前逐行过滤)", tag: st.tag,
            cols: [{ key: "name", label: "name" }, { key: "dept", label: "dept" }, { key: "score", label: "score", cls: "col-hl" }],
            rows: st.rows
          });
        } else {
          html += '<div class="sql-buckets">' + st.buckets.map(function (b) {
            return '<div class="sql-bucket ' + (b.pass ? "bucket-pass" : "bucket-drop") + '">' +
              '<div class="sql-bucket-head"><span>' + esc(b.dept) + '</span><span>' + (b.pass ? "✓ 保留" : "✕ 淘汰") + '</span></div>' +
              '<div class="sql-bucket-foot">' + esc(b.info) + '</div>' +
            '</div>';
          }).join("") + '</div>';
        }
        html += SqlUI.cli(st.cmd, st.cli);
        html += '</div>';
        pl.elCanvas.innerHTML = html;
      }
    });

    function buildSteps() {
      return [
        {
          line: 3, skelLine: 1,
          title: "1. WHERE score >= 70：先把不及格的「单行」剔除",
          detail: "赵雷(前端 54 分) 连进分组桶的资格都没有，直接被 WHERE 拦截！前端组只剩李敏 1 人。",
          vars: { stage: "WHERE (行级)", dropped: "赵雷(54)" },
          state: {
            pipeIdx: 1, mode: "table", tag: "淘汰 1 行",
            rows: BASE_STUDENTS.map(function (s) {
              var ok = s.score >= 70;
              return { cls: ok ? "row-match" : "row-drop", cells: s, badge: { col: "score", kind: ok ? "ok" : "no", text: ok ? "进桶" : "剔除" } };
            }),
            cmd: "WHERE score >= 70   -- 第 1 道闸：只看单行分数",
            cli: [{ kind: "dim", text: "剩 5 行进入 GROUP BY dept" }]
          }
        },
        {
          line: 4, skelLine: 2,
          title: "2. GROUP BY dept：剩下的 5 行分成 3 个桶",
          detail: "后端 2 人(avg=90.0)、算法 2 人(avg=89.5)、前端仅剩 1 人(avg=76.0)。",
          vars: { buckets: 3, fe_cnt: 1 },
          state: {
            pipeIdx: 2, mode: "buckets",
            buckets: [
              { dept: "后端", pass: true, info: "张伟(88), 张琳(92) → cnt=2, avg=90.0" },
              { dept: "算法", pass: true, info: "王浩(95), 陈雪(84) → cnt=2, avg=89.5" },
              { dept: "前端", pass: true, info: "仅李敏(76) → cnt=1, avg=76.0" }
            ],
            cmd: "GROUP BY dept",
            cli: [{ kind: "dim", text: "分组完成，此时才真正拥有 COUNT(*) 和 AVG(score)！" }]
          }
        },
        {
          line: 6, skelLine: 3,
          title: "3. HAVING COUNT(*)>=2 AND AVG(score)>=85 过滤整桶",
          detail: "「前端」组既不够 2 人平均分也不足 85，整个桶被 HAVING 淘汰，最终只输出后端、算法 2 行！",
          vars: { stage: "HAVING (组级)", finalRows: 2 },
          telemetry: { alert: false, text: "✓ 记住铁律：WHERE 过滤行，HAVING 过滤分组桶！" },
          state: {
            pipeIdx: 3, mode: "buckets",
            buckets: [
              { dept: "后端", pass: true, info: "cnt=2 (≥2) & avg=90.0 (≥85) → 通过!" },
              { dept: "算法", pass: true, info: "cnt=2 (≥2) & avg=89.5 (≥85) → 通过!" },
              { dept: "前端", pass: false, info: "cnt=1 (<2) & avg=76.0 (<85) → 整组剔除" }
            ],
            cmd: "HAVING COUNT(*) >= 2 AND AVG(score) >= 85;",
            cli: [{ kind: "ok", text: "2 rows in set (后端, 算法)" }]
          }
        }
      ];
    }

    player.setSteps(buildSteps());
    return player;
  };

  /* ═══════════════════════════════════════════════════════════════
     LAB 4-1: INNER JOIN vs LEFT JOIN 拼接动画 (multi-join/inner-left)
     ═══════════════════════════════════════════════════════════════ */
  DSL.LABS["multi-join/inner-left"] = function (mount, sublab) {
    var S_ROWS = [
      { id: 1, name: "张伟", dept_id: 10 },
      { id: 2, name: "李敏", dept_id: 20 },
      { id: 3, name: "周新", dept_id: null }
    ];
    var D_ROWS = [
      { id: 10, dept_name: "后端研发" },
      { id: 20, dept_name: "前端架构" },
      { id: 30, dept_name: "运维安全" }
    ];

    var player = new DSL.Player({
      sublab: sublab,
      mount: mount,
      setupToolbar: function (bar, pl) {
        bar.appendChild(SqlUI.btn("LEFT JOIN (保留未分配)", "run", function () { pl.setSteps(buildSteps("LEFT"), true); }));
        bar.appendChild(SqlUI.btn("INNER JOIN (只留配对)", "", function () { pl.setSteps(buildSteps("INNER"), true); }));
      },
      renderCanvas: function (st, step, pl) {
        var html = '<div class="sql-stage">';
        if (st.showSources) {
          html += '<div class="sql-tables-row">' +
            SqlUI.table({
              title: "左表 students s", tag: "3 行",
              cols: [{ key: "id", label: "id" }, { key: "name", label: "name" }, { key: "dept_id", label: "dept_id", cls: "col-hl" }],
              rows: S_ROWS.map(function (r) { return { cls: r.dept_id === st.hlKey ? "row-match" : "", cells: r }; })
            }) +
            SqlUI.table({
              title: "右表 departments d", tag: "3 行",
              cols: [{ key: "id", label: "id", cls: "col-hl" }, { key: "dept_name", label: "dept_name" }],
              rows: D_ROWS.map(function (r) { return { cls: r.id === st.hlKey ? "row-match" : "", cells: r }; })
            }) +
          '</div>';
        }
        html += SqlUI.table({
          title: st.joinType + " JOIN 拼接结果", tag: st.resultTag, tagKind: "ok", wrapClass: "is-result",
          cols: [{ key: "id", label: "s.id" }, { key: "name", label: "s.name" }, { key: "dept_id", label: "s.dept_id" }, { key: "dept_name", label: "d.dept_name" }],
          rows: st.resultRows
        });
        html += SqlUI.cli(st.cmd, st.cli);
        html += '</div>';
        pl.elCanvas.innerHTML = html;
      }
    });

    function buildSteps(kind) {
      var isLeft = kind === "LEFT";
      return [
        {
          line: 2, skelLine: 1,
          title: "1. 准备左表 students 与右表 departments",
          detail: "注意周新(id=3) 的 dept_id 是 NULL，而部门 30「运维安全」目前没有学生。",
          vars: { join: kind + " JOIN", on: "s.dept_id = d.id" },
          state: { showSources: true, joinType: kind, hlKey: 10, resultTag: "配对中...", resultRows: [], cmd: "FROM students s " + kind + " JOIN departments d ON s.dept_id = d.id", cli: [{ kind: "dim", text: "正在按 s.dept_id = d.id 逐行对齐两张表..." }] }
        },
        {
          line: 4, skelLine: 2,
          title: "2. 配对成功: 张伟(10)→后端研发, 李敏(20)→前端架构",
          detail: "dept_id=10 和 20 在右表中都有精确匹配，直接横向拼成完整一行。",
          vars: { matched: 2 },
          state: {
            showSources: true, joinType: kind, hlKey: 20, resultTag: "已配对 2 行",
            resultRows: [
              { cls: "row-match", cells: { id: 1, name: "张伟", dept_id: 10, dept_name: "后端研发" } },
              { cls: "row-match", cells: { id: 2, name: "李敏", dept_id: 20, dept_name: "前端架构" } }
            ],
            cmd: "ON s.dept_id = d.id",
            cli: [{ kind: "ok", text: "✓ 前 2 位学生成功匹配到对应部门名称" }]
          }
        },
        {
          line: 5, skelLine: 3,
          title: isLeft ? "3. LEFT JOIN：周新无匹配，保留左表行并补 NULL！" : "3. INNER JOIN：周新无匹配，直接整行丢弃！",
          detail: isLeft
            ? "这就是 LEFT JOIN 的核心价值：左表 students 永远完整保留，右表找不到的列填 NULL。"
            : "INNER JOIN 只返回左右两表都能配对成功的交集行，未分配部门的周新不会出现。",
          vars: { join: kind, rows: isLeft ? 3 : 2 },
          telemetry: { alert: false, text: isLeft ? "✓ LEFT JOIN 保留左表全部 3 行，周新的 dept_name 自动补 NULL！" : "✓ INNER JOIN 仅保留成功配对的 2 行！" },
          state: {
            showSources: false, joinType: kind, resultTag: (isLeft ? "3" : "2") + " rows in set",
            resultRows: [
              { cls: "row-match", cells: { id: 1, name: "张伟", dept_id: 10, dept_name: "后端研发" } },
              { cls: "row-match", cells: { id: 2, name: "李敏", dept_id: 20, dept_name: "前端架构" } }
            ].concat(isLeft
              ? [{ cls: "row-new", cells: { id: 3, name: "周新", dept_id: null, dept_name: null }, badge: { col: "dept_name", kind: "lock", text: "补 NULL" } }]
              : [{ cls: "row-drop", cells: { id: 3, name: "周新", dept_id: null, dept_name: "(丢弃)" }, badge: { col: "dept_name", kind: "no", text: "未匹配" } }]
            ),
            cmd: "SELECT s.id, s.name, d.dept_name FROM students s " + kind + " JOIN departments d ON s.dept_id = d.id;",
            cli: [{ kind: "ok", text: (isLeft ? "3" : "2") + " rows in set (0.00 sec)" }]
          }
        }
      ];
    }

    player.setSteps(buildSteps("LEFT"));
    return player;
  };

  /* ═══════════════════════════════════════════════════════════════
     LAB 4-2: 子查询与 WITH CTE 公共表表达式 (multi-join/subquery-cte)
     ═══════════════════════════════════════════════════════════════ */
  DSL.LABS["multi-join/subquery-cte"] = function (mount, sublab) {
    var player = new DSL.Player({
      sublab: sublab,
      mount: mount,
      setupToolbar: function (bar, pl) {
        bar.appendChild(SqlUI.btn("▶ 拆解 CTE 两步查询", "run", function () { pl.setSteps(buildSteps(), true); }));
      },
      renderCanvas: function (st, step, pl) {
        var html = '<div class="sql-stage">';
        html += '<div class="sql-tables-row">';
        html += SqlUI.table({
          title: "临时表 CTE: dept_avg", tag: "WITH 结果", tagKind: "ok",
          cols: [{ key: "dept", label: "dept" }, { key: "avg_s", label: "avg_s", cls: "col-idx" }],
          rows: st.cteRows
        });
        if (st.mainRows) {
          html += SqlUI.table({
            title: "主查询: 高于本部门平均分", tag: st.tag, tagKind: "ok", wrapClass: "is-result",
            cols: [{ key: "name", label: "name" }, { key: "dept", label: "dept" }, { key: "score", label: "score" }, { key: "avg_s", label: "部门均分" }],
            rows: st.mainRows
          });
        }
        html += '</div>';
        html += SqlUI.cli(st.cmd, st.cli);
        html += '</div>';
        pl.elCanvas.innerHTML = html;
      }
    });

    function buildSteps() {
      var cte = [
        { cls: "row-match", cells: { dept: "后端", avg_s: "90.0" } },
        { cls: "row-match", cells: { dept: "算法", avg_s: "89.5" } },
        { cls: "row-match", cells: { dept: "前端", avg_s: "65.0" } }
      ];
      return [
        {
          line: 2, skelLine: 1,
          title: "1. 先执行 WITH dept_avg 生成命名临时结果表",
          detail: "把各部门平均分提前算好并命名为 dept_avg（后端 90.0 / 算法 89.5 / 前端 65.0）。",
          vars: { step: "Build CTE", cteRows: 3 },
          state: { cteRows: cte, cmd: "WITH dept_avg AS (SELECT dept, ROUND(AVG(score),1) avg_s FROM students GROUP BY dept)", cli: [{ kind: "ok", text: "✓ 临时表 dept_avg 已就绪 (仅当前 SQL 期间有效)" }] }
        },
        {
          line: 8, skelLine: 2,
          title: "2. 主查询 JOIN dept_avg 并筛选 score > d.avg_s",
          detail: "每个学生跟自己所在部门的均分对比：张琳(92>90)、王浩(95>89.5)、李敏(76>65) 脱颖而出！",
          vars: { matched: 3 },
          telemetry: { alert: false, text: "✓ CTE 让复杂两步查询像搭积木一样清晰易读！" },
          state: {
            cteRows: cte, tag: "3 rows in set",
            mainRows: [
              { cls: "row-drop", cells: { name: "张伟", dept: "后端", score: 88, avg_s: "90.0" } },
              { cls: "row-match", cells: { name: "张琳", dept: "后端", score: 92, avg_s: "90.0" }, badge: { col: "score", kind: "ok", text: "超均分" } },
              { cls: "row-match", cells: { name: "王浩", dept: "算法", score: 95, avg_s: "89.5" }, badge: { col: "score", kind: "ok", text: "超均分" } },
              { cls: "row-drop", cells: { name: "陈雪", dept: "算法", score: 84, avg_s: "89.5" } },
              { cls: "row-match", cells: { name: "李敏", dept: "前端", score: 76, avg_s: "65.0" }, badge: { col: "score", kind: "ok", text: "超均分" } }
            ],
            cmd: "SELECT s.name, s.dept, s.score, d.avg_s FROM students s JOIN dept_avg d ON s.dept=d.dept WHERE s.score > d.avg_s;",
            cli: [{ kind: "ok", text: "3 rows in set (张琳, 王浩, 李敏)" }]
          }
        }
      ];
    }

    player.setSteps(buildSteps());
    return player;
  };
})(window);
