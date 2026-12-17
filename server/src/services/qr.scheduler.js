
const {
    generateQrToken,
    QR_ROTATION_SECONDS
} = require('./qr.service');

// Stocker les minuteurs de chaque séance
const activeQrTimers = new Map();

// Arrêter les minuteurs d'une séance
function stopQrRotation(sessionId) {
    const timers = activeQrTimers.get(sessionId);

    if (!timers) {
        return;
    }

    clearTimeout(timers.rotation);
    clearTimeout(timers.expiration);

    activeQrTimers.delete(sessionId);
}

// Démarrer la rotation automatique du QR
function startQrRotation(io, sessionId, expiresAt) {
    // Éviter les minuteurs en double
    stopQrRotation(sessionId);

    const expirationTime = new Date(expiresAt).getTime();

    if (Number.isNaN(expirationTime) || expirationTime <= Date.now()) {
        return;
    }

    const intervalMs = QR_ROTATION_SECONDS * 1000;

    const timers = {
        rotation: null,
        expiration: null
    };

    activeQrTimers.set(sessionId, timers);

    // Envoyer le QR code actuel
    function emitRotation() {
        const now = Date.now();

        if (now >= expirationTime) {
            return;
        }

        const nextRotation = new Date(
            (Math.floor(now / intervalMs) + 1) * intervalMs
        );

        const token = generateQrToken(sessionId, now);

        io.to(`session:${sessionId}`).emit('qr:rotate', {
            sessionId,
            token,
            rotatesAt: nextRotation.toISOString(),
            expiresAt: new Date(expirationTime).toISOString(),
            serverTime: new Date(now).toISOString()
        });
    }

    // Programmer la prochaine rotation sur la tranche de 8 secondes
    function scheduleNextRotation() {
        const now = Date.now();

        const nextRotationTime =
            (Math.floor(now / intervalMs) + 1) * intervalMs;

        const delay = nextRotationTime - now;

        timers.rotation = setTimeout(() => {
            if (Date.now() >= expirationTime) {
                stopQrRotation(sessionId);
                return;
            }

            emitRotation();
            scheduleNextRotation();
        }, delay);
    }

    // Envoyer immédiatement le premier QR code
    emitRotation();

    // Programmer les rotations suivantes
    scheduleNextRotation();

    // Programmer l'expiration du QR code
    timers.expiration = setTimeout(() => {
        io.to(`session:${sessionId}`).emit('qr:expired', {
            sessionId,
            serverTime: new Date().toISOString()
        });

        stopQrRotation(sessionId);
    }, expirationTime - Date.now());
}

module.exports = {
    startQrRotation,
    stopQrRotation
};
