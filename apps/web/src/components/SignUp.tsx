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
            <button type="button" onClick={() => void handleGoogleSignUp()}>Google</button>
            <button type="button">Apple</button>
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
