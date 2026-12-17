import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { logOut, useAuth } from "../lib/auth";
import { useData } from "../lib/data";
import { FAIL_MODE } from "../lib/simulate";

/*
  Navigation (after CP5 feedback): two big tabs, Buy (blue) and Sell (green).
  Hovering or clicking a tab opens a menu of its pages under it; clicking the tab
  itself does not change pages (and doesn't close a menu that hover just opened). Moving the mouse away, pressing Escape or clicking
  elsewhere closes the menu. The tab you're in is bold and underlined.
  The category filters on the Buy page are gray chips, so they can't be mistaken for tabs.
*/
const SECTIONS = [
  {
    key: "buy",
    label: "Buy",
    pages: [
      { to: "/", label: "Browse", end: true },
      { to: "/my-requests", label: "My requests", badge: "buyerTurn" },
    ],
  },
  {
    key: "sell",
    label: "Sell",
    pages: [
      { to: "/sell", label: "New listing", end: true },
      { to: "/sell/requests", label: "Requests", badge: "sellerTurn" },
      { to: "/sell/drafts", label: "Drafts", badge: "draftCount", light: true },
    ],
  },
];

export default function Header() {
  const { user } = useAuth();
  const counts = useData();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(null); // "buy" | "sell" | null
  const navRef = useRef(null);
  const current = pathname.startsWith("/sell") || pathname.startsWith("/published") ? "sell" : "buy";

  // Close on page change, Escape, or a click anywhere else.
  useEffect(() => setOpen(null), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(null);
    const onClick = (e) => !navRef.current?.contains(e.target) && setOpen(null);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  const badge = (p) =>
    p.badge && counts[p.badge] > 0 ? <span className={p.light ? "count light" : "count"}>{counts[p.badge]}</span> : null;

  return (
    <>
      {FAIL_MODE && (
        <div className="test-strip">
          Test mode: {FAIL_MODE === "load" ? "loading" : "saving"} will fail on purpose (?fail={FAIL_MODE}).
        </div>
      )}
      <header className="site-header">
        <div className="header-inner">
          <NavLink to="/" className="logo">
            <LogoMark />
            Columbia Campus Marketplace
          </NavLink>

          <nav className="big-tabs" aria-label="Main" ref={navRef}>
            {SECTIONS.map((s) => {
              const isOpen = open === s.key;
              const waiting = s.pages.filter((p) => p.badge && p.badge !== "draftCount").reduce((n, p) => n + (counts[p.badge] || 0), 0);
              return (
                <div
                  key={s.key}
                  className={`big-tab-wrap section-${s.key}${current === s.key ? " is-current" : ""}${isOpen ? " is-open" : ""}`}
                  onMouseEnter={() => setOpen(s.key)}
                  onMouseLeave={() => setOpen((o) => (o === s.key ? null : o))}
                >
                  <button
                    type="button"
                    className="big-tab"
                    aria-haspopup="menu"
                    aria-expanded={isOpen}
                    aria-current={current === s.key ? "true" : undefined}
                    onClick={() => setOpen(s.key)} // hover already opens it; a click (or tap) keeps it open
                  >
                    {s.label}
                    {waiting > 0 && <span className="count">{waiting}</span>}
                    <svg className="caret" width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  {isOpen && (
                    <div className="tab-menu" role="menu" aria-label={`${s.label} pages`}>
                      {s.pages.map((p) => (
                        <NavLink
                          key={p.to}
                          to={p.to}
                          end={p.end}
                          role="menuitem"
                          className={({ isActive }) => `tab-menu-link${isActive ? " active" : ""}`}
                          onClick={() => setOpen(null)}
                        >
                          <span>{p.label}</span>
                          {badge(p)}
                        </NavLink>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          <div className="account">
            <span className="account-email">{user.email}</span>
            <button className="link-btn plain" onClick={logOut}>
              Log out
            </button>
          </div>
        </div>
      </header>
    </>
  );
}

function LogoMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
      <rect x="1" y="1" width="8.5" height="8.5" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <rect x="12.5" y="1" width="8.5" height="8.5" rx="2" fill="currentColor" />
      <rect x="1" y="12.5" width="8.5" height="8.5" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <rect x="12.5" y="12.5" width="8.5" height="8.5" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}
