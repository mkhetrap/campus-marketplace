# Campus Marketplace: Checkpoint 5 implementation

Team 18 (mk5181, hj2705, cf3084, yk3228) · COMS W4170 User Interface Design, Fall 2026

A secondhand clothing marketplace for verified Columbia and Barnard students, with pickup at public spots on campus.

## Links

- **StackBlitz project:** https://stackblitz.com/github/mkhetrap/campus-marketplace/tree/main/campus-marketplace-final
- **Working preview:** https://stackblitz.com/github/mkhetrap/campus-marketplace/tree/main/campus-marketplace-final?embed=1&view=preview&hideNavigation=1

Both links always load the latest code from the `campus-marketplace-final/` folder of our GitHub repo (github.com/mkhetrap/campus-marketplace). The project is a React/Vite app imported into StackBlitz from GitHub.

## How to open and run

1. Open the preview link (or the project link). StackBlitz installs the packages and starts the app on its own (`npm install`, then `npm run dev`). The first load takes 30 to 60 seconds.
2. **Sign in.** The seller test account's login is in our CourseWorks submission comment, kept out of this public README. The app asks you to sign in again each time the StackBlitz preview restarts, because each run gets a new web address.
3. **Seller side:** sign in as the seller test account and open **Sell ⌄ → Requests**. A request is waiting there, so you can accept or decline it, then agree on a pickup.
4. **Buyer side:** sign in with your own account and open **Buy ⌄ → My requests**. Requests sent from it have been accepted, so the pickup step is waiting.
5. Or choose **Create account** with any `@columbia.edu` or `@barnard.edu` email. You'll get a confirmation email. Click the link, then choose **I've confirmed my email**.

To see the error states, add `?fail=load` or `?fail=save` to the preview's address before the `#`, for example `https://…/?fail=save#/sell`. A yellow strip at the top shows that test mode is on.

## Changes after the CP5 draft feedback

- **Navigation:**
  - Buy and Sell are two big tabs. Hovering or clicking a tab opens a menu of its pages (Buy: Browse, My requests; Sell: New listing, Requests, Drafts). Clicking the tab itself doesn't change pages, and the menu closes when you move away.
  - The current tab is bold and underlined. Each section has its own color: blue for Buy, green for Sell.
  - The category filters are gray "Filter by category" chips, so they no longer look like tabs.
- **Headlines:** they now say what the app is for ("Buy clothes safely from students at your university").
- **Categories:** Outerwear, Shoes (US sizes 4 to 15) and Accessories were added; P5 asked for shoes.
- **"Listed today / 3 days ago"** on each card, a result of testing.
- **"Open to offers" removed,** because buyers had no way to make an offer.
- **Security rules:** reading a request that doesn't exist yet is allowed, so the first "I'm interested" works.

## The three core screens

| Screen | Route | What it does |
|---|---|---|
| **Buy** (Figma Screen 1) | `#/` | Live list of available items, with a category filter and a detail view showing all photos. "I'm interested" sends a request and shows a confirmation banner. The button then changes to "Interest sent", which opens a menu with Undo. |
| **Sell** | `#/sell` | Four sections (Add your photos, Tell us about your item, Set your price, Meet right around here) with a live preview. Error messages appear under each field. Publish leads to a confirmation page; Save draft leads to Drafts. |
| **Request & pickup** (Figma Screens 2–4) | `#/sell/requests` (seller), `#/my-requests` (buyer) | Screen 2: the seller accepts or declines (with a "Decline this request?" confirmation). Accepting holds the item and closes every other request for it. Screen 3: both people confirm a pickup spot and time; either can suggest a change or cancel. The seller marks the item picked up. Screen 4: the other buyers see "Item already taken". |

Supporting screens: sign-in and email confirmation, Drafts (`#/sell/drafts`), and the publish confirmation page (`#/published/:id`).

Every screen shows what's happening with its data:
- **Loading:** skeleton cards or a spinner.
- **Saving:** buttons change to "Publishing…", "Sending…" and so on, and are disabled while the save runs.
- **Failures:** a message with a **Try again** button. A failed save keeps everything the person entered. If the connection drops, the app stops waiting after 12 seconds and says so.
- **Empty:** a message for an empty Buy page, no drafts, or no requests.

## Who the design leaves out

- **Fixed after testing:** P5 asked for shoes, and sneakers had been listed under "Bottoms", so we added Shoes (US 4–15), Outerwear and Accessories.
- **Sizes:** nothing beyond XXL, size 16 or a 36" waist, and no petite, tall or men's waist × inseam sizing.
- **International students:** no UK or EU sizes, and shoe sizes don't say men's or women's.
- **Cultural and formal wear:** no category fits; an "Other" category would help.
- **Students outside Morningside:**
  - Sign-in rejects subdomain emails like @tc.columbia.edu.
  - Incoming students can't sign up until they get a school email, at move-in, when we most wanted them.
  - All pickup spots are on Morningside.

## Privacy: who sees whose email

- **No private messaging,** for safety. Contact is by school email only.
- **The seller** sees a buyer's email once that buyer requests their item.
- **The buyer** sees the seller's email only after the seller accepts.
- **No phone numbers, addresses, bank details or SSN,** and pickup only at public campus spots.
- **Security rules:** only the buyer and seller can read a request, and drafts are visible only to their seller.
- **Known gap:** the seller's email is stored with the listing, so a technical user could read it before acceptance. Next step: store it only on the request.
- **Trade-off:** UNIs reveal some identity, which we accepted for the accountability of verified students.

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
- `requests/{listingId}_{buyerUid}`: one request per buyer per item. `status` is `pending`, `accepted`, `scheduled`, `completed`, `declined`, `cancelled` or `taken`. `history` records each step with a timestamp.
- When a seller accepts one buyer, every other pending request for that item becomes `taken`.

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
- AI assistance: We used claude and chatGPT for editing code and debugging. We also used it to confirm we had met various parts of the assignment.
