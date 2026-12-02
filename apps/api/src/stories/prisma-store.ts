import { prisma } from "../auth/prisma-store.js";
import { referenceMediaProvider } from "../media/reference.js";
import { StoryError, type StoryCreateInput, type StoryGroup, type StoryItem, type StoryStore, type StoryUser } from "./store.js";

const userSelect = { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true } } } as const;
const storyInclude = (viewerId: string) => ({
  author: { select: userSelect },
  mediaAsset: true,
  views: { where: { viewerId }, select: { id: true } },
  reactions: { where: { userId: viewerId }, select: { emoji: true } },
  _count: { select: { views: true } },
});

function userView(user: any): StoryUser {
  return { id: user.id, username: user.username, displayName: user.profile?.displayName ?? user.username, avatarUrl: user.profile?.avatarUrl ?? null };
}

function itemView(record: any, viewerId: string): StoryItem {
  const media = referenceMediaProvider.normalize({
    kind: record.mediaAsset.kind,
    reference: record.mediaAsset.reference,
    width: record.mediaAsset.width,
    height: record.mediaAsset.height,
    durationMs: record.mediaAsset.durationMs,
  });
  if (!media) throw new Error("Stored story media reference is invalid.");
  return {
    id: record.id,
    author: userView(record.author),
    media,
    caption: record.caption,
    visibility: record.visibility,
    allowReplies: record.allowReplies,
    allowReactions: record.allowReactions,
    createdAt: record.createdAt,
    expiresAt: record.expiresAt,
    isViewed: record.authorId === viewerId || record.views.length > 0,
    myReaction: record.reactions[0]?.emoji ?? null,
    viewCount: record.authorId === viewerId ? record._count.views : null,
  };
}

async function blockedIds(viewerId: string) {
  const edges = await prisma.block.findMany({
    where: { OR: [{ blockerId: viewerId }, { blockedId: viewerId }] },
    select: { blockerId: true, blockedId: true },
  });
  return edges.map((edge) => edge.blockerId === viewerId ? edge.blockedId : edge.blockerId);
}

async function authorizedStory(storyId: string, viewerId: string, now = new Date()): Promise<any | null> {
  const story = await prisma.story.findFirst({ where: { id: storyId, expiresAt: { gt: now } }, include: storyInclude(viewerId) });
  if (!story) return null;
  if (story.authorId === viewerId) return story;
  if (await prisma.block.findFirst({ where: { OR: [{ blockerId: viewerId, blockedId: story.authorId }, { blockerId: story.authorId, blockedId: viewerId }] }, select: { id: true } })) return null;
  if (story.visibility === "PUBLIC") return story;
  if (story.visibility === "FOLLOWERS") {
    const follows = await prisma.follow.findUnique({ where: { followerId_followingId: { followerId: viewerId, followingId: story.authorId } }, select: { id: true } });
    return follows ? story : null;
  }
  return null;
}

