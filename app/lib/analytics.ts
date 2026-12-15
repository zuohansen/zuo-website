// Named PostHog events. window.posthog exists only on the real site (see root.tsx), so elsewhere this does nothing.
// Never pass names, emails, phone numbers or addresses.

type PostHog = { capture: (event: string, properties?: Record<string, unknown>) => void };

export function track(event: string, properties?: Record<string, unknown>) {
  const posthog = (window as unknown as { posthog?: PostHog }).posthog;
  posthog?.capture(event, properties);
}
