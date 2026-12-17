import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Hero, StatusStrip } from "../components/Hero";
import { Banner, Empty, LoadError, Spinner } from "../components/Status";
import { useData } from "../lib/data";
import { priceLabel } from "../lib/format";
import { deleteDraft, millis, removeListing } from "../lib/listings";
import { friendlyError } from "../lib/simulate";

const STATUS = { available: "On the Buy page", on_hold: "On hold for a buyer", sold: "Sold", removed: "Removed" };

export default function Drafts() {
  const { mine } = useData();
  const location = useLocation();
  const navigate = useNavigate();
  const [flash, setFlash] = useState(location.state?.flash || "");
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");

  const drafts = mine.rows.filter((l) => l.status === "draft");
  const published = mine.rows.filter((l) => l.status !== "draft" && l.status !== "removed");

  async function act(id, fn, verb) {
    setBusyId(id);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(friendlyError(e, verb));
    } finally {
      setBusyId(null);
    }
  }

  function clearFlash() {
    setFlash("");
    navigate(location.pathname, { replace: true, state: null });
  }

  return (
    <main className="page">
      <Hero
        title={<>Your drafts and listings,<br />in one place.</>}
        blurb={<>Pick up a listing where you left off,<br />or check on the ones that are live.</>}
      />
      <StatusStrip
        lead={mine.loading ? "Loading…" : `${drafts.length} ${drafts.length === 1 ? "draft" : "drafts"}`}
        rest={[`${published.length} published`]}
        right="Only you can see drafts"
      />
      <Banner kind="success" onClose={clearFlash}>{flash}</Banner>
      <Banner onClose={() => setError("")}>{error}</Banner>

      {mine.loading ? (
        <div className="state-box">
          <Spinner /> Loading your listings…
        </div>
      ) : mine.error ? (
        <LoadError what="your listings" error={mine.error} onRetry={mine.retry} />
      ) : (
        <>
          {drafts.length === 0 ? (
            <Empty
              title="No drafts."
              action={
                <Link className="btn btn-primary" to="/sell">
                  Start a listing
                </Link>
              }
            >
              Use “Save draft” on the Sell page to finish a listing later.
            </Empty>
          ) : (
            <ul className="row-list">
              {drafts.map((l) => (
                <li key={l.id} className="row">
                  <Thumb l={l} />
                  <div className="row-main">
                    <strong>{l.title}</strong>
                    <span className="meta">Last saved {new Date(millis(l.updatedAt)).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
                  </div>
                  <div className="row-actions">
                    <Link className="btn btn-primary small" to={`/sell/${l.id}`}>
                      Continue editing
                    </Link>
                    <button
                      className="btn btn-ghost small"
                      disabled={busyId === l.id}
                      onClick={() =>
                        window.confirm(`Delete the draft “${l.title}”? This can't be undone.`) &&
                        act(l.id, () => deleteDraft(l.id), "delete the draft")
                      }
                    >
                      {busyId === l.id ? "Deleting…" : "Delete"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {published.length > 0 && (
            <>
              <h2 className="section-title">Published</h2>
              <ul className="row-list">
                {published.map((l) => (
                  <li key={l.id} className="row">
                    <Thumb l={l} />
                    <div className="row-main">
                      <strong>{l.title}</strong>
                      <span className="meta">
                        {priceLabel(l)} · {STATUS[l.status]}
                      </span>
                    </div>
                    <div className="row-actions">
                      {l.status === "available" && (
                        <button
                          className="btn btn-ghost small"
                          disabled={busyId === l.id}
                          onClick={() =>
                            window.confirm(`Take “${l.title}” off the Buy page?`) &&
                            act(l.id, () => removeListing(l.id), "remove the listing")
                          }
                        >
                          {busyId === l.id ? "Removing…" : "Remove"}
                        </button>
                      )}
                      {l.status === "on_hold" && (
                        <Link className="btn btn-secondary small" to="/sell/requests">
                          See pickup
                        </Link>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </main>
  );
}

function Thumb({ l }) {
  return l.cover ? <img className="row-thumb" src={l.cover} alt="" /> : <div className="row-thumb empty" />;
}
