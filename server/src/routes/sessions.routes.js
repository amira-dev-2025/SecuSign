
const express = require('express');
const { randomUUID } = require('crypto');

const { pool } = require('../config');
const authenticateToken = require('../middleware/auth');
const authorizeRoles = require('../middleware/role');
const {
    generateQrToken,
    QR_ROTATION_SECONDS
} = require('../services/qr.service');
const {
    startQrRotation
} = require('../services/qr.scheduler');
const {
    scheduleSessionClosure
} = require('../services/session.scheduler');
const router = express.Router();


// Toutes les routes nécessitent un utilisateur authentifié
router.use(authenticateToken);

// GET /api/sessions
// Récupérer les séances selon le rôle de l'utilisateur
router.get('/', async (req, res) => {
    try {
        let query;
        let params = [];
        const { phase, promotionId, q, limit } = req.query;

        if (limit !== undefined) {
  const parsedLimit = Number(limit);

  if (!Number.isInteger(parsedLimit) || parsedLimit <= 0) {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Limit invalide.'
      }
    });
  }
}

        const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

if (promotionId && !uuidRegex.test(promotionId)) {
    return res.status(400).json({
        error: {
            code: 'VALIDATION_ERROR',
            message: 'Identifiant de promotion invalide.',
            fields: {
                promotionId: 'Identifiant de promotion invalide.'
            }
        }
    });
}

// Seuls les formateurs peuvent utiliser le filtre promotionId
if (promotionId && req.user.role !== 'trainer') {
    return res.status(403).json({
        error: {
            code: 'FORBIDDEN',
            message: 'Seuls les formateurs peuvent filtrer par promotion.'
        }
    });
}



        const allowedPhases = ['ongoing', 'upcoming', 'finished'];

let phases = [];

if (phase) {
    phases = phase.split(',').map(value => value.trim());

    const invalidPhases = phases.filter(
        (value) => !allowedPhases.includes(value)
    );

    if (invalidPhases.length > 0) {
        return res.status(400).json({
            error: {
                code: 'VALIDATION_ERROR',
                message: 'Phase invalide.',
                fields: {
                    phase: 'Les phases autorisées sont ongoing, upcoming et finished.'
                }
            }
        });
    }
}



        // Cas 1 : le formateur récupère ses propres séances
        if (req.user.role === 'trainer') {
            // Vérifier que le formateur est associé à la promotion demandée
if (promotionId) {
    const assignmentResult = await pool.query(
        `SELECT 1
         FROM promotion_trainers
         WHERE promotion_id = $1
         AND trainer_id = $2`,
        [promotionId, req.user.id]
    );

    if (assignmentResult.rows.length === 0) {
        return res.status(403).json({
            error: {
                code: 'FORBIDDEN',
                message: 'Vous n’avez pas accès à cette promotion.'
            }
        });
    }
}
            query = `
                SELECT
                    s.id,
                    s.title,
                    s.starts_at,
                    s.ends_at,
                    s.status,
                    s.qr_launched_at,
                    s.qr_expires_at,

                    p.id AS promotion_id,
                    p.name AS promotion_name,

                    u.id AS trainer_id,
                    u.first_name AS trainer_first_name,
                    u.last_name AS trainer_last_name,

                    COUNT(a.id) AS total,
                    COUNT(a.id) FILTER (
                        WHERE a.status IN ('present_scan', 'present_trainer')
                    ) AS present

                FROM sessions s

                JOIN promotions p
                    ON p.id = s.promotion_id

                JOIN users u
                    ON u.id = s.trainer_id

                LEFT JOIN attendance a
                    ON a.session_id = s.id

                WHERE s.trainer_id = $1
AND ($2::uuid IS NULL OR s.promotion_id = $2)
AND (
    $3::text IS NULL
    OR s.title ILIKE '%' || $3 || '%'
    OR p.name ILIKE '%' || $3 || '%'
)

                GROUP BY
                    s.id,
                    p.id,
                    u.id

                ORDER BY s.starts_at ASC
            `;

            params = [req.user.id, promotionId || null, q?.trim() || null];
        }

        // Cas 2 : l'étudiant récupère les séances de sa promotion
        else if (req.user.role === 'student') {
            query = `
                SELECT
                    s.id,
                    s.title,
                    s.starts_at,
                    s.ends_at,
                    s.status,
                    s.qr_launched_at,
                    s.qr_expires_at,

                    p.id AS promotion_id,
                    p.name AS promotion_name,

                    u.id AS trainer_id,
                    u.first_name AS trainer_first_name,
                    u.last_name AS trainer_last_name,

                    a.status AS my_status

                FROM sessions s

                JOIN promotions p
                    ON p.id = s.promotion_id

                JOIN users u
                    ON u.id = s.trainer_id

                LEFT JOIN attendance a
                    ON a.session_id = s.id
                    AND a.student_id = $1

                WHERE s.promotion_id = (
    SELECT promotion_id
    FROM users
    WHERE id = $1
)
AND (
    $2::text IS NULL
    OR s.title ILIKE '%' || $2 || '%'
    OR p.name ILIKE '%' || $2 || '%'
)

                ORDER BY s.starts_at ASC
            `;

            params = [req.user.id, q?.trim() || null];
        }

        else {
            return res.status(403).json({
                error: {
                    code: 'FORBIDDEN',
                    message: 'Rôle non autorisé.'
                }
            });
        }

        const result = await pool.query(query, params);
        const now = new Date();
        const sessions = result.rows.map((row) => {
            
            const startsAt = new Date(row.starts_at);
            const endsAt = new Date(row.ends_at);

            let phase;

            if (row.status === 'closed' || now > endsAt) {
                phase = 'finished';
            } else if (now >= startsAt && now <= endsAt) {
                phase = 'ongoing';
            } else {
                phase = 'upcoming';
            }

            let qrState = 'not_started';

            if (row.qr_launched_at) {
                qrState = (
                    !row.qr_expires_at ||
                    new Date(row.qr_expires_at) <= now
                )
                    ? 'expired'
                    : 'active';
            }

            const session = {
                id: row.id,
                title: row.title,

                promotion: {
                    id: row.promotion_id,
                    name: row.promotion_name
                },

                trainer: {
                    id: row.trainer_id,
                    firstName: row.trainer_first_name,
                    lastName: row.trainer_last_name
                },

                startsAt: row.starts_at,
                endsAt: row.ends_at,
                status: row.status,
                phase,

                qr: {
                    state: qrState,
                    launchedAt: row.qr_launched_at,
                    expiresAt: row.qr_expires_at
                }
            };

            if (req.user.role === 'trainer') {
                session.stats = {
                    total: Number(row.total),
                    present: Number(row.present)
                };
            } else {
                session.myStatus = row.my_status;
            }

            return session;
        });

        const filteredSessions = phases.length > 0
    ? sessions.filter(session => phases.includes(session.phase))
    : sessions;

