import { apiRequest } from "./apiClient";
import { MOCK_PROMOTIONS, MOCK_USERS } from "./mocks";

const USE_MOCKS = import.meta.env.VITE_USE_MOCKS !== "false";
const QR_DURATION_MS = 15 * 60 * 1000;

let sessionsState = [];

function delay(ms = 120) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function computePhase(startsAtIso, endsAtIso, status) {
  if (status === "closed") return "finished";
  const now = Date.now();
  const start = new Date(startsAtIso).getTime();
  const end = new Date(endsAtIso).getTime();
  if (Number.isFinite(end) && now >= end) return "finished";
  if (Number.isFinite(start) && now >= start) return "ongoing";
  return "upcoming";
}

function syncExpiration(session) {
  const nextPhase = computePhase(
    session.startsAt,
    session.endsAt,
    session.status
  );

  if (
    session.qr?.state === "active" &&
    session.qr?.expiresAt &&
    Date.now() >= new Date(session.qr.expiresAt).getTime()
  ) {
    return {
      ...session,
      phase: nextPhase,
      qr: { ...session.qr, state: "expired" },
    };
  }

  if (nextPhase !== session.phase) {
    return {
      ...session,
      status: nextPhase === "finished" ? "closed" : session.status,
      phase: nextPhase,
    };
  }

  return session;
}

function buildInitialAttendances(promotionId) {
  return MOCK_USERS.filter(
    (u) => u.role === "student" && u.promotionId === promotionId
  )
    .map((u) => ({
      student: {
        id: u.id,
        firstName: u.firstName,
        lastName: u.lastName,
        email: u.email,
      },
      status: "absent",
      signedAt: null,
      signature: null,
    }))
    .sort((a, b) =>
      `${a.student.lastName} ${a.student.firstName}`.localeCompare(
        `${b.student.lastName} ${b.student.firstName}`,
        "fr"
      )
    );
}

export async function getPromotions() {
  if (USE_MOCKS) {
    await delay(50);
    return MOCK_PROMOTIONS.map((p) => ({ ...p }));
  }
  return apiRequest("/promotions");
}

export async function getPromotionById(promoId) {
  if (USE_MOCKS) {
    await delay(80);
    const promotion = MOCK_PROMOTIONS.find((p) => p.id === promoId);
    if (!promotion) {
      throw new Error("Promotion introuvable.");
    }
    const students = MOCK_USERS.filter(
      (u) => u.role === "student" && u.promotionId === promoId
    ).map(({ id, firstName, lastName, email }) => ({
      id,
      firstName,
      lastName,
      email,
    }));

    return {
      promotion: { ...promotion },
      students,
    };
  }

  return apiRequest(`/promotions/${promoId}`);
}

export async function getTrainerSessions() {
  if (USE_MOCKS) {
    await delay();
    sessionsState = sessionsState.map(syncExpiration);
    return sessionsState.map((s) => ({
      ...s,
      qr: { ...s.qr },
      stats: { ...s.stats },
    }));
  }
  return apiRequest("/sessions");
}

export async function createSession({ title, promotionId, startsAt, endsAt }) {
  if (USE_MOCKS) {
    await delay();
    const cleanTitle = title?.trim() ?? "";
    const promo = MOCK_PROMOTIONS.find((p) => p.id === promotionId);
    const startMs = new Date(startsAt).getTime();
    const endMs = new Date(endsAt).getTime();

    if (
      !cleanTitle ||
      cleanTitle.length > 100 ||
      !promo ||
      !Number.isFinite(startMs) ||
      !Number.isFinite(endMs) ||
      endMs <= startMs
    ) {
      throw new Error(
        "Vérifie les informations de la session (titre, date et horaires valides)."
      );
    }

    const startIso = new Date(startMs).toISOString();
    const endIso = new Date(endMs).toISOString();
    const initialAttendances = buildInitialAttendances(promo.id);

    const newSession = {
      id: crypto.randomUUID(),
      title: cleanTitle,
      promotion: { id: promo.id, name: promo.name },
      startsAt: startIso,
      endsAt: endIso,
      status: "planned",
      phase: computePhase(startIso, endIso, "planned"),
      qr: { state: "not_started", launchedAt: null, expiresAt: null },
      stats: { present: 0, total: initialAttendances.length },
      attendances: initialAttendances,
      studentStatus: "absent",
    };

    sessionsState = [newSession, ...sessionsState];
    return {
      ...newSession,
      qr: { ...newSession.qr },
      stats: { ...newSession.stats },
    };
  }

  return apiRequest("/sessions", {
    method: "POST",
    body: { title, promotionId, startsAt, endsAt },
  });
}

