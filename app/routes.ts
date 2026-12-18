import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("vendors", "routes/vendors.tsx"),
  route("vendors/sign-in", "routes/vendor-sign-in.tsx"),
  route("vendors/account", "routes/vendor-account.tsx"),
  route("vendors/continue", "routes/vendor-continue.tsx"),
  route("visits/confirm", "routes/visit-confirm.tsx"),
  route("owners", "routes/owners.tsx"),
  route("tenants", "routes/tenants.tsx"),
  route("tenants/invite", "routes/tenant-invite.tsx"),
  route("account/action", "routes/account-action.tsx"),
  route("reference", "routes/reference.tsx"),
  // Any other address: the page-not-found page (prerendered at /404; the Worker serves it with status 404).
  route("*", "routes/not-found.tsx"),
] satisfies RouteConfig;
