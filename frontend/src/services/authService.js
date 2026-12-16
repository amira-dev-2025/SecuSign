import { apiRequest, ApiError } from "./apiClient";
import { MOCK_PASSWORD, MOCK_USERS } from "./mocks";

const TOKEN_KEY = "secusign_token";
const USE_MOCKS = import.meta.env.VITE_USE_MOCKS !== "false";

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearStoredToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export async function login(email, password) {
  if (USE_MOCKS) {
    const normalizedEmail = email.trim().toLowerCase();
    const user = MOCK_USERS.find((u) => u.email.toLowerCase() === normalizedEmail);

    if (!user || password !== MOCK_PASSWORD) {
      throw new ApiError("INVALID_CREDENTIALS");
    }

    const token = `mock-jwt.${user.id}`;
    setStoredToken(token);
    return { token, user };
  }

  const data = await apiRequest("/auth/login", {
    method: "POST",
    body: { email, password },
  });
  setStoredToken(data.token);
  return data;
}

export async function fetchCurrentUser() {
  const token = getStoredToken();
  if (!token) return null;

  if (USE_MOCKS) {
    const userId = token.replace("mock-jwt.", "");
    const user = MOCK_USERS.find((u) => u.id === userId);
    if (!user) {
      clearStoredToken();
      throw new ApiError("UNAUTHENTICATED");
    }
    return user;
  }

  try {
    const data = await apiRequest("/auth/me", { token });
    return data.user;
  } catch (err) {
    clearStoredToken();
    throw err;
  }
}

export function logout() {
  clearStoredToken();
}