import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";

type User = { id: string; username: string; email: string; createdAt: string };
type Profile = {
  username: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  website: string | null;
  location: string | null;
  createdAt: string;
  updatedAt: string;
};
type ApiError = { error?: { message?: string; fields?: Record<string, string> } };
type Screen = "loading" | "login" | "register" | "profile" | "edit" | "public-profile" | "not-found";

function messageFrom(error: ApiError, fallback: string) {
  return error.error?.message ?? fallback;
}

function websiteHost(website: string): string {
  try { return new URL(website).hostname; } catch { return website; }
}

function Avatar({ profile, size = "large" }: { profile: Profile; size?: "large" | "small" }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={`profile-avatar profile-avatar--${size}`} aria-label={`${profile.displayName} avatar`}>
      {profile.avatarUrl && !failed && <img src={profile.avatarUrl} alt="" onError={() => setFailed(true)} />}
      {(!profile.avatarUrl || failed) && <span aria-hidden="true">{profile.displayName.trim().charAt(0).toUpperCase() || "G"}</span>}
    </div>
  );
}

export default function App() {
  const [screen, setScreen] = useState<Screen>("loading");
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const showLocation = useCallback(async (path: string) => {
    setError("");
    const publicMatch = path.match(/^\/users\/([^/]+)\/?$/);
    if (publicMatch) {
      try {
        const response = await fetch(`/api/users/${encodeURIComponent(decodeURIComponent(publicMatch[1]!))}`);
        if (!response.ok) {
          setProfile(null);
          setScreen("not-found");
          return;
        }
        const result = (await response.json()) as { profile: Profile };
        setProfile(result.profile);
        setScreen("public-profile");
      } catch {
        setError("We could not load this profile. Check your connection and try again.");
        setScreen("not-found");
      }
      return;
    }

    try {
      const response = await fetch("/api/auth/me", { credentials: "same-origin" });
      if (!response.ok) {
        setUser(null);
        setProfile(null);
        setScreen("login");
        return;
      }
      const result = (await response.json()) as { user: User };
      setUser(result.user);
      const profileResponse = await fetch("/api/me/profile", { credentials: "same-origin" });
      if (!profileResponse.ok) throw new Error("We could not load your profile.");
      const profileResult = (await profileResponse.json()) as { profile: Profile };
      setProfile(profileResult.profile);
      setScreen(path === "/profile/edit" ? "edit" : "profile");
    } catch {
      setError("GenGram could not load your account. Check that the API and database are running.");
      setScreen("login");
    }
  }, []);

  useEffect(() => {
    void showLocation(window.location.pathname);
    const onPopState = () => void showLocation(window.location.pathname);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [showLocation]);

  function navigate(path: string, nextScreen: Screen) {
    window.history.pushState({}, "", path);
    setScreen(nextScreen);
    setError("");
    setFieldErrors({});
  }

  function switchAuthScreen(next: "login" | "register") {
    setScreen(next);
    setError("");
    setFieldErrors({});
  }

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setFieldErrors({});
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    const endpoint = screen === "register" ? "/api/auth/register" : "/api/auth/login";
    const payload = screen === "register"
      ? { username: data.username, email: data.email, password: data.password }
      : { login: data.login, password: data.password };

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = (await response.json().catch(() => ({}))) as { user?: User } & ApiError;
      if (!response.ok) {
        setError(messageFrom(result, "We could not complete that request. Try again."));
        setFieldErrors(result.error?.fields ?? {});
        return;
      }
      if (!result.user) throw new Error("The server returned an incomplete account response.");
      setUser(result.user);
      const profileResponse = await fetch("/api/me/profile", { credentials: "same-origin" });
      if (!profileResponse.ok) throw new Error("Your profile could not be loaded.");
      const profileResult = (await profileResponse.json()) as { profile: Profile };
      setProfile(profileResult.profile);
      navigate("/", "profile");
    } catch {
      setError("GenGram could not connect. Check your connection and database, then try again.");
    } finally {
      setBusy(false);
    }
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setFieldErrors({});
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    const payload = {
      username: data.username,
      displayName: data.displayName,
      bio: data.bio,
      avatarUrl: data.avatarUrl,
      website: data.website,
      location: data.location,
    };
    try {
      const response = await fetch("/api/me/profile", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = (await response.json().catch(() => ({}))) as { profile?: Profile } & ApiError;
      if (!response.ok) {
        setError(messageFrom(result, "We could not save your profile."));
        setFieldErrors(result.error?.fields ?? {});
        return;
      }
      if (!result.profile) throw new Error("The server returned an incomplete profile.");
      setProfile(result.profile);
      if (user) setUser({ ...user, username: result.profile.username });
      navigate("/", "profile");
    } catch {
      setError("We could not save your changes. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
      if (!response.ok) throw new Error("Sign out failed.");
      setUser(null);
      setProfile(null);
      navigate("/", "login");
    } catch {
      setError("We could not sign you out. Please retry.");
    } finally {
      setBusy(false);
    }
  }

  if (screen === "loading") {
    return <main className="auth-page" aria-busy="true"><div className="loading-card" role="status"><span className="spinner" />Loading your GenGram space…</div></main>;
  }

  if (screen === "profile" || screen === "public-profile" || screen === "edit" || screen === "not-found") {
    const ownProfile = screen === "profile" || screen === "edit";
    return (
      <div className="profile-app">
        <header className="profile-topbar">
          <a className="brand" href="/" onClick={(event) => { event.preventDefault(); navigate("/", user ? "profile" : "login"); }}>gen<span>gram</span></a>
          <div className="topbar-actions">
            {screen === "public-profile" && user && <button className="button button-quiet" onClick={() => navigate("/", "profile")}>My profile</button>}
            {user && <button className="button button-quiet" onClick={logout} disabled={busy}>{busy ? "Signing out…" : "Sign out"}</button>}
          </div>
        </header>
        <main className="profile-main">
          {screen === "edit" && profile ? (
            <section className="edit-card" aria-labelledby="edit-title">
              <button className="back-link" onClick={() => navigate("/", "profile")}>← <span>Back to profile</span></button>
              <p className="profile-kicker">Make it yours</p>
              <h1 id="edit-title">Edit your profile</h1>
              <p className="edit-intro">A few details help people recognize and find you.</p>
              <form className="profile-form" onSubmit={saveProfile} noValidate>
                <div className="avatar-edit-row"><Avatar profile={profile} size="small" /><div><strong>Profile photo</strong><p>Paste a secure image URL. File uploads will be added with managed media storage.</p></div></div>
                <ProfileField id="avatarUrl" label="Avatar image URL" error={fieldErrors.avatarUrl}>
                  <input id="avatarUrl" name="avatarUrl" type="url" defaultValue={profile.avatarUrl ?? ""} placeholder="https://…" aria-invalid={Boolean(fieldErrors.avatarUrl)} />
                </ProfileField>
                <div className="form-grid">
                  <ProfileField id="username" label="Username" error={fieldErrors.username} hint="3–24 letters, numbers, or underscores.">
                    <input id="username" name="username" defaultValue={profile.username} autoComplete="username" required maxLength={24} aria-invalid={Boolean(fieldErrors.username)} />
                  </ProfileField>
                  <ProfileField id="displayName" label="Display name" error={fieldErrors.displayName}>
                    <input id="displayName" name="displayName" defaultValue={profile.displayName} required maxLength={80} aria-invalid={Boolean(fieldErrors.displayName)} />
                  </ProfileField>
                </div>
                <ProfileField id="bio" label="Bio" error={fieldErrors.bio} hint="Up to 280 characters.">
                  <textarea id="bio" name="bio" defaultValue={profile.bio ?? ""} rows={4} maxLength={280} aria-invalid={Boolean(fieldErrors.bio)} />
                </ProfileField>
                <div className="form-grid">
                  <ProfileField id="website" label="Website" error={fieldErrors.website}>
                    <input id="website" name="website" type="url" defaultValue={profile.website ?? ""} placeholder="https://example.com" aria-invalid={Boolean(fieldErrors.website)} />
                  </ProfileField>
                  <ProfileField id="location" label="Location" error={fieldErrors.location}>
                    <input id="location" name="location" defaultValue={profile.location ?? ""} maxLength={100} placeholder="City or region" aria-invalid={Boolean(fieldErrors.location)} />
                  </ProfileField>
                </div>
                {error && <p className="form-alert" role="alert">{error}</p>}
                <div className="edit-actions"><button type="button" className="button button-quiet" onClick={() => navigate("/", "profile")}>Cancel</button><button className="button button-primary" type="submit" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button></div>
              </form>
            </section>
          ) : screen === "not-found" ? (
            <section className="empty-profile" role="status"><div className="empty-mark">?</div><h1>Profile not found</h1><p>{error || "This profile may have moved, or the username may be incorrect."}</p><button className="button button-primary" onClick={() => navigate("/", user ? "profile" : "login")}>Back to GenGram</button></section>
          ) : profile ? (
            <>
              <div className="profile-breadcrumb"><span>PEOPLE</span><span className="breadcrumb-dot">·</span><span>{ownProfile ? "YOUR SPACE" : "PROFILE"}</span></div>
              <section className="profile-card" aria-labelledby="profile-name">
                <div className="profile-hero">
                  <Avatar profile={profile} />
                  <div className="profile-headings"><p className="profile-kicker">{ownProfile ? "Your GenGram identity" : "A GenGram member"}</p><h1 id="profile-name">{profile.displayName}</h1><p className="profile-handle">@{profile.username}</p></div>
                  {ownProfile && <button className="button button-secondary edit-profile-button" onClick={() => navigate("/profile/edit", "edit")}>Edit profile <span aria-hidden="true">↗</span></button>}
                </div>
                <div className="profile-details">
                  {profile.bio ? <p className="profile-bio">{profile.bio}</p> : <p className="profile-muted">{ownProfile ? "Add a short bio so people can get to know you." : "No bio added yet."}</p>}
                  <div className="profile-meta">
                    {profile.location && <span><span className="meta-icon" aria-hidden="true">⌖</span>{profile.location}</span>}
                    {profile.website && <a href={profile.website} target="_blank" rel="noreferrer"><span className="meta-icon" aria-hidden="true">↗</span>{websiteHost(profile.website)}</a>}
                  </div>
                  {ownProfile && <a className="public-profile-link" href={`/users/${encodeURIComponent(profile.username)}`} onClick={(event) => { event.preventDefault(); navigate(`/users/${encodeURIComponent(profile.username)}`, "public-profile"); }}>View your public profile <span aria-hidden="true">→</span></a>}
                </div>
              </section>
              <section className="profile-content-empty"><div className="content-empty-icon" aria-hidden="true">✳</div><h2>{ownProfile ? "Your profile is taking shape" : "A fresh start"}</h2><p>{ownProfile ? "Your profile details are ready. Posts and other social features will be added in a later phase." : "There is no content to show here yet."}</p></section>
            </>
          ) : <div className="loading-card" role="status"><span className="spinner" />Loading profile…</div>}
        </main>
        <footer className="profile-footer"><span>GenGram · A new social space</span><span>Make it yours, at your pace.</span></footer>
      </div>
    );
  }

  return (
    <main className="auth-page">
      <div className="auth-layout">
        <section className="brand-panel" aria-label="About GenGram">
          <a className="brand" href="/" aria-label="GenGram home">gen<span>gram</span></a>
          <div className="brand-message"><span className="brand-kicker">A little more together</span><h1>Make room for the things you share.</h1><p>A fresh space for your people, your ideas, and whatever comes next.</p></div>
          <div className="orbit-art" aria-hidden="true"><span className="orbit orbit-one" /><span className="orbit orbit-two" /><span className="orbit-core">g</span><span className="orbit-dot dot-one" /><span className="orbit-dot dot-two" /><span className="orbit-dot dot-three" /></div>
          <p className="brand-caption">Small moments have a place here.</p>
        </section>
        <section className="auth-panel" aria-labelledby="form-title">
          <div className="form-card">
            <div className="mobile-brand"><a className="brand" href="/">gen<span>gram</span></a></div>
            <p className="form-kicker">{screen === "register" ? "Start with a hello" : "Good to see you"}</p>
            <h2 id="form-title">{screen === "register" ? "Create your account" : "Welcome back"}</h2>
            <p className="form-description">{screen === "register" ? "Make a home for your people and ideas." : "Sign in to pick up where you left off."}</p>
            {error && <p className="form-alert" role="alert">{error}</p>}
            <form className="auth-form" onSubmit={submitAuth} noValidate>
              {screen === "register" ? <>
                <label htmlFor="username">Username</label><input id="username" name="username" type="text" autoComplete="username" placeholder="e.g. sunnyday" required minLength={3} maxLength={24} aria-invalid={Boolean(fieldErrors.username)} aria-describedby={fieldErrors.username ? "username-error" : undefined} />{fieldErrors.username && <span className="field-error" id="username-error">{fieldErrors.username}</span>}
                <label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required maxLength={254} aria-invalid={Boolean(fieldErrors.email)} aria-describedby={fieldErrors.email ? "email-error" : undefined} />{fieldErrors.email && <span className="field-error" id="email-error">{fieldErrors.email}</span>}
              </> : <>
                <label htmlFor="login">Username or email</label><input id="login" name="login" type="text" autoComplete="username" placeholder="Your username or email" required aria-invalid={Boolean(fieldErrors.login)} aria-describedby={fieldErrors.login ? "login-error" : undefined} />{fieldErrors.login && <span className="field-error" id="login-error">{fieldErrors.login}</span>}
              </>}
              <label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete={screen === "register" ? "new-password" : "current-password"} placeholder={screen === "register" ? "At least 12 characters" : "Your password"} required minLength={screen === "register" ? 12 : 1} maxLength={128} aria-invalid={Boolean(fieldErrors.password)} aria-describedby={fieldErrors.password ? "password-error" : undefined} />{fieldErrors.password && <span className="field-error" id="password-error">{fieldErrors.password}</span>}
              <button className="button button-primary full-width" type="submit" disabled={busy}>{busy ? "Please wait…" : screen === "register" ? "Create account" : "Sign in"}{!busy && <span aria-hidden="true">↗</span>}</button>
            </form>
            <p className="switch-prompt">{screen === "register" ? "Already have an account?" : "New to GenGram?"}{" "}<button className="text-button" onClick={() => switchAuthScreen(screen === "register" ? "login" : "register")}>{screen === "register" ? "Sign in" : "Create an account"}</button></p>
            <p className="terms-note">By continuing, you agree to use GenGram thoughtfully and respectfully.</p>
          </div>
        </section>
      </div>
      <footer className="auth-footer"><span>GenGram · A new social space</span><span>Built for people, one step at a time.</span></footer>
    </main>
  );
}

function ProfileField({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: ReactNode }) {
  return <div className="profile-field"><label htmlFor={id}>{label}</label>{children}{hint && <small>{hint}</small>}{error && <span className="field-error">{error}</span>}</div>;
}
