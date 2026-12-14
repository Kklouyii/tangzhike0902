/**
 * 味见校园 · 离线静态数据导出脚本（开发工具，非运行时依赖）
 * 姓名：汤智科    学号：24001010902    时间：2026-12-14
 * 说明：从 backend/data/app.db 导出真实数据到 frontend/data/*.json，
 *      供前端在静态托管（无 Node 后端）环境下离线降级展示。
 *      运行：node backend/export-data.js   （需 Node.js 22+，使用 node:sqlite）
 */
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const DB_FILE = path.join(__dirname, 'data', 'app.db');
const OUT_DIR = path.join(__dirname, '..', 'frontend', 'data');

if (!fs.existsSync(DB_FILE)) {
  console.error('[export] 未找到数据库：', DB_FILE);
  console.error('[export] 请先执行 npm start 初始化数据库，再运行本脚本。');
  process.exit(1);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
const db = new DatabaseSync(DB_FILE);

function writeJson(name, rows) {
  const file = path.join(OUT_DIR, name);
  fs.writeFileSync(file, JSON.stringify(rows, null, 2), 'utf8');
  console.log(`[export] ${name.padEnd(18)} ${String(rows.length).padStart(3)} 条  ->  ${path.relative(process.cwd(), file)}`);
}

// 分类（含店铺数，对齐 GET /api/categories）
const categories = db.prepare(`
  SELECT c.id, c.name, c.icon, c.sort, COUNT(s.id) AS shop_count
  FROM tangzhike_category c
  LEFT JOIN tangzhike_shop s ON s.category_id = c.id AND s.status = 1
  GROUP BY c.id ORDER BY c.sort ASC, c.id ASC
`).all();

// 店铺（含分类名，对齐 GET /api/shops 与 /api/admin/shops 的列表字段）
const shops = db.prepare(`
  SELECT s.*, c.name AS category_name
  FROM tangzhike_shop s LEFT JOIN tangzhike_category c ON c.id = s.category_id
  ORDER BY s.id ASC
`).all();

// 评价（含店铺名与用户信息，对齐前台 /api/shops/:id/reviews 与后台 /api/admin/reviews）
const reviews = db.prepare(`
  SELECT r.*, s.name AS shop_name, u.nickname, u.username
  FROM tangzhike_review r
  JOIN tangzhike_shop s ON s.id = r.shop_id
  JOIN tangzhike_user u ON u.id = r.user_id
  ORDER BY r.id ASC
`).all();

// 公网前台只导出普通用户；管理员记录与密码盐均不进入公开 JSON
const users = db.prepare(`
  SELECT u.id, u.username, u.nickname, u.phone, u.role, u.created_at,
    (SELECT COUNT(*) FROM tangzhike_review r WHERE r.user_id = u.id) AS review_count
  FROM tangzhike_user u WHERE u.role != 'admin' ORDER BY u.id ASC
`).all();

writeJson('categories.json', categories);
writeJson('shops.json', shops);
writeJson('reviews.json', reviews);
writeJson('users.json', users);

console.log('[export] 完成。离线静态数据已生成，前端在无后端时将自动回退读取这些文件。');
db.close();
