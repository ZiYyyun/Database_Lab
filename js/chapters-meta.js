/* ═══════════════════════════════════════════════════════════════
   MySQL 实验室 — 极简目录 (增 / 删 / 改 / 查 / 批量)
   ═══════════════════════════════════════════════════════════════ */
(function (global) {
  "use strict";
  var DSL = global.DSL;

  DSL.MODULES = [
    { id: "mysql-core", title: "MySQL 基础" }
  ];

  DSL.CHAPTERS = [
    {
      id: "home",
      num: "00",
      moduleId: "mysql-core",
      title: "关键字动画",
      motto: "点一个关键字，看它在表格里干什么。",
      emblem: "MySQL",
      sublabs: [
        {
          id: "keywords",
          title: "关键字总览",
          stageTitle: "MySQL 关键字实时动画",
          badgeType: "总览",
          funcName: "MySQL Keywords",
          fileName: "keywords.sql",
          code: [],
          practice: []
        }
      ]
    },
    {
      id: "insert",
      num: "01",
      moduleId: "mysql-core",
      title: "增 INSERT",
      motto: "往表里加一行，或一次加很多行。",
      emblem: "INSERT",
      sublabs: [
        {
          id: "single",
          title: "单行插入",
          stageTitle: "INSERT INTO · 单行新增",
          badgeType: "增",
          funcName: "INSERT INTO ... VALUES",
          fileName: "insert_one.sql",
          code: [
            "INSERT INTO users (id, name, age, score)",
            "VALUES (5, '林可', 21, 91);"
          ],
          skeletonCode: [
            "-- TODO: 插入 id=5, name='林可', age=21, score=91"
          ],
          quiz: {
            q: "`INSERT INTO users (name, age)` 后面必须用哪个关键字引出要填入的值？",
            options: ["SET", "VALUES", "WHERE", "FROM"],
            answer: 1,
            rightFeedback: "对！`VALUES (...)` 用来给列名列表提供一一对应的新行数据。",
            wrongFeedback: "`SET` 用于 `UPDATE`，`INSERT` 搭配 `VALUES`。"
          },
          practice: [
            "列名和 `VALUES` 里的顺序与数量必须一一对应。",
            "主键设置了 `AUTO_INCREMENT` 时可以省略 `id`。"
          ]
        },
        {
          id: "batch",
          title: "批量插入",
          stageTitle: "INSERT 一次写多行",
          badgeType: "批量增",
          funcName: "INSERT ... VALUES (...), (...)",
          fileName: "insert_batch.sql",
          code: [
            "INSERT INTO users (id, name, age, score)",
            "VALUES",
            "  (5, '林可', 21, 91),",
            "  (6, '周宁', 22, 85),",
            "  (7, '吴迪', 20, 78);"
          ],
          skeletonCode: [
            "INSERT INTO users (id, name, age, score) VALUES",
            "  -- TODO: 用逗号分隔多个括号，一次插入多行"
          ],
          quiz: {
            q: "一次插入 100 行数据时，哪种写法网络开销和效率最好？",
            options: [
              "写 100 条独立的 INSERT 语句",
              "一条 INSERT INTO ... VALUES (...), (...), ... 批量写入",
              "先 UPDATE 再 DELETE",
              "只能一次插 1 行"
            ],
            answer: 1,
            rightFeedback: "对！批量 `VALUES (...), (...)` 只需一次网络往返和一次解析。",
            wrongFeedback: "多条独立 INSERT 会重复解析和提交很多次。"
          },
          practice: [
            "用逗号隔开多组 `(...)`，最后一组才写分号 `;`。",
            "遇到主键冲突可追加 `ON DUPLICATE KEY UPDATE` 转为更新。"
          ]
        }
      ]
    },
    {
      id: "delete",
      num: "02",
      moduleId: "mysql-core",
      title: "删 DELETE",
      motto: "带 WHERE 精准删，不带 WHERE 全表没。",
      emblem: "DELETE",
      sublabs: [
        {
          id: "single",
          title: "条件删除",
          stageTitle: "DELETE FROM ... WHERE",
          badgeType: "删",
          funcName: "DELETE FROM ... WHERE",
          fileName: "delete_one.sql",
          code: [
            "DELETE FROM users",
            "WHERE id = 4;"
          ],
          skeletonCode: [
            "DELETE FROM users",
            "-- TODO: 加上 WHERE 条件只删指定行"
          ],
          quiz: {
            q: "只删 `id = 4` 这一行，正确的写法是？",
            options: [
              "DELETE users id = 4;",
              "DELETE FROM users WHERE id = 4;",
              "DROP FROM users WHERE id = 4;",
              "REMOVE users WHERE id = 4;"
            ],
            answer: 1,
            rightFeedback: "对！`DELETE FROM 表名 WHERE 条件;`。",
            wrongFeedback: "别忘了 `FROM` 和 `WHERE`，`DROP` 是删整张表。"
          },
          practice: [
            "删之前先 `SELECT * FROM users WHERE ...` 确认要删哪几行。"
          ]
        },
        {
          id: "batch",
          title: "批量/清空",
          stageTitle: "WHERE IN 批量删 vs 漏写 WHERE",
          badgeType: "批量删",
          funcName: "DELETE ... WHERE IN (...)",
          fileName: "delete_batch.sql",
          code: [
            "DELETE FROM users",
            "WHERE id IN (2, 4);",
            "-- 危险: 漏写 WHERE 会清空整张表!",
            "DELETE FROM users;",
            "TRUNCATE TABLE users;"
          ],
          skeletonCode: [
            "DELETE FROM users",
            "-- TODO: 用 IN (2, 4) 一次删除多行"
          ],
          quiz: {
            q: "想一次性删除 `id` 为 2、4、6 的三行，最简洁的写法是？",
            options: [
              "WHERE id = 2 AND id = 4 AND id = 6",
              "WHERE id IN (2, 4, 6)",
              "WHERE id LIKE 246",
              "SET id = NULL"
            ],
            answer: 1,
            rightFeedback: "正确！`IN (2, 4, 6)` 清晰又支持一次批量删除。",
            wrongFeedback: "同一行的 id 不可能同时等于 2、4、6，不能用 `AND`。"
          },
          practice: [
            "`DELETE` 逐行删除可回滚；`TRUNCATE TABLE` 直接清空整表并重置自增 ID。"
          ]
        }
      ]
    },
    {
      id: "update",
      num: "03",
      moduleId: "mysql-core",
      title: "改 UPDATE",
      motto: "SET 改什么值，WHERE 改哪几行。",
      emblem: "UPDATE",
      sublabs: [
        {
          id: "single",
          title: "单行修改",
          stageTitle: "UPDATE ... SET ... WHERE",
          badgeType: "改",
          funcName: "UPDATE ... SET ... WHERE",
          fileName: "update_one.sql",
          code: [
            "UPDATE users",
            "SET score = 95",
            "WHERE id = 2;"
          ],
          skeletonCode: [
            "UPDATE users",
            "-- TODO: SET 新值 + WHERE 锁定目标行"
          ],
          quiz: {
            q: "在 `UPDATE` 语句里，用来指定“改成什么新值”的关键字是？",
            options: ["VALUES", "SET", "INTO", "ORDER BY"],
            answer: 1,
            rightFeedback: "对！`SET 列名 = 新值`。",
            wrongFeedback: "`UPDATE` 搭配 `SET`，不是 `VALUES`。"
          },
          practice: [
            "同时改多列用逗号隔开：`SET score = 95, age = 22`。"
          ]
        },
        {
          id: "batch",
          title: "批量修改",
          stageTitle: "IN 批量加分 / CASE WHEN 批量改不同值",
          badgeType: "批量改",
          funcName: "UPDATE ... SET ... CASE WHEN",
          fileName: "update_batch.sql",
          code: [
            "-- 批量统一加 5 分",
            "UPDATE users",
            "SET score = score + 5",
            "WHERE id IN (2, 3);",
            "-- 批量给不同 id 改不同分数",
            "UPDATE users",
            "SET score = CASE id WHEN 1 THEN 99 WHEN 4 THEN 70 END",
            "WHERE id IN (1, 4);"
          ],
          skeletonCode: [
            "UPDATE users",
            "SET score = score + 5",
            "-- TODO: 用 WHERE id IN (2, 3) 批量修改"
          ],
          quiz: {
            q: "给多行一次性改成**各自不同**的值时，可以在 `SET` 里搭配哪个语法？",
            options: ["GROUP BY", "CASE ... WHEN ... THEN ... END", "LIMIT", "TRUNCATE"],
            answer: 1,
            rightFeedback: "满分！`CASE id WHEN ... THEN ... END` 配合 `WHERE id IN (...)` 非常常用。",
            wrongFeedback: "提示：按条件分支返回不同值用的是 `CASE ... WHEN`。"
          },
          practice: [
            "千万别漏写外层的 `WHERE id IN (...)`，否则没列到的行会被改成 `NULL`！"
          ]
        }
      ]
    },
    {
      id: "select",
      num: "04",
      moduleId: "mysql-core",
      title: "查 SELECT",
      motto: "选哪列，从哪表，满足什么条件，怎么排序分页。",
      emblem: "SELECT",
      sublabs: [
        {
          id: "where",
          title: "条件查询",
          stageTitle: "SELECT ... FROM ... WHERE",
          badgeType: "查",
          funcName: "SELECT ... WHERE",
          fileName: "select_where.sql",
          code: [
            "SELECT id, name, score",
            "FROM users",
            "WHERE score >= 80",
            "  AND name LIKE '张%';"
          ],
          skeletonCode: [
            "SELECT id, name, score",
            "FROM users",
            "-- TODO: 筛选 score >= 80 且姓张"
          ],
          quiz: {
            q: "模糊查询所有姓“张”的名字，正确的 `LIKE` 写法是？",
            options: ["LIKE '张'", "LIKE '张%'", "LIKE '*张'", "LIKE '=张'"],
            answer: 1,
            rightFeedback: "对！`%` 代表任意个字符，`'张%'` 匹配张开头的所有名字。",
            wrongFeedback: "MySQL 通配符是 `%`（不是 `*`）。"
          },
          practice: [
            "多选条件用 `IN (...)`，区间用 `BETWEEN a AND b`。"
          ]
        },
        {
          id: "order",
          title: "排序分页",
          stageTitle: "ORDER BY ... DESC LIMIT",
          badgeType: "查",
          funcName: "ORDER BY ... LIMIT",
          fileName: "select_limit.sql",
          code: [
            "SELECT id, name, score",
            "FROM users",
            "ORDER BY score DESC",
            "LIMIT 2;"
          ],
          skeletonCode: [
            "SELECT id, name, score FROM users",
            "-- TODO: 按分数降序，只取前 2 名"
          ],
          quiz: {
            q: "`ORDER BY score DESC` 中的 `DESC` 是什么意思？",
            options: ["升序（小→大）", "降序（大→小）", "删除", "去重"],
            answer: 1,
            rightFeedback: "对！`DESC` 降序，`ASC` 升序（默认）。",
            wrongFeedback: "`ASC` 是升序，`DESC` 是降序（大→小）。"
          },
          practice: [
            "`LIMIT 1, 2` 表示跳过第 1 行，取接下来 2 行。"
          ]
        }
      ]
    },
    {
      id: "batch",
      num: "05",
      moduleId: "mysql-core",
      title: "批量操作",
      motto: "一条 SQL 搞定一群行：批量插、批量改、批量删、冲突即更新。",
      emblem: "BATCH",
      sublabs: [
        {
          id: "all",
          title: "批量增删改",
          stageTitle: "批量 INSERT / UPSERT / UPDATE / DELETE",
          badgeType: "批量",
          funcName: "ON DUPLICATE KEY / IN",
          fileName: "batch_ops.sql",
          code: [
            "-- 1. 批量插入(主键冲突则更新)",
            "INSERT INTO users (id, name, score) VALUES (2,'李敏',90), (5,'林可',88)",
            "ON DUPLICATE KEY UPDATE score = VALUES(score);",
            "-- 2. 批量修改",
            "UPDATE users SET score = score + 5 WHERE id IN (1, 3);",
            "-- 3. 批量删除",
            "DELETE FROM users WHERE score < 60;"
          ],
          skeletonCode: [
            "-- TODO: 依次完成批量 INSERT / UPDATE / DELETE"
          ],
          quiz: {
            q: "`INSERT ... ON DUPLICATE KEY UPDATE` 在遇到已存在的主键 `id` 时会怎样？",
            options: [
              "直接报错中断整条 SQL",
              "跳过报错，改为更新那一行指定的列",
              "删掉整张表重建",
              "随机换一个新 id"
            ],
            answer: 1,
            rightFeedback: "正确！这就是超实用的 Upsert（不存在就插入，存在就更新）。",
            wrongFeedback: "它不会报错，而是自动转成 `UPDATE` 指定字段。"
          },
          practice: [
            "批量操作前先用 `WHERE` 的 `SELECT` 核对影响范围。"
          ]
        }
      ]
    }
  ];
})(window);
