# 味见校园 · 数据库文档

> 姓名：汤智科　学号：24001010902　时间：2026-12-03
> 数据库：SQLite 3（Node.js 内置 `node:sqlite`）　文件：`backend/data/app.db`

## 一、概述

项目采用路径 A（真实后端 + 真实数据库），共 4 张表：

| 表名 | 说明 | 与前台对应 |
| --- | --- | --- |
| `tangzhike_category` | 美食分类 | 首页分类导航、列表筛选 |
| `tangzhike_shop` | 店铺 / 内容主数据 | 列表页、详情页 |
| `tangzhike_user` | 用户与管理员 | 登录、注册、个人中心、后台 |
| `tangzhike_review` | 评价 | 详情页评价、后台评价管理、仪表盘趋势 |

关系：

```text
tangzhike_category 1 ── n tangzhike_shop 1 ── n tangzhike_review n ── 1 tangzhike_user
```

- `tangzhike_shop.category_id` → `tangzhike_category.id`
- `tangzhike_review.shop_id` → `tangzhike_shop.id`（删除店铺级联删除评价）
- `tangzhike_review.user_id` → `tangzhike_user.id`（删除用户级联删除评价）

## 二、表结构

### 1. tangzhike_category（分类）

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| id | INTEGER | PK AUTOINCREMENT | 主键 |
| name | TEXT | NOT NULL UNIQUE | 分类名称 |
| icon | TEXT | NOT NULL DEFAULT 'icon-cate' | 本地 SVG 图标名 |
| sort | INTEGER | NOT NULL DEFAULT 0 | 排序，越小越靠前 |
| created_at | TEXT | NOT NULL | 创建时间 |

### 2. tangzhike_shop（店铺）

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| id | INTEGER | PK AUTOINCREMENT | 主键 |
| name | TEXT | NOT NULL | 店铺名称 |
| category_id | INTEGER | NOT NULL, FK | 所属分类 |
| cover | TEXT | NOT NULL | 本地封面图路径 |
| price | REAL | NOT NULL DEFAULT 0 | 人均价格 |
| rating | REAL | NOT NULL DEFAULT 5.0 | 评分 0-5 |
| address | TEXT | NOT NULL | 地址 |
| open_time | TEXT | DEFAULT '' | 营业时间 |
| phone | TEXT | DEFAULT '' | 联系电话 |
| tags | TEXT | DEFAULT '' | 英文逗号分隔的标签 |
| intro | TEXT | DEFAULT '' | 一句话简介（列表展示） |
| detail | TEXT | DEFAULT '' | 详情正文，空行分段 |
| status | INTEGER | DEFAULT 1 | 1 上架 / 0 下架 |
| views | INTEGER | DEFAULT 0 | 浏览量 |
| likes | INTEGER | DEFAULT 0 | 点赞数 |
| created_at | TEXT | NOT NULL | 创建时间 |

索引：`idx_tangzhike_shop_category(category_id)`。

### 3. tangzhike_user（用户）

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| id | INTEGER | PK AUTOINCREMENT | 主键 |
| username | TEXT | NOT NULL UNIQUE | 登录名 |
| password | TEXT | NOT NULL | scrypt 哈希（128 位十六进制） |
| salt | TEXT | NOT NULL | 随机盐（32 位十六进制） |
| nickname | TEXT | DEFAULT '' | 昵称 |
| phone | TEXT | DEFAULT '' | 手机号 |
| role | TEXT | DEFAULT 'user' | `user` / `admin` |
| created_at | TEXT | NOT NULL | 注册时间 |

密码存储方式：`scryptSync(password, salt, 64).toString('hex')`，登录时使用 `crypto.timingSafeEqual` 比较，不保存明文。

### 4. tangzhike_review（评价）

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| id | INTEGER | PK AUTOINCREMENT | 主键 |
| shop_id | INTEGER | NOT NULL, FK | 店铺 id，级联删除 |
| user_id | INTEGER | NOT NULL, FK | 用户 id，级联删除 |
| rating | INTEGER | DEFAULT 5 | 1-5 星 |
| content | TEXT | NOT NULL | 评价内容（2-200 字） |
| created_at | TEXT | NOT NULL | 发布时间 |

