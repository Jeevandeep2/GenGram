import { useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { api, avatarInitial, message, type SocialUser, type Story, type StoryGroup, type StoryMediaKind } from "./client";
import { SocialAvatar } from "./SocialAvatar";

const REACTIONS = ["💚", "💛", "💙", "✨", "👏", "😂", "😮", "🙌"];

export function StoryRail({ onCreate, onOpen }: { onCreate: () => void; onOpen: (stories: Story[], index: number) => void }) {
  const [groups, setGroups] = useState<StoryGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    api<{ groups: StoryGroup[] }>("/api/stories")
      .then((result) => { if (active) setGroups(result.groups); })
      .catch((cause) => { if (active) setError(message(cause, "Stories could not load.")); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [retry]);
  const allStories = useMemo(() => groups.flatMap((group) => group.stories), [groups]);
  return <section className="story-rail" aria-labelledby="story-rail-title">
    <header className="story-rail-heading"><div><p className="profile-kicker">Little updates</p><h2 id="story-rail-title">Gem Stories</h2></div><button className="text-button" onClick={onCreate}>Create story <span aria-hidden="true">＋</span></button></header>
    {loading ? <p className="story-rail-state" role="status">Loading stories…</p> : error ? <div className="story-rail-state" role="alert">{error}<button className="text-button" onClick={() => { setError(""); setLoading(true); setRetry((value) => value + 1); }}>Try again</button></div> : allStories.length === 0 ? <div className="story-rail-empty"><span className="story-add-orbit" aria-hidden="true">＋</span><p>No active stories yet. Share a small moment to get things started.</p><button className="button button-secondary" onClick={onCreate}>Make the first story</button></div> : <div className="story-rail-list" aria-label="Active stories">
      <button className="story-tile story-tile--create" onClick={onCreate}><span className="story-avatar-wrap"><span className="story-add-orbit">＋</span></span><span>New story</span></button>
      {groups.map((group) => {
        const firstUnseen = group.stories.findIndex((story) => !story.isViewed);
        const index = firstUnseen < 0 ? group.stories.length - 1 : firstUnseen;
        return <button className={`story-tile ${group.unseenCount ? "story-tile--unseen" : "story-tile--seen"}`} key={group.author.id} onClick={() => onOpen(allStories, allStories.findIndex((story) => story.id === group.stories[index]?.id))} aria-label={`${group.author.displayName}, ${group.unseenCount ? `${group.unseenCount} unseen stories` : "stories seen"}`}>
          <span className="story-avatar-wrap"><SocialAvatar user={group.author} /><span className="story-seen-dot" aria-hidden="true" /></span><span>{group.author.displayName}</span>
        </button>;
      })}
    </div>}
  </section>;
}

export function StoryComposer({ onCancel, onCreated }: { onCancel: () => void; onCreated: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const data = new FormData(event.currentTarget);
    const kind = String(data.get("kind")) as StoryMediaKind;
    const reference = String(data.get("reference") ?? "").trim();
    const caption = String(data.get("caption") ?? "");
    try {
      await api("/api/stories", { method: "POST", body: JSON.stringify({
        media: { kind, reference }, caption, visibility: data.get("visibility"),
        allowReplies: data.get("allowReplies") === "on", allowReactions: data.get("allowReactions") === "on",
      }) });
      onCreated();
    } catch (cause) { setError(message(cause, "Your story could not be shared.")); }
    finally { setBusy(false); }
  }
  return <section className="story-compose-page">
    <button className="back-link" onClick={onCancel}>← <span>Back</span></button>
    <p className="profile-kicker">A moment that moves</p><h1>Create a Gem Story</h1>
    <p className="edit-intro">Stories are visible for 24 hours. This development flow references existing media; it does not upload files.</p>
    <form className="profile-form story-compose-form" onSubmit={submit}>
      <label htmlFor="story-reference">Media URL or app-managed reference</label>
      <input id="story-reference" name="reference" required maxLength={2048} placeholder="https://…/moment.webp or /media/moment.webp" />
      <small>Use an HTTPS media URL or a /media/ reference. The server checks the scheme and file type. Uploads are not enabled.</small>
      <label htmlFor="story-kind">Media type</label><select id="story-kind" name="kind" defaultValue="IMAGE"><option value="IMAGE">Image</option><option value="VIDEO">Video</option><option value="AUDIO">Audio</option></select>
      <label htmlFor="story-caption">Caption <span>(optional)</span></label><textarea id="story-caption" name="caption" maxLength={500} rows={3} placeholder="Add a little context" />
      <label htmlFor="story-visibility">Who can view</label><select id="story-visibility" name="visibility" defaultValue="FOLLOWERS"><option value="PUBLIC">Public</option><option value="FOLLOWERS">People you follow</option><option value="PRIVATE">Only me</option></select>
      <label className="story-check"><input type="checkbox" name="allowReplies" defaultChecked /> Allow replies</label>
      <label className="story-check"><input type="checkbox" name="allowReactions" defaultChecked /> Allow reactions</label>
      {error && <p className="inline-error" role="alert">{error}</p>}
      <div className="edit-actions"><button type="button" className="button button-quiet" onClick={onCancel}>Cancel</button><button className="button button-primary" disabled={busy}>{busy ? "Sharing…" : "Share story"}</button></div>
    </form>
  </section>;
}

export function StoryPermalink({ storyId, viewerId, onClose, onOpenProfile }: { storyId: string; viewerId: string; onClose: () => void; onOpenProfile: (username: string) => void }) {
  const [story, setStory] = useState<Story | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    api<{ story: Story }>(`/api/stories/${encodeURIComponent(storyId)}`)
      .then((result) => { if (active) setStory(result.story); })
      .catch((cause) => { if (active) setError(message(cause, "This story is unavailable.")); });
    return () => { active = false; };
  }, [storyId]);
  if (!story && !error) return <div className="loading-card" role="status">Opening story…</div>;
  if (!story) return <section className="social-empty"><h1>Story unavailable</h1><p>{error}</p><button className="button button-primary" onClick={onClose}>Back to home</button></section>;
  return <StoryViewer stories={[story]} initialIndex={0} viewerId={viewerId} onClose={onClose} onOpenProfile={onOpenProfile} />;
}

