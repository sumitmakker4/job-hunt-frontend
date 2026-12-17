import { StrictMode, useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { api, AUTH_EXPIRED } from "./api";
import App from "./App";
import AuthPage from "./components/AuthPage";
import { ToastProvider } from "./components/Toast";
import { MeContext } from "./lib/me";

function Root() {
  const [me, setMe] = useState(undefined); // undefined = checking, null = logged out
  const [error, setError] = useState(null);

  const loadMe = useCallback(() => {
    api
      .me()
      .then((m) => {
        setMe(m);
        setError(null);
      })
      .catch((e) => (e.status === 401 ? setMe(null) : setError(e.message)));
  }, []);

  useEffect(() => {
    loadMe();
    const onExpired = () => setMe(null);
    window.addEventListener(AUTH_EXPIRED, onExpired);
    return () => window.removeEventListener(AUTH_EXPIRED, onExpired);
  }, [loadMe]);

  if (error)
    return (
      <div className="mx-auto mt-24 max-w-lg rounded-xl border border-rose-200 bg-rose-50 p-6 text-rose-800">
        <div className="font-semibold">Can't reach the server</div>
        <p className="mt-1 text-sm">
          If it's hosted on a free plan it may be waking up (takes ~30–60s). Reload in a moment. Running locally? Start it with{" "}
          <code className="rounded bg-rose-100 px-1">./start.sh</code>.
        </p>
        <p className="mt-2 text-xs opacity-70">{error}</p>
        <button className="btn mt-3" onClick={loadMe}>
          Try again
        </button>
      </div>
    );
  if (me === undefined)
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-slate-400">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-indigo-600" />
        <div className="text-sm">Loading… (a sleeping free server can take ~30s to wake up)</div>
      </div>
    );
  if (me === null) return <AuthPage onLoggedIn={loadMe} />;

  async function logout() {
    await api.logout().catch(() => {});
    window.location.hash = "";
    setMe(null);
  }

  return (
    <MeContext.Provider value={me}>
      <App key={me.id} onMeChanged={setMe} onLogout={logout} />
    </MeContext.Provider>
  );
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ToastProvider>
      <Root />
    </ToastProvider>
  </StrictMode>,
);
