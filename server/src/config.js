
const dotenv = require('dotenv');
const { Pool } = require('pg');

dotenv.config();

const PORT = process.env.PORT || 5000;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL est manquante dans le fichier .env');
}

if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET est manquante dans le fichier .env');
}

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DB_SSL === 'true'
        ? { rejectUnauthorized: false }
        : false
});

pool.on('error', (error) => {
    console.error('Erreur PostgreSQL :', error.message);
});

module.exports = {
    pool,
    PORT,
    FRONTEND_URL
};
