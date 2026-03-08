# SkillHub 项目重构计划

> 基于 Clawhub 构建独立的公共技能市场，并新增管理后台

## 项目概述

- **目标**: 构建一个独立的公共 AI Agent Skills 注册与管理平台
- **类型**: 公共社区（类似 npm registry，但专注于 AI Agent Skills）
- **核心功能**: Skill 发布/发现/安装/评论 + 管理后台

---

## 一、重命名清单

### 1.1 包名修改 ✅ 已完成

| 文件 | 修改项 | 原值 | 新值 |
|------|--------|------|------|
| package.json | name | clawhub | skillhub ✅ |
| packages/clawdhub/package.json | name | clawhub | skillhub ✅ |
| packages/clawdhub/package.json | bin | clawhub/clawdhub | skillhub ✅ |
| packages/schema/package.json | name | clawhub-schema | skillhub-schema ✅ |

### 1.2 CLI 命令 ✅ 已完成

| 文件 | 修改项 | 状态 |
|------|--------|------|
| packages/clawdhub/bin/clawdhub.js | 入口文件名 → skillhub.js | ✅ 已重命名 |
| packages/clawdhub/src/cli.ts | 命令名称 clawhub → skillhub | ✅ |
| packages/clawdhub/src/cli/registry.ts | 默认 registry URL | ✅ |

---

## 二、品牌重塑

### 2.1 前端资源

| 文件 | 修改内容 | 状态 |
|------|----------|------|
| public/clawd-logo.png | Logo 图片 | 待替换 |
| src/styles.css | Admin 样式 | ✅ 已添加 |
| src/lib/site.ts | 站点名称配置 | ✅ |
| public/favicon.ico | Favicon | 待替换 |

### 2.2 站点配置 ✅ 已修改

- `src/lib/site.ts`: 默认站点名称改为 `SkillHub`
- 默认 URL 改为 `https://skillhub.example.com`

### 2.3 待完成

| 文件 | 修改内容 |
|------|----------|
| public/clawd-logo.png | Logo 图片替换 |
| public/favicon.ico | Favicon 替换 |
| src/routes/index.tsx | 首页文案 (可选) |
| src/components/Header.tsx | 导航 (可选) |

---

## 三、管理后台 (已完成 ✅)

### 3.1 已创建文件

| 文件 | 功能 |
|------|------|
| convex/admin.ts | Admin API (统计、用户列表、技能列表) |
| src/routes/admin.tsx | Admin Dashboard 页面 |
| src/styles.css | Admin 样式 |

### 3.2 Dashboard 功能

| 面板 | 功能 | 状态 |
|------|------|------|
| Overview | 统计卡片、Recent Skills、Top Contributors、Top Skills | ✅ |
| Skills | 技能列表、搜索、筛选 | ✅ |
| Users | 用户列表、搜索、角色显示 | ✅ |
| Reports | 举报统计 | ✅ |

### 3.3 Admin API

```typescript
// convex/admin.ts
export const getDashboardStats    // 获取仪表盘统计数据
export const listSkillsForAdmin   // 获取技能列表（分页、搜索）
export const listUsersForAdmin     // 获取用户列表（分页、搜索）
```

### 3.4 访问方式

- 访问 `/admin` 路径
- 需要 Admin 角色权限
- 已有 Management 菜单链接

---

## 四、数据库 Schema (可选扩展)

### 4.1 新增表

```typescript
// 技能分类
const categories = defineTable({
  name: v.string(),
  slug: v.string(),
  description: v.optional(v.string()),
  icon: v.optional(v.string()),
  sortOrder: v.number(),
  createdAt: v.number(),
})

// 技能集锦
const skillCollections = defineTable({
  title: v.string(),
  slug: v.string(),
  description: v.string(),
  skillIds: v.array(v.id('skills')),
  curatorUserId: v.id('users'),
  isOfficial: v.boolean(),
  createdAt: v.number(),
  updatedAt: v.number(),
})
```

### 4.2 skills 表扩展

```typescript
categoryId: v.optional(v.id('categories')),
isFeatured: v.optional(v.boolean()),
featuredAt: v.optional(v.number()),
```

---

## 五、实施步骤

### 阶段 1: 基础 fork
- [x] 代码分析完成
- [x] 修改 package.json 名称 (skillhub)
- [x] 修改 CLI 包 package.json
- [x] 修改 CLI 入口文件名 (clawdhub.js → skillhub.js)
- [x] 修改 CLI 默认 registry URL

### 阶段 2: 品牌重塑
- [x] 站点名称配置 (SkillHub)
- [ ] 替换 Logo (public/clawd-logo.png)
- [ ] 替换 Favicon
- [ ] 修改首页文案 (可选)

### 阶段 3: 管理后台 ✅
- [x] 创建 /admin 路由
- [x] 实现 Dashboard (Overview 面板)
- [x] 实现技能管理 (Skills 面板)
- [x] 实现用户管理 (Users 面板)
- [x] 添加管理后台样式
- [x] 实现 Reports 面板

### 阶段 4: 功能定制
- [ ] 分类功能
- [ ] 精选功能

### 阶段 5: 部署
- [ ] 配置 OAuth
- [ ] 部署 Vercel + Convex
- [ ] 测试运行

---

## 六、关键文件清单

### 已修改
```
package.json                                    ✅
packages/clawdhub/package.json                  ✅
packages/schema/package.json                    ✅
packages/clawdhub/src/cli.ts                    ✅
packages/clawdhub/src/cli/registry.ts           ✅
packages/clawdhub/bin/skillhub.js              ✅ (重命名)
src/lib/site.ts                               ✅
```

### 新增
```
convex/admin.ts                                ✅
src/routes/admin.tsx                           ✅
src/styles.css                                 ✅ (admin styles)
```

### 待修改 (可选)
```
public/clawd-logo.png                          (Logo)
public/favicon.ico                             (Favicon)
src/routes/index.tsx                           (首页文案)
```

---

## 七、技术栈

- **前端**: TanStack Start + React + Vite + Tailwind CSS
- **后端**: Convex
- **图表**: Recharts / Tremor (可选)
- **认证**: GitHub OAuth

---

## 八、下一步

1. **测试**: 运行 `bun run dev` 确保项目能启动
2. **Logo**: 替换 Logo 图片
3. **部署**: 部署到 Vercel + Convex
