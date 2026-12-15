// The home page (/): one scrolling page, from the street at night down to the contact form.
// Outreach short links (/letter, /realtor, /friend) land here as /?utm_source=…&utm_medium=…; the page never
// rewrites the address, so PostHog reads those tags when it loads.

import { useEffect } from "react";
import type { Route } from "./+types/home";
import type { PageHandle } from "../root";
import { HomeHeader } from "../components/SiteHeader";
import { SiteFooter } from "../components/SiteFooter";
import { track } from "../lib/analytics";
import Hero from "../home/Hero";
import Mission from "../home/Mission";
import Problems from "../home/Problems";
import How from "../home/How";
import Results from "../home/Results";
import Tenants from "../home/Tenants";
import Pricing from "../home/Pricing";
import About from "../home/About";
import Contact from "../home/Contact";
import LoginDialog from "../home/LoginDialog";

export const meta: Route.MetaFunction = () => [
  { title: "Prospect Horizon Properties" },
  { tagName: "link", rel: "canonical", href: "https://prospecthorizon.properties/" },
  {
    name: "description",
    content:
      "Property management with no monthly fee. We get paid only when we save you money on a repair. For single-family rentals and multi-family rentals with up to four units, in New York City, the Tri-State area, Greater Atlanta and Greater Toronto.",
  },
  { name: "claude:viewport-fit-sides", content: "cover" },
];

export const handle: PageHandle = {
  headScripts: [
    `/* The old GitHub Pages copy sends visitors to the real site. */ if (/\\.github\\.io$/.test(location.hostname)) location.replace("https://prospecthorizon.properties/" + location.hash);`,
  ],
  // Recordings leave out the contact and log-in forms entirely, and nothing anyone types is recorded.
  analytics: {
    session_recording: { maskAllInputs: true, blockSelector: ".lead-form, .login-form" },
  },
};

/** `section_viewed`, once per section per visit: a section counts as reached once its top passes 60% of the way
 *  down the screen. Watches every section with an id, including Pricing, About and Contact. */
function useSectionViews() {
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          track("section_viewed", { section: entry.target.id });
          io.unobserve(entry.target);
        }),
      { rootMargin: "0px 0px -40% 0px" },
    );
    document.querySelectorAll("section[id]").forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, []);
}

export default function Home() {
  useSectionViews();
  return (
    <>
      <HomeHeader />
      <main>
        <Hero />
        <Mission />
        <Problems />
        <How />
        <Results />
        <Tenants />
        <Pricing />
        <About />
        <Contact />
      </main>
      <SiteFooter variant="home" />
      <LoginDialog />
    </>
  );
}
