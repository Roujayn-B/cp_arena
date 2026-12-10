import { useEffect, useRef, useState } from "react";
import { copyText } from "../utils/clipboard";

const LABELS = { copied: "Copied ✓", failed: "Copy failed" };

// A button that copies `text` and says "Copied ✓" for two seconds.
export default function CopyButton({ text, label = "Copy", className = "btn", onResult }) {
  const [status, setStatus] = useState("idle"); // idle | copied | failed
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const onClick = async () => {
    const ok = await copyText(text);
    setStatus(ok ? "copied" : "failed");
    onResult?.(ok);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus("idle"), 2000);
  };

  return (
    <button type="button" className={className} onClick={onClick} aria-live="polite">
      {LABELS[status] ?? label}
    </button>
  );
}
