/* ═══════════════════════════════════════════════════════════════
   MySQL 语句实战实验室 — Labs Module B (Ch 05 - 08)
   Functions, Window Functions, EXPLAIN Index & Transactions
   ═══════════════════════════════════════════════════════════════ */
(function (global) {
  "use strict";
  var DSL = global.DSL;
  var SqlUI = DSL.SqlUI;

  /* ═══════════════════════════════════════════════════════════════
     LAB 5-1: 字符串、日期与 NULL 函数 (builtin-fn/str-date)
     ═══════════════════════════════════════════════════════════════ */
  DSL.LABS["builtin-fn/str-date"] = function (mount, sublab) {
    var player = new DSL.Player({
      sublab: sublab,
      mount: mount,
      setupToolbar: function (bar, pl) {
        bar.appendChild(SqlUI.btn("▶ 执行列函数转换", "run", function () { pl.setSteps(buildSteps(), true); }));
      },
      renderCanvas: function (st, step, pl) {
        pl.elCanvas.innerHTML = '<div class="sql-stage">' +
          SqlUI.table({ title: st.title, tag: st.tag, tagKind: st.done ? "ok" : "", wrapClass: st.done ? "is-result" : "", cols: st.cols, rows: st.rows }) +
          SqlUI.cli(st.cmd, st.cli) + '</div>';
      }
    });

    function buildSteps() {
      return [
        {
          line: 1, skelLine: 1,
          title: "1. 原始数据：存在 NULL 手机号与完整时间戳",
          detail: "注意李敏的 phone 为 NULL，created_at 精确到日期日；直接 CONCAT(NULL) 会整串变 NULL。",
          vars: { fn: "原始值" },
          state: {
            title: "students 原始列", tag: "转换前",
            cols: [{ key: "name", label: "name" }, { key: "dept", label: "dept" }, { key: "phone", label: "phone" }, { key: "created_at", label: "created_at" }],
            rows: [
              { cells: { name: "张伟", dept: "后端", phone: "13800001111", created_at: "2025-03-14" } },
              { cells: { name: "李敏", dept: "前端", phone: null, created_at: "2025-04-02" } }
            ],
            cmd: "SELECT name, dept, phone, created_at FROM students;",
            cli: [{ kind: "dim", text: "李敏的 phone 为 NULL，需用 COALESCE 兜底" }]
          }
        },
        {
          line: 2, skelLine: 1,
          title: "2. CONCAT 拼接 display_name 列",
          detail: "把 name 与 dept 拼成易读格式 `张伟 (后端)`，后端不必再写字符串拼接代码。",
          vars: { fn: "CONCAT()" },
          state: {
            title: "执行 CONCAT(name, ' (', dept, ')')", tag: "字符串拼接",
            cols: [{ key: "display", label: "display_name", cls: "col-idx" }, { key: "phone", label: "phone" }, { key: "created_at", label: "created_at" }],
            rows: [
              { cells: { display: "张伟 (后端)", phone: "13800001111", created_at: "2025-03-14" }, cellCls: { display: "cell-hl" } },
              { cells: { display: "李敏 (前端)", phone: null, created_at: "2025-04-02" }, cellCls: { display: "cell-hl" } }
            ],
            cmd: "CONCAT(name, ' (', dept, ')') AS display_name",
            cli: [{ kind: "ok", text: "✓ 2 个单元格已完成拼接" }]
          }
        },
        {
          line: 4, skelLine: 3,
          title: "3. COALESCE 兜底 NULL + DATE_FORMAT 提取年月",
          detail: "李敏的 NULL 手机号安全转为 `'未绑定'`，日期格式统一截为 `2025-03` / `2025-04`。",
          vars: { fn: "COALESCE + DATE_FORMAT" },
          telemetry: { alert: false, text: "✓ 全部列清洗完成，零 NULL 脏值！" },
          state: {
            done: true, title: "最终清洗结果表", tag: "2 rows in set",
            cols: [{ key: "display", label: "display_name" }, { key: "safe_phone", label: "safe_phone", cls: "col-idx" }, { key: "join_month", label: "join_month", cls: "col-idx" }],
            rows: [
              { cls: "row-match", cells: { display: "张伟 (后端)", safe_phone: "13800001111", join_month: "2025-03" } },
              { cls: "row-match", cells: { display: "李敏 (前端)", safe_phone: "未绑定", join_month: "2025-04" }, badge: { col: "safe_phone", kind: "ok", text: "兜底" } }
            ],
            cmd: "SELECT CONCAT(name,' (',dept,')'), COALESCE(phone,'未绑定'), DATE_FORMAT(created_at,'%Y-%m') FROM students;",
            cli: [{ kind: "ok", text: "2 rows in set (0.00 sec)" }]
          }
        }
      ];
    }

    player.setSteps(buildSteps());
    return player;
  };

  /* ═══════════════════════════════════════════════════════════════
     LAB 5-2: CASE WHEN 条件分档 (builtin-fn/case-when)
     ═══════════════════════════════════════════════════════════════ */
  DSL.LABS["builtin-fn/case-when"] = function (mount, sublab) {
    var player = new DSL.Player({
      sublab: sublab,
      mount: mount,
      setupToolbar: function (bar, pl) {
        bar.appendChild(SqlUI.btn("▶ 逐行匹配分档", "run", function () { pl.setSteps(buildSteps(), true); }));
      },
      renderCanvas: function (st, step, pl) {
        pl.elCanvas.innerHTML = '<div class="sql-stage">' +
          SqlUI.table({
            title: "CASE WHEN 动态生成 grade 等级列", tag: st.tag, tagKind: st.done ? "ok" : "", wrapClass: st.done ? "is-result" : "",
            cols: [{ key: "name", label: "name" }, { key: "score", label: "score" }, { key: "hit", label: "命中分支" }, { key: "grade", label: "grade", cls: "col-idx" }],
            rows: st.rows
          }) + SqlUI.cli(st.cmd, st.cli) + '</div>';
      }
    });

    function buildSteps() {
      return [
        {
          line: 3, skelLine: 1,
          title: "1. 匹配 WHEN score >= 90 → 'A 优秀'",
          detail: "王浩(95)、张琳(92) 命中第一条分支后立刻短路返回 'A 优秀'，不再往下判断。",
          vars: { rule: ">= 90", hits: 2 },
          state: {
            tag: "分支 1 命中",
            rows: [
              { cls: "row-match", cells: { name: "王浩", score: 95, hit: "WHEN >=90", grade: "A 优秀" } },
              { cls: "row-match", cells: { name: "张琳", score: 92, hit: "WHEN >=90", grade: "A 优秀" } },
              { cells: { name: "张伟", score: 88, hit: "待匹配...", grade: "—" } },
              { cells: { name: "李敏", score: 76, hit: "待匹配...", grade: "—" } },
              { cells: { name: "赵雷", score: 54, hit: "待匹配...", grade: "—" } }
            ],
            cmd: "WHEN score >= 90 THEN 'A 优秀'",
            cli: [{ kind: "ok", text: "✓ 2 行命中 A 优秀" }]
          }
        },
        {
          line: 4, skelLine: 1,
          title: "2. 匹配 WHEN score >= 80 → 'B 良好'",
          detail: "张伟(88) 不满足 >=90，继续往下命中 >=80 得到 'B 良好'。",
          vars: { rule: ">= 80", hits: 1 },
          state: {
            tag: "分支 2 命中",
            rows: [
              { cells: { name: "王浩", score: 95, hit: "WHEN >=90", grade: "A 优秀" } },
              { cells: { name: "张琳", score: 92, hit: "WHEN >=90", grade: "A 优秀" } },
              { cls: "row-match", cells: { name: "张伟", score: 88, hit: "WHEN >=80", grade: "B 良好" } },
              { cells: { name: "李敏", score: 76, hit: "待匹配...", grade: "—" } },
              { cells: { name: "赵雷", score: 54, hit: "待匹配...", grade: "—" } }
            ],
            cmd: "WHEN score >= 80 THEN 'B 良好'",
            cli: [{ kind: "ok", text: "✓ 张伟 命中 B 良好" }]
          }
        },
        {
          line: 6, skelLine: 2,
          title: "3. 匹配 >=60 与 ELSE 兜底生成完整等级表",
          detail: "李敏(76) 得 'C 及格'，赵雷(54) 落入 ELSE 分支得 'D 需补考'。",
          vars: { done: "5/5 行" },
          telemetry: { alert: false, text: "✓ 全部 5 名学生完成动态分档打标！" },
          state: {
            done: true, tag: "5 rows in set",
            rows: [
              { cls: "row-match", cells: { name: "王浩", score: 95, hit: "WHEN >=90", grade: "A 优秀" } },
              { cls: "row-match", cells: { name: "张琳", score: 92, hit: "WHEN >=90", grade: "A 优秀" } },
              { cls: "row-match", cells: { name: "张伟", score: 88, hit: "WHEN >=80", grade: "B 良好" } },
              { cls: "row-scan", cells: { name: "李敏", score: 76, hit: "WHEN >=60", grade: "C 及格" } },
              { cls: "row-danger", cells: { name: "赵雷", score: 54, hit: "ELSE", grade: "D 需补考" } }
            ],
            cmd: "SELECT name, score, CASE WHEN ... END AS grade FROM students;",
            cli: [{ kind: "ok", text: "5 rows in set (0.00 sec)" }]
          }
        }
      ];
    }

    player.setSteps(buildSteps());
    return player;
  };

  /* ═══════════════════════════════════════════════════════════════
     LAB 6-1: ROW_NUMBER / RANK / DENSE_RANK (window-fn/row-rank)
     ═══════════════════════════════════════════════════════════════ */
  DSL.LABS["window-fn/row-rank"] = function (mount, sublab) {
    var player = new DSL.Player({
      sublab: sublab,
      mount: mount,
      setupToolbar: function (bar, pl) {
        bar.appendChild(SqlUI.btn("▶ 对比三种并列排名函数", "run", function () { pl.setSteps(buildSteps(), true); }));
      },
      renderCanvas: function (st, step, pl) {
        pl.elCanvas.innerHTML = '<div class="sql-stage">' +
          SqlUI.table({
            title: "同分数据 [95, 88, 88, 80] 窗口排位对比", tag: st.tag, tagKind: "ok", wrapClass: "is-result",
            cols: [
              { key: "name", label: "name" },
              { key: "score", label: "score" },
              { key: "rn", label: "ROW_NUMBER()", cls: st.col === "rn" ? "col-idx" : "" },
              { key: "rnk", label: "RANK()", cls: st.col === "rnk" ? "col-idx" : "" },
              { key: "drnk", label: "DENSE_RANK()", cls: st.col === "drnk" ? "col-idx" : "" }
            ],
            rows: st.rows
          }) + SqlUI.cli(st.cmd, st.cli) + '</div>';
      }
    });

    function buildSteps() {
      return [
        {
          line: 2, skelLine: 1,
          title: "1. ROW_NUMBER()：绝对唯一连续编号 1, 2, 3, 4",
          detail: "即使张伟和陈雪都是 88 分，ROW_NUMBER 也强行编成 2 和 3，适合严格分页去重。",
          vars: { seq: "1, 2, 3, 4" },
          state: {
            col: "rn", tag: "ROW_NUMBER()",
            rows: [
              { cells: { name: "王浩", score: 95, rn: 1, rnk: "—", drnk: "—" } },
              { cls: "row-scan", cells: { name: "张伟", score: 88, rn: 2, rnk: "—", drnk: "—" } },
              { cls: "row-scan", cells: { name: "陈雪", score: 88, rn: 3, rnk: "—", drnk: "—" } },
              { cells: { name: "李敏", score: 80, rn: 4, rnk: "—", drnk: "—" } }
            ],
            cmd: "ROW_NUMBER() OVER (ORDER BY score DESC) AS rn",
            cli: [{ kind: "dim", text: "同分不并列，强行唯一递增: 1, 2, 3, 4" }]
          }
        },
        {
          line: 3, skelLine: 1,
          title: "2. RANK()：并列占用名次，后续跳号 1, 2, 2, 4",
          detail: "两个 88 分并列第 2 名，于是李敏(80 分) 直接跳过第 3 名变成第 4 名！",
          vars: { seq: "1, 2, 2, 4" },
          state: {
            col: "rnk", tag: "RANK() 跳号",
            rows: [
              { cells: { name: "王浩", score: 95, rn: 1, rnk: 1, drnk: "—" } },
              { cls: "row-match", cells: { name: "张伟", score: 88, rn: 2, rnk: 2, drnk: "—" } },
              { cls: "row-match", cells: { name: "陈雪", score: 88, rn: 3, rnk: 2, drnk: "—" } },
              { cls: "row-danger", cells: { name: "李敏", score: 80, rn: 4, rnk: 4, drnk: "—" }, badge: { col: "rnk", kind: "no", text: "跳号!" } }
            ],
            cmd: "RANK() OVER (ORDER BY score DESC) AS rnk",
            cli: [{ kind: "ok", text: "奥运领奖台式并列: 1, 2, 2, 4" }]
          }
        },
        {
          line: 4, skelLine: 2,
          title: "3. DENSE_RANK()：并列但不跳号 1, 2, 2, 3",
          detail: "两个 88 分并列第 2 名，下一个 80 分紧跟为第 3 名，最适合求“前 N 档成绩”。",
          vars: { seq: "1, 2, 2, 3" },
          telemetry: { alert: false, text: "✓ 三大排名函数一眼区分：1234 / 1224 / 1223！" },
          state: {
            col: "drnk", tag: "DENSE_RANK() 紧凑",
            rows: [
              { cls: "row-match", cells: { name: "王浩", score: 95, rn: 1, rnk: 1, drnk: 1 } },
              { cls: "row-match", cells: { name: "张伟", score: 88, rn: 2, rnk: 2, drnk: 2 } },
              { cls: "row-match", cells: { name: "陈雪", score: 88, rn: 3, rnk: 2, drnk: 2 } },
              { cls: "row-match", cells: { name: "李敏", score: 80, rn: 4, rnk: 4, drnk: 3 }, badge: { col: "drnk", kind: "ok", text: "不跳号" } }
            ],
            cmd: "SELECT name, score, ROW_NUMBER()..., RANK()..., DENSE_RANK()... FROM students;",
            cli: [{ kind: "ok", text: "4 rows in set (明细全部保留，零行压缩)" }]
          }
        }
      ];
    }

    player.setSteps(buildSteps());
    return player;
  };

  /* ═══════════════════════════════════════════════════════════════
     LAB 6-2: SUM() OVER 累计求和与 LAG (window-fn/lag-sum)
     ═══════════════════════════════════════════════════════════════ */
  DSL.LABS["window-fn/lag-sum"] = function (mount, sublab) {
    var player = new DSL.Player({
      sublab: sublab,
      mount: mount,
      setupToolbar: function (bar, pl) {
        bar.appendChild(SqlUI.btn("▶ 逐月累加计算", "run", function () { pl.setSteps(buildSteps(), true); }));
      },
      renderCanvas: function (st, step, pl) {
        pl.elCanvas.innerHTML = '<div class="sql-stage">' +
          SqlUI.table({
            title: "monthly_sales 月度营收与累计总额", tag: st.tag, tagKind: "ok", wrapClass: "is-result",
            cols: [
              { key: "month", label: "month" },
              { key: "rev", label: "revenue" },
              { key: "prev", label: "LAG(1)", cls: "col-hl" },
              { key: "diff", label: "环比 diff" },
              { key: "run", label: "SUM() OVER 累计", cls: "col-idx" }
            ],
            rows: st.rows
          }) + SqlUI.cli(st.cmd, st.cli) + '</div>';
      }
    });

    function buildSteps() {
      return [
        {
          line: 2, skelLine: 1,
          title: "1. 第 1 月：无前驱行，LAG 默认返回 NULL / 0",
          detail: "2025-01 营收 100 万，前面没有上月数据，累计总额 running_total = 100。",
          vars: { month: "2025-01", running: 100 },
          state: {
            tag: "计算至第 1 月",
            rows: [
              { cls: "row-match", cells: { month: "2025-01", rev: 100, prev: null, diff: "+100", run: 100 } },
              { cells: { month: "2025-02", rev: 150, prev: "—", diff: "—", run: "—" } },
              { cells: { month: "2025-03", rev: 120, prev: "—", diff: "—", run: "—" } },
              { cells: { month: "2025-04", rev: 200, prev: "—", diff: "—", run: "—" } }
            ],
            cmd: "LAG(revenue, 1) OVER (ORDER BY month)",
            cli: [{ kind: "dim", text: "首行无前驱，LAG(revenue, 1, 0) 会用 0 代替 NULL" }]
          }
        },
        {
          line: 3, skelLine: 1,
          title: "2. 第 2、3 月：自动拉取上月值算环比并持续累加",
          detail: "2 月较 1 月 +50 (累计 250)；3 月回落 -30 (累计 370)。",
          vars: { month: "2025-03", running: 370 },
          state: {
            tag: "计算至第 3 月",
            rows: [
              { cells: { month: "2025-01", rev: 100, prev: null, diff: "+100", run: 100 } },
              { cls: "row-match", cells: { month: "2025-02", rev: 150, prev: 100, diff: "+50", run: 250 } },
              { cls: "row-danger", cells: { month: "2025-03", rev: 120, prev: 150, diff: "-30", run: 370 } },
              { cells: { month: "2025-04", rev: 200, prev: "—", diff: "—", run: "—" } }
            ],
            cmd: "revenue - LAG(revenue, 1, 0) OVER (ORDER BY month) AS diff",
            cli: [{ kind: "ok", text: "✓ 无需自连接 JOIN，一行 SQL 直接算出环比！" }]
          }
        },
        {
          line: 4, skelLine: 2,
          title: "3. 第 4 月：SUM() OVER 累计营收达到 570 万",
          detail: "每行既保留自身当月金额，又贴上了截至当月的 running_total 滚动累计值！",
          vars: { total: 570 },
          telemetry: { alert: false, text: "✓ 累计总额 100+150+120+200 = 570！" },
          state: {
            tag: "4 rows in set",
            rows: [
              { cells: { month: "2025-01", rev: 100, prev: null, diff: "+100", run: 100 } },
              { cells: { month: "2025-02", rev: 150, prev: 100, diff: "+50", run: 250 } },
              { cells: { month: "2025-03", rev: 120, prev: 150, diff: "-30", run: 370 } },
              { cls: "row-match", cells: { month: "2025-04", rev: 200, prev: 120, diff: "+80", run: 570 }, badge: { col: "run", kind: "ok", text: "总计" } }
            ],
            cmd: "SELECT month, revenue, LAG(...), SUM(revenue) OVER (ORDER BY month) FROM monthly_sales;",
            cli: [{ kind: "ok", text: "4 rows in set (0.00 sec)" }]
          }
        }
      ];
    }

    player.setSteps(buildSteps());
    return player;
  };

  /* ═══════════════════════════════════════════════════════════════
     LAB 7-1: CREATE INDEX & EXPLAIN (index-explain/btree-lookup)
     ═══════════════════════════════════════════════════════════════ */
  DSL.LABS["index-explain/btree-lookup"] = function (mount, sublab) {
    var player = new DSL.Player({
      sublab: sublab,
      mount: mount,
      setupToolbar: function (bar, pl) {
        bar.appendChild(SqlUI.btn("💥 优化前: 全表扫描 type=ALL", "bug", function () { pl.setSteps(buildSteps("all"), true); }));
        bar.appendChild(SqlUI.btn("⚡ 优化后: 索引直达 type=ref", "run", function () { pl.setSteps(buildSteps("ref"), true); }));
      },
      renderCanvas: function (st, step, pl) {
        pl.elCanvas.innerHTML = '<div class="sql-stage">' +
          SqlUI.table({
            title: "EXPLAIN 执行计划对比", tag: st.tag, tagKind: step.isBug ? "bad" : "ok", wrapClass: step.isBug ? "is-danger" : "is-result",
            cols: [{ key: "type", label: "type" }, { key: "key", label: "key (命中索引)" }, { key: "rows", label: "rows (扫描行数)" }, { key: "extra", label: "Extra" }],
            rows: st.explainRows
          }) +
          SqlUI.cli(st.cmd, st.cli) + '</div>';
      }
    });

    function buildSteps(mode) {
      if (mode === "all") {
        return [{
          line: 2, isBug: true, skelLine: 1,
          title: "💥 无索引：type=ALL，被迫全表扫描 100,000 行！",
          detail: "user_id 列没有目录索引，MySQL 只能把整张 orders 表从第 1 行翻到第 10 万行。",
          vars: { type: "ALL", key: "NULL", rows: 100000 },
          telemetry: { alert: true, text: "💥 警告：检测到全表扫描 type=ALL (rows=100,000)！" },
          state: {
            tag: "慢查询 · 全表扫",
            explainRows: [{ cls: "row-danger", cells: { type: "ALL", key: null, rows: "100,000", extra: "Using where" } }],
            cmd: "EXPLAIN SELECT * FROM orders WHERE user_id = 1042;",
            cli: [{ kind: "err", text: "扫描 100,000 行，仅返回 2 行 — 极度浪费磁盘 I/O！" }]
          }
        }];
      }
      return [
        {
          line: 5, skelLine: 2,
          title: "1. CREATE INDEX idx_user_id ON orders (user_id)",
          detail: "为 user_id 列构建有序 B+ 树二级索引，相当于给厚书加上按 user_id 排好序的目录。",
          vars: { index: "idx_user_id" },
          state: {
            tag: "索引构建中...",
            explainRows: [{ cls: "row-scan", cells: { type: "DDL", key: "idx_user_id", rows: "B+树就绪", extra: "已排序" } }],
            cmd: "CREATE INDEX idx_user_id ON orders (user_id);",
            cli: [{ kind: "ok", text: "Query OK, 0 rows affected · 二级索引已生效" }]
          }
        },
        {
          line: 8, skelLine: 3,
          title: "2. 再次 EXPLAIN：type=ref，rows 从 100,000 骤降至 2 行！",
          detail: "MySQL 直接沿索引定位到 user_id=1042 的那 2 条记录，查询速度提升数百倍！",
          vars: { type: "ref", key: "idx_user_id", rows: 2 },
          telemetry: { alert: false, text: "✓ 扫描行数从 100,000 → 2 行！" },
          state: {
            tag: "极速命中索引",
            explainRows: [{ cls: "row-match", cells: { type: "ref", key: "idx_user_id", rows: "2", extra: "Using index condition" }, badge: { col: "rows", kind: "ok", text: "降 50000×" } }],
            cmd: "EXPLAIN SELECT * FROM orders WHERE user_id = 1042;",
            cli: [{ kind: "ok", text: "1 row in set · type=ref, key=idx_user_id, rows=2" }]
          }
        }
      ];
    }

    player.setSteps(buildSteps("ref"));
    return player;
  };

  /* ═══════════════════════════════════════════════════════════════
     LAB 7-2: 联合索引最左前缀法则 (index-explain/leftmost-prefix)
     ═══════════════════════════════════════════════════════════════ */
  DSL.LABS["index-explain/leftmost-prefix"] = function (mount, sublab) {
    var player = new DSL.Player({
      sublab: sublab,
      mount: mount,
      setupToolbar: function (bar, pl) {
        bar.appendChild(SqlUI.btn("▶ 逐条检验 3 个 WHERE 案例", "run", function () { pl.setSteps(buildSteps(), true); }));
      },
      renderCanvas: function (st, step, pl) {
        pl.elCanvas.innerHTML = '<div class="sql-stage">' +
          SqlUI.table({
            title: "联合索引 idx_das (dept, age, score) 命中矩阵", tag: st.tag, tagKind: step.isBug ? "bad" : "ok", wrapClass: step.isBug ? "is-danger" : "is-result",
            cols: [{ key: "sql", label: "WHERE 条件" }, { key: "cols", label: "命中索引列" }, { key: "type", label: "EXPLAIN type" }],
            rows: st.rows
          }) + SqlUI.cli(st.cmd, st.cli) + '</div>';
      }
    });

    function buildSteps() {
      return [
        {
          line: 3, skelLine: 2,
          title: "案例 1：dept='后端' AND age=22 AND score=90 → 全命中！",
          detail: "从最左列 dept 开始连续等值匹配，3 列全部参与 B+ 树精确定位 (ref)。",
          vars: { hitCols: "3/3", type: "ref" },
          state: {
            tag: "3 列全命中",
            rows: [{ cls: "row-match", cells: { sql: "dept='后端' AND age=22 AND score=90", cols: "dept, age, score", type: "ref (极快)" } }],
            cmd: "EXPLAIN SELECT * FROM students WHERE dept='后端' AND age=22 AND score=90;",
            cli: [{ kind: "ok", text: "✓ 最左前缀完整连续，3 列全部生效！" }]
          }
        },
        {
          line: 5, isBug: true, skelLine: 2,
          title: "💥 案例 2：age=22 AND score=90（跳过首列 dept）→ 索引失效！",
          detail: "联合索引先按 dept 排好序，没给 dept 条件无法定位起点，直接退化为 type=ALL 全表扫描！",
          vars: { hitCols: "0/3", type: "ALL 💥" },
          telemetry: { alert: true, text: "💥 最左前缀断裂：跳过首列 dept 导致索引失效！" },
          state: {
            tag: "索引失效!",
            rows: [
              { cells: { sql: "dept='后端' AND age=22 AND score=90", cols: "dept, age, score", type: "ref" } },
              { cls: "row-danger", cells: { sql: "age=22 AND score=90", cols: "无 (缺首列 dept)", type: "ALL (全表扫)" }, badge: { col: "type", kind: "no", text: "失效!" } }
            ],
            cmd: "EXPLAIN SELECT * FROM students WHERE age=22 AND score=90;",
            cli: [{ kind: "err", text: "key = NULL · 缺失最左列 dept，B+ 树无法定位！" }]
          }
        },
        {
          line: 7, skelLine: 2,
          title: "案例 3：dept='后端' AND age > 20 AND score=90 → 范围截断",
          detail: "dept 精确匹配 + age 范围扫描，但遇到 `>` 后面的 score 列无法继续走索引精确定位。",
          vars: { hitCols: "2/3 (截断)", type: "range" },
          state: {
            tag: "部分命中 (range)",
            rows: [
              { cells: { sql: "dept='后端' AND age=22 AND score=90", cols: "dept, age, score", type: "ref" } },
              { cls: "row-drop", cells: { sql: "age=22 AND score=90", cols: "无 (缺首列 dept)", type: "ALL" } },
              { cls: "row-scan", cells: { sql: "dept='后端' AND age>20 AND score=90", cols: "dept, age (score 被截断)", type: "range" }, badge: { col: "cols", kind: "lock", text: "范围截断" } }
            ],
            cmd: "EXPLAIN SELECT * FROM students WHERE dept='后端' AND age > 20 AND score=90;",
            cli: [{ kind: "ok", text: "type=range · 范围条件之后的列不再参与索引二分定位" }]
          }
        }
      ];
    }

    player.setSteps(buildSteps());
    return player;
  };

  /* ═══════════════════════════════════════════════════════════════
     LAB 8-1: BEGIN / SAVEPOINT / ROLLBACK / COMMIT (tx-lock/acid-rollback)
     ═══════════════════════════════════════════════════════════════ */
  DSL.LABS["tx-lock/acid-rollback"] = function (mount, sublab) {
    var player = new DSL.Player({
      sublab: sublab,
      mount: mount,
      setupToolbar: function (bar, pl) {
        bar.appendChild(SqlUI.btn("💥 异常中断 → ROLLBACK 回滚", "bug", function () { pl.setSteps(buildSteps("rollback"), true); }));
        bar.appendChild(SqlUI.btn("✓ 正常转账 → COMMIT 落盘", "run", function () { pl.setSteps(buildSteps("commit"), true); }));
      },
      renderCanvas: function (st, step, pl) {
        pl.elCanvas.innerHTML = '<div class="sql-stage">' +
          SqlUI.table({
            title: "accounts 账户余额账本 (总资金守恒 1000 元)", tag: st.tag, tagKind: step.isBug ? "bad" : "ok", wrapClass: step.isBug ? "is-danger" : (st.done ? "is-result" : ""),
            cols: [{ key: "id", label: "id" }, { key: "owner", label: "owner" }, { key: "balance", label: "balance (元)", cls: "col-idx" }, { key: "txState", label: "状态" }],
            rows: st.rows
          }) + SqlUI.cli(st.cmd, st.cli) + '</div>';
      }
    });

    function buildSteps(mode) {
      var steps = [
        {
          line: 1, skelLine: 1,
          title: "1. START TRANSACTION：记录事务起点快照 (总余额=1000)",
          detail: "Alice=600，Bob=400。事务开启后所有修改都暂存并写入 Undo Log 以便随时反悔。",
          vars: { total: 1000, tx: "ACTIVE" },
          state: {
            tag: "事务已开启",
            rows: [
              { cells: { id: 1, owner: "Alice", balance: 600, txState: "已拍快照" } },
              { cells: { id: 2, owner: "Bob", balance: 400, txState: "已拍快照" } }
            ],
            cmd: "START TRANSACTION;",
            cli: [{ kind: "dim", text: "Query OK, 0 rows affected (总余额 600 + 400 = 1000)" }]
          }
        },
        {
          line: 2, skelLine: 2,
          title: "2. UPDATE 扣除 Alice 200 元（600 → 400，暂未提交）",
          detail: "此时钱从 Alice 账上扣了但还没进 Bob 账户，其他并发会话仍看不到这一中间态！",
          vars: { alice: 400, bob: 400, uncommitted: true },
          state: {
            tag: "未提交修改中",
            rows: [
              { cls: "row-scan", cells: { id: 1, owner: "Alice", balance: "600 → 400", txState: "未提交 (-200)" }, cellCls: { balance: "cell-mod" } },
              { cells: { id: 2, owner: "Bob", balance: 400, txState: "待入账" } }
            ],
            cmd: "UPDATE accounts SET balance = balance - 200 WHERE id = 1;",
            cli: [{ kind: "dim", text: "Query OK, 1 row affected (Undo Log 已记住原值 600)" }]
          }
        }
      ];

      if (mode === "rollback") {
        steps.push({
          line: 6, isBug: true, skelLine: 3,
          title: "3. 💥 入账前发生异常 → ROLLBACK 一键撤销，Alice 复原 600！",
          detail: "多亏原子性 (Atomicity)：整笔事务回到起点，Alice 不会白丢 200 元，总余额依然守恒 1000！",
          vars: { alice: 600, bob: 400, tx: "ROLLED BACK" },
          telemetry: { alert: false, text: "✓ ROLLBACK 成功撤销半成品修改，资金 100% 守恒！" },
          state: {
            tag: "已回滚复原",
            rows: [
              { cls: "row-match", cells: { id: 1, owner: "Alice", balance: "400 → 600", txState: "已回滚复原" }, badge: { col: "balance", kind: "ok", text: "守恒" } },
              { cells: { id: 2, owner: "Bob", balance: 400, txState: "未受影响" } }
            ],
            cmd: "ROLLBACK;",
            cli: [{ kind: "ok", text: "Query OK · Alice=600, Bob=400 (总余额 1000 守恒!)" }]
          }
        });
      } else {
        steps.push(
          {
            line: 4, skelLine: 2,
            title: "3. UPDATE 为 Bob 入账 200 元（400 → 600）",
            detail: "借贷双方都完成更新，总余额恢复 400 + 600 = 1000。",
            vars: { alice: 400, bob: 600 },
            state: {
              tag: "双方已更新",
              rows: [
                { cls: "row-match", cells: { id: 1, owner: "Alice", balance: 400, txState: "-200" } },
                { cls: "row-match", cells: { id: 2, owner: "Bob", balance: "400 → 600", txState: "+200" }, cellCls: { balance: "cell-mod" } }
              ],
              cmd: "UPDATE accounts SET balance = balance + 200 WHERE id = 2;",
              cli: [{ kind: "ok", text: "Query OK, 1 row affected (400 + 600 = 1000)" }]
            }
          },
          {
            line: 7, skelLine: 3,
            title: "4. COMMIT 持久落盘：转账原子生效！",
            detail: "Redo Log 刷盘，所有其他事务从此刻起同时看到 Alice=400、Bob=600。",
            vars: { tx: "COMMITTED", total: 1000 },
            telemetry: { alert: false, text: "✓ 事务 COMMIT 完成，ACID 四性全部满足！" },
            state: {
              done: true, tag: "已提交落盘",
              rows: [
                { cls: "row-match", cells: { id: 1, owner: "Alice", balance: 400, txState: "COMMITTED" } },
                { cls: "row-match", cells: { id: 2, owner: "Bob", balance: 600, txState: "COMMITTED" } }
              ],
              cmd: "COMMIT;",
              cli: [{ kind: "ok", text: "Query OK, 0 rows affected · 持久保存 Alice=400, Bob=600" }]
            }
          }
        );
      }
      return steps;
    }

    player.setSteps(buildSteps("rollback"));
    return player;
  };

  /* ═══════════════════════════════════════════════════════════════
     LAB 8-2: SELECT ... FOR UPDATE 行锁与死锁 (tx-lock/row-lock)
     ═══════════════════════════════════════════════════════════════ */
  DSL.LABS["tx-lock/row-lock"] = function (mount, sublab) {
    var player = new DSL.Player({
      sublab: sublab,
      mount: mount,
      setupToolbar: function (bar, pl) {
        bar.appendChild(SqlUI.btn("💥 演示交叉加锁死锁 (1213)", "bug", function () { pl.setSteps(buildSteps("deadlock"), true); }));
        bar.appendChild(SqlUI.btn("✓ 同序加锁无死锁排队", "run", function () { pl.setSteps(buildSteps("safe"), true); }));
      },
      renderCanvas: function (st, step, pl) {
        pl.elCanvas.innerHTML = '<div class="sql-stage">' +
          SqlUI.table({
            title: "InnoDB 行级排他锁 (X Lock) 实时占用表", tag: st.tag, tagKind: step.isBug ? "bad" : "ok", wrapClass: step.isBug ? "is-danger" : "is-result",
            cols: [{ key: "row", label: "数据行" }, { key: "holder", label: "当前持锁事务" }, { key: "waiter", label: "阻塞等待事务" }],
            rows: st.rows
          }) + SqlUI.cli(st.cmd, st.cli) + '</div>';
      }
    });

    function buildSteps(mode) {
      if (mode === "deadlock") {
        return [
          {
            line: 2, skelLine: 1,
            title: "1. T1 锁住 id=1，同时 T2 锁住 id=2",
            detail: "两个事务各自成功拿到了对方下一步正要申请的那把行锁。",
            vars: { T1_holds: "id=1", T2_holds: "id=2" },
            state: {
              tag: "各自持锁",
              rows: [
                { cls: "row-scan", cells: { row: "accounts id=1", holder: "T1 (X Lock)", waiter: "无" } },
                { cls: "row-scan", cells: { row: "accounts id=2", holder: "T2 (X Lock)", waiter: "无" } }
              ],
              cmd: "T1: lock(id=1)  |  T2: lock(id=2)",
              cli: [{ kind: "dim", text: "目前尚无冲突，但交叉隐患已埋下..." }]
            }
          },
          {
            line: 6, isBug: true, skelLine: 2,
            title: "2. 💥 T1 等 id=2，T2 等 id=1 → 死锁环形成，ERROR 1213！",
            detail: "InnoDB 死锁检测器瞬间发现 T1→T2→T1 循环等待，主动回滚代价更小的 T2 让 T1 顺利完成。",
            vars: { error: "1213 Deadlock", victim: "T2 rolled back" },
            telemetry: { alert: true, text: "💥 死锁环被 InnoDB 检测并自动回滚 T2 解开！" },
            state: {
              tag: "DEADLOCK 1213!",
              rows: [
                { cls: "row-danger", cells: { row: "accounts id=1", holder: "T1 (X Lock)", waiter: "T2 等待 T1!" }, badge: { col: "waiter", kind: "no", text: "环路!" } },
                { cls: "row-danger", cells: { row: "accounts id=2", holder: "T2 (X Lock)", waiter: "T1 等待 T2!" }, badge: { col: "waiter", kind: "no", text: "环路!" } }
              ],
              cmd: "T1: SELECT ... id=2 FOR UPDATE;  |  T2: SELECT ... id=1 FOR UPDATE;",
              cli: [{ kind: "err", text: "ERROR 1213 (40001): Deadlock found when trying to get lock; try restarting transaction" }]
            }
          }
        ];
      }
      return [
        {
          line: 2, skelLine: 1,
          title: "1. T1 与 T2 均按统一顺序先申请 id=1 的锁",
          detail: "T1 先抢到 id=1 排他锁，T2 在门外安静排队等待；没有形成交叉环。",
          vars: { T1: "持锁", T2: "排队等待" },
          state: {
            tag: "顺序排队中",
            rows: [
              { cls: "row-scan", cells: { row: "accounts id=1", holder: "T1 (X Lock)", waiter: "T2 排队等待" } },
              { cells: { row: "accounts id=2", holder: "空闲", waiter: "无" } }
            ],
            cmd: "T1: FOR UPDATE (id=1)  |  T2: FOR UPDATE (id=1) -> waiting...",
            cli: [{ kind: "dim", text: "同序加锁杜绝了循环等待" }]
          }
        },
        {
          line: 7, skelLine: 2,
          title: "2. T1 COMMIT 释放锁，T2 立即接棒执行成功！",
          detail: "两个事务串行安全完成了资金修改，零死锁、零报错。",
          vars: { deadlock: false, status: "OK" },
          telemetry: { alert: false, text: "✓ 统一加锁顺序 (id=1 → id=2) 彻底根除交叉死锁！" },
          state: {
            tag: "全部安全提交",
            rows: [
              { cls: "row-match", cells: { row: "accounts id=1", holder: "已释放 → T2 完成", waiter: "无" } },
              { cls: "row-match", cells: { row: "accounts id=2", holder: "已释放 → T2 完成", waiter: "无" } }
            ],
            cmd: "COMMIT;",
            cli: [{ kind: "ok", text: "✓ T1 与 T2 均已顺利 COMMIT，零死锁！" }]
          }
        }
      ];
    }

    player.setSteps(buildSteps("safe"));
    return player;
  };
})(window);
