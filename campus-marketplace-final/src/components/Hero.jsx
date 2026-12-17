// Figma hero: "THE CAMPUS CLOSET" eyebrow, two-line serif headline, blurb on the right.
// The headline is kept smaller than in the CP4 mockups, following the CP4 feedback
// (it ranks low in the design doc, so the clothes and the form should come first).
export function Hero({ title, blurb }) {
  return (
    <section className="hero">
      <div>
        <p className="eyebrow-caps">For Columbia &amp; Barnard students only</p>
        <h1>{title}</h1>
      </div>
      {blurb && <p className="hero-blurb">{blurb}</p>}
    </section>
  );
}

// Figma status strip: "● 8 pieces · Local pickup · New York time" … right-hand note.
export function StatusStrip({ lead, rest = [], right }) {
  return (
    <div className="info-strip">
      <span className="strip-left">
        <span className="strip-dot" aria-hidden="true" />
        <strong>{lead}</strong>
        {rest.map((r) => (
          <span key={r}> · {r}</span>
        ))}
      </span>
      {right && <span className="strip-right">{right}</span>}
    </div>
  );
}
