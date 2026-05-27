const express = require('express');
const router = express.Router();
const db = require('../config/db');
const bcrypt = require('bcryptjs');

const authCheck = (req, res, next) => {
    if (!req.session.userId) return res.status(401).json({ success: false, message: 'Neautentificat.' });
    next();
};

router.get('/', authCheck, async (req, res) => {
    try {
        const [rows] = await db.execute(
            `SELECT g.*, gm.is_admin FROM groups_table g
             JOIN group_members gm ON g.id = gm.group_id
             WHERE gm.user_id = ?`,
            [req.session.userId]
        );
        res.json({ success: true, data: rows });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Eroare server.' });
    }
});

router.get('/:id/membri', authCheck, async (req, res) => {
    try {
        const [rows] = await db.execute(
            `SELECT u.id, u.username, gm.is_admin
             FROM group_members gm
             JOIN users u ON gm.user_id = u.id
             WHERE gm.group_id = ?`,
            [req.params.id]
        );
        res.json({ success: true, data: rows });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Eroare server.' });
    }
});

router.get('/:id/cheltuieli', authCheck, async (req, res) => {
    try {
        const [rows] = await db.execute(
            `SELECT e.*, u.username, c.name as category_name
             FROM expenses e
             JOIN users u ON e.user_id = u.id
             LEFT JOIN categories c ON e.category_id = c.id
             WHERE e.group_id = ? ORDER BY e.date DESC`,
            [req.params.id]
        );
        res.json({ success: true, data: rows });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Eroare server.' });
    }
});

router.get('/:id/grafic', authCheck, async (req, res) => {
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
             WHERE e.group_id = ?
             AND e.date >= DATE_SUB(NOW(), INTERVAL ? MONTH)
             GROUP BY c.name, DATE_FORMAT(e.date, '%Y-%m')
             ORDER BY luna`,
            [req.params.id, months]
        );
        res.json({ success: true, data: rows });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Eroare server.' });
    }
});

router.post('/creeaza', authCheck, async (req, res) => {
    const { name, password } = req.body;
    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        const [result] = await db.execute(
            'INSERT INTO groups_table (name, password) VALUES (?, ?)',
            [name, hashedPassword]
        );
        await db.execute(
            'INSERT INTO group_members (group_id, user_id, is_admin) VALUES (?, ?, ?)',
            [result.insertId, req.session.userId, true]
        );
        res.json({ success: true, message: 'Grup creat cu succes.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Eroare server.' });
    }
});

router.post('/intra', authCheck, async (req, res) => {
    const { name, password } = req.body;
    try {
        const [rows] = await db.execute(
            'SELECT * FROM groups_table WHERE name = ?', [name]
        );
        if (rows.length === 0) return res.status(400).json({ success: false, message: 'Grup negasit.' });
        const group = rows[0];
        const match = await bcrypt.compare(password, group.password);
        if (!match) return res.status(400).json({ success: false, message: 'Parola incorecta.' });
        const [existing] = await db.execute(
            'SELECT * FROM group_members WHERE group_id = ? AND user_id = ?',
            [group.id, req.session.userId]
        );
        if (existing.length > 0) return res.status(400).json({ success: false, message: 'Esti deja membru.' });
        await db.execute(
            'INSERT INTO group_members (group_id, user_id, is_admin) VALUES (?, ?, ?)',
            [group.id, req.session.userId, false]
        );
        res.json({ success: true, message: 'Ai intrat in grup.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Eroare server.' });
    }
});

router.delete('/:id/paraseste', authCheck, async (req, res) => {
    try {
        await db.execute(
            'DELETE FROM group_members WHERE group_id = ? AND user_id = ?',
            [req.params.id, req.session.userId]
        );
        res.json({ success: true, message: 'Ai parasit grupul.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Eroare server.' });
    }
});

router.delete('/:id/membri/:userId', authCheck, async (req, res) => {
    try {
        const [admin] = await db.execute(
            'SELECT * FROM group_members WHERE group_id = ? AND user_id = ? AND is_admin = true',
            [req.params.id, req.session.userId]
        );
        if (admin.length === 0) return res.status(403).json({ success: false, message: 'Nu esti admin.' });
        await db.execute(
            'DELETE FROM group_members WHERE group_id = ? AND user_id = ?',
            [req.params.id, req.params.userId]
        );
        res.json({ success: true, message: 'Membru eliminat.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Eroare server.' });
    }
});

router.put('/:id/cheltuieli/:expId', authCheck, async (req, res) => {
    const { name, amount, category_id } = req.body;
    try {
        const [admin] = await db.execute(
            'SELECT * FROM group_members WHERE group_id = ? AND user_id = ? AND is_admin = true',
            [req.params.id, req.session.userId]
        );
        if (admin.length === 0) return res.status(403).json({ success: false, message: 'Nu esti admin.' });
        await db.execute(
            'UPDATE expenses SET name=?, amount=?, category_id=? WHERE id=?',
            [name, amount, category_id, req.params.expId]
        );
        res.json({ success: true, message: 'Cheltuiala actualizata.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Eroare server.' });
    }
});

router.delete('/:id/cheltuieli/:expId', authCheck, async (req, res) => {
    try {
        const [admin] = await db.execute(
            'SELECT * FROM group_members WHERE group_id = ? AND user_id = ? AND is_admin = true',
            [req.params.id, req.session.userId]
        );
        if (admin.length === 0) return res.status(403).json({ success: false, message: 'Nu esti admin.' });
        await db.execute('DELETE FROM expenses WHERE id=?', [req.params.expId]);
        res.json({ success: true, message: 'Cheltuiala stearsa.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Eroare server.' });
    }
});

module.exports = router;