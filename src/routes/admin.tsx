import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from 'convex/react'
import { useState } from 'react'
import { api } from '../../convex/_generated/api'
import { isAdmin } from '../lib/roles'
import { useAuthStatus } from '../lib/useAuthStatus'

type DashboardStats = {
  totalSkills: number
  totalUsers: number
  totalDownloads: number
  totalInstallsAllTime: number
  totalStars: number
  newSkillsThisWeek: number
  totalReports: number
  recentSkills: Array<{
    _id: string
    slug: string
    displayName: string
    createdAt: number
    updatedAt: number
    stats: { downloads: number; stars: number }
  }>
  recentUsers: Array<{
    _id: string
    handle: string | null
    displayName: string | null
    image: string | null
    createdAt: number
    role: string
  }>
  topByDownloads: Array<{
    _id: string
    slug: string
    displayName: string
    downloads: number
  }>
  topByStars: Array<{
    _id: string
    slug: string
    displayName: string
    stars: number
  }>
  topContributors: Array<{
    userId: string
    handle: string | null
    displayName: string | null
    image: string | null
    skillCount: number
  }>
}

export const Route = createFileRoute('/admin')({
  validateSearch: (search) => ({
    tab: typeof search.tab === 'string' ? search.tab : 'overview',
  }),
  component: AdminDashboard,
})

function AdminDashboard() {
  const { me } = useAuthStatus()
  const search = Route.useSearch()
  const admin = isAdmin(me)

  // 检查是否配置了 admin
  const adminConfigured = useQuery(api.admin.isAdminConfigured)

  const stats = useQuery(api.admin.getDashboardStats) as DashboardStats | undefined

  // 允许访问：如果用户是 admin 或者已配置 ADMIN_EMAIL
  const hasAccess = admin || adminConfigured === true

  if (!hasAccess) {
    return (
      <main className="section">
        <div className="card">
          <h2>需要管理员权限</h2>
          <p>请使用管理员账号登录后访问此页面。</p>
          {adminConfigured === false && (
            <p className="admin-text-muted">未配置管理员。请在 .env.local 中设置 ADMIN_EMAIL 和 ADMIN_HANDLE</p>
          )}
        </div>
      </main>
    )
  }

  if (!stats) {
    return (
      <main className="section">
        <div className="card">加载中...</div>
      </main>
    )
  }

  const currentTab = search.tab || 'overview'

  return (
    <main className="section">
      <div className="admin-header">
        <h1 className="section-title">管理后台</h1>
        <p className="section-subtitle">SkillHub 概览与管理</p>
      </div>

      {/* Tab 导航 */}
      <div className="admin-tabs">
        <Link
          to="/admin"
          search={{ tab: 'overview' }}
          className={`admin-tab ${currentTab === 'overview' ? 'active' : ''}`}
        >
          概览
        </Link>
        <Link
          to="/admin"
          search={{ tab: 'skills' }}
          className={`admin-tab ${currentTab === 'skills' ? 'active' : ''}`}
        >
          技能
        </Link>
        <Link
          to="/admin"
          search={{ tab: 'users' }}
          className={`admin-tab ${currentTab === 'users' ? 'active' : ''}`}
        >
          用户
        </Link>
        <Link
          to="/admin"
          search={{ tab: 'reports' }}
          className={`admin-tab ${currentTab === 'reports' ? 'active' : ''}`}
        >
          举报
        </Link>
      </div>

      {currentTab === 'overview' && <OverviewTab stats={stats} />}
      {currentTab === 'skills' && <SkillsTab />}
      {currentTab === 'users' && <UsersTab />}
      {currentTab === 'reports' && <ReportsTab stats={stats} />}
    </main>
  )
}

