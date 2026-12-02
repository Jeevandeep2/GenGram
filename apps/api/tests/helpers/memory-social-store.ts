import { randomUUID } from "node:crypto";
import { SocialError, type ActivityType, type ActivityView, type CommentView, type ConnectionPage, type CursorPage, type PostInput, type PostView, type SocialStore, type SocialUser, type UserSearchResult, type Visibility } from "../../src/social/store.js";
import type { AuthStore, UserRecord } from "../../src/auth/store.js";
import type { ProfileData, ProfilePatch, ProfileStore } from "../../src/profile/store.js";

type Account = UserRecord & { profile: ProfileData };
type FollowEdge = { id: string; followerId: string; followingId: string; createdAt: Date };
type StoredPost = { id: string; authorId: string; caption: string; visibility: Visibility; media: PostInput["media"]; createdAt: Date; updatedAt: Date };
type StoredComment = { id: string; userId: string; postId: string; parentId: string | null; body: string; createdAt: Date };
type StoredActivity = { id: string; recipientId: string; actorId: string; type: ActivityType; postId: string | null; commentId: string | null; storyId: string | null; storyReply: { id: string; body: string } | null; isRead: boolean; createdAt: Date };

function edgeKey(followerId: string, followingId: string) { return `${followerId}:${followingId}`; }
function cloneDate(value: Date) { return new Date(value); }

export class MemorySocialStore implements AuthStore, ProfileStore, SocialStore {
  users = new Map<string, Account>();
  sessions = new Map<string, { user: UserRecord; expiresAt: Date }>();
  follows = new Map<string, FollowEdge>();
  blocks = new Set<string>();
  posts = new Map<string, StoredPost>();
  reactions = new Set<string>();
  commentsById = new Map<string, StoredComment>();
  saves = new Set<string>();
  activities: StoredActivity[] = [];

  addUser(username: string, email = `${username}@example.test`): Account {
    const now = new Date();
    const account: Account = {
      id: randomUUID(), username, email, passwordHash: "test-hash", createdAt: now,
      profile: { username, displayName: username, bio: null, avatarUrl: null, website: null, location: null, createdAt: now, updatedAt: now },
    };
    this.users.set(account.id, account);
    return account;
  }

  socialUser(id: string): SocialUser {
    const user = this.users.get(id);
    if (!user) throw new SocialError("NOT_FOUND");
    return { id: user.id, username: user.username, displayName: user.profile.displayName, avatarUrl: user.profile.avatarUrl };
  }

  addActivity(recipientId: string, actorId: string, type: ActivityType, postId: string | null = null, commentId: string | null = null, storyId: string | null = null, storyReply: { id: string; body: string } | null = null) {
    if (recipientId === actorId) return;
    this.activities.push({ id: randomUUID(), recipientId, actorId, type, postId, commentId, storyId, storyReply, isRead: false, createdAt: new Date() });
  }

  async createUser(input: { username: string; email: string; passwordHash: string }): Promise<UserRecord> {
    if ([...this.users.values()].some((user) => user.username === input.username || user.email === input.email)) throw Object.assign(new Error("unique"), { code: "P2002" });
    const user = this.addUser(input.username, input.email);
    user.passwordHash = input.passwordHash;
    return user;
  }
  async findUserByLogin(login: string) { return [...this.users.values()].find((user) => user.username === login || user.email === login) ?? null; }
  async createSession(input: { userId: string; tokenHash: string; expiresAt: Date }) {
    const user = this.users.get(input.userId);
    if (!user) throw new SocialError("NOT_FOUND");
    this.sessions.set(input.tokenHash, { user, expiresAt: input.expiresAt });
  }
  async findSession(tokenHash: string) { return this.sessions.get(tokenHash) ?? null; }
  async deleteSession(tokenHash: string) { this.sessions.delete(tokenHash); }

  async findByUsername(username: string) {
    const user = [...this.users.values()].find((candidate) => candidate.username === username);
    return user ? user.profile : null;
  }
  async findByUserId(userId: string) { return this.users.get(userId)?.profile ?? null; }
  async updateForUser(userId: string, patch: ProfilePatch) {
    const user = this.users.get(userId);
    if (!user) return null;
    if (patch.username && [...this.users.values()].some((candidate) => candidate.id !== userId && candidate.username === patch.username)) throw Object.assign(new Error("unique"), { code: "P2002" });
    if (patch.username) user.username = patch.username;
    user.profile = { ...user.profile, ...patch, username: user.username, updatedAt: new Date() };
    return user.profile;
  }

