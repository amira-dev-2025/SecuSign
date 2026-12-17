
const express = require('express');

const authenticateToken = require('../middleware/auth');
const authorizeRoles = require('../middleware/role');
const { scanAttendance,
    getSessionAttendance,
    getStudentAttendanceHistory
 } = require('../services/attendance.service');

const router = express.Router();

router.use(authenticateToken);

// Émargement d'un étudiant par QR code
router.post(
    '/:sessionId/scan',
    authorizeRoles('student'),
    async (req, res) => {
        try {
            const { sessionId } = req.params;
            const { token } = req.body;

            if (!token) {
                return res.status(400).json({
                    error: {
                        code: 'QR_TOKEN_REQUIRED',
                        message: 'Le token QR est obligatoire.'
                    }
                });
            }

            const result = await scanAttendance(
                sessionId,
                req.user.id,
                token
            );

            if (!result.success) {
                const errors = {
                    SESSION_OR_STUDENT_NOT_FOUND: {
                        status: 404,
                        message: 'Séance ou étudiant introuvable.'
                    },
                    QR_EXPIRED: {
                        status: 400,
                        message: 'Le QR code a expiré ou la séance est fermée.'
                    },
                    INVALID_QR_TOKEN: {
                        status: 400,
                        message: 'Le QR code est invalide.'
                    },
                    ATTENDANCE_NOT_FOUND: {
                        status: 404,
                        message: 'Aucun émargement trouvé pour cette séance.'
                    },
                    ALREADY_MARKED: {
                        status: 409,
                        message: 'Votre présence est déjà enregistrée.'
                    }
                };

                const error = errors[result.code];

                return res.status(error.status).json({
                    error: {
                        code: result.code,
                        message: error.message
                    }
                });
            }

            return res.status(200).json({
                message: 'Votre présence a été enregistrée.',
                attendance: result.attendance
            });

        } catch (error) {
            console.error('Erreur émargement QR :', error.message);

            return res.status(500).json({
                error: {
                    code: 'INTERNAL_SERVER_ERROR',
                    message: 'Une erreur est survenue lors de l’émargement.'
                }
            });
        }
    }
);


// Consulter son historique de présences (étudiant)
router.get(
    '/my-history',
    authorizeRoles('student'),
    async (req, res) => {
        try {
            const history = await getStudentAttendanceHistory(
                req.user.id
            );

            return res.status(200).json({
                totalSessions: history.length,
                history
            });

        } catch (error) {
            console.error(
                'Erreur historique présences :',
                error.message
            );

            return res.status(500).json({
                error: {
                    code: 'INTERNAL_SERVER_ERROR',
                    message: 'Impossible de récupérer votre historique.'
                }
            });
        }
    }
);

// Consulter les émargements d'une séance (formateur)
router.get(
    '/:sessionId',
    authorizeRoles('trainer'),
    async (req, res) => {
        try {
            const { sessionId } = req.params;

            const result = await getSessionAttendance(
                sessionId,
                req.user.id
            );

            if (!result.success) {
                return res.status(404).json({
                    error: {
                        code: result.code,
                        message: 'Séance introuvable ou accès non autorisé.'
                    }
                });
            }

            return res.status(200).json({
                session: result.session,
                totalStudents: result.attendance.length,
                attendance: result.attendance
            });

        } catch (error) {
            console.error(
                'Erreur consultation émargements :',
                error.message
            );

            return res.status(500).json({
                error: {
                    code: 'INTERNAL_SERVER_ERROR',
                    message: 'Impossible de récupérer les émargements.'
                }
            });
        }
    }
);







module.exports = router;