const sortedSessions = [...filteredSessions].sort((a, b) => {
    // Les séances terminées viennent après les autres
    if (a.phase === 'finished' && b.phase !== 'finished') {
        return 1;
    }

    if (a.phase !== 'finished' && b.phase === 'finished') {
        return -1;
    }

    // Deux séances terminées : les plus récentes d'abord
    if (a.phase === 'finished' && b.phase === 'finished') {
        return new Date(b.endsAt) - new Date(a.endsAt);
    }

    // Séances en cours ou à venir : les plus proches d'abord
    return new Date(a.startsAt) - new Date(b.startsAt);
});

const limitedSessions = limit !== undefined
    ? sortedSessions.slice(0, Number(limit))
    : sortedSessions;

return res.status(200).json({ sessions: limitedSessions });

    } catch (error) {
        console.error('Erreur récupération séances :', error.message);

        return res.status(500).json({
            error: {
                code: 'INTERNAL_ERROR',
                message: 'Impossible de récupérer les séances.'
            }
        });
    }
});


// POST /api/sessions
// Créer une séance et les émargements initiaux des étudiants
router.post('/', authorizeRoles('trainer'), async (req, res) => {
    const { title, promotionId, startsAt, endsAt } = req.body;

    // 1. Validation des données
    const fields = {};

    if (
        typeof title !== 'string' ||
        !title.trim() ||
        title.trim().length > 100
    ) {
        fields.title = 'Le titre est obligatoire et ne doit pas dépasser 100 caractères.';
    }

    const uuidRegex =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (typeof promotionId !== 'string' || !uuidRegex.test(promotionId)) {
        fields.promotionId = 'Identifiant de promotion invalide.';
    }

    const startDate = new Date(startsAt);
    const endDate = new Date(endsAt);

    if (
        typeof startsAt !== 'string' ||
        Number.isNaN(startDate.getTime())
    ) {
        fields.startsAt = 'Date de début invalide.';
    }

    if (
        typeof endsAt !== 'string' ||
        Number.isNaN(endDate.getTime())
    ) {
        fields.endsAt = 'Date de fin invalide.';
    }

    if (
        !fields.startsAt &&
        !fields.endsAt &&
        endDate <= startDate
    ) {
        fields.endsAt = 'La date de fin doit être après la date de début.';
    }

    if (Object.keys(fields).length > 0) {
        return res.status(400).json({
            error: {
                code: 'VALIDATION_ERROR',
                message: 'Certaines données sont invalides.',
                fields
            }
        });
    }

    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        // 2. Vérifier que la promotion existe
        const promotionResult = await client.query(
            `SELECT id, name
             FROM promotions
             WHERE id = $1`,
            [promotionId]
        );

        if (promotionResult.rows.length === 0) {
            await client.query('ROLLBACK');

            return res.status(404).json({
                error: {
                    code: 'NOT_FOUND',
                    message: 'Promotion introuvable.'
                }
            });
        }

        // 3. Vérifier que le formateur est associé à cette promotion
        const assignmentResult = await client.query(
            `SELECT 1
             FROM promotion_trainers
             WHERE promotion_id = $1
             AND trainer_id = $2`,
            [promotionId, req.user.id]
        );

        if (assignmentResult.rows.length === 0) {
            await client.query('ROLLBACK');

            return res.status(403).json({
                error: {
                    code: 'FORBIDDEN',
                    message: 'Vous n’avez pas accès à cette promotion.'
                }
            });
        }

        // 4. Créer la séance
        const sessionId = randomUUID();

        const sessionResult = await client.query(
            `INSERT INTO sessions (
                id,
                title,
                promotion_id,
                trainer_id,
                starts_at,
                ends_at,
                status
             )
             VALUES ($1, $2, $3, $4, $5, $6, 'planned')
             RETURNING id, title, promotion_id, trainer_id,
                       starts_at, ends_at, status,
                       qr_launched_at, qr_expires_at`,
            [
                sessionId,
                title.trim(),
                promotionId,
                req.user.id,
                startDate.toISOString(),
                endDate.toISOString()
            ]
        );

        // 5. Créer un émargement absent pour chaque étudiant
        const attendanceResult = await client.query(
            `INSERT INTO attendance (
                id,
                session_id,
                promotion_id,
                student_id,
                status
             )
             SELECT
                gen_random_uuid(),
                $1,
                $2,
                id,
                'absent'
             FROM users
             WHERE promotion_id = $2
             AND role = 'student'
             RETURNING id`,
            [sessionId, promotionId]
        );

        // 6. Récupérer les informations du formateur
        const trainerResult = await client.query(
            `SELECT first_name, last_name
             FROM users
             WHERE id = $1`,
            [req.user.id]
        );

        await client.query('COMMIT');

const session = sessionResult.rows[0];
const trainer = trainerResult.rows[0];

// Programmer la fermeture automatique de la séance
scheduleSessionClosure(
    req.app.get('io'),
    session.id,
    session.ends_at
);

        return res.status(201).json({
            session: {
                id: session.id,
                title: session.title,
                promotion: {
                    id: promotionResult.rows[0].id,
                    name: promotionResult.rows[0].name
                },
                trainer: {
                    id: req.user.id,
                    firstName: trainer.first_name,
                    lastName: trainer.last_name
                },
                startsAt: session.starts_at,
                endsAt: session.ends_at,
                status: session.status,
                phase: new Date() < startDate
                    ? 'upcoming'
                    : new Date() <= endDate
                        ? 'ongoing'
                        : 'finished',
                qr: {
                    state: 'not_started',
                    launchedAt: session.qr_launched_at,
                    expiresAt: session.qr_expires_at
                },
                stats: {
                    present: 0,
                    total: attendanceResult.rowCount
                }
            }
        });

    } catch (error) {
        await client.query('ROLLBACK');

        console.error('Erreur création séance :', error.message);

        return res.status(500).json({
            error: {
                code: 'INTERNAL_ERROR',
                message: 'Impossible de créer la séance.'
            }
        });

    } finally {
        client.release();
    }
});

