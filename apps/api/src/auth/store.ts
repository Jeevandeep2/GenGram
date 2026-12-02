export type UserRecord = {
  id: string;
  username: string;
  email: string;
  passwordHash: string | null;
  createdAt: Date;
  googleSubject?: string | null;
};

export type SafeUser = Pick<UserRecord, "id" | "username" | "email" | "createdAt">;

export type AuthStore = {
  createUser(input: { username: string; email: string; passwordHash: string }): Promise<UserRecord>;
  findUserByLogin(login: string): Promise<UserRecord | null>;
  createSession(input: { userId: string; tokenHash: string; expiresAt: Date }): Promise<void>;
  findSession(tokenHash: string): Promise<{ user: UserRecord; expiresAt: Date } | null>;
  deleteSession(tokenHash: string): Promise<void>;
};

export type OAuthLoginAttempt = {
  stateHash: string;
  nonce: string;
  codeVerifier: string;
  expiresAt: Date;
};

export type GoogleAccountInput = {
  username: string;
  email: string;
  googleSubject: string;
  displayName: string;
};

export type GoogleAuthStore = AuthStore & {
  createOAuthLoginAttempt(attempt: OAuthLoginAttempt): Promise<void>;
  consumeOAuthLoginAttempt(stateHash: string, now: Date): Promise<OAuthLoginAttempt | null>;
  findUserByGoogleSubject(subject: string): Promise<UserRecord | null>;
  findUserByEmail(email: string): Promise<UserRecord | null>;
  createGoogleAccount(input: GoogleAccountInput): Promise<UserRecord>;
};

export function toSafeUser(user: UserRecord): SafeUser {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    createdAt: user.createdAt,
  };
}
