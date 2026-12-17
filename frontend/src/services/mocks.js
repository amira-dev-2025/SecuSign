export const MOCK_PASSWORD = "Password123!";

export const MOCK_USERS = [
  {
    id: "11111111-1111-4111-8111-111111111101",
    firstName: "Marie",
    lastName: "Durand",
    email: "marie.durand@secusign.test",
    role: "trainer",
    promotionId: null,
  },
  {
    id: "11111111-1111-4111-8111-111111111102",
    firstName: "Léa",
    lastName: "Martin",
    email: "lea.martin@secusign.test",
    role: "student",
    promotionId: "22222222-2222-4222-8222-222222222201",
  },
  {
    id: "11111111-1111-4111-8111-111111111103",
    firstName: "Hugo",
    lastName: "Bernard",
    email: "hugo.bernard@secusign.test",
    role: "student",
    promotionId: "22222222-2222-4222-8222-222222222201",
  },
  {
    id: "11111111-1111-4111-8111-111111111104",
    firstName: "Sarah",
    lastName: "Petit",
    email: "sarah.petit@secusign.test",
    role: "student",
    promotionId: "22222222-2222-4222-8222-222222222201",
  },
  {
    id: "11111111-1111-4111-8111-111111111105",
    firstName: "Nadir",
    lastName: "Cherif",
    email: "nadir.cherif@secusign.test",
    role: "student",
    promotionId: "22222222-2222-4222-8222-222222222202",
  },
  {
    id: "11111111-1111-4111-8111-111111111106",
    firstName: "Chloé",
    lastName: "Robert",
    email: "chloe.robert@secusign.test",
    role: "student",
    promotionId: "22222222-2222-4222-8222-222222222202",
  },
];

export const MOCK_PROMOTIONS = [
  {
    id: "22222222-2222-4222-8222-222222222201",
    name: "B3 Informatique",
    studentCount: 3,
  },
  {
    id: "22222222-2222-4222-8222-222222222202",
    name: "M1 Cybersécurité",
    studentCount: 2,
  },
];

const now = Date.now();
const iso = (offsetMs) => new Date(now + offsetMs).toISOString();

export const MOCK_SESSIONS = [
  {
    id: "33333333-3333-4333-8333-333333333301",
    title: "Algorithmique",
    promotion: {
      id: "22222222-2222-4222-8222-222222222201",
      name: "B3 Informatique",
    },
    trainer: {
      id: "11111111-1111-4111-8111-111111111101",
      firstName: "Marie",
      lastName: "Durand",
    },
    startsAt: iso(-10 * 60 * 1000),
    endsAt: iso(170 * 60 * 1000),
    status: "planned",
    phase: "ongoing",
    qr: { state: "not_started", launchedAt: null, expiresAt: null },
    stats: { present: 0, total: 3 },
    myStatus: "absent",
  },
  {
    id: "33333333-3333-4333-8333-333333333302",
    title: "Réseaux et sécurité",
    promotion: {
      id: "22222222-2222-4222-8222-222222222201",
      name: "B3 Informatique",
    },
    trainer: {
      id: "11111111-1111-4111-8111-111111111101",
      firstName: "Marie",
      lastName: "Durand",
    },
    startsAt: iso(-26 * 3600 * 1000),
    endsAt: iso(-23 * 3600 * 1000),
    status: "closed",
    phase: "finished",
    qr: { state: "expired", launchedAt: iso(-26 * 3600 * 1000), expiresAt: iso(-25.75 * 3600 * 1000) },
    stats: { present: 2, total: 3 },
    myStatus: "present_scan",
  },
  {
    id: "33333333-3333-4333-8333-333333333303",
    title: "Cryptographie appliquée",
    promotion: {
      id: "22222222-2222-4222-8222-222222222201",
      name: "B3 Informatique",
    },
    trainer: {
      id: "11111111-1111-4111-8111-111111111101",
      firstName: "Marie",
      lastName: "Durand",
    },
    startsAt: iso(24 * 3600 * 1000),
    endsAt: iso(27 * 3600 * 1000),
    status: "planned",
    phase: "upcoming",
    qr: { state: "not_started", launchedAt: null, expiresAt: null },
    stats: { present: 0, total: 3 },
    myStatus: "absent",
  },
];