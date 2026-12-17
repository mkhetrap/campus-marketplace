import { useState } from "react";
import { Link } from "react-router-dom";
import { Hero, StatusStrip } from "../components/Hero";
import { Check, CheckCircle, Clock, Pin, Shield } from "../components/Icons";
import { Empty, InlineError, LoadError, Spinner } from "../components/Status";
import { ACTIVE_REQUEST, PICKUP_SPOTS, PICKUP_TIMES, REQUEST_LABELS, SELLER_LABELS } from "../lib/constants";
import { useData } from "../lib/data";
import { dateLabel, priceLabel, timeLabel, todayISO } from "../lib/format";
import { millis } from "../lib/listings";
import {
  acceptRequest,
  cancelInterest,
  cancelPickup,
  confirmPickup,
  declineRequest,
  markPickedUp,
  proposePickup,
} from "../lib/requests";
import { friendlyError } from "../lib/simulate";

/*
  Request & pickup: everything after "I'm interested".
    Screen 2 – seller accepts or declines            (status "pending", seller)
    Screen 3 – both agree on a pickup                (status "accepted" → "scheduled")
    Screen 4 – the item is already taken             (status "taken", buyer)
  Sellers see these under Sell → Requests; buyers under Buy → My requests.
*/

export function SellerRequests() {
  const { selling } = useData();
  const waiting = selling.rows.filter((r) => r.view === "pending").length;
  return (
    <RequestsPage
      side={selling}
      role="seller"
      hero={
        <Hero
          title={<>Students want your items.<br />Accept or decline.</>}
          blurb={<>Accept to set up a pickup.<br />Decline and your item stays listed.</>}
        />
      }
      strip={
        <StatusStrip
          lead={selling.loading ? "Loading…" : `${waiting} new ${waiting === 1 ? "request" : "requests"}`}
          rest={["Local pickup", "New York time"]}
          right="Only you can see this"
        />
      }
      empty={
        <Empty title="No requests yet." action={<Link className="btn btn-primary" to="/sell">List something</Link>}>
          When a student taps “I'm interested” on one of your items, it shows up here.
        </Empty>
      }
    />
  );
}

