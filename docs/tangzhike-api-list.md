# 味见校园 · 全部接口一览

> 基础地址：`http://localhost:3000`（本地）或 Render 部署地址
> 详细请求 / 响应示例见 [tangzhike-interface.md](tangzhike-interface.md)
> 共 **34 个接口**：前台 16 个，后台 18 个

## 一、通用约定

| 项目 | 说明 |
| --- | --- |
| 响应结构 | `{ "code": 0, "message": "ok", "data": ... }` |
| 成功判断 | `code === 0` |
| 鉴权方式 | 请求头 `Authorization: Bearer <token>` |
| 分页参数 | `page` 从 1 开始，`size` 默认 8 / 10，返回 `{ total, page, size, list }` |
| 管理员接口 | 必须登录且 `role = admin`，否则返回 401 / 403 |

## 二、前台接口（16 个）

| # | 方法 | 路径 | 登录 | 说明 |
| --- | --- | --- | --- | --- |
| 1 | GET | `/api/captcha` | 否 | 获取 SVG 图形验证码（返回 id + base64 图片） |
| 2 | POST | `/api/user/register` | 否 | 注册（用户名、手机号、密码、验证码） |
| 3 | POST | `/api/user/login` | 否 | 登录（账号、密码、验证码），返回 token |
| 4 | GET | `/api/user/profile` | 是 | 获取当前登录用户资料 |
| 5 | PUT | `/api/user/profile` | 是 | 修改昵称、手机号、简介 |
| 6 | GET | `/api/categories` | 否 | 分类列表（含每家分类的店铺数） |
| 7 | GET | `/api/shops` | 否 | 店铺分页列表，支持 `category`、`sort`、`page`、`size` |
| 8 | GET | `/api/shops/search` | 否 | 关键词搜索，参数 `kw` |
| 9 | GET | `/api/shops/hot` | 否 | 热门店铺（按浏览量） |
| 10 | GET | `/api/shops/:id` | 否 | 店铺详情，同时增加浏览量 |
| 11 | GET | `/api/shops/:id/reviews` | 否 | 某店铺的评价列表 |
| 12 | POST | `/api/shops/:id/reviews` | 是 | 发布评价（评分 + 内容） |
| 13 | GET | `/api/shops/:id/related` | 否 | 同分类相关推荐 |
| 14 | GET | `/api/favorites?ids=1,2` | 否 | 按 id 批量获取收藏店铺 |
| 15 | GET | `/api/ai/status` | 否 | 查询是否已配置大模型 |
| 16 | POST | `/api/ai/summary` | 否 | 生成 AI 食评摘要（未配置密钥时本地摘要） |

## 三、后台接口（18 个，均需管理员登录）

| # | 方法 | 路径 | 说明 |
| --- | --- | --- | --- |
| 17 | GET | `/api/admin/overview` | 仪表盘：数量统计、分类分布、近 7 天趋势、TOP5 |
| 18 | GET | `/api/admin/shops` | 店铺列表，支持 `page`、`size`、`kw` |
| 19 | POST | `/api/admin/shops` | 新增店铺 |
| 20 | PUT | `/api/admin/shops/:id` | 修改店铺 |
| 21 | DELETE | `/api/admin/shops/:id` | 删除店铺（关联评价级联删除） |
| 22 | GET | `/api/admin/categories` | 分类列表，支持分页与搜索 |
| 23 | POST | `/api/admin/categories` | 新增分类（name / icon / sort） |
| 24 | PUT | `/api/admin/categories/:id` | 修改分类 |
| 25 | DELETE | `/api/admin/categories/:id` | 删除分类（分类下有店铺时拒绝） |
| 26 | GET | `/api/admin/users` | 用户列表，支持分页与搜索 |
| 27 | POST | `/api/admin/users` | 新增用户 |
| 28 | PUT | `/api/admin/users/:id` | 修改用户（密码选填） |
| 29 | DELETE | `/api/admin/users/:id` | 删除用户（不能删自己 / 最后一名管理员） |
| 30 | GET | `/api/admin/reviews` | 评价列表，关联店铺与用户 |
| 31 | POST | `/api/admin/reviews` | 新增评价 |
| 32 | PUT | `/api/admin/reviews/:id` | 修改评价 |
| 33 | DELETE | `/api/admin/reviews/:id` | 删除评价 |
| 34 | POST | `/api/admin/upload` | 上传店铺封面，支持 JPG/PNG/WebP/GIF，最大 2MB |

## 四、状态码

| code | 含义 | HTTP 状态 |
| --- | --- | --- |
| 0 | 成功 | 200 |
| 400 | 参数 / 业务校验失败 | 200 |
| 401 | 未登录或 token 失效 | 401 |
| 403 | 已登录但不是管理员 | 403 |
| 404 | 资源不存在 | 200（业务码） |

## 五、快速测试

```bash
# 分类列表
curl http://localhost:3000/api/categories

# 店铺分页
curl "http://localhost:3000/api/shops?page=1&size=3"

# 搜索
curl "http://localhost:3000/api/shops/search?kw=奶茶"

# 后台统计（把 <token> 换成登录返回的 token）
curl -H "Authorization: Bearer <token>" http://localhost:3000/api/admin/overview
```
