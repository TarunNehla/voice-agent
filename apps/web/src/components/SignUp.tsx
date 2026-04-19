import { FormEvent, useState } from "react";
import { signIn, signUp } from "../lib/auth-client";

type Props = {
  onSwitchToSignIn: () => void;
};

export function SignUp({ onSwitchToSignIn }: Props) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      const result = await signUp.email({
        name,
        email,
        password,
        callbackURL: window.location.origin,
      });

      if (result.error) {
        setError(result.error.message ?? "Could not sign up.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign up.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleGoogleSignUp() {
    setError(null);
    await signIn.social({
      provider: "google",
      callbackURL: window.location.origin,
    });
  }

  return (
    <main className="auth-shell">
      <div className="auth-container animate-appear">
        <div className="auth-left">
          <div className="nav-brand" style={{ marginBottom: "2.25rem" }}>
            <div className="nav-logo-box">
              <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
                <rect x="4" y="1.5" width="8" height="10" rx="4" fill="var(--primary-brand)"/>
                <path d="M1.5 9a6.5 6.5 0 0013 0" stroke="var(--primary-brand)" strokeWidth="1.4" strokeLinecap="round"/>
                <line x1="8" y1="15.5" x2="8" y2="12.5" stroke="var(--primary-brand)" strokeWidth="1.4" strokeLinecap="round"/>
                <line x1="5.5" y1="15.5" x2="10.5" y2="15.5" stroke="var(--primary-brand)" strokeWidth="1.4" strokeLinecap="round"/>
              </svg>
            </div>
            <span>Artio</span>
          </div>
          <h1>Practice real conversations.<br />Get better, faster.</h1>
          <p>AI voice coaches. Real-time feedback on every word.</p>
          <div className="auth-stats">
            <div><p>12K+</p><p>sessions</p></div>
            <div><p>94%</p><p>improved</p></div>
            <div><p>4.9★</p><p>rating</p></div>
          </div>
        </div>
        <div className="auth-right">
          <h2>Create account</h2>
          <p className="auth-switch">Already have an account? <span onClick={onSwitchToSignIn}>Sign in instead</span></p>
          
          <div className="social-btns">
            <button type="button" onClick={() => void handleGoogleSignUp()}>
              <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3L37.6 9A19.9 19.9 0 0 0 24 4C13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.2-.1-2.3-.4-3.5z"/>
                <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 18.9 12 24 12c3.1 0 5.8 1.2 7.9 3L37.6 9A19.9 19.9 0 0 0 24 4C16.3 4 9.6 8.3 6.3 14.7z"/>
                <path fill="#4CAF50" d="M24 44c5.1 0 9.8-2 13.3-5.2l-6.2-5.2c-2 1.4-4.4 2.2-7.1 2.2-5.1 0-9.6-3.3-11.2-7.9l-6.5 5C9.4 39.6 16.1 44 24 44z"/>
                <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4.1 5.5l6.2 5.2C41.1 35.9 44 30.4 44 24c0-1.2-.1-2.3-.4-3.5z"/>
              </svg>
              Google
            </button>
            <button type="button">
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
                <path d="M16.37 12.55c-.03-2.93 2.39-4.33 2.5-4.4-1.36-1.99-3.48-2.26-4.24-2.29-1.8-.18-3.52 1.06-4.44 1.06-.93 0-2.33-1.04-3.84-1.01-1.97.03-3.8 1.15-4.81 2.9-2.06 3.56-.53 8.83 1.48 11.72 1 1.42 2.18 3 3.69 2.95 1.48-.06 2.04-.95 3.84-.95 1.79 0 2.3.95 3.86.92 1.6-.03 2.6-1.44 3.57-2.87 1.13-1.65 1.59-3.26 1.62-3.34-.04-.02-3.1-1.19-3.13-4.72zM13.63 3.9c.81-.99 1.36-2.36 1.21-3.73-1.17.05-2.59.78-3.43 1.76-.75.87-1.41 2.27-1.23 3.6 1.31.1 2.64-.66 3.45-1.63z"/>
              </svg>
              Apple
            </button>
          </div>
          <div className="divider">
            <div /><span>or</span><div />
          </div>

          <form className="auth-form" onSubmit={(event) => void handleSubmit(event)}>
            <input
              type="text"
              placeholder="Full name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />
            <input
              type="email"
              placeholder="Email address"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              minLength={8}
            />
            {error ? <p className="form-error">{error}</p> : null}
            <button type="submit" className="btn-primary" disabled={isSubmitting}>
              {isSubmitting ? "Creating..." : "Sign up"}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
