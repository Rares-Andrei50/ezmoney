const express = require('express');
const router = express.Router();
const db = require('../config/db');

const authCheck = (req, res, next) => {
    if (!req.session.userId) return res.status(401).json({ success: false, message: 'Neautentificat.' });
    next();
};

router.get('/', authCheck, async (req, res) => {
    try {
        const [rows] = await db.execute(
            'SELECT * FROM incomes WHERE user_id = ? ORDER BY date DESC',
            [req.session.userId]
        );
        res.json({ success: true, data: rows });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Eroare server.' });
    }
});

router.get('/grafic', authCheck, async (req, res) => {
    const { interval } = req.query;
    let months = 1;
    if (interval === '3luni') months = 3;
    if (interval === '6luni') months = 6;
    try {
        const [rows] = await db.execute(
            `SELECT SUM(amount) as total, DATE_FORMAT(date, '%Y-%m') as luna
             FROM incomes WHERE user_id = ?
             AND date >= DATE_SUB(NOW(), INTERVAL ? MONTH)
             GROUP BY DATE_FORMAT(date, '%Y-%m') ORDER BY luna`,
            [req.session.userId, months]
        );
        res.json({ success: true, data: rows });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Eroare server.' });
    }
});

router.post('/', authCheck, async (req, res) => {
    const { name, amount, is_recurring } = req.body;
    try {
        await db.execute(
            'INSERT INTO incomes (user_id, name, amount, is_recurring) VALUES (?, ?, ?, ?)',
            [req.session.userId, name, amount, is_recurring || false]
        );
        res.json({ success: true, message: 'Venit adaugat.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Eroare server.' });
    }
});

router.put('/:id', authCheck, async (req, res) => {
    const { name, amount, is_recurring } = req.body;
    try {
        await db.execute(
            'UPDATE incomes SET name=?, amount=?, is_recurring=? WHERE id=? AND user_id=?',
            [name, amount, is_recurring, req.params.id, req.session.userId]
        );
        res.json({ success: true, message: 'Venit actualizat.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Eroare server.' });
    }
});

router.delete('/:id', authCheck, async (req, res) => {
    try {
        await db.execute(
            'DELETE FROM incomes WHERE id=? AND user_id=?',
            [req.params.id, req.session.userId]
        );
        res.json({ success: true, message: 'Venit sters.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Eroare server.' });
    }
});

module.exports = router;