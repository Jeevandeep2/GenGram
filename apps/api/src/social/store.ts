export type Visibility = "PUBLIC" | "FOLLOWERS" | "PRIVATE";
export type MediaType = "IMAGE" | "VIDEO";
export type ActivityType = "FOLLOW" | "LIKE" | "COMMENT" | "REPLY" | "STORY_REACTION" | "STORY_REPLY";

export type SocialUser = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
};

export type MediaInput = { kind: MediaType; mediaPath: string; altText: string | null };
export type PostInput = { caption: string; visibility: Visibility; media: MediaInput[] };
export type PostView = {
  id: string;
  author: SocialUser;
  caption: string;
  visibility: Visibility;
  media: MediaInput[];
  createdAt: Date;
  updatedAt: Date;
  reactionCount: number;
  commentCount: number;
  isLiked: boolean;
  isSaved: boolean;
};
export type CommentView = {
  id: string;
  author: SocialUser;
  postId: string;
  parentId: string | null;
  body: string;
  createdAt: Date;
};
export type ActivityView = {
  id: string;
  type: ActivityType;
  isRead: boolean;
  createdAt: Date;
  actor: SocialUser;
  postId: string | null;
  commentId: string | null;
  storyId: string | null;
  storyReply: { id: string; body: string } | null;
};
export type CursorPage<T> = { items: T[]; nextCursor: string | null };
export type ConnectionPage = CursorPage<SocialUser> & { totalCount: number };
export type UserSearchResult = SocialUser & { isFollowing: boolean };

export type SocialStore = {
  userByUsername(username: string): Promise<SocialUser | null>;
  relationshipSummary(viewerId: string, targetId: string): Promise<{ followers: number; following: number; isFollowing: boolean; blockedByMe: boolean }>;
  follow(viewerId: string, targetId: string): Promise<boolean>;
  unfollow(viewerId: string, targetId: string): Promise<void>;
  connections(targetId: string, viewerId: string, direction: "followers" | "following", cursor: string | null, limit: number): Promise<ConnectionPage>;
  block(viewerId: string, targetId: string): Promise<void>;
  unblock(viewerId: string, targetId: string): Promise<void>;
  blockedUsers(viewerId: string): Promise<SocialUser[]>;
  isBlocked(leftId: string, rightId: string): Promise<boolean>;
  searchUsers(query: string, viewerId: string, cursor: string | null, limit: number): Promise<CursorPage<UserSearchResult>>;
  createPost(authorId: string, input: PostInput): Promise<PostView>;
  post(postId: string, viewerId: string): Promise<PostView | null>;
  updatePost(postId: string, authorId: string, caption: string): Promise<PostView | null>;
  deletePost(postId: string, authorId: string): Promise<boolean>;
  postsByUser(userId: string, viewerId: string, cursor: string | null, limit: number): Promise<CursorPage<PostView>>;
  feed(viewerId: string, cursor: string | null, limit: number): Promise<CursorPage<PostView>>;
  like(postId: string, viewerId: string): Promise<void>;
  unlike(postId: string, viewerId: string): Promise<void>;
  comments(postId: string, viewerId: string, cursor: string | null, limit: number): Promise<CursorPage<CommentView>>;
  addComment(postId: string, viewerId: string, body: string, parentId: string | null): Promise<CommentView>;
  deleteComment(commentId: string, viewerId: string): Promise<boolean>;
  save(postId: string, viewerId: string): Promise<void>;
  unsave(postId: string, viewerId: string): Promise<void>;
  saved(viewerId: string, cursor: string | null, limit: number): Promise<CursorPage<PostView>>;
  notifications(viewerId: string, cursor: string | null, limit: number): Promise<{ page: CursorPage<ActivityView>; unreadCount: number }>;
  markNotificationRead(notificationId: string, viewerId: string): Promise<boolean>;
  markAllNotificationsRead(viewerId: string): Promise<number>;
};

export class SocialError extends Error {
  constructor(readonly code: "BLOCKED" | "SELF_ACTION" | "NOT_FOUND" | "INVALID_CURSOR") {
    super(code);
    this.name = "SocialError";
  }
}
