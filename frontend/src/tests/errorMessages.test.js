import { describe, expect, it } from "vitest";
import { ApiError } from "../services/apiClient";
import { getErrorMessage } from "../services/errorMessages";

describe("Gestion des erreurs API", () => {
  it("retourne le bon message français pour les codes métier", () => {
    expect(getErrorMessage("INVALID_CREDENTIALS")).toBe(
      "Email ou mot de passe incorrect."
    );
    expect(getErrorMessage("QR_EXPIRED")).toContain("QR code vient d'expirer");
    expect(getErrorMessage("ALREADY_SIGNED")).toContain("déjà enregistrée");
    expect(getErrorMessage("NETWORK_ERROR")).toContain("Impossible de joindre le serveur");
  });

  it("retombe sur INTERNAL_ERROR pour un code inconnu", () => {
    expect(getErrorMessage("UNKNOWN_CODE_999")).toBe(
      "Une erreur technique est survenue. Réessaie dans un instant."
    );
  });

  it("construit une ApiError avec code, message traduit et champs", () => {
    const err = new ApiError("VALIDATION_ERROR", { email: "Format invalide" });
    expect(err).toBeInstanceOf(Error);
    expect(err.code).toBe("VALIDATION_ERROR");
    expect(err.message).toBe("Vérifie les informations saisies avant de continuer.");
    expect(err.fields).toEqual({ email: "Format invalide" });
  });
});