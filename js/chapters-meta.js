(function (global) {
  "use strict";

  var DSL = global.DSL;

  DSL.MODULES = [
    { id: "db-a", title: "模块 A · SQL 执行、B+ 树与日志引擎 (01–04)" },
    { id: "db-b", title: "模块 B · MVCC、锁机制与架构优化 (05–08)" }
  ];

  DSL.CHAPTERS = [
    {
      id: "sql-exec",
      num: "01",
      moduleId: "db-a",
      title: "SQL 查询执行引擎",
      motto: "SQL 的书写顺序是 SELECT → FROM → WHERE，但数据库引擎真正执行永远从 FROM 装表、WHERE 筛行起步，最后才轮到 SELECT 投影与 ORDER BY 排序。",
      emblem: "FROM → WHERE → SELECT",
      sublabs: [
        {
          id: "pipeline",
          title: "SQL 逻辑执行流水线",
          stageTitle: "SQL 7 阶段执行流水线 & 别名/聚合误用拦截",
          badgeType: "SQL 执行计划 · InnoDB",
          funcName: "SELECT dept, COUNT(*) ... ORDER BY",
          fileName: "01_pipeline.sql",
          code: [
            "SELECT dept, COUNT(*) AS cnt",
            "FROM employees",
            "WHERE salary >= 8000",
            "GROUP BY dept",
            "HAVING COUNT(*) >= 2",
            "ORDER BY cnt DESC",
            "LIMIT 2;"
          ],
          skeletonCode: [
            "SELECT dept, COUNT(*) AS cnt",
            "-- TODO: 先 FROM 载入表，WHERE 过滤行，GROUP BY 分组，HAVING 滤组",
            "-- TODO: 最后 ORDER BY 排序与 LIMIT 截断"
          ],
          quiz: {
            q: "为什么不能在 WHERE 子句里写 `WHERE COUNT(*) >= 2` 或直接引用 SELECT 里定义的列别名 `cnt`？",
            options: [
              "因为引擎执行 WHERE 时还没执行 GROUP BY 分组，也还没执行 SELECT 生成别名 cnt！",
              "因为 MySQL 禁止 WHERE 里出现数字 2",
              "因为 WHERE 必须在 ORDER BY 之后执行"
            ],
            answer: 0,
            rightFeedback: "答对了！执行顺序是 FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT。WHERE 在分组和投影之前运行，因此聚合条件必须放在 HAVING 中！",
            wrongFeedback: "对照左边流水线阶段编号：WHERE 处于第 2 阶段，而 GROUP BY 和 SELECT 都在它后面！"
          },
          practice: [
            "点击「💥 聚合写入 WHERE 报错」观察执行顺序冲突拦截。",
            "理解为什么 ORDER BY cnt DESC 可以使用 SELECT 别名 cnt，而 WHERE salary >= 8000 不能用 SELECT 别名。",
            "优化原则：能放 WHERE 提前过滤掉的垃圾行绝不拖到 HAVING 再筛，尽量减少分组计算量。"
          ]
        },
        {
          id: "join",
          title: "INNER vs LEFT JOIN 连接",
          stageTitle: "两表连接匹配过程：内连接丢弃孤行 vs 左外连接 NULL 补齐",
          badgeType: "集合连接 · SQL",
          funcName: "INNER / LEFT JOIN ON u.id = o.uid",
          fileName: "01_join.sql",
          code: [
            "SELECT u.name, o.amount",
            "FROM users u",
            "LEFT JOIN orders o",
            "  ON u.id = o.uid",
            "WHERE o.amount IS NULL; -- 找出零下单用户"
          ],
          skeletonCode: [
            "SELECT u.name, o.amount",
            "-- TODO: 使用 LEFT JOIN 保留左表全部行，失配右表列自动填充 NULL"
          ],
          quiz: {
            q: "使用 `LEFT JOIN` 时，如果把右表过滤条件 `o.status = 'PAID'` 写进 `WHERE` 而不是 `ON` 子句，会发生什么？",
            options: [
              "右表失配行原本补出的 NULL 在 WHERE 中被过滤掉，LEFT JOIN 暗中退化成了 INNER JOIN！",
              "没有任何区别，MySQL 会自动等价改写",
              "左表所有行都会变成 NULL"
            ],
            answer: 0,
            rightFeedback: "极其精准！左连接补出的右表全 NULL 行在经过 WHERE o.status = 'PAID' 时判定为 UNKNOWN 被丢弃，结果彻底退化成内连接！",
            wrongFeedback: "先记住：LEFT JOIN 先按 ON 生成含 NULL 的临时结果集，再执行 WHERE 筛掉 NULL 行。"
          },
          practice: [
            "切换画布「INNER JOIN」与「LEFT JOIN + WHERE 退化」，观察右表无匹配的用户行命运差异。",
            "反连接技巧：`LEFT JOIN ... WHERE right.key IS NULL` 是高性能排查未关联记录的标准写法。"
          ]
        }
      ]
    },
    {
      id: "btree",
      num: "02",
      moduleId: "db-a",
      title: "B+ 树与聚集索引",
      motto: "InnoDB 每张表都以主键建立一颗 16KB 数据页组成的矮胖 B+ 树：非叶子节点只存键与页指针提高扇出，叶子节点双向串联；二级索引查非索引列必须回表！",
      emblem: "B+Page · 16KB",
      sublabs: [
        {
          id: "search",
          title: "聚集索引与回表查询",
          stageTitle: "InnoDB 聚集索引直达数据行 vs 二级索引二次回表",
          badgeType: "B+ 树存储引擎 · InnoDB",
          funcName: "Clustered Lookup vs Back-to-Table",
          fileName: "02_btree_lookup.sql",
          code: [
            "-- 1. 聚集索引直接定位整行 (1 棵树 3 次 I/O)",
            "SELECT * FROM users WHERE id = 25;",
            "",
            "-- 2. 二级索引 idx_age 仅存 (age, id)",
            "SELECT id, age FROM users WHERE age = 22; -- 覆盖索引免回表",
            "SELECT * FROM users WHERE age = 22;       -- ★ 先查 idx_age 得 id=25，再回表查聚集索引！"
          ],
          skeletonCode: [
            "-- TODO: 对比 WHERE id = 25 (聚集索引叶子含完整行)",
            "-- TODO: 与 WHERE age = 22 (二级索引叶子仅含主键 id，需回表)"
          ],
          quiz: {
            q: "为什么 InnoDB 建议尽量避免 `SELECT *` 而只查索引列？",
            options: [
              "因为二级索引叶子节点只存索引列 + 主键 id；如果所需列都在二级索引内，就省去了再回聚集索引树查整行的随机 I/O（覆盖索引）！",
              "因为 SELECT * 语法在 SQL 标准中已废弃",
              "因为聚集索引里不保存主键值"
            ],
            answer: 0,
            rightFeedback: "答对了！省掉回表相当于减少整整一半 B+ 树磁盘/缓冲池检索开销，这正是覆盖索引的核心威力。",
            wrongFeedback: "回忆一下 InnoDB 二级索引的叶子节点里都放了什么字段？"
          },
          practice: [
            "切换画布「聚集索引直达」「二级索引回表」「覆盖索引免回表」，观察光束跨越一棵树 vs 两棵树的路径动画。"
          ]
        },
        {
          id: "split",
          title: "页分裂与自增主键优势",
          stageTitle: "B+ 树叶子页满分裂 (ORDER=3) & 随机 UUID 插入碎片灾难",
          badgeType: "B+ 页结构 · InnoDB",
          funcName: "BPlusPage::insertAndSplit(key)",
          fileName: "02_page_split.sql",
          code: [
            "-- 顺序递增主键：永远追加在最右侧叶子页，几乎零页分裂",
            "INSERT INTO orders(id, amt) VALUES (40, 199);",
            "",
            "-- ★ 页满触发分裂：申请新 16KB 页，迁移一半记录并上推中位数键",
            "SPLIT PAGE[2] -> MOVE 50% KEYS -> PROMOTE MID KEY TO PARENT;"
          ],
          skeletonCode: [
            "-- TODO: 当叶子页键数超过阶数上限，分裂为左右两页并上推分裂键至父节点"
          ],
          quiz: {
            q: "高并发写入场景下，为什么 InnoDB 强烈推荐使用单调递增主键（或雪花趋势递增 ID），而尽量不直接用无序随机 UUID 作为聚集索引主键？",
            options: [
              "随机主键每次插入都要随机落到已有中间数据页，频繁触发 50% 页分裂与数据搬移，导致大量内存页碎片和磁盘随机写！",
              "UUID 无法比较大小",
              "自增主键会占用比 UUID 更大的 16 字节空间"
            ],
            answer: 0,
            rightFeedback: "完全正确！点击「💥 随机乱序插入引发页分裂」，直观感受数据页如何被迫一分为二、产生低填充率碎片！",
            wrongFeedback: "聚集索引的叶子节点必须严格按主键大小顺序存放——随机值插进已满的中间页只能分裂挪窝！"
          },
          practice: [
            "在画布中对比连续尾插与乱序插中间触发页分裂 + 上推父键的动态过程。"
          ]
        }
      ]
    },
    {
      id: "index-opt",
      num: "03",
      moduleId: "db-a",
      title: "联合索引与查询优化",
      motto: "联合索引 (a, b, c) 就像先按姓氏、再按名字、最后按年龄排好的电话簿。跳开首列直接查 b，或者对索引列做函数计算，索引会当场失效退化成全表扫描！",
      emblem: "(a, b, c) · ICP",
      sublabs: [
        {
          id: "leftmost",
          title: "最左前缀法则与失效陷阱",
          stageTitle: "联合索引 (a, b, c) 逐列匹配探测 & 失效全表扫描对比",
          badgeType: "索引优化 · EXPLAIN",
          funcName: "INDEX idx_abc (a, b, c)",
          fileName: "03_leftmost.sql",
          code: [
            "CREATE INDEX idx_abc ON t(a, b, c);",
            "-- ✅ 命中 (a, b, c) 全前缀",
            "SELECT * FROM t WHERE a = 1 AND b = 2 AND c = 3;",
            "-- ⚠ 范围中断：a 命中，b 范围后 c 无法走索引排序/检索",
            "SELECT * FROM t WHERE a = 1 AND b > 2 AND c = 3;",
            "-- 💥 跳过首列 a 或对列套函数 YEAR(a)，退化为 ALL 全表扫描！",
            "SELECT * FROM t WHERE b = 2 AND c = 3;"
          ],
          skeletonCode: [
            "-- TODO: 验证最左前缀匹配、范围查询阻断后续列、函数计算/跳首列导致索引失效"
          ],
          quiz: {
            q: "存在联合索引 `idx_abc (a, b, c)`，执行 `WHERE a = 1 AND b > 5 AND c = 3` 时，哪些列能用到索引的有序定位？",
            options: [
              "a 和 b（b 用范围），但 c 无法在索引树上继续二分定位（在 b > 5 区间内 c 是无序的！）",
              "a, b, c 全部都能二分定位",
              "整个索引完全失效，退化为全表扫描"
            ],
            answer: 0,
            rightFeedback: "答对了！当 a 固定为 1 时，(b, c) 按 b 排好了序；一旦 b 是范围 `> 5`，所有满足 b>5 的行合起来看 c 就不再有序，因此 c 无法继续精确二分定位（但可通过 ICP 下推在引擎层提前过滤）。",
            wrongFeedback: "画一个有序表试试：(1, 6, 9), (1, 7, 1), (1, 8, 3) —— 当 b > 5 时，第三列 c 还是升序的吗？"
          },
          practice: [
            "在画布中切换「全命中」「范围阻断 c」「💥 跳过首列 b=2」和「💥 函数计算 YEAR(a)」，看 EXPLAIN 的 type 如何从 ref 跌落为 ALL！"
          ]
        },
        {
          id: "covering",
          title: "覆盖索引与索引下推 ICP",
          stageTitle: "Index Condition Pushdown (ICP)：把过滤提前到存储引擎层",
          badgeType: "MySQL 5.6+ · ICP",
          funcName: "Using index condition (ICP)",
          fileName: "03_icp.sql",
          code: [
            "-- 联合索引 (name, age)，查询姓张且 age=20 的整行",
            "SELECT * FROM users",
            "WHERE name LIKE '张%' AND age = 20;",
            "-- 无 ICP: 只要 name LIKE '张%' 全回表 100 次，再由 Server 层丢掉 age!=20",
            "-- 有 ICP: 存储引擎在索引叶子直接检查 age=20，仅命中者才回表！"
          ],
          skeletonCode: [
            "-- TODO: 对比无 ICP (盲目回表再过滤) 与 开启 ICP (索引层先滤掉不匹配行)"
          ],
          quiz: {
            q: "开启索引下推（ICP）优化后，对 `WHERE name LIKE '张%' AND age = 20` 最直接的性能收益是什么？",
            options: [
              "大幅减少存储引擎向聚集索引“回表”的随机磁盘 I/O 次数",
              "把 LIKE '张%' 变成了 O(1) 哈希查找",
              "不需要扫描任何索引叶子节点"
            ],
            answer: 0,
            rightFeedback: "完全正确！原本姓张的 1000 人全要回表读整行再丢掉 990 个；有了 ICP，引擎顺手看一眼索引里自带的 age 字段，只回表那 10 个真正命中者！",
            wrongFeedback: "思考一下 Server 层与 InnoDB 存储引擎层的分工：ICP 把本来属于 Server 层的过滤下推到了哪里？"
          },
          practice: [
            "切换画布「无 ICP 盲目回表」vs「开启 ICP 引擎层剪枝」，统计两者的回表次数差距。"
          ]
        }
      ]
    },
    {
      id: "wal-log",
      num: "04",
      moduleId: "db-a",
      title: "事务日志 WAL 与崩溃恢复",
      motto: "数据库为什么敢在数据页还没刷盘时就返回“提交成功”？靠的就是 WAL（Write-Ahead Logging）：把随机修改变成顺序追加日志，断电重启也能按图索骥重做！",
      emblem: "WAL · Redo + Binlog",
      sublabs: [
        {
          id: "wal",
          title: "WAL 预写日志与 Buffer Pool",
          stageTitle: "Buffer Pool 内存脏页 + Redo Log 顺序追加 vs 💥 先改盘后写日志崩溃",
          badgeType: "WAL 持久化 · InnoDB",
          funcName: "Write-Ahead Logging (Force-Log-at-Commit)",
          fileName: "04_wal.sql",
          code: [
            "BEGIN;",
            "UPDATE account SET bal = bal - 100 WHERE id = 1;",
            "-- 1. 先在 Buffer Pool 修改数据页（变为脏页 Dirty Page）",
            "-- 2. 顺序追加 Redo Log Buffer，COMMIT 时刷盘 fsync(redo)",
            "COMMIT; -- ★ 数据页尚未落盘，后台空闲时再异步刷脏页！"
          ],
          skeletonCode: [
            "-- TODO: 更新 Buffer Pool 脏页 -> 写 Redo Log 并 fsync -> 后台异步刷脏页"
          ],
          quiz: {
            q: "在 WAL 机制下，事务 COMMIT 返回成功的一瞬间，被修改的数据页一定已经写入磁盘表空间 (.ibd) 了吗？",
            options: [
              "不一定！只要 Redo Log 已经顺序 fsync 落盘，数据页可以留在内存 Buffer Pool 当脏页稍后异步批量刷盘，即使立刻断电重启也能用 Redo 重放恢复！",
              "必须立刻全部随机写回磁盘数据页，否则数据必丢",
              "Redo Log 只保存在内存里不写磁盘"
            ],
            answer: 0,
            rightFeedback: "答对了！这正是数据库把“随机磁盘 I/O”转化为“顺序日志 I/O”的核心机密——兼顾极高吞吐与 ACID 持久性。",
            wrongFeedback: "想想随机修改分布在不同磁盘页的数据有多慢？WAL 只需要把哪一份东西在 COMMIT 时顺序落盘？"
          },
          practice: [
            "点击画布「⚡ 模拟突然断电重启」，亲眼看未落盘脏页如何通过磁盘上的 Redo Log 自动恢复回来！"
          ]
        },
        {
          id: "two-phase",
          title: "Redo 与 Binlog 两阶段提交",
          stageTitle: "InnoDB Redo Log (PREPARE → COMMIT) 与 Server Binlog 2PC 一致性",
          badgeType: "分布式/跨日志一致性 · 2PC",
          funcName: "Two-Phase Commit (Redo + Binlog)",
          fileName: "04_2pc.sql",
          code: [
            "-- 阶段 1 (Prepare): 写入 Redo Log 并置状态为 PREPARE",
            "REDO_WRITE(trx_id=42, state=PREPARE); fsync();",
            "-- 阶段 2 (Binlog): Server 层写入归档 Binlog 并刷盘",
            "BINLOG_WRITE(trx_id=42, xid=9001); fsync();",
            "-- 阶段 3 (Commit): 将 Redo Log 标记置为 COMMIT 完成",
            "REDO_MARK_COMMIT(trx_id=42);"
          ],
          skeletonCode: [
            "-- TODO: 1) Redo PREPARE  2) Binlog 落盘  3) Redo COMMIT，保证主从与崩溃恢复一致"
          ],
          quiz: {
            q: "如果不用两阶段提交，而是先写完 Binlog 并返回成功，刚准备写 Redo Log 时突然断电，主库和从库（靠 Binlog 同步）之间会发生什么？",
            options: [
              "主库重启因无 Redo 丢掉了这笔更新，但从库已收到 Binlog 执行了更新——主从数据永久不一致！",
              "主从会自动忽略",
              "Binlog 会自动删除"
            ],
            answer: 0,
            rightFeedback: "完全正确！两阶段提交以“Binlog 是否完整落盘”作为崩溃恢复时的唯一仲裁依据：Redo 处于 PREPARE 时，若 Binlog 完整则提交，若 Binlog 缺失则回滚！",
            wrongFeedback: "主库崩溃恢复看 Redo，从库同步和备份恢复看 Binlog，两份日志不同步就会导致主从分裂！"
          },
          practice: [
            "切换画布「Binlog 落盘前崩溃 (回滚)」与「Binlog 落盘后崩溃 (自动补提交)」，理解 XID 仲裁规则。"
          ]
        }
      ]
    },
    {
      id: "mvcc",
      num: "05",
      moduleId: "db-b",
      title: "MVCC 多版本并发控制",
      motto: "MVCC 让“读不加锁、读写不冲突”成为现实：每次修改都把旧版行塞进 Undo 版本链，并发事务只需按自己的 ReadView 快照身份证沿着链表挑出唯一可见的那个历史版本！",
      emblem: "ReadView · Undo链",
      sublabs: [
        {
          id: "readview",
          title: "Undo 版本链与 ReadView 判定",
          stageTitle: "行记录隐藏列 (trx_id / roll_ptr) 与 ReadView 四段式可见性判定",
          badgeType: "并发快照 · MVCC",
          funcName: "ReadView::changes_visible(trx_id)",
          fileName: "05_mvcc_readview.sql",
          code: [
            "-- ReadView = { creator=10, min_trx=10, max_trx=13, m_ids=[10,12] }",
            "if (trx_id == creator_trx_id)      return VISIBLE; // 自己改的可见",
            "if (trx_id < min_trx_id)           return VISIBLE; // 生成前已提交",
            "if (trx_id >= max_trx_id)          return HIDDEN;  // 生成后才开启",
            "if (trx_id in m_ids)               return HIDDEN;  // 生成时仍活跃未提交",
            "return VISIBLE;                    // 在范围内且不在活跃列表 => 已提交！"
          ],
          skeletonCode: [
            "-- TODO: 沿 roll_ptr 顺藤摸瓜遍历 Undo 版本链，找出第一个满足 ReadView 可见的版本"
          ],
          quiz: {
            q: "事务 10 的 ReadView 为 `min=10, max=13, m_ids=[10, 12]`。此时遇到版本链最新版本 `trx_id = 12`、上一版本 `trx_id = 11`、更早版本 `trx_id = 8`。事务 10 最终读到哪一版？",
            options: [
              "读到 trx_id = 11 这一版（12 在活跃列表 m_ids 中不可见，继续顺 roll_ptr 往下找 11，11 不在 m_ids 中说明生成快照前已提交，可见！）",
              "读到 trx_id = 12 最新版",
              "读到 trx_id = 8 最老版"
            ],
            answer: 0,
            rightFeedback: "满分推导！12 属于活跃未提交事务不可见，顺着 `roll_ptr` 往下退到 11；11 落在 `[10, 13)` 之间且不在 `m_ids` 活跃列表里，证明在快照生成瞬间已经提交了，直接命中返回！",
            wrongFeedback: "逐行对照右侧 6 行判定代码：12 在 m_ids 里返回 HIDDEN；继续顺链表找到 11 时，11 在 m_ids 里吗？"
          },
          practice: [
            "在画布中切换不同活跃集合 m_ids，观察探针顺着 Undo 版本链向下匹配命中绿灯的动画。"
          ]
        },
        {
          id: "isolation",
          title: "RC vs RR 隔离级别差异",
          stageTitle: "不可重复读破局：RC 每次 SELECT 重建 ReadView vs RR 复用首个 ReadView",
          badgeType: "隔离级别 · ACID",
          funcName: "READ COMMITTED vs REPEATABLE READ",
          fileName: "05_isolation.sql",
          code: [
            "BEGIN; -- 事务 A (trx_id = 20)",
            "SELECT val FROM t WHERE id = 1; -- 第一次读 (生成 ReadView_1)",
            "-- 期间并发事务 B (trx_id = 21) 修改 val=999 并 COMMIT",
            "SELECT val FROM t WHERE id = 1;",
            "-- RC: 每次查询新建 ReadView_2 -> 读到 999 (不可重复读)",
            "-- RR: 复用第一次 ReadView_1   -> 依然稳稳读到 100 (可重复读)"
          ],
          skeletonCode: [
            "-- TODO: 对比 RC 与 RR 在并发提交后第二次快照读的结果差异"
          ],
          quiz: {
            q: "MySQL 默认隔离级别 REPEATABLE READ (RR) 为什么在同一事务内前后两次快照读不会出现“不可重复读”？",
            options: [
              "因为 RR 模式下只在事务第一次执行快照读时生成一次 ReadView，整个事务期间后续快照读一直复用同一张 ReadView！",
              "因为 RR 会对所有 SELECT 自动加排他锁禁止其他事务提交",
              "因为 RR 每次查询都清空 Undo Log"
            ],
            answer: 0,
            rightFeedback: "答对了！RC 和 RR 在版本链判定规则上完全一模一样，唯一的区别仅仅在于 **ReadView 的生成时机**（每条语句重建 vs 首条复用）！",
            wrongFeedback: "快照读是完全不加锁的哦！想一想为什么第二次 SELECT 看到的依然是老版本？"
          },
          practice: [
            "在画布中切换「READ COMMITTED (每次刷新视图)」与「REPEATABLE READ (锁定首视图)」，对比第二次 SELECT 读出的结果。"
          ]
        }
      ]
    },
    {
      id: "locks",
      num: "06",
      moduleId: "db-b",
      title: "InnoDB 锁机制与死锁检测",
      motto: "MVCC 解决了快照读幻读，而当前读（SELECT ... FOR UPDATE）必须靠 Next-Key Lock（记录锁 + 间隙锁）把开区间缝隙一并锁死，但双向交叉加锁就会引发死锁环！",
      emblem: "Record + Gap Lock",
      sublabs: [
        {
          id: "nextkey",
          title: "记录锁、间隙锁与临键锁",
          stageTitle: "Next-Key Lock = Record Lock + Gap Lock 封堵幻读插入缝隙",
          badgeType: "锁粒度 · InnoDB",
          funcName: "SELECT ... WHERE id = 15 FOR UPDATE",
          fileName: "06_next_key_lock.sql",
          code: [
            "-- 已有索引键: 5, 10, 20, 30",
            "BEGIN;",
            "-- 1. 等值查不存在的 id = 15：临键锁退化为 Gap Lock (10, 20)",
            "SELECT * FROM t WHERE id = 15 FOR UPDATE;",
            "-- 2. 并发事务试图插入 INSERT(16) 被阻塞等待，彻底消灭幻读！",
            "-- 3. 若等值查唯一主键存在的 id = 10：退化为精准 Record Lock [10]"
          ],
          skeletonCode: [
            "-- TODO: 区分唯一键命中退化 Record Lock 与间隙封锁 Gap Lock (10, 20)"
          ],
          quiz: {
            q: "表中有主键 5, 10, 20, 30。在 RR 级别下执行 `SELECT * FROM t WHERE id = 15 FOR UPDATE`（15 不存在），InnoDB 会加上什么锁来阻止其他事务插入 `id = 16`？",
            options: [
              "Gap Lock 间隙锁，锁住开区间 (10, 20)，直接阻塞 11~19 之间的所有新插入",
              "只锁住 id = 15（因为不存在所以不加任何锁）",
              "锁住整张表"
            ],
            answer: 0,
            rightFeedback: "答对了！正是间隙锁把 (10, 20) 这段“空气缝隙”锁死，并发事务才插不进 id=16，从而在当前读下堵死了幻读。",
            wrongFeedback: "如果不存在就不加锁，并发事务插进一条 id=15 或 16 再查一次岂不就多出一行“幻影”了？"
          },
          practice: [
            "切换画布「命中唯一主键 id=10 (退化行锁)」「查空档 id=15 (锁缝隙 10~20)」「范围查询 (临键锁)」，感受锁区间的精准边界。"
          ]
        },
        {
          id: "deadlock",
          title: "死锁环路与 Wait-For 检测",
          stageTitle: "Tx1 (锁 A 等 B) ⇄ Tx2 (锁 B 等 A) 死锁形成与引擎自动回滚牺牲",
          badgeType: "死锁检测 · Wait-For",
          funcName: "Wait-For Graph Cycle Detection",
          fileName: "06_deadlock.sql",
          code: [
            "-- Tx1 持有Row[1]等待Row[2];  Tx2 持有Row[2]等待Row[1]",
            "Tx1: UPDATE t SET v=1 WHERE id = 1; -- 获取 Row[1] 锁",
            "Tx2: UPDATE t SET v=2 WHERE id = 2; -- 获取 Row[2] 锁",
            "Tx1: UPDATE t SET v=1 WHERE id = 2; -- 阻塞等待 Tx2",
            "Tx2: UPDATE t SET v=2 WHERE id = 1; -- 💥 构成等待环！死锁爆发！",
            "-- InnoDB Wait-For 图检测到环，主动回滚 Undo 代价更小的事务释放锁"
          ],
          skeletonCode: [
            "-- TODO: 演示交叉加锁形成等待有向环 -> Wait-For 选牺牲者回滚解套"
          ],
          quiz: {
            q: "业务代码中最简单、最根本的预防跨行死锁（如转账 A→B 与 B→A 并发）的工程规范是什么？",
            options: [
              "约定所有事务按相同固定顺序加锁（例如永远先锁 id 较小的行，再锁 id 较大的行），彻底打破“循环等待”条件！",
              "把所有事务改成 READ UNCOMMITTED",
              "每次更新前先 sleep(1)"
            ],
            answer: 0,
            rightFeedback: "满分！按主键升序统一加锁顺序，等待图永远是有向无环图 (DAG)，从根源上杜绝死锁。",
            wrongFeedback: "死锁四个必要条件里，工程上最容易破坏的是哪一个？（提示：A 等 B、B 等 A 为什么会成环？）"
          },
          practice: [
            "对比画布「💥 交叉顺序触发死锁环」与「按 id 升序加锁无环安全」。"
          ]
        }
      ]
    },
    {
      id: "schema",
      num: "07",
      moduleId: "db-b",
      title: "范式拆解与分库分表",
      motto: "三大范式通过拆分消除数据冗余与更新异常，适度反范式用冗余换 JOIN 性能；当单表突破千万级瓶颈时，水平分表配合一致性哈希让数据均匀平滑扩展。",
      emblem: "1NF→3NF · Hash Ring",
      sublabs: [
        {
          id: "normal",
          title: "1NF / 2NF / 3NF 消除冗余",
          stageTitle: "宽表冗余更新异常 → 2NF 消除部分依赖 → 3NF 消除传递依赖",
          badgeType: "表结构设计 · 范式",
          funcName: "Normalize(1NF -> 2NF -> 3NF)",
          fileName: "07_normalization.sql",
          code: [
            "-- 原始宽表 (订单id, 商品id, 商品名, 客户id, 客户地址)",
            "-- 1NF: 拆分不可再分原子列 (去除多值逗号列表)",
            "-- 2NF: 消除非主属性对联合主键的部分依赖 -> 拆出 Products(商品id, 商品名)",
            "-- 3NF: 消除传递依赖 (订单->客户id->客户地址) -> 拆出 Customers(客户id, 客户地址)"
          ],
          skeletonCode: [
            "-- TODO: 依次消除多值列、部分函数依赖与传递函数依赖"
          ],
          quiz: {
            q: "订单表 `(order_id, customer_id, customer_phone)` 以 `order_id` 为单列主键，这违反了第几范式？为什么？",
            options: [
              "违反了 3NF（第三范式）：存在传递依赖 order_id → customer_id → customer_phone，客户改电话时要改历史全部订单行！",
              "违反了 1NF",
              "已经完全符合 3NF"
            ],
            answer: 0,
            rightFeedback: "答对了！非主键列 `customer_phone` 依赖的是另一个非主键列 `customer_id`，把客户信息独立成表即可消除更新异常。",
            wrongFeedback: "检查一下：`customer_phone` 是直接依赖订单，还是通过 `customer_id` 传递依赖的？"
          },
          practice: [
            "逐步播放画布看冗余宽表如何像细胞分裂一样优雅拆分出 3 张高内聚表。"
          ]
        },
        {
          id: "sharding",
          title: "水平分表与一致性哈希",
          stageTitle: "普通取模扩容全表雪崩 vs 一致性哈希环平滑迁移",
          badgeType: "水平扩展 · Sharding",
          funcName: "ConsistentHashRing::route(uid)",
          fileName: "07_sharding.sql",
          code: [
            "-- 普通取模分 3 库扩容到 4 库: uid % 3 != uid % 4 -> 约 75% 数据大搬迁！",
            "-- 一致性哈希环 [0, 2^32 - 1]：",
            "int pos = hash(uid) % RING_SIZE;",
            "-- 顺时针寻找最近的物理分片节点 Shard[k]",
            "-- 新增 Shard[3] 时，仅迁移新节点逆时针相邻那一小段数据！"
          ],
          skeletonCode: [
            "-- TODO: 计算键在哈希环上的位置并顺时针定位目标 Shard，观察扩容影响范围"
          ],
          quiz: {
            q: "当水平分片从 3 个节点扩容到 4 个节点时，为什么“一致性哈希环”比直接 `uid % N` 优秀得多？",
            options: [
              "一致性哈希下新节点只接管环上紧邻自己的一小段区间的键，其余约 75% 的存量数据纹丝不动；而 `uid % N` 会导致绝大部分数据路由失效大搬迁！",
              "因为一致性哈希不需要计算任何哈希函数",
              "因为一致性哈希能让 3 个节点变成 1 个节点"
            ],
            answer: 0,
            rightFeedback: "完全正确！工程中还会配合“虚拟节点”让各分片在环上的弧长更加均匀。",
            wrongFeedback: "算算 `uid = 5, 6, 7, 8, 9` 在 `% 3` 和 `% 4` 下落在哪个分片——几乎全变了！"
          },
          practice: [
            "点击画布「+1 节点扩容对比」，亲眼比较一致性哈希仅迁移 1 段弧线 vs 朴素取模全盘洗牌！"
          ]
        }
      ]
    },
    {
      id: "cache-db",
      num: "08",
      moduleId: "db-b",
      title: "缓冲池 LRU 与深分页优化",
      motto: "数据库能抗住高并发，一半功劳归于 Buffer Pool 内存缓冲池的改进型 Young/Old LRU 算法防止全表扫描污染热页；慢 SQL 里的百万级深分页也能靠延迟关联一键提速百倍。",
      emblem: "Young/Old · 延迟关联",
      sublabs: [
        {
          id: "lru",
          title: "InnoDB 改进型 Young/Old LRU",
          stageTitle: "普通 LRU 被全表扫描污染 💥 vs InnoDB 5/8 Young + 3/8 Old 隔离开关",
          badgeType: "缓冲池淘汰 · InnoDB",
          funcName: "BufferPool::accessPage(page_id)",
          fileName: "08_buffer_lru.sql",
          code: [
            "-- 改进型 LRU 拆成两段: Young 区 (热页 5/8) + Old 区 (新页 3/8)",
            "if (page not in BufferPool):",
            "    insert_at_head_of_OLD(page);   // ★ 新页先入 Old 区，绝不直接挤掉热页！",
            "if (page in OLD && stay_time > 1s):",
            "    promote_to_head_of_YOUNG(page); // 停留超 1s 再访问才晋升 Young 热区"
          ],
          skeletonCode: [
            "-- TODO: 新加载页放入 Old 头部；防止一次性全表扫描把 Young 区高频热页踢出"
          ],
          quiz: {
            q: "如果 InnoDB 直接使用经典朴素 LRU，夜间一条冷门备份 `SELECT * FROM big_table`（全表扫 100 万页）会产生什么灾难？",
            options: [
              "冷门数据页全部涌入链表头部，把白天真正高频访问的热点数据页全部挤出内存，导致次日缓存命中率暴跌、磁盘 I/O 雪崩！",
              "经典 LRU 会自动拒绝全表扫描",
              "Buffer Pool 容量会自动翻倍"
            ],
            answer: 0,
            rightFeedback: "答对了！InnoDB 把新读取页按兵不动放在 3/8 的 Old 区“观察期”，一次性扫描的冷页过完即淘汰，Young 区真正的热页安然无恙！",
            wrongFeedback: "点击画布上方「💥 朴素 LRU 全表扫描污染」看看原本在最左侧的热页怎么全被一脚踢出去！"
          },
          practice: [
            "同台对比朴素 LRU 与 InnoDB Young/Old 双段 LRU 在突发全表扫描下的热页存活率。"
          ]
        },
        {
          id: "slow",
          title: "深分页延迟关联优化",
          stageTitle: "LIMIT 1000000, 10 百万级无效回表 💥 vs 子查询延迟关联覆盖扫描",
          badgeType: "慢查询治理 · SQL",
          funcName: "Deferred Join (延迟关联)",
          fileName: "08_deep_paging.sql",
          code: [
            "-- 💥 慢查询：扫描前 1000010 行并全部回表取整行，然后丢弃前 100 万行！",
            "SELECT * FROM orders ORDER BY id LIMIT 1000000, 10;",
            "",
            "-- ✅ 延迟关联：子查询仅在瘦二级索引树覆盖扫描 1000010 个 id（零回表）",
            "SELECT o.* FROM orders o",
            "INNER JOIN (SELECT id FROM orders ORDER BY id LIMIT 1000000, 10) tmp",
            "  ON o.id = tmp.id; -- ★ 最终仅对目标 10 行做精准回表！"
          ],
          skeletonCode: [
            "-- TODO: 先用覆盖索引只查 id 完成偏移，再 JOIN 主表仅回表最终 10 行"
          ],
          quiz: {
            q: "深分页优化方案“延迟关联”把回表次数从 `1,000,010` 次骤降到 `10` 次的本质原因是什么？",
            options: [
              "内层子查询只查主键 id，完全命中覆盖索引无需回表；扔掉前 100 万个 id 后，外层只对最终留下的 10 个 id 回表取完整列！",
              "因为 INNER JOIN 不需要使用索引",
              "因为 LIMIT 1000000 被数据库忽略了"
            ],
            answer: 0,
            rightFeedback: "彻底掌握！还可以进一步使用“游标分页”（`WHERE id > last_seen_id LIMIT 10`）直接实现恒定 O(1) 首页速度。",
            wrongFeedback: "想想传统 `SELECT * ... LIMIT 1000000, 10` 丢掉的那一百万行里，每一行是不是都白白做了一次 `SELECT *` 回表？"
          },
          practice: [
            "切换画布「💥 传统深分页百万回表」与「✅ 延迟关联 10 次回表」，看数据流和回表计数器对比。"
          ]
        }
      ]
    }
  ];
})(window);
