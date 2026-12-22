/* ═══════════════════════════════════════════════════════════════
   MySQL 语句实战实验室 — Curriculum Metadata (8 Chapters / 16 Sublabs)
   ═══════════════════════════════════════════════════════════════ */
(function (global) {
  "use strict";
  var DSL = global.DSL;

  DSL.MODULES = [
    { id: "mysql-a", title: "模块 A · 建表、增删改与单表/多表查询" },
    { id: "mysql-b", title: "模块 B · 函数、窗口函数、索引与事务" }
  ];

  DSL.CHAPTERS = [
    /* ══════════════ 01 ══════════════ */
    {
      id: "ddl-dml",
      num: "01",
      moduleId: "mysql-a",
      title: "建表 DDL 与增删改 DML",
      motto: "一切数据操作始于一张约束清晰的表：先定字段与主键，再安全执行 INSERT / UPDATE / DELETE。",
      emblem: "CREATE / CRUD",
      sublabs: [
        {
          id: "create-table",
          title: "CREATE / ALTER TABLE 建表与约束",
          stageTitle: "表结构搭建 · 字段类型、主键、唯一与非空约束逐列成型",
          badgeType: "MySQL DDL",
          funcName: "CREATE TABLE students (...)",
          fileName: "01_ddl_students.sql",
          code: [
            "CREATE TABLE students (",
            "  id      INT PRIMARY KEY AUTO_INCREMENT,",
            "  name    VARCHAR(30) NOT NULL,",
            "  email   VARCHAR(60) UNIQUE,",
            "  dept    VARCHAR(20) DEFAULT '未分配',",
            "  score   DECIMAL(5,2) CHECK (score BETWEEN 0 AND 100)",
            ");",
            "ALTER TABLE students ADD COLUMN status TINYINT DEFAULT 1;"
          ],
          skeletonCode: [
            "CREATE TABLE students (",
            "  -- TODO 1: 定义自增主键 id",
            "  -- TODO 2: name 非空、email 唯一、dept 默认值",
            "  -- TODO 3: 增加 score 字段与 ALTER TABLE 新增 status 列",
            ");"
          ],
          quiz: {
            q: "在 MySQL 中，给 `email` 字段加上 `UNIQUE` 约束后，如果再次插入一条 `email` 完全相同的新记录，会发生什么？",
            options: [
              "静默覆盖旧记录的邮箱",
              "MySQL 直接报错 Duplicate entry 并拒绝写入",
              "自动在邮箱末尾追加 _2",
              "忽略 UNIQUE 约束照常插入"
            ],
            answer: 1,
            rightFeedback: "正确！UNIQUE 唯一约束会创建唯一索引，重复写入会被引擎拦截并抛出 1062 Duplicate entry 错误。",
            wrongFeedback: "UNIQUE 约束就是为了防止重复值写入，不会静默覆盖或自动改名。"
          },
          practice: [
            "在本地 MySQL 执行 `DESC students;` 和 `SHOW CREATE TABLE students;` 查看最终表结构与约束。",
            "对比 `CHAR(10)`（定长）与 `VARCHAR(10)`（变长）在存储学号与姓名时的差异。",
            "练习用 `ALTER TABLE students MODIFY COLUMN name VARCHAR(50) NOT NULL;` 扩宽字段。"
          ]
        },
        {
          id: "crud",
          title: "INSERT / UPDATE / DELETE 增删改",
          stageTitle: "行级实时变更 · 新增行、改写单元格与漏写 WHERE 的全表灾难",
          badgeType: "MySQL DML",
          funcName: "INSERT / UPDATE / DELETE",
          fileName: "02_dml_crud.sql",
          code: [
            "INSERT INTO students (id, name, dept, score)",
            "VALUES (5, '林可', '后端', 91);",
            "UPDATE students",
            "SET score = 95, dept = '算法'",
            "WHERE id = 2;",
            "DELETE FROM students",
            "WHERE score < 60;",
            "-- [危险] 漏写 WHERE 会更新/清空整张表!"
          ],
          skeletonCode: [
            "-- TODO 1: 用 INSERT INTO ... VALUES 插入一条新学生记录",
            "-- TODO 2: 用 UPDATE ... SET ... WHERE 精准修改单行",
            "-- TODO 3: 用 DELETE FROM ... WHERE 删除指定行"
          ],
          quiz: {
            q: "执行 `UPDATE students SET score = 0;`（忘记写 `WHERE` 子句）时，MySQL 会怎么执行？",
            options: [
              "因为没有 WHERE 自动只改第一行",
              "报错拒绝执行且数据完全不变",
              "在未开启 safe updates 时，把整张表所有行的 score 全部改成 0！",
              "只修改刚刚插入的那一行"
            ],
            answer: 2,
            rightFeedback: "对！生产事故高发操作之一！执行 UPDATE/DELETE 前务必先用相同 WHERE 条件 SELECT 确认命中行数，并保持 `sql_safe_updates` 开启。",
            wrongFeedback: "如果不带 WHERE，MySQL 默认会对全表每一行生效（除非开启了 safe updates 防护）。"
          },
          practice: [
            "写一条批量插入：`INSERT INTO students (name, dept, score) VALUES ('A','后端',80), ('B','前端',85);`",
            "执行 `UPDATE` 前养成先 `SELECT * FROM students WHERE ...;` 检查目标行的习惯。",
            "理解逻辑删除（`SET is_deleted = 1`）与物理删除 `DELETE` 的应用场景区别。"
          ]
        }
      ]
    },

    /* ══════════════ 02 ══════════════ */
    {
      id: "select-basic",
      num: "02",
      moduleId: "mysql-a",
      title: "单表查询 SELECT / WHERE / LIMIT",
      motto: "看懂一条 SELECT 语句的秘诀：看清每一行数据在 FROM → WHERE → SELECT → ORDER BY → LIMIT 中经历了什么。",
      emblem: "SELECT *",
      sublabs: [
        {
          id: "where-filter",
          title: "SELECT ... WHERE 条件逐行筛选",
          stageTitle: "行级筛选动画 · 哪些行保留绿灯，哪些行被划线过滤",
          badgeType: "MySQL DQL",
          funcName: "SELECT ... FROM ... WHERE",
          fileName: "03_select_where.sql",
          code: [
            "SELECT id, name, dept, score",
            "FROM students",
            "WHERE dept = '后端'",
            "  AND score >= 80",
            "  AND name LIKE '张%';"
          ],
          skeletonCode: [
            "-- TODO 1: 从 students 表选出 id, name, dept, score",
            "-- TODO 2: 用 WHERE 组合 AND / >= / LIKE 过滤目标行"
          ],
          quiz: {
            q: "在 SQL 查询 `SELECT name, score FROM students WHERE score >= 80;` 中，如果想同时筛选 `dept` 是 `'后端'` 或 `'算法'` 的学生，最简洁规范的写法是？",
            options: [
              "WHERE dept = '后端' AND dept = '算法'",
              "WHERE dept IN ('后端', '算法')",
              "WHERE dept LIKE '%后%算%'",
              "WHERE dept == ('后端' || '算法')"
            ],
            answer: 1,
            rightFeedback: "正确！`IN ('后端', '算法')` 等价于 `dept = '后端' OR dept = '算法'`，语义清晰且在 MySQL 8 中能正确走索引范围扫描。",
            wrongFeedback: "同一行的 `dept` 不可能同时等于两个不同值，所以不能用 `AND`；最简洁的是 `IN (...)`。"
          },
          practice: [
            "注意 `AND` 优先级高于 `OR`：混合使用时务必给 `OR` 条件加上括号 `(...)`。",
            "判断空值必须用 `IS NULL` / `IS NOT NULL`，不能用 `= NULL`。",
            "测试 `LIKE '张%'`（左前缀，可走索引）与 `LIKE '%张%'`（全模糊，全表扫）的区别。"
          ]
        },
        {
          id: "order-limit",
          title: "ORDER BY 排序与 LIMIT 分页",
          stageTitle: "重排行序 + 分页窗口 · 直观理解 DESC 排序与 offset, size",
          badgeType: "MySQL DQL",
          funcName: "ORDER BY ... LIMIT offset, size",
          fileName: "04_order_limit.sql",
          code: [
            "SELECT id, name, dept, score",
            "FROM students",
            "WHERE score >= 70",
            "ORDER BY score DESC, id ASC",
            "LIMIT 1, 2;  -- 跳过第 1 条，取接下来 2 条"
          ],
          skeletonCode: [
            "-- TODO 1: 过滤 score >= 70",
            "-- TODO 2: 按 score 降序、同分按 id 升序排列",
            "-- TODO 3: 用 LIMIT offset, size 截取指定页"
          ],
          quiz: {
            q: "MySQL 中 `LIMIT 1, 2` 和 `LIMIT 2 OFFSET 1` 的含义是什么？",
            options: [
              "从第 1 行开始取 2 行（不跳过任何行）",
              "跳过前 1 行，取接下来的 2 行（即第 2、第 3 行）",
              "跳过前 2 行，取第 3 行",
              "总共只扫描前 3 行就停止排序"
            ],
            answer: 1,
            rightFeedback: "满分！`LIMIT offset, count` 的第一个数字是要跳过的行数（从 0 开始计数），第二个数字是返回的最大行数。",
            wrongFeedback: "记住口诀：`LIMIT 跳过几条, 拿几条`（等价于 `LIMIT 拿几条 OFFSET 跳过几条`）。"
          },
          practice: [
            "当第 1 页与第 2 页存在相同 `score` 时，务必加上第二排序键 `id ASC`，防止翻页出现重复或漏行。",
            "第 `p` 页、每页 `size` 条的标准偏移公式是 `offset = (p - 1) * size`。",
            "思考为什么 `LIMIT 100000, 10` 会变慢？如何改用 `WHERE id > last_id LIMIT 10` 优化？"
          ]
        }
      ]
    },

    /* ══════════════ 03 ══════════════ */
    {
      id: "group-agg",
      num: "03",
      moduleId: "mysql-a",
      title: "分组聚合 GROUP BY 与 HAVING",
      motto: "WHERE 筛的是原始行，GROUP BY 把行归成桶，HAVING 筛的是整只分组桶。",
      emblem: "GROUP BY",
      sublabs: [
        {
          id: "group-by",
          title: "GROUP BY 分组桶与聚合函数",
          stageTitle: "按 dept 分桶 · 亲眼看原始表怎么聚合成 COUNT / AVG / MAX",
          badgeType: "MySQL 聚合",
          funcName: "GROUP BY dept + COUNT / AVG",
          fileName: "05_group_by.sql",
          code: [
            "SELECT dept,",
            "       COUNT(*) AS cnt,",
            "       ROUND(AVG(score), 1) AS avg_score,",
            "       MAX(score) AS top_score",
            "FROM students",
            "GROUP BY dept",
            "ORDER BY avg_score DESC;"
          ],
          skeletonCode: [
            "-- TODO 1: 按 dept 分组",
            "-- TODO 2: 计算每组人数 COUNT(*)、平均分 AVG(score) 与最高分 MAX(score)"
          ],
          quiz: {
            q: "统计每个部门的员工人数时，`COUNT(*)` 和 `COUNT(bonus)`（其中 `bonus` 允许为 `NULL`）有什么区别？",
            options: [
              "完全相同，都返回部门总人数",
              "`COUNT(*)` 统计所有行，`COUNT(bonus)` 会自动跳过 `bonus` 为 `NULL` 的行",
              "`COUNT(bonus)` 比 `COUNT(*)` 永远更大",
              "`COUNT(*)` 会自动跳过所有含 NULL 的行"
            ],
            answer: 1,
            rightFeedback: "正确！所有聚合函数（COUNT(col)、SUM、AVG、MAX、MIN）在统计指定列时都会忽略 NULL 值，唯独 COUNT(*) 计算总行数。",
            wrongFeedback: "提示：注意区分统计“整行数量”和统计“某列非 NULL 值的数量”。"
          },
          practice: [
            "在 MySQL `ONLY_FULL_GROUP_BY` 模式下，SELECT 里未聚合的列必须出现在 GROUP BY 中。",
            "试试按两个字段联合分组：`GROUP BY dept, grade`。",
            "用 `GROUP_CONCAT(name)` 把同组所有人的名字拼成一个字符串查看。"
          ]
        },
        {
          id: "having-vs-where",
          title: "WHERE vs HAVING 执行顺序对比",
          stageTitle: "双阶段过滤器 · 行先过 WHERE，成桶后再过 HAVING",
          badgeType: "MySQL 聚合",
          funcName: "WHERE (行) → GROUP BY → HAVING (组)",
          fileName: "06_where_vs_having.sql",
          code: [
            "SELECT dept, COUNT(*) AS cnt, ROUND(AVG(score), 1) AS avg_s",
            "FROM students",
            "WHERE score >= 70        -- 第 1 道闸: 先剔除不及格明细行",
            "GROUP BY dept            -- 第 2 步: 剩下的行按部门装桶",
            "HAVING COUNT(*) >= 2     -- 第 3 道闸: 过滤掉人数不足 2 的小组",
            "   AND AVG(score) >= 85;"
          ],
          skeletonCode: [
            "-- TODO 1: WHERE 先在分组前过滤掉 score < 70 的单行",
            "-- TODO 2: GROUP BY dept 分组聚合",
            "-- TODO 3: HAVING 过滤分组结果 (COUNT >= 2 且 AVG >= 85)"
          ],
          quiz: {
            q: "为什么在 MySQL 里写 `WHERE COUNT(*) >= 2` 会直接报错，而必须改写成 `HAVING COUNT(*) >= 2`？",
            options: [
              "因为 MySQL 不支持在 WHERE 里写数字",
              "因为执行顺序是 WHERE → GROUP BY → HAVING；执行 WHERE 时还没有分组，根本算不出 COUNT(*)",
              "因为 HAVING 比 WHERE 永远更快",
              "只是历史语法习惯，没有区别"
            ],
            answer: 1,
            rightFeedback: "满分理解！牢记执行顺序：FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT。聚合结果只有在分组完成后才存在！",
            wrongFeedback: "思考一下先后顺序：在还没分组的时候，怎么知道一个组有几行呢？"
          },
          practice: [
            "凡是能放在 `WHERE` 提前减少参与分组行数的条件（如时间范围、状态），优先写在 `WHERE` 中。",
            "MySQL 允许在 `HAVING` 里直接引用 `SELECT` 中定义的别名（如 `HAVING avg_s >= 85`），但 `WHERE` 不允许。",
            "在真实业务表上练习“找出近 30 天下单超过 3 次且总金额 > 500 的用户”。"
          ]
        }
      ]
    },

    /* ══════════════ 04 ══════════════ */
    {
      id: "multi-join",
      num: "04",
      moduleId: "mysql-a",
      title: "多表关联 JOIN 与子查询 / CTE",
      motto: "关系型数据库的灵魂就是把拆散在多张表里的实体，用外键条件精准拼接起来。",
      emblem: "JOIN / CTE",
      sublabs: [
        {
          id: "inner-left",
          title: "INNER JOIN vs LEFT JOIN 拼接动画",
          stageTitle: "左右两表对齐拼接 · 直观看到未匹配行何时丢弃、何时补 NULL",
          badgeType: "MySQL 关联",
          funcName: "INNER JOIN / LEFT JOIN ... ON",
          fileName: "07_join_demo.sql",
          code: [
            "SELECT s.id, s.name, d.dept_name",
            "FROM students s",
            "LEFT JOIN departments d     -- 切换为 INNER JOIN 对比结果",
            "       ON s.dept_id = d.id",
            "ORDER BY s.id ASC;"
          ],
          skeletonCode: [
            "-- TODO 1: 使用 LEFT JOIN 以 students 为主表",
            "-- TODO 2: ON s.dept_id = d.id 关联部门表",
            "-- TODO 3: 观察未分配部门的学生在两种 JOIN 下的去留"
          ],
          quiz: {
            q: "用 `students LEFT JOIN departments ON s.dept_id = d.id` 查询时，如果某位学生的 `dept_id` 是 `NULL`（尚未分配部门），结果会怎样？",
            options: [
              "该学生会被整行过滤掉",
              "该学生会被保留，且 `d.dept_name` 列自动填充为 `NULL`",
              "MySQL 会报错 Foreign key not found",
              "该学生会自动归入第一条部门记录"
            ],
            answer: 1,
            rightFeedback: "正确！LEFT JOIN 保证左表（FROM 后的表）每一行至少出现一次，右表无匹配时右表列补 NULL。",
            wrongFeedback: "提示：会丢掉未匹配行的是 INNER JOIN；LEFT JOIN 会保住左表全部记录。"
          },
          practice: [
            "高频陷阱：在 `LEFT JOIN` 中若把右表条件写在 `WHERE d.status = 1` 里，会把补 NULL 的行滤掉，使其退化成 `INNER JOIN`！",
            "反查“从未下过单的用户”：`FROM users u LEFT JOIN orders o ON u.id = o.user_id WHERE o.id IS NULL`。",
            "务必给多表关联的 `ON` 连接列（如 `dept_id`）建立索引。"
          ]
        },
        {
          id: "subquery-cte",
          title: "子查询与 WITH CTE 公共表表达式",
          stageTitle: "分步临时结果表 · 先算平均分/临时表，再让主查询引用",
          badgeType: "MySQL 进阶",
          funcName: "WITH cte AS (...) SELECT ...",
          fileName: "08_subquery_cte.sql",
          code: [
            "WITH dept_avg AS (",
            "  SELECT dept, ROUND(AVG(score), 1) AS avg_s",
            "  FROM students GROUP BY dept",
            ")",
            "SELECT s.name, s.dept, s.score, d.avg_s",
            "FROM students s",
            "JOIN dept_avg d ON s.dept = d.dept",
            "WHERE s.score > d.avg_s;"
          ],
          skeletonCode: [
            "-- TODO 1: 定义 CTE dept_avg 计算各部门平均分",
            "-- TODO 2: 主查询与 dept_avg JOIN，筛选高于本部门平均分的学生"
          ],
          quiz: {
            q: "相比多层嵌套的子查询，MySQL 8.0 引入的 `WITH cte AS (...)`（公共表表达式）最大的工程优势是什么？",
            options: [
              "可以完全代替主键索引",
              "把复杂查询拆成可读的命名中间结果集，支持在同一条 SQL 中多次复用和递归查询",
              "能自动绕过 WHERE 权限检查",
              "会永久在硬盘里创建一张实体表"
            ],
            answer: 1,
            rightFeedback: "对！CTE 仅在当前语句执行期间生效，不会污染数据库表结构，却让复杂报表 SQL 像写模块化代码一样清晰！",
            wrongFeedback: "CTE 是临时命名的查询结果集，不会创建永久实体表。"
          },
          practice: [
            "对比标量子查询 `WHERE score > (SELECT AVG(score) FROM students)` 与分部门 CTE 查询的差异。",
            "尝试用 `WITH RECURSIVE` 生成 1~10 的数字序列或展开无限级菜单树。",
            "如果子查询返回可能包含 `NULL` 的结果集，小心 `NOT IN (1, 2, NULL)` 会永远返回空集！"
          ]
        }
      ]
    },

    /* ══════════════ 05 ══════════════ */
    {
      id: "builtin-fn",
      num: "05",
      moduleId: "mysql-b",
      title: "常用函数与 CASE WHEN 分档",
      motto: "不必把脏数据全拉回后端再格式化，MySQL 内置函数直接在列值上完成清洗与打标。",
      emblem: "CASE WHEN",
      sublabs: [
        {
          id: "str-date",
          title: "字符串、日期与 NULL 处理函数",
          stageTitle: "单元格原地变换 · CONCAT / UPPER / DATE_FORMAT / COALESCE",
          badgeType: "MySQL 函数",
          funcName: "CONCAT / DATE_FORMAT / COALESCE",
          fileName: "09_builtin_fn.sql",
          code: [
            "SELECT",
            "  CONCAT(name, ' (', dept, ')') AS display_name,",
            "  COALESCE(phone, '未绑定')     AS safe_phone,",
            "  DATE_FORMAT(created_at, '%Y-%m') AS join_month",
            "FROM students;"
          ],
          skeletonCode: [
            "-- TODO 1: 使用 CONCAT 拼接姓名与部门",
            "-- TODO 2: 使用 COALESCE 将 NULL 手机号替换为 '未绑定'",
            "-- TODO 3: 使用 DATE_FORMAT 提取年月"
          ],
          quiz: {
            q: "在 MySQL 中，如果 `phone` 字段的值为 `NULL`，`CONCAT('Tel:', phone)` 会返回什么？",
            options: [
              "'Tel:NULL'",
              "'Tel:'",
              "整个表达式直接返回 NULL（任何字符串与 NULL 拼接都是 NULL）",
              "报错"
            ],
            answer: 2,
            rightFeedback: "关键细节！`CONCAT` 遇到任何一个参数是 `NULL` 就会返回 `NULL`；安全做法是 `CONCAT_WS` 或套一层 `COALESCE(phone, '')`！",
            wrongFeedback: "小心 MySQL 的三值逻辑：`CONCAT` 只要有任意参数是 `NULL`，返回值就会变成 `NULL`。"
          },
          practice: [
            "在 `WHERE` 条件中尽量不要对索引列套函数（如 `WHERE YEAR(created_at) = 2025`），而应改写为范围查询 `>= '2025-01-01' AND < '2026-01-01'`。",
            "对比 `IFNULL(a, b)`（2 个参数）与 `COALESCE(a, b, c, ...)`（标准 SQL 多参数兜底）。",
            "练习用 `DATEDIFF(NOW(), created_at)` 计算注册天数。"
          ]
        },
        {
          id: "case-when",
          title: "CASE WHEN 条件分档与行列转置",
          stageTitle: "成绩动态打标 · 逐行按顺序匹配 WHEN 分支生成等级列",
          badgeType: "MySQL 表达式",
          funcName: "CASE WHEN ... THEN ... ELSE ... END",
          fileName: "10_case_when.sql",
          code: [
            "SELECT name, score,",
            "  CASE",
            "    WHEN score >= 90 THEN 'A 优秀'",
            "    WHEN score >= 80 THEN 'B 良好'",
            "    WHEN score >= 60 THEN 'C 及格'",
            "    ELSE 'D 需补考'",
            "  END AS grade",
            "FROM students;"
          ],
          skeletonCode: [
            "-- TODO 1: 按 >=90, >=80, >=60, ELSE 顺序编写 CASE WHEN",
            "-- TODO 2: 命名为 grade 列并查看每行命中结果"
          ],
          quiz: {
            q: "在 `CASE WHEN` 语句中，如果某行 `score = 92`，它同时满足 `>= 90` 和 `>= 80`，MySQL 会返回什么？",
            options: [
              "返回所有满足分支的拼接字符串",
              "按从上到下的顺序，命中第一个为真的分支 `'A 优秀'` 后立即停止",
              "返回最后一个满足的分支 `'B 良好'`",
              "报错"
            ],
            answer: 1,
            rightFeedback: "正确！`CASE WHEN` 是短路求值，从上往下匹配第一个真条件就返回，所以范围阈值一定要从严到宽排列。",
            wrongFeedback: "如果把 `WHEN score >= 60` 写在最前面，92 分也会被误判成及格哦！"
          },
          practice: [
            "进阶用法：利用 `SUM(CASE WHEN dept='后端' THEN 1 ELSE 0 END)` 把多行数据横向转置成多列统计报表。",
            "别忘记写 `ELSE`，否则所有分支都不满足时会返回 `NULL`。",
            "可以在 `ORDER BY` 中使用 `CASE WHEN` 实现自定义业务优先级排序。"
          ]
        }
      ]
    },

    /* ══════════════ 06 ══════════════ */
    {
      id: "window-fn",
      num: "06",
      moduleId: "mysql-b",
      title: "MySQL 8.0 窗口函数",
      motto: "GROUP BY 会把多行压成一行；窗口函数保留每一行明细，同时把排名和累计值贴在旁边。",
      emblem: "OVER ()",
      sublabs: [
        {
          id: "row-rank",
          title: "ROW_NUMBER / RANK / DENSE_RANK 对比",
          stageTitle: "同分排位显微镜 · 一眼看清 1,2,3,4 vs 1,2,2,4 vs 1,2,2,3",
          badgeType: "MySQL 8.0 窗口",
          funcName: "ROW_NUMBER / RANK / DENSE_RANK",
          fileName: "11_window_rank.sql",
          code: [
            "SELECT name, dept, score,",
            "  ROW_NUMBER() OVER (ORDER BY score DESC) AS rn,",
            "  RANK()       OVER (ORDER BY score DESC) AS rnk,",
            "  DENSE_RANK() OVER (ORDER BY score DESC) AS drnk",
            "FROM students;"
          ],
          skeletonCode: [
            "-- TODO 1: 使用 OVER (ORDER BY score DESC) 分别计算",
            "--         ROW_NUMBER(), RANK(), DENSE_RANK() 三列排名"
          ],
          quiz: {
            q: "当 4 名学生的成绩分别是 `[95, 88, 88, 80]` 时，`RANK()` 和 `DENSE_RANK()` 给最后一名（80 分）的排名分别是多少？",
            options: [
              "RANK=3, DENSE_RANK=3",
              "RANK=4, DENSE_RANK=3",
              "RANK=4, DENSE_RANK=4",
              "RANK=3, DENSE_RANK=4"
            ],
            answer: 1,
            rightFeedback: "完全正确！`RANK()` 并列占名次（1, 2, 2, 4）；`DENSE_RANK()` 并列不跳号（1, 2, 2, 3）；`ROW_NUMBER()` 强行连续唯一（1, 2, 3, 4）。",
            wrongFeedback: "再数一下：前面有 3 个人比 80 分高，所以跳号的 RANK 是 4，不跳号的 DENSE_RANK 是 3。"
          },
          practice: [
            "经典面试题“求每个部门分数最高的前 2 名”：先用 `PARTITION BY dept ORDER BY score DESC` 编 `rn`，再外层 `WHERE rn <= 2`。",
            "窗口函数不能直接写在 `WHERE` 子句里，需包一层 CTE 或子查询过滤。",
            "尝试给 `ORDER BY` 增加第二个列保证 `ROW_NUMBER()` 排位稳定可复现。"
          ]
        },
        {
          id: "lag-sum",
          title: "累计求和 SUM() OVER 与 LAG/LEAD",
          stageTitle: "滑动窗口算账 · 逐行累加余额并对比上一行差值",
          badgeType: "MySQL 8.0 窗口",
          funcName: "SUM() OVER / LAG()",
          fileName: "12_window_running.sql",
          code: [
            "SELECT month, revenue,",
            "  LAG(revenue, 1) OVER (ORDER BY month)  AS prev_rev,",
            "  revenue - LAG(revenue, 1, 0) OVER (ORDER BY month) AS diff,",
            "  SUM(revenue) OVER (ORDER BY month)     AS running_total",
            "FROM monthly_sales;"
          ],
          skeletonCode: [
            "-- TODO 1: 用 LAG(revenue, 1) 取出上月营收",
            "-- TODO 2: 用 SUM(revenue) OVER (ORDER BY month) 计算累计营收"
          ],
          quiz: {
            q: "`LAG(revenue, 1, 0) OVER (ORDER BY month)` 中的第三个参数 `0` 起什么作用？",
            options: [
              "把所有月份的营收都乘以 0",
              "当第一行前面没有“上一行”时，用默认值 0 代替 NULL",
              "表示只看最近 0 天的数据",
              "忽略值为 0 的行"
            ],
            answer: 1,
            rightFeedback: "正确！`LAG(col, offset, default)` 的第三个参数会在越界（无前驱行）时返回指定的默认值，省去外层再包 `COALESCE`。",
            wrongFeedback: "第一行没有前一行可取，所以默认会得到 `NULL`，第三个参数正是用来填补这个默认值的。"
          },
          practice: [
            "使用 `LEAD(revenue, 1)` 可以向后偷看“下一行”的值。",
            "近 3 个月移动平均写法：`AVG(revenue) OVER (ORDER BY month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)`。",
            "配合 `PARTITION BY dept` 可让每个部门独立计算自己的累计曲线。"
          ]
        }
      ]
    },

    /* ══════════════ 07 ══════════════ */
    {
      id: "index-explain",
      num: "07",
      moduleId: "mysql-b",
      title: "索引优化与 EXPLAIN 执行计划",
      motto: "同样一条 SELECT，加不加索引决定 MySQL 是翻完 100 万行书页，还是直接翻到目录那一页。",
      emblem: "EXPLAIN",
      sublabs: [
        {
          id: "btree-lookup",
          title: "CREATE INDEX 与 EXPLAIN 扫描对比",
          stageTitle: "全表扫描 type=ALL vs 索引直达 type=ref 的行数差异",
          badgeType: "MySQL 性能",
          funcName: "CREATE INDEX / EXPLAIN",
          fileName: "13_index_explain.sql",
          code: [
            "-- 优化前: 无索引，逐行全表扫描 (type=ALL)",
            "EXPLAIN SELECT * FROM orders WHERE user_id = 1042;",
            "",
            "-- 创建二级索引:",
            "CREATE INDEX idx_user_id ON orders (user_id);",
            "",
            "-- 优化后: 索引精准定位 (type=ref, rows 骤降)",
            "EXPLAIN SELECT * FROM orders WHERE user_id = 1042;"
          ],
          skeletonCode: [
            "-- TODO 1: 用 EXPLAIN 查看无索引时的 type 与 rows",
            "-- TODO 2: CREATE INDEX idx_user_id ON orders (user_id)",
            "-- TODO 3: 再次 EXPLAIN 对比命中索引后的变化"
          ],
          quiz: {
            q: "在 MySQL 的 `EXPLAIN` 输出中，如果 `type` 列显示 `ALL`，通常意味着什么？",
            options: [
              "命中了所有索引，性能最佳",
              "发生了全表扫描（Full Table Scan），逐行检查整张表的数据",
              "只扫描了索引覆盖列",
              "查询直接命中了主键唯一索引"
            ],
            answer: 1,
            rightFeedback: "正确！性能从差到好常见排序：`ALL` < `index` < `range` < `ref` < `eq_ref` < `const`。大表上线前要警惕 `type = ALL`。",
            wrongFeedback: "`ALL` 在 EXPLAIN 里是最需要优化的信号，代表全表逐行扫描。"
          },
          practice: [
            "重点关注 `EXPLAIN` 的 4 个核心列：`type`、`key`、`rows`、`Extra`。",
            "如果 `Extra` 出现 `Using index` 说明触发了覆盖索引，无需回表；如果出现 `Using filesort` 则说明额外做了内存/磁盘排序。",
            "不要盲目给每列都建索引：索引会占用磁盘并在每次 INSERT/UPDATE/DELETE 时增加维护开销。"
          ]
        },
        {
          id: "leftmost-prefix",
          title: "联合索引与最左前缀法则",
          stageTitle: "索引 (a, b, c) 命中检测表 · 哪条 WHERE 能走、哪条直接失效",
          badgeType: "MySQL 性能",
          funcName: "INDEX idx_abc (dept, age, score)",
          fileName: "14_leftmost_prefix.sql",
          code: [
            "CREATE INDEX idx_das ON students (dept, age, score);",
            "-- 案例1: 命中全部 3 列 (dept, age, score)",
            "SELECT * FROM students WHERE dept='后端' AND age=22 AND score=90;",
            "-- 案例2: 跳过首列 dept -> 最左前缀断裂，索引失效 (ALL)!",
            "SELECT * FROM students WHERE age=22 AND score=90;",
            "-- 案例3: 范围条件 > 截断后续列 (仅 dept, age 走索引定位)",
            "SELECT * FROM students WHERE dept='后端' AND age > 20 AND score=90;"
          ],
          skeletonCode: [
            "-- TODO 1: 联合索引顺序为 (dept, age, score)",
            "-- TODO 2: 逐条测试缺失首列与范围截断对索引命中的影响"
          ],
          quiz: {
            q: "存在联合索引 `idx_abc (a, b, c)` 时，下面哪条查询**无法**使用该索引进行 B+ 树快速定位（假设未触发覆盖索引扫描）？",
            options: [
              "WHERE a = 1 AND b = 2 AND c = 3",
              "WHERE a = 1 AND c = 3",
              "WHERE b = 2 AND c = 3",
              "WHERE a = 1"
            ],
            answer: 2,
            rightFeedback: "满分！索引先按 `a` 排序、再按 `b`、再按 `c`。缺少最左列 `a` 时整个 B+ 树有序性无法直接定位！",
            wrongFeedback: "联合索引就像电话簿“先姓氏、再名字”，不知道姓氏（`a`）就只能从头翻！"
          },
          practice: [
            "设计联合索引顺序时：把高区分度、且最常做等值 `=` 匹配的列放最前面。",
            "范围条件（`>`, `<`, `BETWEEN`, `LIKE 'xx%'`）之后的索引列将无法继续参与精确二分定位。",
            "MySQL 优化器会自动调整 `WHERE b=2 AND a=1` 的顺序，所以只要 `a` 存在且是等值就能命中。"
          ]
        }
      ]
    },

    /* ══════════════ 08 ══════════════ */
    {
      id: "tx-lock",
      num: "08",
      moduleId: "mysql-b",
      title: "事务 ACID 与并发锁控制",
      motto: "转账扣款绝不允许只扣不加——事务让多条 SQL 要么全部成功 COMMIT，要么干干净净 ROLLBACK。",
      emblem: "BEGIN / COMMIT",
      sublabs: [
        {
          id: "acid-rollback",
          title: "BEGIN / SAVEPOINT / ROLLBACK / COMMIT",
          stageTitle: "银行转账双行账本 · 异常中断后如何一键回到事务起点",
          badgeType: "MySQL 事务",
          funcName: "START TRANSACTION / ROLLBACK",
          fileName: "15_transaction_acid.sql",
          code: [
            "START TRANSACTION;",
            "UPDATE accounts SET balance = balance - 200 WHERE id = 1;",
            "SAVEPOINT after_debit;",
            "UPDATE accounts SET balance = balance + 200 WHERE id = 2;",
            "-- [故障] 若入账前发生异常 -> ROLLBACK TO after_debit / ROLLBACK;",
            "ROLLBACK;",
            "COMMIT;  -- 仅在双方余额均合法时持久落盘"
          ],
          skeletonCode: [
            "-- TODO 1: 开启事务 START TRANSACTION",
            "-- TODO 2: 扣除 Alice 200 并给 Bob 加 200",
            "-- TODO 3: 异常时 ROLLBACK 撤销全部修改，正常时 COMMIT"
          ],
          quiz: {
            q: "在一个尚未 `COMMIT` 的事务里执行了 `UPDATE accounts SET balance = 0 WHERE id = 1;` 之后连接突然断开，数据库中 id=1 的余额会是什么？",
            options: [
              "保持为 0，因为 UPDATE 已经执行",
              "自动回滚恢复成事务开始前的原余额（原子性 Atomicity）",
              "变成 NULL",
              "永久锁死无法再读写"
            ],
            answer: 1,
            rightFeedback: "正确！未提交的事务在连接断开或服务崩溃时，InnoDB 会依据 Undo Log 自动回滚，保证事务的原子性！",
            wrongFeedback: "只有 `COMMIT` 后修改才真正持久化；未提交中断会被自动 ROLLBACK。"
          },
          practice: [
            "牢记 ACID 四大特性：原子性（A）、一致性（C）、隔离性（I）、持久性（D）。",
            "MySQL 默认是 `autocommit = 1`（每条 SQL 自动提交），显式执行 `START TRANSACTION;` 后才进入手动提交模式。",
            "理解 DDL 语句（如 `CREATE TABLE`, `ALTER TABLE`）会隐式触发 `COMMIT`，无法被 `ROLLBACK` 撤销。"
          ]
        },
        {
          id: "row-lock",
          title: "SELECT ... FOR UPDATE 行锁与并发等待",
          stageTitle: "双事务时间线 · 行锁互斥排队 vs 交叉加锁引发死锁检测",
          badgeType: "MySQL 并发",
          funcName: "SELECT ... FOR UPDATE",
          fileName: "16_row_lock_deadlock.sql",
          code: [
            "-- 事务 T1:",
            "BEGIN; SELECT balance FROM accounts WHERE id = 1 FOR UPDATE;",
            "-- 事务 T2 (几乎同时):",
            "BEGIN; SELECT balance FROM accounts WHERE id = 1 FOR UPDATE; -- 等待 T1 锁",
            "-- [死锁场景] T1 再锁 id=2，同时 T2 持有 id=2 又等 id=1:",
            "-- ERROR 1213 (40001): Deadlock found when trying to get lock!",
            "COMMIT;  -- T1 正常释放锁后 T2 继续执行"
          ],
          skeletonCode: [
            "-- TODO 1: 使用 FOR UPDATE 对目标行加排他锁 (X Lock)",
            "-- TODO 2: 约定所有事务按相同主键顺序 (先 id=1 再 id=2) 加锁防止死锁"
          ],
          quiz: {
            q: "当两个事务 T1、T2 都需要同时修改账户 `id=1` 和 `id=2` 时，最简单有效的避免死锁的工程约定是什么？",
            options: [
              "完全关闭事务功能",
              "所有事务严格按相同的顺序加锁（例如总是先锁 `id` 较小的行，再锁较大的行）",
              "把所有表改成只读",
              "把 SQL 拆成两句不带 WHERE 的 UPDATE"
            ],
            answer: 1,
            rightFeedback: "对！统一加锁顺序可以彻底打破“循环等待”这个死锁必要条件！",
            wrongFeedback: "死锁的根源是 T1 锁 1 等 2、T2 锁 2 等 1 形成环；统一顺序即可破环。"
          },
          practice: [
            "记住：`FOR UPDATE` 只有在 `WHERE` 命中索引时才是精细行锁；如果全表扫，可能退化锁住大量无关行！",
            "线上遇死锁时执行 `SHOW ENGINE INNODB STATUS;` 查看 `LATEST DETECTED DEADLOCK` 日志。",
            "尽量把远程 HTTP/RPC 调用移出数据库事务外部，缩短行锁持有时间。"
          ]
        }
      ]
    }
  ];
})(window);
