import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { listenToMyListings } from "./listings";
import { effectiveStatus, listenAsBuyer, listenAsSeller, listenToListing } from "./requests";

// One place that keeps the signed-in student's requests and listings live,
// so the Buy page, the Pickups page and the header badge always agree.
const DataContext = createContext(null);

function useLive(subscribe, deps) {
  const [state, setState] = useState({ loading: true, error: null, rows: [] });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    setState((s) => ({ ...s, loading: true, error: null }));
    return subscribe(
      (rows) => setState({ loading: false, error: null, rows }),
      (error) => setState({ loading: false, error, rows: [] })
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, attempt]);
  return { ...state, retry: () => setAttempt((a) => a + 1) };
}

export function DataProvider({ uid, children }) {
  const buying = useLive(listenAsBuyer, [uid]);
  const selling = useLive(listenAsSeller, [uid]);
  const mine = useLive(listenToMyListings, [uid]);

  // Buyers also need the current state of each item they asked about, to show
  // "On hold for another buyer" or "Item already taken".
  const pendingIds = useMemo(
    () => [...new Set(buying.rows.filter((r) => r.status === "pending").map((r) => r.listingId))].sort().join(","),
    [buying.rows]
  );
  const [watched, setWatched] = useState({});
  useEffect(() => {
    if (!pendingIds) return;
    const unsubs = pendingIds.split(",").map((id) =>
      listenToListing(
        id,
        (l) => setWatched((w) => ({ ...w, [id]: l || { status: "removed" } })),
        () => {}
      )
    );
    return () => unsubs.forEach((u) => u());
  }, [pendingIds]);

  const myListingsById = useMemo(() => Object.fromEntries(mine.rows.map((l) => [l.id, l])), [mine.rows]);

  const buyerRequests = useMemo(
    () => buying.rows.map((r) => ({ ...r, view: effectiveStatus(r, watched[r.listingId]) })),
    [buying.rows, watched]
  );
  const sellerRequests = useMemo(
    () => selling.rows.map((r) => ({ ...r, view: effectiveStatus(r, myListingsById[r.listingId]) })),
    [selling.rows, myListingsById]
  );

  // How many requests are waiting on this person, for the badges in the header.
  const sellerTurn = sellerRequests.filter(
    (r) => r.view === "pending" || (r.view === "accepted" && !r.sellerConfirmed)
  ).length;
  const buyerTurn = buyerRequests.filter((r) => r.view === "accepted" && !r.buyerConfirmed).length;
  const draftCount = mine.rows.filter((l) => l.status === "draft").length;

  const value = {
    buying: { ...buying, rows: buyerRequests },
    selling: { ...selling, rows: sellerRequests },
    mine,
    sellerTurn,
    buyerTurn,
    draftCount,
  };
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  return useContext(DataContext);
}