  async userByUsername(username: string) {
    const user = [...this.users.values()].find((candidate) => candidate.username === username);
    return user ? this.socialUser(user.id) : null;
  }
  async isBlocked(leftId: string, rightId: string) { return this.blocks.has(edgeKey(leftId, rightId)) || this.blocks.has(edgeKey(rightId, leftId)); }
  async relationshipSummary(viewerId: string, targetId: string) {
    return {
      followers: [...this.follows.values()].filter((edge) => edge.followingId === targetId).length,
      following: [...this.follows.values()].filter((edge) => edge.followerId === targetId).length,
      isFollowing: this.follows.has(edgeKey(viewerId, targetId)) && !await this.isBlocked(viewerId, targetId),
      blockedByMe: this.blocks.has(edgeKey(viewerId, targetId)),
    };
  }
  async follow(viewerId: string, targetId: string) {
    if (await this.isBlocked(viewerId, targetId)) throw new SocialError("BLOCKED");
    const key = edgeKey(viewerId, targetId);
    if (this.follows.has(key)) return false;
    this.follows.set(key, { id: randomUUID(), followerId: viewerId, followingId: targetId, createdAt: new Date() });
    this.addActivity(targetId, viewerId, "FOLLOW");
    return true;
  }
  async unfollow(viewerId: string, targetId: string) { this.follows.delete(edgeKey(viewerId, targetId)); }
  async connections(targetId: string, viewerId: string, direction: "followers" | "following", cursor: string | null, limit: number): Promise<ConnectionPage> {
    const hidden = new Set([...this.blocks].flatMap((pair) => {
      const [blockerId, blockedId] = pair.split(":");
      return blockerId === viewerId ? [blockedId!] : blockedId === viewerId ? [blockerId!] : [];
    }));
    const edges = [...this.follows.values()].filter((edge) => direction === "followers" ? edge.followingId === targetId && !hidden.has(edge.followerId) : edge.followerId === targetId && !hidden.has(edge.followingId));
    const page = this.pageEdges(edges, cursor, limit);
    return { ...page, totalCount: edges.length, items: page.items.map((edge) => this.socialUser(direction === "followers" ? edge.followerId : edge.followingId)) };
  }
  async block(viewerId: string, targetId: string) {
    this.blocks.add(edgeKey(viewerId, targetId));
    this.follows.delete(edgeKey(viewerId, targetId));
    this.follows.delete(edgeKey(targetId, viewerId));
    this.activities = this.activities.filter((activity) => !(activity.recipientId === viewerId && activity.actorId === targetId) && !(activity.recipientId === targetId && activity.actorId === viewerId));
  }
  async unblock(viewerId: string, targetId: string) { this.blocks.delete(edgeKey(viewerId, targetId)); }
  async blockedUsers(viewerId: string) { return [...this.blocks].filter((pair) => pair.startsWith(`${viewerId}:`)).map((pair) => this.socialUser(pair.split(":")[1]!)); }

  async searchUsers(query: string, viewerId: string, cursor: string | null, limit: number): Promise<CursorPage<UserSearchResult>> {
    const hidden = new Set(await this.blockedUsers(viewerId).then((users) => users.map((user) => user.id)));
    for (const user of this.users.values()) if (this.blocks.has(edgeKey(user.id, viewerId))) hidden.add(user.id);
    const q = query.toLowerCase();
    const rows = [...this.users.values()].filter((user) => user.id !== viewerId && !hidden.has(user.id) && (user.username.includes(q) || user.profile.displayName.toLowerCase().includes(q))).sort((a, b) => a.username.localeCompare(b.username) || a.id.localeCompare(b.id));
    const decoded = cursor ? JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as { key: string; id: string } : null;
    const after = decoded ? rows.filter((user) => user.username > decoded.key || (user.username === decoded.key && user.id > decoded.id)) : rows;
    const selected = after.slice(0, limit + 1);
    const hasMore = selected.length > limit;
    const page = hasMore ? selected.slice(0, limit) : selected;
    const items = page.map((user) => ({ ...this.socialUser(user.id), isFollowing: this.follows.has(edgeKey(viewerId, user.id)) }));
    const last = page.at(-1);
    return { items, nextCursor: hasMore && last ? Buffer.from(JSON.stringify({ key: last.username, id: last.id })).toString("base64url") : null };
  }

