
const { verifyToken } = require('../services/token.service');

function authenticateToken(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
            error: {
                code: 'UNAUTHENTICATED',
                message: 'Authentification requise.'
            }
        });
    }

    const token = authHeader.split(' ')[1];

    try {
        const payload = verifyToken(token);

        req.user = {
            id: payload.sub,
            role: payload.role
        };

        next();
    } catch (error) {
        const code = error.name === 'TokenExpiredError'
            ? 'TOKEN_EXPIRED'
            : 'UNAUTHENTICATED';

        return res.status(401).json({
            error: {
                code,
                message: code === 'TOKEN_EXPIRED'
                    ? 'Votre session a expiré.'
                    : 'Token invalide.'
            }
        });
    }
}

module.exports = authenticateToken;
