
const express = require('express');
const http = require('http');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { Server } = require('socket.io');

const { pool, PORT, FRONTEND_URL } = require('./config');

// Initialisation d'Express
const app = express();
const server = http.createServer(app);

// Initialisation de Socket.IO
const io = new Server(server, {
    cors: {
        origin: FRONTEND_URL,
        methods: ['GET', 'POST']
    }
});

// Middlewares de sécurité
app.use(helmet());

app.use(cors({
    origin: FRONTEND_URL,
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    credentials: true
}));

app.use(express.json());

// Limiter le nombre de requêtes
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    message: {
        message: 'Trop de requêtes. Réessayez plus tard.'
    }
});

app.use('/api', limiter);

// Route principale
app.get('/', (req, res) => {
    res.json({
        message: 'Bienvenue sur SecuSign API',
        status: 'Server running'
    });
});

// Vérifier la connexion à Supabase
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
            status: 'disconnected',
            message: 'Connexion à la base de données impossible'
        });
    }
});

// Connexion Socket.IO
io.on('connection', (socket) => {
    console.log('Utilisateur connecté :', socket.id);

    socket.on('disconnect', () => {
        console.log('Utilisateur déconnecté :', socket.id);
    });
});

// Démarrage du serveur
server.listen(PORT, () => {
    console.log(`SecuSign API démarrée sur http://localhost:${PORT}`);
});

module.exports = {
    app,
    server,
    io
};
