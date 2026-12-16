
const express = require('express');
const bcrypt = require('bcrypt');
const { rateLimit } = require('express-rate-limit');

const { pool } = require('../config');
const { generateToken } = require('../services/token.service');
const authenticateToken = require('../middleware/auth');

const router = express.Router();

// Limiter les tentatives de connexion
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        error: {
            code: 'TOO_MANY_REQUESTS',
            message: 'Trop de tentatives. Réessayez plus tard.'
        }
    }
});

// POST /api/auth/login
router.post('/login', loginLimiter, async (req, res) => {
    try {
        const { email, password } = req.body;

        if (
            typeof email !== 'string' ||
            typeof password !== 'string' ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                error: {
                    code: 'VALIDATION_ERROR',
                    message: 'Email et mot de passe obligatoires.'
                }
            });
        }

        const result = await pool.query(
            `SELECT id, first_name, last_name, email,
                    password_hash, role, promotion_id
             FROM users
             WHERE email = $1`,
            [email.trim().toLowerCase()]
        );

        const user = result.rows[0];

        if (!user || !(await bcrypt.compare(password, user.password_hash))) {
            return res.status(401).json({
                error: {
                    code: 'INVALID_CREDENTIALS',
                    message: 'Email ou mot de passe incorrect.'
                }
            });
        }

        const token = generateToken(user);

        return res.json({
            token,
            user: {
                id: user.id,
                firstName: user.first_name,
                lastName: user.last_name,
                email: user.email,
                role: user.role,
                promotionId: user.promotion_id
            }
        });

    } catch (error) {
        console.error('Erreur login :', error.message);

        return res.status(500).json({
            error: {
                code: 'INTERNAL_ERROR',
                message: 'Une erreur interne est survenue.'
            }
        });
    }
});

// GET /api/auth/me
router.get('/me', authenticateToken, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT id, first_name, last_name, email, role, promotion_id
             FROM users
             WHERE id = $1`,
            [req.user.id]
        );

        const user = result.rows[0];

        if (!user) {
            return res.status(401).json({
                error: {
                    code: 'UNAUTHENTICATED',
                    message: 'Utilisateur introuvable.'
                }
            });
        }

        return res.json({
            user: {
                id: user.id,
                firstName: user.first_name,
                lastName: user.last_name,
                email: user.email,
                role: user.role,
                promotionId: user.promotion_id
            }
        });

    } catch (error) {
        console.error('Erreur profil :', error.message);

        return res.status(500).json({
            error: {
                code: 'INTERNAL_ERROR',
                message: 'Une erreur interne est survenue.'
            }
        });
    }
});

module.exports = router;
