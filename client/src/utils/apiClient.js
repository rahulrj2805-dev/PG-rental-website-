const AUTH_API = "/api/auth";

const getStoredUser = () => {
  try {
    const raw = localStorage.getItem("stayspace_user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const setStoredUser = (user) => {
  localStorage.setItem("stayspace_user", JSON.stringify(user));
};

const clearStoredUser = () => {
  localStorage.removeItem("stayspace_user");
};

const refreshAccessToken = async () => {
  const user = getStoredUser();
  if (!user?.refreshToken) return null;

  const response = await fetch(`${AUTH_API}/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken: user.refreshToken })
  });

  if (!response.ok) return null;
  const data = await response.json();
  const updated = {
    ...user,
    token: data.token,
    refreshToken: data.refreshToken || user.refreshToken,
    accessTokenExpiresIn: data.accessTokenExpiresIn || user.accessTokenExpiresIn,
    refreshTokenExpiresAt: data.refreshTokenExpiresAt || user.refreshTokenExpiresAt
  };
  setStoredUser(updated);
  return updated;
};

const buildAuthHeaders = (headers = {}, token) => {
  const next = { ...headers };
  if (token) {
    next.Authorization = `Bearer ${token}`;
  }
  return next;
};

const authorizedFetch = async (url, options = {}, retryOnAuth = true) => {
  const user = getStoredUser();
  const token = user?.token || "";

  const response = await fetch(url, {
    ...options,
    headers: buildAuthHeaders(options.headers || {}, token)
  });

  if (response.status !== 401 || !retryOnAuth || !user?.refreshToken) {
    return response;
  }

  const refreshed = await refreshAccessToken();
  if (!refreshed?.token) return response;

  return fetch(url, {
    ...options,
    headers: buildAuthHeaders(options.headers || {}, refreshed.token)
  });
};

const logoutCurrentUser = async () => {
  const user = getStoredUser();
  try {
    if (user?.refreshToken) {
      await fetch(`${AUTH_API}/logout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: user.refreshToken })
      });
    }
  } catch {
    // ignore network errors during logout
  } finally {
    clearStoredUser();
  }
};

export { authorizedFetch, getStoredUser, setStoredUser, clearStoredUser, logoutCurrentUser };
