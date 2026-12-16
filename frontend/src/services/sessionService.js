import { apiRequest } from "./apiClient";
import { MOCK_PROMOTIONS } from "./mocks";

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

export async function getPromotions() {
  if (USE_MOCKS) {
    await delay(50);
    return MOCK_PROMOTIONS.map((p) => ({ ...p }));
  }
  return apiRequest("/promotions");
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

    const newSession = {
      id: crypto.randomUUID(),
      title: cleanTitle,
      promotion: { id: promo.id, name: promo.name },
      startsAt: startIso,
      endsAt: endIso,
      status: "planned",
      phase: computePhase(startIso, endIso, "planned"),
      qr: { state: "not_started", launchedAt: null, expiresAt: null },
      stats: { present: 0, total: promo.studentCount },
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