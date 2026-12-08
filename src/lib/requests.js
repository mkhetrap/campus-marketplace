import {
  Timestamp,
  arrayUnion,
  collection,
  doc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from "firebase/firestore";
import { auth, db } from "./firebase";
import { FAIL_MODE, SimulatedError, maybeFailSave, withTimeout } from "./simulate";
import { ACTIVE_REQUEST } from "./constants";
import { TEAM_EMAILS } from "../firebaseConfig";

/*
  requests/{listingId}_{buyerUid}      (one request per buyer per item)
    listingId, listingTitle, listingPrice, listingFree, listingCover, listingSize, listingCondition
    sellerUid, sellerEmail, buyerUid, buyerEmail, teamBuyer
    status: "pending" | "accepted" | "scheduled" | "completed" | "declined" | "cancelled" | "taken"
    pickupSpot, pickupDate, pickupTime     (the current pickup proposal)
    proposedBy: "buyer" | "seller" | null
    buyerConfirmed, sellerConfirmed
    history: [{ status, by, at }]          (used to measure interest → agreed pickup)
    createdAt, updatedAt

  When the seller accepts one buyer, every other pending request for that item
  becomes "taken" (Figma Screen 2, Action 11). A pending request also shows as
  "taken" if the item is later sold or removed.
*/

function unavailable(message) {
  const err = new Error(message);
  err.code = "unavailable-item";
  return err;
}

function step(status, by) {
  return { status, by, at: Timestamp.now() };
}

function listen(q, onData, onError) {
  if (FAIL_MODE === "load") {
    const t = setTimeout(() => onError(new SimulatedError("load")), 900);
    return () => clearTimeout(t);
  }
  return onSnapshot(q, (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), onError);
}

export function listenAsBuyer(onData, onError) {
  return listen(
    query(collection(db, "requests"), where("buyerUid", "==", auth.currentUser.uid)),
    onData,
    onError
  );
}

export function listenAsSeller(onData, onError) {
  return listen(
    query(collection(db, "requests"), where("sellerUid", "==", auth.currentUser.uid)),
    onData,
    onError
  );
}

export function listenToListing(id, onData, onError) {
  return onSnapshot(
    doc(db, "listings", id),
    (snap) => onData(snap.exists() ? { id: snap.id, ...snap.data() } : null),
    onError
  );
}

export function effectiveStatus(req, listing) {
  if (req.status !== "pending" || !listing) return req.status;
  if (listing.status === "sold" || listing.status === "removed") return "taken";
  if (listing.status === "on_hold" && listing.holdRequestId !== req.id) return "taken";
  return "pending";
}

async function run(fn) {
  const fail = maybeFailSave();
  if (fail) await fail;
  return withTimeout(runTransaction(db, fn));
}

// Buyer taps "I'm interested".
export function sendInterest(listing) {
  const user = auth.currentUser;
  const listingRef = doc(db, "listings", listing.id);
  const reqRef = doc(db, "requests", `${listing.id}_${user.uid}`);

  return run(async (tx) => {
    const [lSnap, rSnap] = [await tx.get(listingRef), await tx.get(reqRef)];
    const l = lSnap.data();
    if (!lSnap.exists() || l.status === "sold" || l.status === "removed")
      throw unavailable("Sorry, this item is no longer available.");
    if (l.status === "on_hold") throw unavailable("Someone else is picking this up. It's on hold for now.");
    if (l.sellerUid === user.uid) throw unavailable("This is your own listing.");

    const existing = rSnap.exists() ? rSnap.data() : null;
    if (existing && ACTIVE_REQUEST.includes(existing.status)) return; // already sent

    tx.set(reqRef, {
      listingId: listing.id,
      listingTitle: l.title,
      listingPrice: l.price,
      listingFree: !!l.free,
      listingCover: l.cover || null,
      listingSize: l.size || "",
      listingCondition: l.condition || "",
      sellerUid: l.sellerUid,
      sellerEmail: l.sellerEmail,
      buyerUid: user.uid,
      buyerEmail: user.email,
      teamBuyer: TEAM_EMAILS.includes(user.email.toLowerCase()),
      status: "pending",
      pickupSpot: l.pickupSpot,
      pickupDate: l.pickupDate,
      pickupTime: l.earliestTime,
      proposedBy: null,
      buyerConfirmed: false,
      sellerConfirmed: false,
      history: [...(existing?.history || []), step("pending", "buyer")],
      createdAt: existing?.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });
}

// Buyer withdraws interest before the seller accepts.
export function cancelInterest(req) {
  const reqRef = doc(db, "requests", req.id);
  return run(async (tx) => {
    const r = (await tx.get(reqRef)).data();
    if (r.status !== "pending") throw unavailable("This request has already moved on. Refresh to see where it is.");
    tx.update(reqRef, {
      status: "cancelled",
      history: arrayUnion(step("cancelled", "buyer")),
      updatedAt: serverTimestamp(),
    });
  });
}

// Seller accepts one buyer: the item goes on hold for them, and the seller's
// listed spot and time become the first pickup proposal.
// Every other buyer still waiting on the same item is told it's taken.
// others: the seller's other pending requests for this listing.
export function acceptRequest(req, others = []) {
  const listingRef = doc(db, "listings", req.listingId);
  const reqRef = doc(db, "requests", req.id);
  return run(async (tx) => {
    const otherSnaps = [];
    for (const o of others) {
      const ref = doc(db, "requests", o.id);
      otherSnaps.push({ ref, snap: await tx.get(ref) });
    }
    const [lSnap, rSnap] = [await tx.get(listingRef), await tx.get(reqRef)];
    const l = lSnap.data();
    const r = rSnap.data();
    if (r.status !== "pending") throw unavailable("This buyer cancelled their request.");
    if (l.status !== "available")
      throw unavailable("You're already holding this item for another buyer. Cancel that pickup first.");
    tx.update(listingRef, { status: "on_hold", holdRequestId: req.id, updatedAt: serverTimestamp() });
    tx.update(reqRef, {
      status: "accepted",
      pickupSpot: l.pickupSpot,
      pickupDate: l.pickupDate,
      pickupTime: l.earliestTime,
      proposedBy: "seller",
      sellerConfirmed: true,
      buyerConfirmed: false,
      history: arrayUnion(step("accepted", "seller")),
      updatedAt: serverTimestamp(),
    });
    for (const { ref, snap } of otherSnaps) {
      if (snap.exists() && snap.data().status === "pending") {
        tx.update(ref, {
          status: "taken",
          history: arrayUnion(step("taken", "seller")),
          updatedAt: serverTimestamp(),
        });
      }
    }
  });
}

export function declineRequest(req) {
  const reqRef = doc(db, "requests", req.id);
  return run(async (tx) => {
    const r = (await tx.get(reqRef)).data();
    if (r.status !== "pending") throw unavailable("This request has already moved on.");
    tx.update(reqRef, {
      status: "declined",
      history: arrayUnion(step("declined", "seller")),
      updatedAt: serverTimestamp(),
    });
  });
}

// role: "buyer" | "seller". Confirms the current proposal; when both have
// confirmed, the pickup is agreed.
export function confirmPickup(req, role) {
  const reqRef = doc(db, "requests", req.id);
  return run(async (tx) => {
    const r = (await tx.get(reqRef)).data();
    if (r.status !== "accepted") throw unavailable("This pickup has changed. Take another look.");
    const mine = role === "buyer" ? "buyerConfirmed" : "sellerConfirmed";
    const theirs = role === "buyer" ? "sellerConfirmed" : "buyerConfirmed";
    const agreed = r[theirs] === true;
    tx.update(reqRef, {
      [mine]: true,
      status: agreed ? "scheduled" : "accepted",
      history: arrayUnion(step(agreed ? "scheduled" : "confirmed", role)),
      updatedAt: serverTimestamp(),
    });
  });
}

// Suggest a different spot or time. The other person has to confirm it again.
export function proposePickup(req, role, { pickupSpot, pickupDate, pickupTime }) {
  const reqRef = doc(db, "requests", req.id);
  return run(async (tx) => {
    const r = (await tx.get(reqRef)).data();
    if (r.status !== "accepted" && r.status !== "scheduled")
      throw unavailable("This pickup can't be changed any more.");
    tx.update(reqRef, {
      pickupSpot,
      pickupDate,
      pickupTime,
      proposedBy: role,
      buyerConfirmed: role === "buyer",
      sellerConfirmed: role === "seller",
      status: "accepted",
      history: arrayUnion(step("rescheduled", role)),
      updatedAt: serverTimestamp(),
    });
  });
}

// Either person calls off an accepted or agreed pickup. The item goes back on the Buy page.
export function cancelPickup(req, role) {
  const listingRef = doc(db, "listings", req.listingId);
  const reqRef = doc(db, "requests", req.id);
  return run(async (tx) => {
    const [lSnap, rSnap] = [await tx.get(listingRef), await tx.get(reqRef)];
    const r = rSnap.data();
    if (r.status !== "accepted" && r.status !== "scheduled")
      throw unavailable("This pickup has already ended.");
    if (lSnap.exists() && lSnap.data().holdRequestId === req.id && lSnap.data().status === "on_hold") {
      tx.update(listingRef, { status: "available", holdRequestId: null, updatedAt: serverTimestamp() });
    }
    tx.update(reqRef, {
      status: "cancelled",
      history: arrayUnion(step("cancelled", role)),
      updatedAt: serverTimestamp(),
    });
  });
}

// Seller marks the handoff done. The listing is sold; other buyers see "Item already taken".
export function markPickedUp(req) {
  const listingRef = doc(db, "listings", req.listingId);
  const reqRef = doc(db, "requests", req.id);
  return run(async (tx) => {
    const r = (await tx.get(reqRef)).data();
    if (r.status !== "scheduled") throw unavailable("Agree on a pickup before marking it as picked up.");
    tx.update(listingRef, { status: "sold", updatedAt: serverTimestamp() });
    tx.update(reqRef, {
      status: "completed",
      history: arrayUnion(step("completed", "seller")),
      updatedAt: serverTimestamp(),
    });
  });
}
