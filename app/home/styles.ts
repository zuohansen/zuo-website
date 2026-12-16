// Class strings shared by the home page's daylight sections (the old `.section`, `.section.tint` and `.section-head`).
// Sizes follow Tailwind's standard scales; breakpoints are mobile-first (md = 768px, lg = 1024px).

/** The old `.section`: the vertical rhythm between sections. Add `bg-tint` for `.section.tint`. */
export const sectionClass = "section py-16 md:py-24 lg:py-28";

/** The old `.section-head`: a heading and an optional muted lead paragraph. */
export const sectionHeadClass =
  "section-head grid max-w-2xl gap-3.5 [&>p]:text-xl [&>p]:leading-normal [&>p]:text-muted";
