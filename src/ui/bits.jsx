import { useState } from "react";
import { Check, Copy } from "lucide-react";

export const STAR_PATH = "M12 2.2l2.95 6.2 6.8.9-4.98 4.7 1.25 6.75L12 17.45l-6.02 3.3 1.25-6.75L2.25 9.3l6.8-.9z";

export function StarIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={STAR_PATH} fill="currentColor" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

export function Stars({ value, size = 16 }) {
  return (
    <span className="stars" role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => <i key={n} data-off={n > Math.round(value) || undefined}><StarIcon size={size} /></i>)}
    </span>
  );
}

// The Review Gateway mark: a tap on water, and its ripples
export function Mark({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="7" r="2.6" fill="currentColor" stroke="none" />
      <path d="M7 12.4a7 4 0 0 0 10 0" />
      <path d="M3 14.4a10 6.4 0 0 0 18 0" />
    </svg>
  );
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
  }
}

export function CopyRow({ label, value, hideLabel }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="copyrow">
      {!hideLabel && <span className="copyrow__label">{label}</span>}
      <div className="copyrow__in">
        <input readOnly aria-label={label} value={value} className="input" onFocus={(e) => e.target.select()} />
        <button
          type="button"
          className="btn btn--soft"
          aria-label={`Copy ${label.toLowerCase()}`}
          onClick={async () => {
            await copyText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}
