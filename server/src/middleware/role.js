
/**
 * Middleware de vérification des rôles
 * Doit être utilisé après authenticateToken.
 */

function authorizeRoles(...allowedRoles) {
    return (req, res, next) => {
        // Vérifier que l'utilisateur est authentifié
        if (!req.user) {
            return res.status(401).json({
                error: {
                    code: 'UNAUTHENTICATED',
                    message: 'Authentification requise.'
                }
            });
        }

        // Vérifier que son rôle est autorisé
        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                error: {
                    code: 'FORBIDDEN',
                    message: 'Vous n’avez pas les permissions nécessaires.'
                }
            });
        }

        next();
    };
}

module.exports = authorizeRoles;
