import React from "react";

// Concept #1: The Sea-Wall Channel (4 flat integer primitives on 24x24, monochrome currentColor)
export function BrandMark({ size = 22, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="4" width="14" height="3.5" rx="1.75" />
      <rect x="8" y="10.25" width="14" height="3.5" rx="1.75" />
      <rect x="2" y="16.5" width="14" height="3.5" rx="1.75" />
      <circle cx="20" cy="5.75" r="2" />
    </svg>
  );
}

export function BrandLockup({ onClick, dark = false }) {
  return (
    <a
      href="/"
      onClick={(e) => {
        if (onClick) {
          e.preventDefault();
          onClick("/");
        }
      }}
      className={`brand-lockup ${dark ? "is-dark" : ""}`}
      aria-label="Breakwater Home"
    >
      <span className="brand-mark-badge">
        <BrandMark size={18} />
      </span>
      <span className="brand-wordmark">breakwater</span>
    </a>
  );
}
