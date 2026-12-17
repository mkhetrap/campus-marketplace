import { Link, useParams } from "react-router-dom";
import ListingCard from "../components/ListingCard";
import { LoadError, Spinner } from "../components/Status";
import { useData } from "../lib/data";

// Confirmation page after Publish.
export default function Published() {
  const { id } = useParams();
  const { mine } = useData();
  const listing = mine.rows.find((l) => l.id === id);

  return (
    <main className="page">
      {mine.loading ? (
        <div className="state-box">
          <Spinner /> Loading your listing…
        </div>
      ) : mine.error ? (
        <LoadError what="your listing" error={mine.error} onRetry={mine.retry} />
      ) : !listing ? (
        <div className="state-box">
          <h2>We can't find that listing.</h2>
          <Link className="btn btn-primary" to="/sell/drafts">
            See your listings
          </Link>
        </div>
      ) : (
        <div className="confirm">
          <div className="confirm-text">
            <p className="eyebrow-caps ok-text">✓ Published</p>
            <h1>Your listing is live.</h1>
            <p>
              Students can see it on the Buy page now. When someone taps “I'm interested”, they'll show up under
              <strong> Sell → Requests</strong>, where you can accept or decline.
            </p>
            <div className="button-row left">
              <Link className="btn btn-primary" to="/">
                See it on the Buy page
              </Link>
              <Link className="btn btn-secondary" to="/sell">
                List another item
              </Link>
            </div>
          </div>
          <div className="confirm-card">
            <ListingCard listing={listing} />
          </div>
        </div>
      )}
    </main>
  );
}
