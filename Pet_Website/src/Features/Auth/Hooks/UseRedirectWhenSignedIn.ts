import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { getPostLoginPath } from "@/Features/Auth/AuthRedirect";
import { useAuth } from "@/Features/Auth/Hooks/UseAuth";

/** Use on the sign-in and register pages: as soon as someone is signed in, move them on. */
export function useRedirectWhenSignedIn(): void {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (user) navigate(getPostLoginPath(location.state), { replace: true });
  }, [user, navigate, location.state]);
}
