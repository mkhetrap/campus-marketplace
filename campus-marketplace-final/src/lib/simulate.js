// Demo switch for showing error states (in your video or to graders) without breaking anything.
// Add ?fail=load or ?fail=save to the preview URL, before the #. Example:
//   https://your-preview-url/?fail=save#/sell
const params = new URLSearchParams(window.location.search);
export const FAIL_MODE = params.get("fail"); // "load" | "save" | null

export class SimulatedError extends Error {
  constructor(kind) {
    super(`Simulated ${kind} failure (?fail=${kind} is in the URL).`);
    this.code = "simulated";
  }
}

export function maybeFailSave() {
  if (FAIL_MODE === "save") {
    return new Promise((_, reject) => setTimeout(() => reject(new SimulatedError("save")), 700));
  }
  return null;
}

// Firestore keeps retrying writes while offline instead of failing, so we stop
// waiting after a while and tell the person what is going on.
export function withTimeout(promise, ms = 12000) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error("timeout");
      err.code = "timeout";
      reject(err);
    }, ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export function friendlyError(err, action = "save") {
  const code = err?.code || "";
  if (code === "simulated") return `Couldn't ${action}. (This is a test failure from ?fail= in the URL.)`;
  if (code === "timeout" || code === "unavailable")
    return `Couldn't ${action}. It looks like you're offline. Check your connection and try again.`;
  if (code === "permission-denied")
    return `Couldn't ${action}. You don't have permission. Try signing out and back in.`;
  if (code === "unavailable-item") return err.message;
  if (err?.userMessage) return err.userMessage;
  return `Couldn't ${action}. Something went wrong on our side. Try again.`;
}