export async function getSessionById(sessionId) {
  if (USE_MOCKS) {
    await delay();
    sessionsState = sessionsState.map(syncExpiration);
    const found = sessionsState.find((s) => s.id === sessionId);
    if (!found) {
      throw new Error("Session introuvable.");
    }
    return {
      ...found,
      qr: { ...found.qr },
      stats: { ...found.stats },
    };
  }
  return apiRequest(`/sessions/${sessionId}`);
}

export async function getSessionAttendances(
  sessionId,
  { withSignatures = false } = {}
) {
  if (USE_MOCKS) {
    await delay(80);
    sessionsState = sessionsState.map(syncExpiration);
    const session = sessionsState.find((s) => s.id === sessionId);
    if (!session) {
      throw new Error("Session introuvable.");
    }

    const list = (session.attendances ?? []).map((item) => {
      const copy = {
        student: { ...item.student },
        status: item.status,
        signedAt: item.signedAt ?? null,
      };
      if (withSignatures) {
        copy.signature = item.signature ?? null;
      }
      return copy;
    });

    const presentCount = list.filter((a) => a.status !== "absent").length;
    return {
      attendances: list,
      stats: { present: presentCount, total: list.length },
    };
  }

  const query = withSignatures ? "?withSignatures=true" : "";
  return apiRequest(`/sessions/${sessionId}/attendances${query}`);
}

export async function updateStudentAttendance(
  sessionId,
  studentId,
  { status, signature = null }
) {
  if (USE_MOCKS) {
    await delay(100);
    if (status === "present_trainer" && !signature) {
      throw new Error("L'étudiant doit apposer sa signature avant validation.");
    }

    let updatedAttendance = null;
    let nextStats = { present: 0, total: 0 };

    sessionsState = sessionsState.map((s) => {
      if (s.id !== sessionId) return s;
      const nextAttendances = (s.attendances ?? []).map((item) => {
        if (item.student.id !== studentId) return item;
        const isPresent = status !== "absent";
        const nextItem = {
          ...item,
          status,
          signedAt: isPresent ? new Date().toISOString() : null,
          signature: status === "present_trainer" ? signature : null,
        };
        updatedAttendance = {
          student: { ...nextItem.student },
          status: nextItem.status,
          signedAt: nextItem.signedAt,
        };
        return nextItem;
      });

      const presentCount = nextAttendances.filter(
        (a) => a.status !== "absent"
      ).length;
      nextStats = { present: presentCount, total: nextAttendances.length };

      return {
        ...s,
        attendances: nextAttendances,
        stats: nextStats,
      };
    });

    if (!updatedAttendance) {
      throw new Error("Étudiant introuvable pour cette session.");
    }

    return { attendance: updatedAttendance, stats: nextStats };
  }

  return apiRequest(`/sessions/${sessionId}/attendances/${studentId}`, {
    method: "PUT",
    body: { status, signature },
  });
}