export function BuyerRequests() {
  const { buying } = useData();
  const active = buying.rows.filter((r) => ACTIVE_REQUEST.includes(r.view)).length;
  return (
    <RequestsPage
      side={buying}
      role="buyer"
      hero={
        <Hero
          title={<>Your requests,<br />from interest to pickup.</>}
          blurb={<>Follow each item from “I'm interested”<br />to the moment you pick it up.</>}
        />
      }
      strip={
        <StatusStrip
          lead={buying.loading ? "Loading…" : `${active} in progress`}
          rest={["Local pickup", "New York time"]}
          right="Only you can see this"
        />
      }
      empty={
        <Empty title="You haven't asked for anything yet." action={<Link className="btn btn-primary" to="/">Browse the Buy page</Link>}>
          Tap “I'm interested” on an item and you'll follow the pickup here.
        </Empty>
      }
    />
  );
}

function RequestsPage({ side, role, hero, strip, empty }) {
  const sorted = [...side.rows].sort((a, b) => millis(b.updatedAt) - millis(a.updatedAt));
  // Items the buyer was too late for (Screen 4) stay up top until they've seen them.
  const isCurrent = (r) => ACTIVE_REQUEST.includes(r.view) || (role === "buyer" && r.view === "taken");
  const current = sorted.filter(isCurrent);
  const past = sorted.filter((r) => !isCurrent(r));

  return (
    <main className="page">
      {hero}
      {strip}
      {side.loading ? (
        <div className="state-box">
          <Spinner /> Loading requests…
        </div>
      ) : side.error ? (
        <LoadError what="your requests" error={side.error} onRetry={side.retry} />
      ) : side.rows.length === 0 ? (
        empty
      ) : (
        <>
          {current.length === 0 && <p className="muted">Nothing in progress right now.</p>}
          <ul className="req-list">
            {current.map((r) => (
              <RequestCard key={r.id} req={r} role={role} all={side.rows} />
            ))}
          </ul>
          {past.length > 0 && (
            <details className="past">
              <summary>Past requests ({past.length})</summary>
              <ul className="req-list">
                {past.map((r) => (
                  <RequestCard key={r.id} req={r} role={role} all={side.rows} compact />
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </main>
  );
}

function RequestCard({ req, role, all, compact = false }) {
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [confirmDecline, setConfirmDecline] = useState(false);
  const view = req.view;
  const other = role === "seller" ? "buyer" : "seller";
  const otherEmail = role === "seller" ? req.buyerEmail : req.sellerEmail;
  const showOtherEmail = role === "seller" || ["accepted", "scheduled", "completed"].includes(view);
  const labels = role === "seller" ? SELLER_LABELS : REQUEST_LABELS;
  const lastBy = req.history?.[req.history.length - 1]?.by;

  async function act(name, fn, verb) {
    setBusy(name);
    setError("");
    try {
      await fn();
      setEditing(false);
      setConfirmDecline(false);
    } catch (e) {
      setError(friendlyError(e, verb));
    } finally {
      setBusy(null);
    }
  }

  const meta = [req.listingSize, req.listingCondition].filter(Boolean).join(" · ");
  const othersWaiting = all.filter((r) => r.listingId === req.listingId && r.id !== req.id && r.view === "pending");

  return (
    <li className={`req-card status-${view}${compact ? " compact" : ""}`}>
      <div className="req-photo">
        {req.listingCover ? <img src={req.listingCover} alt={`Photo of ${req.listingTitle}`} /> : <div className="photo-placeholder">No photo</div>}
      </div>

      <div className="req-info">
        <span className={`status-pill pill-${view}`}>
          {["scheduled", "completed"].includes(view) ? <CheckCircle width={14} height={14} /> : <Clock width={14} height={14} />}
          {labels[view]}
        </span>
        <div className="req-title-row">
          <h2>{req.listingTitle}</h2>
          <span className="req-price">{priceLabel({ price: req.listingPrice, free: req.listingFree })}</span>
        </div>
        {!compact && (
          <>
            {meta && <p className="meta">{meta}</p>}
            {view === "pending" && (
              <>
                <p className="meta icon-line">
                  <Pin width={14} height={14} /> {req.pickupSpot}
                </p>
                <p className="meta icon-line">
                  <Clock width={14} height={14} /> From {dateLabel(req.pickupDate, true)} · {timeLabel(req.pickupTime, true)}
                </p>
              </>
            )}
          </>
        )}

        {!compact && (
          <div className="req-section">
            <p className="eyebrow-caps">{role === "seller" ? "Requested by" : "Seller"}</p>
            {showOtherEmail ? (
              <p className="who">
                <span>{otherEmail}</span>
                <span className="verified">
                  <Shield width={12} height={12} /> Lionmail verified
                </span>
              </p>
            ) : (
              <p className="who muted">A verified Columbia or Barnard student. You'll see their email once they accept.</p>
            )}
          </div>
        )}

        <div className={compact ? "" : "req-section"}>
          {/* ---------- Screen 2: seller accepts or declines ---------- */}
          {view === "pending" && role === "seller" && !confirmDecline && (
            <>
              <div className="button-row left">
                <button className="btn btn-primary" disabled={!!busy} onClick={() => act("accept", () => acceptRequest(req, othersWaiting), "accept")}>
                  {busy === "accept" ? "Accepting…" : <><Check /> Accept request</>}
                </button>
                <button className="btn btn-secondary wide" disabled={!!busy} onClick={() => setConfirmDecline(true)}>
                  Decline
                </button>
              </div>
              <p className="help">
                If you accept, you'll agree on a pickup next
                {othersWaiting.length > 0 && `, and the ${othersWaiting.length} other ${othersWaiting.length === 1 ? "request" : "requests"} for this item will be told it's taken`}
                . If you decline, your item stays listed.
              </p>
            </>
          )}
          {view === "pending" && role === "seller" && confirmDecline && (
            <div className="confirm-box" role="alertdialog" aria-label="Decline this request?">
              <p><strong>Decline this request?</strong> The buyer can ask again later, and your item stays listed.</p>
              <div className="button-row left">
                <button className="btn btn-secondary small" disabled={!!busy} onClick={() => setConfirmDecline(false)}>
                  Cancel
                </button>
                <button className="btn btn-primary small" disabled={!!busy} onClick={() => act("decline", () => declineRequest(req), "decline")}>
                  {busy === "decline" ? "Declining…" : "Yes, decline"}
                </button>
              </div>
            </div>
          )}
          {view === "pending" && role === "buyer" && (
            <>
              <p>Waiting for the seller to reply. Nothing is final until you both agree on a pickup.</p>
              <div className="button-row left">
                <button className="btn btn-ghost small" disabled={!!busy} onClick={() => act("undo", () => cancelInterest(req), "undo your request")}>
                  {busy === "undo" ? "Undoing…" : "Undo request"}
                </button>
              </div>
            </>
          )}

          {/* ---------- Screen 3: both agree on a pickup ---------- */}
          {(view === "accepted" || view === "scheduled") && (
            <>
              {view === "accepted" && role === "buyer" && req.proposedBy === "seller" && !req.buyerConfirmed && (
                <p className="good-news">The seller accepted! Confirm this pickup, or suggest a different time.</p>
              )}
              <PickupBox req={req} role={role} />
              {editing ? (
                <RescheduleForm
                  req={req}
                  busy={busy === "propose"}
                  onCancel={() => setEditing(false)}
                  onSubmit={(p) => act("propose", () => proposePickup(req, role, p), "send your suggestion")}
                />
              ) : (
                <div className="button-row left">
                  {view === "accepted" &&
                    !req[`${role}Confirmed`] && (
                      <button className="btn btn-primary" disabled={!!busy} onClick={() => act("confirm", () => confirmPickup(req, role), "confirm")}>
                        {busy === "confirm" ? "Confirming…" : <><Check /> Confirm this pickup</>}
                      </button>
                    )}
                  {view === "scheduled" && role === "seller" && (
                    <button className="btn btn-primary" disabled={!!busy} onClick={() => act("done", () => markPickedUp(req), "mark it as picked up")}>
                      {busy === "done" ? "Saving…" : <><Check /> Mark as picked up</>}
                    </button>
                  )}
                  <button className="btn btn-secondary" disabled={!!busy} onClick={() => setEditing(true)}>
                    {view === "scheduled" ? "Reschedule" : "Suggest a different time"}
                  </button>
                  <button
                    className="btn btn-ghost"
                    disabled={!!busy}
                    onClick={() =>
                      window.confirm("Cancel this pickup? The item will go back on the Buy page.") &&
                      act("cancelPickup", () => cancelPickup(req, role), "cancel the pickup")
                    }
                  >
                    {busy === "cancelPickup" ? "Cancelling…" : "Cancel pickup"}
                  </button>
                </div>
              )}
              {view === "scheduled" ? (
                <p className="safety">
                  <Shield width={14} height={14} />
                  <span>
                    Meet at the spot above.{" "}
                    {role === "buyer"
                      ? "Check the item before you pay. You can walk away if it isn't as described."
                      : "Let the buyer check the item before they pay."}{" "}
                    <a href={`mailto:${otherEmail}?subject=${encodeURIComponent(`Columbia Campus Marketplace: ${req.listingTitle}`)}`}>
                      Email the {other}
                    </a>
                  </span>
                </p>
              ) : (
                <p className="help">Nothing is final until you both confirm. Either of you can suggest another spot or time.</p>
              )}
            </>
          )}

          {/* ---------- Screen 4: item already taken ---------- */}
          {view === "taken" && role === "buyer" && (
            <>
              <p>Another student is picking this one up, so your request was closed. If their pickup falls through, the item comes back on the Buy page.</p>
              {!compact && (
                <div className="button-row left">
                  <Link className="btn btn-primary" to="/">
                    Browse other items
                  </Link>
                </div>
              )}
            </>
          )}
          {view === "taken" && role === "seller" && <p className="muted">Closed when you accepted another buyer.</p>}

          {/* ---------- finished ---------- */}
          {view === "completed" && <p className="muted">Picked up. Thanks for keeping it on campus.</p>}
          {view === "declined" && (
            <p className="muted">{role === "buyer" ? "The seller declined this request. The item may still be listed." : "You declined this request."}</p>
          )}
          {view === "cancelled" && <p className="muted">Cancelled{lastBy ? ` by ${lastBy === role ? "you" : `the ${other}`}` : ""}.</p>}
          <InlineError>{error}</InlineError>
        </div>
      </div>
    </li>
  );
}

function PickupBox({ req, role }) {
  const other = role === "seller" ? "buyer" : "seller";
  const meConfirmed = req[`${role}Confirmed`];
  const themConfirmed = req[`${other}Confirmed`];
  const agreed = req.status === "scheduled";
  return (
    <div className={agreed ? "pickup-box agreed" : "pickup-box"}>
      <p className="eyebrow-caps">{agreed ? "Pickup agreed" : "Proposed pickup"}</p>
      <p className="pickup-when icon-line">
        <Pin width={16} height={16} /> {req.pickupSpot}
      </p>
      <p className="pickup-when icon-line">
        <Clock width={16} height={16} /> {dateLabel(req.pickupDate)} · {timeLabel(req.pickupTime)}
      </p>
      {!agreed && (
        <p className="confirms">
          <span className={meConfirmed ? "ok" : "wait"}>{meConfirmed ? "✓ You confirmed" : "○ Waiting for you"}</span>
          <span className={themConfirmed ? "ok" : "wait"}>{themConfirmed ? `✓ The ${other} confirmed` : `○ Waiting for the ${other}`}</span>
        </p>
      )}
    </div>
  );
}

function RescheduleForm({ req, busy, onSubmit, onCancel }) {
  const [p, setP] = useState({ pickupSpot: req.pickupSpot, pickupDate: req.pickupDate, pickupTime: req.pickupTime });
  const [error, setError] = useState("");
  function submit(e) {
    e.preventDefault();
    if (!p.pickupDate || p.pickupDate < todayISO()) return setError("Choose today or a later date.");
    if (p.pickupSpot === req.pickupSpot && p.pickupDate === req.pickupDate && p.pickupTime === req.pickupTime)
      return setError("Change the spot, date or time to suggest something new.");
    setError("");
    onSubmit(p);
  }
  const times = PICKUP_TIMES.includes(p.pickupTime) ? PICKUP_TIMES : [p.pickupTime, ...PICKUP_TIMES];
  return (
    <form className="reschedule" onSubmit={submit}>
      <div className="three-col">
        <label>
          Pickup location
          <select value={p.pickupSpot} onChange={(e) => setP({ ...p, pickupSpot: e.target.value })}>
            {PICKUP_SPOTS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Date
          <input type="date" min={todayISO()} value={p.pickupDate} onChange={(e) => setP({ ...p, pickupDate: e.target.value })} />
        </label>
        <label>
          Time
          <select value={p.pickupTime} onChange={(e) => setP({ ...p, pickupTime: e.target.value })}>
            {times.map((t) => (
              <option key={t} value={t}>
                {timeLabel(t)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <InlineError>{error}</InlineError>
      <div className="button-row left">
        <button className="btn small btn-primary" disabled={busy}>
          {busy ? "Sending…" : "Send suggestion"}
        </button>
        <button type="button" className="btn small btn-ghost" onClick={onCancel} disabled={busy}>
          Keep current
        </button>
      </div>
    </form>
  );
}
