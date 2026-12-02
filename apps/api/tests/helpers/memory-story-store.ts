import { randomUUID } from "node:crypto";
import type { SafeMediaReference } from "../../src/media/reference.js";
import { StoryError, type StoryCreateInput, type StoryGroup, type StoryItem, type StoryStore, type StoryUser } from "../../src/stories/store.js";
import type { MemorySocialStore } from "./memory-social-store.js";

type StoredStory = StoryItem & { authorId: string; views: Map<string, Date>; reactions: Map<string, string>; replies: Array<{ id: string; userId: string; body: string; createdAt: Date }> };

export class MemoryStoryStore implements StoryStore {
  stories = new Map<string, StoredStory>();
  constructor(private readonly social: MemorySocialStore) {}

  private user(id: string): StoryUser { return this.social.socialUser(id); }
  private blocked(a: string, b: string) { return this.social.blocks.has(`${a}:${b}`) || this.social.blocks.has(`${b}:${a}`); }
  private active(record: StoredStory | undefined) { return Boolean(record && record.expiresAt.getTime() > Date.now()); }
  private canSee(record: StoredStory, viewerId: string) {
    if (!this.active(record) || this.blocked(record.authorId, viewerId)) return false;
    if (record.authorId === viewerId || record.visibility === "PUBLIC") return true;
    if (record.visibility === "FOLLOWERS") return this.social.follows.has(`${viewerId}:${record.authorId}`);
    return false;
  }
  private view(record: StoredStory, viewerId: string): StoryItem {
    return {
      id: record.id, author: this.user(record.authorId), media: { ...record.media }, caption: record.caption,
      visibility: record.visibility, allowReplies: record.allowReplies, allowReactions: record.allowReactions,
      createdAt: record.createdAt, expiresAt: record.expiresAt, isViewed: record.authorId === viewerId || record.views.has(viewerId),
      myReaction: record.reactions.get(viewerId) ?? null, viewCount: record.authorId === viewerId ? record.views.size : null,
    };
  }
  async create(authorId: string, input: StoryCreateInput) {
    const createdAt = new Date();
    const record: StoredStory = {
      id: randomUUID(), authorId, author: this.user(authorId), media: { ...input.media } as SafeMediaReference,
      caption: input.caption, visibility: input.visibility, allowReplies: input.allowReplies, allowReactions: input.allowReactions,
      createdAt, expiresAt: new Date(createdAt.getTime() + 24 * 60 * 60 * 1000), isViewed: true, myReaction: null, viewCount: 0,
      views: new Map(), reactions: new Map(), replies: [],
    };
    this.stories.set(record.id, record);
    return this.view(record, authorId);
  }
  expire(storyId: string) { const story = this.stories.get(storyId); if (story) story.expiresAt = new Date(Date.now() - 1); }
  async list(viewerId: string): Promise<StoryGroup[]> {
    const groups = new Map<string, StoryGroup>();
    for (const record of [...this.stories.values()].filter((story) => this.canSee(story, viewerId)).sort((a, b) => a.authorId.localeCompare(b.authorId) || a.createdAt.getTime() - b.createdAt.getTime())) {
      const item = this.view(record, viewerId);
      let group = groups.get(record.authorId);
      if (!group) { group = { author: item.author, stories: [], unseenCount: 0 }; groups.set(record.authorId, group); }
      group.stories.push(item); if (!item.isViewed) group.unseenCount++;
    }
    return [...groups.values()].sort((a, b) => Number(b.author.id === viewerId) - Number(a.author.id === viewerId) || Number(b.unseenCount > 0) - Number(a.unseenCount > 0));
  }
  async detail(storyId: string, viewerId: string) { const record = this.stories.get(storyId); return record && this.canSee(record, viewerId) ? this.view(record, viewerId) : null; }
  async recordView(storyId: string, viewerId: string) {
    const record = this.stories.get(storyId);
    if (!record || !this.canSee(record, viewerId)) throw new StoryError("NOT_FOUND");
    if (record.authorId !== viewerId && !record.views.has(viewerId)) record.views.set(viewerId, new Date());
  }
  async viewers(storyId: string, viewerId: string) {
    const record = this.stories.get(storyId);
    if (!record || record.authorId !== viewerId || !this.active(record)) throw new StoryError("NOT_FOUND");
    const items = [...record.views.keys()].map((id) => this.user(id));
    return { count: items.length, items };
  }
  async delete(storyId: string, authorId: string) {
    const record = this.stories.get(storyId);
    if (!record || record.authorId !== authorId) return false;
    this.stories.delete(storyId); return true;
  }
  async react(storyId: string, userId: string, emoji: string) {
    const record = this.stories.get(storyId);
    if (!record || !this.canSee(record, userId)) throw new StoryError("NOT_FOUND");
    if (!record.allowReactions || record.authorId === userId) throw new StoryError("INTERACTION_DISABLED");
    const previous = record.reactions.get(userId);
    record.reactions.set(userId, emoji);
    if (previous === undefined) this.social.addActivity(record.authorId, userId, "STORY_REACTION", null, null, storyId);
  }
  async removeReaction(storyId: string, userId: string) {
    const record = this.stories.get(storyId);
    if (!record || !this.canSee(record, userId)) throw new StoryError("NOT_FOUND");
    record.reactions.delete(userId);
  }
  async reply(storyId: string, userId: string, body: string) {
    const record = this.stories.get(storyId);
    if (!record || !this.canSee(record, userId)) throw new StoryError("NOT_FOUND");
    if (!record.allowReplies || record.authorId === userId) throw new StoryError("INTERACTION_DISABLED");
    const reply = { id: randomUUID(), userId, body, createdAt: new Date() };
    record.replies.push(reply);
    this.social.addActivity(record.authorId, userId, "STORY_REPLY", null, null, storyId, { id: reply.id, body: reply.body });
    return { id: reply.id, body, createdAt: reply.createdAt };
  }
}
