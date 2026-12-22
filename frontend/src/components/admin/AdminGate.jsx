import { useEffect, useState, useSyncExternalStore } from "react";
import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import { getToken } from "../../api/client";
import { me } from "../../api/vendra";
import { adminRead } from "./adminRead";
import "../../css/admin.css";

function subscribeToSession(onChange) {
  window.addEventListener("vendra-user-updated", onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener("vendra-user-updated", onChange);
    window.removeEventListener("storage", onChange);
  };
}

export default function AdminGate() {
  const location = useLocation();
  const token = useSyncExternalStore(subscribeToSession, getToken);
  const [startedWithSession] = useState(() => Boolean(token));
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const returnTo = location.pathname + location.search + location.hash;
  const loginUrl = `/login?redirect=${encodeURIComponent(returnTo)}`;

  useEffect(() => {
    if (!token) return;

    const controller = new AbortController();
    adminRead(controller.signal, () => me(controller.signal))
      .then(({ user }) => {
        if (!controller.signal.aborted) {
          setResult({ token, attempt, user });
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setResult({ token, attempt, error });
        }
      });
    return () => controller.abort();
  }, [token, attempt]);

  const verified = result?.token === token && result.attempt === attempt ? result : null;

  if (!token || verified?.error?.status === 401) {
    return (
      <Navigate
        to={loginUrl}
        replace
        state={{ adminSessionExpired: startedWithSession }}
      />
    );
  }

  if (verified?.user?.role === "admin") {
    return <Outlet context={verified.user} />;
  }

  const forbidden = verified?.error?.status === 403 || Boolean(verified?.user);

  return (
    <main className="vendra-admin va-admin-access">
      <section className="va-admin-panel va-admin-access-panel" aria-labelledby="admin-access-title">
        <img src="/images/vendra-logo.svg" alt="Vendra" width="128" />
        {!verified ? (
          <div role="status">
            <h1 id="admin-access-title">Checking your session</h1>
            <p>Verifying access to Platform Administration.</p>
          </div>
        ) : forbidden ? (
          <>
            <h1 id="admin-access-title">Administrator access required</h1>
            <p>Sign in with a Platform Administrator account to continue.</p>
            <Link className="va-admin-button" to={loginUrl}>Switch account</Link>
          </>
        ) : (
          <>
            <div role="alert">
              <h1 id="admin-access-title">Unable to verify your session</h1>
              <p>Try again to check your access to Platform Administration.</p>
            </div>
            <button className="va-admin-button" type="button" onClick={() => setAttempt(attempt + 1)}>
              Retry
            </button>
          </>
        )}
        <Link className="va-admin-text-link" to="/">Back to Vendra</Link>
      </section>
    </main>
  );
}
