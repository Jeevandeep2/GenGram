export type SocialUser = { id: string; username: string; displayName: string; avatarUrl: string | null };
export type Profile = {
  username: string; displayName: string; bio: string | null; avatarUrl: string | null;
  website: string | null; location: string | null; createdAt: string; updatedAt: string;
};
export type Post = {
  id: string; author: SocialUser; caption: string; visibility: "PUBLIC" | "FOLLOWERS" | "PRIVATE";
  media: Array<{ kind: "IMAGE" | "VIDEO"; mediaPath: string; altText: string | null }>;
  createdAt: string; updatedAt: string; reactionCount: number; commentCount: number; isLiked: boolean; isSaved: boolean;
};
export type Comment = { id: string; author: SocialUser; postId: string; parentId: string | null; body: string; createdAt: string };
export type Activity = { id: string; type: "FOLLOW" | "LIKE" | "COMMENT" | "REPLY" | "STORY_REACTION" | "STORY_REPLY"; isRead: boolean; createdAt: string; actor: SocialUser; postId: string | null; commentId: string | null; storyId: string | null; storyReply: { id: string; body: string } | null };
export type StoryMediaKind = "IMAGE" | "VIDEO" | "AUDIO";
export type StoryMedia = { kind: StoryMediaKind; reference: string; width: number | null; height: number | null; durationMs: number | null };
export type Story = { id: string; author: SocialUser; media: StoryMedia; caption: string | null; visibility: "PUBLIC" | "FOLLOWERS" | "PRIVATE"; allowReplies: boolean; allowReactions: boolean; createdAt: string; expiresAt: string; isViewed: boolean; myReaction: string | null; viewCount: number | null };
export type StoryGroup = { author: SocialUser; stories: Story[]; unseenCount: number };
export type CursorPage<T> = { items: T[]; nextCursor: string | null };
export type ConnectionPage = CursorPage<SocialUser> & { totalCount: number };
export type FollowState = { followersCount: number; followingCount: number; isFollowing: boolean; blockedByMe: boolean };
export type SearchUser = SocialUser & { isFollowing: boolean };

export class ApiFailure extends Error {
  constructor(message: string, readonly fields?: Record<string, string>, readonly status = 0) {
    super(message);
    this.name = "ApiFailure";
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const response = await fetch(path, { ...init, headers, credentials: "same-origin" });
  if (response.status === 204) return undefined as T;
  const result = await response.json().catch(() => ({})) as { error?: { message?: string; fields?: Record<string, string> } } & T;
  if (!response.ok) {
    throw new ApiFailure(result.error?.message ?? "We could not complete that request.", result.error?.fields, response.status);
  }
  return result;
}

export function message(error: unknown, fallback: string) {
  return error instanceof ApiFailure ? error.message : fallback;
}

export function avatarInitial(user: { username: string; displayName: string }) {
  return user.displayName.trim().charAt(0).toUpperCase() || user.username.charAt(0).toUpperCase() || "G";
}

export function formatTime(value: string) {
  const date = new Date(value);
  const delta = Math.max(1, Date.now() - date.getTime());
  const minutes = Math.floor(delta / 60_000);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return days < 7 ? `${days}d` : date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
