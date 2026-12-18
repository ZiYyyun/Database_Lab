(function (global) {
  "use strict";

  var DSL = global.DSL;
  var esc = DSL.esc;

  var CHAPTER_INTRO = {
    "sql-exec": "欢迎来到 <strong>第 01 章 · SQL 执行引擎</strong>！SQL 写着 <code>SELECT</code> 放最前，但数据库引擎永远先跑 <code>FROM</code> 装表与 <code>WHERE</code> 筛行——看清执行流水线，一切别名/聚合报错迎刃而解！",
    "btree": "进入 <strong>第 02 章 · B+ 树与聚集索引</strong>！InnoDB 把整张表装进按主键排好序的 16KB 矮胖 B+ 树。记住<strong>覆盖索引直接返回，查全列回表一次</strong>！",
    "index-opt": "来到 <strong>第 03 章 · 联合索引与优化</strong>！联合索引 <code>(a,b,c)</code> 就像先按姓再按名排的字典——跳开首列直接查 <code>b</code>，字典当场失效变全表扫描！",
    "wal-log": "进入 <strong>第 04 章 · WAL 日志与两阶段提交</strong>！数据库敢在内存修改后就返回提交成功，全靠 <code>Redo Log</code> 顺序落盘保底与 <code>2PC</code> 锁死主从一致！",
    "mvcc": "欢迎来到 <strong>第 05 章 · MVCC 多版本并发控制</strong>！读写不互斥的秘诀就是每条行修改都留一条 <code>Undo 版本链</code>，并发事务凭 <code>ReadView</code> 快照按图索骥！",
    "locks": "进入 <strong>第 06 章 · InnoDB 锁机制</strong>！当前读 <code>FOR UPDATE</code> 靠 <code>Gap Lock</code> 把数字间的空气缝隙锁死防幻读；但交叉拿锁就会在 <code>Wait-For</code> 图里画出一个死锁闭环！",
    "schema": "来到 <strong>第 07 章 · 范式与分库分表</strong>！三大范式消灭冗余更新异常；水平扩容时用<strong>一致性哈希环</strong>把 75% 全表大搬迁压缩到局部平滑迁移！",
    "cache-db": "压轴大章 <strong>第 08 章 · Buffer Pool 与慢查询治理</strong>！InnoDB 把 LRU 劈成 <code>Young / Old</code> 两段防全表扫描冲垮热页，延迟关联则把百万深分页回表压成 10 次！"
  };

  var SUBLAB_INSIGHT = {
    "sql-exec/pipeline": {
      enter: "盯住 7 步真实执行流：<code>FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT</code>！",
      aha: "把 <code>WHERE</code> 当安检门（进分组前先刷掉不合格单行），把 <code>HAVING</code> 当决赛裁判（分完组再淘汰整组）！",
      trap: "千万别把 <code>COUNT(*) >= 2</code> 或 <code>SELECT</code> 里的别名写进 <code>WHERE</code>，执行到 <code>WHERE</code> 时它们根本还没出生！"
    },
    "sql-exec/join": {
      enter: "对比内连接与左外连接：左表有而右表没有的行（Carol），<code>INNER JOIN</code> 直接踢掉，<code>LEFT JOIN</code> 会给右边补 <code>NULL</code>！",
      aha: "找“从未下过单的用户”神技：<code>LEFT JOIN orders ON ... WHERE orders.id IS NULL</code>！",
      trap: "若把右表过滤条件误写进 <code>WHERE</code>，会当场把 <code>LEFT JOIN</code> 补出来的 <code>NULL</code> 行杀光，使其暗中退化成 <code>INNER JOIN</code>！"
    },
    "btree/search": {
      enter: "看红色闪电动画：二级索引 <code>idx_age</code> 叶子上没有整行数据，只存着主键 <code>id=25</code>，所以必须再回聚集索引树查一趟（回表）！",
      aha: "聚集索引是“书的正文”（按页码 id 排），二级索引是“书后关键词目录”（查到页码后再翻回正文）！",
      trap: "能写 <code>SELECT id, age</code> 命中覆盖索引就绝不随手写 <code>SELECT *</code>，直接省一半 B+ 树查询开销！"
    },
    "btree/split": {
      enter: "B+ 树每一页（16KB）按主键升序紧挨着排：递增主键永远往最右页尾巴追加，零分裂零碎片！",
      aha: "随机 UUID 就像电影院里所有人不按顺序乱插队，每满一排都得把中间那排人强行劈成两半搬家！",
      trap: "点击「💥 随机 UUID 插入引发页分裂」看看页填充率瞬间跌到 50% 的碎片惨状！"
    },
    "index-opt/leftmost": {
      enter: "联合索引 <code>(a, b, c)</code> 先按 <code>a</code> 排、<code>a</code> 同再按 <code>b</code>、<code>b</code> 同再按 <code>c</code>。",
      aha: "范围条件 <code>b > 2</code> 就像“所有姓张且年龄大于 20 的人”——这批人合起来看，名字并不是按字母排好序的，所以 <code>c</code> 无法继续走二分！",
      trap: "跳过首列 <code>a</code>、或者在索引列上套函数 <code>YEAR(a)</code>，B+ 树当场作废退化成全表扫描！"
    },
    "index-opt/covering": {
      enter: "MySQL 5.6 引入的 <strong>ICP 索引下推</strong>：顺手在二级索引叶子上就把 <code>age = 20</code> 筛完，不符合的绝不回表！",
      aha: "原本把所有姓张的人都叫进办公室（回表）再问年龄；现在直接在门口保安亭（引擎层）看一眼年龄就把无关人拦走！",
      trap: "只有二级索引才需要 ICP 减少回表，聚集索引本身叶子就是整行不需要下推。"
    },
    "wal-log/wal": {
      enter: "WAL 的精髓：内存改完数据页先放 Buffer Pool 当“脏页”，<strong>只把轻量的 Redo Log 顺序追加 fsync 落盘</strong>就敢返回 COMMIT 成功！",
      aha: "点击「⚡ 模拟断电重放恢复」，看内存脏页灰飞烟灭后，InnoDB 如何靠磁盘 Redo Log 把 900 完整复活回来！",
      trap: "随机写磁盘磁头满盘乱跑慢如蜗牛，顺序追加写 Redo Log 则快如闪电！"
    },
    "wal-log/two-phase": {
      enter: "InnoDB 引擎写 <code>Redo</code>，MySQL Server 写 <code>Binlog</code>——两阶段提交用公共 <code>XID</code> 把两本账死死绑在一起！",
      aha: "崩溃恢复时，只要 <code>Binlog</code> 写完整了就补提交 <code>Redo</code>；只要 <code>Binlog</code> 缺失就回滚 <code>Redo</code>，主从永远不分裂！",
      trap: "若没有 2PC，先写完 Binlog 再写 Redo 途中掉电，从库多了数据、主库丢了数据，永久不一致！"
    },
    "mvcc/readview": {
      enter: "每次事务修改都在 <code>Undo Log</code> 留下一条旧版本并由 <code>roll_ptr</code> 串联成链。查询时带着 <code>ReadView</code> 身份证自顶向下匹配！",
      aha: "四句口诀：<code>==自己</code> 可见，<code>&lt;min</code> 已提交可见，<code>&gt;=max</code> 未开启不可见，中间态查 <code>m_ids</code> 活跃名单！",
      trap: "顺着 <code>roll_ptr</code> 一旦遇到可见版本立刻返回，绝对不会继续往下读更老的版本。"
    },
    "mvcc/isolation": {
      enter: "RC 和 RR 查版本链的代码完全一模一样！唯一的秘密在于<strong>生成 ReadView 的次数</strong>！",
      aha: "RC 是每条 <code>SELECT</code> 拍一张新快照；RR 是事务第一条 <code>SELECT</code> 拍一张快照后整个事务全程复用！",
      trap: "注意：普通 <code>SELECT</code> 是快照读不加锁，而 <code>SELECT ... FOR UPDATE</code> 是当前读，会直接读最新已提交版并加锁！"
    },
    "locks/nextkey": {
      enter: "Next-Key Lock = 记录锁（锁行）+ 间隙锁（锁行与行之间的开区间空气）！",
      aha: "即使表里根本没有 <code>id = 15</code> 这条记录，间隙锁也会把 <code>(10, 20)</code> 这段空档锁死，让别人插不进任何幻影行！",
      trap: "唯独在唯一索引做“等值查询且命中存在行”时，Next-Key Lock 才会优雅退化成单纯的 Record Lock 行锁。"
    },
    "locks/deadlock": {
      enter: "Tx1 拿了 1 等 2，Tx2 拿了 2 等 1——<code>Wait-For Graph</code> 一旦发现有向环，立刻自动牺牲回滚其中一方解开死锁！",
      aha: "预防死锁最简单有效的工程铁律：<strong>所有并发事务按相同升序（比如先小 id 后大 id）申请锁</strong>，环路永不成立！",
      trap: "高并发下尽量减小事务粒度，把耗时网络 RPC 移出事务外，缩短持锁时间。"
    },
    "schema/normal": {
      enter: "1NF 保原子列、2NF 消部分依赖、3NF 消传递依赖！",
      aha: "看到一张表里“改一个客户电话要动几万条订单”，这就是典型的 3NF 传递依赖冗余信号！",
      trap: "高并发读多写少场景也可以适度“反范式”冗余一两个常用字段（如订单表冗余下单时商品名），省掉跨表 JOIN。"
    },
    "schema/sharding": {
      enter: "把哈希值首尾相连成 <code>0 ~ 360°</code> 圆环：每个分片只接管逆时针相邻一段弧线的数据！",
      aha: "点击「+1 扩容 Shard3」，你会发现 80% 以上的存量数据根本不用搬家，只有紧挨着新节点的少量数据迁过去！",
      trap: "节点太少时容易分布不均（数据倾斜），工程中通常为每个物理节点挂载上百个“虚拟节点”。"
    },
    "cache-db/lru": {
      enter: "InnoDB 把 Buffer Pool 的 LRU 链表按 <code>5 : 3</code> 切分：前 5/8 是 <strong>Young 热区</strong>，后 3/8 是 <strong>Old 观察区</strong>！",
      aha: "新读进来的冷页只能先呆在 Old 区头部蹲着，想进 Young 热区？先熬过 1 秒再被访问一次再说！",
      trap: "普通朴素 LRU 遇到一条 <code>SELECT *</code> 全表扫描就会瞬间被冷页洗劫一空！"
    },
    "cache-db/slow": {
      enter: "为什么 <code>LIMIT 1000000, 10</code> 慢得离谱？因为它老老实实回表捞了前 100 万整行然后全扔掉！",
      aha: "<strong>延迟关联</strong>先让子查询在覆盖索引上只抓 10 个主键 <code>id</code> 出来（零回表），外层只对这 10 个 <code>id</code> 回表！",
      trap: "若业务允许“下一页”，直接传 <code>WHERE id &gt; last_id LIMIT 10</code> 游标分页更香，翻到第 1 亿页照样毫秒级！"
    }
  };

  var JOKES = [
    "别戳啦！我正以隔离级别 <code>REPEATABLE READ</code> 守护你的屏幕呢~ ✨",
    "DBA 的终极梦想：<code>DROP TABLE</code> 前先手动 <code>BEGIN;</code>，<code>DELETE</code> 不忘写 <code>WHERE</code>！",
    "为什么程序员相亲最爱点菜？因为他们最怕 <code>INNER JOIN</code> 配对失败返回空集！",
    "按住我的顶栏可以拖到任何地方，点「🎬 字幕」还能切底部宽屏沉浸字幕条哦！"
  ];

  function buildAvatarSVG() {
    return (
      '<svg class="cp-svg" viewBox="0 0 64 64" width="52" height="52" fill="none">' +
        '<line x1="32" y1="5" x2="32" y2="13" stroke="#A599FF" stroke-width="2.5" stroke-linecap="round"/>' +
        '<circle id="cp-ant-bulb" cx="32" cy="5" r="3.5" fill="#BEF264"/>' +
        '<rect x="8" y="13" width="48" height="42" rx="14" fill="#1E2436" stroke="#A599FF" stroke-width="2.2"/>' +
        '<rect x="14" y="19" width="36" height="26" rx="9" fill="#0B0F1A" stroke="rgba(190,242,100,0.3)" stroke-width="1.2"/>' +
        '<g id="cp-eyes-group">' +
          '<circle class="cp-pupil" cx="24" cy="31" r="3.8" fill="#BEF264"/>' +
          '<circle class="cp-pupil" cx="40" cy="31" r="3.8" fill="#BEF264"/>' +
        "</g>" +
        '<path id="cp-mouth" d="M 27 39 Q 32 42.5 37 39" stroke="#BEF264" stroke-width="2" stroke-linecap="round" fill="none"/>' +
        '<rect x="4" y="27" width="4" height="12" rx="2" fill="#6D5CE7"/>' +
        '<rect x="56" y="27" width="4" height="12" rx="2" fill="#6D5CE7"/>' +
      "</svg>"
    );
  }

  DSL.Companion = (function () {
    var podEl, eyesEl, mouthEl, bulbEl, avatarWrap, tagEl, speechEl, modeBtn;
    var currentMood = "guide", currentRoute = "sql-exec/pipeline", subtitleMode = false, minimized = false, jokeIdx = 0;

    function wrapBouncyHtml(html, stepMs) {
      var tokens = String(html || "").match(/<[^>]+>|&[a-zA-Z0-9#]+;|[\s\S]/g) || [];
      var ms = stepMs || 13, charIdx = 0, out = "";
      for (var i = 0; i < tokens.length; i++) {
        var tk = tokens[i];
        if (tk.charAt(0) === "<" || tk === " " || tk === "\t" || tk === "\n") out += tk;
        else {
          out += '<span class="cp-char" style="--cd:' + (Math.min(charIdx, 52) * ms) + 'ms">' + tk + "</span>";
          charIdx++;
        }
      }
      return out;
    }

    function init() {
      var root = typeof document !== "undefined" && document.getElementById("companion-root");
      if (!root) return;
      root.innerHTML =
        '<aside id="companion-pod" class="companion-pod" aria-label="数据库内核精灵对话框">' +
          '<div class="cp-topbar" id="cp-drag-bar" title="按住可任意拖动对话框位置">' +
            '<div class="cp-agent-id"><span class="cp-live-dot"></span><span>' + wrapBouncyHtml("SQL-01 · 索引精灵", 22) + '</span><span class="cp-context-tag" id="cp-tag">实时导览</span></div>' +
            '<div class="cp-win-btns"><button type="button" class="cp-icon-btn" id="cp-mode-btn">🎬 字幕</button><button type="button" class="cp-icon-btn" id="cp-min-btn">－</button></div>' +
          "</div>" +
          '<div class="cp-body">' +
            '<div class="cp-avatar-wrap" id="cp-avatar" title="戳我试试彩蛋 / 最小化时点击展开">' + buildAvatarSVG() + "</div>" +
            '<div class="cp-content-col"><div class="cp-speech" id="cp-speech">' + wrapBouncyHtml("正在连接 InnoDB 存储引擎...", 20) + "</div></div>" +
          "</div>" +
          '<div class="cp-footer">' +
            '<button type="button" class="cp-chip" id="cp-btn-aha">💡 一句话秒懂</button>' +
            '<button type="button" class="cp-chip chip-danger" id="cp-btn-trap">⚡ 揭秘/引爆暗坑</button>' +
            '<button type="button" class="cp-chip" id="cp-btn-quiz">🎯 考考我</button>' +
          "</div>" +
        "</aside>";

      podEl = document.getElementById("companion-pod");
      eyesEl = document.getElementById("cp-eyes-group");
      mouthEl = document.getElementById("cp-mouth");
      bulbEl = document.getElementById("cp-ant-bulb");
      avatarWrap = document.getElementById("cp-avatar");
      tagEl = document.getElementById("cp-tag");
      speechEl = document.getElementById("cp-speech");
      modeBtn = document.getElementById("cp-mode-btn");
      if (!podEl) return;

      _bindDragging();
      _bindControls();
      _bindEyeTracking();
      _bindEvents();
    }

    function setMood(mood) {
      currentMood = mood || "guide";
      if (!podEl || !eyesEl || !mouthEl || !bulbEl) return;
      podEl.classList.remove("mood-warn", "mood-party", "mood-eureka");
      if (mood === "warn" || mood === "party" || mood === "eureka") podEl.classList.add("mood-" + mood);
      if (avatarWrap && avatarWrap.classList) { avatarWrap.classList.remove("cp-avatar-bounce"); void avatarWrap.offsetWidth; avatarWrap.classList.add("cp-avatar-bounce"); }

      if (mood === "warn") {
        bulbEl.setAttribute("fill", "#FB7185");
        eyesEl.innerHTML = '<text x="24" y="35" text-anchor="middle" fill="#FB7185" font-size="14" font-weight="900" font-family="monospace">!</text><text x="40" y="35" text-anchor="middle" fill="#FB7185" font-size="14" font-weight="900" font-family="monospace">!</text>';
        mouthEl.setAttribute("d", "M 26 41 Q 32 36.5 38 41"); mouthEl.setAttribute("stroke", "#FB7185");
      } else if (mood === "eureka") {
        bulbEl.setAttribute("fill", "#BEF264");
        eyesEl.innerHTML = '<text x="24" y="35" text-anchor="middle" fill="#BEF264" font-size="13" font-weight="900">✦</text><text x="40" y="35" text-anchor="middle" fill="#BEF264" font-size="13" font-weight="900">✦</text>';
        mouthEl.setAttribute("d", "M 25 38 Q 32 44 39 38"); mouthEl.setAttribute("stroke", "#BEF264");
      } else if (mood === "party") {
        bulbEl.setAttribute("fill", "#34D399");
        eyesEl.innerHTML = '<path d="M 20 32 Q 24 27 28 32" stroke="#BEF264" stroke-width="2.4" stroke-linecap="round" fill="none"/><path d="M 36 32 Q 40 27 44 32" stroke="#BEF264" stroke-width="2.4" stroke-linecap="round" fill="none"/>';
        mouthEl.setAttribute("d", "M 25 38 Q 32 45 39 38"); mouthEl.setAttribute("stroke", "#34D399");
      } else if (mood === "think") {
        bulbEl.setAttribute("fill", "#A599FF");
        eyesEl.innerHTML = '<rect x="19" y="29" width="10" height="3.2" rx="1.5" fill="#A599FF"/><rect x="35" y="29" width="10" height="3.2" rx="1.5" fill="#A599FF"/>';
        mouthEl.setAttribute("d", "M 27 39 L 37 39"); mouthEl.setAttribute("stroke", "#A599FF");
      } else if (mood === "dizzy") {
        bulbEl.setAttribute("fill", "#FBBF24");
        eyesEl.innerHTML = '<text x="24" y="35" text-anchor="middle" fill="#FBBF24" font-size="12.5" font-weight="900" font-family="monospace">@</text><text x="40" y="35" text-anchor="middle" fill="#FBBF24" font-size="12.5" font-weight="900" font-family="monospace">@</text>';
        mouthEl.setAttribute("d", "M 26 40 Q 29 37 32 40 T 38 40"); mouthEl.setAttribute("stroke", "#FBBF24");
      } else {
        bulbEl.setAttribute("fill", "#BEF264");
        eyesEl.innerHTML = '<circle class="cp-pupil" cx="24" cy="31" r="3.8" fill="#BEF264"/><circle class="cp-pupil" cx="40" cy="31" r="3.8" fill="#BEF264"/>';
        mouthEl.setAttribute("d", "M 27 39 Q 32 42.5 37 39"); mouthEl.setAttribute("stroke", "#BEF264");
      }
    }

    function say(opts) {
      if (!speechEl || !podEl) return;
      if (tagEl) tagEl.textContent = opts.tag || "内核解析";
      setMood(opts.mood || "guide");
      speechEl.classList.remove("instant-reveal");
      speechEl.innerHTML = wrapBouncyHtml(opts.html || "", 13);
    }

    function _bindControls() {
      var minBtn = document.getElementById("cp-min-btn");
      var ahaBtn = document.getElementById("cp-btn-aha");
      var trapBtn = document.getElementById("cp-btn-trap");
      var quizBtn = document.getElementById("cp-btn-quiz");

      if (speechEl && speechEl.addEventListener) speechEl.addEventListener("click", function () { speechEl.classList.add("instant-reveal"); });

      if (modeBtn && modeBtn.addEventListener) {
        modeBtn.addEventListener("click", function (e) {
          e.stopPropagation();
          subtitleMode = !subtitleMode;
          podEl.classList.toggle("subtitle-mode", subtitleMode);
          modeBtn.textContent = subtitleMode ? "💬 卡片" : "🎬 字幕";
          if (subtitleMode) {
            var w = Math.min(740, (global.innerWidth || 1200) - 32);
            podEl.style.left = Math.max(16, Math.round(((global.innerWidth || 1200) - w) / 2)) + "px";
            podEl.style.top = ""; podEl.style.right = "auto"; podEl.style.bottom = "18px";
            say({ tag: "🎬 沉浸字幕坞", mood: "eureka", html: "已切到底部宽屏字幕模式！每点击一个 SQL 步骤、索引分支或锁状态，这里同步解说核心原理~" });
          } else {
            podEl.style.left = ""; podEl.style.top = ""; podEl.style.right = "24px"; podEl.style.bottom = "22px";
            say({ tag: "💬 精灵对话框", mood: "guide", html: "已切回悬浮对话框模式，想放哪就拖去哪~" });
          }
          DSL.Audio.pop();
        });
      }

      if (minBtn && minBtn.addEventListener) {
        minBtn.addEventListener("click", function (e) {
          e.stopPropagation(); minimized = true; podEl.classList.add("minimized");
          podEl.style.left = ""; podEl.style.top = ""; podEl.style.right = "22px"; podEl.style.bottom = "22px";
          DSL.Audio.pop();
        });
      }

      if (avatarWrap && avatarWrap.addEventListener) {
        avatarWrap.addEventListener("click", function () {
          if (podEl._wasDragged) return;
          if (minimized) { minimized = false; podEl.classList.remove("minimized"); DSL.Audio.pop(); say({ tag: "重连成功", mood: "eureka", html: "事务 <code>BEGIN</code>！我回来陪你拆解数据库内核啦~" }); return; }
          var jk = JOKES[jokeIdx++ % JOKES.length];
          DSL.Audio.pop();
          say({ tag: "🎲 DBA 彩蛋", mood: "party", html: jk });
        });
      }

      if (ahaBtn) ahaBtn.addEventListener("click", function () {
        var info = SUBLAB_INSIGHT[currentRoute] || {};
        DSL.Audio.pop();
        say({ tag: "💡 一句话秒懂", mood: "eureka", html: info.aha || "记住索引有序性、日志先写、读视图快照三大基石！" });
      });

      if (trapBtn) trapBtn.addEventListener("click", function () {
        var bugBtn = typeof document !== "undefined" && document.querySelector("#wb-case-bar .bug-btn");
        if (bugBtn && !bugBtn.classList.contains("active")) { bugBtn.click(); return; }
        var info = SUBLAB_INSIGHT[currentRoute] || {};
        DSL.Audio.bug();
        say({ tag: "⚡ 生产高频暗坑", mood: "warn", html: info.trap || "小心全表扫描、回表放大与交叉加锁死锁！" });
      });

      if (quizBtn) quizBtn.addEventListener("click", function () {
        var g = typeof document !== "undefined" && document.getElementById("guess-mount");
        if (g && g.scrollIntoView) { g.scrollIntoView({ behavior: "smooth", block: "center" }); g.classList.add("spotlight-ring"); setTimeout(function () { g.classList.remove("spotlight-ring"); }, 1800); }
        DSL.Audio.pop();
        say({ tag: "🎯 随堂挑战", mood: "eureka", html: "来挑战下方的<strong>「先猜一下」</strong>吧！" });
      });
    }

    function _bindDragging() {
      var dragBar = document.getElementById("cp-drag-bar");
      if (!dragBar || !podEl || !podEl.addEventListener) return;
      var dragging = false, startX = 0, startY = 0, origLeft = 0, origTop = 0, lastX = 0, reversals = 0, lastDir = 0, resetT = null;

      podEl.addEventListener("pointerdown", function (e) {
        if (e.target && e.target.closest && e.target.closest("button")) return;
        if (!minimized && !(e.target && e.target.closest && e.target.closest("#cp-drag-bar"))) return;
        var rect = podEl.getBoundingClientRect();
        dragging = true; podEl._wasDragged = false;
        startX = e.clientX; startY = e.clientY; lastX = e.clientX; reversals = 0;
        origLeft = rect.left; origTop = rect.top;
        podEl.classList.add("is-dragging");
        if (podEl.setPointerCapture && e.pointerId !== undefined) try { podEl.setPointerCapture(e.pointerId); } catch (err) {}
      });

      podEl.addEventListener("pointermove", function (e) {
        if (!dragging) return;
        var dx = e.clientX - startX, dy = e.clientY - startY;
        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) podEl._wasDragged = true;
        var vw = global.innerWidth || 1280, vh = global.innerHeight || 800, rect = podEl.getBoundingClientRect();
        podEl.style.left = Math.max(8, Math.min(vw - rect.width - 8, origLeft + dx)) + "px";
        podEl.style.top = Math.max(60, Math.min(vh - rect.height - 8, origTop + dy)) + "px";
        podEl.style.right = "auto"; podEl.style.bottom = "auto";
        var vx = e.clientX - lastX; lastX = e.clientX;
        podEl.style.transform = "rotate(" + Math.max(-5, Math.min(5, vx * 0.22)).toFixed(1) + "deg)";
        if (Math.abs(vx) > 14) {
          var dir = vx > 0 ? 1 : -1;
          if (lastDir && dir !== lastDir) {
            reversals++; clearTimeout(resetT); resetT = setTimeout(function () { reversals = 0; }, 500);
            if (reversals >= 5 && !minimized) {
              reversals = 0; DSL.Audio.wrong();
              say({ tag: "😵 死锁眩晕", mood: "dizzy", html: "晃晕啦 <code>@_@</code>！再晃我的事务就要触发 <code>ROLLBACK</code> 啦~" });
            }
          }
          lastDir = dir;
        }
      });

      function endDrag(e) {
        if (!dragging) return;
        dragging = false; podEl.classList.remove("is-dragging"); podEl.style.transform = "";
        if (podEl.releasePointerCapture && e.pointerId !== undefined) try { podEl.releasePointerCapture(e.pointerId); } catch (err) {}
        setTimeout(function () { podEl._wasDragged = false; }, 60);
      }
      podEl.addEventListener("pointerup", endDrag);
      podEl.addEventListener("pointercancel", endDrag);
    }

    function _bindEyeTracking() {
      if (typeof document === "undefined" || !document.addEventListener) return;
      document.addEventListener("pointermove", function (e) {
        if (currentMood !== "guide" || !podEl || !eyesEl) return;
        var r = podEl.getBoundingClientRect();
        if (!r.width) return;
        var ang = Math.atan2(e.clientY - (r.top + 45), e.clientX - (r.left + 38));
        var dist = Math.min(2.4, Math.hypot(e.clientX - (r.left + 38), e.clientY - (r.top + 45)) / 90);
        var ox = Math.cos(ang) * dist, oy = Math.sin(ang) * dist;
        var pupils = eyesEl.querySelectorAll(".cp-pupil");
        if (pupils[0]) { pupils[0].setAttribute("cx", (24 + ox).toFixed(1)); pupils[0].setAttribute("cy", (31 + oy).toFixed(1)); }
        if (pupils[1]) { pupils[1].setAttribute("cx", (40 + ox).toFixed(1)); pupils[1].setAttribute("cy", (31 + oy).toFixed(1)); }
      });
    }

    function _bindEvents() {
      DSL.on("routeChange", function (p) {
        currentRoute = p.routeKey;
        var info = SUBLAB_INSIGHT[p.routeKey] || {};
        if (p.chapterChanged && CHAPTER_INTRO[p.chapter.id]) {
          say({ tag: "第 " + p.chapter.num + " 章导览", mood: "guide", html: CHAPTER_INTRO[p.chapter.id] + (info.enter ? "<br/>↳ <strong>本节重点：</strong>" + info.enter : "") });
        } else {
          say({ tag: "实验切换 · " + p.sublab.title, mood: "guide", html: info.enter || ("进入 <code>" + esc(p.sublab.funcName) + "</code>！") });
        }
      });

      DSL.on("stepChange", function (p) {
        var st = p.step; if (!st) return;
        var badge = "步骤 " + (p.idx + 1) + "/" + p.total + " · L" + (st.line || 1);
        if (st.isBug) { say({ tag: "💥 故障警报 · " + badge, mood: "warn", html: "<strong>" + esc(st.title) + "</strong><br/>" + esc(st.detail) }); return; }
        var isLast = p.idx === p.total - 1 && p.total > 1;
        say({ tag: (isLast ? "✨ 执行完成 · " : "引擎追踪 · ") + badge, mood: isLast ? "eureka" : "think", html: "<strong>" + esc(st.title) + "</strong>：" + esc(st.detail) });
      });

      DSL.on("playToggle", function (p) {
        say(p.playing
          ? { tag: "▶ 自动推演中", mood: "think", html: "正在演进 SQL / 存储引擎步骤，按 <kbd>Space</kbd> 可随时定格剖析！" }
          : { tag: "⏸ 定格剖析", mood: "guide", html: "已停在第 <strong>" + (p.idx + 1) + "</strong> 步，可用 <kbd>←</kbd><kbd>→</kbd> 前后单步微调。" });
      });

      DSL.on("speedChange", function (p) {
        say({ tag: "⏱ 倍速 " + p.speed + "×", mood: "guide", html: "已切换至 <code>" + p.speed + "×</code> 播放倍速。" });
      });

      DSL.on("toolbarAction", function (p) {
        var st = p.step;
        if (p.isBugBtn || (st && st.isBug)) say({ tag: "💥 故障模拟", mood: "warn", html: st ? ("<strong>" + esc(st.title) + "</strong> — " + esc(st.detail)) : esc(p.label) });
        else say({ tag: "🧪 工况切换 · " + p.label, mood: "eureka", html: st ? ("已载入「<strong>" + esc(p.label) + "</strong>」：" + esc(st.title)) : esc(p.label) });
      });

      DSL.on("skeletonToggle", function (p) {
        say({ tag: p.skeletonMode ? "📝 SQL 练习骨架" : "🔓 完整实现", mood: p.skeletonMode ? "think" : "eureka", html: p.skeletonMode ? "核心逻辑已隐藏为 <code>-- TODO</code>，试试自己推理出 SQL / 锁规则！" : "已恢复完整 SQL 与引擎执行逻辑！" });
      });

      DSL.on("copyCode", function (p) {
        say({ tag: "📋 SQL 已复制", mood: "eureka", html: "<code>" + esc(p.sublab.fileName) + "</code> 已复制！配合 <code>EXPLAIN ANALYZE</code> 在本地库实测效果更佳~" });
      });

      DSL.on("quizAttempt", function (p) {
        say(p.correct
          ? { tag: "🎉 一击必中！", mood: "party", html: "<strong>" + esc(p.feedback) + "</strong>" + (p.chapterCleared ? "<br/>🏆 本章全部实验已通关！" : "") }
          : { tag: "🤔 差一点！", mood: "think", html: "<strong>" + esc(p.feedback) + "</strong>" });
      });

      DSL.on("topAction", function (p) {
        say({ tag: p.tag || "控制台", mood: p.mood || "guide", html: p.html || "" });
      });
    }

    return { init: init, say: say, wrapBouncyHtml: wrapBouncyHtml };
  })();
})(window);
