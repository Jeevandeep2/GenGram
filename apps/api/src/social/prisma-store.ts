import { prisma } from "../auth/prisma-store.js";
import { decodeCursor, encodeCursor } from "./pagination.js";
import { SocialError, type ActivityView, type CommentView, type ConnectionPage, type CursorPage, type MediaInput, type PostInput, type PostView, type SocialStore, type SocialUser, type UserSearchResult } from "./store.js";

const profileSelection = { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true } } } as const;
const postInclude = (viewerId: string) => ({
  author: { select: profileSelection },
  media: { orderBy: { position: "asc" as const } },
  _count: { select: { reactions: true, comments: true } },
  reactions: { where: { userId: viewerId }, select: { id: true } },
  saves: { where: { userId: viewerId }, select: { id: true } },
});
const commentInclude = { user: { select: profileSelection } } as const;
const notificationInclude = {
  actor: { select: profileSelection },
  storyReply: { select: { id: true, body: true } },
} as const;

function userView(user: any): SocialUser {
  return {
    id: user.id,
    username: user.username,
    displayName: user.profile?.displayName ?? user.username,
    avatarUrl: user.profile?.avatarUrl ?? null,
  };
}

function postView(post: any): PostView {
  return {
    id: post.id,
    author: userView(post.author),
    caption: post.caption,
    visibility: post.visibility,
    media: post.media.map((media: any) => ({ kind: media.kind, mediaPath: media.mediaPath, altText: media.altText })),
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
    reactionCount: post._count.reactions,
    commentCount: post._count.comments,
    isLiked: post.reactions.length > 0,
    isSaved: post.saves.length > 0,
  };
}

function commentView(comment: any): CommentView {
  return {
    id: comment.id,
    author: userView(comment.user),
    postId: comment.postId,
    parentId: comment.parentId,
    body: comment.body,
    createdAt: comment.createdAt,
  };
}

function cursorDate(cursor: { key: string; id: string } | null): Date | null {
  if (!cursor) return null;
  const date = new Date(cursor.key);
  if (Number.isNaN(date.getTime())) throw new SocialError("INVALID_CURSOR");
  return date;
}

function afterDescending(cursor: { key: string; id: string } | null) {
  const date = cursorDate(cursor);
  if (!cursor || !date) return {};
  return { OR: [{ createdAt: { lt: date } }, { createdAt: date, id: { lt: cursor.id } }] };
}

function nextCursor(items: Array<{ id: string; createdAt: Date }>, hasMore: boolean) {
  const last = items.at(-1);
  return hasMore && last ? encodeCursor(last.createdAt.toISOString(), last.id) : null;
}

async function hiddenUserIds(viewerId: string): Promise<string[]> {
  const blocks = await prisma.block.findMany({
    where: { OR: [{ blockerId: viewerId }, { blockedId: viewerId }] },
    select: { blockerId: true, blockedId: true },
  });
  return blocks.map((block) => block.blockerId === viewerId ? block.blockedId : block.blockerId);
}

async function visiblePost(postId: string, viewerId: string): Promise<any | null> {
  const post = await prisma.post.findUnique({ where: { id: postId }, include: postInclude(viewerId) });
  if (!post) return null;
  const blocked = await prisma.block.findFirst({
    where: { OR: [{ blockerId: viewerId, blockedId: post.authorId }, { blockerId: post.authorId, blockedId: viewerId }] },
    select: { id: true },
  });
  if (blocked) return null;
  if (post.authorId === viewerId || post.visibility === "PUBLIC") return post;
  if (post.visibility === "FOLLOWERS") {
    const follow = await prisma.follow.findUnique({ where: { followerId_followingId: { followerId: viewerId, followingId: post.authorId } }, select: { id: true } });
    return follow ? post : null;
  }
  return null;
}

async function listPosts(where: any, viewerId: string, cursorValue: string | null, limit: number): Promise<CursorPage<PostView>> {
  const cursor = decodeCursor(cursorValue);
  const rows = await prisma.post.findMany({
    where: { AND: [where, afterDescending(cursor)] },
    include: postInclude(viewerId),
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
  });
  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  return { items: pageRows.map(postView), nextCursor: nextCursor(pageRows, hasMore) };
}

