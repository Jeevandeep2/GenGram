import { useEffect, useState, type FormEvent } from "react";
import { api, formatTime, message, type Comment, type CursorPage, type Post } from "./client";
import { SocialAvatar } from "./SocialAvatar";

export function PostCard({ post, viewerId, onOpenPost, onOpenProfile, onDeleted }: {
  post: Post; viewerId: string; onOpenPost: (id: string) => void; onOpenProfile: (username: string) => void; onDeleted: () => void;
}) {
  const [current, setCurrent] = useState(post);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentCursor, setCommentCursor] = useState<string | null>(null);
  const [commentBusy, setCommentBusy] = useState(false);
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [mediaFailed, setMediaFailed] = useState<Record<string, boolean>>({});
  const [deleted, setDeleted] = useState(false);

  useEffect(() => setCurrent(post), [post]);

  async function toggleLike() {
    setBusy(true); setError("");
    try {
      await api(`/api/posts/${current.id}/reaction`, { method: current.isLiked ? "DELETE" : "PUT" });
      setCurrent((item) => ({ ...item, isLiked: !item.isLiked, reactionCount: Math.max(0, item.reactionCount + (item.isLiked ? -1 : 1)) }));
    } catch (cause) { setError(message(cause, "Could not update reaction.")); }
    finally { setBusy(false); }
  }

  async function toggleSave() {
    setBusy(true); setError("");
    try {
      await api(`/api/posts/${current.id}/save`, { method: current.isSaved ? "DELETE" : "PUT" });
      setCurrent((item) => ({ ...item, isSaved: !item.isSaved }));
    } catch (cause) { setError(message(cause, "Could not update saved posts.")); }
    finally { setBusy(false); }
  }

  async function loadComments(cursor?: string | null) {
    setCommentBusy(true); setError("");
    try {
      const query = new URLSearchParams({ limit: "10" });
      if (cursor) query.set("cursor", cursor);
      const result = await api<CursorPage<Comment>>(`/api/posts/${current.id}/comments?${query}`);
      setComments((existing) => cursor ? [...existing, ...result.items] : result.items);
      setCommentCursor(result.nextCursor);
      setCommentsOpen(true);
    } catch (cause) { setError(message(cause, "Could not load comments.")); }
    finally { setCommentBusy(false); }
  }

  async function submitComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = new FormData(form).get("comment");
    if (typeof body !== "string" || !body.trim()) return;
    setCommentBusy(true); setError("");
    try {
      const result = await api<{ comment: Comment }>(`/api/posts/${current.id}/comments`, {
        method: "POST", body: JSON.stringify({ body, parentId: replyTo?.id ?? null }),
      });
      setComments((items) => [result.comment, ...items]);
      setCurrent((item) => ({ ...item, commentCount: item.commentCount + 1 }));
      setReplyTo(null);
      form.reset();
      setCommentsOpen(true);
    } catch (cause) { setError(message(cause, "Could not add your comment.")); }
    finally { setCommentBusy(false); }
  }

  async function saveCaption(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const caption = String(data.get("caption") ?? "");
    setBusy(true); setError("");
    try {
      const result = await api<{ post: Post }>(`/api/posts/${current.id}`, { method: "PATCH", body: JSON.stringify({ caption }) });
      setCurrent(result.post); setEditOpen(false);
    } catch (cause) { setError(message(cause, "Could not edit this post.")); }
    finally { setBusy(false); }
  }

  async function deletePost() {
    if (!window.confirm("Delete this post? This also removes its comments and reactions.")) return;
    setDeleteBusy(true); setError("");
    try { await api(`/api/posts/${current.id}`, { method: "DELETE" }); setDeleted(true); onDeleted(); }
    catch (cause) { setError(message(cause, "Could not delete this post.")); setDeleteBusy(false); }
  }

  if (deleted) return null;
  const isOwner = current.author.id === viewerId;
  return <article className="post-card">
    <header className="post-header">
      <button className="post-author" onClick={() => onOpenProfile(current.author.username)}>
        <SocialAvatar user={current.author} />
        <span><strong>{current.author.displayName}</strong><small>@{current.author.username} · {formatTime(current.createdAt)}</small></span>
      </button>
      <span className="visibility-badge">{current.visibility === "PUBLIC" ? "Public" : current.visibility === "FOLLOWERS" ? "Followers" : "Only you"}</span>
    </header>
    {current.media.length > 0 && <div className={`post-media post-media--${current.media[0]!.kind.toLowerCase()}`}>
      {current.media.map((media) => media.kind === "IMAGE" ? (
        mediaFailed[media.mediaPath]
          ? <div className="media-placeholder" key={media.mediaPath}>Media storage is not connected yet</div>
          : <img key={media.mediaPath} src={media.mediaPath} alt={media.altText ?? "Post media"} onError={() => setMediaFailed((state) => ({ ...state, [media.mediaPath]: true }))} />
      ) : <video key={media.mediaPath} src={media.mediaPath} controls aria-label={media.altText ?? "Post video"} onError={() => setMediaFailed((state) => ({ ...state, [media.mediaPath]: true }))} />)}
    </div>}
    <div className="post-body">
      {!editOpen ? <p className="post-caption"><button onClick={() => onOpenProfile(current.author.username)}>{current.author.username}</button> {current.caption}</p> : (
        <form className="caption-edit-form" onSubmit={saveCaption}><label htmlFor={`caption-${current.id}`}>Edit caption</label><textarea id={`caption-${current.id}`} name="caption" defaultValue={current.caption} maxLength={2200} required /><div><button type="button" className="button button-quiet" onClick={() => setEditOpen(false)}>Cancel</button><button className="button button-primary" disabled={busy}>{busy ? "Saving…" : "Save caption"}</button></div></form>
      )}
      <div className="post-actions">
        <button className={`post-action ${current.isLiked ? "is-active" : ""}`} onClick={toggleLike} disabled={busy} aria-pressed={current.isLiked}><span aria-hidden="true">{current.isLiked ? "♥" : "♡"}</span> {current.reactionCount} <span className="action-label">Like</span></button>
        <button className="post-action" onClick={() => commentsOpen ? setCommentsOpen(false) : void loadComments(null)} disabled={commentBusy}><span aria-hidden="true">◌</span> {current.commentCount} <span className="action-label">Comment</span></button>
        <button className={`post-action ${current.isSaved ? "is-active" : ""}`} onClick={toggleSave} disabled={busy} aria-pressed={current.isSaved}><span aria-hidden="true">{current.isSaved ? "◆" : "◇"}</span><span className="action-label">{current.isSaved ? "Saved" : "Save"}</span></button>
        <button className="post-action post-open-action" onClick={() => onOpenPost(current.id)}>Open</button>
        {isOwner && <button className="post-action" onClick={() => setEditOpen((value) => !value)}>Edit</button>}
        {isOwner && <button className="post-action post-delete-action" onClick={deletePost} disabled={deleteBusy}>{deleteBusy ? "Deleting…" : "Delete"}</button>}
      </div>
      {error && <p className="inline-error" role="alert">{error}</p>}
      {commentsOpen && <section className="post-comments" aria-label="Comments">
        <form className="comment-form" onSubmit={submitComment}>
          {replyTo && <div className="replying-to">Replying to @{replyTo.author.username}<button type="button" onClick={() => setReplyTo(null)}>Cancel reply</button></div>}
          <label className="sr-only" htmlFor={`comment-${current.id}`}>Write a comment</label><input id={`comment-${current.id}`} name="comment" maxLength={1000} placeholder="Add a thoughtful comment…" />
          <button className="text-button" disabled={commentBusy}>{commentBusy ? "Sending…" : "Send"}</button>
        </form>
        {comments.map((comment) => <div className={`comment-row ${comment.parentId ? "comment-row--reply" : ""}`} key={comment.id}>
          <SocialAvatar user={comment.author} />
          <p><strong>@{comment.author.username}</strong> {comment.body}{comment.parentId && <small className="reply-label"> reply</small>}</p>
          <button className="comment-reply" onClick={() => setReplyTo(comment)}>Reply</button>
        </div>)}
        {commentCursor && <button className="load-comments" onClick={() => void loadComments(commentCursor)} disabled={commentBusy}>{commentBusy ? "Loading…" : "Load older comments"}</button>}
        {comments.length === 0 && !commentBusy && <p className="comments-empty">No comments yet. Start a kind conversation.</p>}
      </section>}
    </div>
  </article>;
}
