
const { pool } = require('../config');
const { stopQrRotation } = require('./qr.scheduler');

// Stocker les minuteurs de fermeture des séances
const activeSessionTimers = new Map();

// Programmer la fermeture automatique d'une séance
function scheduleSessionClosure(io, sessionId, endsAt) {
    // Éviter les minuteurs en double
    const existingTimer = activeSessionTimers.get(sessionId);

    if (existingTimer) {
        clearTimeout(existingTimer);
        activeSessionTimers.delete(sessionId);
    }

    const endTime = new Date(endsAt).getTime();

    if (Number.isNaN(endTime)) {
        return;
    }

    // Vérifier à nouveau la fermeture lorsque le minuteur arrive à échéance
    async function closeSession() {
        try {
            const result = await pool.query(
                `UPDATE sessions
                 SET status = 'closed'
                 WHERE id = $1
                   AND status != 'closed'
                   AND ends_at <= NOW()
                 RETURNING id, status, ends_at`,
                [sessionId]
            );

            // Si la séance a bien été fermée
            if (result.rows.length > 0) {
                stopQrRotation(sessionId);

                io.to(`session:${sessionId}`).emit('session:updated', {
                    sessionId,
                    status: 'closed',
                    serverTime: new Date().toISOString()
                });

                console.log(`Séance ${sessionId} fermée automatiquement.`);
                return;
            }

            // Si l'heure de fin n'est pas encore atteinte selon PostgreSQL,
            // reprogrammer la vérification.
            const checkResult = await pool.query(
                `SELECT ends_at, status
                 FROM sessions
                 WHERE id = $1`,
                [sessionId]
            );

            if (
    checkResult.rows.length > 0 &&
    checkResult.rows[0].status !== 'closed'
) {
    // Attendre 1 seconde avant de vérifier à nouveau
    const retryTimer = setTimeout(() => {
        activeSessionTimers.delete(sessionId);

        scheduleSessionClosure(
            io,
            sessionId,
            checkResult.rows[0].ends_at
        );
    }, 1000);

    activeSessionTimers.set(sessionId, retryTimer);
}
        } catch (error) {
    console.error(
        `Erreur fermeture séance ${sessionId} :`,
        error.message
    );

    // Réessayer automatiquement dans 10 secondes
    const retryTimer = setTimeout(() => {
        activeSessionTimers.delete(sessionId);

        scheduleSessionClosure(io, sessionId, endsAt);
    }, 10000);

    activeSessionTimers.set(sessionId, retryTimer);
}
    }

    // setTimeout accepte au maximum environ 24,8 jours
    const MAX_DELAY = 2147483647;
    const delay = Math.min(Math.max(0, endTime - Date.now()), MAX_DELAY);

    const timer = setTimeout(() => {
        activeSessionTimers.delete(sessionId);

        if (Date.now() < endTime) {
            scheduleSessionClosure(io, sessionId, endsAt);
        } else {
            closeSession();
        }
    }, delay);

    activeSessionTimers.set(sessionId, timer);
}

// Reprendre les fermetures automatiques au démarrage du serveur
async function resumeSessionClosures(io) {
    try {
        const result = await pool.query(
            `SELECT id, ends_at
             FROM sessions
             WHERE status != 'closed'`
        );

        for (const session of result.rows) {
            scheduleSessionClosure(io, session.id, session.ends_at);
        }

        console.log(
            `${result.rows.length} fermeture(s) automatique(s) programmée(s).`
        );
    } catch (error) {
        console.error(
            'Erreur reprise des fermetures automatiques :',
            error.message
        );
    }
}

module.exports = {
    scheduleSessionClosure,
    resumeSessionClosures
};