export async function openSessionQr(sessionId) {
  if (USE_MOCKS) {
    await delay();
    sessionsState = sessionsState.map(syncExpiration);
    const target = sessionsState.find((s) => s.id === sessionId);
    if (!target) {
      throw new Error("Session introuvable.");
    }
    if (target.qr?.state !== "not_started") {
      throw new Error(
        "Cet émargement a déjà été lancé et ne peut plus être rouvert."
      );
    }

    const now = Date.now();
    sessionsState = sessionsState.map((s) =>
      s.id === sessionId
        ? {
            ...s,
            status: "open",
            qr: {
              state: "active",
              launchedAt: new Date(now).toISOString(),
              expiresAt: new Date(now + QR_DURATION_MS).toISOString(),
            },
          }
        : s
    );

    const updated = sessionsState.find((s) => s.id === sessionId);
    return {
      ...updated,
      qr: { ...updated.qr },
      stats: { ...updated.stats },
    };
  }

  return apiRequest(`/sessions/${sessionId}/launch`, { method: "POST" });
}

export async function closeSessionQr(sessionId) {
  if (USE_MOCKS) {
    await delay();
    sessionsState = sessionsState.map((s) =>
      s.id === sessionId
        ? {
            ...s,
            status: "closed",
            phase: "finished",
            qr: { ...s.qr, state: "expired" },
          }
        : s
    );

    const updated = sessionsState.find((s) => s.id === sessionId);
    return {
      ...updated,
      qr: { ...updated.qr },
      stats: { ...updated.stats },
    };
  }

  return apiRequest(`/sessions/${sessionId}/close`, { method: "POST" });
}

export async function markStudentAttendance(sessionId, signatureDataUrl) {
  if (USE_MOCKS) {
    await delay();
    sessionsState = sessionsState.map(syncExpiration);
    const target = sessionsState.find((s) => s.id === sessionId);
    if (!target) {
      throw new Error("Session introuvable.");
    }
    if (target.qr?.state !== "active") {
      throw new Error("L'émargement est fermé ou a expiré.");
    }

    sessionsState = sessionsState.map((s) => {
      if (s.id !== sessionId) return s;
      const alreadyPresent = s.studentStatus === "present";
      const total = s.stats?.total ?? 0;
      const currentPresent = s.stats?.present ?? 0;
      return {
        ...s,
        studentStatus: "present",
        signatureDataUrl,
        stats: {
          ...s.stats,
          total,
          present: alreadyPresent
            ? currentPresent
            : Math.min(total, currentPresent + 1),
        },
      };
    });

    const updated = sessionsState.find((s) => s.id === sessionId);
    return {
      ...updated,
      qr: { ...updated.qr },
      stats: { ...updated.stats },
    };
  }

  return apiRequest(`/sessions/${sessionId}/sign`, {
    method: "POST",
    body: { signature: signatureDataUrl },
  });
}

export async function getStudentSessions() {
  if (USE_MOCKS) {
    await delay(80);
    sessionsState = sessionsState.map(syncExpiration);
    return sessionsState.map((s) => ({
      ...s,
      qr: { ...s.qr },
      myStatus: s.studentStatus ?? "absent",
    }));
  }
  return apiRequest("/sessions");
}

export async function scanSessionQr(sessionId, token) {
  if (USE_MOCKS) {
    await delay(80);
    sessionsState = sessionsState.map(syncExpiration);
    const session = sessionsState.find((s) => s.id === sessionId);
    if (!session) {
      throw new Error("Session introuvable.");
    }
    if (session.status === "closed" || session.phase === "finished") {
      throw new Error("L'émargement est fermé pour cette session.");
    }
    if (session.studentStatus === "present") {
      throw new Error("Ta présence est déjà enregistrée pour cette session.");
    }
    if (session.qr?.state === "not_started") {
      throw new Error("Le formateur n'a pas encore lancé l'émargement.");
    }
    if (session.qr?.state === "expired") {
      throw new Error(
        "Le délai de 15 minutes pour émarger est dépassé. Tu es noté absent pour cette session ; rapproche-toi de ton formateur ou de l'administration."
      );
    }

    const currentSlot = Math.floor(Date.now() / 8000);
    const parsedSlot = Number(token);
    if (
      Number.isFinite(parsedSlot) &&
      Math.abs(currentSlot - parsedSlot) > 1
    ) {
      throw new Error(
        "Ce QR code vient d'expirer. Scanne à nouveau l'écran du formateur."
      );
    }

    return {
      signTicket: `mock-ticket-${sessionId}-${Date.now()}`,
      session: {
        id: session.id,
        title: session.title,
        promotion: session.promotion,
        startsAt: session.startsAt,
        endsAt: session.endsAt,
      },
    };
  }

  return apiRequest(`/sessions/${sessionId}/scan`, {
    method: "POST",
    body: { token },
  });
}

