import { dateLabel, listedAgo, priceLabel, timeLabel } from "../lib/format";
import { Clock, Pin } from "./Icons";

// The Buy card (Figma Screen 1, State 11): photo, title + price in bold,
// "S · Good", pickup spot, "From Nov 5 · 11 AM", then the action button.
// Also used as the Sell page preview and on the publish confirmation page.
export default function ListingCard({ listing, onOpen, action, preview = false }) {
  const l = listing;
  const meta = [l.size, l.condition].filter(Boolean).join(" · ");
  const when = l.pickupDate
    ? `From ${dateLabel(l.pickupDate, true)}${l.earliestTime ? ` · ${timeLabel(l.earliestTime, true)}` : ""}`
    : "";
  return (
    <article className="card">
      <button
        className="card-photo"
        onClick={onOpen}
        disabled={!onOpen}
        aria-label={onOpen ? `See all photos and details for ${l.title || "this item"}` : undefined}
      >
        {l.cover ? (
          <img src={l.cover} alt={`Photo of ${l.title || "the item"}`} />
        ) : (
          <span className="photo-placeholder">{preview ? "Your cover photo" : "No photo"}</span>
        )}
        {l.photoCount > 1 && onOpen && <span className="photo-count">{l.photoCount} photos</span>}
        {l.status === "on_hold" && <span className="pill">On hold</span>}
      </button>
      <div className="card-body">
        <div className="card-title-row">
          <h3>{l.title || (preview ? "Item title" : "Untitled")}</h3>
          <span className="price">{preview && !l.free && !l.price ? "$ —" : priceLabel(l)}</span>
        </div>
        <p className="meta">{meta || (preview ? "Size · Condition" : "")}</p>
        <p className="meta icon-line">
          <Pin width={14} height={14} />
          {l.pickupSpot || (preview ? "Pickup spot" : "")}
        </p>
        <p className="meta icon-line">
          <Clock width={14} height={14} />
          {when || (preview ? "Pickup date and time" : "")}
        </p>
        {/* Added after CP5 testing: how long an item has been up helps buyers judge it. */}
        {!preview && l.status !== "draft" && <p className="listed">{listedAgo(l.publishedAt)}</p>}
      </div>
      {action && <div className="card-action">{action}</div>}
    </article>
  );
}
