import { getAuthUserId } from '@convex-dev/auth/server'
import { v } from 'convex/values'
import { query, internalMutation } from './_generated/server'
import type { Doc } from './_generated/dataModel'

/**
 * Get admin configuration from environment variables
 */
function getAdminConfig() {
  const email = process.env.ADMIN_EMAIL
  const handle = process.env.ADMIN_HANDLE
  const name = process.env.ADMIN_NAME

  if (!email || !handle) {
    return null
  }

  return { email, handle, name: name ?? 'Admin' }
}

/**
 * Check if admin query is configured (public)
 */
export const isAdminConfigured = query({
  args: {},
  handler: async () => {
    return getAdminConfig() !== null
  },
})

/**
 * Ensure admin user exists - create if not
 */
export const ensureAdminUser = internalMutation({
  args: {},
  handler: async (ctx) => {
    const config = getAdminConfig()
    if (!config) {
      return null
    }

    // Check if admin user already exists by email
    const existingAdmin = await ctx.db
      .query('users')
      .withIndex('by_email', (q) => q.eq('email', config.email))
      .first()

    if (existingAdmin) {
      // Update to admin role if not already
      if (existingAdmin.role !== 'admin') {
        await ctx.db.patch(existingAdmin._id, { role: 'admin' })
      }
      return existingAdmin._id
    }

    // Create admin user
    const adminId = await ctx.db.insert('users', {
      email: config.email,
      name: config.name,
      handle: config.handle,
      role: 'admin',
    })

    return adminId
  },
})

/**
 * Check if current user has admin access
 */
async function checkAdminAccess(ctx: { db: any; scheduler: any }): Promise<Doc<'users'> | null> {
  const config = getAdminConfig()

  // If no admin configured, use normal auth
  if (!config) {
    const userId = await getAuthUserId(ctx)
    if (!userId) return null
    const user = await ctx.db.get(userId)
    if (!user) return null
    if (user.role !== 'admin') return null
    return user
  }

  // Admin is configured - check if user is logged in
  const userId = await getAuthUserId(ctx)
  if (!userId) {
    // No user logged in - we'll handle this in frontend
    return null
  }

  const user = await ctx.db.get(userId)
  if (!user) return null

  // If user has admin role, allow
  if (user.role === 'admin') {
    return user
  }

  // Check if this user matches admin email - upgrade to admin
  if (user.email === config.email) {
    await ctx.db.patch(userId, { role: 'admin' })
    return { ...user, role: 'admin' }
  }

  return null
}

/**
 * Admin dashboard stats
 */
export const getDashboardStats = query({
  args: {},
  handler: async (ctx) => {
    const config = getAdminConfig()

    // If admin is configured, allow access without login for development
    if (config) {
      // Ensure admin user exists
      try {
        await ctx.scheduler.runAfter(0, ensureAdminUser, {})
      } catch (e) {
        // Ignore errors
      }
    }

    const user = await checkAdminAccess(ctx)
    // If admin is configured, allow access anyway (for dev mode)
    if (!user && !config) {
      throw new Error('Unauthorized')
    }

    const now = Date.now()
    const oneWeekMs = 7 * 24 * 60 * 60 * 1000

    // Get total counts
    const allSkills = await ctx.db.query('skills').collect()
    const allUsers = await ctx.db.query('users').collect()
    const activeSkills = allSkills.filter(s => !s.softDeletedAt && s.moderationStatus === 'active')
    const activeUsers = allUsers.filter(u => !u.deletedAt && !u.deactivatedAt)

    // Calculate totals
    let totalDownloads = 0
    let totalStars = 0
    for (const skill of activeSkills) {
      totalDownloads += skill.stats?.downloads ?? 0
      totalStars += skill.stats?.stars ?? 0
    }

    // Get weekly new skills
    const oneWeekAgo = now - oneWeekMs
    const newSkillsThisWeek = activeSkills.filter(s => s.createdAt && s.createdAt >= oneWeekAgo).length

    // Get recent skills
    const recentSkills = await ctx.db
      .query('skills')
      .withIndex('by_updated')
      .order('desc')
      .take(10)

    // Get recent users
    const recentUsers = await ctx.db
      .query('users')
      .order('desc')
      .take(10)

    // Get top skills
    const topByDownloads = [...activeSkills]
      .sort((a, b) => (b.stats?.downloads ?? 0) - (a.stats?.downloads ?? 0))
      .slice(0, 10)

    const topByStars = [...activeSkills]
      .sort((a, b) => (b.stats?.stars ?? 0) - (a.stats?.stars ?? 0))
      .slice(0, 10)

    // Get contributors
    const skillsByOwner = new Map<string, number>()
    for (const skill of activeSkills) {
      const ownerId = String(skill.ownerUserId)
      skillsByOwner.set(ownerId, (skillsByOwner.get(ownerId) ?? 0) + 1)
    }
    const topContributors = Array.from(skillsByOwner.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)

    const topContributorsWithInfo = await Promise.all(
      topContributors.map(async ([ownerUserId, skillCount]) => {
        const owner = await ctx.db.get(ownerUserId as Doc<'users'>['_id'])
        return {
          userId: ownerUserId,
          handle: owner?.handle ?? null,
          displayName: owner?.displayName ?? null,
          image: owner?.image ?? null,
          skillCount,
        }
      })
    )

    // Get reports
    const reportedSkills = allSkills.filter(s => (s.reportCount ?? 0) > 0)
    const totalReports = reportedSkills.reduce((sum, s) => sum + (s.reportCount ?? 0), 0)

    return {
      totalSkills: activeSkills.length,
      totalUsers: activeUsers.length,
      totalDownloads,
      totalInstallsAllTime: totalDownloads,
      totalStars,
      newSkillsThisWeek,
      totalReports,
      recentSkills: recentSkills.map(s => ({
        _id: s._id,
        slug: s.slug,
        displayName: s.displayName,
        createdAt: s.createdAt,
        updatedAt: s.updatedAt,
        stats: s.stats,
      })),
      recentUsers: recentUsers.map(u => ({
        _id: u._id,
        handle: u.handle ?? null,
        displayName: u.displayName ?? null,
        image: u.image ?? null,
        createdAt: u._creationTime,
        role: u.role ?? 'user',
      })),
      topByDownloads: topByDownloads.map(s => ({
        _id: s._id,
        slug: s.slug,
        displayName: s.displayName,
        downloads: s.stats?.downloads ?? 0,
      })),
      topByStars: topByStars.map(s => ({
        _id: s._id,
        slug: s.slug,
        displayName: s.displayName,
        stars: s.stats?.stars ?? 0,
      })),
      topContributors: topContributorsWithInfo,
    }
  },
})

