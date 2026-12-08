import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Hero, StatusStrip } from "../components/Hero";
import { Heart, ImageIcon, Shield } from "../components/Icons";
import ListingCard from "../components/ListingCard";
import { Banner, InlineError, LoadError, Spinner } from "../components/Status";
import { useAuth } from "../lib/auth";
import { CATEGORIES, CONDITIONS, MAX_PHOTOS, MAX_PRICE, MIN_PHOTOS, PICKUP_SPOTS, PICKUP_TIMES, sizesFor } from "../lib/constants";
import { timeLabel, todayISO } from "../lib/format";
import { PHOTO_BUDGET, photosSize, preparePhoto, thumbFromDataUrl } from "../lib/images";
import { getListingWithPhotos, saveListing } from "../lib/listings";
import { friendlyError } from "../lib/simulate";

const EMPTY = {
  title: "",
  category: "",
  condition: "",
  size: "",
  brand: "",
  description: "",
  price: "",
  openToOffers: false,
  free: false,
  pickupSpot: "",
  pickupDate: "",
  earliestTime: "",
  pickupNotes: "",
  accurate: false,
};

// Publishing error messages, shown right under the field they belong to (Figma annotation 29).
function validate(form, photos, mode) {
  const e = {};
  if (!form.title.trim()) e.title = "Add a title, like “Black wool coat”.";
  if (mode === "draft") return e;
  if (photos.length < MIN_PHOTOS) e.photos = `Add at least ${MIN_PHOTOS} photos so buyers can check the condition.`;
  if (!form.category) e.category = "Choose a category.";
  if (!form.condition) e.condition = "Choose the condition.";
  if (!form.description.trim()) e.description = "Add a short description: fit, measurements, and any signs of wear.";
  const price = Number(form.price);
  if (!form.free && (!form.price || !(price >= 1) || price > MAX_PRICE))
    e.price = `Enter a price from $1 to $${MAX_PRICE}, or choose “Give it away for free”.`;
  if (!form.pickupSpot) e.pickupSpot = "Choose a pickup spot on campus.";
  if (!form.pickupDate) e.pickupDate = "Choose the first day you can meet.";
  else if (form.pickupDate < todayISO()) e.pickupDate = "Choose today or a later date.";
  if (!form.earliestTime) e.earliestTime = "Choose the earliest time you can meet.";
  if (!form.accurate) e.accurate = "Confirm that your listing is accurate before publishing.";
  return e;
}

const FIELD_ORDER = ["photos", "title", "category", "condition", "description", "price", "pickupSpot", "pickupDate", "earliestTime", "accurate"];