// GET /api/sessions/:sessionId
router.get('/:sessionId', async (req, res) => {
    try {
        const { sessionId } = req.params;
        const { id: userId, role } = req.user;

        // Vérifier que l'identifiant est un UUID valide
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

        if (!uuidRegex.test(sessionId)) {
            return res.status(400).json({
                error: {
                    code: 'VALIDATION_ERROR',
                    message: 'Identifiant de séance invalide.'
                }
            });
        }

        // Récupérer la séance et sa promotion
        const sessionResult = await pool.query(
            `SELECT
                s.id,
                s.title,
                s.promotion_id,
                s.starts_at,
                s.ends_at,
                s.status,
                p.name AS promotion_name
            FROM sessions s
            JOIN promotions p ON p.id = s.promotion_id
            WHERE s.id = $1`,
            [sessionId]
        );

        if (sessionResult.rows.length === 0) {
            return res.status(404).json({
                error: {
                    code: 'NOT_FOUND',
                    message: 'Séance introuvable.'
                }
            });
        }

        const session = sessionResult.rows[0];

        // Vérifier les droits d'accès
        if (role === 'trainer') {
            const assignmentResult = await pool.query(
                `SELECT 1
                 FROM promotion_trainers
                 WHERE trainer_id = $1
                 AND promotion_id = $2`,
                [userId, session.promotion_id]
            );

            if (assignmentResult.rows.length === 0) {
                return res.status(403).json({
                    error: {
                        code: 'FORBIDDEN',
                        message: 'Vous n’avez pas accès à cette séance.'
                    }
                });
            }
        } else if (role === 'student') {
            const studentResult = await pool.query(
                `SELECT 1
                 FROM users
                 WHERE id = $1
                 AND promotion_id = $2`,
                [userId, session.promotion_id]
            );

            if (studentResult.rows.length === 0) {
                return res.status(403).json({
                    error: {
                        code: 'FORBIDDEN',
                        message: 'Vous n’avez pas accès à cette séance.'
                    }
                });
            }
        }

        // Calculer la phase de la séance
        const now = new Date();
        const startsAt = new Date(session.starts_at);
        const endsAt = new Date(session.ends_at);

        let phase;

        if (session.status === 'closed' || now > endsAt) {
            phase = 'finished';
        } else if (now >= startsAt && now <= endsAt) {
            phase = 'ongoing';
        } else {
            phase = 'upcoming';
        }

        // Construire les informations communes
        const sessionData = {
    id: session.id,
    title: session.title,

    promotion: {
        id: session.promotion_id,
        name: session.promotion_name
    },

    startsAt: session.starts_at,
    endsAt: session.ends_at,
    status: session.status,
    phase
};

        // Réponse spécifique au formateur
        if (role === 'trainer') {
            const statsResult = await pool.query(
                `SELECT
                    COUNT(*) FILTER (
                        WHERE status IN ('present_scan', 'present_trainer')
                    ) AS present,
                    COUNT(*) AS total
                 FROM attendance
                 WHERE session_id = $1`,
                [sessionId]
            );

            sessionData.stats = {
                present: Number(statsResult.rows[0].present),
                total: Number(statsResult.rows[0].total)
            };
        }

        // Réponse spécifique à l'étudiant
        if (role === 'student') {
            const attendanceResult = await pool.query(
                `SELECT status
                 FROM attendance
                 WHERE session_id = $1
                 AND student_id = $2`,
                [sessionId, userId]
            );

            sessionData.myStatus = attendanceResult.rows[0]?.status || null;
        }

        return res.status(200).json({ session: sessionData });

    } catch (error) {
        console.error('Erreur GET /api/sessions/:sessionId :', error);

        return res.status(500).json({
            error: {
                code: 'INTERNAL_ERROR',
                message: 'Erreur interne du serveur.'
            }
        });
    }
});