/**
 * Get paginated skills for admin
 */
export const listSkillsForAdmin = query({
  args: {
    cursor: v.optional(v.string()),
    limit: v.optional(v.number()),
    search: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const config = getAdminConfig()
    const user = await checkAdminAccess(ctx)
    if (!user && !config) {
      throw new Error('Unauthorized')
    }

    const limit = Math.min(args.limit ?? 50, 100)
    const searchQuery = args.search?.trim().toLowerCase()

    let skills = await ctx.db
      .query('skills')
      .withIndex('by_updated')
      .order('desc')
      .take(limit * 2)

    if (searchQuery) {
      skills = skills.filter(s =>
        s.slug.toLowerCase().includes(searchQuery) ||
        s.displayName.toLowerCase().includes(searchQuery)
      )
    }

    // Get owners
    const ownerIds = [...new Set(skills.map(s => s.ownerUserId))]
    const owners = new Map()
    for (const ownerId of ownerIds) {
      const owner = await ctx.db.get(ownerId)
      if (owner) {
        owners.set(ownerId, {
          handle: owner.handle ?? null,
          displayName: owner.displayName ?? null,
          image: owner.image ?? null,
        })
      }
    }

    const items = skills.slice(0, limit).map(skill => ({
      _id: skill._id,
      slug: skill.slug,
      displayName: skill.displayName,
      summary: skill.summary ?? null,
      ownerUserId: skill.ownerUserId,
      owner: owners.get(skill.ownerUserId) ?? null,
      stats: skill.stats,
      createdAt: skill.createdAt,
      updatedAt: skill.updatedAt,
      softDeletedAt: skill.softDeletedAt ?? null,
      moderationStatus: skill.moderationStatus ?? 'active',
    }))

    return { items, nextCursor: items.length === limit ? String(items.length) : null }
  },
})

/**
 * Get paginated users for admin
 */
export const listUsersForAdmin = query({
  args: {
    cursor: v.optional(v.string()),
    limit: v.optional(v.number()),
    search: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const config = getAdminConfig()
    const user = await checkAdminAccess(ctx)
    if (!user && !config) {
      throw new Error('Unauthorized')
    }

    const limit = Math.min(args.limit ?? 50, 100)
    const searchQuery = args.search?.trim().toLowerCase()

    let users = await ctx.db
      .query('users')
      .order('desc')
      .take(limit * 2)

    if (searchQuery) {
      users = users.filter(u =>
        (u.handle ?? '').toLowerCase().includes(searchQuery) ||
        (u.displayName ?? '').toLowerCase().includes(searchQuery)
      )
    }

    const userIds = users.map(u => u._id)
    const skillCounts = new Map<string, number>()

    for (const uid of userIds) {
      const userSkills = await ctx.db
        .query('skills')
        .withIndex('by_owner', q => q.eq('ownerUserId', uid))
        .collect()
      skillCounts.set(String(uid), userSkills.filter(s => !s.softDeletedAt).length)
    }

    const items = users.slice(0, limit).map(u => ({
      _id: u._id,
      handle: u.handle ?? null,
      displayName: u.displayName ?? null,
      email: u.email ?? null,
      image: u.image ?? null,
      role: u.role ?? 'user',
      createdAt: u._creationTime,
      skillCount: skillCounts.get(String(u._id)) ?? 0,
      deletedAt: u.deletedAt ?? null,
      deactivatedAt: u.deactivatedAt ?? null,
    }))

    return { items, nextCursor: items.length === limit ? String(items.length) : null }
  },
})
