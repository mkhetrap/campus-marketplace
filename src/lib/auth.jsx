import { createContext, useContext, useEffect, useState } from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { auth } from "./firebase";
import { SCHOOL_EMAIL } from "./constants";
import { TEAM_EMAILS } from "../firebaseConfig";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = still checking
  const [, setTick] = useState(0);

  useEffect(() => onAuthStateChanged(auth, (u) => setUser(u ?? null)), []);

  // After someone clicks the link in their inbox, reload the account and refresh
  // the ID token so Firestore rules see email_verified = true.
  async function refreshVerification() {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    if (auth.currentUser.emailVerified) {
      await auth.currentUser.getIdToken(true);
      setUser(auth.currentUser);
      setTick((t) => t + 1);
      return true;
    }
    return false;
  }

  const value = {
    user,
    checking: user === undefined,
    verified: !!user && user.emailVerified && SCHOOL_EMAIL.test(user.email || ""),
    isTeam: !!user && TEAM_EMAILS.includes((user.email || "").toLowerCase()),
    refreshVerification,
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}

export async function createAccount(email, password) {
  const cred = await createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
  await sendEmailVerification(cred.user);
  return cred.user;
}

export function resendVerification() {
  return sendEmailVerification(auth.currentUser);
}

export function signIn(email, password) {
  return signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
}

export function resetPassword(email) {
  return sendPasswordResetEmail(auth, email.trim().toLowerCase());
}

export function logOut() {
  // The next person to sign in on this computer starts on the Buy page.
  window.location.hash = "#/";
  return signOut(auth);
}

export function authErrorMessage(err) {
  switch (err?.code) {
    case "auth/email-already-in-use":
      return "There's already an account with this email. Choose Sign in instead.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "That email and password don't match. Check them, or reset your password.";
    case "auth/weak-password":
      return "Use a password with at least 6 characters.";
    case "auth/too-many-requests":
      return "Too many tries. Wait a few minutes and try again.";
    case "auth/network-request-failed":
      return "You seem to be offline. Check your connection and try again.";
    case "auth/unauthorized-continue-uri":
    case "auth/unauthorized-domain":
      return "This web address isn't allowed to send sign-in emails yet. (Team: add it under Firebase → Authentication → Settings → Authorized domains.)";
    case "auth/operation-not-allowed":
      return "Email sign-in isn't turned on yet. (Team: enable Email/Password in Firebase → Authentication.)";
    default:
      return "Something went wrong. Try again.";
  }
}
