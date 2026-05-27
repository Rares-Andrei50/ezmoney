const express = require('express');
const router = express.Router();
const db = require('../config/db');

// Middleware autentificare
const authCheck = (req, res, next) => {
    if (!req.session.userId) return res.status(401).json({ success: false, message: 'Neautentificat.' });
    next();
};

// GET toate cheltuielile utilizatorului
router.get('/', authCheck, async (req, res) => {
    try {
        const [rows] = await db.execute(
            `SELECT e.*, c.name as category_name 
             FROM expenses e 
             LEFT JOIN categories c ON e.category_id = c.id 
             WHERE e.user_id = ? AND e.group_id IS NULL
             ORDER BY e.date DESC`,
            [req.session.userId]
        );
        res.json({ success: true, data: rows });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Eroare server.' });
    }
});

// GET categorii
router.get('/categorii', authCheck, async (req, res) => {
    try {
        const [rows] = await db.execute('SELECT * FROM categories');
        res.json({ success: true, data: rows });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Eroare server.' });
    }
});

// GET cheltuieli pentru grafice
router.get('/grafic', authCheck, async (req, res) => {
    const { interval } = req.query;
    let months = 1;
    if (interval === '3luni') months = 3;
    if (interval === '6luni') months = 6;
    try {
        const [rows] = await db.execute(
            `SELECT c.name as category, SUM(e.amount) as total, 
             DATE_FORMAT(e.date, '%Y-%m') as luna
             FROM expenses e
             LEFT JOIN categories c ON e.category_id = c.id
             WHERE e.user_id = ? 
             AND e.date >= DATE_SUB(NOW(), INTERVAL ? MONTH)
             AND e.group_id IS NULL
             GROUP BY c.name, DATE_FORMAT(e.date, '%Y-%m')
             ORDER BY luna`,
            [req.session.userId, months]
        );
        res.json({ success: true, data: rows });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Eroare server.' });
    }
});

// ADAUGA cheltuiala
router.post('/', authCheck, async (req, res) => {
    const { name, amount, category_id, is_recurring, group_id, members } = req.body;
    try {
        if (group_id && members && members.length > 0) {
            for (const member of members) {
                await db.execute(
                    'INSERT INTO expenses (user_id, name, amount, category_id, is_recurring, group_id) VALUES (?, ?, ?, ?, ?, ?)',
                    [member.user_id, name, member.amount, category_id, is_recurring || false, group_id]
                );
            }
        } else {
            await db.execute(
                'INSERT INTO expenses (user_id, name, amount, category_id, is_recurring, group_id) VALUES (?, ?, ?, ?, ?, ?)',
                [req.session.userId, name, amount, category_id, is_recurring || false, group_id || null]
            );
        }
        res.json({ success: true, message: 'Cheltuiala adaugata.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Eroare server.' });
    }
});

// EDITEAZA cheltuiala
router.put('/:id', authCheck, async (req, res) => {
    const { name, amount, category_id, is_recurring } = req.body;
    try {
        await db.execute(
            'UPDATE expenses SET name=?, amount=?, category_id=?, is_recurring=? WHERE id=? AND user_id=?',
            [name, amount, category_id, is_recurring, req.params.id, req.session.userId]
        );
        res.json({ success: true, message: 'Cheltuiala actualizata.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Eroare server.' });
    }
});

// STERGE cheltuiala
router.delete('/:id', authCheck, async (req, res) => {
    try {
        await db.execute(
            'DELETE FROM expenses WHERE id=? AND user_id=?',
            [req.params.id, req.session.userId]
        );
        res.json({ success: true, message: 'Cheltuiala stearsa.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Eroare server.' });
    }
});

// SCHIMBA CATEGORIA manual
router.put('/:id/categorie', authCheck, async (req, res) => {
    const { category_id } = req.body;
    try {
        await db.execute(
            'UPDATE expenses SET category_id=? WHERE id=? AND user_id=?',
            [category_id, req.params.id, req.session.userId]
        );
        res.json({ success: true, message: 'Categoria actualizata.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Eroare server.' });
    }
});

module.exports = router;