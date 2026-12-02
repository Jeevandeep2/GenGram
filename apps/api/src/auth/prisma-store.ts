import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";
import type { AuthStore, GoogleAuthStore, UserRecord } from "./store.js";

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

export const prismaGoogleAuthStore: GoogleAuthStore = {
  ...prismaAuthStore,
  async createOAuthLoginAttempt(attempt) {
    await prisma.$transaction(async (tx) => {
      await tx.oAuthLoginAttempt.deleteMany({ where: { expiresAt: { lte: new Date() } } });
      await tx.oAuthLoginAttempt.create({ data: attempt });
    });
  },
  async consumeOAuthLoginAttempt(stateHash, now) {
    return prisma.$transaction(async (tx) => {
      const attempt = await tx.oAuthLoginAttempt.findUnique({ where: { stateHash } });
      if (!attempt || attempt.expiresAt <= now) return null;
      const consumed = await tx.oAuthLoginAttempt.deleteMany({
        where: { id: attempt.id, expiresAt: { gt: now } },
      });
      if (consumed.count !== 1) return null;
      return {
        stateHash: attempt.stateHash,
        nonce: attempt.nonce,
        codeVerifier: attempt.codeVerifier,
        expiresAt: attempt.expiresAt,
      };
    });
  },
  async findUserByGoogleSubject(subject) {
    return prisma.user.findUnique({ where: { googleSubject: subject } });
  },
  async findUserByEmail(email) {
    return prisma.user.findUnique({ where: { email } });
  },
  async createGoogleAccount(input) {
    return prisma.user.create({
      data: {
        username: input.username,
        email: input.email,
        googleSubject: input.googleSubject,
        passwordHash: null,
        profile: { create: { displayName: input.displayName } },
      },
    });
  },
};
