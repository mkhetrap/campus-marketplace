import { NavLink, useLocation } from "react-router-dom";
import { logOut, useAuth } from "../lib/auth";
import { useData } from "../lib/data";
import { FAIL_MODE } from "../lib/simulate";

/*
  Navigation, after CP5 feedback:
  - Buy and Sell are tabs, and each one's pages sit right next to it on the same line,
    in the same color (Buy = blue, Sell = green). Switching sections swaps the pages.
  - Tabs look like tabs (bold, underlined when active), so they can't be confused
    with the category filters on the Buy page, which are rounded chips.
  - Hovering (or focusing) the other section shows its pages in a small menu,
    like the New York Times section menu.
*/
const SECTIONS = [
  {
    key: "buy",
    label: "Buy",
    to: "/",
    pages: [
      { to: "/", label: "Browse", end: true },
      { to: "/my-requests", label: "My requests", badge: "buyerTurn" },
    ],
  },
  {
    key: "sell",
    label: "Sell",
    to: "/sell",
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
  const current = pathname.startsWith("/sell") || pathname.startsWith("/published") ? "sell" : "buy";

  const pageLink = (p, sectionKey) => (
    <NavLink key={p.to} to={p.to} end={p.end} className={({ isActive }) => `page-tab${isActive && current === sectionKey ? " active" : ""}`}>
      {p.label}
      {p.badge && counts[p.badge] > 0 && <span className={p.light ? "count light" : "count"}>{counts[p.badge]}</span>}
    </NavLink>
  );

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

          <nav className="sections" aria-label="Main">
            {SECTIONS.map((s) => {
              const active = s.key === current;
              const waiting = s.pages.some((p) => p.badge && p.badge !== "draftCount" && counts[p.badge] > 0);
              return (
                <div key={s.key} className={`section section-${s.key}${active ? " is-active" : ""}`}>
                  <NavLink to={s.to} className={() => `section-tab${active ? " active" : ""}`} aria-current={active ? "true" : undefined}>
                    {s.label}
                    {!active && waiting && <span className="dot" aria-label="something needs your reply" />}
                  </NavLink>
                  {active ? (
                    <div className="section-pages" aria-label={`${s.label} pages`}>
                      {s.pages.map((p) => pageLink(p, s.key))}
                    </div>
                  ) : (
                    <div className="section-menu" role="menu" aria-label={`${s.label} pages`}>
                      {s.pages.map((p) => (
                        <NavLink key={p.to} to={p.to} role="menuitem" className="menu-link">
                          {p.label}
                          {p.badge && counts[p.badge] > 0 && <span className={p.light ? "count light" : "count"}>{counts[p.badge]}</span>}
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
