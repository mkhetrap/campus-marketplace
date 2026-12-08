# Campus Marketplace: Checkpoint 5 implementation

Team 18 (mk5181, hj2705, cf3084, yk3228) · COMS W4170 User Interface Design, Fall 2026

A secondhand clothing marketplace for verified Columbia and Barnard students, with pickup at public spots on campus.

## Links

- **StackBlitz project:** PASTE_STACKBLITZ_PROJECT_LINK
- **Working preview:** PASTE_PREVIEW_LINK

## How to open and run

1. Open the StackBlitz project link. StackBlitz installs the packages and starts the app on its own (`npm install`, then `npm run dev`).
2. Or open the preview link directly.
3. Choose **Create account** and use a `@columbia.edu` or `@barnard.edu` email. You'll get a confirmation email. Click the link, then choose **I've confirmed my email**.

To see the error states, add `?fail=load` or `?fail=save` to the preview URL before the `#`, for example `https://…/?fail=save#/sell`. A yellow strip at the top shows that test mode is on.

## The three core screens

| Screen | Route | What it does |
|---|---|---|
| **Buy** (Figma Screen 1) | `#/` | Live list of available items, with a category filter and a detail view showing all photos. "I'm interested" sends a request and shows a confirmation banner. The button then changes to "Interest sent", which opens a menu with Undo. |
| **Sell** | `#/sell` | Four sections (Add your photos, Tell us about your item, Set your price, Meet right around here) with a live preview. Error messages appear under each field. Publish leads to a confirmation page; Save draft leads to Drafts. |
| **Request & pickup** (Figma Screens 2–4) | `#/sell/requests` (seller), `#/my-requests` (buyer) | Screen 2: the seller accepts or declines (with a "Decline this request?" confirmation). Accepting holds the item and closes every other request for it. Screen 3: both people confirm a pickup spot and time; either can suggest a change or cancel. The seller marks the item picked up. Screen 4: the other buyers see "Item already taken". |

Navigation follows Figma: the header has only **Buy** and **Sell**, with small sub-tabs under each. Buy has Browse and My requests; Sell has New listing, Requests and Drafts.

Supporting screens: sign-in and email confirmation, Drafts (`#/drafts`), and the publish confirmation page (`#/published/:id`).

Every screen shows what's happening with its data:
- **Loading:** skeleton cards or a spinner.
- **Saving:** buttons change to "Publishing…", "Sending…" and so on, and are disabled while the save runs.
- **Failures:** a message with a **Try again** button. A failed save keeps everything the person entered. If the connection drops, the app stops waiting after 12 seconds and says so.
- **Empty:** a message for an empty Buy page, no drafts, or no requests.

## Tools

- React 19 and Vite, built with the course's StackBlitz React/Vite pathway
- React Router (hash routing, so the preview link works without server setup)
- Firebase on the no-cost Spark plan with no billing account:
  - **Firestore** for listings, photos and requests
  - **Authentication** (Email/Password) for school-email sign-in with a verification link
- No Firebase Storage. Photos are resized in the browser (900 px, JPEG) and stored in a Firestore document, under the 1 MB document limit.

## Data model

- `listings/{id}`: one item. `status` is `draft`, `available`, `on_hold`, `sold` or `removed`. `holdRequestId` names the buyer the item is held for.
- `listingPhotos/{id}`: the full-size photos, kept apart so the Buy page loads quickly.
- `requests/{listingId}_{buyerUid}`: one request per buyer per item. `status` is `pending`, `accepted`, `scheduled`, `completed`, `declined` or `cancelled`. `history` records each step with a timestamp.
- "On hold for another buyer" and "Item already taken" aren't stored. They're worked out from the listing's status.

Security rules are in `firestore.rules`:
- Only verified school emails can read or write.
- Drafts are private to the seller.
- Only the buyer and seller can see a request, including each other's email.
- Only the seller can accept, decline or complete a request.
- The held buyer may only release the hold.

## Measuring the evaluation

Each request's `history` holds every step (`pending`, `accepted`, `confirmed`, `rescheduled`, `scheduled`, `completed`, `cancelled`) with a timestamp. From it you can count how many requests go from "I'm interested" to an agreed pickup (`scheduled`), and how long that takes.

Listings and requests made by team accounts are flagged `teamListing` / `teamBuyer` (the emails are listed in `src/firebaseConfig.js`). Leave them out when you count results.

Use participant IDs (P1, P2, …), not emails, in anything you submit.

## Acknowledgments

- React, React Router, Vite and the Firebase JavaScript SDK (open source, used through npm).
- No other third-party code.
- AI assistance: PASTE YOUR TEAM'S PROCESS NOTE. Name the tool, what you supplied (design doc, feedback, Figma decisions), what it contributed, and what you changed, tested and verified.
