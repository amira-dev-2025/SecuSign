const ERROR_MESSAGES = {
  VALIDATION_ERROR: "Vérifie les informations saisies avant de continuer.",
  INVALID_CREDENTIALS: "Email ou mot de passe incorrect.",
  UNAUTHENTICATED: "Tu dois te connecter pour accéder à cette page.",
  TOKEN_EXPIRED: "Ta session a expiré. Reconnecte-toi.",
  FORBIDDEN: "Tu n'as pas accès à cette page.",
  NOT_IN_PROMOTION: "Tu n'es pas inscrit dans la promotion de cette session.",
  NOT_FOUND: "Cette ressource est introuvable.",
  QR_NOT_ACTIVE: "Le formateur n'a pas encore lancé l'émargement.",
  QR_EXPIRED: "Ce QR code vient d'expirer. Scanne le nouveau QR code.",
  WINDOW_EXPIRED: "Le délai de 15 minutes d'ouverture du QR code est dépassé.",
  SESSION_CLOSED: "L'émargement de cette session est fermé.",
  ALREADY_SIGNED: "Ta présence est déjà enregistrée pour cette session.",
  SIGN_TICKET_EXPIRED: "Le temps pour signer est écoulé. Scanne à nouveau le QR code.",
  NETWORK_ERROR:
    "Impossible de joindre le serveur. Vérifie ta connexion internet et réessaie.",
  INTERNAL_ERROR: "Une erreur technique est survenue. Réessaie dans un instant.",
};

export function getErrorMessage(code) {
  return ERROR_MESSAGES[code] || ERROR_MESSAGES.INTERNAL_ERROR;
}