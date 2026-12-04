/**
 * 味见校园 · 数据库连接与初始化
 * 姓名：张同学    学号：2026xxxxxx    时间：2026-12-03
 */
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const ZHANG_DATA_DIR = path.join(__dirname, 'data');
const ZHANG_DB_FILE = path.join(ZHANG_DATA_DIR, 'app.db');

fs.mkdirSync(ZHANG_DATA_DIR, { recursive: true });

const zhangDb = new DatabaseSync(ZHANG_DB_FILE);
zhangDb.exec('PRAGMA foreign_keys = ON');

/** 执行建表脚本，并在空库时写入测试数据 */
function zhangInitDatabase() {
  const schema = fs.readFileSync(path.join(__dirname, 'sql', 'schema.sql'), 'utf8');
  zhangDb.exec(schema);

  const categoryCount = zhangDb.prepare('SELECT COUNT(*) AS total FROM zhang_category').get().total;
  if (categoryCount === 0) {
    const seed = fs.readFileSync(path.join(__dirname, 'sql', 'seed.sql'), 'utf8');
    zhangDb.exec(seed);
    console.log('[db] 已写入分类 / 店铺 / 用户 / 评价测试数据');
  }
}

zhangInitDatabase();

module.exports = { zhangDb, zhangInitDatabase, ZHANG_DB_FILE };
