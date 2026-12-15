// Class strings shared by the home page's daylight sections (the old `.section`, `.section.tint` and `.section-head`).
// Breakpoints match the old site.css "max-width" rules: max-[821px] is "820px wide or less", and so on.

/** The old `.section`: the vertical rhythm between sections. Add `bg-tint` for `.section.tint`. */
export const sectionClass = "section py-[clamp(64px,9vw,120px)]";

/** The old `.section-head`: a heading and an optional muted lead paragraph. */
export const sectionHeadClass =
  "section-head grid max-w-[46rem] gap-[14px] [&>p]:text-t1 [&>p]:leading-[1.5] [&>p]:text-muted";
