import { redirect } from "react-router";

// Keep existing OAuth links working while new flows use /auth/callback.
export const loader = ({ request }) =>
  redirect(`/auth/callback${new URL(request.url).search}`);