// POST /api/sessions/:sessionId/launch
// Démarrer une séance et activer son QR code
router.post('/:sessionId/launch', authorizeRoles('trainer'), async (req, res) => {
    try {
        const { sessionId } = req.params;
        const userId = req.user.id;
        const io = req.app.get('io');
        const uuidRegex =
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

        // 1. Vérifier l'identifiant
        if (!uuidRegex.test(sessionId)) {
            return res.status(400).json({
                error: {
                    code: 'VALIDATION_ERROR',
                    message: 'Identifiant de séance invalide.'
                }
            });
        }

        // 2. Vérifier que la séance existe et appartient au formateur
        const sessionResult = await pool.query(
            `SELECT id, status, qr_launched_at, qr_expires_at
             FROM sessions
             WHERE id = $1
             AND trainer_id = $2`,
            [sessionId, userId]
        );

        if (sessionResult.rows.length === 0) {
            return res.status(404).json({
                error: {
                    code: 'NOT_FOUND',
                    message: 'Séance introuvable.'
                }
            });
        }

        const session = sessionResult.rows[0];

        // 3. Refuser une séance déjà fermée
        if (session.status === 'closed') {
            return res.status(409).json({
                error: {
                    code: 'SESSION_CLOSED',
                    message: 'Cette séance est déjà fermée.'
                }
            });
        }

        // 4. Refuser un QR code déjà lancé
        if (session.qr_launched_at) {
            return res.status(409).json({
                error: {
                    code: 'QR_ALREADY_LAUNCHED',
                    message: 'Le QR code a déjà été lancé.'
                }
            });
        }

        // 5. Calculer les dates du QR code
        const now = new Date();
        const expiresAt = new Date(now.getTime() + 15 * 60 * 1000);

        // 6. Démarrer la séance
        const updateResult = await pool.query(
            `UPDATE sessions
             SET status = 'open',
                 qr_launched_at = $1,
                 qr_expires_at = $2
             WHERE id = $3
             RETURNING id, status, qr_launched_at, qr_expires_at`,
            [now.toISOString(), expiresAt.toISOString(), sessionId]
        );

        const updatedSession = updateResult.rows[0];
        // Démarrer la rotation automatique du QR code
startQrRotation(io, sessionId, updatedSession.qr_expires_at);


        // Informer les clients que la séance a été mise à jour
io.to(`session:${sessionId}`).emit('session:updated', {
    sessionId,
    status: updatedSession.status,
    serverTime: new Date().toISOString()
});

        return res.status(200).json({
    session: {
        id: updatedSession.id,
        status: updatedSession.status,
        qr: {
            state: 'active',
            launchedAt: updatedSession.qr_launched_at,
            expiresAt: updatedSession.qr_expires_at
        }
    },
    serverTime: new Date().toISOString()
});

    } catch (error) {
        console.error('Erreur lancement séance :', error.message);

        return res.status(500).json({
            error: {
                code: 'INTERNAL_ERROR',
                message: 'Impossible de démarrer la séance.'
            }
        });
    }
});