function OverviewTab({ stats }: { stats: DashboardStats }) {
  return (
    <div className="admin-content">
      {/* 统计卡片 */}
      <div className="admin-stats-grid">
        <div className="admin-stat-card">
          <div className="admin-stat-value">{stats.totalSkills}</div>
          <div className="admin-stat-label">技能总数</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-value">{stats.totalUsers}</div>
          <div className="admin-stat-label">用户总数</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-value">{formatNumber(stats.totalDownloads)}</div>
          <div className="admin-stat-label">下载总数</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-value">{stats.totalStars}</div>
          <div className="admin-stat-label">收藏总数</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-value">+{stats.newSkillsThisWeek}</div>
          <div className="admin-stat-label">本周新增</div>
        </div>
        <div className="admin-stat-card admin-stat-card-warning">
          <div className="admin-stat-value">{stats.totalReports}</div>
          <div className="admin-stat-label">举报总数</div>
        </div>
      </div>

      {/* 两列布局 */}
      <div className="admin-columns">
        {/* 最近技能 */}
        <div className="admin-card">
          <h3 className="admin-card-title">最近技能</h3>
          <div className="admin-list">
            {stats.recentSkills.length === 0 ? (
              <div className="admin-empty">暂无技能</div>
            ) : (
              stats.recentSkills.map((skill) => (
                <div key={skill._id} className="admin-list-item">
                  <div className="admin-list-item-main">
                    <Link to="/$owner/$slug" params={{ owner: 'unknown', slug: skill.slug }}>
                      {skill.displayName}
                    </Link>
                    <div className="admin-list-item-meta">
                      {skill.stats?.downloads ?? 0} 次下载 · {formatDate(skill.updatedAt)}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* 贡献排行 */}
        <div className="admin-card">
          <h3 className="admin-card-title">贡献排行</h3>
          <div className="admin-list">
            {stats.topContributors.length === 0 ? (
              <div className="admin-empty">暂无贡献者</div>
            ) : (
              stats.topContributors.map((user) => (
                <div key={user.userId} className="admin-list-item">
                  <div className="admin-list-item-main">
                    <div className="admin-user-info">
                      {user.image && <img src={user.image} alt="" className="admin-user-avatar" />}
                      <span>@{user.handle ?? user.displayName ?? 'unknown'}</span>
                    </div>
                    <div className="admin-list-item-meta">{user.skillCount} 个技能</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* 热门技能 */}
      <div className="admin-columns">
        <div className="admin-card">
          <h3 className="admin-card-title">下载排行</h3>
          <div className="admin-list">
            {stats.topByDownloads.length === 0 ? (
              <div className="admin-empty">暂无数据</div>
            ) : (
              stats.topByDownloads.map((skill, idx) => (
                <div key={skill._id} className="admin-list-item">
                  <div className="admin-list-item-main">
                    <span className="admin-rank">#{idx + 1}</span>
                    <Link to="/$owner/$slug" params={{ owner: 'unknown', slug: skill.slug }}>
                      {skill.displayName}
                    </Link>
                    <div className="admin-list-item-meta">{formatNumber(skill.downloads)} 次下载</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="admin-card">
          <h3 className="admin-card-title">收藏排行</h3>
          <div className="admin-list">
            {stats.topByStars.length === 0 ? (
              <div className="admin-empty">暂无数据</div>
            ) : (
              stats.topByStars.map((skill, idx) => (
                <div key={skill._id} className="admin-list-item">
                  <div className="admin-list-item-main">
                    <span className="admin-rank">#{idx + 1}</span>
                    <Link to="/$owner/$slug" params={{ owner: 'unknown', slug: skill.slug }}>
                      {skill.displayName}
                    </Link>
                    <div className="admin-list-item-meta">{skill.stars} 个收藏</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function SkillsTab() {
  const [search, setSearch] = useState('')
  const [searchDebounced, setSearchDebounced] = useState('')

  // 防抖搜索
  useState(() => {
    const timer = setTimeout(() => setSearchDebounced(search), 300)
    return () => clearTimeout(timer)
  })

  const skills = useQuery(api.admin.listSkillsForAdmin, {
    limit: 50,
    search: searchDebounced || undefined,
  }) as { items: any[] } | undefined

  if (!skills) {
    return <div className="admin-content">加载中...</div>
  }

  return (
    <div className="admin-content">
      <div className="admin-toolbar">
        <input
          type="search"
          placeholder="搜索技能..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="search-input"
        />
      </div>
      <div className="admin-table-wrapper">
        <table className="admin-table">
          <thead>
            <tr>
              <th>技能</th>
              <th>作者</th>
              <th>下载</th>
              <th>收藏</th>
              <th>状态</th>
              <th>更新</th>
            </tr>
          </thead>
          <tbody>
            {skills.items.length === 0 ? (
              <tr>
                <td colSpan={6} className="admin-empty-cell">未找到技能</td>
              </tr>
            ) : (
              skills.items.map((skill) => (
                <tr key={skill._id}>
                  <td>
                    <Link to="/$owner/$slug" params={{ owner: String(skill.ownerUserId), slug: skill.slug }}>
                      {skill.displayName}
                    </Link>
                    <div className="admin-table-meta">{skill.slug}</div>
                  </td>
                  <td>
                    {skill.owner ? (
                      <span>@{skill.owner.handle}</span>
                    ) : (
                      <span className="admin-text-muted">未知</span>
                    )}
                  </td>
                  <td>{formatNumber(skill.stats?.downloads ?? 0)}</td>
                  <td>{skill.stats?.stars ?? 0}</td>
                  <td>
                    <span className={`admin-status admin-status-${skill.softDeletedAt ? 'hidden' : 'active'}`}>
                      {skill.softDeletedAt ? '已隐藏' : skill.moderationStatus}
                    </span>
                  </td>
                  <td>{formatDate(skill.updatedAt)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function UsersTab() {
  const [search, setSearch] = useState('')
  const [searchDebounced, setSearchDebounced] = useState('')

  useState(() => {
    const timer = setTimeout(() => setSearchDebounced(search), 300)
    return () => clearTimeout(timer)
  })

  const users = useQuery(api.admin.listUsersForAdmin, {
    limit: 50,
    search: searchDebounced || undefined,
  }) as { items: any[] } | undefined

  if (!users) {
    return <div className="admin-content">加载中...</div>
  }

  return (
    <div className="admin-content">
      <div className="admin-toolbar">
        <input
          type="search"
          placeholder="搜索用户..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="search-input"
        />
      </div>
      <div className="admin-table-wrapper">
        <table className="admin-table">
          <thead>
            <tr>
              <th>用户</th>
              <th>角色</th>
              <th>技能</th>
              <th>加入时间</th>
              <th>状态</th>
            </tr>
          </thead>
          <tbody>
            {users.items.length === 0 ? (
              <tr>
                <td colSpan={5} className="admin-empty-cell">未找到用户</td>
              </tr>
            ) : (
              users.items.map((user) => (
                <tr key={user._id}>
                  <td>
                    <div className="admin-user-info">
                      {user.image && <img src={user.image} alt="" className="admin-user-avatar-sm" />}
                      <span>@{user.handle ?? user.displayName ?? 'unknown'}</span>
                    </div>
                  </td>
                  <td>
                    <span className={`admin-role admin-role-${user.role}`}>{user.role}</span>
                  </td>
                  <td>{user.skillCount}</td>
                  <td>{formatDate(user.createdAt)}</td>
                  <td>
                    {user.deletedAt || user.deactivatedAt ? (
                      <span className="admin-status admin-status-banned">已封禁</span>
                    ) : (
                      <span className="admin-status admin-status-active">正常</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function ReportsTab({ stats }: { stats: DashboardStats }) {
  return (
    <div className="admin-content">
      <div className="admin-card">
        <h3 className="admin-card-title">举报概览</h3>
        <div className="admin-stats-grid">
          <div className="admin-stat-card admin-stat-card-warning">
            <div className="admin-stat-value">{stats.totalReports}</div>
            <div className="admin-stat-label">举报总数</div>
          </div>
        </div>
        <p className="admin-empty">
          详细举报管理，请使用 <Link to="/management">审核控制台</Link>。
        </p>
      </div>
    </div>
  )
}

function formatNumber(num: number): string {
  if (num >= 1000000) {
    return (num / 1000000).toFixed(1) + 'M'
  }
  if (num >= 1000) {
    return (num / 1000).toFixed(1) + 'K'
  }
  return num.toString()
}

function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString('zh-CN', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}