export function StoryViewer({ stories: initialStories, initialIndex, viewerId, onClose, onOpenProfile }: {
  stories: Story[]; initialIndex: number; viewerId: string; onClose: () => void; onOpenProfile: (username: string) => void;
}) {
  const [stories, setStories] = useState(initialStories);
  const [index, setIndex] = useState(Math.max(0, initialIndex));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mediaError, setMediaError] = useState(false);
  const [replySent, setReplySent] = useState(false);
  const [viewers, setViewers] = useState<SocialUser[] | null>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const current = stories[index];
  const previous = () => { setError(""); setIndex((value) => Math.max(0, value - 1)); };
  const next = () => { setError(""); if (index >= stories.length - 1) onClose(); else setIndex((value) => value + 1); };

  useEffect(() => { setStories(initialStories); setIndex(Math.max(0, initialIndex)); }, [initialStories, initialIndex]);
  useEffect(() => { closeRef.current?.focus(); }, []);
  useEffect(() => {
    if (!current) return;
    setError(""); setReplySent(false); setViewers(null); setMediaError(false);
    void api(`/api/stories/${encodeURIComponent(current.id)}/views`, { method: "POST" }).then(() => {
      setStories((items) => items.map((story) => story.id === current.id ? { ...story, isViewed: true } : story));
    }).catch(() => setError("This story may have expired or is no longer available."));
  }, [current?.id, viewerId]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      const editing = (event.target as HTMLElement | null)?.closest("input, textarea, select, [contenteditable=true]");
      if (!editing && event.key === "ArrowLeft") previous();
      if (!editing && event.key === "ArrowRight") next();
      if (event.key === "Tab") {
        const focusable = dialogRef.current?.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled), audio[controls], video[controls]");
        if (!focusable?.length) { event.preventDefault(); return; }
        const first = focusable[0]!;
        const last = focusable[focusable.length - 1]!;
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  useEffect(() => {
    if (current?.media.kind !== "IMAGE") return;
    const timer = window.setTimeout(next, 9000);
    return () => window.clearTimeout(timer);
  }, [current?.id, index, stories.length]);
  useEffect(() => {
    if (!current) return;
    const remaining = new Date(current.expiresAt).getTime() - Date.now();
    const timer = window.setTimeout(next, Math.max(0, remaining));
    return () => window.clearTimeout(timer);
  }, [current?.id, current?.expiresAt, index, stories.length]);

  async function react(emoji: string) {
    if (!current || busy) return;
    setBusy(true); setError("");
    try {
      if (current.myReaction === emoji) await api(`/api/stories/${current.id}/reaction`, { method: "DELETE" });
      else await api(`/api/stories/${current.id}/reaction`, { method: "PUT", body: JSON.stringify({ emoji }) });
      setStories((items) => items.map((story) => story.id === current.id ? { ...story, myReaction: story.myReaction === emoji ? null : emoji } : story));
    } catch (cause) { setError(message(cause, "Your reaction could not be saved.")); }
    finally { setBusy(false); }
  }

  async function reply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!current) return;
    const form = event.currentTarget;
    const body = String(new FormData(form).get("reply") ?? "").trim();
    if (!body || busy) return;
    setBusy(true); setError("");
    try { await api(`/api/stories/${current.id}/replies`, { method: "POST", body: JSON.stringify({ body }) }); form.reset(); setReplySent(true); }
    catch (cause) { setError(message(cause, "Your reply could not be sent.")); }
    finally { setBusy(false); }
  }

  async function showViewers() {
    if (!current) return;
    try {
      const result = await api<{ count: number; items: SocialUser[] }>(`/api/stories/${current.id}/views`);
      setViewers(result.items);
      setStories((items) => items.map((story) => story.id === current.id ? { ...story, viewCount: result.count } : story));
    }
    catch (cause) { setError(message(cause, "Viewer details are unavailable.")); }
  }

  async function deleteStory() {
    if (!current || !window.confirm("Delete this story?")) return;
    setBusy(true); setError("");
    try { await api(`/api/stories/${current.id}`, { method: "DELETE" }); next(); }
    catch (cause) { setError(message(cause, "This story could not be deleted.")); }
    finally { setBusy(false); }
  }

  if (!current) return null;
  const owner = current.author.id === viewerId;
  const stageClick = (event: MouseEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).closest("button, a, input, form, video, audio")) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    event.clientX < bounds.left + bounds.width / 2 ? previous() : next();
  };
  return <div className="story-viewer-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section ref={dialogRef} className="story-viewer" role="dialog" aria-modal="true" aria-label={`Story by ${current.author.displayName}`}>
      <header className="story-viewer-top"><div className="story-progress" aria-label={`${index + 1} of ${stories.length}`}>
        {stories.map((story, step) => <span key={story.id} className={`story-progress-segment ${step < index ? "story-progress-segment--done" : ""}`}><span className={step === index && current.media.kind === "IMAGE" ? "story-progress-fill story-progress-fill--timed" : step === index ? "story-progress-fill story-progress-fill--current" : "story-progress-fill"} /></span>)}
      </div><button ref={closeRef} className="story-close" onClick={onClose} aria-label="Close story viewer">×</button></header>
      <div className="story-stage" onClick={stageClick}>
        <button className="story-step story-step--previous" onClick={previous} disabled={index === 0} aria-label="Previous story">‹</button>
        <div className="story-media-frame">
          {mediaError ? <p className="story-media-error" role="status">This media reference is unavailable. No file upload or storage provider is configured.</p> : current.media.kind === "IMAGE" ? <img src={current.media.reference} alt={current.caption ? `Story image: ${current.caption}` : `Story by ${current.author.displayName}`} onError={() => setMediaError(true)} /> : current.media.kind === "VIDEO" ? <video src={current.media.reference} autoPlay controls playsInline aria-label={`Story video by ${current.author.displayName}`} onError={() => setMediaError(true)} /> : <div className="story-audio-card"><span aria-hidden="true">♫</span><audio src={current.media.reference} controls aria-label={`Story audio by ${current.author.displayName}`} onError={() => setMediaError(true)} /></div>}
        </div>
        <button className="story-step story-step--next" onClick={next} aria-label="Next story">›</button>
        <div className="story-author-line"><button className="story-author-button" onClick={() => onOpenProfile(current.author.username)}><SocialAvatar user={current.author} /><span><strong>{current.author.displayName}</strong><small>@{current.author.username}</small></span></button><time dateTime={current.createdAt}>{new Date(current.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</time></div>
        {current.caption && <p className="story-caption">{current.caption}</p>}
        <div className="story-viewer-controls">
          {owner && <button className="story-view-count" onClick={() => void showViewers()}>◉ {current.viewCount ?? 0} views</button>}
          {owner && <button className="story-delete" onClick={() => void deleteStory()} disabled={busy}>Delete story</button>}
          {!owner && current.allowReactions && <div className="story-reactions" aria-label="React to story">{REACTIONS.map((emoji) => <button className={current.myReaction === emoji ? "story-reaction story-reaction--active" : "story-reaction"} key={emoji} onClick={() => void react(emoji)} disabled={busy} aria-pressed={current.myReaction === emoji} aria-label={`React ${emoji}`}>{emoji}</button>)}</div>}
          {!owner && current.allowReplies && <form className="story-reply-form" onSubmit={reply}><label className="sr-only" htmlFor="story-reply">Reply to story</label><input id="story-reply" name="reply" maxLength={500} placeholder={replySent ? "Send another reply" : "Write a private reply"} /><button disabled={busy}>Send</button></form>}
          {replySent && <span className="story-success" role="status">Reply sent</span>}
        </div>
        {error && <p className="story-viewer-error" role="alert">{error}</p>}
        {viewers && <div className="story-viewers" aria-label="Story viewers"><strong>Viewed by</strong>{viewers.length ? viewers.map((user) => <button key={user.id} onClick={() => onOpenProfile(user.username)}><span>{avatarInitial(user)}</span>@{user.username}</button>) : <p>No views yet.</p>}</div>}
      </div>
    </section>
  </div>;
}
