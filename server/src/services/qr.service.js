
const crypto = require('crypto');

const QR_ROTATION_SECONDS = Number(
    process.env.QR_ROTATION_SECONDS || 8
);

// Générer le token QR pour une séance
function generateQrToken(sessionId, timestamp = Date.now()) {
    const secret = process.env.QR_SECRET;

    if (!secret) {
        throw new Error('QR_SECRET est manquant dans le fichier .env');
    }

    const slot = Math.floor(
        timestamp / (QR_ROTATION_SECONDS * 1000)
    );

    return crypto
        .createHmac('sha256', secret)
        .update(`${sessionId}:${slot}`)
        .digest('base64url');
}

// Vérifier le token actuel ou celui du cycle précédent
function verifyQrToken(sessionId, token, timestamp = Date.now()) {
    if (typeof token !== 'string' || !token) {
        return false;
    }

    const currentToken = generateQrToken(sessionId, timestamp);

    const previousToken = generateQrToken(
        sessionId,
        timestamp - QR_ROTATION_SECONDS * 1000
    );

    const tokens = [currentToken, previousToken];

    return tokens.some((expectedToken) => {
        const received = Buffer.from(token);
        const expected = Buffer.from(expectedToken);

        return (
            received.length === expected.length &&
            crypto.timingSafeEqual(received, expected)
        );
    });
}

module.exports = {
    generateQrToken,
    verifyQrToken,
    QR_ROTATION_SECONDS
};
