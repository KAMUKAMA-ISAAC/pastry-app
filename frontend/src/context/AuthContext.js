import { createContext, useContext, useEffect, useState } from "react";
import api from "../lib/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // null = checking, false = logged out

  useEffect(() => {
    api
      .get("/auth/me")
      .then((r) => setUser(r.data))
      .catch(() => setUser(false));
  }, []);

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } catch {}
    setUser(false);
    window.location.href = "/login";
  };

  // Permissions come from the server (/auth/me) and only drive what the UI renders;
  // the API enforces every one of them independently.
  const smallCakeWorkflow = user?.small_cake_workflow === true;
  const can = (permission) => {
    if (!user || !Array.isArray(user.permissions)) return false;
    // The old API exposes Small Cakes through the general order permission.
    const effective = permission === "manageSmallCakes" && !smallCakeWorkflow ? "manageOrders" : permission;
    return user.permissions.includes(effective);
  };

  return (
    <AuthContext.Provider value={{ user, setUser, logout, can, smallCakeWorkflow }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
