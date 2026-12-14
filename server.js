const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const cors = require('cors');
const bodyParser = require('body-parser');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const JWT_SECRET = 'your-secret-key-change-in-production';

// Middleware
app.use(cors({
    origin: ['http://localhost:3000', 'http://localhost:3001'],
    credentials: true
}));
app.options('*', cors()); // Разрешить preflight запросы
app.use(bodyParser.json());
app.use(express.static('.'));

// Middleware для логирования запросов
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} ${req.method} ${req.url}`);
    next();
});

// Подключение к базе данных
const db = new sqlite3.Database('./Restaurant.db', (err) => {
    if (err) {
        console.error('Ошибка подключения к базе данных:', err);
    } else {
        console.log('✅ Подключение к базе данных успешно');
        initializeDatabase();
    }
});

// ====================
// ФУНКЦИИ ПОМОЩНИКИ
// ====================

/**
 * Генерация JWT токена
 */
function generateToken(user) {
    return jwt.sign(
        {
            id: user.id,
            username: user.username,
            role: user.role
        },
        JWT_SECRET,
        { expiresIn: '24h' }
    );
}

/**
 * Проверка JWT токена
 */
function verifyToken(token) {
    try {
        return jwt.verify(token, JWT_SECRET);
    } catch (err) {
        return null;
    }
}

/**
 * Middleware для проверки аутентификации
 */
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
        return res.status(401).json({ error: 'Требуется аутентификация' });
    }
    
    const user = verifyToken(token);
    if (!user) {
        return res.status(403).json({ error: 'Недействительный токен' });
    }
    
    req.user = user;
    next();
}

/**
 * Middleware для проверки ролей
 */
function authorizeRoles(...allowedRoles) {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ error: 'Требуется аутентификация' });
        }
        
        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({ error: 'Недостаточно прав' });
        }
        
        next();
    };
}

// ====================
// ИНИЦИАЛИЗАЦИЯ БД
// ====================

/**
 * Инициализация базы данных
 */
function initializeDatabase() {
    // Таблица пользователей с поддержкой статуса
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        full_name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        phone TEXT,
        role TEXT NOT NULL CHECK(role IN ('customer', 'administrator', 'manager', 'director', 'superadmin')),
        status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'blocked', 'pending', 'inactive')),
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        last_login DATETIME,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`, () => {
        console.log('✅ Таблица users создана/обновлена');
    });

    // Триггер для обновления updated_at
    db.run(`CREATE TRIGGER IF NOT EXISTS update_users_timestamp 
            AFTER UPDATE ON users 
            BEGIN
                UPDATE users SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
            END`);

    // Таблица клиентов
    db.run(`CREATE TABLE IF NOT EXISTS customers (
        user_id INTEGER PRIMARY KEY,
        loyalty_points INTEGER DEFAULT 0,
        total_orders INTEGER DEFAULT 0,
        total_spent REAL DEFAULT 0,
        favorite_table INTEGER,
        notes TEXT,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )`, () => {
        console.log('✅ Таблица customers создана');
    });

    // Таблица бронирований
    db.run(`CREATE TABLE IF NOT EXISTS reservations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_id INTEGER NOT NULL,
        reservation_date DATE NOT NULL,
        reservation_time TIME NOT NULL,
        guests INTEGER NOT NULL,
        table_number INTEGER,
        status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'confirmed', 'cancelled', 'completed', 'no-show')),
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE CASCADE
    )`, () => {
        console.log('✅ Таблица reservations создана');
    });

    // Таблица заказов
    db.run(`CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_id INTEGER NOT NULL,
        order_date DATETIME DEFAULT CURRENT_TIMESTAMP,
        total_amount REAL NOT NULL,
        status TEXT DEFAULT 'new' CHECK(status IN ('new', 'preparing', 'ready', 'delivering', 'completed', 'cancelled')),
        payment_method TEXT,
        payment_status TEXT DEFAULT 'pending' CHECK(payment_status IN ('pending', 'paid', 'failed', 'refunded')),
        delivery_address TEXT,
        delivery_time TEXT,
        notes TEXT,
        FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE CASCADE
    )`, () => {
        console.log('✅ Таблица orders создана');
    });

    // Таблица позиций заказа
    db.run(`CREATE TABLE IF NOT EXISTS order_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER NOT NULL,
        menu_item_id INTEGER NOT NULL,
        quantity INTEGER NOT NULL CHECK(quantity > 0),
        unit_price REAL NOT NULL CHECK(unit_price >= 0),
        notes TEXT,
        FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
        FOREIGN KEY (menu_item_id) REFERENCES menu_items(id)
    )`, () => {
        console.log('✅ Таблица order_items создана');
    });

    // Таблица меню
    db.run(`CREATE TABLE IF NOT EXISTS menu_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT,
        category TEXT NOT NULL,
        price REAL NOT NULL CHECK(price >= 0),
        available BOOLEAN DEFAULT 1,
        image_url TEXT,
        preparation_time INTEGER DEFAULT 15,
        calories INTEGER,
        is_vegetarian BOOLEAN DEFAULT 0,
        is_spicy BOOLEAN DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`, () => {
        console.log('✅ Таблица menu_items создана');
        // Добавляем тестовые данные в меню
        addTestMenuItems();
    });

    // Таблица сотрудников
    db.run(`CREATE TABLE IF NOT EXISTS employees (
        user_id INTEGER PRIMARY KEY,
        position TEXT NOT NULL,
        hire_date DATE NOT NULL,
        salary REAL,
        schedule TEXT,
        department TEXT,
        emergency_contact TEXT,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )`, () => {
        console.log('✅ Таблица employees создана');
    });

    // Таблица аудита (логирование действий)
    db.run(`CREATE TABLE IF NOT EXISTS audit_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        action TEXT NOT NULL,
        table_name TEXT,
        record_id INTEGER,
        old_data TEXT,
        new_data TEXT,
        ip_address TEXT,
        user_agent TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    )`, () => {
        console.log('✅ Таблица audit_log создана');
    });

    // Таблица системных настроек
    db.run(`CREATE TABLE IF NOT EXISTS system_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        description TEXT,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`, () => {
        console.log('✅ Таблица system_settings создана');
        initializeSystemSettings();
    });

    // Создаем тестовых пользователей
    createTestUsers();
}

/**
 * Инициализация системных настроек
 */
function initializeSystemSettings() {
    const defaultSettings = [
        ['site_name', 'Ресторан "Вкус жизни"', 'Название ресторана'],
        ['working_hours_start', '10:00', 'Время открытия'],
        ['working_hours_end', '23:00', 'Время закрытия'],
        ['max_table_capacity', '8', 'Максимальное количество гостей за столом'],
        ['reservation_timeout', '15', 'Время ожидания для брони (минуты)'],
        ['loyalty_points_per_rub', '1', 'Баллов лояльности за 1 рубль'],
        ['require_2fa_admin', '0', 'Требовать 2FA для администраторов'],
        ['max_login_attempts', '5', 'Максимум неудачных попыток входа'],
        ['session_timeout', '24', 'Время жизни сессии (часы)'],
        ['backup_interval', '24', 'Интервал автоматического бэкапа (часы)']
    ];

    const stmt = db.prepare('INSERT OR IGNORE INTO system_settings (key, value, description) VALUES (?, ?, ?)');
    defaultSettings.forEach(setting => {
        stmt.run(setting);
    });
    stmt.finalize();
    console.log('✅ Системные настройки инициализированы');
}

/**
 * Добавление тестовых данных в меню
 */
