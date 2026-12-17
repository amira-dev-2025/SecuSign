import { getErrorMessage } from "./errorMessages";

const rawBaseUrl = import.meta.env.VITE_API_URL || "http://localhost:5000";
const cleanBaseUrl = rawBaseUrl.replace(/\/+$/, "");
const API_URL = cleanBaseUrl.endsWith("/api")
  ? cleanBaseUrl
  : `${cleanBaseUrl}/api`;

export class ApiError extends Error {
  constructor(code, fields = null) {
    super(getErrorMessage(code));
    this.name = "ApiError";
    this.code = code;
    this.fields = fields;
  }
}

export async function apiRequest(
  path,
  { method = "GET", body, token, headers = {} } = {}
) {
  const authToken = token ?? localStorage.getItem("token");
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  let response;

  try {
    response = await fetch(`${API_URL}${cleanPath}`, {
      method,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("NETWORK_ERROR");
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const code = payload?.error?.code || "INTERNAL_ERROR";
    const fields = payload?.error?.fields || null;
    throw new ApiError(code, fields);
  }

  return payload;
}