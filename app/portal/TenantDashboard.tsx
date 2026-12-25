// The signed-in tenant's home on /tenants (milestone 2, board card #9): each lease they're on, their own share of the
// rent and the lease PDF. Co-tenants' names and shares never reach the page (the server leaves them out). Paying rent
// comes with milestone 3.

import { useEffect, useState } from "react";
import { Link as AriaLink } from "react-aria-components";
import { Card } from "../components/Card";
import { StatusMessage } from "../components/StatusMessage";
import { leaseDates, money, placeLabel, send } from "./format";
import { phoneLinkClass } from "./shared";

type TenantLease = {
  lease_id: number; start_date: string; end_date: string | null; rent_cents: number; unit_label: string; street: string;
  city: string; region: string; postal_code: string; currency: string; landlord: string; lease_version: number | null;
  joint: number; total_rent_cents: number; // joint: every tenant owes the whole rent (Hansen, 2026-12-18)
};

export function TenantDashboard() {
  const [leases, setLeases] = useState<TenantLease[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    void (async () => {
      const res = await send("/api/portal/tenant", "GET");
      if (res.status === 401) return location.replace("/tenants");
      // Signed in, but on no lease any more: the landlord deleted it (Hansen, 2026-12-18).
      if (res.status === 403) return setError("You're not on a lease right now. Your landlord sends you an invite by email.");
      if (!res.ok) return setError("We couldn't load your lease. Refresh the page to try again.");
      setLeases(res.data.leases as TenantLease[]);
    })();
  }, []);

  if (error) return <StatusMessage kind="error">{error}</StatusMessage>;
  if (!leases) return <StatusMessage kind="working">Loading your lease…</StatusMessage>;
  return (
    <div className="grid gap-7">
      {leases.map((l) => (
        <Card key={l.lease_id} as="section" title={placeLabel(l)}>
          <p className="text-muted">
            {l.city}, {l.region} {l.postal_code}. Landlord: {l.landlord || "your landlord"}.
          </p>
          <p className="text-lg">
            {l.joint ? (
              <>Rent: <strong>{money(l.total_rent_cents)} {l.currency}</strong> a month, due on the 1st. Every tenant on the lease owes the whole rent.</>
            ) : (
              <>Your share of the rent: <strong>{money(l.rent_cents)} {l.currency}</strong> a month, due on the 1st.</>
            )}
          </p>
          <p>{leaseDates(l.start_date, l.end_date)}.</p>
          {l.lease_version ? (
            <p>
              <a href={`/api/portal/leases/${l.lease_id}/file`}>Download your lease (PDF)</a>
            </p>
          ) : null}
        </Card>
      ))}
      <p className="text-muted">
        Questions? Text or call <AriaLink href="sms:+14704704669" className={phoneLinkClass}>(470) 470-4669</AriaLink>.
      </p>
    </div>
  );
}
