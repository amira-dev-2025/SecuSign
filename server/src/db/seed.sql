
-- ============================================
-- SECUSIGN - SEED.SQL
-- Donnees de test
-- ============================================

-- Extension pour le hachage bcrypt
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

BEGIN;

-- ============================================
-- 1. PROMOTIONS
-- ============================================

INSERT INTO promotions (id, name)
VALUES
(
    '11111111-1111-4111-8111-111111111111',
    'B3 Informatique'
),
(
    '22222222-2222-4222-8222-222222222222',
    'M1 Cybersécurité'
)
ON CONFLICT (id) DO NOTHING;


-- ============================================
-- 2. FORMATEUR ET ETUDIANTS
-- Mot de passe commun : Password123!
-- Hachage bcrypt avec pgcrypto
-- ============================================

INSERT INTO users (
    id,
    first_name,
    last_name,
    email,
    password_hash,
    role,
    promotion_id
)
VALUES

-- Formatrice
(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'Marie',
    'Durand',
    'marie.durand@secusign.test',
    extensions.crypt(
        'Password123!',
        extensions.gen_salt('bf', 10)
    ),
    'trainer',
    NULL
),

-- Etudiants B3 Informatique
(
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
    'Léa',
    'Martin',
    'lea.martin@secusign.test',
    extensions.crypt('Password123!', extensions.gen_salt('bf', 10)),
    'student',
    '11111111-1111-4111-8111-111111111111'
),
(
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
    'Hugo',
    'Bernard',
    'hugo.bernard@secusign.test',
    extensions.crypt('Password123!', extensions.gen_salt('bf', 10)),
    'student',
    '11111111-1111-4111-8111-111111111111'
),
(
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3',
    'Sarah',
    'Petit',
    'sarah.petit@secusign.test',
    extensions.crypt('Password123!', extensions.gen_salt('bf', 10)),
    'student',
    '11111111-1111-4111-8111-111111111111'
),

-- Etudiants M1 Cybersécurité
(
    'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
    'Nadir',
    'Cherif',
    'nadir.cherif@secusign.test',
    extensions.crypt('Password123!', extensions.gen_salt('bf', 10)),
    'student',
    '22222222-2222-4222-8222-222222222222'
),
(
    'cccccccc-cccc-4ccc-8ccc-ccccccccccc2',
    'Chloé',
    'Robert',
    'chloe.robert@secusign.test',
    extensions.crypt('Password123!', extensions.gen_salt('bf', 10)),
    'student',
    '22222222-2222-4222-8222-222222222222'
)

ON CONFLICT (id) DO NOTHING;


-- ============================================
-- 3. ASSOCIATION FORMATEUR / PROMOTIONS
-- ============================================

INSERT INTO promotion_trainers (
    promotion_id,
    trainer_id
)
VALUES
(
    '11111111-1111-4111-8111-111111111111',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
),
(
    '22222222-2222-4222-8222-222222222222',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
)
ON CONFLICT DO NOTHING;


-- ============================================
-- 4. SESSIONS DE TEST
-- Les dates sont calculees avec NOW()
-- ============================================

INSERT INTO sessions (
    id,
    title,
    promotion_id,
    trainer_id,
    starts_at,
    ends_at,
    status
)
VALUES

-- Session terminée : hier
(
    'dddddddd-dddd-4ddd-8ddd-ddddddddddd1',
    'Algorithmique - Session terminée',
    '11111111-1111-4111-8111-111111111111',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    NOW() - INTERVAL '1 day 3 hours',
    NOW() - INTERVAL '1 day 2 hours',
    'closed'
),

-- Session en cours : commence 10 minutes avant le seed
(
    'dddddddd-dddd-4ddd-8ddd-ddddddddddd2',
    'Développement Web - Session en cours',
    '11111111-1111-4111-8111-111111111111',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    NOW() - INTERVAL '10 minutes',
    NOW() + INTERVAL '50 minutes',
    'planned'
),

-- Session à venir : demain
(
    'dddddddd-dddd-4ddd-8ddd-ddddddddddd3',
    'Cybersécurité - Session à venir',
    '22222222-2222-4222-8222-222222222222',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    date_trunc('day', NOW()) + INTERVAL '1 day 9 hours',
    date_trunc('day', NOW()) + INTERVAL '1 day 11 hours',
    'planned'
)

ON CONFLICT (id) DO NOTHING;


-- ============================================
-- 5. EMARGEMENTS INITIAUX
-- Tous les étudiants commencent absents
-- ============================================

INSERT INTO attendance (
    session_id,
    promotion_id,
    student_id,
    status
)
SELECT
    s.id,
    s.promotion_id,
    u.id,
    'absent'
FROM sessions s
INNER JOIN users u
    ON u.promotion_id = s.promotion_id
WHERE s.id IN (
    'dddddddd-dddd-4ddd-8ddd-ddddddddddd1',
    'dddddddd-dddd-4ddd-8ddd-ddddddddddd2',
    'dddddddd-dddd-4ddd-8ddd-ddddddddddd3'
)
AND u.role = 'student'
ON CONFLICT (session_id, student_id) DO NOTHING;

COMMIT;

-- ============================================
-- FIN DU SEED
-- ============================================
