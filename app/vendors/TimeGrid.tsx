import { useState } from "react";
import { Checkbox } from "react-aria-components";
import { Button } from "../components/kit/Button";
import type { ArrivalDay } from "./jobs";

// The days and their 2-hour windows (the old `.v-days`). Each window is a React Aria Checkbox: a <label> holding a
// hidden checkbox named "windows", as before, so Tab moves between windows and Space ticks one.
// Six windows a day: one row of six when the form is wide enough (544px, 34rem: the form is 562px wide on desktop and slots need about 87px), otherwise two rows of three.

const slotClass =
  "v-slot relative flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-solid bg-paper px-1 py-2 text-center text-sm font-medium text-ink @min-[34rem]:whitespace-nowrap selected:bg-lamp selected:font-semibold selected:text-lamp-ink [&:focus-within]:outline-2 [&:focus-within]:outline-offset-2 [&:focus-within]:outline-(color:--focus) [&:focus-within]:outline-solid";

export const bestTagClass =
  "v-best-tag rounded-md border border-solid border-save bg-save-wash px-1.5 text-sm leading-normal font-semibold text-ink";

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
    <div className="v-days @container grid gap-4" id="v-days">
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
          <div className="v-day grid gap-2" key={day.date}>
            <div className="v-day-head flex items-baseline justify-between gap-3">
              <p className="v-day-label font-semibold">{day.label}</p>
              <Button
                variant="text"
                size="sm"
                className="v-day-all px-2 font-medium text-muted underline hovered:text-ink"
                aria-label={`Choose every window on ${day.label}`}
                onPress={toggleDay}
              >
                {clearLabel[day.date] ? "Clear day" : "All day"}
              </Button>
            </div>
            <div className="v-slots grid grid-cols-3 gap-x-2 gap-y-3 @min-[34rem]:grid-cols-6">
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
                  className={`${slotClass} ${w.best ? "v-best border-save" : "border-control selected:border-lamp"}`}
                >
                  <span>{w.label}</span>
                  {w.best ? (
                    <span className={`${bestTagClass} absolute -top-3 right-1.5`} aria-hidden="true">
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
