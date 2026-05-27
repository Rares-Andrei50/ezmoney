require('dotenv').config();
const express = require('express');
const session = require('express-session');
const path = require('path');

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.set('trust proxy', 1);

app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false, maxAge: 24 * 60 * 60 * 1000 }
}));

app.get('/', (req, res) => {
    if (req.session.userId) return res.sendFile(path.join(__dirname, 'views', 'home.html'));
    res.sendFile(path.join(__dirname, 'views', 'login.html'));
});
app.get('/register', (req, res) => res.sendFile(path.join(__dirname, 'views', 'register.html')));
app.get('/home', (req, res) => {
    if (!req.session.userId) return res.redirect('/');
    res.sendFile(path.join(__dirname, 'views', 'home.html'));
});
app.get('/cheltuieli', (req, res) => {
    if (!req.session.userId) return res.redirect('/');
    res.sendFile(path.join(__dirname, 'views', 'cheltuieli.html'));
});
app.get('/venituri', (req, res) => {
    if (!req.session.userId) return res.redirect('/');
    res.sendFile(path.join(__dirname, 'views', 'venituri.html'));
});
app.get('/grupuri', (req, res) => {
    if (!req.session.userId) return res.redirect('/');
    res.sendFile(path.join(__dirname, 'views', 'grupuri.html'));
});
app.get('/statistici', (req, res) => {
    if (!req.session.userId) return res.redirect('/');
    res.sendFile(path.join(__dirname, 'views', 'statistici.html'));
});

const authRoutes = require('./routes/auth');
const cheltuieliRoutes = require('./routes/cheltuieli');
const venituriRoutes = require('./routes/venituri');
const grupuriRoutes = require('./routes/grupuri');

app.use('/api/auth', authRoutes);
app.use('/api/cheltuieli', cheltuieliRoutes);
app.use('/api/venituri', venituriRoutes);
app.use('/api/grupuri', grupuriRoutes);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Serverul EZMoney ruleaza pe http://localhost:${PORT}`);
});