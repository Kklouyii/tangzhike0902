/**
 * 味见校园 · 数据库连接与初始化
 * 姓名：汤智科    学号：24001010902    时间：2026-12-03
 */
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const TANGZHIKE_DATA_DIR = path.join(__dirname, 'data');
const TANGZHIKE_DB_FILE = path.join(TANGZHIKE_DATA_DIR, 'app.db');

fs.mkdirSync(TANGZHIKE_DATA_DIR, { recursive: true });

const tangzhikeDb = new DatabaseSync(TANGZHIKE_DB_FILE);
tangzhikeDb.exec('PRAGMA foreign_keys = ON');

/** 执行建表脚本，并在空库时写入测试数据 */
function tangzhikeInitDatabase() {
  const schema = fs.readFileSync(path.join(__dirname, 'sql', 'schema.sql'), 'utf8');
  tangzhikeDb.exec(schema);

  const categoryCount = tangzhikeDb.prepare('SELECT COUNT(*) AS total FROM tangzhike_category').get().total;
  if (categoryCount === 0) {
    const seed = fs.readFileSync(path.join(__dirname, 'sql', 'seed.sql'), 'utf8');
    tangzhikeDb.exec(seed);
    console.log('[db] 已写入分类 / 店铺 / 用户 / 评价测试数据');
  }
}

tangzhikeInitDatabase();

module.exports = { tangzhikeDb, tangzhikeInitDatabase, TANGZHIKE_DB_FILE };
