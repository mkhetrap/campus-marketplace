import { useState } from "react";
import { Arrow } from "../components/Icons";
import { Banner } from "../components/Status";
import { authErrorMessage, createAccount, logOut, resendVerification, resetPassword, signIn, useAuth } from "../lib/auth";
import { SCHOOL_EMAIL } from "../lib/constants";

// Sign-in isn't one of the three core screens; it gates them so only verified
// Columbia and Barnard students can buy and sell.
export default function Login() {
  const { user, refreshVerification } = useAuth();
  if (user && !user.emailVerified) return <VerifyEmail email={user.email} onCheck={refreshVerification} />;
  if (user && !SCHOOL_EMAIL.test(user.email || "")) return <WrongDomain />;
  return <SignInForm />;
}

function SignInForm() {
  const [mode, setMode] = useState("signin"); // "signin" | "create"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setInfo("");
    if (!SCHOOL_EMAIL.test(email.trim())) {
      setEmailError("Please enter a valid @columbia.edu or @barnard.edu email.");
      return;
    }
    setEmailError("");
    setBusy(true);
    try {
      if (mode === "create") await createAccount(email, password);
      else await signIn(email, password);
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function forgot() {
    if (!SCHOOL_EMAIL.test(email.trim())) {
      setEmailError("Enter your school email first, then choose “Forgot password”.");
      return;
    }
    try {
      await resetPassword(email);
      setInfo(`We sent a password reset link to ${email.trim()}.`);
    } catch (err) {
      setError(authErrorMessage(err));
    }
  }

  return (
    <main className="login-page">
      <form className="login-card" onSubmit={submit} noValidate>
        <h1 className="login-title">Columbia Campus Marketplace</h1>
        <p className="muted center-text">Log in with your Columbia or Barnard email.</p>

        <div className="seg" role="tablist">
          <button type="button" role="tab" aria-selected={mode === "signin"} className={mode === "signin" ? "active" : ""} onClick={() => setMode("signin")}>
            Sign in
          </button>
          <button type="button" role="tab" aria-selected={mode === "create"} className={mode === "create" ? "active" : ""} onClick={() => setMode("create")}>
            Create account
          </button>
        </div>

        <div className={emailError ? "field invalid" : "field"}>
          <label htmlFor="email">University email</label>
          <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="uni1234@columbia.edu" />
          <p className="help">Use an @columbia.edu or @barnard.edu address.</p>
          {emailError && (
            <p className="login-error" role="alert">
              {emailError}
            </p>
          )}
        </div>
        <div className="field">
          <label htmlFor="password">{mode === "create" ? "Choose a password" : "Password"}</label>
          <input
            id="password"
            type="password"
            autoComplete={mode === "create" ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {mode === "create" && <p className="help">At least 6 characters. Don't reuse your UNI password.</p>}
        </div>

        <Banner>{error}</Banner>
        <Banner kind="success">{info}</Banner>

        <button className="btn btn-primary full" disabled={busy}>
          {busy ? "One moment…" : mode === "create" ? <>Create account <Arrow /></> : <>Continue <Arrow /></>}
        </button>
        {mode === "signin" && (
          <button type="button" className="link-btn center" onClick={forgot}>
            Forgot password?
          </button>
        )}
        {mode === "create" && <p className="help center">We'll email you a link to confirm you're a student.</p>}
      </form>
    </main>
  );
}

function VerifyEmail({ email, onCheck }) {
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function check() {
    setBusy(true);
    setError("");
    try {
      const ok = await onCheck();
      if (!ok) setError("We don't see the confirmation yet. Click the link in the email, then try again.");
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function resend() {
    setError("");
    try {
      await resendVerification();
      setMsg("Sent again. Check your inbox and spam folder.");
    } catch (e) {
      setError(authErrorMessage(e));
    }
  }

  return (
    <main className="login-page">
      <div className="login-card">
        <h1 className="login-title">Check your email</h1>
        <p>
          We sent a confirmation link to <strong>{email}</strong>. Click it to show you're a Columbia or Barnard student,
          then come back here.
        </p>
        <Banner>{error}</Banner>
        <Banner kind="success">{msg}</Banner>
        <button className="btn btn-primary full" onClick={check} disabled={busy}>
          {busy ? "Checking…" : "I've confirmed my email"}
        </button>
        <div className="button-row center">
          <button className="link-btn" onClick={resend}>
            Resend email
          </button>
          <button className="link-btn" onClick={logOut}>
            Use a different email
          </button>
        </div>
      </div>
    </main>
  );
}

function WrongDomain() {
  return (
    <main className="login-page">
      <div className="login-card">
        <h1 className="login-title">Students only</h1>
        <p>Campus Marketplace is only open to @columbia.edu and @barnard.edu accounts.</p>
        <button className="btn btn-primary full" onClick={logOut}>
          Sign in with a school email
        </button>
      </div>
    </main>
  );
}
