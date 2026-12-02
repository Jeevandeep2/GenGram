export type ProfileData = {
  username: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  website: string | null;
  location: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ProfilePatch = Partial<Pick<ProfileData,
  "username" | "displayName" | "bio" | "avatarUrl" | "website" | "location"
>>;

export type ProfileStore = {
  findByUsername(username: string): Promise<ProfileData | null>;
  findByUserId(userId: string): Promise<ProfileData | null>;
  updateForUser(userId: string, patch: ProfilePatch): Promise<ProfileData | null>;
};

export function publicProfile(profile: ProfileData) {
  return {
    username: profile.username,
    displayName: profile.displayName,
    bio: profile.bio,
    avatarUrl: profile.avatarUrl,
    website: profile.website,
    location: profile.location,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };
}