// GET /api/sessions/:sessionId/qr
// Récupérer le token QR actif d'une séance
router.get('/:sessionId/qr', authorizeRoles('trainer'), async (req, res) => {
    try {
        const { sessionId } = req.params;
        const userId = req.user.id;

        const uuidRegex =
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

        // 1. Vérifier l'identifiant
        if (!uuidRegex.test(sessionId)) {
            return res.status(400).json({
                error: {
                    code: 'VALIDATION_ERROR',
                    message: 'Identifiant de séance invalide.'
                }
            });
        }

        // 2. Vérifier que la séance appartient au formateur
        const result = await pool.query(
            `SELECT id, status, qr_launched_at, qr_expires_at
             FROM sessions
             WHERE id = $1
             AND trainer_id = $2`,
            [sessionId, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: {
                    code: 'NOT_FOUND',
                    message: 'Séance introuvable.'
                }
            });
        }

        const session = result.rows[0];
        const now = new Date();
        const serverTime = now.toISOString();

        // 3. Vérifier que le QR code est actif
        if (
            session.status !== 'open' ||
            !session.qr_launched_at ||
            !session.qr_expires_at ||
            new Date(session.qr_expires_at) <= now
        ) {
            return res.status(409).json({
                error: {
                    code: 'QR_NOT_ACTIVE',
                    message: 'Le QR code n’est pas actif.'
                }
            });
        }

        // 4. Générer le token actuel
        const token = generateQrToken(sessionId, now.getTime());

        // 5. Calculer la prochaine rotation
        const intervalMs = QR_ROTATION_SECONDS * 1000;

        const nextRotation = new Date(
            (Math.floor(now.getTime() / intervalMs) + 1) * intervalMs
        );

        return res.status(200).json({
            token,
            rotatesAt: nextRotation.toISOString(),
            rotationSeconds: QR_ROTATION_SECONDS,
            expiresAt: session.qr_expires_at,
            serverTime
        });

    } catch (error) {
        console.error('Erreur récupération QR :', error.message);

        return res.status(500).json({
            error: {
                code: 'INTERNAL_ERROR',
                message: 'Impossible de récupérer le QR code.'
            }
        });
    }
});



module.exports = router;
