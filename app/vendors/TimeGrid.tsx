import { useState } from "react";
import { Button as AriaButton, Checkbox } from "react-aria-components";
import type { ArrivalDay } from "./jobs";

// The days and their 2-hour windows (the old `.v-days`). Each window is a React Aria Checkbox: a <label> holding a
// hidden checkbox named "windows", as before, so Tab moves between windows and Space ticks one.
// Six windows a day: one row of six when the form is wide enough (540px), otherwise two rows of three.

const slotClass =
  "v-slot relative flex min-h-[46px] cursor-pointer items-center justify-center rounded-[8px] border border-solid bg-paper px-[4px] py-[8px] text-center text-[0.9rem] font-medium text-ink @min-[540px]:whitespace-nowrap max-[561px]:text-[0.86rem] selected:bg-lamp selected:font-[650] selected:text-lamp-ink [&:focus-within]:outline-2 [&:focus-within]:outline-offset-2 [&:focus-within]:outline-lamp [&:focus-within]:outline-solid";

export const bestTagClass =
  "v-best-tag rounded-[6px] border border-solid border-save bg-save-wash px-[6px] text-[0.7rem] leading-[1.5] font-[650] text-save";

export function TimeGrid({
  days,
  selected,
  onChange,
}: {
  days: ArrivalDay[];
  selected: ReadonlySet<string>;
  onChange: (next: Set<string>) => void;
}) {
  // The "All day" button's text, which (as before) changes only when that button is pressed.
  const [clearLabel, setClearLabel] = useState<Record<string, boolean>>({});

  return (
    <div className="v-days @container grid gap-[16px]" id="v-days">
      {days.map((day) => {
        const toggleDay = () => {
          const turnOn = day.windows.some((w) => !selected.has(w.start));
          const next = new Set(selected);
          for (const w of day.windows) {
            if (turnOn) next.add(w.start);
            else next.delete(w.start);
          }
          setClearLabel((was) => ({ ...was, [day.date]: turnOn }));
          onChange(next);
        };
        return (
          <div className="v-day grid gap-[8px]" key={day.date}>
            <div className="v-day-head flex items-baseline justify-between gap-[12px]">
              <p className="v-day-label font-[650]">{day.label}</p>
              <AriaButton
                className="v-day-all cursor-pointer border-0 bg-transparent px-[2px] py-[6px] font-sans text-[0.88rem] leading-[1.2] font-medium text-muted underline hover:text-ink"
                aria-label={`Pick every window on ${day.label}`}
                onPress={toggleDay}
              >
                {clearLabel[day.date] ? "Clear day" : "All day"}
              </AriaButton>
            </div>
            <div className="v-slots grid grid-cols-[repeat(3,minmax(0,1fr))] gap-x-[8px] gap-y-[12px] @min-[540px]:grid-cols-[repeat(6,minmax(0,1fr))]">
              {day.windows.map((w) => (
                <Checkbox
                  key={w.start}
                  name="windows"
                  value={w.start}
                  isSelected={selected.has(w.start)}
                  onChange={(on) => {
                    const next = new Set(selected);
                    if (on) next.add(w.start);
                    else next.delete(w.start);
                    onChange(next);
                  }}
                  aria-label={`${day.label}, ${w.label}${w.best ? ", the tenants' preferred time" : ""}`}
                  // As before, a "Best" window keeps its green border when it's picked.
                  className={`${slotClass} ${w.best ? "v-best border-save" : "border-line selected:border-lamp"}`}
                >
                  <span>{w.label}</span>
                  {w.best ? (
                    <span className={`${bestTagClass} absolute top-[-9px] right-[6px]`} aria-hidden="true">
                      Best
                    </span>
                  ) : null}
                </Checkbox>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
