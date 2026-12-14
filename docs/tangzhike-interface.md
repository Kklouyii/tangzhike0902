# 味见校园 · 接口文档

> 姓名：汤智科　学号：24001010902　时间：2026-12-03
> 基础地址：`http://localhost:3000`
> 统一响应：`{ "code": 0, "message": "ok", "data": ... }`；`code === 0` 表示成功，`401` 未登录，`403` 无权限。

## 一、通用约定

| 项目 | 说明 |
| --- | --- |
| 请求格式 | `Content-Type: application/json`（GET 除外） |
| 鉴权头 | `Authorization: Bearer <token>` |
| 分页参数 | `page` 从 1 开始；`size` 默认 10（前台最大 20，后台最大 50） |
| 分页响应 | `{ "total": 10, "page": 1, "size": 10, "list": [] }` |
| 错误示例 | `{ "code": 400, "message": "验证码错误或已过期", "data": null }` |
| 401 示例 | HTTP 401，`{ "code": 401, "message": "未登录或登录已过期", "data": null }` |

## 二、认证接口

### 1. 获取图形验证码

`GET /api/captcha`

响应：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "id": "2f1c9b0e-6a6e-4d0f-9c3e-6f5f0f2c9a11",
    "image": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0i..."
  }
}
```

说明：验证码 5 分钟有效，一次性使用；`id` 与 `image` 需一并提交。

### 2. 注册

`POST /api/user/register`

请求：

```json
{
  "username": "tangzhike_xiaoyu",
  "password": "abc123456",
  "nickname": "小雨同学",
  "phone": "13800000002",
  "captchaId": "2f1c9b0e-6a6e-4d0f-9c3e-6f5f0f2c9a11",
  "captcha": "A3F9"
}
```

校验规则：用户名 `^[a-zA-Z][a-zA-Z0-9_]{3,15}$`；密码 6-20 位且同时包含字母和数字；手机号选填，格式 `1[3-9]\d{9}`。

响应：返回 token 与用户信息，前端直接进入登录态。

```json
{
  "code": 0,
  "message": "注册成功",
  "data": {
    "token": "eyJ1aWQiOjIsInJvbGUiOiJ1c2VyIiwiZXhwIjoxNzY1...2c9a",
    "user": {
      "id": 2,
      "username": "tangzhike_xiaoyu",
      "nickname": "小雨同学",
      "phone": "13800000002",
      "role": "user",
      "createdAt": "2026-11-13 14:17:33"
    }
  }
}
```

### 3. 登录

`POST /api/user/login`

```json
{
  "username": "tangzhike_admin",
  "password": "admin123456",
  "captchaId": "2f1c9b0e-...",
  "captcha": "A3F9"
}
```

响应：`data.token` + `data.user`（管理员 `role` 为 `admin`）。密码错误返回 `code: 400`，不返回 401，避免前端误跳转。

### 4. 获取当前用户资料

`GET /api/user/profile`（需登录）

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "id": 2,
    "username": "tangzhike_xiaoyu",
    "nickname": "小雨同学",
    "phone": "13800000002",
    "role": "user",
    "createdAt": "2026-11-13 14:17:33",
    "reviewCount": 4
  }
}
```

### 5. 修改个人资料

`PUT /api/user/profile`（需登录）

```json
{ "nickname": "小雨", "phone": "13800000002", "password": "newpass123" }
```

`password` 留空表示不修改；修改时重新生成随机盐并以 scrypt 存储。

## 三、前台数据接口

### 6. 分类列表

`GET /api/categories`

```json
{
  "code": 0,
  "message": "ok",
  "data": [
    { "id": 1, "name": "快餐饭食", "icon": "icon-rice", "sort": 1, "shop_count": 2 },
    { "id": 2, "name": "面食粉类", "icon": "icon-noodle", "sort": 2, "shop_count": 1 }
  ]
}
```

### 7. 店铺列表（分页 / 分类 / 排序）

`GET /api/shops?page=1&size=6&category=3&sort=hot`

| 参数 | 必填 | 说明 |
| --- | --- | --- |
| page | 否 | 页码，默认 1 |
| size | 否 | 每页条数，默认 10，最大 20 |
| category | 否 | 分类 id，0 或不传表示全部 |
| sort | 否 | `default` / `rating` / `hot` / `price` |

