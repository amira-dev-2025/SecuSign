
const express = require('express');

const { pool } = require('../config');
const authenticateToken = require('../middleware/auth');
const authorizeRoles = require('../middleware/role');

const router = express.Router();

// Toutes les routes de ce fichier nécessitent un formateur authentifié
router.use(authenticateToken, authorizeRoles('trainer'));

// GET /api/promotions
// Récupérer les promotions attribuées au formateur connecté
router.get('/', async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                p.id,
                p.name,
                COUNT(u.id)::int AS student_count
             FROM promotion_trainers pt
             INNER JOIN promotions p
                ON p.id = pt.promotion_id
             LEFT JOIN users u
                ON u.promotion_id = p.id
                AND u.role = 'student'
             WHERE pt.trainer_id = $1
             GROUP BY p.id, p.name
             ORDER BY p.name ASC`,
            [req.user.id]
        );

        const promotions = result.rows.map((promotion) => ({
            id: promotion.id,
            name: promotion.name,
            studentCount: promotion.student_count
        }));

        return res.json({ promotions });

    } catch (error) {
        console.error('Erreur récupération promotions :', error.message);

        return res.status(500).json({
            error: {
                code: 'INTERNAL_ERROR',
                message: 'Impossible de récupérer les promotions.'
            }
        });
    }
});

// GET /api/promotions/:promoId
// Récupérer une promotion et ses étudiants
router.get('/:promoId', async (req, res) => {
    try {
        const { promoId } = req.params;

        // 1. Vérifier que la promotion existe
        const promotionResult = await pool.query(
            `SELECT id, name
             FROM promotions
             WHERE id = $1`,
            [promoId]
        );

        if (promotionResult.rows.length === 0) {
            return res.status(404).json({
                error: {
                    code: 'NOT_FOUND',
                    message: 'Promotion introuvable.'
                }
            });
        }

        // 2. Vérifier que le formateur est associé à cette promotion
        const assignmentResult = await pool.query(
            `SELECT 1
             FROM promotion_trainers
             WHERE promotion_id = $1
             AND trainer_id = $2`,
            [promoId, req.user.id]
        );

        if (assignmentResult.rows.length === 0) {
            return res.status(403).json({
                error: {
                    code: 'FORBIDDEN',
                    message: 'Vous n’avez pas accès à cette promotion.'
                }
            });
        }

        // 3. Récupérer les étudiants de la promotion
        const studentsResult = await pool.query(
            `SELECT id, first_name, last_name, email
             FROM users
             WHERE promotion_id = $1
             AND role = 'student'
             ORDER BY last_name ASC, first_name ASC`,
            [promoId]
        );

        // 4. Compter les étudiants
        const students = studentsResult.rows.map((student) => ({
            id: student.id,
            firstName: student.first_name,
            lastName: student.last_name,
            email: student.email
        }));

        return res.json({
            promotion: {
                id: promotionResult.rows[0].id,
                name: promotionResult.rows[0].name,
                studentCount: students.length
            },
            students
        });

    } catch (error) {
        console.error('Erreur récupération promotion :', error.message);

        return res.status(500).json({
            error: {
                code: 'INTERNAL_ERROR',
                message: 'Impossible de récupérer cette promotion.'
            }
        });
    }
});

module.exports = router;
