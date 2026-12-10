// A labelled form field with its error message underneath.
export default function Field({ label, error, hint, children }) {
  return (
    <label className={`field${error ? " field-invalid" : ""}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint && !error && <span className="field-hint">{hint}</span>}
      {error && <span className="field-error">{error.message}</span>}
    </label>
  );
}
