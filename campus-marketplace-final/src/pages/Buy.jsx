import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Hero, StatusStrip } from "../components/Hero";
import { Check, CheckCircle, Chevron, Heart } from "../components/Icons";
import ListingCard from "../components/ListingCard";
import ListingDetail from "../components/ListingDetail";
import { Empty, InlineError, LoadError, SkeletonCards } from "../components/Status";
import { useAuth } from "../lib/auth";
import { CATEGORIES } from "../lib/constants";
import { useData } from "../lib/data";
import { listenToMarketplace } from "../lib/listings";
import { cancelInterest, sendInterest } from "../lib/requests";
import { friendlyError } from "../lib/simulate";

// Figma Screen 1: Buy, browse listings.
export default function Buy() {
  const [state, setState] = useState({ loading: true, error: null, rows: [] });
  const [attempt, setAttempt] = useState(0);
  const [category, setCategory] = useState("All");
  const [open, setOpen] = useState(null);
  const [banner, setBanner] = useState(false);

  useEffect(() => {
    setState((s) => ({ ...s, loading: true, error: null }));
    return listenToMarketplace(
      (rows) => setState({ loading: false, error: null, rows }),
      (error) => setState({ loading: false, error, rows: [] })
    );
  }, [attempt]);

  const shown = category === "All" ? state.rows : state.rows.filter((l) => l.category === category);
  const openListing = open && state.rows.find((l) => l.id === open);
  const count = state.rows.length;

  return (
    <main className="page">
      <Hero
        title={<>Buy clothes <span className="hl">safely</span><br />from students at your university.</>}
        blurb={<>Every seller is a verified Columbia or Barnard student.<br />Meet at a public spot on campus to pick it up.</>}
      />
      <StatusStrip
        lead={state.loading ? "Loading…" : `${count} ${count === 1 ? "piece" : "pieces"}`}
        rest={["Local pickup", "New York time"]}
        right="A small selection, close to campus"
      />

      {/* Feedback 07: confirmation after "I'm interested". Dismiss hides it; the card stays. */}
      {banner && (
        <div className="confirm-banner" role="status">
          <CheckCircle width={20} height={20} />
          <span>
            Thanks! We've let the seller know. You'll see their reply under <Link to="/my-requests">My requests</Link>.
          </span>
          <button className="link-btn" onClick={() => setBanner(false)}>
            Dismiss
          </button>
        </div>
      )}

      <div className="filters" role="group" aria-label="Filter by category">
        <span className="filters-label">Filter by category:</span>
        {["All", ...CATEGORIES].map((c) => (
          <button key={c} className={c === category ? "chip active" : "chip"} aria-pressed={c === category} onClick={() => setCategory(c)}>
            {c}
          </button>
        ))}
      </div>

      {state.loading ? (
        <SkeletonCards />
      ) : state.error ? (
        <LoadError what="listings" error={state.error} onRetry={() => setAttempt((a) => a + 1)} />
      ) : count === 0 ? (
        <Empty
          title="Nothing's listed yet."
          action={
            <Link className="btn btn-primary" to="/sell">
              List something
            </Link>
          }
        >
          Be the first. It takes a couple of minutes and there are no fees.
        </Empty>
      ) : shown.length === 0 ? (
        <Empty
          title={`No ${category.toLowerCase()} right now.`}
          action={
            <button className="btn btn-secondary" onClick={() => setCategory("All")}>
              Show everything
            </button>
          }
        />
      ) : (
        <div className="grid">
          {shown.map((l) => (
            <ListingCard
              key={l.id}
              listing={l}
              onOpen={() => setOpen(l.id)}
              action={<InterestAction listing={l} onSent={() => setBanner(true)} />}
            />
          ))}
        </div>
      )}

      {openListing && (
        <ListingDetail
          listing={openListing}
          action={<InterestAction listing={openListing} onSent={() => setBanner(true)} />}
          onClose={() => setOpen(null)}
        />
      )}
    </main>
  );
}

// Action 12 / Action 13: "I'm interested" (solid black) → "Interest sent" (light gray, menu with Undo).
function InterestAction({ listing, onSent }) {
  const { user } = useAuth();
  const { buying } = useData();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [menu, setMenu] = useState(false);
  const menuRef = useRef(null);
  const mine = buying.rows.find((r) => r.listingId === listing.id);
  const view = mine?.view;

  useEffect(() => {
    if (!menu) return;
    const close = (e) => !menuRef.current?.contains(e.target) && setMenu(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menu]);

  async function act(fn, verb, after) {
    setBusy(true);
    setError("");
    setMenu(false);
    try {
      await fn();
      after?.();
    } catch (e) {
      setError(friendlyError(e, verb));
    } finally {
      setBusy(false);
    }
  }

  let content;
  if (listing.sellerUid === user.uid) {
    content = (
      <Link className="btn btn-outline full" to="/sell/requests">
        Your listing · See requests
      </Link>
    );
  } else if (view === "pending") {
    content = (
      <div className="menu-wrap" ref={menuRef}>
        <button
          className="btn btn-sent full"
          aria-haspopup="menu"
          aria-expanded={menu}
          disabled={busy}
          onClick={() => setMenu((m) => !m)}
        >
          {busy ? (
            "Undoing…"
          ) : (
            <>
              <Check /> Interest sent <Chevron />
            </>
          )}
        </button>
        {menu && (
          <div className="menu" role="menu">
            <button role="menuitem" onClick={() => act(() => cancelInterest(mine), "undo")}>
              Undo
            </button>
          </div>
        )}
      </div>
    );
  } else if (view === "accepted" || view === "scheduled") {
    content = (
      <Link className="btn btn-outline full" to="/my-requests">
        {view === "scheduled" ? "Pickup agreed · View" : "Seller accepted · Agree on a pickup"}
      </Link>
    );
  } else if (listing.status === "on_hold") {
    content = (
      <button className="btn btn-outline full" disabled>
        On hold for another buyer
      </button>
    );
  } else {
    content = (
      <button
        className="btn btn-primary full"
        disabled={busy || buying.loading}
        onClick={() => act(() => sendInterest(listing), "send your interest", onSent)}
      >
        {busy ? (
          "Sending…"
        ) : (
          <>
            <Heart /> I'm interested
          </>
        )}
      </button>
    );
  }

  return (
    <>
      {content}
      <InlineError>{error}</InlineError>
    </>
  );
}
