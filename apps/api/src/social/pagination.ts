import { SocialError } from "./store.js";

export type Cursor = { key: string; id: string };

export function encodeCursor(key: string, id: string): string {
  return Buffer.from(JSON.stringify({ key, id }), "utf8").toString("base64url");
}

export function decodeCursor(value: string | null): Cursor | null {
  if (!value) return null;
  try {
    const decoded = JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as Partial<Cursor>;
    if (
      typeof decoded.key !== "string" || decoded.key.length > 300 ||
      typeof decoded.id !== "string" || !/^[0-9a-f-]{36}$/i.test(decoded.id)
    ) throw new Error("Invalid cursor shape");
    return { key: decoded.key, id: decoded.id };
  } catch {
    throw new SocialError("INVALID_CURSOR");
  }
}

export function parsePage(query: Record<string, unknown>): { cursor: string | null; limit: number } {
  const cursor = typeof query.cursor === "string" ? query.cursor : null;
  const rawLimit = query.limit === undefined ? 20 : Number(query.limit);
  if (!Number.isInteger(rawLimit) || rawLimit < 1 || rawLimit > 50) throw new SocialError("INVALID_CURSOR");
  return { cursor, limit: rawLimit };
}

export function cursorPage<T extends { createdAt: Date; id: string }>(records: T[], limit: number) {
  const hasMore = records.length > limit;
  const items = hasMore ? records.slice(0, limit) : records;
  const last = items.at(-1);
  return {
    items,
    nextCursor: hasMore && last ? encodeCursor(last.createdAt.toISOString(), last.id) : null,
  };
}