索引：`idx_tangzhike_review_shop(shop_id)`。

## 三、SQL 文件与执行顺序

| 顺序 | 文件 | 内容 |
| --- | --- | --- |
| 1 | `backend/sql/schema.sql` | 4 张表、外键、索引 |
| 2 | `backend/sql/seed.sql` | 5 个分类、10 家店铺、3 个用户、12 条评价 |
| 合并 | `backend/sql/tangzhike_database.sql` | 建表 + 测试数据，可一次性重建 |

重建方式（两种任选）：

```bash
# 方式一：使用项目脚本（自动建表并在空库时写入数据）
Remove-Item backend/data/app.db   # 如需彻底重建
npm run init-db

# 方式二：直接执行合并 SQL
sqlite3 backend/data/app.db < backend/sql/tangzhike_database.sql
```

`init-db.js` 具有幂等性：表已存在不会重复创建，分类表非空时不会重复写入种子数据。

## 四、测试数据

| 表 | 条数 | 说明 |
| --- | --- | --- |
| tangzhike_category | 5 | 快餐饭食、面食粉类、小吃烧烤、饮品甜品、早餐轻食 |
| tangzhike_shop | 10 | 覆盖 5 个分类，价格 8-35 元，评分 4.4-4.9 |
| tangzhike_user | 3 | 1 名管理员 + 2 名普通用户 |
| tangzhike_review | 12 | 分布在 1/2/3/4/5/6/7/9/10 号店铺 |

演示账号（明文密码仅用于文档说明，数据库中为哈希）：

| 用户名 | 密码 | 角色 |
| --- | --- | --- |
| tangzhike_admin | admin123456 | admin |
| tangzhike_xiaoyu | 123456 | user |
| tangzhike_lin | lin123456 | user |

店铺示例：

| id | 名称 | 分类 | 人均 | 评分 |
| --- | --- | --- | --- | --- |
| 1 | 老王麻辣烫 | 小吃烧烤 | 16.8 | 4.8 |
| 2 | 兰州牛肉面 | 面食粉类 | 13.0 | 4.7 |
| 3 | 石锅拌饭 | 快餐饭食 | 19.8 | 4.6 |
| 4 | 校门口炸鸡 | 小吃烧烤 | 15.0 | 4.5 |
| 5 | 茶颜观色 | 饮品甜品 | 12.0 | 4.9 |
| 6 | 甜心蛋糕房 | 饮品甜品 | 22.0 | 4.7 |
| 7 | 山东杂粮煎饼 | 早餐轻食 | 8.0 | 4.6 |
| 8 | 樱花寿司 | 早餐轻食 | 26.0 | 4.4 |
| 9 | 川味小炒 | 快餐饭食 | 20.0 | 4.8 |
| 10 | 深夜烧烤摊 | 小吃烧烤 | 35.0 | 4.5 |

## 五、数据一致性约束（服务端）

- 新增 / 修改店铺时校验分类存在、价格 0-999、评分 0-5、名称与地址非空。
- 删除分类前检查该分类下是否仍有店铺，有则拒绝并提示数量。
- 删除用户时禁止删除当前登录账号；管理员角色至少保留一名。
- 用户名为唯一索引，重复注册返回业务错误。
- 所有管理接口先经过 token 鉴权（HMAC-SHA256 签名，7 天有效）与管理员角色校验。

## 六、验收自查

1. 执行 `npm run init-db` 后，`backend/data/app.db` 自动生成。
2. 访问 `GET /api/categories` 返回 5 条分类，`shop_count` 合计 10。
3. 访问 `GET /api/shops?page=1&size=10` 返回 `total: 10`。
4. 使用 `tangzhike_admin / admin123456` 登录后可访问 `/api/admin/overview`，返回统计与图表数据。
5. 清除 localStorage 后直接访问 `admin.html`，会跳转到登录页。
