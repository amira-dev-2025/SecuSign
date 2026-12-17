
const crypto = require('crypto');

const { pool } = require('../config');
const { verifyQrToken } = require('./qr.service');

// Enregistrer l'émargement d'un étudiant par QR code
async function scanAttendance(sessionId, studentId, qrToken) {
    // 1. Vérifier la séance et l'appartenance de l'étudiant
    const sessionResult = await pool.query(
        `SELECT
            s.id,
            s.promotion_id,
            s.status,
            s.qr_launched_at,
            s.qr_expires_at,
            s.ends_at,
            u.id AS student_id
         FROM sessions s
         JOIN users u
           ON u.promotion_id = s.promotion_id
          AND u.id = $2
          AND u.role = 'student'
         WHERE s.id = $1`,
        [sessionId, studentId]
    );

    if (sessionResult.rows.length === 0) {
        return {
            success: false,
            code: 'SESSION_OR_STUDENT_NOT_FOUND'
        };
    }

    const session = sessionResult.rows[0];

    // 2. Vérifier que le QR code est encore actif
    const now = new Date();

    if (
        session.status !== 'open' ||
        !session.qr_launched_at ||
        !session.qr_expires_at ||
        new Date(session.qr_expires_at) <= now ||
        new Date(session.ends_at) <= now
    ) {
        return {
            success: false,
            code: 'QR_EXPIRED'
        };
    }

    // 3. Vérifier le token QR
    if (!verifyQrToken(sessionId, qrToken)) {
        return {
            success: false,
            code: 'INVALID_QR_TOKEN'
        };
    }

    // 4. Enregistrer l'émargement
    // On conserve uniquement le hash du token, pas le token original.
    const signature = 'qr:' + crypto
        .createHash('sha256')
        .update(qrToken)
        .digest('hex');

    const updateResult = await pool.query(
        `UPDATE attendance
         SET
            status = 'present_scan',
            signed_at = NOW(),
            signature = $3
         WHERE session_id = $1
           AND student_id = $2
           AND status = 'absent'
         RETURNING id, session_id, student_id, status, signed_at`,
        [sessionId, studentId, signature]
    );

    if (updateResult.rows.length === 0) {
        const existingResult = await pool.query(
            `SELECT status
             FROM attendance
             WHERE session_id = $1
               AND student_id = $2`,
            [sessionId, studentId]
        );

        if (existingResult.rows.length === 0) {
            return {
                success: false,
                code: 'ATTENDANCE_NOT_FOUND'
            };
        }

        return {
            success: false,
            code: 'ALREADY_MARKED',
            attendance: existingResult.rows[0]
        };
    }

    return {
        success: true,
        attendance: updateResult.rows[0]
    };
}


async function getSessionAttendance(sessionId, trainerId) {
    // Vérifier que la séance appartient au formateur
    const sessionResult = await pool.query(
        `SELECT id, title, promotion_id, starts_at, ends_at, status
         FROM sessions
         WHERE id = $1
           AND trainer_id = $2`,
        [sessionId, trainerId]
    );

    if (sessionResult.rows.length === 0) {
        return {
            success: false,
            code: 'SESSION_NOT_FOUND_OR_FORBIDDEN'
        };
    }

    // Récupérer les étudiants et leur statut de présence
    const attendanceResult = await pool.query(
        `SELECT
            a.id AS attendance_id,
            u.id AS student_id,
            u.first_name,
            u.last_name,
            u.email,
            a.status,
            a.signed_at,
            a.edited_by,
            a.edited_at
         FROM attendance a
         JOIN users u ON u.id = a.student_id
         WHERE a.session_id = $1
           AND a.promotion_id = $2
         ORDER BY u.last_name ASC, u.first_name ASC`,
        [sessionId, sessionResult.rows[0].promotion_id]
    );

    return {
        success: true,
        session: sessionResult.rows[0],
        attendance: attendanceResult.rows
    };
}


async function getStudentAttendanceHistory(studentId) {
    const result = await pool.query(
        `SELECT
            a.id AS attendance_id,
            s.id AS session_id,
            s.title AS session_title,
            s.starts_at,
            s.ends_at,
            s.status AS session_status,
            a.status AS attendance_status,
            a.signed_at,
            trainer.first_name AS trainer_first_name,
            trainer.last_name AS trainer_last_name
         FROM attendance a
         JOIN sessions s ON s.id = a.session_id
         JOIN users trainer ON trainer.id = s.trainer_id
         WHERE a.student_id = $1
         ORDER BY s.starts_at DESC`,
        [studentId]
    );

    return result.rows;
}



module.exports = {
    scanAttendance,
    getSessionAttendance,
    getStudentAttendanceHistory
};
