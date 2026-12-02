import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { api, message, type Activity, type ConnectionPage, type CursorPage, type FollowState, type Post, type Profile, type SearchUser, type SocialUser, type Story } from "./client";
import { PostCard } from "./PostCard";
import { SocialAvatar } from "./SocialAvatar";
import { StoryComposer, StoryPermalink, StoryRail, StoryViewer } from "./Stories";

type Viewer = { id: string; username: string; email: string; createdAt: string };
type Route =
  | { page: "feed" } | { page: "search" } | { page: "compose" } | { page: "saved" }
  | { page: "notifications" } | { page: "profile"; username: string | null }
  | { page: "edit" } | { page: "post"; postId: string }
  | { page: "storyCreate" } | { page: "story"; storyId: string }
  | { page: "connections"; username: string; direction: "followers" | "following" }
  | { page: "notFound" };

function parseRoute(path: string): Route {
  if (path === "/" || path === "") return { page: "feed" };
  if (path === "/search") return { page: "search" };
  if (path === "/compose") return { page: "compose" };
  if (path === "/saved") return { page: "saved" };
  if (path === "/activity") return { page: "notifications" };
  if (path === "/stories/new") return { page: "storyCreate" };
  const story = path.match(/^\/stories\/([^/]+)\/?$/);
  if (story) return { page: "story", storyId: decodeURIComponent(story[1]!) };
  if (path === "/profile") return { page: "profile", username: null };
  if (path === "/profile/edit") return { page: "edit" };
  const post = path.match(/^\/posts\/([^/]+)\/?$/);
  if (post) return { page: "post", postId: decodeURIComponent(post[1]!) };
  const user = path.match(/^\/users\/([^/]+)(?:\/(followers|following))?\/?$/);
  if (user) {
    const username = decodeURIComponent(user[1]!);
    return user[2] ? { page: "connections", username, direction: user[2] as "followers" | "following" } : { page: "profile", username };
  }
  return { page: "notFound" };
}

function ActionError({ error }: { error: string }) {
  return error ? <p className="inline-error" role="alert">{error}</p> : null;
}

function EmptyState({ title, copy, action }: { title: string; copy: string; action?: ReactNode }) {
  return <section className="social-empty"><span className="empty-mark" aria-hidden="true">✳</span><h2>{title}</h2><p>{copy}</p>{action}</section>;
}

