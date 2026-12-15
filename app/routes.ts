import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("vendors", "routes/vendors.tsx"),
  route("vendors/sign-in", "routes/vendor-sign-in.tsx"),
  route("vendors/account", "routes/vendor-account.tsx"),
  route("vendors/continue", "routes/vendor-continue.tsx"),
  route("visits/confirm", "routes/visit-confirm.tsx"),
] satisfies RouteConfig;
