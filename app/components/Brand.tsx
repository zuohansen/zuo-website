/** The Brooklyn brownstone logo, in lamp amber (hand-drawn: the one icon that is not from the icon set). Hidden when
 *  the header row is narrower than 20rem (a phone about 340px wide or less), as before; the row is a container. */
export function BrandMark() {
  return (
    <svg
      className="brand-mark flex-none text-lamp @max-xs:hidden"
      width="22"
      height="26"
      viewBox="0 0 24 28"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M1.4 2.2h21.2v2.8H1.4z" fill="currentColor" stroke="none" />
      <g fill="currentColor" stroke="none">
        <rect x="3" y="4.8" width="1.6" height="1.5" />
        <rect x="11.2" y="4.8" width="1.6" height="1.5" />
        <rect x="19.4" y="4.8" width="1.6" height="1.5" />
        <rect x="6.4" y="8.4" width="3.2" height="5" rx="0.3" />
        <rect x="14.4" y="8.4" width="3.2" height="5" rx="0.3" />
        <rect x="6.4" y="15.2" width="3.2" height="5.8" rx="0.3" />
        <rect x="6.4" y="23.2" width="3.2" height="2" rx="0.3" />
        <rect x="13.6" y="21.4" width="5" height="1.5" rx="0.3" />
        <rect x="12.9" y="23.2" width="6.4" height="1.5" rx="0.3" />
        <rect x="12.2" y="25" width="7.8" height="1.5" rx="0.3" />
      </g>
      <path d="M3.4 6.2v20.3M20.6 6.2v20.3M0.8 26.5h22.4M14.2 20.4v-3.7a1.9 1.9 0 0 1 3.8 0v3.7" />
    </svg>
  );
}

/** "Prospect Horizon Properties" in the serif, shrinking on phones. Under 640px "Properties" drops to its own line,
 *  so the longer name leaves room for the header's buttons. The colour comes from the parent. */
export function BrandName({ className = "" }: { className?: string }) {
  return (
    <span className={`brand-text whitespace-nowrap leading-tight ${className}`}>
      <span className="brand-name font-serif text-base font-semibold sm:text-xl">
        Prospect Horizon <span className="brand-last max-sm:block">Properties</span>
      </span>
    </span>
  );
}
