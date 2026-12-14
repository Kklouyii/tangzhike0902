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
