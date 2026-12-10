import { useConvexAuth } from "convex/react";
import Admin from "./admin/Admin";
import Display, { DisplaySignedOut } from "./display/Display";
import SignIn from "./auth/SignIn";

export default function App() {
  const onProjector = window.location.pathname.startsWith("/display");
  const { isLoading, isAuthenticated } = useConvexAuth();
  if (isLoading) return onProjector ? <div className="display" /> : <div className="admin-loading">Connecting…</div>;
  if (!isAuthenticated) return onProjector ? <DisplaySignedOut /> : <SignIn />;
  return onProjector ? <Display /> : <Admin />;
}