export const prismaStoryStore: StoryStore = {
  async create(authorId, input: StoryCreateInput) {
    const now = new Date();
    const record = await prisma.$transaction(async (tx) => {
      const media = await tx.mediaAsset.create({
        data: {
          ownerId: authorId,
          kind: input.media.kind,
          provider: referenceMediaProvider.name,
          reference: input.media.reference,
          width: input.media.width,
          height: input.media.height,
          durationMs: input.media.durationMs,
        },
      });
      return tx.story.create({
        data: {
          authorId,
          mediaAssetId: media.id,
          caption: input.caption,
          visibility: input.visibility,
          allowReplies: input.allowReplies,
          allowReactions: input.allowReactions,
          createdAt: now,
          expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
        },
        include: storyInclude(authorId),
      });
    });
    return itemView(record, authorId);
  },

  async list(viewerId): Promise<StoryGroup[]> {
    const now = new Date();
    const [edges, hidden] = await Promise.all([
      prisma.follow.findMany({ where: { followerId: viewerId }, select: { followingId: true } }),
      blockedIds(viewerId),
    ]);
    const followedIds = edges.map((edge) => edge.followingId).filter((id) => !hidden.includes(id));
    const visibleAuthors = [...new Set([viewerId, ...followedIds])];
    const rows = await prisma.story.findMany({
      where: {
        expiresAt: { gt: now },
        authorId: { in: visibleAuthors, notIn: hidden },
        OR: [
          { authorId: viewerId },
          { visibility: "PUBLIC" },
          { visibility: "FOLLOWERS", authorId: { in: followedIds } },
        ],
      },
      include: storyInclude(viewerId),
      orderBy: [{ authorId: "asc" }, { createdAt: "asc" }, { id: "asc" }],
      take: 500,
    });
    const groups = new Map<string, StoryGroup>();
    for (const row of rows) {
      const item = itemView(row, viewerId);
      let group = groups.get(row.authorId);
      if (!group) {
        group = { author: item.author, stories: [], unseenCount: 0 };
        groups.set(row.authorId, group);
      }
      group.stories.push(item);
      if (!item.isViewed) group.unseenCount++;
    }
    return [...groups.values()].sort((a, b) => Number(b.author.id === viewerId) - Number(a.author.id === viewerId) || Number(b.unseenCount > 0) - Number(a.unseenCount > 0) || a.author.username.localeCompare(b.author.username));
  },

  async detail(storyId, viewerId) {
    const story = await authorizedStory(storyId, viewerId);
    return story ? itemView(story, viewerId) : null;
  },

  async recordView(storyId, viewerId) {
    const story = await authorizedStory(storyId, viewerId);
    if (!story) throw new StoryError("NOT_FOUND");
    if (story.authorId !== viewerId) {
      await prisma.storyView.createMany({ data: [{ storyId, viewerId }], skipDuplicates: true });
    }
  },

  async viewers(storyId, viewerId) {
    const story = await prisma.story.findFirst({ where: { id: storyId, expiresAt: { gt: new Date() }, authorId: viewerId }, select: { id: true } });
    if (!story) throw new StoryError("NOT_FOUND");
    const rows = await prisma.storyView.findMany({ where: { storyId }, include: { viewer: { select: userSelect } }, orderBy: [{ viewedAt: "desc" }, { id: "desc" }] });
    return { count: rows.length, items: rows.map((row) => userView(row.viewer)) };
  },

  async delete(storyId, authorId) {
    const story = await prisma.story.findFirst({ where: { id: storyId, authorId }, select: { mediaAssetId: true } });
    if (!story) return false;
    return prisma.$transaction(async (tx) => {
      await tx.notification.deleteMany({ where: { storyId } });
      const removed = await tx.mediaAsset.deleteMany({ where: { id: story.mediaAssetId, ownerId: authorId } });
      return removed.count > 0;
    });
  },

  async react(storyId, userId, emoji) {
    const story = await authorizedStory(storyId, userId);
    if (!story) throw new StoryError("NOT_FOUND");
    if (!story.allowReactions || story.authorId === userId) throw new StoryError("INTERACTION_DISABLED");
    await prisma.$transaction(async (tx) => {
      const created = await tx.storyReaction.createMany({ data: [{ storyId, userId, emoji }], skipDuplicates: true });
      if (created.count) await tx.notification.create({ data: { recipientId: story.authorId, actorId: userId, storyId, type: "STORY_REACTION" } });
      else await tx.storyReaction.updateMany({ where: { storyId, userId }, data: { emoji } });
    });
  },

  async removeReaction(storyId, userId) {
    const story = await authorizedStory(storyId, userId);
    if (!story) throw new StoryError("NOT_FOUND");
    await prisma.storyReaction.deleteMany({ where: { storyId, userId } });
  },

  async reply(storyId, userId, body) {
    const story = await authorizedStory(storyId, userId);
    if (!story) throw new StoryError("NOT_FOUND");
    if (!story.allowReplies || story.authorId === userId) throw new StoryError("INTERACTION_DISABLED");
    const reply = await prisma.$transaction(async (tx) => {
      const created = await tx.storyReply.create({ data: { storyId, userId, body } });
      await tx.notification.create({ data: { recipientId: story.authorId, actorId: userId, storyId, storyReplyId: created.id, type: "STORY_REPLY" } });
      return created;
    });
    return { id: reply.id, body: reply.body, createdAt: reply.createdAt };
  },
};