  private canSee(post: StoredPost, viewerId: string) {
    if (this.blocks.has(edgeKey(viewerId, post.authorId)) || this.blocks.has(edgeKey(post.authorId, viewerId))) return false;
    if (post.authorId === viewerId || post.visibility === "PUBLIC") return true;
    return post.visibility === "FOLLOWERS" && this.follows.has(edgeKey(viewerId, post.authorId));
  }
  private postView(post: StoredPost, viewerId: string): PostView {
    return {
      ...post,
      author: this.socialUser(post.authorId),
      media: post.media,
      reactionCount: [...this.reactions].filter((key) => key.endsWith(`:${post.id}`)).length,
      commentCount: [...this.commentsById.values()].filter((comment) => comment.postId === post.id).length,
      isLiked: this.reactions.has(edgeKey(viewerId, post.id)),
      isSaved: this.saves.has(edgeKey(viewerId, post.id)),
    };
  }
  private postPage(rows: StoredPost[], viewerId: string, cursor: string | null, limit: number): CursorPage<PostView> {
    const filtered = rows.filter((post) => this.canSee(post, viewerId)).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id));
    const after = this.filterAfter(filtered, cursor);
    const selected = after.slice(0, limit + 1);
    const hasMore = selected.length > limit;
    const page = hasMore ? selected.slice(0, limit) : selected;
    const last = page.at(-1);
    return { items: page.map((post) => this.postView(post, viewerId)), nextCursor: hasMore && last ? this.cursor(last.createdAt, last.id) : null };
  }
  private cursor(key: Date, id: string) { return Buffer.from(JSON.stringify({ key: key.toISOString(), id })).toString("base64url"); }
  private filterAfter<T extends { id: string; createdAt: Date }>(rows: T[], cursor: string | null): T[] {
    if (!cursor) return rows;
    const decoded = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as { key: string; id: string };
    const date = new Date(decoded.key).getTime();
    return rows.filter((row) => row.createdAt.getTime() < date || (row.createdAt.getTime() === date && row.id < decoded.id));
  }
  async createPost(authorId: string, input: PostInput) {
    const now = new Date();
    const post: StoredPost = { id: randomUUID(), authorId, ...input, createdAt: now, updatedAt: now };
    this.posts.set(post.id, post);
    return this.postView(post, authorId);
  }
  async post(postId: string, viewerId: string) {
    const post = this.posts.get(postId);
    return post && this.canSee(post, viewerId) ? this.postView(post, viewerId) : null;
  }
  async updatePost(postId: string, authorId: string, caption: string) {
    const post = this.posts.get(postId);
    if (!post || post.authorId !== authorId) return null;
    post.caption = caption;
    post.updatedAt = new Date();
    return this.postView(post, authorId);
  }
  async deletePost(postId: string, authorId: string) {
    const post = this.posts.get(postId);
    if (!post || post.authorId !== authorId) return false;
    this.posts.delete(postId);
    for (const key of [...this.reactions]) if (key.endsWith(`:${postId}`)) this.reactions.delete(key);
    for (const key of [...this.saves]) if (key.endsWith(`:${postId}`)) this.saves.delete(key);
    for (const [id, comment] of this.commentsById) if (comment.postId === postId) this.commentsById.delete(id);
    return true;
  }
  async postsByUser(userId: string, viewerId: string, cursor: string | null, limit: number) {
    return this.postPage([...this.posts.values()].filter((post) => post.authorId === userId), viewerId, cursor, limit);
  }
  async feed(viewerId: string, cursor: string | null, limit: number) {
    return this.postPage([...this.posts.values()].filter((post) => post.authorId === viewerId || this.follows.has(edgeKey(viewerId, post.authorId))), viewerId, cursor, limit);
  }
  async like(postId: string, viewerId: string) {
    const key = edgeKey(viewerId, postId);
    if (this.reactions.has(key)) return;
    this.reactions.add(key);
    const post = this.posts.get(postId);
    if (post) this.addActivity(post.authorId, viewerId, "LIKE", postId);
  }
  async unlike(postId: string, viewerId: string) { this.reactions.delete(edgeKey(viewerId, postId)); }
  async comments(postId: string, viewerId: string, cursor: string | null, limit: number): Promise<CursorPage<CommentView>> {
    const comments = [...this.commentsById.values()].filter((comment) => comment.postId === postId && !this.isBlockedSync(viewerId, comment.userId)).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id));
    const after = this.filterAfter(comments, cursor);
    const selected = after.slice(0, limit + 1);
    const hasMore = selected.length > limit;
    const page = hasMore ? selected.slice(0, limit) : selected;
    const items = page.map((comment) => ({ id: comment.id, author: this.socialUser(comment.userId), postId, parentId: comment.parentId, body: comment.body, createdAt: comment.createdAt }));
    const last = page.at(-1);
    return { items, nextCursor: hasMore && last ? this.cursor(last.createdAt, last.id) : null };
  }
  private isBlockedSync(left: string, right: string) { return this.blocks.has(edgeKey(left, right)) || this.blocks.has(edgeKey(right, left)); }
  async addComment(postId: string, viewerId: string, body: string, parentId: string | null) {
    const post = this.posts.get(postId);
    if (!post || !this.canSee(post, viewerId)) throw new SocialError("NOT_FOUND");
    if (parentId) {
      const parent = this.commentsById.get(parentId);
      if (!parent || parent.postId !== postId) throw new SocialError("NOT_FOUND");
      if (this.isBlockedSync(viewerId, parent.userId)) throw new SocialError("BLOCKED");
    }
    const comment = { id: randomUUID(), userId: viewerId, postId, parentId, body, createdAt: new Date() };
    this.commentsById.set(comment.id, comment);
    const parent = parentId ? this.commentsById.get(parentId) : null;
    this.addActivity(parent?.userId ?? post.authorId, viewerId, parentId ? "REPLY" : "COMMENT", postId, comment.id);
    return { id: comment.id, author: this.socialUser(viewerId), postId, parentId, body, createdAt: comment.createdAt };
  }
  async deleteComment(commentId: string, viewerId: string) {
    const comment = this.commentsById.get(commentId);
    if (!comment || comment.userId !== viewerId) return false;
    this.commentsById.delete(commentId);
    for (const [id, reply] of this.commentsById) if (reply.parentId === commentId) this.commentsById.delete(id);
    return true;
  }
  async save(postId: string, viewerId: string) { this.saves.add(edgeKey(viewerId, postId)); }
  async unsave(postId: string, viewerId: string) { this.saves.delete(edgeKey(viewerId, postId)); }
  async saved(viewerId: string, cursor: string | null, limit: number) {
    return this.postPage([...this.posts.values()].filter((post) => this.saves.has(edgeKey(viewerId, post.id))), viewerId, cursor, limit);
  }
  async notifications(viewerId: string, cursor: string | null, limit: number) {
    const all = this.activities.filter((activity) => activity.recipientId === viewerId).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id));
    const unreadCount = all.filter((activity) => !activity.isRead).length;
    const selected = this.filterAfter(all, cursor).slice(0, limit + 1);
    const hasMore = selected.length > limit;
    const page = hasMore ? selected.slice(0, limit) : selected;
    const items = page.map((activity) => ({ id: activity.id, type: activity.type, isRead: activity.isRead, createdAt: activity.createdAt, actor: this.socialUser(activity.actorId), postId: activity.postId, commentId: activity.commentId, storyId: activity.storyId, storyReply: activity.storyReply }));
    const last = page.at(-1);
    return { page: { items, nextCursor: hasMore && last ? this.cursor(last.createdAt, last.id) : null }, unreadCount };
  }
  async markNotificationRead(notificationId: string, viewerId: string) {
    const activity = this.activities.find((item) => item.id === notificationId && item.recipientId === viewerId);
    if (!activity) return false;
    activity.isRead = true;
    return true;
  }
  async markAllNotificationsRead(viewerId: string) {
    let count = 0;
    for (const activity of this.activities) if (activity.recipientId === viewerId && !activity.isRead) { activity.isRead = true; count += 1; }
    return count;
  }

  private pageEdges(rows: FollowEdge[], cursor: string | null, limit: number): CursorPage<FollowEdge> {
    const ordered = rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id));
    const selected = this.filterAfter(ordered, cursor).slice(0, limit + 1);
    const hasMore = selected.length > limit;
    const items = hasMore ? selected.slice(0, limit) : selected;
    const last = items.at(-1);
    return { items, nextCursor: hasMore && last ? this.cursor(last.createdAt, last.id) : null };
  }
}
