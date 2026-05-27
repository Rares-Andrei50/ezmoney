const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const nodemailer = require('nodemailer');
const crypto = require('crypto');
require('dotenv').config();

// Configurare email
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

// INREGISTRARE
router.post('/register', async (req, res) => {
    const { username, email, password } = req.body;
    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        const token = crypto.randomBytes(32).toString('hex');
        await db.execute(
            'INSERT INTO users (username, email, password, confirm_token, confirmed) VALUES (?, ?, ?, ?, ?)',
            [username, email, hashedPassword, token, true]
        );
        res.json({ success: true, message: 'Cont creat cu succes! Te poti autentifica.' });
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            res.status(400).json({ success: false, message: 'Username sau email deja folosit.' });
        } else {
            res.status(500).json({ success: false, message: 'Eroare server.' });
        }
    }
});

// CONFIRMARE EMAIL
router.get('/confirm/:token', async (req, res) => {
    const { token } = req.params;
    try {
        const [rows] = await db.execute('SELECT * FROM users WHERE confirm_token = ?', [token]);
        if (rows.length === 0) return res.send('Token invalid.');
        await db.execute('UPDATE users SET confirmed = TRUE, confirm_token = NULL WHERE confirm_token = ?', [token]);
        res.redirect('/?confirmed=true');
    } catch (err) {
        res.status(500).send('Eroare server.');
    }
});

// LOGIN
router.post('/login', async (req, res) => {
    const { email, password } = req.body;
    try {
        const [rows] = await db.execute('SELECT * FROM users WHERE email = ?', [email]);
        if (rows.length === 0) return res.status(400).json({ success: false, message: 'Email sau parola incorecta.' });
        const user = rows[0];
        if (!user.confirmed) return res.status(400).json({ success: false, message: 'Contul nu este confirmat. Verifica emailul.' });
        const match = await bcrypt.compare(password, user.password);
        if (!match) return res.status(400).json({ success: false, message: 'Email sau parola incorecta.' });
        req.session.userId = user.id;
        req.session.username = user.username;
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Eroare server.' });
    }
});

// LOGOUT
router.post('/logout', (req, res) => {
    req.session.destroy();
    res.json({ success: true });
});

// RESETARE PAROLA
router.post('/forgot-password', async (req, res) => {
    const { email } = req.body;
    try {
        const [rows] = await db.execute('SELECT * FROM users WHERE email = ?', [email]);
        if (rows.length === 0) return res.status(400).json({ success: false, message: 'Email negasit.' });
        const newPassword = crypto.randomBytes(6).toString('hex');
        const hashed = await bcrypt.hash(newPassword, 10);
        await db.execute('UPDATE users SET password = ? WHERE email = ?', [hashed, email]);
        await transporter.sendMail({
            to: email,
            subject: 'Resetare parola EZMoney',
            html: `<p>Noua ta parola este: <strong>${newPassword}</strong></p>
                   <p>Te rugam sa o schimbi dupa autentificare.</p>`
        });
        res.json({ success: true, message: 'Parola noua trimisa pe email.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Eroare server.' });
    }
});

// SCHIMBARE PAROLA
router.post('/change-password', async (req, res) => {
    if (!req.session.userId) return res.status(401).json({ success: false, message: 'Neautentificat.' });
    const { oldPassword, newPassword } = req.body;
    try {
        const [rows] = await db.execute('SELECT * FROM users WHERE id = ?', [req.session.userId]);
        const user = rows[0];
        const match = await bcrypt.compare(oldPassword, user.password);
        if (!match) return res.status(400).json({ success: false, message: 'Parola veche incorecta.' });
        const hashed = await bcrypt.hash(newPassword, 10);
        await db.execute('UPDATE users SET password = ? WHERE id = ?', [hashed, req.session.userId]);
        res.json({ success: true, message: 'Parola schimbata cu succes.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Eroare server.' });
    }
});

// DATE USER CURENT
router.get('/me', (req, res) => {
    if (!req.session.userId) return res.status(401).json({ success: false });
    res.json({ success: true, userId: req.session.userId, username: req.session.username });
});

module.exports = router;