import { NavLink, useLocation } from "react-router-dom";
import { logOut, useAuth } from "../lib/auth";
import { useData } from "../lib/data";
import { FAIL_MODE } from "../lib/simulate";

// Figma header: logo + "Columbia Campus Marketplace", Buy / Sell tabs with a black
// underline on the active one, signed-in email and Log out on the right.
// Under it, small sub-tabs for the pages each section holds.
export default function Header() {
  const { user } = useAuth();
  const { buyerTurn, sellerTurn, draftCount } = useData();
  const { pathname } = useLocation();
  const inSell = pathname.startsWith("/sell") || pathname.startsWith("/published");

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
          <nav className="tabs" aria-label="Main">
            <NavLink to="/" className={() => (!inSell ? "active" : "")}>
              Buy
            </NavLink>
            <NavLink to="/sell" className={() => (inSell ? "active" : "")}>
              Sell
            </NavLink>
          </nav>
          <div className="account">
            <span className="account-email">{user.email}</span>
            <button className="link-btn plain" onClick={logOut}>
              Log out
            </button>
          </div>
        </div>
        <nav className="subnav" aria-label={inSell ? "Sell" : "Buy"}>
          <div className="subnav-inner">
            {inSell ? (
              <>
                <NavLink to="/sell" end>
                  New listing
                </NavLink>
                <NavLink to="/sell/requests">
                  Requests {sellerTurn > 0 && <span className="count">{sellerTurn}</span>}
                </NavLink>
                <NavLink to="/sell/drafts">
                  Drafts {draftCount > 0 && <span className="count light">{draftCount}</span>}
                </NavLink>
              </>
            ) : (
              <>
                <NavLink to="/" end>
                  Browse
                </NavLink>
                <NavLink to="/my-requests">
                  My requests {buyerTurn > 0 && <span className="count">{buyerTurn}</span>}
                </NavLink>
              </>
            )}
          </div>
        </nav>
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
