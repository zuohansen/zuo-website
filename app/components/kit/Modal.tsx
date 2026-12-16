// From the Adobe React Aria Tailwind starter kit (Apache 2.0, see LICENSE in this folder), restyled with the site's colours and fonts on Tailwind's standard scales.
import React from "react";
import { ModalOverlay, type ModalOverlayProps, Modal as RACModal } from "react-aria-components/Modal";
import { tv } from "tailwind-variants";

const overlayStyles = tv({
  base: "absolute top-0 left-0 isolate z-50 h-(--page-height) w-full bg-night/60 text-center backdrop-blur-sm",
  variants: {
    isEntering: { true: "animate-kit-in" },
    isExiting: { true: "animate-kit-out" },
  },
});

const modalStyles = tv({
  base: "max-h-[calc(var(--visual-viewport-height)*.9)] w-full max-w-md rounded-2xl border border-line bg-card text-left align-middle font-sans text-ink shadow-xl",
  variants: {
    isEntering: { true: "animate-kit-in" },
    isExiting: { true: "animate-kit-out" },
  },
});

export function Modal(props: ModalOverlayProps) {
  return (
    <ModalOverlay {...props} className={overlayStyles}>
      <div className="sticky top-0 left-0 box-border flex h-(--visual-viewport-height) w-full items-center justify-center p-4">
        <RACModal {...props} className={modalStyles} />
      </div>
    </ModalOverlay>
  );
}
