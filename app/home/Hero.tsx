import { useEffect, useRef, useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";
import { LinkButton } from "../components/Button";
import { wrapClass } from "../components/Wrap";
import { GROUND, HOUSES, STARS, THREAD, WINDOWS, WINDOWS_ON } from "./hero-scene";
import "./hero.css";

// Sizes follow Tailwind's standard scales; breakpoints are mobile-first (sm = 640px, lg = 1024px).

/** The avatar in the phone's top bar: the brand's brownstone, drawn a little bolder. */
function AvatarMark() {
  return (
    <svg width="15" height="18" viewBox="0 0 24 28" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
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

const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The street of small rentals at night. One window at a time goes on, then one goes off, every 1.3 seconds. */
function Street() {
  const [lit, setLit] = useState<boolean[]>(WINDOWS_ON);
  const litRef = useRef(lit);

  useEffect(() => {
    if (reduceMotion()) return;
    let turnOn = true;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      const now = litRef.current;
      const pool = now.flatMap((on, i) => (on !== turnOn ? [i] : []));
      if (pool.length) {
        const pick = pool[Math.floor(Math.random() * pool.length)];
        const next = now.slice();
        next[pick] = turnOn;
        litRef.current = next;
        setLit(next);
      }
      turnOn = !turnOn;
    }, 1300);
    return () => window.clearInterval(timer);
  }, []);

  const win = "win fill-window-off transition-[fill] duration-1000 ease-in-out [&.on]:fill-lamp";
  return (
    <svg
      className="street absolute bottom-0 left-0 block h-36 w-full md:h-48 lg:h-60"
      id="street"
      viewBox="0 0 1600 300"
      preserveAspectRatio="xMidYMax slice"
    >
      {HOUSES.map((h, i) => (
        <g key={i}>
          <g className="house fill-house">
            <rect {...h.body} />
            {h.gable ? <polygon points={h.gable} /> : null}
            {h.parapet ? <rect {...h.parapet} /> : null}
            {h.chimney ? <rect x={h.chimney.x} y={h.chimney.y} width={12} height={h.chimney.height} /> : null}
          </g>
          {WINDOWS.slice(h.firstWin, h.firstWin + h.winCount).map((w, j) => (
            <rect
              key={j}
              className={`${win}${lit[h.firstWin + j] ? " on" : ""}`}
              x={w.x}
              y={w.y}
              width={18}
              height={w.height}
              rx={1.5}
            />
          ))}
        </g>
      ))}
      <rect className="ground fill-house" x={0} y={GROUND - 4} width={1600} height={4} />
    </svg>
  );
}

/** The owner's phone. Every 2.8 seconds the thread slides up by one item, and that item moves to the end, so the
 *  texts loop. It pauses while the pointer is over the messages, and stays still for reduced motion. */
function Phone() {
  const [start, setStart] = useState(0);
  const threadRef = useRef<HTMLOListElement>(null);
  const paused = useRef(false);

  useEffect(() => {
    if (reduceMotion()) return;
    const timeouts = new Set<number>();
    const timer = window.setInterval(() => {
      const thread = threadRef.current;
      if (!thread || paused.current || document.hidden) return;
      const first = thread.firstElementChild;
      if (!first) return;
      const gap = parseFloat(getComputedStyle(thread).rowGap) || 0;
      const shift = first.getBoundingClientRect().height + gap;
      thread.style.transition = "transform 0.7s ease";
      thread.style.transform = "translateY(" + -shift + "px)";
      const t = window.setTimeout(() => {
        timeouts.delete(t);
        // Move the first item to the end and undo the slide in the same frame, so nothing jumps.
        flushSync(() => setStart((s) => (s + 1) % THREAD.length));
        thread.style.transition = "none";
        thread.style.transform = "";
      }, 720);
      timeouts.add(t);
    }, 2800);
    return () => {
      window.clearInterval(timer);
      timeouts.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const items = THREAD.map((item, i) => ({ item, i }));
  const shown = [...items.slice(start), ...items.slice(0, start)];

  return (
    <figure
      className="phone m-0 grid w-full max-w-sm justify-self-center overflow-hidden rounded-3xl border-8 border-solid border-house bg-phone-bg text-phone-ink shadow-[0_40px_80px_-30px_color-mix(in_srgb,var(--house)_75%,transparent),0_0_0_1px_var(--night-line)]"
      aria-label="Example: the text messages an owner gets from Hansen at Prospect Horizon Properties about a gutter cleaning and a roof leak"
    >
      {/* As before, the bar's span colour (phone-muted) also applies to the avatar, so its mark is grey, not amber. */}
      <div className="phone-top flex items-center gap-2.5 border-b border-phone-line bg-phone-bar px-4 pt-3.5 pb-3 [&_span]:text-xs [&_span]:text-phone-muted">
        <span className="phone-avatar grid size-9 flex-none place-items-center rounded-full bg-night" aria-hidden="true">
          <AvatarMark />
        </span>
        <div>
          <b className="block text-sm leading-tight">Hansen</b>
          <span>Prospect Horizon Properties · Example</span>
        </div>
      </div>
      <div
        className="thread-viewport h-80 overflow-hidden px-3 pt-3.5 pb-0 sm:h-96 [mask-image:linear-gradient(to_bottom,transparent_0,var(--house)_26px,var(--house)_calc(100%_-_26px),transparent)]"
        onMouseEnter={() => (paused.current = true)}
        onMouseLeave={() => (paused.current = false)}
      >
        <ol className="thread m-0 grid list-none gap-2.5 p-0" id="thread" ref={threadRef}>
          {shown.map(({ item, i }) =>
            item.kind === "day" ? (
              <li key={i} className="day justify-self-center py-0.5 text-xs font-semibold text-phone-muted">
                {item.text}
              </li>
            ) : (
              <li
                key={i}
                className={`msg max-w-[86%] px-3 py-2 text-sm leading-snug ${
                  item.out
                    ? "out justify-self-end rounded-2xl rounded-br-sm bg-phone-out text-phone-bar"
                    : "justify-self-start rounded-2xl rounded-bl-sm bg-phone-in"
                }`}
              >
                {item.text}
                {item.quotes ? (
                  // As before, every span in the list gets the row look, the label and price spans included.
                  <span className="quotes mt-2 grid gap-1 [&_span]:flex [&_span]:justify-between [&_span]:gap-3 [&_span]:rounded-lg [&_span]:bg-phone-bar [&_span]:px-2 [&_span]:py-1 [&_span]:tabular-nums">
                    {item.quotes.map((q) => (
                      <span key={q.label} className={q.best ? "best font-semibold ring-2 ring-phone-save ring-inset" : undefined}>
                        <span>{q.label}</span>
                        <span>{q.price}</span>
                      </span>
                    ))}
                  </span>
                ) : null}
                <time className={`mt-1 block text-xs ${item.out ? "text-phone-bar/75" : "text-phone-ink/80"}`}>{item.time}</time>
              </li>
            ),
          )}
        </ol>
      </div>
      <div
        className="phone-input mx-3 mt-2.5 mb-3 rounded-full border border-phone-line px-3.5 py-2 text-sm text-phone-muted"
        aria-hidden="true"
      >
        Text message
      </div>
    </figure>
  );
}

/** The first screen: the street at night, the promise, two calls to action, and the owner's phone. */
export default function Hero() {
  return (
    <section
      className="hero relative isolate grid min-h-[calc(100svh_-_var(--header-h)_-_var(--top-h)_-_env(safe-area-inset-top,0px))] items-center overflow-hidden bg-night pt-10 pb-40 md:pt-16 md:pb-48 lg:pt-18 lg:pb-56 text-night-ink"
      id="home"
      aria-labelledby="home-title"
    >
      <div
        className="sky absolute inset-0 -z-1 bg-[linear-gradient(180deg,var(--sky-top)_0%,var(--night)_48%,var(--sky-low)_100%)]"
        aria-hidden="true"
      >
        <div className="stars absolute inset-0" id="stars">
          {STARS.map((s, i) => (
            <span
              key={i}
              className="absolute animate-[twinkle_5s_ease-in-out_infinite_alternate] rounded-full bg-night-ink opacity-50"
              style={
                {
                  left: s.left,
                  top: s.top,
                  width: s.size + "px",
                  height: s.size + "px",
                  animationDuration: s.duration,
                  animationDelay: s.delay,
                } as CSSProperties
              }
            />
          ))}
        </div>
        <div className="glow absolute -right-[10%] -bottom-[35%] -left-[10%] h-3/4 animate-[dawn_16s_ease-in-out_infinite_alternate] bg-[radial-gradient(ellipse_at_50%_100%,color-mix(in_srgb,var(--lamp)_50%,transparent),rgb(from_var(--lamp)_r_g_b_/_0)_65%)] opacity-30" />
        <Street />
      </div>
      <div
        className={`wrap ${wrapClass} hero-inner grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-16 xl:gap-20`}
      >
        <div className="hero-copy grid max-w-2xl min-w-0 gap-6 lg:col-span-7">
          <p className="kicker text-base text-balance text-night-muted">
            For landlords tired of paying a manager who does nothing, then takes their time on repairs
          </p>
          <h1 id="home-title" tabIndex={-1}>
            No monthly fee. We get paid only when we save you money.
          </h1>
          <p className="lede max-w-2xl text-xl leading-normal text-night-muted">
            A typical property manager takes 10% to 12% of your rent every month in addition to any markup they charge
            on repairs. We charge no monthly fee. We look after your tenants, rent and repairs, and when a repair comes
            in under the published benchmark price for that job in your area, we split the saving with you 50/50.
          </p>
          <div className="actions flex flex-wrap gap-3">
            <LinkButton href="#contact" trackCta>
              Tell us about your property
            </LinkButton>
            <LinkButton href="#pricing" variant="ghost" trackCta>
              See pricing
            </LinkButton>
          </div>
          <p className="where text-sm text-night-muted">
            Available in New York City, the Tri-State area, Greater Atlanta and Greater Toronto. Coming soon across the
            U.S. and Canada.
          </p>
        </div>
        <div className="grid lg:col-span-5">
          <Phone />
        </div>
      </div>
    </section>
  );
}