export function SocialWorkspace({ viewer, onLogout, onLogin, authError = "", isSigningOut = false }: {
  viewer: Viewer | null; onLogout: () => void; onLogin: () => void; authError?: string; isSigningOut?: boolean;
}) {
  const [path, setPath] = useState(window.location.pathname);
  const [unreadCount, setUnreadCount] = useState(0);
  const route = useMemo(() => parseRoute(path), [path]);
  const navigate = useCallback((nextPath: string) => {
    window.history.pushState({}, "", nextPath);
    setPath(nextPath);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  useEffect(() => {
    const onPopState = () => setPath(window.location.pathname);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    if (!viewer) return;
    api<{ unreadCount: number }>("/api/notifications?limit=1")
      .then((result) => setUnreadCount(result.unreadCount))
      .catch(() => undefined);
  }, [viewer, route.page]);

  const openProfile = (username: string) => navigate(`/users/${encodeURIComponent(username)}`);
  const openPost = (id: string) => navigate(`/posts/${encodeURIComponent(id)}`);
  const onDeleted = () => { if (route.page === "post") navigate("/"); };

  let content: ReactNode;
  if (route.page === "feed") {
    content = viewer ? <FeedPage viewer={viewer} navigate={navigate} openProfile={openProfile} openPost={openPost} onDeleted={onDeleted} /> : <LoginNeeded onLogin={onLogin} />;
  } else if (route.page === "profile") {
    content = <ProfilePage viewer={viewer} username={route.username} navigate={navigate} openProfile={openProfile} openPost={openPost} onDeleted={onDeleted} onLogin={onLogin} />;
  } else if (route.page === "edit") {
    content = viewer ? <EditProfilePage navigate={navigate} /> : <LoginNeeded onLogin={onLogin} />;
  } else if (route.page === "search") {
    content = viewer ? <SearchPage viewer={viewer} navigate={navigate} /> : <LoginNeeded onLogin={onLogin} />;
  } else if (route.page === "compose") {
    content = viewer ? <CreatePostPage navigate={navigate} /> : <LoginNeeded onLogin={onLogin} />;
  } else if (route.page === "storyCreate") {
    content = viewer ? <StoryComposer onCancel={() => navigate("/")} onCreated={() => navigate("/")} /> : <LoginNeeded onLogin={onLogin} />;
  } else if (route.page === "story") {
    content = viewer ? <StoryPermalink storyId={route.storyId} viewerId={viewer.id} onClose={() => navigate("/")} onOpenProfile={openProfile} /> : <LoginNeeded onLogin={onLogin} />;
  } else if (route.page === "post") {
    content = viewer ? <PostDetailPage viewer={viewer} postId={route.postId} openProfile={openProfile} openPost={openPost} onDeleted={onDeleted} navigate={navigate} /> : <LoginNeeded onLogin={onLogin} />;
  } else if (route.page === "connections") {
    content = viewer ? <ConnectionsPage username={route.username} direction={route.direction} navigate={navigate} openProfile={openProfile} /> : <LoginNeeded onLogin={onLogin} />;
  } else if (route.page === "saved") {
    content = viewer ? <SavedPage viewer={viewer} openProfile={openProfile} openPost={openPost} onDeleted={onDeleted} /> : <LoginNeeded onLogin={onLogin} />;
  } else if (route.page === "notifications") {
    content = viewer ? <NotificationsPage navigate={navigate} openProfile={openProfile} onUnread={setUnreadCount} /> : <LoginNeeded onLogin={onLogin} />;
  } else {
    content = <EmptyState title="This page wandered off" copy="The address may be incomplete or the page may no longer be available." action={<button className="button button-primary" onClick={() => viewer ? navigate("/") : onLogin()}>Go to GenGram</button>} />;
  }

  return <div className="social-shell">
    <header className="social-nav">
      <button className="brand brand-button" onClick={() => viewer ? navigate("/") : onLogin()} aria-label="GenGram home"><img className="brand-mark" src="/gengram-mark.svg" alt="" />gen<span>gram</span></button>
      {viewer ? <nav className="social-nav-links" aria-label="Main navigation">
        <NavItem active={route.page === "feed"} onClick={() => navigate("/")}>Home</NavItem>
        <NavItem active={route.page === "search"} onClick={() => navigate("/search")}>Search</NavItem>
        <NavItem active={route.page === "compose"} onClick={() => navigate("/compose")}>Create</NavItem>
        <NavItem active={route.page === "saved"} onClick={() => navigate("/saved")}>Saved</NavItem>
        <NavItem active={route.page === "notifications"} onClick={() => navigate("/activity")}>Activity{unreadCount > 0 && <span className="nav-count">{unreadCount}</span>}</NavItem>
        <NavItem active={route.page === "profile" && route.username === null} onClick={() => navigate("/profile")}>Profile</NavItem>
        <button className="nav-logout" onClick={onLogout} disabled={isSigningOut} aria-busy={isSigningOut}>{isSigningOut ? "Signing out…" : "Sign out"}</button>
      </nav> : <button className="button button-secondary" onClick={onLogin}>Sign in</button>}
    </header>
    <main className="social-main"><ActionError error={authError} />{content}</main>
    <footer className="profile-footer"><span>GenGram · A new social space</span><span>Build good things together.</span></footer>
  </div>;
}

function NavItem({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return <button className={`nav-item ${active ? "nav-item--active" : ""}`} onClick={onClick} aria-current={active ? "page" : undefined}>{children}</button>;
}

function LoginNeeded({ onLogin }: { onLogin: () => void }) {
  return <EmptyState title="Sign in to join in" copy="Follow people, share a post, and keep up with your community after signing in." action={<button className="button button-primary" onClick={onLogin}>Sign in</button>} />;
}

function FeedPage({ viewer, navigate, openProfile, openPost, onDeleted }: {
  viewer: Viewer; navigate: (path: string) => void; openProfile: (username: string) => void; openPost: (id: string) => void; onDeleted: () => void;
}) {
  const [page, setPage] = useState<CursorPage<Post> | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [items, setItems] = useState<Post[]>([]);
  const [storyViewer, setStoryViewer] = useState<{ stories: Story[]; index: number } | null>(null);

  const load = useCallback(async (cursor: string | null = null) => {
    cursor ? setLoadingMore(true) : setLoading(true);
    setError("");
    try {
      const query = new URLSearchParams({ limit: "10" });
      if (cursor) query.set("cursor", cursor);
      const result = await api<CursorPage<Post>>(`/api/feed?${query}`);
      setPage(result);
      setItems((current) => cursor ? [...current, ...result.items] : result.items);
    } catch (cause) { setError(message(cause, "Your feed could not load. Try again.")); }
    finally { setLoading(false); setLoadingMore(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  return <div className="feed-layout">
    <section className="feed-column">
      <StoryRail onCreate={() => navigate("/stories/new")} onOpen={(stories, index) => setStoryViewer({ stories, index })} />
      <div className="section-heading"><div><p className="profile-kicker">A little closer</p><h1>Your home</h1><p>Updates from people you follow, in the order they shared them.</p></div><button className="button button-primary" onClick={() => navigate("/compose")}>Create a post <span aria-hidden="true">↗</span></button></div>
      {loading ? <div className="loading-card" role="status"><span className="spinner" />Loading your feed…</div> : error ? <div className="state-card"><ActionError error={error} /><button className="button button-secondary" onClick={() => void load()}>Try again</button></div> : items.length === 0 ? <EmptyState title="Your feed is quiet for now" copy="Follow someone or share a first post to start a conversation." action={<button className="button button-primary" onClick={() => navigate("/search")}>Find people</button>} /> : <div className="post-list">
        {items.map((post) => <PostCard key={post.id} post={post} viewerId={viewer.id} onOpenPost={openPost} onOpenProfile={openProfile} onDeleted={() => { setItems((current) => current.filter((item) => item.id !== post.id)); onDeleted(); }} />)}
        {page?.nextCursor && <button className="button button-secondary load-more" disabled={loadingMore} onClick={() => void load(page.nextCursor)}>{loadingMore ? "Loading more…" : "Load more posts"}</button>}
      </div>}
    </section>
    <aside className="feed-aside"><div className="aside-card"><span className="aside-orbit" aria-hidden="true">g</span><p className="profile-kicker">Your space, your pace</p><h2>Start with a small moment.</h2><p>Share an update, or find someone whose ideas make you curious.</p><button className="text-button" onClick={() => navigate("/compose")}>Write a post →</button></div><div className="aside-note">GenGram is built for people, one step at a time.</div></aside>
    {storyViewer && <StoryViewer key={storyViewer.stories[storyViewer.index]?.id} stories={storyViewer.stories} initialIndex={storyViewer.index} viewerId={viewer.id} onClose={() => setStoryViewer(null)} onOpenProfile={openProfile} />}
  </div>;
}

function ProfilePage({ viewer, username, navigate, openProfile, openPost, onDeleted, onLogin }: {
  viewer: Viewer | null; username: string | null; navigate: (path: string) => void; openProfile: (username: string) => void; openPost: (id: string) => void; onDeleted: () => void; onLogin: () => void;
}) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [state, setState] = useState<FollowState | null>(null);
  const [posts, setPosts] = useState<CursorPage<Post> | null>(null);
  const [postItems, setPostItems] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [moreBusy, setMoreBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const own = Boolean(viewer && (username === null || username.toLowerCase() === viewer.username.toLowerCase()));
  const handle = own ? viewer!.username : username;

  const load = useCallback(async (cursor: string | null = null) => {
    if (!handle || !viewer) return;
    cursor ? setMoreBusy(true) : setLoading(true);
    setError("");
    try {
      const [postsResult] = await Promise.all([
        api<CursorPage<Post>>(`/api/users/${encodeURIComponent(handle)}/posts?${new URLSearchParams({ limit: "9", ...(cursor ? { cursor } : {}) })}`),
        !own ? api<FollowState>(`/api/users/${encodeURIComponent(handle)}/follow`).then(setState) : Promise.resolve(),
      ]);
      setPosts(postsResult);
      setPostItems((current) => cursor ? [...current, ...postsResult.items] : postsResult.items);
    } catch (cause) { setError(message(cause, "Profile posts could not load.")); }
    finally { setLoading(false); setMoreBusy(false); }
  }, [handle, own, viewer]);

  useEffect(() => {
    if (!handle) { setLoading(false); setError("This account could not be found."); return; }
    let active = true;
    setLoading(true); setError("");
    const profileRequest = own
      ? api<{ profile: Profile }>("/api/me/profile")
      : api<{ profile: Profile }>(`/api/users/${encodeURIComponent(handle)}`);
    Promise.all([profileRequest, own || !viewer ? Promise.resolve(null) : api<FollowState>(`/api/users/${encodeURIComponent(handle)}/follow`)])
      .then(([profileResult, relationship]) => {
        if (!active) return;
        setProfile(profileResult.profile); setState(relationship);
      })
      .catch((cause: unknown) => { if (active) setError(message(cause, "This profile could not be loaded.")); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [handle, own, viewer]);

  useEffect(() => { if (viewer && handle) void load(); }, [viewer, handle, load]);

  async function toggleFollow() {
    if (!viewer || !handle) return;
    setBusy(true); setError("");
    try {
      await api(`/api/users/${encodeURIComponent(handle)}/follow`, { method: state?.isFollowing ? "DELETE" : "POST" });
      const next = await api<FollowState>(`/api/users/${encodeURIComponent(handle)}/follow`);
      setState(next);
    } catch (cause) { setError(message(cause, "Follow status could not be changed.")); }
    finally { setBusy(false); }
  }

  async function toggleBlock() {
    if (!viewer || !handle || !state) return;
    const action = state.blockedByMe ? "unblock" : "block";
    if (action === "block" && !window.confirm(`Block @${handle}? They will no longer be able to follow you or interact with your posts.`)) return;
    setBusy(true); setError("");
    try {
      await api(`/api/users/${encodeURIComponent(handle)}/block`, { method: state.blockedByMe ? "DELETE" : "POST" });
      const next = await api<FollowState>(`/api/users/${encodeURIComponent(handle)}/follow`);
      setState(next);
      if (!next.blockedByMe) void load(); else { setPostItems([]); setPosts({ items: [], nextCursor: null }); }
    } catch (cause) { setError(message(cause, "Block status could not be changed.")); }
    finally { setBusy(false); }
  }

  if (loading && !profile) return <div className="loading-card" role="status"><span className="spinner" />Loading profile…</div>;
  if (error && !profile) return <EmptyState title="Profile unavailable" copy={error} action={<button className="button button-secondary" onClick={() => { if (handle) navigate(`/users/${encodeURIComponent(handle)}`); }}>Retry profile</button>} />;
  if (!profile) return <EmptyState title="Profile not found" copy="This account may have moved, or the username may be incorrect." />;

  return <section className="social-profile-page">
    <div className="profile-breadcrumb"><span>PEOPLE</span><span>·</span><span>{own ? "YOUR SPACE" : "PROFILE"}</span></div>
    <article className="social-profile-card">
      <header className="social-profile-hero"><SocialAvatar user={{ username: profile.username, displayName: profile.displayName, avatarUrl: profile.avatarUrl }} size="large" />
        <div className="social-profile-title"><p className="profile-kicker">{own ? "Your GenGram identity" : "A GenGram member"}</p><h1>{profile.displayName}</h1><p>@{profile.username}</p></div>
        {own ? <button className="button button-secondary" onClick={() => navigate("/profile/edit")}>Edit profile</button> : viewer && <div className="profile-action-row"><button className="button button-primary" disabled={busy || state?.blockedByMe} onClick={toggleFollow}>{busy ? "Please wait…" : state?.isFollowing ? "Following" : "Follow"}</button><button className="button button-quiet" disabled={busy} onClick={toggleBlock}>{state?.blockedByMe ? "Unblock" : "Block"}</button></div>}
      </header>
      <div className="social-profile-info">
        <div className="profile-stat-row">
          <button onClick={() => navigate(`/users/${encodeURIComponent(profile.username)}/followers`)}><strong>{state?.followersCount ?? "—"}</strong><span>Followers</span></button>
          <button onClick={() => navigate(`/users/${encodeURIComponent(profile.username)}/following`)}><strong>{state?.followingCount ?? "—"}</strong><span>Following</span></button>
        </div>
        {profile.bio ? <p className="profile-bio">{profile.bio}</p> : <p className="profile-muted">{own ? "Add a short bio so people can get to know you." : "No bio added yet."}</p>}
        <div className="profile-meta">{profile.location && <span><span className="meta-icon" aria-hidden="true">⌖</span>{profile.location}</span>}{profile.website && <a href={profile.website} target="_blank" rel="noreferrer"><span className="meta-icon" aria-hidden="true">↗</span>{new URL(profile.website).hostname}</a>}</div>
        {!own && !viewer && <button className="text-button profile-login-prompt" onClick={onLogin}>Sign in to follow and interact</button>}
      </div>
    </article>
    <div className="profile-posts-heading"><div><p className="profile-kicker">Shared moments</p><h2>{own ? "Your posts" : `${profile.displayName}’s posts`}</h2></div>{own && <button className="button button-primary" onClick={() => navigate("/compose")}>Create post</button>}</div>
    {error && profile && <ActionError error={error} />}
    {loading ? <div className="loading-card" role="status"><span className="spinner" />Loading posts…</div> : state?.blockedByMe ? <EmptyState title="You blocked this account" copy="Unblock them to view their posts again." /> : postItems.length === 0 ? <EmptyState title={own ? "No posts yet" : "Nothing shared here yet"} copy={own ? "Your next post can be a note, a photo, or a small moment." : "This profile has not shared anything yet."} action={own ? <button className="button button-primary" onClick={() => navigate("/compose")}>Write a post</button> : undefined} /> : <div className="post-list profile-post-list">
      {postItems.map((post) => <PostCard key={post.id} post={post} viewerId={viewer?.id ?? ""} onOpenPost={openPost} onOpenProfile={openProfile} onDeleted={() => { setPostItems((items) => items.filter((item) => item.id !== post.id)); onDeleted(); }} />)}
      {posts?.nextCursor && <button className="button button-secondary load-more" disabled={moreBusy} onClick={() => void load(posts.nextCursor)}>{moreBusy ? "Loading…" : "Load more posts"}</button>}
    </div>}
  </section>;
}

function EditProfilePage({ navigate }: { navigate: (path: string) => void }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  useEffect(() => { api<{ profile: Profile }>("/api/me/profile").then((result) => setProfile(result.profile)).catch((cause) => setError(message(cause, "Could not load the profile editor."))); }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setFields({});
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      const result = await api<{ profile: Profile }>("/api/me/profile", { method: "PATCH", body: JSON.stringify(data) });
      setProfile(result.profile); navigate("/profile");
    } catch (cause) { setError(message(cause, "Could not save your profile.")); if ("fields" in (cause as object)) setFields((cause as { fields?: Record<string, string> }).fields ?? {}); }
    finally { setBusy(false); }
  }

  if (!profile && !error) return <div className="loading-card" role="status"><span className="spinner" />Loading your profile…</div>;
  if (!profile) return <EmptyState title="Profile editor unavailable" copy={error} action={<button className="button button-secondary" onClick={() => navigate("/profile")}>Back to profile</button>} />;
  return <section className="edit-card" aria-labelledby="edit-profile-title">
    <button className="back-link" onClick={() => navigate("/profile")}>← <span>Back to profile</span></button>
    <p className="profile-kicker">Make it yours</p><h1 id="edit-profile-title">Edit your profile</h1><p className="edit-intro">A few details help people recognize and find you.</p>
    <form className="profile-form" onSubmit={submit} noValidate>
      <div className="avatar-edit-row"><SocialAvatar user={{ username: profile.username, displayName: profile.displayName, avatarUrl: profile.avatarUrl }} /><div><strong>Profile photo</strong><p>Use a secure image URL. Uploads will be supported through managed media storage later.</p></div></div>
      <ProfileField id="avatarUrl" label="Avatar image URL" error={fields.avatarUrl}><input id="avatarUrl" name="avatarUrl" type="url" defaultValue={profile.avatarUrl ?? ""} placeholder="https://…" /></ProfileField>
      <div className="form-grid"><ProfileField id="profile-username" label="Username" error={fields.username} hint="3–24 letters, numbers, or underscores."><input id="profile-username" name="username" defaultValue={profile.username} maxLength={24} /></ProfileField><ProfileField id="displayName" label="Display name" error={fields.displayName}><input id="displayName" name="displayName" defaultValue={profile.displayName} maxLength={80} /></ProfileField></div>
      <ProfileField id="bio" label="Bio" error={fields.bio} hint="Up to 280 characters."><textarea id="bio" name="bio" defaultValue={profile.bio ?? ""} rows={4} maxLength={280} /></ProfileField>
      <div className="form-grid"><ProfileField id="website" label="Website" error={fields.website}><input id="website" name="website" type="url" defaultValue={profile.website ?? ""} placeholder="https://example.com" /></ProfileField><ProfileField id="location" label="Location" error={fields.location}><input id="location" name="location" defaultValue={profile.location ?? ""} maxLength={100} placeholder="City or region" /></ProfileField></div>
      {error && <ActionError error={error} />}
      <div className="edit-actions"><button type="button" className="button button-quiet" onClick={() => navigate("/profile")}>Cancel</button><button className="button button-primary" type="submit" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button></div>
    </form>
  </section>;
}

function ProfileField({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: ReactNode }) {
  return <div className="profile-field"><label htmlFor={id}>{label}</label>{children}{hint && <small>{hint}</small>}{error && <span className="field-error">{error}</span>}</div>;
}

function CreatePostPage({ navigate }: { navigate: (path: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setFields({});
    const data = new FormData(event.currentTarget);
    const mediaText = String(data.get("mediaRefs") ?? "");
    const media = mediaText.split("\n").map((line) => line.trim()).filter(Boolean).map((mediaPath) => ({ kind: /\.(mp4|webm)$/i.test(mediaPath) ? "VIDEO" : "IMAGE", mediaPath, altText: null }));
    try {
      const result = await api<{ post: Post }>("/api/posts", { method: "POST", body: JSON.stringify({ caption: data.get("caption"), visibility: data.get("visibility"), media }) });
      navigate(`/posts/${result.post.id}`);
    } catch (cause) {
      setError(message(cause, "Your post could not be shared."));
      if (cause instanceof Error && "fields" in cause) setFields((cause as { fields?: Record<string, string> }).fields ?? {});
    } finally { setBusy(false); }
  }
  return <section className="create-post-card">
    <button className="back-link" onClick={() => navigate("/")}>← <span>Back to home</span></button>
    <p className="profile-kicker">Create something</p><h1>Share a moment</h1><p className="edit-intro">A note, an image reference, or both. You choose who can see it.</p>
    <form className="profile-form" onSubmit={submit} noValidate>
      <ProfileField id="post-caption" label="Caption" error={fields.caption}><textarea id="post-caption" name="caption" maxLength={2200} rows={5} placeholder="What’s on your mind?" /></ProfileField>
      <ProfileField id="post-media" label="Media references" error={fields.media} hint="One app-managed /media/... path per line. External URLs are not accepted; uploads are not enabled yet."><textarea id="post-media" name="mediaRefs" rows={3} placeholder="/media/sample/scene.webp" /></ProfileField>
      <ProfileField id="post-visibility" label="Audience"><select id="post-visibility" name="visibility" defaultValue="PUBLIC"><option value="PUBLIC">Public</option><option value="FOLLOWERS">Followers</option><option value="PRIVATE">Only me</option></select></ProfileField>
      {error && <ActionError error={error} />}
      <div className="edit-actions"><button type="button" className="button button-quiet" onClick={() => navigate("/")}>Cancel</button><button className="button button-primary" disabled={busy}>{busy ? "Sharing…" : "Share post"}</button></div>
    </form>
  </section>;
}

function PostDetailPage({ viewer, postId, openProfile, openPost, onDeleted, navigate }: { viewer: Viewer; postId: string; openProfile: (username: string) => void; openPost: (id: string) => void; onDeleted: () => void; navigate: (path: string) => void }) {
  const [post, setPost] = useState<Post | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { setPost(null); setError(""); api<{ post: Post }>(`/api/posts/${encodeURIComponent(postId)}`).then((result) => setPost(result.post)).catch((cause) => setError(message(cause, "This post could not be loaded."))); }, [postId]);
  if (!post && !error) return <div className="loading-card" role="status"><span className="spinner" />Opening post…</div>;
  if (!post) return <EmptyState title="Post unavailable" copy={error} action={<button className="button button-secondary" onClick={() => navigate("/")}>Back to home</button>} />;
  return <section className="post-detail-page"><button className="back-link" onClick={() => navigate("/")}>← <span>Back to home</span></button><p className="profile-kicker">A shared moment</p><PostCard post={post} viewerId={viewer.id} onOpenPost={openPost} onOpenProfile={openProfile} onDeleted={onDeleted} /></section>;
}

function ConnectionsPage({ username, direction, navigate, openProfile }: { username: string; direction: "followers" | "following"; navigate: (path: string) => void; openProfile: (username: string) => void }) {
  const [page, setPage] = useState<ConnectionPage | null>(null);
  const [items, setItems] = useState<SocialUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cursor, setCursor] = useState<string | null>(null);
  const [moreBusy, setMoreBusy] = useState(false);
  const load = useCallback(async (next?: string | null) => {
    next ? setMoreBusy(true) : setLoading(true); setError("");
    try {
      const query = new URLSearchParams({ limit: "20" }); if (next) query.set("cursor", next);
      const result = await api<ConnectionPage>(`/api/users/${encodeURIComponent(username)}/${direction}?${query}`);
      setPage(result); setCursor(result.nextCursor); setItems((current) => next ? [...current, ...result.items] : result.items);
    } catch (cause) { setError(message(cause, "The connection list could not load.")); }
    finally { setLoading(false); setMoreBusy(false); }
  }, [username, direction]);
  useEffect(() => { void load(); }, [load]);
  return <section className="list-page"><button className="back-link" onClick={() => navigate(`/users/${encodeURIComponent(username)}`)}>← <span>Back to profile</span></button><p className="profile-kicker">Community</p><h1>{direction === "followers" ? "Followers" : "Following"}</h1><p className="edit-intro">{page ? `${page.totalCount} people` : "People connected to this profile"}</p>
    {error && <ActionError error={error} />}{loading ? <div className="loading-card" role="status"><span className="spinner" />Loading people…</div> : items.length === 0 ? <EmptyState title="No connections to show" copy="This list is empty for now." /> : <div className="people-list">{items.map((person) => <button key={person.id} className="person-row" onClick={() => openProfile(person.username)}><SocialAvatar user={person} /><span><strong>{person.displayName}</strong><small>@{person.username}</small></span><span className="person-open">View profile →</span></button>)}{cursor && <button className="button button-secondary load-more" disabled={moreBusy} onClick={() => void load(cursor)}>{moreBusy ? "Loading…" : "Load more"}</button>}</div>}
  </section>;
}

function SearchPage({ viewer, navigate }: { viewer: Viewer; navigate: (path: string) => void }) {
  const [query, setQuery] = useState(""); const [items, setItems] = useState<SearchUser[]>([]); const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false); const [moreBusy, setMoreBusy] = useState(false); const [error, setError] = useState(""); const [searched, setSearched] = useState(false);
  const [followBusy, setFollowBusy] = useState<string | null>(null);
  const search = async (next?: string | null) => {
    if (query.trim().length < 2) { setError("Search for at least two characters."); return; }
    next ? setMoreBusy(true) : setLoading(true); setError(""); setSearched(true);
    try {
      const params = new URLSearchParams({ q: query.trim(), limit: "20" }); if (next) params.set("cursor", next);
      const result = await api<CursorPage<SearchUser>>(`/api/search/users?${params}`);
      setItems((current) => next ? [...current, ...result.items] : result.items); setCursor(result.nextCursor);
    } catch (cause) { setError(message(cause, "Search is unavailable right now.")); }
    finally { setLoading(false); setMoreBusy(false); }
  };
  const toggleFollow = async (person: SearchUser) => {
    setFollowBusy(person.id); setError("");
    try {
      await api(`/api/users/${encodeURIComponent(person.username)}/follow`, { method: person.isFollowing ? "DELETE" : "POST" });
      setItems((current) => current.map((item) => item.id === person.id ? { ...item, isFollowing: !person.isFollowing } : item));
    } catch (cause) { setError(message(cause, "That follow change could not be saved.")); }
    finally { setFollowBusy(null); }
  };
  return <section className="list-page"><p className="profile-kicker">Find your people</p><h1>Search GenGram</h1><form className="search-form" onSubmit={(event) => { event.preventDefault(); void search(); }}><label className="sr-only" htmlFor="people-query">Search users</label><input id="people-query" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Username or display name" maxLength={80} /><button className="button button-primary" disabled={loading}>{loading ? "Searching…" : "Search"}</button></form><p className="edit-intro">Search by username or display name.</p>
    {error && <ActionError error={error} />}{loading ? <div className="loading-card" role="status"><span className="spinner" />Finding people…</div> : searched && items.length === 0 ? <EmptyState title="No people found" copy="Try a different name or username." /> : <div className="people-list">{items.map((person) => <div key={person.id} className="person-row"><button className="person-identity" onClick={() => navigate(`/users/${encodeURIComponent(person.username)}`)}><SocialAvatar user={person} /><span><strong>{person.displayName}</strong><small>@{person.username}</small></span></button><button className="button button-secondary" disabled={followBusy === person.id} onClick={() => void toggleFollow(person)}>{followBusy === person.id ? "Please wait" : person.isFollowing ? "Following" : "Follow"}</button></div>)}{cursor && <button className="button button-secondary load-more" disabled={moreBusy} onClick={() => void search(cursor)}>{moreBusy ? "Loading…" : "Load more results"}</button>}</div>}
    <span className="sr-only">Signed in as {viewer.username}</span>
  </section>;
}

function SavedPage({ viewer, openProfile, openPost, onDeleted }: { viewer: Viewer; openProfile: (username: string) => void; openPost: (id: string) => void; onDeleted: () => void }) {
  const [items, setItems] = useState<Post[]>([]); const [cursor, setCursor] = useState<string | null>(null); const [loading, setLoading] = useState(true); const [moreBusy, setMoreBusy] = useState(false); const [error, setError] = useState("");
  const load = useCallback(async (next?: string | null) => { next ? setMoreBusy(true) : setLoading(true); setError(""); try { const query = new URLSearchParams({ limit: "10" }); if (next) query.set("cursor", next); const result = await api<CursorPage<Post>>(`/api/me/saved?${query}`); setItems((current) => next ? [...current, ...result.items] : result.items); setCursor(result.nextCursor); } catch (cause) { setError(message(cause, "Saved posts could not load.")); } finally { setLoading(false); setMoreBusy(false); } }, []);
  useEffect(() => { void load(); }, [load]);
  return <section className="feed-column saved-page"><div className="section-heading"><div><p className="profile-kicker">Kept for later</p><h1>Saved posts</h1><p>Only you can see the posts you save.</p></div></div>{error && <ActionError error={error} />}{loading ? <div className="loading-card" role="status"><span className="spinner" />Loading saved posts…</div> : items.length === 0 ? <EmptyState title="Nothing saved yet" copy="Save a post to keep it close for later." /> : <div className="post-list">{items.map((post) => <PostCard key={post.id} post={post} viewerId={viewer.id} onOpenProfile={openProfile} onOpenPost={openPost} onDeleted={() => { setItems((current) => current.filter((item) => item.id !== post.id)); onDeleted(); }} />)}{cursor && <button className="button button-secondary load-more" disabled={moreBusy} onClick={() => void load(cursor)}>{moreBusy ? "Loading…" : "Load more"}</button>}</div>}</section>;
}

function NotificationsPage({ navigate, openProfile, onUnread }: { navigate: (path: string) => void; openProfile: (username: string) => void; onUnread: (count: number) => void }) {
  const [items, setItems] = useState<Activity[]>([]); const [cursor, setCursor] = useState<string | null>(null); const [unread, setUnread] = useState(0); const [loading, setLoading] = useState(true); const [moreBusy, setMoreBusy] = useState(false); const [error, setError] = useState("");
  const load = useCallback(async (next?: string | null) => { next ? setMoreBusy(true) : setLoading(true); setError(""); try { const query = new URLSearchParams({ limit: "20" }); if (next) query.set("cursor", next); const result = await api<{ page: CursorPage<Activity>; unreadCount: number }>(`/api/notifications?${query}`); setItems((current) => next ? [...current, ...result.page.items] : result.page.items); setCursor(result.page.nextCursor); setUnread(result.unreadCount); onUnread(result.unreadCount); } catch (cause) { setError(message(cause, "Notifications could not load.")); } finally { setLoading(false); setMoreBusy(false); } }, [onUnread]);
  useEffect(() => { void load(); }, [load]);
  async function markRead(id?: string) { try { if (id) { await api(`/api/notifications/${id}/read`, { method: "PATCH" }); setItems((current) => current.map((item) => item.id === id ? { ...item, isRead: true } : item)); setUnread((count) => Math.max(0, count - 1)); onUnread(Math.max(0, unread - 1)); } else { const result = await api<{ updated: number }>("/api/notifications/read-all", { method: "PATCH" }); setItems((current) => current.map((item) => ({ ...item, isRead: true }))); setUnread(0); onUnread(0); } } catch (cause) { setError(message(cause, "Could not update notification status.")); } }
  const textFor = (item: Activity) => ({ FOLLOW: "started following you", LIKE: "liked your post", COMMENT: "commented on your post", REPLY: "replied to a comment", STORY_REACTION: "reacted to your story", STORY_REPLY: "replied to your story" })[item.type];
  return <section className="list-page notification-page"><div className="section-heading"><div><p className="profile-kicker">Stay in the loop</p><h1>Activity</h1><p>Your connections and conversations, all in one place.</p></div>{unread > 0 && <button className="button button-secondary" onClick={() => void markRead()}>Mark all read</button>}</div>{error && <ActionError error={error} />}{loading ? <div className="loading-card" role="status"><span className="spinner" />Loading activity…</div> : items.length === 0 ? <EmptyState title="All quiet here" copy="When someone follows or responds to you, you’ll see it here." /> : <div className="notification-list">{items.map((item) => <div className={`notification-row ${item.isRead ? "" : "notification-row--unread"}`} key={item.id}><button className="notification-main" onClick={() => { void markRead(item.id); if (item.storyId) navigate(`/stories/${item.storyId}`); else if (item.postId) navigate(`/posts/${item.postId}`); else openProfile(item.actor.username); }}><SocialAvatar user={item.actor} /><span><strong>{item.actor.displayName}</strong> {textFor(item)}{item.type === "STORY_REPLY" && item.storyReply && <span className="notification-reply-text">?{item.storyReply.body}?</span>}<small>@{item.actor.username} · {new Date(item.createdAt).toLocaleString()}</small></span></button>{!item.isRead && <button className="text-button mark-read" onClick={() => void markRead(item.id)}>Mark read</button>}</div>)}{cursor && <button className="button button-secondary load-more" disabled={moreBusy} onClick={() => void load(cursor)}>{moreBusy ? "Loading…" : "Load older activity"}</button>}</div>}</section>;
}