export async function updateSession(sessionId, payload) {
  if (!sessionId) {
    throw new Error("Identifiant de session manquant.");
  }

  if (USE_MOCKS) {
    await delay();
    sessionsState = sessionsState.map(syncExpiration);
    const current = sessionsState.find((s) => s.id === sessionId);
    if (!current) {
      throw new Error("Session introuvable.");
    }
    if (current.phase === "finished" || current.status === "closed") {
      throw new Error("Impossible de modifier une session terminée.");
    }

    const cleanTitle =
      payload.title !== undefined ? payload.title.trim() : current.title;
    const nextStartsAt = payload.startsAt ?? current.startsAt;
    const nextEndsAt = payload.endsAt ?? current.endsAt;
    const startMs = new Date(nextStartsAt).getTime();
    const endMs = new Date(nextEndsAt).getTime();

    if (
      !cleanTitle ||
      cleanTitle.length > 100 ||
      !Number.isFinite(startMs) ||
      !Number.isFinite(endMs) ||
      endMs <= startMs
    ) {
      throw new Error(
        "Vérifie les informations de la session (titre, date et horaires valides)."
      );
    }

    const startIso = new Date(startMs).toISOString();
    const endIso = new Date(endMs).toISOString();
    const nextPhase = computePhase(startIso, endIso, current.status);

    let nextPromotion = current.promotion;
    let nextAttendances = current.attendances;
    let nextStats = current.stats;

    if (payload.promotionId && payload.promotionId !== current.promotion?.id) {
      const promo = MOCK_PROMOTIONS.find((p) => p.id === payload.promotionId);
      if (!promo) {
        throw new Error("Promotion introuvable.");
      }
      nextPromotion = { id: promo.id, name: promo.name };
      nextAttendances = buildInitialAttendances(promo.id);
      nextStats = { present: 0, total: nextAttendances.length };
    }

    const updated = {
      ...current,
      title: cleanTitle,
      promotion: nextPromotion,
      startsAt: startIso,
      endsAt: endIso,
      phase: nextPhase,
      attendances: nextAttendances,
      stats: nextStats,
    };

    sessionsState = sessionsState.map((s) => (s.id === sessionId ? updated : s));
    return {
      ...updated,
      qr: { ...updated.qr },
      stats: { ...updated.stats },
    };
  }

  return apiRequest(`/sessions/${sessionId}`, {
    method: "PATCH",
    body: payload,
  });
}

export async function deleteSession(sessionId) {
  if (!sessionId) {
    throw new Error("Identifiant de session manquant.");
  }

  if (USE_MOCKS) {
    await delay();
    sessionsState = sessionsState.map(syncExpiration);
    const target = sessionsState.find((s) => s.id === sessionId);
    if (!target) {
      throw new Error("Session introuvable.");
    }
    if (target.phase === "finished" || target.status === "closed") {
      throw new Error("Impossible de supprimer une session terminée.");
    }

    sessionsState = sessionsState.filter((s) => s.id !== sessionId);
    return { deleted: true, id: sessionId };
  }

  return apiRequest(`/sessions/${sessionId}`, {
    method: "DELETE",
  });
}