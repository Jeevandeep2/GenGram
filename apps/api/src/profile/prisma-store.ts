import { prisma } from "../auth/prisma-store.js";
import type { ProfileData, ProfilePatch, ProfileStore } from "./store.js";

function toProfileData(record: {
  user: { username: string };
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  website: string | null;
  location: string | null;
  createdAt: Date;
  updatedAt: Date;
}): ProfileData {
  return {
    username: record.user.username,
    displayName: record.displayName,
    bio: record.bio,
    avatarUrl: record.avatarUrl,
    website: record.website,
    location: record.location,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

const includeUser = { user: { select: { username: true } } } as const;

export const prismaProfileStore: ProfileStore = {
  async findByUsername(username) {
    const record = await prisma.profile.findFirst({ where: { user: { username } }, include: includeUser });
    return record ? toProfileData(record) : null;
  },
  async findByUserId(userId) {
    const record = await prisma.profile.findUnique({ where: { userId }, include: includeUser });
    return record ? toProfileData(record) : null;
  },
  async updateForUser(userId, patch) {
    return prisma.$transaction(async (tx) => {
      if (patch.username !== undefined) {
        await tx.user.update({ where: { id: userId }, data: { username: patch.username } });
      }
      const { username: _username, ...profilePatch } = patch;
      const record = await tx.profile.update({ where: { userId }, data: profilePatch, include: includeUser });
      return toProfileData(record);
    });
  },
};
