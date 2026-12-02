const samplePosts = [
  { initials: "AM", name: "Ari Morgan", handle: "arimakes", tone: "mint", time: "12 min ago", caption: "Found a little pocket of quiet between the rain and the afternoon. Keeping this feeling for later.", artwork: "A slower kind of Sunday", tag: "Small moments" },
  { initials: "JL", name: "Jules Lee", handle: "julesincolor", tone: "peach", time: "38 min ago", caption: "Today's tiny challenge: notice one thing you usually walk past. Mine was this window garden.", artwork: "Look closer", tag: "Daily notes" },
  { initials: "SK", name: "Sam Kaur", handle: "samandstories", tone: "lilac", time: "1 hr ago", caption: "A few pages, a warm drink, and nowhere else to be. What are you reading lately?", artwork: "Room to read", tag: "Currently into" },
];

export function PreviewHome() {
  return <div className="social-shell preview-shell">
    <header className="social-nav preview-nav">
      <a className="brand" href="/" aria-label="GenGram sign in"><img className="brand-mark" src="/gengram-mark.svg" alt="" />gen<span>gram</span></a>
      <nav className="preview-nav-links" aria-label="Preview navigation"><a className="nav-item nav-item--active" href="/preview">Home</a><a className="nav-item" href="/preview">Discover</a><a className="nav-item" href="/preview">Communities</a></nav>
      <a className="button button-primary" href="/">Sign in to GenGram</a>
    </header>
    <main className="social-main preview-main">
      <div className="preview-notice" role="note"><span className="preview-notice-mark" aria-hidden="true">i</span><div><strong>Read-only preview</strong><span>These are sample posts so you can explore the home page. You are not signed in, and nothing here is saved.</span></div><a href="/">Go to sign in</a></div>
      <div className="feed-layout preview-layout">
        <section className="feed-column" aria-labelledby="preview-title">
          <div className="section-heading"><div><p className="profile-kicker">A little closer</p><h1 id="preview-title">Your home</h1><p>Thoughtful updates from the people and ideas in your orbit.</p></div><a className="button button-secondary" href="/">Create a post</a></div>
          <div className="post-list">{samplePosts.map((post) => <article className="post-card preview-post" key={post.handle}>
            <header className="post-header"><div className="post-author preview-author"><span className={`social-avatar preview-avatar preview-avatar--${post.tone}`} aria-hidden="true">{post.initials}</span><span><strong>{post.name}</strong><small>@{post.handle} · {post.time}</small></span></div><span className="visibility-badge">Sample</span></header>
            <div className={`preview-art preview-art--${post.tone}`}><span>{post.artwork}</span><small>{post.tag}</small></div>
            <div className="post-body"><p className="post-caption"><strong>{post.handle}</strong> {post.caption}</p><div className="post-actions"><button className="post-action" type="button" disabled aria-label="Like sample post">♡ Like</button><button className="post-action" type="button" disabled>Comment</button><button className="post-action" type="button" disabled>Save</button></div><p className="preview-action-hint">Sign in to react, comment, or save posts.</p></div>
          </article>)}</div>
        </section>
        <aside className="feed-aside preview-aside"><div className="aside-card"><span className="aside-orbit" aria-hidden="true">g</span><p className="profile-kicker">Your space, your pace</p><h2>Good things happen when we share.</h2><p>Find familiar faces, trade ideas, and make a little room for each other.</p><a className="text-button" href="/">Join GenGram →</a></div><div className="aside-card preview-people"><p className="profile-kicker">A few people to meet</p>{samplePosts.map((post) => <div className="preview-person" key={post.handle}><span className={`social-avatar preview-avatar preview-avatar--${post.tone}`} aria-hidden="true">{post.initials}</span><span><strong>{post.name}</strong><small>@{post.handle}</small></span></div>)}</div><p className="aside-note">Sample content · GenGram home preview</p></aside>
      </div>
    </main>
    <footer className="profile-footer"><span>GenGram · A new social space</span><span><a href="/">Sign in</a> to see your own feed.</span></footer>
  </div>;
}
