/**
 * 味见校园 · 数据库初始化脚本
 * 姓名：汤智科    学号：24001010902    时间：2026-12-03
 * 运行：npm run init-db
 */
const { tangzhikeInitDatabase, TANGZHIKE_DB_FILE } = require('./db');

tangzhikeInitDatabase();
console.log('[init-db] 数据库已就绪：' + TANGZHIKE_DB_FILE);
