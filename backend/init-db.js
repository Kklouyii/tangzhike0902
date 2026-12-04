/**
 * 味见校园 · 数据库初始化脚本
 * 姓名：张同学    学号：2026xxxxxx    时间：2026-12-03
 * 运行：npm run init-db
 */
const { zhangInitDatabase, ZHANG_DB_FILE } = require('./db');

zhangInitDatabase();
console.log('[init-db] 数据库已就绪：' + ZHANG_DB_FILE);
