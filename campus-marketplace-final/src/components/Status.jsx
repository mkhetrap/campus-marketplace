// Shared loading / error / empty / inline feedback pieces.

export function Spinner({ label = "Loading" }) {
  return <span className="spinner" role="status" aria-label={label} />;
}

export function LoadError({ what = "this page", error, onRetry }) {
  const offline = error?.code === "unavailable" || !navigator.onLine;
  const simulated = error?.code === "simulated";
  return (
    <div className="state-box state-error" role="alert">
      <h2>We couldn't load {what}.</h2>
      <p>
        {simulated
          ? "This is a test failure (?fail=load is in the URL)."
          : offline
          ? "It looks like you're offline. Check your connection."
          : "Something went wrong on our side."}
      </p>
      {onRetry && (
        <button className="btn btn-primary" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function Empty({ title, children, action }) {
  return (
    <div className="state-box">
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function InlineError({ children, id }) {
  if (!children) return null;
  return (
    <p className="field-error" id={id} role="alert">
      {children}
    </p>
  );
}

export function Banner({ kind = "error", children, onClose }) {
  if (!children) return null;
  return (
    <div className={`banner banner-${kind}`} role={kind === "error" ? "alert" : "status"}>
      <span>{children}</span>
      {onClose && (
        <button className="banner-close" onClick={onClose} aria-label="Dismiss">
          ×
        </button>
      )}
    </div>
  );
}

export function SkeletonCards({ count = 8 }) {
  return (
    <div className="grid" aria-busy="true" aria-label="Loading listings">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="card skeleton">
          <div className="sk-photo" />
          <div className="sk-line w70" />
          <div className="sk-line w40" />
          <div className="sk-line w90" />
          <div className="sk-btn" />
        </div>
      ))}
    </div>
  );
}