响应：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "total": 3,
    "page": 1,
    "size": 6,
    "list": [
      {
        "id": 10,
        "name": "深夜烧烤摊",
        "category_id": 3,
        "category_name": "小吃烧烤",
        "cover": "images/shop-bbq.jpg",
        "price": 35,
        "rating": 4.5,
        "address": "东软路 9 号 · 西门夜市 3 号摊",
        "open_time": "18:00 - 次日 02:00",
        "phone": "0411-8800-1210",
        "tags": "炭火现烤,深夜营业,宿舍聚餐",
        "intro": "炭火现烤，羊肉串肥瘦相间……",
        "views": 2680,
        "likes": 331
      }
    ]
  }
}
```

### 8. 搜索

`GET /api/shops/search?kw=奶茶&page=1&size=20`

关键词匹配店铺名称、标签、简介与分类名称，按人气排序。`kw` 为空时返回空列表。

### 9. 热门店铺

`GET /api/shops/hot?limit=5`

按评分、浏览量倒序返回精简店铺列表，用于首页榜单与后台 TOP5。

### 10. 店铺详情

`GET /api/shops/1`

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "id": 1,
    "name": "老王麻辣烫",
    "category_id": 3,
    "category_name": "小吃烧烤",
    "cover": "images/shop-malatang.jpg",
    "price": 16.8,
    "rating": 4.8,
    "address": "软件园路 18 号 · 学生二食堂 2F 12 号档口",
    "open_time": "10:00 - 21:30",
    "phone": "0411-8800-1201",
    "tags": "麻辣鲜香,自选称重,免费加汤",
    "intro": "开了十二年的老档口……",
    "detail": "老王家的汤底每天清晨五点开始熬……\n\n档口采用自选称重模式……",
    "status": 1,
    "views": 3269,
    "likes": 412,
    "review_count": 2
  }
}
```

每次请求浏览量 +1；店铺不存在或已下架返回 `code: 404`。

### 11. 店铺评价列表

`GET /api/shops/1/reviews`

```json
{
  "code": 0,
  "message": "ok",
  "data": [
    {
      "id": 2,
      "rating": 4,
      "content": "味道没得说，就是晚高峰排队有点久。",
      "created_at": "2026-11-29 14:17:33",
      "nickname": "林同学",
      "username": "tangzhike_lin"
    }
  ]
}
```

### 12. 发布评价

`POST /api/shops/1/reviews`（需登录）

```json
{ "rating": 5, "content": "汤底很香，宽粉必点。" }
```

内容长度 2-200 字，评分 1-5。

### 13. 相关推荐

`GET /api/shops/1/related`

返回同分类下评分最高的 3 家（不含当前店铺）。

### 14. 按 id 批量获取收藏

`GET /api/favorites?ids=1,5,9`

前端从 localStorage 读取收藏 id 后批量换取店铺信息。

### 15. AI 摘要状态

`GET /api/ai/status`

```json
{ "code": 0, "message": "ok", "data": { "enabled": false, "model": "qwen-plus" } }
```

### 16. 生成 AI 摘要

`POST /api/ai/summary`

```json
{ "shopId": 1 }
```

