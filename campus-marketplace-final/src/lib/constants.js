export const SCHOOL_EMAIL = /^[^\s@]+@(columbia|barnard)\.edu$/i;

// Shoes, Outerwear and Accessories were added after CP5 testing (P5 asked for shoes,
// and there was no category or size that fit them).
export const CATEGORIES = ["Tops", "Dresses", "Pants", "Bottoms", "Outerwear", "Shoes", "Accessories"];

const LETTER_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];
const NUMBER_SIZES = ["00", "0", "2", "4", "6", "8", "10", "12", "14", "16"];
const WAIST_SIZES = Array.from({ length: 14 }, (_, i) => String(23 + i)); // 23–36

// US shoe sizes 4 to 15, in half sizes.
const SHOE_SIZES = Array.from({ length: 23 }, (_, i) => String(4 + i / 2));

export function sizesFor(category) {
  if (category === "Shoes") return SHOE_SIZES;
  if (category === "Accessories") return ["One size", ...LETTER_SIZES];
  if (category === "Pants" || category === "Bottoms") {
    return [...LETTER_SIZES, ...NUMBER_SIZES, ...WAIST_SIZES];
  }
  return LETTER_SIZES;
}

export const CONDITIONS = ["New with tags", "Like new", "Good", "Fair"];

// From the CP4 revisions: a short list of public campus spots (no free text).
export const PICKUP_SPOTS = [
  "Bottom of Low Steps",
  "In front of Butler Library",
  "116th Street main gates",
  "Lerner Hall front desk",
];

export const MAX_PHOTOS = 6;
export const MIN_PHOTOS = 2;
export const MAX_PRICE = 500;

// Request statuses, in the order a request usually moves through them.
export const REQUEST_LABELS = {
  pending: "Waiting for the seller",
  waiting: "Item already taken",
  accepted: "Agree on a pickup",
  scheduled: "Pickup agreed",
  completed: "Picked up",
  declined: "Declined",
  cancelled: "Cancelled",
  taken: "Item already taken",
};
// The seller sees the same states in their own words.
export const SELLER_LABELS = { ...REQUEST_LABELS, pending: "Waiting for your reply" };

export const ACTIVE_REQUEST = ["pending", "accepted", "scheduled"];

// Earliest pickup time options, 8:00 AM to 9:00 PM in half hours (Figma shows a dropdown).
export const PICKUP_TIMES = Array.from({ length: 27 }, (_, i) => {
  const h = 8 + Math.floor(i / 2);
  return `${String(h).padStart(2, "0")}:${i % 2 ? "30" : "00"}`;
});
