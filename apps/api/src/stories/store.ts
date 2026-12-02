import type { StoryMediaKind, SafeMediaReference } from "../media/reference.js";

export type StoryVisibility = "PUBLIC" | "FOLLOWERS" | "PRIVATE";
export type StoryMediaView = SafeMediaReference;
export type StoryUser = { id: string; username: string; displayName: string; avatarUrl: string | null };
export type StoryItem = {
  id: string;
  author: StoryUser;
  media: StoryMediaView;
  caption: string | null;
  visibility: StoryVisibility;
  allowReplies: boolean;
  allowReactions: boolean;
  createdAt: Date;
  expiresAt: Date;
  isViewed: boolean;
  myReaction: string | null;
  viewCount: number | null;
};
export type StoryGroup = { author: StoryUser; stories: StoryItem[]; unseenCount: number };
export type StoryCreateInput = {
  media: SafeMediaReference;
  caption: string | null;
  visibility: StoryVisibility;
  allowReplies: boolean;
  allowReactions: boolean;
};

export class StoryError extends Error {
  constructor(readonly code: "NOT_FOUND" | "FORBIDDEN" | "INTERACTION_DISABLED" | "BLOCKED") {
    super(code);
    this.name = "StoryError";
  }
}

export interface StoryStore {
  create(authorId: string, input: StoryCreateInput): Promise<StoryItem>;
  list(viewerId: string): Promise<StoryGroup[]>;
  detail(storyId: string, viewerId: string): Promise<StoryItem | null>;
  recordView(storyId: string, viewerId: string): Promise<void>;
  viewers(storyId: string, viewerId: string): Promise<{ count: number; items: StoryUser[] }>;
  delete(storyId: string, authorId: string): Promise<boolean>;
  react(storyId: string, userId: string, emoji: string): Promise<void>;
  removeReaction(storyId: string, userId: string): Promise<void>;
  reply(storyId: string, userId: string, body: string): Promise<{ id: string; body: string; createdAt: Date }>;
}

export const STORY_MEDIA_KINDS: readonly StoryMediaKind[] = ["IMAGE", "VIDEO", "AUDIO"];
