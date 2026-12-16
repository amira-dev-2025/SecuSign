
const express = require('express');
const http = require('http');
const cors = require('cors');
const helmet = require('helmet');
const { Server } = require('socket.io');

const { pool, PORT, FRONTEND_URL } = require('./config');
const authRoutes = require('./routes/auth.routes');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
    cors: {
        origin: FRONTEND_URL,
        methods: ['GET', 'POST'],
        allowedHeaders: ['Authorization', 'Content-Type']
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

// Routes
app.get('/', (req, res) => {
    res.json({
        message: 'Bienvenue sur SecuSign API',
        status: 'Server running'
    });
});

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

// Authentification
app.use('/api/auth', authRoutes);

// Socket.IO
io.on('connection', (socket) => {
    console.log('Utilisateur connecté :', socket.id);

    socket.on('disconnect', () => {
        console.log('Utilisateur déconnecté :', socket.id);
    });
});

server.listen(PORT, () => {
    console.log(`SecuSign API démarrée sur http://localhost:${PORT}`);
});

module.exports = {
    app,
    server,
    io
};