export const prismaSocialStore: SocialStore = {
  async userByUsername(username) {
    const user = await prisma.user.findUnique({ where: { username }, select: profileSelection });
    return user ? userView(user) : null;
  },

  async relationshipSummary(viewerId, targetId) {
    const [followers, following, edge, block] = await Promise.all([
      prisma.follow.count({ where: { followingId: targetId } }),
      prisma.follow.count({ where: { followerId: targetId } }),
      prisma.follow.findUnique({ where: { followerId_followingId: { followerId: viewerId, followingId: targetId } }, select: { id: true } }),
      prisma.block.findUnique({ where: { blockerId_blockedId: { blockerId: viewerId, blockedId: targetId } }, select: { id: true } }),
    ]);
    const blockedEitherWay = await prisma.block.findFirst({
      where: { OR: [{ blockerId: viewerId, blockedId: targetId }, { blockerId: targetId, blockedId: viewerId }] },
      select: { id: true },
    });
    return { followers, following, isFollowing: viewerId !== targetId && !blockedEitherWay && Boolean(edge), blockedByMe: Boolean(block) };
  },

  async follow(viewerId, targetId) {
    return prisma.$transaction(async (tx) => {
      const block = await tx.block.findFirst({
        where: { OR: [{ blockerId: viewerId, blockedId: targetId }, { blockerId: targetId, blockedId: viewerId }] },
        select: { id: true },
      });
      if (block) throw new SocialError("BLOCKED");
      const result = await tx.follow.createMany({ data: [{ followerId: viewerId, followingId: targetId }], skipDuplicates: true });
      if (!result.count) return false;
      await tx.notification.create({ data: { recipientId: targetId, actorId: viewerId, type: "FOLLOW" } });
      return true;
    }, { isolationLevel: "Serializable" });
  },

  async unfollow(viewerId, targetId) {
    await prisma.follow.deleteMany({ where: { followerId: viewerId, followingId: targetId } });
  },

  async connections(targetId, viewerId, direction, cursorValue, limit): Promise<ConnectionPage> {
    const cursor = decodeCursor(cursorValue);
    const hidden = await hiddenUserIds(viewerId);
    const where: any = direction === "followers"
      ? { followingId: targetId, followerId: { notIn: hidden } }
      : { followerId: targetId, followingId: { notIn: hidden } };
    const keyset = cursorDate(cursor);
    if (cursor && keyset) where.OR = [{ createdAt: { lt: keyset } }, { createdAt: keyset, id: { lt: cursor.id } }];
    const [totalCount, rows] = await Promise.all([
      prisma.follow.count({ where: direction === "followers" ? { followingId: targetId, followerId: { notIn: hidden } } : { followerId: targetId, followingId: { notIn: hidden } } }),
      prisma.follow.findMany({ where, include: { [direction === "followers" ? "follower" : "following"]: { select: profileSelection } }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: limit + 1 }),
    ]);
    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const items = pageRows.map((row: any) => userView(row[direction === "followers" ? "follower" : "following"]));
    const last = pageRows.at(-1);
    return { totalCount, items, nextCursor: hasMore && last ? encodeCursor(last.createdAt.toISOString(), last.id) : null };
  },

  async block(viewerId, targetId) {
    await prisma.$transaction(async (tx) => {
      await tx.block.upsert({
        where: { blockerId_blockedId: { blockerId: viewerId, blockedId: targetId } },
        create: { blockerId: viewerId, blockedId: targetId },
        update: {},
      });
      await tx.follow.deleteMany({ where: { OR: [{ followerId: viewerId, followingId: targetId }, { followerId: targetId, followingId: viewerId }] } });
      await tx.notification.deleteMany({
        where: { OR: [{ recipientId: viewerId, actorId: targetId }, { recipientId: targetId, actorId: viewerId }] },
      });
    }, { isolationLevel: "Serializable" });
  },

  async unblock(viewerId, targetId) {
    await prisma.block.deleteMany({ where: { blockerId: viewerId, blockedId: targetId } });
  },

  async blockedUsers(viewerId) {
    const rows = await prisma.block.findMany({ where: { blockerId: viewerId }, include: { blocked: { select: profileSelection } }, orderBy: { createdAt: "desc" } });
    return rows.map((row) => userView(row.blocked));
  },

  async isBlocked(leftId, rightId) {
    return Boolean(await prisma.block.findFirst({ where: { OR: [{ blockerId: leftId, blockedId: rightId }, { blockerId: rightId, blockedId: leftId }] }, select: { id: true } }));
  },

  async searchUsers(query, viewerId, cursorValue, limit) {
    const cursor = decodeCursor(cursorValue);
    const hidden = await hiddenUserIds(viewerId);
    const where: any = {
      id: { not: viewerId, notIn: hidden },
      OR: [
        { username: { contains: query, mode: "insensitive" } },
        { profile: { is: { displayName: { contains: query, mode: "insensitive" } } } },
      ],
    };
    if (cursor) where.AND = [{ OR: [{ username: { gt: cursor.key } }, { username: cursor.key, id: { gt: cursor.id } }] }];
    const [rows, following] = await Promise.all([
      prisma.user.findMany({ where, select: profileSelection, orderBy: [{ username: "asc" }, { id: "asc" }], take: limit + 1 }),
      prisma.follow.findMany({ where: { followerId: viewerId }, select: { followingId: true } }),
    ]);
    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const followSet = new Set(following.map((edge) => edge.followingId));
    const items: UserSearchResult[] = pageRows.map((row) => ({ ...userView(row), isFollowing: followSet.has(row.id) }));
    const last = pageRows.at(-1);
    return { items, nextCursor: hasMore && last ? encodeCursor(last.username, last.id) : null };
  },

  async createPost(authorId, input) {
    const post = await prisma.post.create({
      data: {
        authorId,
        caption: input.caption,
        visibility: input.visibility as any,
        media: { create: input.media.map((media, position) => ({ ...media, position, kind: media.kind as any })) },
      },
      include: postInclude(authorId),
    });
    return postView(post);
  },

  async post(postId, viewerId) {
    const record = await visiblePost(postId, viewerId);
    return record ? postView(record) : null;
  },

  async updatePost(postId, authorId, caption) {
    const changed = await prisma.post.updateMany({ where: { id: postId, authorId }, data: { caption } });
    if (!changed.count) return null;
    const record = await prisma.post.findUnique({ where: { id: postId }, include: postInclude(authorId) });
    return record ? postView(record) : null;
  },

  async deletePost(postId, authorId) {
    return (await prisma.post.deleteMany({ where: { id: postId, authorId } })).count > 0;
  },

  async postsByUser(userId, viewerId, cursor, limit) {
    if (await this.isBlocked(userId, viewerId)) return { items: [], nextCursor: null };
    const follows = await prisma.follow.findUnique({ where: { followerId_followingId: { followerId: viewerId, followingId: userId } }, select: { id: true } });
    const visibility = userId === viewerId
      ? { OR: [{ visibility: "PUBLIC" }, { visibility: "FOLLOWERS" }, { visibility: "PRIVATE" }] }
      : follows ? { OR: [{ visibility: "PUBLIC" }, { visibility: "FOLLOWERS" }] } : { visibility: "PUBLIC" };
    return listPosts({ authorId: userId, ...visibility }, viewerId, cursor, limit);
  },

  async feed(viewerId, cursor, limit) {
    const [edges, hidden] = await Promise.all([
      prisma.follow.findMany({ where: { followerId: viewerId }, select: { followingId: true } }),
      hiddenUserIds(viewerId),
    ]);
    const authorIds = [...new Set([viewerId, ...edges.map((edge) => edge.followingId)])].filter((id) => !hidden.includes(id));
    return listPosts({
      authorId: { in: authorIds },
      OR: [{ authorId: viewerId }, { visibility: "PUBLIC" }, { visibility: "FOLLOWERS", authorId: { in: authorIds } }],
    }, viewerId, cursor, limit);
  },

  async like(postId, viewerId) {
    const created = await prisma.reaction.createMany({ data: [{ postId, userId: viewerId, kind: "LIKE" }], skipDuplicates: true });
    if (!created.count) return;
    const post = await prisma.post.findUnique({ where: { id: postId }, select: { authorId: true } });
    if (post && post.authorId !== viewerId) await prisma.notification.create({ data: { recipientId: post.authorId, actorId: viewerId, postId, type: "LIKE" } });
  },

  async unlike(postId, viewerId) {
    await prisma.reaction.deleteMany({ where: { postId, userId: viewerId } });
  },

  async comments(postId, viewerId, cursorValue, limit) {
    const cursor = decodeCursor(cursorValue);
    const hidden = await hiddenUserIds(viewerId);
    const rows = await prisma.comment.findMany({
      where: { postId, userId: { notIn: hidden }, ...afterDescending(cursor) },
      include: commentInclude,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit + 1,
    });
    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    return { items: pageRows.map(commentView), nextCursor: nextCursor(pageRows, hasMore) };
  },

  async addComment(postId, viewerId, body, parentId) {
    if (parentId) {
      const parent = await prisma.comment.findUnique({ where: { id: parentId }, select: { postId: true, userId: true } });
      if (!parent || parent.postId !== postId) throw new SocialError("NOT_FOUND");
      if (await this.isBlocked(viewerId, parent.userId)) throw new SocialError("BLOCKED");
    }
    const post = await prisma.post.findUnique({ where: { id: postId }, select: { authorId: true } });
    if (!post) throw new SocialError("NOT_FOUND");
    const comment = await prisma.comment.create({ data: { postId, userId: viewerId, body, parentId }, include: commentInclude });
    const recipientId = parentId
      ? (await prisma.comment.findUnique({ where: { id: parentId }, select: { userId: true } }))?.userId
      : post.authorId;
    if (recipientId && recipientId !== viewerId) {
      await prisma.notification.create({ data: { recipientId, actorId: viewerId, postId, commentId: comment.id, type: parentId ? "REPLY" : "COMMENT" } });
    }
    return commentView(comment);
  },

  async deleteComment(commentId, viewerId) {
    return (await prisma.comment.deleteMany({ where: { id: commentId, userId: viewerId } })).count > 0;
  },

  async save(postId, viewerId) {
    await prisma.save.createMany({ data: [{ postId, userId: viewerId }], skipDuplicates: true });
  },

  async unsave(postId, viewerId) {
    await prisma.save.deleteMany({ where: { postId, userId: viewerId } });
  },

  async saved(viewerId, cursor, limit) {
    const decoded = decodeCursor(cursor);
    const after = cursorDate(decoded);
    const [hidden, edgesFollowing] = await Promise.all([
      hiddenUserIds(viewerId),
      prisma.follow.findMany({ where: { followerId: viewerId }, select: { followingId: true } }),
    ]);
    const followedIds = edgesFollowing.map((edge) => edge.followingId);
    const edges = await prisma.save.findMany({
      where: {
        userId: viewerId,
        post: {
          authorId: { notIn: hidden },
          OR: [
            { authorId: viewerId },
            { visibility: "PUBLIC" },
            { visibility: "FOLLOWERS", authorId: { in: followedIds } },
          ],
        },
        ...(after && decoded ? { OR: [{ createdAt: { lt: after } }, { createdAt: after, id: { lt: decoded.id } }] } : {}),
      },
      include: { post: { include: postInclude(viewerId) } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit + 1,
    });
    const hasMore = edges.length > limit;
    const pageRows = hasMore ? edges.slice(0, limit) : edges;
    const items = pageRows.map((edge) => postView(edge.post));
    const last = pageRows.at(-1);
    return { items, nextCursor: hasMore && last ? encodeCursor(last.createdAt.toISOString(), last.id) : null };
  },

  async notifications(viewerId, cursorValue, limit) {
    const cursor = decodeCursor(cursorValue);
    const [rows, unreadCount] = await Promise.all([
      prisma.notification.findMany({ where: { recipientId: viewerId, ...afterDescending(cursor) }, include: notificationInclude, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: limit + 1 }),
      prisma.notification.count({ where: { recipientId: viewerId, isRead: false } }),
    ]);
    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const items: ActivityView[] = pageRows.map((row) => ({
      id: row.id,
      type: row.type,
      isRead: row.isRead,
      createdAt: row.createdAt,
      actor: userView(row.actor),
      postId: row.postId,
      commentId: row.commentId,
      storyId: row.storyId,
      storyReply: row.storyReply,
    }));
    return { page: { items, nextCursor: nextCursor(pageRows, hasMore) }, unreadCount };
  },

  async markNotificationRead(notificationId, viewerId) {
    return (await prisma.notification.updateMany({ where: { id: notificationId, recipientId: viewerId }, data: { isRead: true } })).count > 0;
  },

  async markAllNotificationsRead(viewerId) {
    return (await prisma.notification.updateMany({ where: { recipientId: viewerId, isRead: false }, data: { isRead: true } })).count;
  },
};
