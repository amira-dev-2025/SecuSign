
const dotenv = require('dotenv');
const { Pool } = require('pg');

// Charger les variables du fichier .env
dotenv.config();

// Configuration du serveur
const PORT = process.env.PORT || 5000;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

// Vérifier les variables obligatoires
if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL est manquante dans le fichier .env');
}

if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET est manquante dans le fichier .env');
}

// Connexion à Supabase PostgreSQL
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: {
        rejectUnauthorized: false
    }
});

// Gestion des erreurs de connexion
pool.on('error', (error) => {
    console.error('Erreur PostgreSQL :', error.message);
});

module.exports = {
    pool,
    PORT,
    FRONTEND_URL
};