export default function Sell() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [photos, setPhotos] = useState([]); // [{ full, thumb }], cover first
  const [errors, setErrors] = useState({});
  const [banner, setBanner] = useState(""); // save failures
  const [showFix, setShowFix] = useState(null); // "draft" | "publish" after a failed check
  const [saving, setSaving] = useState(null); // "draft" | "publish" | null
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [load, setLoad] = useState({ loading: !!id, error: null, notEditable: false });
  const [attempt, setAttempt] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInput = useRef(null);

  // Reopening a draft.
  useEffect(() => {
    if (!id) {
      setForm(EMPTY);
      setPhotos([]);
      setLoad({ loading: false, error: null, notEditable: false });
      return;
    }
    let live = true;
    setLoad({ loading: true, error: null, notEditable: false });
    getListingWithPhotos(id)
      .then(async (l) => {
        if (!live) return;
        if (!l || l.sellerUid !== user.uid || l.status !== "draft") {
          setLoad({ loading: false, error: null, notEditable: true });
          return;
        }
        const restored = await Promise.all(l.photos.map(async (full) => ({ full, thumb: await thumbFromDataUrl(full) })));
        if (!live) return;
        setForm({ ...EMPTY, ...pick(l), price: l.free ? "" : String(l.price || ""), accurate: false });
        setPhotos(restored);
        setLoad({ loading: false, error: null, notEditable: false });
      })
      .catch((error) => live && setLoad({ loading: false, error, notEditable: false }));
    return () => {
      live = false;
    };
  }, [id, user.uid, attempt]);

  function set(field, value) {
    setDirty(true);
    setForm((f) => {
      const next = { ...f, [field]: value };
      if (field === "category" && !sizesFor(value).includes(f.size)) next.size = "";
      if (field === "free" && value) next.openToOffers = false;
      return next;
    });
    if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }));
  }

  async function addPhotos(files) {
    setPhotoError("");
    const room = MAX_PHOTOS - photos.length;
    const list = Array.from(files).slice(0, room);
    if (files.length > room) setPhotoError(`You can add up to ${MAX_PHOTOS} photos. We added the first ${room}.`);
    if (!list.length) return;
    setPhotoBusy(true);
    try {
      const prepared = [];
      for (const f of list) prepared.push(await preparePhoto(f));
      const next = [...photos, ...prepared];
      if (photosSize(next) > PHOTO_BUDGET) {
        setPhotoError("These photos are too large together. Remove one, or use smaller photos.");
        return;
      }
      setPhotos(next);
      setDirty(true);
      if (next.length >= MIN_PHOTOS) setErrors((e) => ({ ...e, photos: undefined }));
    } catch (e) {
      setPhotoError(e.userMessage || "We couldn't add that photo. Try a different one.");
    } finally {
      setPhotoBusy(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  function makeCover(i) {
    setPhotos((p) => [p[i], ...p.filter((_, j) => j !== i)]);
    setDirty(true);
  }
  function removePhoto(i) {
    setPhotos((p) => p.filter((_, j) => j !== i));
    setDirty(true);
  }

  async function submit(mode) {
    const e = validate(form, photos, mode);
    setErrors(e);
    const count = Object.keys(e).length;
    if (count) {
      setShowFix(mode);
      const first = FIELD_ORDER.find((f) => e[f]) || "title";
      document.getElementById(`field-${first}`)?.focus();
      return;
    }
    setShowFix(null);
    setBanner("");
    setSaving(mode);
    try {
      const savedId = await saveListing({
        id,
        form,
        photos,
        status: mode === "draft" ? "draft" : "available",
      });
      setDirty(false);
      if (mode === "draft") navigate("/sell/drafts", { state: { flash: `Draft “${form.title.trim()}” saved.` } });
      else navigate(`/published/${savedId}`);
    } catch (err) {
      setBanner(
        `${friendlyError(err, mode === "draft" ? "save your draft" : "publish your listing")} Everything you entered is still here.`
      );
    } finally {
      setSaving(null);
    }
  }

  function cancel() {
    if (dirty && !window.confirm("Leave without saving? Your changes will be lost.")) return;
    navigate(id ? "/sell/drafts" : "/");
  }

  const preview = useMemo(
    () => ({
      ...form,
      price: Number(form.price) || 0,
      cover: photos[0]?.thumb,
      photoCount: photos.length,
    }),
    [form, photos]
  );

  if (load.loading)
    return (
      <main className="page">
        <div className="state-box">
          <Spinner /> Loading your draft…
        </div>
      </main>
    );
  if (load.error)
    return (
      <main className="page">
        <LoadError what="your draft" error={load.error} onRetry={() => setAttempt((a) => a + 1)} />
      </main>
    );
  if (load.notEditable)
    return (
      <main className="page">
        <div className="state-box">
          <h2>This draft can't be opened.</h2>
          <p>It may have been published or deleted.</p>
          <Link className="btn btn-primary" to="/sell/drafts">
            Back to Drafts
          </Link>
        </div>
      </main>
    );

  const sizes = sizesFor(form.category);
  const busy = !!saving;
  // Counts down as the seller fixes each field, and disappears at zero.
  const remaining = Object.values(errors).filter(Boolean).length;
  const fixMessage =
    showFix && remaining > 0
      ? showFix === "draft"
        ? "Add a title before saving your draft."
        : `Fix ${remaining} ${remaining === 1 ? "thing" : "things"} below before publishing.`
      : "";

  return (
    <main className="page">
      <Hero
        title={<>Your next chapter.<br />Their next good find.</>}
        blurb={<>Make a little room. Pass something on.<br />List it here, meet right around campus.</>}
      />
      <StatusStrip
        lead={id ? "Edit your draft" : "Create a listing"}
        rest={["Draft · Only you can see this"]}
        right="Local pickup · No listing fees"
      />

      <div className="sell-layout">
        <form className="sell-form" onSubmit={(e) => e.preventDefault()} noValidate>
          {/* 01 Photos */}
          <section className="form-card" aria-labelledby="s-photos">
            <SectionTitle n="01" id="s-photos" title="Add your photos" sub="A good first photo helps your item find its next home." />
            <div className="photo-row">
              {photos.map((p, i) => (
                <div key={i} className="photo-thumb">
                  <img src={p.thumb} alt={`Photo ${i + 1}`} />
                  {i === 0 ? (
                    <span className="cover-tag">COVER</span>
                  ) : (
                    <button type="button" className="make-cover" onClick={() => makeCover(i)}>
                      Make cover
                    </button>
                  )}
                  <button type="button" className="remove-photo" onClick={() => removePhoto(i)} aria-label={`Remove photo ${i + 1}`}>
                    ×
                  </button>
                </div>
              ))}
              {photos.length < MAX_PHOTOS && (
                <div
                  className={`drop-zone${errors.photos ? " invalid" : ""}${dragOver ? " over" : ""}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(false);
                    addPhotos(e.dataTransfer.files);
                  }}
                >
                  {photoBusy ? (
                    <p>
                      <Spinner label="Preparing photos" /> Preparing photos…
                    </p>
                  ) : (
                    <>
                      <ImageIcon />
                      <p>Drag photos here, or choose from your device</p>
                      <button
                        type="button"
                        id="field-photos"
                        className="btn btn-secondary small"
                        onClick={() => fileInput.current.click()}
                        disabled={busy}
                        aria-describedby={errors.photos ? "err-photos" : undefined}
                      >
                        Add photos
                      </button>
                      <p className="help">JPG, PNG or HEIC · Up to 10 MB each</p>
                    </>
                  )}
                </div>
              )}
            </div>
            <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={(e) => addPhotos(e.target.files)} />
            <div className="counter-row">
              <span>
                {photos.length} of {MAX_PHOTOS} photos added · First photo is your cover
              </span>
              <span>Show the details. Include any wear.</span>
            </div>
            <InlineError id="err-photos">{errors.photos || photoError}</InlineError>
          </section>

          {/* 02 Item details */}
          <section className="form-card" aria-labelledby="s-details">
            <SectionTitle n="02" id="s-details" title="Tell us about your item" sub="The details you'd want to know before making it yours. * Required" />
            <Field label="Item title *" name="title" error={errors.title} help="Keep it clear and specific. Include the brand if you know it.">
              <input id="field-title" maxLength={80} value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="What are you selling?" />
            </Field>
            <div className="two-col">
              <Field label="Category *" name="category" error={errors.category}>
                <select id="field-category" value={form.category} onChange={(e) => set("category", e.target.value)}>
                  <option value="">Choose…</option>
                  {CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <Field label="Condition *" name="condition" error={errors.condition}>
                <select id="field-condition" value={form.condition} onChange={(e) => set("condition", e.target.value)}>
                  <option value="">Choose…</option>
                  {CONDITIONS.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="two-col">
              <Field label="Size" name="size">
                <select id="field-size" value={form.size} onChange={(e) => set("size", e.target.value)} disabled={!form.category}>
                  <option value="">{form.category ? "Choose…" : "Choose a category first"}</option>
                  {sizes.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </Field>
              <Field label="Brand" name="brand">
                <input id="field-brand" maxLength={40} value={form.brand} onChange={(e) => set("brand", e.target.value)} />
              </Field>
            </div>
            <Field label="Description *" name="description" error={errors.description} help="Mention fit, measurements, and any signs of wear.">
              <textarea id="field-description" rows={3} maxLength={500} value={form.description} onChange={(e) => set("description", e.target.value)} />
            </Field>
          </section>

          {/* 03 Price */}
          <section className="form-card" aria-labelledby="s-price">
            <SectionTitle n="03" id="s-price" title="Set your price" sub="A fair price makes a good find. You keep what you earn." />
            <div className="price-row">
              <Field label="Price (USD) *" name="price" error={errors.price}>
                <div className="money">
                  <span>$</span>
                  <input
                    id="field-price"
                    type="number"
                    inputMode="decimal"
                    min="1"
                    max={MAX_PRICE}
                    step="0.5"
                    value={form.free ? "" : form.price}
                    disabled={form.free}
                    onChange={(e) => set("price", e.target.value)}
                  />
                </div>
              </Field>
              <div className="checks">
                <label>
                  <input type="checkbox" checked={form.openToOffers} disabled={form.free} onChange={(e) => set("openToOffers", e.target.checked)} /> Open to offers
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={form.free}
                    onChange={(e) => {
                      set("free", e.target.checked);
                      setErrors((x) => ({ ...x, price: undefined }));
                    }}
                  />{" "}
                  Give it away for free
                </label>
              </div>
            </div>
          </section>

          {/* 04 Pickup */}
          <section className="form-card" aria-labelledby="s-pickup">
            <SectionTitle n="04" id="s-pickup" title="Meet right around here" sub="Choose a public spot on campus and a time that works for you." />
            <Field label="Pickup location *" name="pickupSpot" error={errors.pickupSpot} help="Choose a public campus meeting spot.">
              <select id="field-pickupSpot" value={form.pickupSpot} onChange={(e) => set("pickupSpot", e.target.value)}>
                <option value="">Choose a spot…</option>
                {PICKUP_SPOTS.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
            <div className="two-col">
              <Field label="Available from *" name="pickupDate" error={errors.pickupDate}>
                <input id="field-pickupDate" type="date" min={todayISO()} value={form.pickupDate} onChange={(e) => set("pickupDate", e.target.value)} />
              </Field>
              <Field label="Earliest pickup time *" name="earliestTime" error={errors.earliestTime}>
                <select id="field-earliestTime" value={form.earliestTime} onChange={(e) => set("earliestTime", e.target.value)}>
                  <option value="">Choose a time…</option>
                  {PICKUP_TIMES.map((t) => (
                    <option key={t} value={t}>
                      {timeLabel(t)}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Pickup notes (optional)" name="pickupNotes">
              <textarea
                id="field-pickupNotes"
                rows={2}
                maxLength={200}
                value={form.pickupNotes}
                onChange={(e) => set("pickupNotes", e.target.value)}
                placeholder="Weekday afternoons work best. Meet by the doors on Broadway."
              />
            </Field>
            <p className="safety">
              <Shield width={14} height={14} /> Keep it public. Don't share your room number or home address.
            </p>
          </section>

          {/* Submit */}
          <section className="submit-area">
            <label className={errors.accurate ? "accuracy invalid" : "accuracy"}>
              <input id="field-accurate" type="checkbox" checked={form.accurate} onChange={(e) => set("accurate", e.target.checked)} />
              My listing is accurate and follows the community guidelines.
            </label>
            <InlineError>{errors.accurate}</InlineError>
            <Banner onClose={() => setShowFix(null)}>{fixMessage}</Banner>
            <Banner onClose={() => setBanner("")}>{banner}</Banner>
            <div className="submit-row">
              <button type="button" className="link-btn" onClick={cancel} disabled={busy}>
                Cancel
              </button>
              <div className="button-row">
                <button type="button" className="btn btn-secondary" onClick={() => submit("draft")} disabled={busy || photoBusy}>
                  {saving === "draft" ? "Saving…" : "Save draft"}
                </button>
                <button type="button" className="btn btn-primary" onClick={() => submit("publish")} disabled={busy || photoBusy}>
                  {saving === "publish" ? "Publishing…" : "Publish listing"}
                </button>
              </div>
            </div>
            <p className="help">
              Your listing will be visible to the campus community. When you accept a buyer, you'll each see the other's school
              email ({user.email}).
            </p>
          </section>
        </form>

        <aside className="sell-side">
          <div className="preview-head">
            <span className="eyebrow-caps">Your listing preview</span>
            <span className="help">Not published</span>
          </div>
          <p className="help">This is how your item will appear on the Buy page.</p>
          <ListingCard
            listing={preview}
            preview
            action={
              <button className="btn btn-preview full" disabled tabIndex={-1}>
                <Heart /> I'm interested
              </button>
            }
          />
          <div className="tips">
            <h3>A little care goes a long way.</h3>
            <p><strong>Make it easy to picture</strong><br />Use natural light and show your item from a few angles.</p>
            <p><strong>Keep it honest</strong><br />A note about a small flaw builds a lot of trust.</p>
            <p><strong>Stay close. Meet safely.</strong><br />Choose a busy campus spot and confirm pickup before heading out.</p>
            <details className="guidelines">
              <summary>Read our community guidelines</summary>
              <ul>
                <li>List only things you own, with honest photos and a description of any wear.</li>
                <li>Meet at the listed public campus spot. Never share your room number or home address.</li>
                <li>Let the buyer check the item before they pay. Either of you can walk away.</li>
                <li>Be respectful in offers and replies. Everyone here is a verified student.</li>
              </ul>
            </details>
          </div>
        </aside>
      </div>
    </main>
  );
}

function SectionTitle({ n, id, title, sub }) {
  return (
    <div className="section-head">
      <h2 id={id}>
        <span className="step">{n}</span> {title}
      </h2>
      <p className="help">{sub}</p>
    </div>
  );
}

function Field({ label, name, error, help, children }) {
  return (
    <div className={error ? "field invalid" : "field"}>
      <label htmlFor={`field-${name}`}>{label}</label>
      {children}
      {help && <p className="help">{help}</p>}
      <InlineError id={`err-${name}`}>{error}</InlineError>
    </div>
  );
}

function pick(l) {
  const out = {};
  for (const k of Object.keys(EMPTY)) if (l[k] !== undefined && l[k] !== null) out[k] = l[k];
  return out;
}
