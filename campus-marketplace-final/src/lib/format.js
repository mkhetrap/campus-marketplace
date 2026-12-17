export function priceLabel(l) {
  if (l.free) return "Free";
  const p = Number(l.price) || 0;
  return `$${p % 1 === 0 ? p : p.toFixed(2)}`;
}

// short: "Nov 5" (Figma card style). Otherwise "Fri, Nov 5".
export function dateLabel(iso, short = false) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(
    "en-US",
    short ? { month: "short", day: "numeric" } : { weekday: "short", month: "short", day: "numeric" }
  );
}

// short: "11 AM" / "2:30 PM" (Figma card style). Otherwise "11:00 AM".
export function timeLabel(hhmm, short = false) {
  if (!hhmm) return "";
  const [h, m] = hhmm.split(":").map(Number);
  const hour = h % 12 || 12;
  const ampm = h < 12 ? "AM" : "PM";
  if (short && m === 0) return `${hour} ${ampm}`;
  return `${hour}:${String(m).padStart(2, "0")} ${ampm}`;
}

// "Listed today", "Listed yesterday", "Listed 3 days ago", "Listed 2 weeks ago".
export function listedAgo(ts) {
  if (!ts) return "Listed just now";
  const ms =
    typeof ts.toMillis === "function" ? ts.toMillis()
    : typeof ts.seconds === "number" ? ts.seconds * 1000
    : typeof ts.ms === "number" ? ts.ms
    : Number(ts);
  if (!Number.isFinite(ms)) return "Listed recently";
  const days = Math.floor((Date.now() - ms) / 86400000);
  if (days <= 0) return "Listed today";
  if (days === 1) return "Listed yesterday";
  if (days < 14) return `Listed ${days} days ago`;
  return `Listed ${Math.floor(days / 7)} weeks ago`;
}

export function todayISO() {
  const d = new Date();
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
}
