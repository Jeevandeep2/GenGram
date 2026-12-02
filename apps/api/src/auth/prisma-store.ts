import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";
import type { AuthStore, UserRecord } from "./store.js";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
export const prisma = new PrismaClient({ adapter });

export const prismaAuthStore: AuthStore = {
  async createUser(input) {
    return prisma.user.create({
      data: {
        ...input,
        profile: { create: { displayName: input.username } },
      },
    });
  },
  async findUserByLogin(login) {
    return prisma.user.findFirst({ where: { OR: [{ email: login }, { username: login }] } });
  },
  async createSession(input) {
    await prisma.session.create({ data: input });
  },
  async findSession(tokenHash) {
    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: { user: true },
    });
    if (!session) return null;
    return { user: session.user as UserRecord, expiresAt: session.expiresAt };
  },
  async deleteSession(tokenHash) {
    await prisma.session.deleteMany({ where: { tokenHash } });
  },
};