function addTestMenuItems() {
    const menuItems = [
        ['Борщ', 'Традиционный украинский суп', 'Супы', 350, 1, 'https://example.com/borscht.jpg', 20, 150, 1, 0],
        ['Стейк Рибай', 'Сочный стейк с овощами', 'Горячие блюда', 1200, 1, 'https://example.com/steak.jpg', 30, 450, 0, 0],
        ['Цезарь с курицей', 'Салат с соусом цезарь', 'Салаты', 450, 1, 'https://example.com/caesar.jpg', 15, 320, 0, 0],
        ['Тирамису', 'Итальянский десерт', 'Десерты', 300, 1, 'https://example.com/tiramisu.jpg', 10, 280, 0, 0],
        ['Кофе латте', 'Ароматный кофе с молоком', 'Напитки', 200, 1, 'https://example.com/latte.jpg', 5, 120, 1, 0],
        ['Пицца Маргарита', 'Классическая итальянская пицца', 'Пицца', 550, 1, 'https://example.com/pizza.jpg', 25, 380, 1, 0],
        ['Суп том-ям', 'Острый тайский суп с креветками', 'Супы', 480, 1, 'https://example.com/tomyam.jpg', 20, 180, 0, 1],
        ['Бургер с говядиной', 'Домашний бургер с картофелем', 'Фастфуд', 420, 1, 'https://example.com/burger.jpg', 15, 520, 0, 0],
        ['Мохито', 'Освежающий коктейль', 'Напитки', 350, 1, 'https://example.com/mojito.jpg', 5, 180, 1, 0],
        ['Чизкейк', 'Нежный десерт из сыра', 'Десерты', 320, 1, 'https://example.com/cheesecake.jpg', 10, 310, 1, 0]
    ];

    // Проверяем, есть ли уже данные
    db.get('SELECT COUNT(*) as count FROM menu_items', (err, row) => {
        if (err) {
            console.error('Ошибка проверки меню:', err);
            return;
        }
        if (row.count === 0) {
            const stmt = db.prepare(`INSERT INTO menu_items 
                (name, description, category, price, available, image_url, preparation_time, calories, is_vegetarian, is_spicy) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
            menuItems.forEach(item => {
                stmt.run(item);
            });
            stmt.finalize();
            console.log('✅ Тестовые данные меню добавлены');
        }
    });
}

/**
 * Создание тестовых пользователей
 */
async function createTestUsers() {
    const users = [
        { 
            username: 'superadmin', 
            password: 'superadmin123', 
            full_name: 'Суперадминистратор Системы', 
            email: 'superadmin@restaurant.com', 
            role: 'superadmin',
            status: 'active'
        },
        { 
            username: 'admin', 
            password: 'admin123', 
            full_name: 'Администратор', 
            email: 'admin@restaurant.com', 
            role: 'administrator',
            status: 'active'
        },
        { 
            username: 'director', 
            password: 'director123', 
            full_name: 'Директор Иванов', 
            email: 'director@restaurant.com', 
            role: 'director',
            status: 'active'
        },
        { 
            username: 'manager', 
            password: 'manager123', 
            full_name: 'Менеджер Петрова', 
            email: 'manager@restaurant.com', 
            role: 'manager',
            status: 'active'
        },
        { 
            username: 'client1', 
            password: 'client123', 
            full_name: 'Иван Петров', 
            email: 'client1@mail.com', 
            role: 'customer',
            status: 'active'
        },
        { 
            username: 'client2', 
            password: 'client123', 
            full_name: 'Мария Сидорова', 
            email: 'client2@mail.com', 
            role: 'customer',
            status: 'active'
        },
        { 
            username: 'blocked_user', 
            password: 'blocked123', 
            full_name: 'Заблокированный Пользователь', 
            email: 'blocked@mail.com', 
            role: 'customer',
            status: 'blocked'
        },
        { 
            username: 'pending_user', 
            password: 'pending123', 
            full_name: 'Пользователь в Ожидании', 
            email: 'pending@mail.com', 
            role: 'customer',
            status: 'pending'
        }
    ];

    for (const user of users) {
        try {
            // Проверяем, существует ли пользователь
            const existingUser = await new Promise((resolve, reject) => {
                db.get('SELECT * FROM users WHERE username = ? OR email = ?', [user.username, user.email], (err, row) => {
                    if (err) reject(err);
                    else resolve(row);
                });
            });
            
            if (!existingUser) {
                const password_hash = await bcrypt.hash(user.password, 10);
                
                const userId = await new Promise((resolve, reject) => {
                    db.run(`INSERT INTO users (username, password_hash, full_name, email, role, status) 
                            VALUES (?, ?, ?, ?, ?, ?)`,
                        [user.username, password_hash, user.full_name, user.email, user.role, user.status],
                        function(err) {
                            if (err) reject(err);
                            else resolve(this.lastID);
                        }
                    );
                });
                
                console.log(`✅ Пользователь ${user.username} создан`);
                
                // Если это клиент, создаем запись в customers
                if (user.role === 'customer') {
                    await new Promise((resolve, reject) => {
                        db.run('INSERT INTO customers (user_id) VALUES (?)', [userId], function(err) {
                            if (err) reject(err);
                            else resolve();
                        });
                    });
                }
                
                // Если это сотрудник (не клиент), создаем запись в employees
                if (user.role !== 'customer') {
                    const positions = {
                        'superadmin': 'Суперадминистратор',
                        'administrator': 'Администратор',
                        'manager': 'Менеджер',
                        'director': 'Директор'
                    };
                    
                    await new Promise((resolve, reject) => {
                        db.run(`INSERT INTO employees (user_id, position, hire_date) 
                                VALUES (?, ?, ?)`,
                            [userId, positions[user.role] || 'Сотрудник', new Date().toISOString().split('T')[0]],
                            function(err) {
                                if (err) reject(err);
                                else resolve();
                            }
                        );
                    });
                }
            }
        } catch (error) {
            console.error(`❌ Ошибка создания пользователя ${user.username}:`, error.message);
        }
    }
}

/**
 * Логирование действия в аудит
 */
function logAudit(userId, action, tableName = null, recordId = null, oldData = null, newData = null, req = null) {
    const ip = req ? req.ip : null;
    const userAgent = req ? req.headers['user-agent'] : null;
    
    db.run(`INSERT INTO audit_log (user_id, action, table_name, record_id, old_data, new_data, ip_address, user_agent)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [userId, action, tableName, recordId, 
         oldData ? JSON.stringify(oldData) : null, 
         newData ? JSON.stringify(newData) : null,
         ip, userAgent]
    );
}

// ====================
// API ENDPOINTS
// ====================

// Регистрация пользователя
app.post('/api/register', async (req, res) => {
    const { username, password, full_name, email, phone, role = 'customer' } = req.body;
    
    // Валидация
    if (!username || !password || !full_name || !email) {
        return res.status(400).json({ error: 'Все обязательные поля должны быть заполнены' });
    }
    
    if (password.length < 6) {
        return res.status(400).json({ error: 'Пароль должен содержать минимум 6 символов' });
    }
    
    if (!email.includes('@')) {
        return res.status(400).json({ error: 'Некорректный email' });
    }
    
    try {
        // Проверяем, существует ли пользователь
        const existingUser = await new Promise((resolve, reject) => {
            db.get('SELECT * FROM users WHERE username = ? OR email = ?', [username, email], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
        
        if (existingUser) {
            return res.status(400).json({ error: 'Пользователь с таким именем или email уже существует' });
        }
        
        const password_hash = await bcrypt.hash(password, 10);
        
        const userId = await new Promise((resolve, reject) => {
            db.run(`INSERT INTO users (username, password_hash, full_name, email, phone, role, status)
                    VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
                [username, password_hash, full_name, email, phone || null, role],
                function(err) {
                    if (err) reject(err);
                    else resolve(this.lastID);
                }
            );
        });
        
        // Если это клиент, создаем запись в таблице customers
        if (role === 'customer') {
            await new Promise((resolve, reject) => {
                db.run(`INSERT INTO customers (user_id) VALUES (?)`, [userId], function(err) {
                    if (err) reject(err);
                    else resolve();
                });
            });
        }
        
        // Логируем действие
        logAudit(userId, 'REGISTER', 'users', userId, null, 
                { username, email, role }, req);
        
        // Генерируем токен
        const token = generateToken({
            id: userId,
            username: username,
            role: role
        });
        
        res.json({ 
            success: true, 
            userId: userId,
            token: token,
            message: 'Пользователь успешно зарегистрирован. Ожидайте активации.' 
        });
        
    } catch (error) {
        console.error('Ошибка регистрации:', error);
        res.status(500).json({ error: 'Внутренняя ошибка сервера' });
    }
});

// Авторизация
app.post('/api/login', async (req, res) => {
    const { username, password } = req.body;
    
    if (!username || !password) {
        return res.status(400).json({ error: 'Имя пользователя и пароль обязательны' });
    }
    
    try {
        const user = await new Promise((resolve, reject) => {
            db.get(`SELECT * FROM users WHERE username = ?`, [username], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
        
        if (!user) {
            return res.status(401).json({ error: 'Пользователь не найден' });
        }
        
        // Проверяем статус пользователя
        if (user.status === 'blocked') {
            return res.status(403).json({ error: 'Учетная запись заблокирована' });
        }
        
        if (user.status === 'pending') {
            return res.status(403).json({ error: 'Учетная запись ожидает активации администратором' });
        }
        
        if (user.status === 'inactive') {
            return res.status(403).json({ error: 'Учетная запись неактивна' });
        }
        
        try {
            const isValidPassword = await bcrypt.compare(password, user.password_hash);
            if (!isValidPassword) {
                // Логируем неудачную попытку входа
                logAudit(user.id, 'LOGIN_FAILED', 'users', user.id, null, 
                        { reason: 'invalid_password' }, req);
                return res.status(401).json({ error: 'Неверный пароль' });
            }
            
            // Обновляем время последнего входа
            await new Promise((resolve, reject) => {
                db.run('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?', [user.id], function(err) {
                    if (err) reject(err);
                    else resolve();
                });
            });
            
            // Убираем хеш пароля из ответа
            const { password_hash, ...userData } = user;
            
            // Генерируем токен
            const token = generateToken({
                id: user.id,
                username: user.username,
                role: user.role
            });
            
            // Логируем успешный вход
            logAudit(user.id, 'LOGIN_SUCCESS', 'users', user.id, null, null, req);
            
            res.json({
                ...userData,
                token: token,
                message: 'Авторизация успешна'
            });
        } catch (error) {
            console.error('Ошибка проверки пароля:', error);
            res.status(500).json({ error: 'Ошибка проверки пароля' });
        }
    } catch (error) {
        console.error('Ошибка БД при входе:', error);
        res.status(500).json({ error: 'Внутренняя ошибка сервера' });
    }
});

// Проверка токена
app.get('/api/verify-token', authenticateToken, (req, res) => {
    db.get('SELECT id, username, full_name, email, phone, role, status FROM users WHERE id = ?', 
        [req.user.id], (err, user) => {
            if (err || !user) {
                return res.status(404).json({ error: 'Пользователь не найден' });
            }
            res.json({ user });
        });
});

// ====================
// ПОЛЬЗОВАТЕЛИ
// ====================

// Получить текущего пользователя
app.get('/api/user/me', authenticateToken, (req, res) => {
    db.get(`SELECT id, username, full_name, email, phone, role, status, created_at, last_login 
            FROM users WHERE id = ?`,
        [req.user.id],
        (err, user) => {
            if (err) return res.status(500).json({ error: err.message });
            if (!user) return res.status(404).json({ error: 'Пользователь не найден' });
            
            // Добавляем данные клиента, если это клиент
            if (user.role === 'customer') {
                db.get(`SELECT loyalty_points, total_orders, total_spent 
                        FROM customers WHERE user_id = ?`,
                    [user.id],
                    (err, customer) => {
                        if (customer) {
                            user.customer_data = customer;
                        }
                        res.json(user);
                    }
                );
            } else {
                res.json(user);
            }
        }
    );
});

// Получить всех пользователей (только для администраторов)
app.get('/api/users', authenticateToken, authorizeRoles('superadmin', 'director', 'manager', 'administrator'), (req, res) => {
    const { status, role, search } = req.query;
    let query = `SELECT id, username, full_name, email, phone, role, status, created_at, last_login 
                 FROM users WHERE 1=1`;
    const params = [];
    
    if (status) {
        query += ' AND status = ?';
        params.push(status);
    }
    
    if (role) {
        query += ' AND role = ?';
        params.push(role);
    }
    
    if (search) {
        query += ' AND (username LIKE ? OR full_name LIKE ? OR email LIKE ?)';
        const searchTerm = `%${search}%`;
        params.push(searchTerm, searchTerm, searchTerm);
    }
    
    query += ' ORDER BY created_at DESC';
    
    db.all(query, params, (err, users) => {
        if (err) return res.status(500).json({ error: err.message });
        
        // Для суперадмина и директора показываем всех
        if (req.user.role === 'superadmin' || req.user.role === 'director') {
            res.json(users);
        } 
        // Для менеджера и администратора скрываем суперадминов и директоров
        else {
            const filteredUsers = users.filter(user => 
                user.role !== 'superadmin' && user.role !== 'director'
            );
            res.json(filteredUsers);
        }
    });
});

// Получить пользователя по ID (администраторы)
app.get('/api/users/:id', authenticateToken, authorizeRoles('superadmin', 'director', 'manager', 'administrator'), (req, res) => {
    const userId = req.params.id;
    
    // Проверка прав: администраторы не могут просматривать суперадминов и директоров
    if (req.user.role === 'administrator' || req.user.role === 'manager') {
        db.get('SELECT role FROM users WHERE id = ?', [userId], (err, targetUser) => {
            if (targetUser && (targetUser.role === 'superadmin' || targetUser.role === 'director')) {
                return res.status(403).json({ error: 'Недостаточно прав для просмотра этого пользователя' });
            }
            
            getUserDetails(userId, res);
        });
    } else {
        getUserDetails(userId, res);
    }
});

function getUserDetails(userId, res) {
    db.get(`SELECT id, username, full_name, email, phone, role, status, created_at, last_login 
            FROM users WHERE id = ?`,
        [userId],
        (err, user) => {
            if (err) return res.status(500).json({ error: err.message });
            if (!user) return res.status(404).json({ error: 'Пользователь не найден' });
            
            // Добавляем дополнительные данные в зависимости от роли
            if (user.role === 'customer') {
                db.get(`SELECT loyalty_points, total_orders, total_spent 
                        FROM customers WHERE user_id = ?`,
                    [userId],
                    (err, customer) => {
                        user.details = customer || {};
                        res.json(user);
                    }
                );
            } else {
                db.get(`SELECT position, hire_date, department 
                        FROM employees WHERE user_id = ?`,
                    [userId],
                    (err, employee) => {
                        user.details = employee || {};
                        res.json(user);
                    }
                );
            }
        }
    );
}

// Создать пользователя (суперадмин и директор)
app.post('/api/users', authenticateToken, authorizeRoles('superadmin', 'director'), async (req, res) => {
    const { username, password, full_name, email, phone, role, status = 'active' } = req.body;
    
    // Валидация
    if (!username || !password || !full_name || !email || !role) {
        return res.status(400).json({ error: 'Все обязательные поля должны быть заполнены' });
    }
    
    // Проверка ролей: только суперадмин может создавать других суперадминов
    if (role === 'superadmin' && req.user.role !== 'superadmin') {
        return res.status(403).json({ error: 'Недостаточно прав для создания суперадминистратора' });
    }
    
    try {
        // Проверяем, существует ли пользователь
        const existingUser = await new Promise((resolve, reject) => {
            db.get('SELECT * FROM users WHERE username = ? OR email = ?', [username, email], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
        
        if (existingUser) {
            return res.status(400).json({ error: 'Пользователь с таким именем или email уже существует' });
        }
        
        const password_hash = await bcrypt.hash(password, 10);
        
        const userId = await new Promise((resolve, reject) => {
            db.run(`INSERT INTO users (username, password_hash, full_name, email, phone, role, status)
                    VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [username, password_hash, full_name, email, phone || null, role, status],
                function(err) {
                    if (err) reject(err);
                    else resolve(this.lastID);
                }
            );
        });
        
        // Создаем дополнительные записи в зависимости от роли
        if (role === 'customer') {
            await new Promise((resolve, reject) => {
                db.run(`INSERT INTO customers (user_id) VALUES (?)`, [userId], function(err) {
                    if (err) reject(err);
                    else resolve();
                });
            });
        } else {
            const positions = {
                'superadmin': 'Суперадминистратор',
                'director': 'Директор',
                'manager': 'Менеджер',
                'administrator': 'Администратор'
            };
            
            await new Promise((resolve, reject) => {
                db.run(`INSERT INTO employees (user_id, position, hire_date) 
                        VALUES (?, ?, ?)`,
                    [userId, positions[role] || 'Сотрудник', new Date().toISOString().split('T')[0]],
                    function(err) {
                        if (err) reject(err);
                        else resolve();
                    }
                );
            });
        }
        
        // Логируем действие
        logAudit(req.user.id, 'USER_CREATE', 'users', userId, null, 
                { username, email, role, status }, req);
        
        res.json({ 
            success: true, 
            userId: userId,
            message: 'Пользователь успешно создан' 
        });
    } catch (error) {
        console.error('Ошибка создания пользователя:', error);
        res.status(500).json({ error: 'Внутренняя ошибка сервера' });
    }
});

// Обновить пользователя
app.put('/api/users/:id', authenticateToken, authorizeRoles('superadmin', 'director', 'manager', 'administrator'), (req, res) => {
    const userId = req.params.id;
    const updates = req.body;
    
    // Нельзя редактировать самого себя через этот endpoint (для этого есть отдельный)
    if (parseInt(userId) === req.user.id) {
        return res.status(400).json({ error: 'Для редактирования своего профиля используйте /api/user/profile' });
    }
    
    // Получаем текущие данные пользователя
    db.get('SELECT * FROM users WHERE id = ?', [userId], (err, oldUser) => {
        if (err || !oldUser) {
            return res.status(404).json({ error: 'Пользователь не найден' });
        }
        
        // Проверка прав
        if (req.user.role === 'administrator') {
            // Администраторы не могут редактировать директоров, менеджеров и суперадминов
            if (oldUser.role === 'director' || oldUser.role === 'manager' || oldUser.role === 'superadmin') {
                return res.status(403).json({ error: 'Недостаточно прав для редактирования этого пользователя' });
            }
        }
        
        if (req.user.role === 'manager') {
            // Менеджеры не могут редактировать директоров и суперадминов
            if (oldUser.role === 'director' || oldUser.role === 'superadmin') {
                return res.status(403).json({ error: 'Недостаточно прав для редактирования этого пользователя' });
            }
        }
        
        // Суперадмин может редактировать всех
        // Директор не может редактировать суперадмина
        if (req.user.role === 'director' && oldUser.role === 'superadmin') {
            return res.status(403).json({ error: 'Недостаточно прав для редактирования суперадминистратора' });
        }
        
        // Проверяем, пытается ли кто-то изменить роль на суперадмина без прав
        if (updates.role === 'superadmin' && req.user.role !== 'superadmin') {
            return res.status(403).json({ error: 'Недостаточно прав для назначения роли суперадминистратора' });
        }
        
        // Подготавливаем данные для обновления
        const allowedFields = ['full_name', 'email', 'phone', 'role', 'status'];
        const updateFields = [];
        const updateValues = [];
        
        allowedFields.forEach(field => {
            if (updates[field] !== undefined) {
                updateFields.push(`${field} = ?`);
                updateValues.push(updates[field]);
            }
        });
        
        if (updateFields.length === 0) {
            return res.status(400).json({ error: 'Нет данных для обновления' });
        }
        
        updateValues.push(userId);
        
        const query = `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`;
        
        db.run(query, updateValues, function(err) {
            if (err) {
                console.error('Ошибка обновления пользователя:', err);
                return res.status(400).json({ error: err.message });
            }
            
            // Если изменилась роль, обновляем записи в связанных таблицах
            if (updates.role && updates.role !== oldUser.role) {
                if (oldUser.role === 'customer' && updates.role !== 'customer') {
                    // Удаляем из customers, добавляем в employees
                    db.run('DELETE FROM customers WHERE user_id = ?', [userId]);
                    
                    const positions = {
                        'superadmin': 'Суперадминистратор',
                        'director': 'Директор',
                        'manager': 'Менеджер',
                        'administrator': 'Администратор'
                    };
                    
                    db.run(`INSERT INTO employees (user_id, position, hire_date) 
                            VALUES (?, ?, ?)`,
                        [userId, positions[updates.role] || 'Сотрудник', new Date().toISOString().split('T')[0]]
                    );
                } else if (oldUser.role !== 'customer' && updates.role === 'customer') {
                    // Удаляем из employees, добавляем в customers
                    db.run('DELETE FROM employees WHERE user_id = ?', [userId]);
                    db.run(`INSERT INTO customers (user_id) VALUES (?)`, [userId]);
                }
            }
            
            // Логируем действие
            logAudit(req.user.id, 'USER_UPDATE', 'users', userId, oldUser, updates, req);
            
            res.json({ 
                success: true,
                message: 'Пользователь успешно обновлен' 
            });
        });
    });
});

// Удалить пользователя (только суперадмин)
app.delete('/api/users/:id', authenticateToken, authorizeRoles('superadmin'), (req, res) => {
    const userId = req.params.id;
    
    // Нельзя удалить самого себя
    if (parseInt(userId) === req.user.id) {
        return res.status(400).json({ error: 'Нельзя удалить самого себя' });
    }
    
    // Получаем данные пользователя для лога
    db.get('SELECT * FROM users WHERE id = ?', [userId], (err, user) => {
        if (err || !user) {
            return res.status(404).json({ error: 'Пользователь не найден' });
        }
        
        db.run(`DELETE FROM users WHERE id = ?`, [userId], function(err) {
            if (err) {
                console.error('Ошибка удаления пользователя:', err);
                return res.status(400).json({ error: err.message });
            }
            
            // Логируем действие
            logAudit(req.user.id, 'USER_DELETE', 'users', userId, user, null, req);
            
            res.json({ 
                success: true,
                message: 'Пользователь успешно удален' 
            });
        });
    });
});

// Изменить статус пользователя
app.post('/api/users/:id/status', authenticateToken, authorizeRoles('superadmin', 'director', 'manager', 'administrator'), (req, res) => {
    const userId = req.params.id;
    const { status } = req.body;
    
    if (!status || !['active', 'blocked', 'pending', 'inactive'].includes(status)) {
        return res.status(400).json({ error: 'Некорректный статус' });
    }
    
    // Нельзя изменить статус самому себе
    if (parseInt(userId) === req.user.id) {
        return res.status(400).json({ error: 'Нельзя изменить статус самому себе' });
    }
    
    // Получаем текущие данные пользователя
    db.get('SELECT * FROM users WHERE id = ?', [userId], (err, user) => {
        if (err || !user) {
            return res.status(404).json({ error: 'Пользователь не найден' });
        }
        
        // Проверка прав
        if (req.user.role === 'administrator') {
            // Администраторы не могут блокировать директоров, менеджеров и суперадминов
            if (user.role === 'director' || user.role === 'manager' || user.role === 'superadmin') {
                return res.status(403).json({ error: 'Недостаточно прав для изменения статуса этого пользователя' });
            }
        }
        
        if (req.user.role === 'manager') {
            // Менеджеры не могут блокировать директоров и суперадминов
            if (user.role === 'director' || user.role === 'superadmin') {
                return res.status(403).json({ error: 'Недостаточно прав для изменения статуса этого пользователя' });
            }
        }
        
        if (req.user.role === 'director' && user.role === 'superadmin') {
            return res.status(403).json({ error: 'Недостаточно прав для изменения статуса суперадминистратора' });
        }
        
        db.run(`UPDATE users SET status = ? WHERE id = ?`,
            [status, userId],
            function(err) {
                if (err) {
                    console.error('Ошибка изменения статуса:', err);
                    return res.status(400).json({ error: err.message });
                }
                
                // Логируем действие
                logAudit(req.user.id, 'USER_STATUS_CHANGE', 'users', userId, 
                        { old_status: user.status }, { new_status: status }, req);
                
                res.json({ 
                    success: true,
                    message: 'Статус пользователя изменен' 
                });
            }
        );
    });
});

// Обновить профиль текущего пользователя
app.put('/api/user/profile', authenticateToken, async (req, res) => {
    const userId = req.user.id;
    const { full_name, email, phone, current_password, new_password } = req.body;
    
    try {
        // Получаем текущие данные пользователя
        const user = await new Promise((resolve, reject) => {
            db.get('SELECT * FROM users WHERE id = ?', [userId], (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
        
        if (!user) {
            return res.status(404).json({ error: 'Пользователь не найден' });
        }
        
        // Подготавливаем данные для обновления
        const updates = {};
        if (full_name !== undefined) updates.full_name = full_name;
        if (email !== undefined) updates.email = email;
        if (phone !== undefined) updates.phone = phone;
        
        // Если меняем пароль
        if (new_password) {
            if (!current_password) {
                return res.status(400).json({ error: 'Текущий пароль обязателен для изменения пароля' });
            }
            
            try {
                const isValidPassword = await bcrypt.compare(current_password, user.password_hash);
                if (!isValidPassword) {
                    return res.status(400).json({ error: 'Неверный текущий пароль' });
                }
                
                const newPasswordHash = await bcrypt.hash(new_password, 10);
                updates.password_hash = newPasswordHash;
            } catch (error) {
                console.error('Ошибка проверки пароля:', error);
                return res.status(500).json({ error: 'Ошибка проверки пароля' });
            }
        }
        
        if (Object.keys(updates).length === 0) {
            return res.status(400).json({ error: 'Нет данных для обновления' });
        }
        
        // Проверяем email на уникальность
        if (email && email !== user.email) {
            const existingUser = await new Promise((resolve, reject) => {
                db.get('SELECT id FROM users WHERE email = ? AND id != ?', [email, userId], (err, row) => {
                    if (err) reject(err);
                    else resolve(row);
                });
            });
            
            if (existingUser) {
                return res.status(400).json({ error: 'Этот email уже используется другим пользователем' });
            }
        }
        
        // Выполняем обновление
        const updateFields = Object.keys(updates).map(field => `${field} = ?`).join(', ');
        const updateValues = Object.values(updates);
        updateValues.push(userId);
        
        const query = `UPDATE users SET ${updateFields} WHERE id = ?`;
        
        await new Promise((resolve, reject) => {
            db.run(query, updateValues, function(err) {
                if (err) reject(err);
                else resolve();
            });
        });
        
        // Логируем действие
        logAudit(userId, 'PROFILE_UPDATE', 'users', userId, 
                { old_email: user.email, old_name: user.full_name }, 
                { new_email: email || user.email, new_name: full_name || user.full_name }, req);
        
        res.json({ 
            success: true,
            message: 'Профиль успешно обновлен' 
        });
        
    } catch (error) {
        console.error('Ошибка обновления профиля:', error);
        res.status(400).json({ error: error.message });
    }
});

// ====================
// КЛИЕНТЫ
// ====================

// Получить данные клиента
app.get('/api/customers/:userId', authenticateToken, (req, res) => {
    const userId = req.params.userId;
    
    // Проверка прав: пользователь может просматривать только свои данные
    // администраторы могут просматривать любые
    if (parseInt(userId) !== req.user.id && 
        !['superadmin', 'director', 'manager', 'administrator'].includes(req.user.role)) {
        return res.status(403).json({ error: 'Недостаточно прав' });
    }
    
    db.get(`SELECT u.*, c.loyalty_points, c.total_orders, c.total_spent, c.favorite_table, c.notes
            FROM users u
            LEFT JOIN customers c ON u.id = c.user_id
            WHERE u.id = ?`,
        [userId],
        (err, customer) => {
            if (err) return res.status(500).json({ error: err.message });
            if (!customer) return res.status(404).json({ error: 'Клиент не найден' });
            
            // Для обычных пользователей скрываем некоторые данные
            if (parseInt(userId) !== req.user.id) {
                delete customer.email;
                delete customer.phone;
            }
            
            res.json(customer);
        }
    );
});

// Обновить данные клиента
app.put('/api/customers/:userId', authenticateToken, (req, res) => {
    const userId = req.params.userId;
    const updates = req.body;
    
    // Проверка прав
    if (parseInt(userId) !== req.user.id && 
        !['superadmin', 'director', 'manager', 'administrator'].includes(req.user.role)) {
        return res.status(403).json({ error: 'Недостаточно прав' });
    }
    
    const allowedFields = ['loyalty_points', 'favorite_table', 'notes'];
    const updateFields = [];
    const updateValues = [];
    
    allowedFields.forEach(field => {
        if (updates[field] !== undefined) {
            updateFields.push(`${field} = ?`);
            updateValues.push(updates[field]);
        }
    });
    
    if (updateFields.length === 0) {
        return res.status(400).json({ error: 'Нет данных для обновления' });
    }
    
    updateValues.push(userId);
    
    const query = `UPDATE customers SET ${updateFields.join(', ')} WHERE user_id = ?`;
    
    db.run(query, updateValues, function(err) {
        if (err) {
            console.error('Ошибка обновления клиента:', err);
            return res.status(400).json({ error: err.message });
        }
        
        // Логируем действие
        logAudit(req.user.id, 'CUSTOMER_UPDATE', 'customers', userId, null, updates, req);
        
        res.json({ 
            success: true,
            message: 'Данные клиента обновлены' 
        });
    });
});

// ====================
// БРОНИРОВАНИЯ
// ====================

// Получить бронирования на сегодня
app.get('/api/reservations/today', authenticateToken, authorizeRoles('superadmin', 'director', 'manager', 'administrator'), (req, res) => {
    const today = new Date().toISOString().split('T')[0];
    
    db.all(`SELECT r.*, u.full_name, u.phone, u.email
            FROM reservations r
            JOIN users u ON r.customer_id = u.id
            WHERE r.reservation_date = ?
            ORDER BY r.reservation_time`,
        [today],
        (err, reservations) => {
            if (err) {
                console.error('Ошибка загрузки бронирований:', err);
                return res.status(500).json({ error: err.message });
            }
            res.json(reservations);
        }
    );
});

// Получить все бронирования
app.get('/api/reservations', authenticateToken, authorizeRoles('superadmin', 'director', 'manager', 'administrator'), (req, res) => {
    const { date, status, customer_id } = req.query;
    
    let query = `SELECT r.*, u.full_name, u.phone, u.email
                 FROM reservations r
                 JOIN users u ON r.customer_id = u.id
                 WHERE 1=1`;
    const params = [];
    
    if (date) {
        query += ' AND r.reservation_date = ?';
        params.push(date);
    }
    
    if (status) {
        query += ' AND r.status = ?';
        params.push(status);
    }
    
    if (customer_id) {
        query += ' AND r.customer_id = ?';
        params.push(customer_id);
    }
    
    query += ' ORDER BY r.reservation_date DESC, r.reservation_time DESC';
    
    db.all(query, params, (err, reservations) => {
        if (err) {
            console.error('Ошибка загрузки бронирований:', err);
            return res.status(500).json({ error: err.message });
        }
        res.json(reservations);
    });
});

// Создать бронирование
app.post('/api/reservations', authenticateToken, (req, res) => {
    const { customer_id, reservation_date, reservation_time, guests, table_number, notes } = req.body;
    
    if (!customer_id || !reservation_date || !reservation_time || !guests) {
        return res.status(400).json({ error: 'Все обязательные поля должны быть заполнены' });
    }
    
    // Проверка прав: пользователь может создавать бронирование только для себя
    // администраторы могут создавать для любого
    if (parseInt(customer_id) !== req.user.id && 
        !['superadmin', 'director', 'manager', 'administrator'].includes(req.user.role)) {
        return res.status(403).json({ error: 'Недостаточно прав для создания бронирования для другого пользователя' });
    }
    
    db.run(`INSERT INTO reservations (customer_id, reservation_date, reservation_time, guests, table_number, notes)
            VALUES (?, ?, ?, ?, ?, ?)`,
        [customer_id, reservation_date, reservation_time, guests, table_number || null, notes || null],
        function(err) {
            if (err) {
                console.error('Ошибка создания бронирования:', err);
                return res.status(400).json({ error: err.message });
            }
            
            // Логируем действие
            logAudit(req.user.id, 'RESERVATION_CREATE', 'reservations', this.lastID, null, 
                    { customer_id, reservation_date, reservation_time, guests }, req);
            
            res.json({ 
                success: true, 
                reservationId: this.lastID,
                message: 'Бронирование создано успешно' 
            });
        }
    );
});

// Получить бронирования пользователя
app.get('/api/reservations/user/:userId', authenticateToken, (req, res) => {
    const userId = req.params.userId;
    
    // Проверка прав
    if (parseInt(userId) !== req.user.id && 
        !['superadmin', 'director', 'manager', 'administrator'].includes(req.user.role)) {
        return res.status(403).json({ error: 'Недостаточно прав' });
    }
    
    db.all(`SELECT * FROM reservations 
            WHERE customer_id = ?
            ORDER BY reservation_date DESC, reservation_time DESC`,
        [userId],
        (err, reservations) => {
            if (err) {
                console.error('Ошибка загрузки бронирований:', err);
                return res.status(500).json({ error: err.message });
            }
            res.json(reservations);
        }
    );
});

// Обновить бронирование
app.put('/api/reservations/:id', authenticateToken, (req, res) => {
    const reservationId = req.params.id;
    const updates = req.body;
    
    // Получаем текущее бронирование
    db.get('SELECT * FROM reservations WHERE id = ?', [reservationId], (err, reservation) => {
        if (err || !reservation) {
            return res.status(404).json({ error: 'Бронирование не найдено' });
        }
        
        // Проверка прав
        if (reservation.customer_id !== req.user.id && 
            !['superadmin', 'director', 'manager', 'administrator'].includes(req.user.role)) {
            return res.status(403).json({ error: 'Недостаточно прав для изменения этого бронирования' });
        }
        
        const allowedFields = ['reservation_date', 'reservation_time', 'guests', 'table_number', 'status', 'notes'];
        const updateFields = [];
        const updateValues = [];
        
        allowedFields.forEach(field => {
            if (updates[field] !== undefined) {
                updateFields.push(`${field} = ?`);
                updateValues.push(updates[field]);
            }
        });
        
        if (updateFields.length === 0) {
            return res.status(400).json({ error: 'Нет данных для обновления' });
        }
        
        updateValues.push(reservationId);
        
        const query = `UPDATE reservations SET ${updateFields.join(', ')} WHERE id = ?`;
        
        db.run(query, updateValues, function(err) {
            if (err) {
                console.error('Ошибка обновления бронирования:', err);
                return res.status(400).json({ error: err.message });
            }
            
            // Логируем действие
            logAudit(req.user.id, 'RESERVATION_UPDATE', 'reservations', reservationId, 
                    reservation, updates, req);
            
            res.json({ 
                success: true,
                message: 'Бронирование обновлено успешно' 
            });
        });
    });
});

// Удалить бронирование
app.delete('/api/reservations/:id', authenticateToken, (req, res) => {
    const reservationId = req.params.id;
    
    // Получаем текущее бронирование
    db.get('SELECT * FROM reservations WHERE id = ?', [reservationId], (err, reservation) => {
        if (err || !reservation) {
            return res.status(404).json({ error: 'Бронирование не найдено' });
        }
        
        // Проверка прав
        if (reservation.customer_id !== req.user.id && 
            !['superadmin', 'director', 'manager', 'administrator'].includes(req.user.role)) {
            return res.status(403).json({ error: 'Недостаточно прав для удаления этого бронирования' });
        }
        
        db.run(`DELETE FROM reservations WHERE id = ?`, [reservationId], function(err) {
            if (err) {
                console.error('Ошибка удаления бронирования:', err);
                return res.status(400).json({ error: err.message });
            }
            
            // Логируем действие
            logAudit(req.user.id, 'RESERVATION_DELETE', 'reservations', reservationId, 
                    reservation, null, req);
            
            res.json({ 
                success: true,
                message: 'Бронирование удалено успешно' 
            });
        });
    });
});

// ====================
// ЗАКАЗЫ
// ====================

// Получить меню
app.get('/api/menu', (req, res) => {
    const { category, available, vegetarian } = req.query;
    
    let query = `SELECT * FROM menu_items WHERE 1=1`;
    const params = [];
    
    if (category) {
        query += ' AND category = ?';
        params.push(category);
    }
    
    if (available !== undefined) {
        query += ' AND available = ?';
        params.push(available === 'true' ? 1 : 0);
    }
    
    if (vegetarian !== undefined) {
        query += ' AND is_vegetarian = ?';
        params.push(vegetarian === 'true' ? 1 : 0);
    }
    
    query += ' ORDER BY category, name';
    
    db.all(query, params, (err, menuItems) => {
        if (err) {
            console.error('Ошибка загрузки меню:', err);
            return res.status(500).json({ error: err.message });
        }
        res.json(menuItems);
    });
});

// Создать заказ
app.post('/api/orders', authenticateToken, (req, res) => {
    const { customer_id, total_amount, payment_method, items, delivery_address, delivery_time, notes } = req.body;
    
    if (!customer_id || !total_amount || !items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'Все обязательные поля должны быть заполнены' });
    }
    
    // Проверка прав
    if (parseInt(customer_id) !== req.user.id && 
        !['superadmin', 'director', 'manager', 'administrator'].includes(req.user.role)) {
        return res.status(403).json({ error: 'Недостаточно прав для создания заказа для другого пользователя' });
    }
    
    // Начинаем транзакцию
    db.serialize(() => {
        db.run("BEGIN TRANSACTION");
        
        // Создаем заказ
        db.run(`INSERT INTO orders (customer_id, total_amount, payment_method, delivery_address, delivery_time, notes)
                VALUES (?, ?, ?, ?, ?, ?)`,
            [customer_id, total_amount, payment_method || null, delivery_address || null, delivery_time || null, notes || null],
            function(err) {
                if (err) {
                    console.error('Ошибка создания заказа:', err);
                    db.run("ROLLBACK");
                    return res.status(400).json({ error: err.message });
                }
                
                const orderId = this.lastID;
                
                // Добавляем позиции заказа
                const stmt = db.prepare(`INSERT INTO order_items (order_id, menu_item_id, quantity, unit_price, notes)
                                         VALUES (?, ?, ?, ?, ?)`);
                
                let hasError = false;
                items.forEach((item, index) => {
                    if (hasError) return;
                    
                    stmt.run([orderId, item.menu_item_id, item.quantity, item.unit_price, item.notes || null], 
                             function(err) {
                        if (err) {
                            console.error('Ошибка добавления позиции заказа:', err);
                            hasError = true;
                        }
                    });
                });
                
                stmt.finalize();
                
                if (hasError) {
                    db.run("ROLLBACK");
                    return res.status(400).json({ error: 'Ошибка добавления позиций заказа' });
                }
                
                // Обновляем статистику клиента
                db.run(`UPDATE customers 
                        SET total_orders = total_orders + 1,
                            total_spent = total_spent + ?
                        WHERE user_id = ?`,
                    [total_amount, customer_id],
                    function(err) {
                        if (err) {
                            console.error('Ошибка обновления статистики клиента:', err);
                            db.run("ROLLBACK");
                            return res.status(400).json({ error: err.message });
                        }
                        
                        // Начисляем баллы лояльности (1 балл за 1 рубль)
                        const loyaltyPoints = Math.floor(total_amount);
                        db.run(`UPDATE customers 
                                SET loyalty_points = loyalty_points + ?
                                WHERE user_id = ?`,
                            [loyaltyPoints, customer_id],
                            function(err) {
                                if (err) {
                                    console.error('Ошибка начисления баллов лояльности:', err);
                                    db.run("ROLLBACK");
                                    return res.status(400).json({ error: err.message });
                                }
                                
                                db.run("COMMIT");
                                
                                // Логируем действие
                                logAudit(req.user.id, 'ORDER_CREATE', 'orders', orderId, null, 
                                        { customer_id, total_amount, items_count: items.length }, req);
                                
                                res.json({ 
                                    success: true, 
                                    orderId: orderId,
                                    loyaltyPoints: loyaltyPoints,
                                    message: 'Заказ создан успешно' 
                                });
                            }
                        );
                    }
                );
            }
        );
    });
});

// Получить заказы пользователя
app.get('/api/orders/user/:userId', authenticateToken, (req, res) => {
    const userId = req.params.userId;
    
    // Проверка прав
    if (parseInt(userId) !== req.user.id && 
        !['superadmin', 'director', 'manager', 'administrator'].includes(req.user.role)) {
        return res.status(403).json({ error: 'Недостаточно прав' });
    }
    
    db.all(`SELECT o.*, 
                   (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.id) as items_count
            FROM orders o 
            WHERE customer_id = ?
            ORDER BY order_date DESC`,
        [userId],
        (err, orders) => {
            if (err) {
                console.error('Ошибка загрузки заказов:', err);
                return res.status(500).json({ error: err.message });
            }
            
            // Для каждого заказа получаем позиции
            if (orders.length > 0) {
                let processed = 0;
                orders.forEach((order, index) => {
                    db.all(`SELECT oi.*, mi.name as item_name, mi.category
                            FROM order_items oi
                            JOIN menu_items mi ON oi.menu_item_id = mi.id
                            WHERE oi.order_id = ?
                            ORDER BY oi.id`,
                        [order.id],
                        (err, items) => {
                            order.items = items || [];
                            processed++;
                            
                            if (processed === orders.length) {
                                res.json(orders);
                            }
                        }
                    );
                });
            } else {
                res.json([]);
            }
        }
    );
});

// Получить все заказы (для администраторов)
app.get('/api/orders', authenticateToken, authorizeRoles('superadmin', 'director', 'manager', 'administrator'), (req, res) => {
    const { status, date_from, date_to, customer_id } = req.query;
    
    let query = `SELECT o.*, u.full_name, u.email, u.phone,
                        (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.id) as items_count
                 FROM orders o
                 JOIN users u ON o.customer_id = u.id
                 WHERE 1=1`;
    const params = [];
    
    if (status) {
        query += ' AND o.status = ?';
        params.push(status);
    }
    
    if (date_from) {
        query += ' AND DATE(o.order_date) >= ?';
        params.push(date_from);
    }
    
    if (date_to) {
        query += ' AND DATE(o.order_date) <= ?';
        params.push(date_to);
    }
    
    if (customer_id) {
        query += ' AND o.customer_id = ?';
        params.push(customer_id);
    }
    
    query += ' ORDER BY o.order_date DESC';
    
    db.all(query, params, (err, orders) => {
        if (err) {
            console.error('Ошибка загрузки заказов:', err);
            return res.status(500).json({ error: err.message });
        }
        res.json(orders);
    });
});

// Обновить статус заказа
app.put('/api/orders/:id/status', authenticateToken, authorizeRoles('superadmin', 'director', 'manager', 'administrator'), (req, res) => {
    const orderId = req.params.id;
    const { status } = req.body;
    
    if (!status) {
        return res.status(400).json({ error: 'Статус обязателен' });
    }
    
    db.get('SELECT * FROM orders WHERE id = ?', [orderId], (err, order) => {
        if (err || !order) {
            return res.status(404).json({ error: 'Заказ не найден' });
        }
        
        db.run(`UPDATE orders SET status = ? WHERE id = ?`,
            [status, orderId],
            function(err) {
                if (err) {
                    console.error('Ошибка обновления статуса заказа:', err);
                    return res.status(400).json({ error: err.message });
                }
                
                // Логируем действие
                logAudit(req.user.id, 'ORDER_STATUS_UPDATE', 'orders', orderId, 
                        { old_status: order.status }, { new_status: status }, req);
                
                res.json({ 
                    success: true,
                    message: 'Статус заказа обновлен' 
                });
            }
        );
    });
});

// ====================
// СТАТИСТИКА
// ====================

// Получить статистику
app.get('/api/statistics', authenticateToken, authorizeRoles('superadmin', 'director', 'manager', 'administrator'), (req, res) => {
    const stats = {};
    const today = new Date().toISOString().split('T')[0];
    const monthStart = new Date();
    monthStart.setDate(1);
    const monthStartStr = monthStart.toISOString().split('T')[0];
    
    // Используем промисы для последовательных запросов
    const queries = [
        new Promise((resolve) => {
            db.get(`SELECT COUNT(*) as total_customers FROM users WHERE role = 'customer'`, 
                (err, row) => {
                    if (!err) stats.totalCustomers = row.total_customers;
                    resolve();
                }
            );
        }),
        new Promise((resolve) => {
            db.get(`SELECT COUNT(*) as total_orders FROM orders`, 
                (err, row) => {
                    if (!err) stats.totalOrders = row.total_orders;
                    resolve();
                }
            );
        }),
        new Promise((resolve) => {
            db.get(`SELECT SUM(total_amount) as total_revenue FROM orders WHERE payment_status = 'paid'`,
                (err, row) => {
                    if (!err) stats.totalRevenue = row.total_revenue || 0;
                    resolve();
                }
            );
        }),
        new Promise((resolve) => {
            db.get(`SELECT COUNT(*) as today_reservations FROM reservations 
                    WHERE reservation_date = ?`,
                [today],
                (err, row) => {
                    if (!err) stats.todayReservations = row.today_reservations;
                    resolve();
                }
            );
        }),
        new Promise((resolve) => {
            db.get(`SELECT COUNT(*) as today_orders FROM orders 
                    WHERE DATE(order_date) = ?`,
                [today],
                (err, row) => {
                    if (!err) stats.todayOrders = row.today_orders;
                    resolve();
                }
            );
        }),
        new Promise((resolve) => {
            db.get(`SELECT SUM(total_amount) as today_revenue FROM orders 
                    WHERE DATE(order_date) = ? AND payment_status = 'paid'`,
                [today],
                (err, row) => {
                    if (!err) stats.todayRevenue = row.today_revenue || 0;
                    resolve();
                }
            );
        }),
        new Promise((resolve) => {
            db.get(`SELECT SUM(total_amount) as month_revenue FROM orders 
                    WHERE DATE(order_date) >= ? AND payment_status = 'paid'`,
                [monthStartStr],
                (err, row) => {
                    if (!err) stats.monthRevenue = row.month_revenue || 0;
                    resolve();
                }
            );
        }),
        new Promise((resolve) => {
            db.get(`SELECT COUNT(DISTINCT customer_id) as active_customers FROM orders 
                    WHERE DATE(order_date) >= date('now', '-30 days')`,
                (err, row) => {
                    if (!err) stats.activeCustomers = row.active_customers;
                    resolve();
                }
            );
        })
    ];
    
    Promise.all(queries).then(() => {
        // Средний чек
        if (stats.totalOrders > 0 && stats.totalRevenue > 0) {
            stats.averageOrderValue = stats.totalRevenue / stats.totalOrders;
        } else {
            stats.averageOrderValue = 0;
        }
        
        res.json(stats);
    }).catch(err => {
        console.error('Ошибка загрузки статистики:', err);
        res.status(500).json({ error: err.message });
    });
});

// Получить статистику по пользователям
app.get('/api/statistics/users', authenticateToken, authorizeRoles('superadmin', 'director'), (req, res) => {
    const userStats = {};
    
    const queries = [
        new Promise((resolve) => {
            db.get(`SELECT COUNT(*) as total FROM users`, 
                (err, row) => {
                    if (!err) userStats.total = row.total;
                    resolve();
                }
            );
        }),
        new Promise((resolve) => {
            db.get(`SELECT COUNT(*) as active FROM users WHERE status = 'active'`, 
                (err, row) => {
                    if (!err) userStats.active = row.active;
                    resolve();
                }
            );
        }),
        new Promise((resolve) => {
            db.get(`SELECT COUNT(*) as blocked FROM users WHERE status = 'blocked'`, 
                (err, row) => {
                    if (!err) userStats.blocked = row.blocked;
                    resolve();
                }
            );
        }),
        new Promise((resolve) => {
            db.get(`SELECT COUNT(*) as pending FROM users WHERE status = 'pending'`, 
                (err, row) => {
                    if (!err) userStats.pending = row.pending;
                    resolve();
                }
            );
        }),
        new Promise((resolve) => {
            db.all(`SELECT role, COUNT(*) as count FROM users GROUP BY role`, 
                (err, rows) => {
                    if (!err) userStats.byRole = rows;
                    resolve();
                }
            );
        }),
        new Promise((resolve) => {
            db.all(`SELECT DATE(created_at) as date, COUNT(*) as count 
                    FROM users 
                    WHERE created_at >= date('now', '-30 days')
                    GROUP BY DATE(created_at)
                    ORDER BY date`,
                (err, rows) => {
                    if (!err) userStats.registrationTrend = rows;
                    resolve();
                }
            );
        })
    ];
    
    Promise.all(queries).then(() => {
        res.json(userStats);
    }).catch(err => {
        console.error('Ошибка загрузки статистики пользователей:', err);
        res.status(500).json({ error: err.message });
    });
});

// ====================
// СИСТЕМНЫЕ НАСТРОЙКИ
// ====================

// Получить системные настройки
app.get('/api/settings', authenticateToken, authorizeRoles('superadmin', 'director'), (req, res) => {
    db.all('SELECT * FROM system_settings ORDER BY key', (err, settings) => {
        if (err) {
            console.error('Ошибка загрузки настроек:', err);
            return res.status(500).json({ error: err.message });
        }
        
        // Преобразуем в объект
        const settingsObj = {};
        settings.forEach(setting => {
            settingsObj[setting.key] = {
                value: setting.value,
                description: setting.description
            };
        });
        
        res.json(settingsObj);
    });
});

// Обновить системные настройки
app.put('/api/settings', authenticateToken, authorizeRoles('superadmin', 'director'), (req, res) => {
    const updates = req.body;
    
    if (!updates || typeof updates !== 'object') {
        return res.status(400).json({ error: 'Некорректные данные' });
    }
    
    db.serialize(() => {
        db.run("BEGIN TRANSACTION");
        
        let hasError = false;
        Object.keys(updates).forEach(key => {
            if (hasError) return;
            
            db.run(`UPDATE system_settings SET value = ? WHERE key = ?`,
                [updates[key], key],
                function(err) {
                    if (err) {
                        console.error(`Ошибка обновления настройки ${key}:`, err);
                        hasError = true;
                    }
                }
            );
        });
        
        if (hasError) {
            db.run("ROLLBACK");
            return res.status(400).json({ error: 'Ошибка обновления настроек' });
        }
        
        db.run("COMMIT");
        
        // Логируем действие
        logAudit(req.user.id, 'SETTINGS_UPDATE', 'system_settings', null, null, updates, req);
        
        res.json({ 
            success: true,
            message: 'Настройки успешно обновлены' 
        });
    });
});

// ====================
// АУДИТ И ЛОГИ
// ====================

// Получить логи аудита
app.get('/api/audit-logs', authenticateToken, authorizeRoles('superadmin', 'director'), (req, res) => {
    const { user_id, action, date_from, date_to, limit = 100 } = req.query;
    
    let query = `SELECT al.*, u.username, u.full_name, u.role
                 FROM audit_log al
                 LEFT JOIN users u ON al.user_id = u.id
                 WHERE 1=1`;
    const params = [];
    
    if (user_id) {
        query += ' AND al.user_id = ?';
        params.push(user_id);
    }
    
    if (action) {
        query += ' AND al.action = ?';
        params.push(action);
    }
    
    if (date_from) {
        query += ' AND DATE(al.created_at) >= ?';
        params.push(date_from);
    }
    
    if (date_to) {
        query += ' AND DATE(al.created_at) <= ?';
        params.push(date_to);
    }
    
    query += ' ORDER BY al.created_at DESC LIMIT ?';
    params.push(parseInt(limit));
    
    db.all(query, params, (err, logs) => {
        if (err) {
            console.error('Ошибка загрузки логов:', err);
            return res.status(500).json({ error: err.message });
        }
        
        // Парсим JSON данные
        logs.forEach(log => {
            if (log.old_data) {
                try {
                    log.old_data = JSON.parse(log.old_data);
                } catch (e) {
                    log.old_data = null;
                }
            }
            if (log.new_data) {
                try {
                    log.new_data = JSON.parse(log.new_data);
                } catch (e) {
                    log.new_data = null;
                }
            }
        });
        
        res.json(logs);
    });
});

// Очистить логи аудита (только суперадмин)
app.delete('/api/audit-logs', authenticateToken, authorizeRoles('superadmin'), (req, res) => {
    const { older_than_days } = req.body;
    
    let query = 'DELETE FROM audit_log';
    const params = [];
    
    if (older_than_days) {
        query += ' WHERE created_at < datetime("now", ?)';
        params.push(`-${older_than_days} days`);
    }
    
    db.run(query, params, function(err) {
        if (err) {
            console.error('Ошибка очистки логов:', err);
            return res.status(400).json({ error: err.message });
        }
        
        // Логируем действие
        logAudit(req.user.id, 'AUDIT_LOGS_CLEAR', 'audit_log', null, 
                { rows_deleted: this.changes }, null, req);
        
        res.json({ 
            success: true,
            message: `Удалено ${this.changes} записей логов`,
            deletedCount: this.changes
        });
    });
});

// ====================
// РЕЗЕРВНОЕ КОПИРОВАНИЕ
// ====================

// Создать резервную копию (только суперадмин)
app.post('/api/backup', authenticateToken, authorizeRoles('superadmin'), (req, res) => {
    const backupName = `backup_${new Date().toISOString().replace(/[:.]/g, '-')}.db`;
    const backupPath = path.join(__dirname, 'backups', backupName);
    
    // Создаем директорию для бэкапов, если ее нет
    const backupsDir = path.join(__dirname, 'backups');
    if (!fs.existsSync(backupsDir)) {
        fs.mkdirSync(backupsDir, { recursive: true });
    }
    
    // Создаем резервную копию базы данных
    db.backup(backupPath, function(err) {
        if (err) {
            console.error('Ошибка создания резервной копии:', err);
            return res.status(500).json({ error: 'Ошибка создания резервной копии' });
        }
        
        // Логируем действие
        logAudit(req.user.id, 'BACKUP_CREATE', 'system', null, null, 
                { backup_name: backupName }, req);
        
        res.json({ 
            success: true,
            message: 'Резервная копия создана успешно',
            backupName: backupName,
            backupPath: backupPath
        });
    });
});

// Получить список резервных копий (только суперадмин)
app.get('/api/backups', authenticateToken, authorizeRoles('superadmin'), (req, res) => {
    const backupsDir = path.join(__dirname, 'backups');
    
    // Создаем директорию для бэкапов, если ее нет
    if (!fs.existsSync(backupsDir)) {
        fs.mkdirSync(backupsDir, { recursive: true });
    }
    
    fs.readdir(backupsDir, (err, files) => {
        if (err) {
            console.error('Ошибка чтения директории бэкапов:', err);
            return res.status(500).json({ error: 'Ошибка чтения списка резервных копий' });
        }
        
        const backups = files
            .filter(file => file.endsWith('.db'))
            .map(file => {
                const filePath = path.join(backupsDir, file);
                try {
                    const stats = fs.statSync(filePath);
                    return {
                        name: file,
                        size: stats.size,
                        created: stats.mtime,
                        path: filePath
                    };
                } catch (e) {
                    console.error(`Ошибка получения информации о файле ${file}:`, e);
                    return null;
                }
            })
            .filter(backup => backup !== null)
            .sort((a, b) => new Date(b.created) - new Date(a.created));
        
        res.json(backups);
    });
});

// ====================
// ПРОВЕРКА ДОСТУПНОСТИ
// ====================

// Проверка доступности имени пользователя
app.get('/api/check-username/:username', (req, res) => {
    const username = req.params.username;
    
    db.get('SELECT id FROM users WHERE username = ?', [username], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ available: !row });
    });
});

// Проверка доступности email
app.get('/api/check-email/:email', (req, res) => {
    const email = req.params.email;
    
    db.get('SELECT id FROM users WHERE email = ?', [email], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ available: !row });
    });
});

// ====================
// ВСПОМОГАТЕЛЬНЫЕ ЭНДПОИНТЫ
// ====================

// Получить текущее время сервера
app.get('/api/server-time', (req, res) => {
    res.json({ 
        serverTime: new Date().toISOString(),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
    });
});

// Проверка состояния сервера
app.get('/api/health', (req, res) => {
    db.get('SELECT 1 as health', (err, row) => {
        if (err) {
            return res.status(500).json({ 
                status: 'error',
                database: 'unhealthy',
                message: 'Ошибка подключения к базе данных'
            });
        }
        
        res.json({ 
            status: 'ok',
            database: 'healthy',
            serverTime: new Date().toISOString(),
            uptime: process.uptime()
        });
    });
});

// ====================
// ОБРАБОТКА ОШИБОК
// ====================

// Обработка 404
app.use((req, res) => {
    res.status(404).json({ 
        error: 'Ресурс не найден',
        path: req.url,
        method: req.method
    });
});

// Обработка ошибок
app.use((err, req, res, next) => {
    console.error('Необработанная ошибка:', err);
    
    // Логируем ошибку
    logAudit(null, 'SERVER_ERROR', null, null, null, 
            { error: err.message, stack: err.stack }, req);
    
    res.status(500).json({ 
        error: 'Внутренняя ошибка сервера',
        message: process.env.NODE_ENV === 'development' ? err.message : 'Пожалуйста, попробуйте позже'
    });
});

// ====================
// ЗАПУСК СЕРВЕРА
// ====================

app.listen(PORT, () => {
    console.log(`🚀 Сервер запущен на http://localhost:${PORT}`);
    console.log(`📊 Панель суперадминистратора: http://localhost:${PORT}/superadmin-panel.html`);
    console.log(`🏢 Панель администратора: http://localhost:${PORT}/admin-panel.html`);
    console.log(`👤 Личный кабинет: http://localhost:${PORT}/user-panel.html`);
    console.log(`🔐 Тестовые учетные данные:`);
    console.log(`   Суперадминистратор: superadmin / superadmin123`);
    console.log(`   Директор: director / director123`);
    console.log(`   Менеджер: manager / manager123`);
    console.log(`   Администратор: admin / admin123`);
    console.log(`   Клиент: client1 / client123`);
    console.log(`📈 API доступен по адресу: http://localhost:${PORT}/api`);
    console.log(`⚙️  Проверка состояния: http://localhost:${PORT}/api/health`);
});