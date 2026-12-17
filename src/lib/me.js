import { createContext, useContext } from "react";

// The logged-in user (from /api/me): name, profiles, resume_variants, settings, is_admin…
export const MeContext = createContext(null);
export const useMe = () => useContext(MeContext);
