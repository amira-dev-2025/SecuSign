import { getErrorMessage } from "./errorMessages";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export class ApiError extends Error {
  constructor(code, fields = null) {
    super(getErrorMessage(code));
    this.name = "ApiError";
    this.code = code;
    this.fields = fields;
  }
}

export async function apiRequest(path, { method = "GET", body, token, headers = {} } = {}) {
  let response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("INTERNAL_ERROR");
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