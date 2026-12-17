
const express = require('express');
const http = require('http');
const cors = require('cors');
const helmet = require('helmet');
const { Server } = require('socket.io');

// Configuration
const { pool, PORT, FRONTEND_URL } = require('./config');

// Routes
const authRoutes = require('./routes/auth.routes');
const promotionsRoutes = require('./routes/promotions.routes');
const sessionsRoutes = require('./routes/sessions.routes');
const attendanceRoutes = require('./routes/attendance.routes');
// Services QR code
const { startQrRotation } = require('./services/qr.scheduler');
const {
    resumeSessionClosures
} = require('./services/session.scheduler');

const app = express();
const server = http.createServer(app);

// Configuration Socket.IO
const io = new Server(server, {
    cors: {
        origin: FRONTEND_URL,
        methods: ['GET', 'POST', 'PUT', 'DELETE'],
        allowedHeaders: ['Authorization', 'Content-Type']
    }
});

// Rendre Socket.IO accessible dans les routes Express
app.set('io', io);

const { verifyToken } = require('./services/token.service');
// Authentification des connexions Socket.IO
io.use((socket, next) => {
    try {
        const token = socket.handshake.auth?.token;

        if (!token) {
            return next(new Error('UNAUTHENTICATED'));
        }

        const payload = verifyToken(token);

        socket.user = {
            id: payload.sub,
            role: payload.role
        };

        next();
    } catch (error) {
        next(new Error('UNAUTHENTICATED'));
    }
});

// Sécurité
app.use(helmet());

app.use(cors({
    origin: FRONTEND_URL,
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Authorization', 'Content-Type'],
    exposedHeaders: ['Content-Disposition'],
    credentials: true
}));

// Taille maximale du JSON : 500 Ko
app.use(express.json({ limit: '500kb' }));

// Route principale
app.get('/', (req, res) => {
    res.json({
        message: 'Bienvenue sur SecuSign API',
        status: 'Server running'
    });
});

// Vérification de la connexion à la base de données
app.get('/api/health/db', async (req, res) => {
    try {
        const result = await pool.query('SELECT NOW()');

        res.json({
            status: 'connected',
            databaseTime: result.rows[0].now
        });
    } catch (error) {
        console.error('Erreur DB :', error.message);

        res.status(500).json({
            error: {
                code: 'INTERNAL_ERROR',
                message: 'Connexion à la base de données impossible.'
            }
        });
    }
});

// Routes d'authentification
app.use('/api/auth', authRoutes);

// Routes des promotions
app.use('/api/promotions', promotionsRoutes);

// Routes des séances
app.use('/api/sessions', sessionsRoutes);


app.use('/api/attendance', attendanceRoutes);

// Socket.IO
io.on('connection', (socket) => {
    console.log('Utilisateur connecté :', socket.id);

    // Rejoindre la salle d'une séance
    socket.on('session:join', async (sessionId, callback) => {
        try {
            if (
    typeof sessionId !== 'string' ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sessionId)
) {
    return callback?.({
        ok: false,
        error: {
            code: 'VALIDATION_ERROR'
        }
    });
}
            // Seuls les formateurs peuvent rejoindre une salle
            if (socket.user.role !== 'trainer') {
                return callback?.({
                    ok: false,
                    error: {
                        code: 'FORBIDDEN'
                    }
                });
            }

            // Vérifier que le formateur est associé à cette séance
            const result = await pool.query(
                `SELECT 1
                    FROM sessions s
                    JOIN promotion_trainers pt
                        ON pt.promotion_id = s.promotion_id
                    WHERE s.id = $1
                    AND s.trainer_id = $2
                    AND pt.trainer_id = $2`,
                [sessionId, socket.user.id]
            );

            if (result.rows.length === 0) {
                return callback?.({
                    ok: false,
                    error: {
                        code: 'FORBIDDEN'
                    }
                });
            }

            // Rejoindre la salle
            await socket.join(`session:${sessionId}`);

            return callback?.({
                ok: true
            });

        } catch (error) {
            console.error('Erreur session:join :', error.message);

            return callback?.({
                ok: false,
                error: {
                    code: 'INTERNAL_ERROR'
                }
            });
        }
    });

    // Quitter une salle
    socket.on('session:leave', (sessionId) => {
        socket.leave(`session:${sessionId}`);
    });

    socket.on('disconnect', () => {
        console.log('Utilisateur déconnecté :', socket.id);
    });
});


// Reprendre la rotation des QR codes après un redémarrage
async function resumeActiveQrRotations() {
    try {
        const result = await pool.query(`
            SELECT id, qr_expires_at
            FROM sessions
            WHERE status = 'open'
              AND qr_expires_at > NOW()
        `);

        for (const session of result.rows) {
            startQrRotation(
                io,
                session.id,
                session.qr_expires_at
            );
        }

        console.log(
            `${result.rows.length} rotation(s) QR reprise(s).`
        );

    } catch (error) {
        console.error(
            'Erreur lors de la reprise des QR codes :',
            error.message
        );
    }
}


// Démarrage du serveur
server.listen(PORT, async () => {
    console.log(`SecuSign API démarrée sur http://localhost:${PORT}`);

    await resumeActiveQrRotations();
    await resumeSessionClosures(io);
});

module.exports = {
    app,
    server,
    io
};
