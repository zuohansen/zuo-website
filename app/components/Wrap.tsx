import type { ReactNode } from "react";

/** The old `.wrap`: the site's centred column, 74rem wide, with 16px sides (or the phone's safe area, if wider). */
export const wrapClass =
  "w-full max-w-site mx-auto pl-[max(16px,env(safe-area-inset-left,0px))] pr-[max(16px,env(safe-area-inset-right,0px))]";

export function Wrap({ className = "", children }: { className?: string; children?: ReactNode }) {
  return <div className={`wrap ${wrapClass} ${className}`}>{children}</div>;
}
