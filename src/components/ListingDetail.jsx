import { useEffect, useRef, useState } from "react";
import { getPhotos } from "../lib/listings";
import { dateLabel, priceLabel, timeLabel } from "../lib/format";
import { LoadError, Spinner } from "./Status";

// Dialog with every photo and the full description, so buyers can judge the
// condition before they say they're interested.
export default function ListingDetail({ listing, action, onClose }) {
  const [photos, setPhotos] = useState(null);
  const [error, setError] = useState(null);
  const [index, setIndex] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const ref = useRef(null);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  useEffect(() => {
    let live = true;
    setError(null);
    setPhotos(null);
    getPhotos(listing.id)
      .then((p) => live && setPhotos(p))
      .catch((e) => live && setError(e));
    return () => {
      live = false;
    };
  }, [listing.id, attempt]);

  const l = listing;
  return (
    <dialog ref={ref} className="detail" onClose={onClose} aria-labelledby="detail-title">
      <button className="dialog-close" onClick={() => ref.current.close()} aria-label="Close">
        ×
      </button>
      <div className="detail-grid">
        <div className="detail-photos">
          {error ? (
            <LoadError what="the photos" error={error} onRetry={() => setAttempt((a) => a + 1)} />
          ) : !photos ? (
            <div className="detail-loading">
              <Spinner label="Loading photos" /> Loading photos…
            </div>
          ) : photos.length === 0 ? (
            <div className="detail-loading">No photos</div>
          ) : (
            <>
              <img className="detail-main" src={photos[index]} alt={`Photo ${index + 1} of ${l.title}`} />
              <div className="thumbs">
                {photos.map((p, i) => (
                  <button
                    key={i}
                    className={i === index ? "thumb active" : "thumb"}
                    onClick={() => setIndex(i)}
                    aria-label={`Show photo ${i + 1}`}
                  >
                    <img src={p} alt="" />
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
        <div className="detail-info">
          <h2 id="detail-title">{l.title}</h2>
          <p className="price big">
            {priceLabel(l)}
            {l.openToOffers && !l.free && <span className="offers"> · Open to offers</span>}
          </p>
          <dl className="facts">
            <dt>Condition</dt>
            <dd>{l.condition || "—"}</dd>
            <dt>Size</dt>
            <dd>{l.size || "—"}</dd>
            {l.brand && (
              <>
                <dt>Brand</dt>
                <dd>{l.brand}</dd>
              </>
            )}
            <dt>Pickup</dt>
            <dd>
              {l.pickupSpot}
              <br />
              From {dateLabel(l.pickupDate)}, after {timeLabel(l.earliestTime)}
            </dd>
          </dl>
          {l.description && <p className="description">{l.description}</p>}
          {l.pickupNotes && <p className="notes">Seller's note: {l.pickupNotes}</p>}
          <p className="hint">You'll see the seller's school email once they accept, so you can agree on a pickup.</p>
          {action}
        </div>
      </div>
    </dialog>
  );
}
