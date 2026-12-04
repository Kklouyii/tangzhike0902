-- =============================================================
-- 味见校园 · 数据库完整导出（建表 + 测试数据）
-- 姓名：汤智科    学号：24001010902    时间：2026-12-03
-- 执行：sqlite3 backend/data/app.db < backend/sql/tangzhike_database.sql
-- =============================================================

-- =============================================================
-- 味见校园 · 数据库建表脚本（SQLite）
-- 姓名：汤智科    学号：24001010902    时间：2026-12-03
-- 使用顺序：先执行 schema.sql，再执行 seed.sql
-- =============================================================
PRAGMA foreign_keys = ON;

-- 1. 分类表
CREATE TABLE IF NOT EXISTS tangzhike_category (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT    NOT NULL UNIQUE,
  icon       TEXT    NOT NULL DEFAULT 'icon-cate',
  sort       INTEGER NOT NULL DEFAULT 0,
  created_at TEXT    NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 2. 美食店铺表（前台列表 / 详情主数据）
CREATE TABLE IF NOT EXISTS tangzhike_shop (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT    NOT NULL,
  category_id INTEGER NOT NULL,
  cover       TEXT    NOT NULL,
  price       REAL    NOT NULL DEFAULT 0,
  rating      REAL    NOT NULL DEFAULT 5.0,
  address     TEXT    NOT NULL,
  open_time   TEXT    NOT NULL DEFAULT '',
  phone       TEXT    NOT NULL DEFAULT '',
  tags        TEXT    NOT NULL DEFAULT '',
  intro       TEXT    NOT NULL DEFAULT '',
  detail      TEXT    NOT NULL DEFAULT '',
  status      INTEGER NOT NULL DEFAULT 1,
  views       INTEGER NOT NULL DEFAULT 0,
  likes       INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (category_id) REFERENCES tangzhike_category (id)
);

CREATE INDEX IF NOT EXISTS idx_tangzhike_shop_category ON tangzhike_shop (category_id);

-- 3. 用户表（登录 / 注册 / 后台）
CREATE TABLE IF NOT EXISTS tangzhike_user (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  username   TEXT    NOT NULL UNIQUE,
  password   TEXT    NOT NULL,
  salt       TEXT    NOT NULL,
  nickname   TEXT    NOT NULL DEFAULT '',
  phone      TEXT    NOT NULL DEFAULT '',
  role       TEXT    NOT NULL DEFAULT 'user',
  created_at TEXT    NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 4. 评价表（详情页评论 + 后台管理）
CREATE TABLE IF NOT EXISTS tangzhike_review (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_id    INTEGER NOT NULL,
  user_id    INTEGER NOT NULL,
  rating     INTEGER NOT NULL DEFAULT 5,
  content    TEXT    NOT NULL,
  created_at TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (shop_id) REFERENCES tangzhike_shop (id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES tangzhike_user (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_tangzhike_review_shop ON tangzhike_review (shop_id);


-- =============================================================
-- 味见校园 · 测试数据（SQLite）
-- 姓名：汤智科    学号：24001010902    时间：2026-12-03
-- 说明：所有用户密码均使用 scrypt 加盐加密存储，演示密码见 docs 文档
-- 执行顺序：schema.sql -> seed.sql
-- =============================================================

-- 分类
INSERT OR IGNORE INTO tangzhike_category (id, name, icon, sort) VALUES
  (1, '快餐饭食', 'icon-rice', 1),
  (2, '面食粉类', 'icon-noodle', 2),
  (3, '小吃烧烤', 'icon-bbq', 3),
  (4, '饮品甜品', 'icon-drink', 4),
  (5, '早餐轻食', 'icon-light', 5);

-- 用户（密码：admin123456 / 123456 / lin123456）
INSERT OR IGNORE INTO tangzhike_user (id, username, password, salt, nickname, phone, role, created_at) VALUES
  (1, 'tangzhike_admin',
   '412bb5087785d04a41fa9a5032359ad209f5bcb657bb636ca5a2b7ebeefa3c57dcf2c8a812e1832b615f123627ea33dc0ca68d1b656f76dd910229b505db490f',
   'c48b11acef033f6818e084b19b2f3756', '味见小管家', '13800000001', 'admin', datetime('now', '-30 days', 'localtime')),
  (2, 'tangzhike_xiaoyu',
   '48a5e0a53b46ba72fa046354f9539e5422919034f13ea7b5d5088e86a090f05eea31e2a1c3bf22273193f0b741fb5feade55b03d20c52250cb1941d432c3cef8',
   '625591cf141aa7ad853991a28a1d2f2a', '小雨同学', '13800000002', 'user', datetime('now', '-20 days', 'localtime')),
  (3, 'tangzhike_lin',
   'a4c75c28ee46ec2eb492ec46047e167c275543908574a11b17e10bb72cce21a9c3849af0813aaedc9418c80b00f1872bc2deca13a7b23a45f1de633112f6390d',
   '3a06fa245d73f9244ac228d4eafd4806', '林同学', '13800000003', 'user', datetime('now', '-12 days', 'localtime'));

-- 店铺（前台列表 / 详情主数据）
INSERT OR IGNORE INTO tangzhike_shop
  (id, name, category_id, cover, price, rating, address, open_time, phone, tags, intro, detail, status, views, likes, created_at) VALUES
  (1, '老王麻辣烫', 3, 'images/shop-malatang.jpg', 16.8, 4.8,
   '软件园路 18 号 · 学生二食堂 2F 12 号档口', '10:00 - 21:30', '0411-8800-1201',
   '麻辣鲜香,自选称重,免费加汤',
   '开了十二年的老档口，骨汤打底，辣度从微辣到变态辣，按签子称重，学生党的深夜食堂。',
   '老王家的汤底每天清晨五点开始熬，牛骨与鸡架一同下锅，撇净浮沫后小火慢炖四小时，汤色奶白、入口回甘。辣油是自家炕的二荆条，香而不燥，微辣也有清晰的层次。' || char(10) || char(10) ||
   '档口采用自选称重模式，蔬菜、豆制品、丸滑、肉类分区摆放，价签清晰。推荐组合：宽粉 + 油豆皮 + 手工牛肉丸 + 小油菜，再让老板加一勺麻酱，是很多同学心中的「雨天标配」。' || char(10) || char(10) ||
   '晚自习后人最多，建议 20:30 之后错峰前往；堂食座位约 30 个，打包不额外收费，汤和米饭均可免费续。',
   1, 3268, 412, datetime('now', '-40 days', 'localtime')),

  (2, '兰州牛肉面', 2, 'images/shop-noodle.jpg', 13.0, 4.7,
   '博川路 6 号 · 美食广场 1F A03', '06:30 - 20:00', '0411-8800-1202',
   '一清二白,现拉现煮,免费续面',
   '一清二白三红四绿五黄，面条从毛细到大宽共九种粗细，早八前的排队王。',
   '面案师傅来自兰州，和面时加入蓬灰水，面团筋道有嚼劲。点单时报粗细即可：毛细适合女生，二细最百搭，大宽吸汤能力最强。' || char(10) || char(10) ||
   '汤是清汤，牛骨与牛肉同煮，出锅前撒白萝卜片、香菜和蒜苗，最后淋一勺辣油。牛肉按片给，薄而不断，纹理清晰。' || char(10) || char(10) ||
   '早高峰 7:20 - 7:50 排队约十分钟，可以先在窗口取号再去买豆浆。续面免费，加肉 6 元一份。',
   1, 2891, 356, datetime('now', '-38 days', 'localtime')),

  (3, '石锅拌饭', 1, 'images/shop-bibimbap.jpg', 19.8, 4.6,
   '软件园路 18 号 · 学生一食堂 3F', '10:30 - 20:30', '0411-8800-1203',
   '锅巴香脆,免费小菜,现点现做',
   '石锅烧到 260 度，米饭底层结出金黄锅巴，拌开时滋啦作响，配三款免费小菜。',
   '石锅提前在烤箱里预热，上桌时还在冒泡。米饭选用东北珍珠米，粒粒分明，锅底那层锅巴是最受欢迎的部分，脆而不焦。' || char(10) || char(10) ||
   '招牌是牛肉拌饭：胡萝卜丝、豆芽、菠菜、香菇分别焯水码放，中间一颗溏心蛋，配自家调的韩式辣酱。拌之前建议先把蛋戳破，让蛋液裹住米粒。' || char(10) || char(10) ||
   '每份配海带汤和泡菜、萝卜、豆芽三样小菜，均可免费续一次。两人同行建议一份拌饭加一份豆腐汤。',
   1, 2415, 298, datetime('now', '-35 days', 'localtime')),

  (4, '校门口炸鸡', 3, 'images/shop-chicken.jpg', 15.0, 4.5,
   '东软路 9 号 · 西门南侧临街商铺', '11:00 - 23:00', '0411-8800-1204',
   '外酥里嫩,现炸现卖,夜宵必备',
   '西门排队最长的一家，腌足 12 小时再裹粉现炸，撒上椒盐或甜辣粉。',
   '鸡腿肉去骨切块，用蒜、姜、料酒和秘制腌料冷藏十二小时，出餐前裹两层薄粉，170 度油炸四分半，外壳起鳞片、咬开爆汁。' || char(10) || char(10) ||
   '口味有椒盐、甜辣、蜂蜜芥末三种，可双拼。小份 15 元约八块，大份 26 元适合三人分食；加 3 元可换购冰可乐。' || char(10) || char(10) ||
   '晚间 21 点后是高峰期，建议提前电话下单。店内只有四张高脚桌，多数同学选择打包回宿舍。',
   1, 3102, 388, datetime('now', '-33 days', 'localtime')),

  (5, '茶颜观色', 4, 'images/shop-milktea.jpg', 12.0, 4.9,
   '博川路 6 号 · 美食广场 1F B07', '09:30 - 22:00', '0411-8800-1205',
   '鲜奶奶茶,低糖可选,第二杯半价',
   '用鲜牛乳和现萃茶底，甜度冰量可自由组合，下午三点后第二杯半价。',
   '茶底每四小时现萃一次，茉莉雪芽、栀香乌龙、鸭屎香单丛三款轮换。奶盖用动物奶油现打，咸甜平衡，静置十分钟会出现自然分层。' || char(10) || char(10) ||
   '招牌「栀香奶绿」用栀香乌龙做底，加鲜奶与少量冰糖，回味有花香；「满杯草莓」是季节限定，果肉给得很足。所有饮品可选零卡糖。' || char(10) || char(10) ||
   '小程序点单可免排队，工作日 14:00 - 17:00 第二杯半价，自带杯减 2 元。',
   1, 4520, 690, datetime('now', '-30 days', 'localtime')),

  (6, '甜心蛋糕房', 4, 'images/shop-dessert.jpg', 22.0, 4.7,
   '东软路 12 号 · 生活区步行街', '08:30 - 21:00', '0411-8800-1206',
   '动物奶油,当日现做,生日定制',
   '每天现烤的戚风与动物奶油，草莓蛋糕是招牌，晚七点后切片七折。',
   '蛋糕房每天早上七点开始烤戚风，只用动物奶油，不加植物奶油和香精。草莓季用丹东九九草莓，酸甜比例刚好。' || char(10) || char(10) ||
   '切片蛋糕有草莓、抹茶、巧克力、芋泥四种，单价 18 - 26 元；整只六寸需提前一天预订，可写祝福牌。也供应现烤曲奇和可颂。' || char(10) || char(10) ||
   '晚七点后切片七折，是晚自习后的固定甜点来源。店内有两张小桌，可以坐下来慢慢吃。',
   1, 1980, 245, datetime('now', '-28 days', 'localtime')),

  (7, '山东杂粮煎饼', 5, 'images/shop-jianbing.jpg', 8.0, 4.6,
   '软件园路 18 号 · 学生一食堂 1F 早餐区', '06:00 - 10:30', '0411-8800-1207',
   '现摊现做,杂粮面糊,加蛋免费',
   '六点出摊，杂粮面糊现摊，薄脆自己炸，一套管到中午。',
   '面糊用小米面、玉米面和绿豆面按比例调成，摊出来带自然的粮食香。鸡蛋是现打的，加一个蛋不加价，薄脆每天现炸，咬下去咔嚓作响。' || char(10) || char(10) ||
   '标配是鸡蛋 + 薄脆 + 生菜 + 甜面酱，可选加烤肠、里脊或辣条。辣酱偏香不太辣，能吃辣的可以让阿姨多刷一勺。' || char(10) || char(10) ||
   '早八前的队伍会拐个弯，但出餐很快，平均四十秒一套。十点半收摊，想吃要趁早。',
   1, 1720, 210, datetime('now', '-25 days', 'localtime')),

  (8, '樱花寿司', 5, 'images/shop-sushi.jpg', 26.0, 4.4,
   '博川路 6 号 · 美食广场 2F C02', '10:00 - 21:00', '0411-8800-1208',
   '现做手握,三文鱼厚切,轻食低卡',
   '三文鱼厚切手握，米饭用寿司醋现拌，套餐含味增汤，适合想吃轻食的日子。',
   '寿司米选用越光米，煮好后拌入自调寿司醋，米粒温热时捏制，入口松而不散。三文鱼每天冷链到店，厚切约 8 毫米，油脂分布均匀。' || char(10) || char(10) ||
   '单人套餐 26 元：三文鱼手握两贯、玉子烧一贯、蟹柳沙拉卷四枚，配味增汤和海草。另有照烧鸡排饭、鳗鱼饭可选。' || char(10) || char(10) ||
   '店内提倡光盘，剩食超过 100 克加收 5 元。午市 11:30 - 13:00 人较多，可错峰到 13:30。',
   1, 1533, 168, datetime('now', '-22 days', 'localtime')),

  (9, '川味小炒', 1, 'images/shop-stirfry.jpg', 20.0, 4.8,
   '软件园路 18 号 · 学生二食堂 3F 川湘档口', '10:30 - 20:00', '0411-8800-1209',
   '现炒现做,辣度可选,米饭管饱',
   '师傅是自贡人，泡椒和花椒从老家寄来，辣子鸡和回锅肉是必点。',
   '档口坚持小锅现炒，一锅最多出两份，火候足。辣子鸡用鸡腿肉丁先炸后炒，干辣椒与花椒在热油里激出香气，鸡肉外干香内多汁。' || char(10) || char(10) ||
   '回锅肉用二刀肉，先煮后煸，豆瓣酱是自家晒的，配蒜苗和青椒，肥而不腻。素菜推荐手撕包菜和干煸四季豆。' || char(10) || char(10) ||
   '辣度可分微辣、中辣、特辣，点单时说明即可。米饭和紫菜蛋花汤自助，管饱。',
   1, 2210, 276, datetime('now', '-18 days', 'localtime')),

  (10, '深夜烧烤摊', 3, 'images/shop-bbq.jpg', 35.0, 4.5,
   '东软路 9 号 · 西门夜市 3 号摊', '18:00 - 次日 02:00', '0411-8800-1210',
   '炭火现烤,深夜营业,宿舍聚餐',
   '炭火现烤，羊肉串肥瘦相间，撒孜然和辣椒面，凌晨两点才收摊。',
   '老板每天下午现穿串，羊肉选后腿，三瘦一肥，炭火逼出油脂后撒孜然、辣椒面和盐，外焦里嫩，没有膻味。' || char(10) || char(10) ||
   '除了羊肉串，烤鸡翅、烤茄子、烤韭菜、烤馒头片也很受欢迎。烤茄子会剖开铺满蒜蓉，最后打一颗蛋。人均 35 元左右。' || char(10) || char(10) ||
   '夜市摊位没有堂食座位，多数同学打包回宿舍。凌晨一点后部分单品会打折，雨天不出摊。',
   1, 2680, 331, datetime('now', '-15 days', 'localtime'));

-- 评价
INSERT OR IGNORE INTO tangzhike_review (id, shop_id, user_id, rating, content, created_at) VALUES
  (1, 1, 2, 5, '汤底真的很香，微辣刚刚好，宽粉和油豆皮必点，冬天来一碗太治愈了。', datetime('now', '-6 days', 'localtime')),
  (2, 1, 3, 4, '味道没得说，就是晚高峰排队有点久，建议八点半以后去。', datetime('now', '-4 days', 'localtime')),
  (3, 2, 2, 5, '二细加肉，汤清味浓，早八前十分钟吃完刚好赶上上课。', datetime('now', '-3 days', 'localtime')),
  (4, 2, 3, 5, '续面免费这点很良心，辣油香而不燥，我要的是毛细。', datetime('now', '-1 days', 'localtime')),
  (5, 3, 2, 4, '锅巴很脆，拌开的时候滋滋响，小菜可以续一次很加分。', datetime('now', '-5 days', 'localtime')),
  (6, 4, 3, 5, '炸鸡外皮起鳞，咬开有汁，甜辣味比椒盐更上头。', datetime('now', '-2 days', 'localtime')),
  (7, 5, 2, 5, '栀香奶绿真的能喝出花香，零卡糖对减脂人很友好。', datetime('now', '-7 days', 'localtime')),
  (8, 5, 3, 5, '第二杯半价和室友拼单，性价比很高，奶盖是动物奶油不腻。', datetime('now', '-2 days', 'localtime')),
  (9, 6, 2, 4, '草莓蛋糕奶油很轻，晚七点七折买到很划算。', datetime('now', '-3 days', 'localtime')),
  (10, 7, 3, 5, '六点半去不用排队，加蛋不加价，一套能撑到中午。', datetime('now', '-1 days', 'localtime')),
  (11, 9, 2, 5, '辣子鸡分量足，微辣也很香，米饭管饱适合男生。', datetime('now', '-4 days', 'localtime')),
  (12, 10, 3, 4, '羊肉串肥瘦相间，孜然给得足，打包回宿舍还是热的。', datetime('now', '-1 days', 'localtime'));

