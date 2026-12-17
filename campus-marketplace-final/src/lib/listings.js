import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from "firebase/firestore";
import { auth, db } from "./firebase";
import { FAIL_MODE, SimulatedError, maybeFailSave, withTimeout } from "./simulate";
import { TEAM_EMAILS } from "../firebaseConfig";

/*
  listings/{listingId}
    sellerUid, sellerEmail, teamListing
    title, category, condition, size, brand, description
    price (number), openToOffers, free
    pickupSpot, pickupDate ("YYYY-MM-DD"), earliestTime ("HH:MM"), pickupNotes
    cover (small data URL), photoCount
    status: "draft" | "available" | "on_hold" | "sold" | "removed"
    holdRequestId (request currently holding the item, or null)
    createdAt, updatedAt, publishedAt

  listingPhotos/{listingId}
    sellerUid, photos: [data URL, ...]   (kept apart so the Buy page loads quickly)
*/

// Calls onData(listings) / onError(err). Returns an unsubscribe function.
function listen(q, onData, onError) {
  if (FAIL_MODE === "load") {
    const t = setTimeout(() => onError(new SimulatedError("load")), 900);
    return () => clearTimeout(t);
  }
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    onError
  );
}

export function listenToMarketplace(onData, onError) {
  const q = query(collection(db, "listings"), where("status", "in", ["available", "on_hold"]));
  return listen(
    q,
    (rows) => onData(rows.sort((a, b) => millis(b.publishedAt) - millis(a.publishedAt))),
    onError
  );
}

export function listenToMyListings(onData, onError) {
  const q = query(collection(db, "listings"), where("sellerUid", "==", auth.currentUser.uid));
  return listen(
    q,
    (rows) => onData(rows.sort((a, b) => millis(b.updatedAt) - millis(a.updatedAt))),
    onError
  );
}

export async function getListingWithPhotos(id) {
  if (FAIL_MODE === "load") throw new SimulatedError("load");
  const [listingSnap, photosSnap] = await withTimeout(
    Promise.all([getDoc(doc(db, "listings", id)), getDoc(doc(db, "listingPhotos", id))])
  );
  if (!listingSnap.exists()) return null;
  return {
    id,
    ...listingSnap.data(),
    photos: photosSnap.exists() ? photosSnap.data().photos : [],
  };
}

export async function getPhotos(id) {
  if (FAIL_MODE === "load") throw new SimulatedError("load");
  const snap = await withTimeout(getDoc(doc(db, "listingPhotos", id)));
  return snap.exists() ? snap.data().photos : [];
}

// form: the Sell form state. photos: [{ full, thumb }], cover first.
// status: "draft" or "available". id: existing listing id or null.
export async function saveListing({ id, form, photos, status }) {
  const fail = maybeFailSave();
  if (fail) await fail;

  const user = auth.currentUser;
  const ref = id ? doc(db, "listings", id) : doc(collection(db, "listings"));
  const free = !!form.free;
  const data = {
    sellerUid: user.uid,
    sellerEmail: user.email,
    teamListing: TEAM_EMAILS.includes(user.email.toLowerCase()),
    title: form.title.trim(),
    category: form.category,
    condition: form.condition,
    size: form.size,
    brand: form.brand.trim(),
    description: form.description.trim(),
    price: free ? 0 : Number(form.price) || 0,
    openToOffers: false, // removed from the form: buyers had no way to make an offer
    free,
    pickupSpot: form.pickupSpot,
    pickupDate: form.pickupDate,
    earliestTime: form.earliestTime,
    pickupNotes: form.pickupNotes.trim(),
    cover: photos[0]?.thumb || null,
    photoCount: photos.length,
    status,
    holdRequestId: null,
    updatedAt: serverTimestamp(),
  };
  if (!id) data.createdAt = serverTimestamp();
  if (status === "available") data.publishedAt = serverTimestamp();

  const batch = writeBatch(db);
  batch.set(ref, data, { merge: true });
  batch.set(doc(db, "listingPhotos", ref.id), {
    sellerUid: user.uid,
    photos: photos.map((p) => p.full),
  });
  await withTimeout(batch.commit());
  return ref.id;
}

export async function deleteDraft(id) {
  const fail = maybeFailSave();
  if (fail) await fail;
  const batch = writeBatch(db);
  batch.delete(doc(db, "listingPhotos", id));
  batch.delete(doc(db, "listings", id));
  await withTimeout(batch.commit());
}

export async function removeListing(id) {
  const fail = maybeFailSave();
  if (fail) await fail;
  const batch = writeBatch(db);
  batch.update(doc(db, "listings", id), { status: "removed", updatedAt: serverTimestamp() });
  await withTimeout(batch.commit());
}

export function millis(ts) {
  if (!ts) return Date.now(); // pending server timestamp: treat as "now"
  return typeof ts.toMillis === "function" ? ts.toMillis() : Number(ts);
}