响应（未配置密钥时）：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "source": "local",
    "model": "local-rule",
    "summary": "「老王麻辣烫」是小吃烧烤里评分 4.8 的人气店，人均约 17 元……",
    "note": "当前未配置 LLM_API_KEY，展示本地规则摘要；配置环境变量后自动切换为大模型生成。"
  }
}
```

配置 `LLM_API_KEY` 后 `source` 为 `llm`，由服务端调用兼容 OpenAI 协议的接口，密钥不出现在前端。

**真实调用验证（2026-12-14）**：通过智谱 BigModel `glm-4-flash` 实际请求成功，项目接口返回 HTTP 200、`source: "llm"`、`model: "glm-4-flash"`。证据见 [tangzhike-llm-test.json](tangzhike-llm-test.json) 和 [tangzhike-llm-test.jpg](tangzhike-llm-test.jpg)，其中不包含 API Key。

## 四、后台接口（均需管理员 token）

| 接口 | 方法 | 路径 | 说明 |
| --- | --- | --- | --- |
| 仪表盘统计 | GET | `/api/admin/overview` | 店铺/用户/评价数、总浏览、分类分布、近 7 天趋势、TOP5 |
| 图片上传 | POST | `/api/admin/upload` | base64 图片，JPG/PNG/WebP/GIF，最大 2MB |
| 店铺列表 | GET | `/api/admin/shops?page=1&size=8&kw=` | 名称/标签搜索 + 分页 |
| 新增店铺 | POST | `/api/admin/shops` | 字段见下 |
| 修改店铺 | PUT | `/api/admin/shops/:id` | 全量字段 |
| 删除店铺 | DELETE | `/api/admin/shops/:id` | 关联评价级联删除 |
| 分类列表 | GET | `/api/admin/categories?page=1&size=8&kw=` | 含店铺数 |
| 新增分类 | POST | `/api/admin/categories` | `name` / `icon` / `sort` |
| 修改分类 | PUT | `/api/admin/categories/:id` | — |
| 删除分类 | DELETE | `/api/admin/categories/:id` | 分类下有店铺时拒绝 |
| 用户列表 | GET | `/api/admin/users?page=1&size=8&kw=` | 含评价数 |
| 新增用户 | POST | `/api/admin/users` | `username` / `password` / `nickname` / `phone` / `role` |
| 修改用户 | PUT | `/api/admin/users/:id` | 密码选填，重新加盐 |
| 删除用户 | DELETE | `/api/admin/users/:id` | 不能删除自己 / 最后一名管理员 |
| 评价列表 | GET | `/api/admin/reviews?page=1&size=8&kw=` | 关联店铺与用户 |
| 新增评价 | POST | `/api/admin/reviews` | `shop_id` / `user_id` / `rating` / `content` |
| 修改评价 | PUT | `/api/admin/reviews/:id` | `rating` / `content` |
| 删除评价 | DELETE | `/api/admin/reviews/:id` | — |

图片上传请求示例（`data` 为 FileReader 读取的完整 Data URL）：

```json
{
  "name": "cover.jpg",
  "data": "data:image/jpeg;base64,/9j/4AAQSkZJRg..."
}
```

上传成功响应：

```json
{
  "code": 0,
  "message": "上传成功",
  "data": { "path": "images/uploads/随机文件名.jpg", "size": 102400 }
}
```

将返回的 `data.path` 作为店铺 `cover` 保存即可。图片真实写入 `frontend/images/uploads/`，保存店铺后前台通过该路径访问。

店铺新增请求示例：

```json
{
  "name": "示例小馆",
  "category_id": 1,
  "cover": "images/shop-bibimbap.jpg",
  "price": 19.8,
  "rating": 4.6,
  "address": "软件园路 18 号",
  "open_time": "10:30 - 20:30",
  "phone": "0411-8800-0000",
  "tags": "现炒,学生党",
  "intro": "一句话简介",
  "detail": "第一段……\n\n第二段……",
  "status": 1
}
```

统计响应示例：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "shopCount": 10,
    "userCount": 3,
    "reviewCount": 12,
    "categoryCount": 5,
    "viewsTotal": 26327,
    "avgRating": 4.65,
    "categoryStats": [
      { "name": "快餐饭食", "count": 2 },
      { "name": "面食粉类", "count": 1 }
    ],
    "trend": [
      { "date": "11-27", "count": 1 },
      { "date": "12-03", "count": 3 }
    ],
    "topShops": [
      { "name": "茶颜观色", "views": 4520 }
    ]
  }
}
```

## 五、状态码汇总

| code | 含义 | HTTP 状态 |
| --- | --- | --- |
| 0 | 成功 | 200 |
| 400 | 参数 / 业务校验失败 | 200 |
| 401 | 未登录、token 过期 | 401 |
| 403 | 已登录但无管理员权限 | 403 |
| 404 | 资源不存在 | 200 |
| 500 | 服务端异常 | 500 |

## 六、接口测试记录

开发阶段使用 Node 脚本对 21 个场景做了自动化验证，全部通过：

- 管理员登录、错误密码拒绝、未登录访问后台返回 401
- 普通用户访问后台返回 403
- 分类 / 店铺的增删改查与分页搜索
- 详情、相关推荐、评价列表、发布评价
- 统计概览、AI 摘要、收藏批量查询
