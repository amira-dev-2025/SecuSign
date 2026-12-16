import { describe, expect, it } from "vitest";

function parseQrPayload(rawValue) {
  try {
    const url = new URL(rawValue);
    const sessionId = url.searchParams.get("session");
    const token = url.searchParams.get("token");
    if (!sessionId || !token) return null;
    return { sessionId, token };
  } catch {
    return null;
  }
}

function isSignatureValid(dataUrl) {
  return typeof dataUrl === "string" && dataUrl.startsWith("data:image/png;base64,") && dataUrl.length > 30;
}

describe("Validation QR et Signature", () => {
  it("extrait sessionId et token d'une URL QR valide", () => {
    const payload = parseQrPayload(
      "http://localhost:5173/student/scan?session=sess-123&token=213456"
    );
    expect(payload).toEqual({ sessionId: "sess-123", token: "213456" });
  });

  it("rejette une URL invalide ou incomplète", () => {
    expect(parseQrPayload("texte-quelconque")).toBeNull();
    expect(parseQrPayload("http://localhost:5173/student/scan?session=sess-123")).toBeNull();
  });

  it("valide uniquement une signature image non vide", () => {
    expect(isSignatureValid("")).toBe(false);
    expect(isSignatureValid(null)).toBe(false);
    expect(
      isSignatureValid("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ")
    ).toBe(true);
  });
});