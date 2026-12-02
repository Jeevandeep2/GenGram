import { useState } from "react";
import { avatarInitial } from "./client";

export function SocialAvatar({ user, size = "small" }: { user: { username: string; displayName: string; avatarUrl: string | null }; size?: "small" | "large" }) {
  const [failed, setFailed] = useState(false);
  return <span className={`social-avatar social-avatar--${size}`} aria-label={`${user.displayName} avatar`}>
    {user.avatarUrl && !failed && <img src={user.avatarUrl} alt="" onError={() => setFailed(true)} />}
    {(!user.avatarUrl || failed) && <span aria-hidden="true">{avatarInitial(user)}</span>}
  </span>;
}
