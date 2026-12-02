import { useEffect, useState, type FormEvent } from "react";
import { api, message, type ApiFailure, type SocialUser } from "./social/client";
import { SocialWorkspace } from "./social/SocialWorkspace";
import { PreviewHome } from "./social/PreviewHome";

type Viewer = { id: string; username: string; email: string; createdAt: string };
type AuthMode = "login" | "register";

export default function App() {
  const [authState, setAuthState] = useState<"loading" | "signed-in" | "signed-out">("loading");
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [googleSignInEnabled, setGoogleSignInEnabled] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [publicProfilePath] = useState(() => /^\/users\/[^/]+/.test(window.location.pathname));

  useEffect(() => {
    if (window.location.pathname === "/preview") {
      setAuthState("signed-out");
      return;
    }
    const controller = new AbortController();
    fetch("/api/auth/me", { credentials: "same-origin", signal: controller.signal })
      .then(async (response) => {
        if (response.status === 401) { setAuthState("signed-out"); return; }
        if (!response.ok) throw new Error("The session could not be checked.");
        const result = await response.json() as { user: Viewer };
        setViewer(result.user);
        setAuthState("signed-in");
      })
      .catch((cause: unknown) => {
        if (cause instanceof Error && cause.name === "AbortError") return;
        setError("GenGram could not connect. Check that the API and database are running.");
        setAuthState("signed-out");
      });
    return () => controller.abort();
  }, []);

  if (window.location.pathname === "/preview") return <PreviewHome />;

  useEffect(() => {
    const authError = new URLSearchParams(window.location.search).get("auth_error");
    const messages: Record<string, string> = {
      google_not_configured: "Google sign-in is not configured yet. Use your GenGram email and password, or configure a Google OAuth web client.",
      google_cancelled: "Google sign-in was cancelled.",
      google_email_exists: "That email already has a GenGram account. Sign in with its current method.",
      google_failed: "Google sign-in could not be completed. Please try again.",
    };
    if (authError) {
      setError(messages[authError] ?? messages.google_failed!);
      window.history.replaceState({}, "", `${window.location.pathname}${window.location.hash}`);
    }

    const controller = new AbortController();
    api<{ google: boolean }>("/api/auth/providers", { signal: controller.signal })
      .then((providers) => setGoogleSignInEnabled(providers.google))
      .catch(() => setGoogleSignInEnabled(false));
    return () => controller.abort();
  }, []);

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setFields({});
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    const endpoint = authMode === "register" ? "/api/auth/register" : "/api/auth/login";
    const payload = authMode === "register"
      ? { username: data.username, email: data.email, password: data.password }
      : { login: data.login, password: data.password };
    try {
      const result = await api<{ user: Viewer }>(endpoint, { method: "POST", body: JSON.stringify(payload) });
      setViewer(result.user); setAuthState("signed-in");
    } catch (cause) {
      setError(message(cause, "We could not complete that request. Try again."));
      setFields((cause as ApiFailure).fields ?? {});
    } finally { setBusy(false); }
  }

  async function logout() {
    setBusy(true); setError("");
    try {
      await api("/api/auth/logout", { method: "POST" });
      setViewer(null); setAuthState("signed-out"); setAuthMode("login");
      window.history.pushState({}, "", "/");
    } catch (cause) { setError(message(cause, "We could not sign you out. Please retry.")); }
    finally { setBusy(false); }
  }

  if (authState === "loading") return <main className="auth-page" aria-busy="true"><div className="loading-card" role="status"><span className="spinner" />Checking your sign-in…</div></main>;

  if (authState === "signed-in" || publicProfilePath) {
    return <SocialWorkspace viewer={viewer} onLogout={logout} onLogin={() => { setAuthMode("login"); setError(""); setAuthState("signed-out"); }} authError={error} isSigningOut={busy} />;
  }

  return <main className="auth-page">
    <div className="auth-layout">
      <section className="brand-panel" aria-label="About GenGram">
        <a className="brand" href="/"><img className="brand-mark" src="/gengram-mark.svg" alt="" />gen<span>gram</span></a>
        <div className="brand-message"><span className="brand-kicker">A little more together</span><h1>Make room for the things you share.</h1><p>A fresh space for your people, your ideas, and whatever comes next.</p></div>
        <div className="orbit-art" aria-hidden="true"><span className="orbit orbit-one" /><span className="orbit orbit-two" /><span className="orbit-core">g</span><span className="orbit-dot dot-one" /><span className="orbit-dot dot-two" /><span className="orbit-dot dot-three" /></div>
        <p className="brand-caption">Small moments have a place here.</p>
      </section>
      <section className="auth-panel" aria-labelledby="auth-title">
        <div className="form-card">
          <div className="mobile-brand"><a className="brand" href="/"><img className="brand-mark" src="/gengram-mark.svg" alt="" />gen<span>gram</span></a></div>
          <p className="form-kicker">{authMode === "register" ? "Start with a hello" : "Good to see you"}</p>
          <h2 id="auth-title">{authMode === "register" ? "Create your account" : "Welcome back"}</h2>
          <p className="form-description">{authMode === "register" ? "Make a home for your people and ideas." : "Sign in to pick up where you left off."}</p>
          {error && <p className="form-alert" role="alert">{error}</p>}
          <form className="auth-form" onSubmit={submitAuth} noValidate>
            {authMode === "register" ? <>
              <label htmlFor="username">Username</label><input id="username" name="username" autoComplete="username" placeholder="e.g. sunnyday" required minLength={3} maxLength={24} aria-invalid={Boolean(fields.username)} />{fields.username && <span className="field-error">{fields.username}</span>}
              <label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required maxLength={254} aria-invalid={Boolean(fields.email)} />{fields.email && <span className="field-error">{fields.email}</span>}
            </> : <>
              <label htmlFor="login">Username or email</label><input id="login" name="login" autoComplete="username" placeholder="Your username or email" required aria-invalid={Boolean(fields.login)} />{fields.login && <span className="field-error">{fields.login}</span>}
            </>}
            <label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete={authMode === "register" ? "new-password" : "current-password"} placeholder={authMode === "register" ? "At least 12 characters" : "Your password"} required minLength={authMode === "register" ? 12 : 1} maxLength={128} aria-invalid={Boolean(fields.password)} />{fields.password && <span className="field-error">{fields.password}</span>}
            <button className="button button-primary full-width" type="submit" disabled={busy}>{busy ? "Please wait…" : authMode === "register" ? "Create account" : "Sign in"}{!busy && <span aria-hidden="true">↗</span>}</button>
          </form>
          <div className="auth-divider" aria-hidden="true"><span>or</span></div>
          <button className="button button-google full-width" type="button" disabled={!googleSignInEnabled} onClick={() => { window.location.assign("/api/auth/google"); }}>
            {googleSignInEnabled ? "Continue with Google" : "Google sign-in setup required"}
          </button>
          {!googleSignInEnabled && <p className="google-setup-note">Add a Google OAuth web client to local environment settings to enable this option.</p>}
          <p className="switch-prompt">{authMode === "register" ? "Already have an account?" : "New to GenGram?"}{" "}<button className="text-button" onClick={() => { setAuthMode(authMode === "register" ? "login" : "register"); setError(""); setFields({}); }}>{authMode === "register" ? "Sign in" : "Create an account"}</button></p>
          <p className="preview-prompt"><a href="/preview">Explore the home preview</a><span>Read-only sample content; no sign-in required.</span></p>
          <p className="terms-note">By continuing, you agree to use GenGram thoughtfully and respectfully.</p>
        </div>
      </section>
    </div>
    <footer className="auth-footer"><span>GenGram · A new social space</span><span>Built for people, one step at a time.</span></footer>
  </main>;
}
