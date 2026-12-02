export type UserRecord = {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
  createdAt: Date;
};

export type SafeUser = Pick<UserRecord, "id" | "username" | "email" | "createdAt">;

export type AuthStore = {
  createUser(input: { username: string; email: string; passwordHash: string }): Promise<UserRecord>;
  findUserByLogin(login: string): Promise<UserRecord | null>;
  createSession(input: { userId: string; tokenHash: string; expiresAt: Date }): Promise<void>;
  findSession(tokenHash: string): Promise<{ user: UserRecord; expiresAt: Date } | null>;
  deleteSession(tokenHash: string): Promise<void>;
};

export function toSafeUser(user: UserRecord): SafeUser {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    createdAt: user.createdAt,
  };
}
