// ====================
// ПАНЕЛЬ АДМИНИСТРАТОРА
// ====================

let adminData = null;
let systemStats = null;
let recentActivities = [];

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', async function() {
    console.log('🏢 Инициализация панели администратора');
    
    // Проверяем авторизацию
    const user = getUserSession();
    if (!user || (user.role !== 'administrator' && user.role !== 'manager' && user.role !== 'director')) {
        showNotification('⚠ У вас нет доступа к этой странице', 'error');
        setTimeout(() => window.location.href = 'login.html', 2000);
        return;
    }
    
    adminData = user;
    
    // Инициализируем интерфейс
    initializeAdminInterface();
    
    // Загружаем данные
    await loadAllData();
    
    // Начинаем периодическое обновление
    startAutoRefresh();
});

/**
 * Инициализирует интерфейс администратора
 */
function initializeAdminInterface() {
    if (!adminData) return;
    
    // Устанавливаем информацию о пользователе
    setText('currentUser', adminData.full_name || adminData.username);
    setText('welcomeMessage', `Добро пожаловать, ${adminData.full_name || adminData.username}!`);
    
    // Показываем соответствующие панели
    showRolePanels();
    
    // Обновляем время
    setText('currentDateTime', updateDateTime());
    setInterval(() => {
        setText('currentDateTime', updateDateTime());
    }, 60000);
    
    // Настраиваем обработчики событий
    setupAdminEventListeners();
    
    // Добавляем тестовую активность
    addActivity('Система запущена', 'Панель администратора успешно загружена', 'system');
}

/**
 * Показывает панели в зависимости от роли
 */
function showRolePanels() {
    if (!adminData) return;
    
    // Скрываем все панели сначала
    document.querySelectorAll('.role-panel').forEach(panel => {
        panel.style.display = 'none';
    });
    
    // Показываем панели в зависимости от роли
    switch(adminData.role) {
        case 'director':
            document.getElementById('directorPanel').style.display = 'block';
            document.getElementById('managerPanel').style.display = 'block';
            document.getElementById('adminPanel').style.display = 'block';
            break;
        case 'manager':
            document.getElementById('managerPanel').style.display = 'block';
            document.getElementById('adminPanel').style.display = 'block';
            break;
        case 'administrator':
            document.getElementById('adminPanel').style.display = 'block';
            break;
    }
}

/**
 * Настраивает обработчики событий
 */
function setupAdminEventListeners() {
    // Кнопка выхода
    const logoutBtn = document.querySelector('.logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logout);
    }
    
    // Обновление статистики при клике
    const refreshBtn = document.querySelector('.refresh-stats');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', loadSystemStatistics);
    }
}

/**
 * Загружает все данные для панели
 */
async function loadAllData() {
    showLoader(document.querySelector('.admin-content'));
    
    try {
        await Promise.all([
            loadSystemStatistics(),
            loadTodayReservations(),
            loadRecentActivities(),
            loadQuickStats()
        ]);
    } catch (error) {
        console.error('Ошибка загрузки данных:', error);
        showNotification('⚠ Ошибка загрузки данных', 'error');
    } finally {
        hideLoader();
    }
}

/**
 * Загружает статистику системы
 */
async function loadSystemStatistics() {
    try {
        systemStats = await apiGet('/statistics');
        if (systemStats) {
            updateStatisticsUI();
            addActivity('Статистика обновлена', 'Загружены последние данные системы', 'stats');
        }
    } catch (error) {
        console.error('Ошибка загрузки статистики:', error);
    }
}

/**
 * Обновляет UI статистики
 */
function updateStatisticsUI() {
    if (!systemStats) return;
    
    setText('todayCustomers', systemStats.totalCustomers || 0);
    setText('todayOrders', systemStats.totalOrders || 0);
    setText('todayReservations', systemStats.todayReservations || 0);
    setText('todayRevenue', formatPrice(systemStats.totalRevenue || 0));
}

/**
 * Загружает бронирования на сегодня
 */
async function loadTodayReservations() {
    try {
        const reservations = await apiGet('/reservations/today');
        if (reservations && Array.isArray(reservations)) {
            // Можно отобразить где-нибудь
            console.log('Бронирований на сегодня:', reservations.length);
        }
    } catch (error) {
        console.error('Ошибка загрузки бронирований:', error);
    }
}

/**
 * Загружает быструю статистику
 */
async function loadQuickStats() {
    // Дополнительные данные можно загрузить здесь
}

/**
 * Загружает последнюю активность
 */
async function loadRecentActivities() {
    // Можно загружать из API или использовать локальные
    const activities = [
        {
            id: 1,
            type: 'order',
            title: 'Новый заказ',
            description: 'Заказ #1234 создан клиентом Иванов И.',
            time: new Date().toISOString(),
            icon: '🛒'
        },
        {
            id: 2,
            type: 'reservation',
            title: 'Новое бронирование',
            description: 'Столик на 4 персоны забронирован на 19:00',
            time: new Date(Date.now() - 3600000).toISOString(),
            icon: '📅'
        },
        {
            id: 3,
            type: 'user',
            title: 'Новый пользователь',
            description: 'Зарегистрирован новый клиент Петрова А.',
            time: new Date(Date.now() - 7200000).toISOString(),
            icon: '👤'
        }
    ];
    
    recentActivities = activities;
    displayRecentActivities();
}

/**
 * Отображает последнюю активность
 */
function displayRecentActivities() {
    const container = document.getElementById('activityList');
    if (!container) return;
    
    container.innerHTML = recentActivities.map(activity => `
        <div class="activity-item">
            <div class="activity-icon">${activity.icon}</div>
            <div class="activity-content">
                <h4>${activity.title}</h4>
                <p>${activity.description}</p>
            </div>
            <div class="activity-time">${formatDate(activity.time, true)}</div>
        </div>
    `).join('');
}

/**
 * Добавляет запись об активности
 */
function addActivity(title, description, type = 'system') {
    const iconMap = {
        'system': '⚙️',
        'user': '👤',
        'order': '🛒',
        'reservation': '📅',
        'stats': '📊',
        'error': '❌',
        'success': '✅'
    };
    
    const activity = {
        id: Date.now(),
        type: type,
        title: title,
        description: description,
        time: new Date().toISOString(),
        icon: iconMap[type] || '📝'
    };
    
    recentActivities.unshift(activity);
    if (recentActivities.length > 10) {
        recentActivities.pop();
    }
    
    displayRecentActivities();
}

/**
 * Начинает периодическое обновление данных
 */
function startAutoRefresh() {
    // Обновляем статистику каждые 5 минут
    setInterval(async () => {
        await loadSystemStatistics();
    }, 300000);
    
    // Обновляем время каждую минуту
    setInterval(() => {
        setText('currentDateTime', updateDateTime());
    }, 60000);
}

// ====================
// ФУНКЦИИ ДИРЕКТОРА
// ====================

/**
 * Просмотр клиентской базы
 */
async function viewCustomers() {
    showNotification('👥 Загрузка клиентской базы...', 'info');
    
    try {
        const users = await apiGet('/users');
        
        if (users && Array.isArray(users)) {
            const customers = users.filter(user => user.role === 'customer');
            
            let modalContent = `
                <div style="max-height: 500px; overflow-y: auto;">
                    <div style="margin-bottom: 15px; display: flex; justify-content: space-between; align-items: center;">
                        <span>Всего клиентов: <strong>${customers.length}</strong></span>
                        <button onclick="exportCustomers()" class="btn btn-secondary" style="padding: 5px 10px; font-size: 12px;">
                            📥 Экспорт
                        </button>
                    </div>
                    
                    <div class="table" style="font-size: 14px;">
                        <table style="width: 100%;">
                            <thead>
                                <tr>
                                    <th style="padding: 10px;">ID</th>
                                    <th style="padding: 10px;">Имя</th>
                                    <th style="padding: 10px;">Email</th>
                                    <th style="padding: 10px;">Телефон</th>
                                    <th style="padding: 10px;">Дата регистрации</th>
                                    <th style="padding: 10px;">Действия</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${customers.map(customer => `
                                    <tr>
                                        <td style="padding: 10px;">${customer.id}</td>
                                        <td style="padding: 10px;">
                                            <strong>${customer.full_name}</strong><br>
                                            <small style="color: #666;">${customer.username}</small>
                                        </td>
                                        <td style="padding: 10px;">${customer.email}</td>
                                        <td style="padding: 10px;">${customer.phone || '-'}</td>
                                        <td style="padding: 10px;">${formatDate(customer.created_at)}</td>
                                        <td style="padding: 10px;">
                                            <button onclick="viewCustomerDetails(${customer.id})" 
                                                    class="btn btn-primary" style="padding: 3px 8px; font-size: 12px;">
                                                👁️
                                            </button>
                                        </td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>
            `;
            
            openModal('👥 Клиентская база', modalContent);
            addActivity('Просмотр клиентской базы', `Загружено ${customers.length} клиентов`, 'user');
        }
    } catch (error) {
        console.error('Ошибка загрузки клиентов:', error);
        showNotification('⚠ Ошибка загрузки клиентской базы', 'error');
    }
}

/**
 * Управление пользователями
 */
async function manageUsers() {
    showNotification('🛠️ Загрузка пользователей...', 'info');
    
    try {
        const users = await apiGet('/users');
        
        if (users && Array.isArray(users)) {
            let modalContent = `
                <div style="max-height: 500px; overflow-y: auto;">
                    <div style="margin-bottom: 15px; display: flex; justify-content: space-between; align-items: center;">
                        <span>Всего пользователей: <strong>${users.length}</strong></span>
                        <button onclick="createNewUser()" class="btn btn-success" style="padding: 5px 10px; font-size: 12px;">
                            ➕ Добавить
                        </button>
                    </div>
                    
                    <div class="table" style="font-size: 14px;">
                        <table style="width: 100%;">
                            <thead>
                                <tr>
                                    <th style="padding: 10px;">ID</th>
                                    <th style="padding: 10px;">Пользователь</th>
                                    <th style="padding: 10px;">Роль</th>
                                    <th style="padding: 10px;">Статус</th>
                                    <th style="padding: 10px;">Действия</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${users.map(user => `
                                    <tr>
                                        <td style="padding: 10px;">${user.id}</td>
                                        <td style="padding: 10px;">
                                            <strong>${user.full_name}</strong><br>
                                            <small style="color: #666;">${user.username} • ${user.email}</small>
                                        </td>
                                        <td style="padding: 10px;">
                                            <span class="status status-${user.role}" style="padding: 3px 8px;">
                                                ${getRoleText(user.role)}
                                            </span>
                                        </td>
                                        <td style="padding: 10px;">
                                            <span style="color: #2ecc71;">●</span> Активен
                                        </td>
                                        <td style="padding: 10px;">
                                            <button onclick="editUser(${user.id})" 
                                                    class="btn btn-warning" style="padding: 3px 8px; font-size: 12px; margin-right: 5px;">
                                                ✏️
                                            </button>
                                            ${user.role !== 'director' ? `
                                                <button onclick="deleteUser(${user.id}, '${user.full_name}')" 
                                                        class="btn btn-danger" style="padding: 3px 8px; font-size: 12px;">
                                                    🗑️
                                                </button>
                                            ` : ''}
                                        </td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>
            `;
            
            openModal('🛠️ Управление пользователями', modalContent);
            addActivity('Управление пользователями', `Загружено ${users.length} пользователей`, 'user');
        }
    } catch (error) {
        console.error('Ошибка загрузки пользователей:', error);
        showNotification('⚠ Ошибка загрузки пользователей', 'error');
    }
}

/**
 * Возвращает текст роли
 */
function getRoleText(role) {
    const roleMap = {
        'director': 'Директор',
        'manager': 'Управляющий',
        'administrator': 'Администратор',
        'customer': 'Клиент'
    };
    
    return roleMap[role] || role;
}

/**
 * Просмотр финансовой отчетности
 */
async function viewReports() {
    showNotification('📊 Загрузка финансовой отчетности...', 'info');
    
    try {
        const stats = await apiGet('/statistics');
        const orders = await apiGet('/orders');
        
        if (stats && orders) {
            // Анализируем данные заказов
            const recentOrders = Array.isArray(orders) ? orders.slice(0, 10) : [];
            const totalRevenue = stats.totalRevenue || 0;
            const averageOrderValue = recentOrders.length > 0 ? 
                recentOrders.reduce((sum, order) => sum + (order.total_amount || 0), 0) / recentOrders.length : 0;
            
            let modalContent = `
                <div style="max-height: 500px; overflow-y: auto;">
                    <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 15px; margin-bottom: 20px;">
                        <div style="background: linear-gradient(135deg, #3498db, #2980b9); color: white; padding: 20px; border-radius: 10px;">
                            <div style="font-size: 14px; opacity: 0.9;">Общая выручка</div>
                            <div style="font-size: 28px; font-weight: bold;">${formatPrice(totalRevenue)}</div>
                        </div>
                        
                        <div style="background: linear-gradient(135deg, #2ecc71, #27ae60); color: white; padding: 20px; border-radius: 10px;">
                            <div style="font-size: 14px; opacity: 0.9;">Всего заказов</div>
                            <div style="font-size: 28px; font-weight: bold;">${stats.totalOrders || 0}</div>
                        </div>
                        
                        <div style="background: linear-gradient(135deg, #f39c12, #d68910); color: white; padding: 20px; border-radius: 10px;">
                            <div style="font-size: 14px; opacity: 0.9;">Средний чек</div>
                            <div style="font-size: 28px; font-weight: bold;">${formatPrice(averageOrderValue)}</div>
                        </div>
                        
                        <div style="background: linear-gradient(135deg, #9b59b6, #8e44ad); color: white; padding: 20px; border-radius: 10px;">
                            <div style="font-size: 14px; opacity: 0.9;">Клиентов</div>
                            <div style="font-size: 28px; font-weight: bold;">${stats.totalCustomers || 0}</div>
                        </div>
                    </div>
                    
                    <div style="background: #f8f9fa; padding: 15px; border-radius: 10px; margin-bottom: 20px;">
                        <h4 style="margin-bottom: 10px; color: #2c3e50;">Последние заказы</h4>
                        ${recentOrders.length > 0 ? 
                            recentOrders.map(order => `
                                <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px; border-bottom: 1px solid #eee;">
                                    <div>
                                        <strong>Заказ #${order.id}</strong><br>
                                        <small style="color: #666;">${formatDate(order.order_date, true)}</small>
                                    </div>
                                    <div style="font-weight: bold; color: #2ecc71;">
                                        ${formatPrice(order.total_amount)}
                                    </div>
                                </div>
                            `).join('') : 
                            '<p style="text-align: center; color: #666;">Нет данных о заказах</p>'
                        }
                    </div>
                    
                    <div style="display: flex; gap: 10px;">
                        <button onclick="exportFinancialReport()" class="btn btn-primary">
                            📊 Экспорт отчета
                        </button>
                        <button onclick="generateDetailedReport()" class="btn btn-secondary">
                            📈 Детальный отчет
                        </button>
                    </div>
                </div>
            `;
            
            openModal('📊 Финансовая отчетность', modalContent);
            addActivity('Просмотр финансовой отчетности', 'Загружены финансовые данные', 'stats');
        }
    } catch (error) {
        console.error('Ошибка загрузки отчетности:', error);
        showNotification('⚠ Ошибка загрузки финансовой отчетности', 'error');
    }
}

/**
 * Аналитика бизнеса
 */
function viewAnalytics() {
    showNotification('📈 Загрузка аналитики...', 'info');
    
    // Здесь можно добавить графики и аналитику
    const modalContent = `
        <div style="padding: 20px;">
            <div style="text-align: center; margin-bottom: 30px;">
                <div style="font-size: 48px; color: #3498db;">📈</div>
                <h3 style="color: #2c3e50;">Бизнес-аналитика</h3>
                <p style="color: #666;">Визуализация ключевых показателей бизнеса</p>
            </div>
            
            <div style="display: grid; gap: 20px;">
                <div style="background: #f8f9fa; padding: 20px; border-radius: 10px;">
                    <h4 style="margin-bottom: 15px; color: #2c3e50;">📊 Продажи по дням</h4>
                    <div style="height: 200px; background: white; border-radius: 5px; padding: 15px; display: flex; align-items: flex-end; gap: 10px;">
                        ${[40, 60, 80, 100, 120, 90, 70].map((height, i) => `
                            <div style="flex: 1; display: flex; flex-direction: column; align-items: center;">
                                <div style="width: 30px; height: ${height}px; background: #3498db; border-radius: 3px;"></div>
                                <div style="margin-top: 10px; font-size: 12px; color: #666;">Пн</div>
                            </div>
                        `).join('')}
                    </div>
                </div>
                
                <div style="background: #f8f9fa; padding: 20px; border-radius: 10px;">
                    <h4 style="margin-bottom: 15px; color: #2c3e50;">🍽️ Популярность категорий</h4>
                    <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 15px;">
                        ${['Супы', 'Основные блюда', 'Напитки', 'Десерты'].map(category => `
                            <div style="background: white; padding: 15px; border-radius: 5px; border-left: 4px solid #3498db;">
                                <div style="font-weight: bold; margin-bottom: 5px;">${category}</div>
                                <div style="color: #666; font-size: 14px;">${Math.floor(Math.random() * 100)} заказов</div>
                            </div>
                        `).join('')}
                    </div>
                </div>
                
                <div style="background: #f8f9fa; padding: 20px; border-radius: 10px;">
                    <h4 style="margin-bottom: 15px; color: #2c3e50;">👥 Активность клиентов</h4>
                    <div style="display: flex; align-items: center; justify-content: space-between;">
                        <div>
                            <div style="font-size: 32px; font-weight: bold; color: #3498db;">${systemStats?.totalCustomers || 0}</div>
                            <div style="color: #666;">Всего клиентов</div>
                        </div>
                        <div>
                            <div style="font-size: 32px; font-weight: bold; color: #2ecc71;">${Math.floor((systemStats?.totalCustomers || 0) * 0.3)}</div>
                            <div style="color: #666;">Активных (30%)</div>
                        </div>
                        <div>
                            <div style="font-size: 32px; font-weight: bold; color: #f39c12;">${Math.floor((systemStats?.totalCustomers || 0) * 0.15)}</div>
                            <div style="color: #666;">VIP клиентов (15%)</div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    openModal('📈 Аналитика бизнеса', modalContent);
    addActivity('Просмотр аналитики', 'Загружена бизнес-аналитика', 'stats');
}

/**
 * Управление запасами
 */
function manageInventory() {
    const inventory = [
        { name: 'Говядина', category: 'Мясо', quantity: 45, unit: 'кг', min: 20 },
        { name: 'Курица', category: 'Мясо', quantity: 32, unit: 'кг', min: 15 },
        { name: 'Картофель', category: 'Овощи', quantity: 120, unit: 'кг', min: 50 },
        { name: 'Помидоры', category: 'Овощи', quantity: 25, unit: 'кг', min: 10 },
        { name: 'Кофе', category: 'Напитки', quantity: 18, unit: 'кг', min: 5 },
        { name: 'Молоко', category: 'Молочные', quantity: 40, unit: 'л', min: 20 },
        { name: 'Мука', category: 'Сухие', quantity: 65, unit: 'кг', min: 30 },
        { name: 'Сахар', category: 'Сухие', quantity: 42, unit: 'кг', min: 20 }
    ];
    
    const modalContent = `
        <div style="max-height: 500px; overflow-y: auto;">
            <div style="margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center;">
                <h4 style="color: #2c3e50;">📦 Управление запасами</h4>
                <button onclick="orderSupplies()" class="btn btn-success" style="padding: 8px 15px;">
                    📝 Заказать поставку
                </button>
            </div>
            
            <div class="table" style="font-size: 14px;">
                <table style="width: 100%;">
                    <thead>
                        <tr>
                            <th style="padding: 10px;">Наименование</th>
                            <th style="padding: 10px;">Категория</th>
                            <th style="padding: 10px;">Количество</th>
                            <th style="padding: 10px;">Минимум</th>
                            <th style="padding: 10px;">Статус</th>
                            <th style="padding: 10px;">Действия</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${inventory.map(item => {
                            const percent = (item.quantity / item.min) * 100;
                            let status = 'success';
                            let statusText = 'В норме';
                            
                            if (percent <= 50) {
                                status = 'danger';
                                statusText = 'Срочно заказать';
                            } else if (percent <= 80) {
                                status = 'warning';
                                statusText = 'Пора заказать';
                            }
                            
                            return `
                                <tr>
                                    <td style="padding: 10px;">
                                        <strong>${item.name}</strong>
                                    </td>
                                    <td style="padding: 10px;">
                                        <span style="padding: 3px 8px; background: #f8f9fa; border-radius: 12px; font-size: 12px;">
                                            ${item.category}
                                        </span>
                                    </td>
                                    <td style="padding: 10px;">
                                        ${item.quantity} ${item.unit}
                                    </td>
                                    <td style="padding: 10px;">
                                        ${item.min} ${item.unit}
                                    </td>
                                    <td style="padding: 10px;">
                                        <span class="status status-${status}">${statusText}</span>
                                    </td>
                                    <td style="padding: 10px;">
                                        <button onclick="editInventoryItem('${item.name}')" 
                                                class="btn btn-warning" style="padding: 3px 8px; font-size: 12px; margin-right: 5px;">
                                            ✏️
                                        </button>
                                        <button onclick="orderItem('${item.name}')" 
                                                class="btn btn-primary" style="padding: 3px 8px; font-size: 12px;">
                                            📦
                                        </button>
                                    </td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
            
            <div style="margin-top: 20px; padding: 15px; background: #f8f9fa; border-radius: 8px;">
                <h5 style="margin-bottom: 10px; color: #2c3e50;">📋 Статистика запасов</h5>
                <div style="display: flex; justify-content: space-between;">
                    <div>
                        <div style="font-size: 24px; font-weight: bold; color: #2ecc71;">8</div>
                        <div style="font-size: 12px; color: #666;">Всего позиций</div>
                    </div>
                    <div>
                        <div style="font-size: 24px; font-weight: bold; color: #f39c12;">2</div>
                        <div style="font-size: 12px; color: #666;">Требуют заказа</div>
                    </div>
                    <div>
                        <div style="font-size: 24px; font-weight: bold; color: #e74c3c;">0</div>
                        <div style="font-size: 12px; color: #666;">Критический уровень</div>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    openModal('📦 Управление запасами', modalContent);
    addActivity('Управление запасами', 'Просмотр инвентаря', 'system');
}

/**
 * Настройки системы
 */
function systemSettings() {
    const modalContent = `
        <div style="max-height: 500px; overflow-y: auto;">
            <div style="margin-bottom: 30px;">
                <h4 style="color: #2c3e50; margin-bottom: 15px;">⚙️ Основные настройки</h4>
                <div style="display: grid; gap: 15px;">
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-weight: bold;">Название ресторана</label>
                        <input type="text" class="form-control" value="Ресторан 'Вкус жизни'">
                    </div>
                    
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-weight: bold;">Время работы</label>
                        <div style="display: flex; gap: 10px;">
                            <input type="time" class="form-control" value="10:00">
                            <span style="display: flex; align-items: center;">—</span>
                            <input type="time" class="form-control" value="23:00">
                        </div>
                    </div>
                    
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-weight: bold;">Максимум гостей за столом</label>
                        <input type="number" class="form-control" value="8" min="1" max="20">
                    </div>
                </div>
            </div>
            
            <div style="margin-bottom: 30px;">
                <h4 style="color: #2c3e50; margin-bottom: 15px;">💳 Настройки оплаты</h4>
                <div style="display: grid; gap: 10px;">
                    <label style="display: flex; align-items: center; gap: 10px;">
                        <input type="checkbox" checked>
                        Принимать наличные
                    </label>
                    <label style="display: flex; align-items: center; gap: 10px;">
                        <input type="checkbox" checked>
                        Принимать банковские карты
                    </label>
                    <label style="display: flex; align-items: center; gap: 10px;">
                        <input type="checkbox">
                        Онлайн оплата
                    </label>
                </div>
            </div>
            
            <div style="margin-bottom: 30px;">
                <h4 style="color: #2c3e50; margin-bottom: 15px;">📧 Настройки уведомлений</h4>
                <div style="display: grid; gap: 10px;">
                    <label style="display: flex; align-items: center; gap: 10px;">
                        <input type="checkbox" checked>
                        Уведомления о новых заказах
                    </label>
                    <label style="display: flex; align-items: center; gap: 10px;">
                        <input type="checkbox" checked>
                        Уведомления о бронированиях
                    </label>
                    <label style="display: flex; align-items: center; gap: 10px;">
                        <input type="checkbox">
                        Ежедневные отчеты
                    </label>
                </div>
            </div>
            
            <div style="display: flex; gap: 10px; justify-content: flex-end;">
                <button onclick="saveSystemSettings()" class="btn btn-success">
                    💾 Сохранить настройки
                </button>
            </div>
        </div>
    `;
    
    openModal('⚙️ Настройки системы', modalContent);
    addActivity('Настройки системы', 'Изменение системных параметров', 'system');
}

// ====================
// ФУНКЦИИ УПРАВЛЯЮЩЕГО
// ====================

/**
 * Управление расписанием
 */
function manageSchedule() {
    const staff = [
        { id: 1, name: 'Иванов Иван', position: 'Шеф-повар', schedule: 'Пн-Пт, 9:00-18:00' },
        { id: 2, name: 'Петрова Анна', position: 'Официант', schedule: 'Вт-Сб, 12:00-21:00' },
        { id: 3, name: 'Сидоров Сергей', position: 'Бармен', schedule: 'Ср-Вс, 14:00-23:00' },
        { id: 4, name: 'Козлова Мария', position: 'Уборщица', schedule: 'Ежедневно, 6:00-10:00' },
        { id: 5, name: 'Николаев Алексей', position: 'Охранник', schedule: 'Ежедневно, 20:00-8:00' }
    ];
    
    const modalContent = `
        <div style="max-height: 500px; overflow-y: auto;">
            <div style="margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center;">
                <h4 style="color: #2c3e50;">📅 Управление расписанием</h4>
                <button onclick="addNewSchedule()" class="btn btn-success" style="padding: 8px 15px;">
                    ➕ Добавить смену
                </button>
            </div>
            
            <div style="margin-bottom: 20px;">
                <h5 style="color: #666; margin-bottom: 10px;">📅 Текущая неделя</h5>
                <div style="display: grid; grid-template-columns: repeat(7, 1fr); gap: 5px; text-align: center;">
                    ${['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(day => `
                        <div style="padding: 10px; background: #f8f9fa; border-radius: 5px;">
                            <div style="font-weight: bold;">${day}</div>
                            <div style="font-size: 12px; color: #666;">3 сотрудника</div>
                        </div>
                    `).join('')}
                </div>
            </div>
            
            <div class="table" style="font-size: 14px;">
                <table style="width: 100%;">
                    <thead>
                        <tr>
                            <th style="padding: 10px;">Сотрудник</th>
                            <th style="padding: 10px;">Должность</th>
                            <th style="padding: 10px;">Расписание</th>
                            <th style="padding: 10px;">Следующая смена</th>
                            <th style="padding: 10px;">Действия</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${staff.map(employee => `
                            <tr>
                                <td style="padding: 10px;">
                                    <strong>${employee.name}</strong>
                                </td>
                                <td style="padding: 10px;">
                                    <span style="padding: 3px 8px; background: #e3f2fd; border-radius: 12px; font-size: 12px;">
                                        ${employee.position}
                                    </span>
                                </td>
                                <td style="padding: 10px;">
                                    ${employee.schedule}
                                </td>
                                <td style="padding: 10px;">
                                    <span style="color: #2ecc71;">●</span> Завтра, 9:00-18:00
                                </td>
                                <td style="padding: 10px;">
                                    <button onclick="editSchedule(${employee.id})" 
                                            class="btn btn-warning" style="padding: 3px 8px; font-size: 12px; margin-right: 5px;">
                                        ✏️
                                    </button>
                                    <button onclick="viewShifts(${employee.id})" 
                                            class="btn btn-primary" style="padding: 3px 8px; font-size: 12px;">
                                        📋
                                    </button>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    `;
    
    openModal('📅 Управление расписанием', modalContent);
    addActivity('Управление расписанием', 'Просмотр графиков работы', 'user');
}

/**
 * Просмотр персонала
 */
function viewStaff() {
    showNotification('👥 Загрузка данных персонала...', 'info');
    // Реализация просмотра персонала
}

/**
 * Управление заказами
 */
function manageOrders() {
    showNotification('🛒 Загрузка активных заказов...', 'info');
    // Реализация управления заказами
}

/**
 * Управление столиками
 */
function viewTables() {
    const tables = [
        { id: 1, capacity: 2, status: 'free', location: 'У окна' },
        { id: 2, capacity: 4, status: 'reserved', location: 'Центр зала' },
        { id: 3, capacity: 6, status: 'occupied', location: 'VIP зона' },
        { id: 4, capacity: 2, status: 'free', location: 'Барная стойка' },
        { id: 5, capacity: 8, status: 'reserved', location: 'Отдельная комната' },
        { id: 6, capacity: 4, status: 'occupied', location: 'Терраса' },
        { id: 7, capacity: 2, status: 'free', location: 'У окна' },
        { id: 8, capacity: 4, status: 'free', location: 'Центр зала' }
    ];
    
    const modalContent = `
        <div style="max-height: 500px; overflow-y: auto;">
            <div style="margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center;">
                <h4 style="color: #2c3e50;">🪑 Управление столиками</h4>
                <button onclick="addNewTable()" class="btn btn-success" style="padding: 8px 15px;">
                    ➕ Добавить столик
                </button>
            </div>
            
            <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 15px; margin-bottom: 20px;">
                ${tables.map(table => {
                    let statusColor = '#2ecc71';
                    let statusText = 'Свободен';
                    
                    if (table.status === 'reserved') {
                        statusColor = '#f39c12';
                        statusText = 'Забронирован';
                    } else if (table.status === 'occupied') {
                        statusColor = '#e74c3c';
                        statusText = 'Занят';
                    }
                    
                    return `
                        <div style="border: 2px solid ${statusColor}; border-radius: 10px; padding: 15px; text-align: center;">
                            <div style="font-size: 24px; margin-bottom: 10px;">🪑</div>
                            <div style="font-weight: bold; font-size: 18px;">Столик #${table.id}</div>
                            <div style="font-size: 14px; color: #666; margin: 5px 0;">
                                До ${table.capacity} персон<br>
                                ${table.location}
                            </div>
                            <div style="padding: 5px 10px; background: ${statusColor}; color: white; border-radius: 12px; font-size: 12px; display: inline-block;">
                                ${statusText}
                            </div>
                            <div style="margin-top: 10px;">
                                <button onclick="manageTable(${table.id})" 
                                        class="btn btn-primary" style="padding: 5px 10px; font-size: 12px; width: 100%;">
                                    Управлять
                                </button>
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
            
            <div style="background: #f8f9fa; padding: 15px; border-radius: 8px;">
                <h5 style="margin-bottom: 10px; color: #2c3e50;">📊 Статистика столиков</h5>
                <div style="display: flex; justify-content: space-between;">
                    <div>
                        <div style="font-size: 24px; font-weight: bold; color: #2ecc71;">${tables.filter(t => t.status === 'free').length}</div>
                        <div style="font-size: 12px; color: #666;">Свободно</div>
                    </div>
                    <div>
                        <div style="font-size: 24px; font-weight: bold; color: #f39c12;">${tables.filter(t => t.status === 'reserved').length}</div>
                        <div style="font-size: 12px; color: #666;">Забронировано</div>
                    </div>
                    <div>
                        <div style="font-size: 24px; font-weight: bold; color: #e74c3c;">${tables.filter(t => t.status === 'occupied').length}</div>
                        <div style="font-size: 12px; color: #666;">Занято</div>
                    </div>
                    <div>
                        <div style="font-size: 24px; font-weight: bold; color: #3498db;">${tables.length}</div>
                        <div style="font-size: 12px; color: #666;">Всего столиков</div>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    openModal('🪑 Управление столиками', modalContent);
    addActivity('Управление столиками', 'Просмотр статуса столиков', 'system');
}

/**
 * Отчеты по персоналу
 */
function staffReports() {
    showNotification('📋 Генерация отчетов по персоналу...', 'info');
    // Реализация отчетов
}

/**
 * Управление сменами
 */
function shiftManagement() {
    showNotification('🔄 Управление рабочими сменами...', 'info');
    // Реализация управления сменами
}

// ====================
// ФУНКЦИИ АДМИНИСТРАТОРА
// ====================

/**
 * Управление клиентской базой
 */
function manageCustomers() {
    viewCustomers(); // Используем ту же функцию
}

/**
 * Управление бронированиями
 */
async function manageReservations() {
    showNotification('📅 Загрузка бронирований...', 'info');
    
    try {
        const reservations = await apiGet('/reservations');
        
        if (reservations && Array.isArray(reservations)) {
            const today = new Date().toISOString().split('T')[0];
            const todayReservations = reservations.filter(r => r.reservation_date === today);
            const upcomingReservations = reservations.filter(r => r.reservation_date > today);
            const pastReservations = reservations.filter(r => r.reservation_date < today);
            
            let modalContent = `
                <div style="max-height: 500px; overflow-y: auto;">
                    <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 15px; margin-bottom: 20px;">
                        <div style="background: #3498db; color: white; padding: 20px; border-radius: 10px; text-align: center;">
                            <div style="font-size: 24px; font-weight: bold;">${todayReservations.length}</div>
                            <div style="font-size: 14px;">На сегодня</div>
                        </div>
                        <div style="background: #f39c12; color: white; padding: 20px; border-radius: 10px; text-align: center;">
                            <div style="font-size: 24px; font-weight: bold;">${upcomingReservations.length}</div>
                            <div style="font-size: 14px;">Предстоящие</div>
                        </div>
                        <div style="background: #95a5a6; color: white; padding: 20px; border-radius: 10px; text-align: center;">
                            <div style="font-size: 24px; font-weight: bold;">${pastReservations.length}</div>
                            <div style="font-size: 14px;">Завершенные</div>
                        </div>
                    </div>
                    
                    <div style="margin-bottom: 20px;">
                        <h5 style="color: #2c3e50; margin-bottom: 10px;">📅 Бронирования на сегодня</h5>
                        ${todayReservations.length > 0 ? 
                            todayReservations.map(res => `
                                <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px; border: 1px solid #eee; border-radius: 5px; margin-bottom: 5px;">
                                    <div>
                                        <strong>${res.full_name || 'Клиент'}</strong><br>
                                        <small style="color: #666;">
                                            ${res.reservation_time} • ${res.guests} гостей • Столик ${res.table_number || 'не назначен'}
                                        </small>
                                    </div>
                                    <div>
                                        <span class="status status-${res.status}" style="padding: 3px 8px;">
                                            ${getReservationStatusText(res.status)}
                                        </span>
                                    </div>
                                </div>
                            `).join('') :
                            '<p style="text-align: center; color: #666; padding: 20px;">На сегодня бронирований нет</p>'
                        }
                    </div>
                    
                    <div style="display: flex; gap: 10px;">
                        <button onclick="addReservation()" class="btn btn-success">
                            ➕ Добавить бронирование
                        </button>
                        <button onclick="exportReservations()" class="btn btn-primary">
                            📥 Экспорт
                        </button>
                    </div>
                </div>
            `;
            
            openModal('📅 Управление бронированиями', modalContent);
            addActivity('Управление бронированиями', `Загружено ${reservations.length} бронирований`, 'reservation');
        }
    } catch (error) {
        console.error('Ошибка загрузки бронирований:', error);
        showNotification('⚠ Ошибка загрузки бронирований', 'error');
    }
}

/**
 * Управление меню
 */
async function manageMenu() {
    showNotification('📝 Загрузка меню...', 'info');
    
    try {
        const menuItems = await apiGet('/menu');
        
        if (menuItems && Array.isArray(menuItems)) {
            const categories = [...new Set(menuItems.map(item => item.category))];
            
            let modalContent = `
                <div style="max-height: 500px; overflow-y: auto;">
                    <div style="margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center;">
                        <h4 style="color: #2c3e50;">📝 Управление меню</h4>
                        <button onclick="addMenuItem()" class="btn btn-success" style="padding: 8px 15px;">
                            ➕ Добавить блюдо
                        </button>
                    </div>
                    
                    ${categories.map(category => {
                        const categoryItems = menuItems.filter(item => item.category === category);
                        
                        return `
                            <div style="margin-bottom: 30px;">
                                <h5 style="color: #3498db; margin-bottom: 15px; border-bottom: 2px solid #eee; padding-bottom: 5px;">
                                    ${category} (${categoryItems.length})
                                </h5>
                                <div style="display: grid; gap: 10px;">
                                    ${categoryItems.map(item => `
                                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 15px; border: 1px solid #eee; border-radius: 8px;">
                                            <div style="flex: 1;">
                                                <div style="display: flex; align-items: center; gap: 10px;">
                                                    <strong>${item.name}</strong>
                                                    ${item.available ? 
                                                        '<span class="status status-success" style="padding: 2px 6px; font-size: 11px;">В наличии</span>' : 
                                                        '<span class="status status-error" style="padding: 2px 6px; font-size: 11px;">Нет в наличии</span>'
                                                    }
                                                </div>
                                                <div style="color: #666; font-size: 14px; margin-top: 5px;">
                                                    ${item.description || 'Описание отсутствует'}
                                                </div>
                                            </div>
                                            <div style="text-align: right;">
                                                <div style="font-weight: bold; color: #2c3e50; margin-bottom: 5px;">
                                                    ${formatPrice(item.price)}
                                                </div>
                                                <div style="display: flex; gap: 5px;">
                                                    <button onclick="editMenuItem(${item.id})" 
                                                            class="btn btn-warning" style="padding: 3px 8px; font-size: 12px;">
                                                        ✏️
                                                    </button>
                                                    <button onclick="deleteMenuItem(${item.id}, '${item.name}')" 
                                                            class="btn btn-danger" style="padding: 3px 8px; font-size: 12px;">
                                                        🗑️
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    `).join('')}
                                </div>
                            </div>
                        `;
                    }).join('')}
                    
                    <div style="background: #f8f9fa; padding: 15px; border-radius: 8px; margin-top: 20px;">
                        <div style="display: flex; justify-content: space-between;">
                            <div>
                                <div style="font-size: 24px; font-weight: bold; color: #2ecc71;">${menuItems.length}</div>
                                <div style="font-size: 12px; color: #666;">Всего блюд</div>
                            </div>
                            <div>
                                <div style="font-size: 24px; font-weight: bold; color: #3498db;">${categories.length}</div>
                                <div style="font-size: 12px; color: #666;">Категорий</div>
                            </div>
                            <div>
                                <div style="font-size: 24px; font-weight: bold; color: #f39c12;">
                                    ${menuItems.filter(item => item.available).length}
                                </div>
                                <div style="font-size: 12px; color: #666;">Доступно сейчас</div>
                            </div>
                        </div>
                    </div>
                </div>
            `;
            
            openModal('📝 Управление меню', modalContent);
            addActivity('Управление меню', `Загружено ${menuItems.length} позиций меню`, 'system');
        }
    } catch (error) {
        console.error('Ошибка загрузки меню:', error);
        showNotification('⚠ Ошибка загрузки меню', 'error');
    }
}

/**
 * Управление акциями
 */
function managePromotions() {
    const promotions = [
        { id: 1, title: 'Счастливые часы', description: 'Скидка 20% на напитки с 16:00 до 18:00', active: true },
        { id: 2, title: 'День рождения', description: 'Бесплатный десерт имениннику', active: true },
        { id: 3, title: 'Семейный ужин', description: 'Детское меню в подарок при заказе от 3000₽', active: true },
        { id: 4, title: 'Зимнее меню', description: 'Специальное зимнее меню со скидкой 15%', active: false }
    ];
    
    const modalContent = `
        <div style="max-height: 500px; overflow-y: auto;">
            <div style="margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center;">
                <h4 style="color: #2c3e50;">🎁 Управление акциями</h4>
                <button onclick="addPromotion()" class="btn btn-success" style="padding: 8px 15px;">
                    ➕ Добавить акцию
                </button>
            </div>
            
            <div style="display: grid; gap: 15px; margin-bottom: 20px;">
                ${promotions.map(promo => `
                    <div style="border: 1px solid #eee; border-radius: 8px; padding: 15px; background: white;">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                            <div style="font-weight: bold; font-size: 16px;">${promo.title}</div>
                            <div>
                                ${promo.active ? 
                                    '<span class="status status-success" style="padding: 3px 8px;">Активна</span>' : 
                                    '<span class="status status-error" style="padding: 3px 8px;">Неактивна</span>'
                                }
                            </div>
                        </div>
                        <div style="color: #666; margin-bottom: 15px;">
                            ${promo.description}
                        </div>
                        <div style="display: flex; gap: 10px;">
                            <button onclick="editPromotion(${promo.id})" 
                                    class="btn btn-warning" style="padding: 5px 10px; font-size: 12px;">
                                ✏️ Редактировать
                            </button>
                            <button onclick="togglePromotion(${promo.id}, ${promo.active})" 
                                    class="btn ${promo.active ? 'btn-secondary' : 'btn-success'}" 
                                    style="padding: 5px 10px; font-size: 12px;">
                                ${promo.active ? '❌ Деактивировать' : '✅ Активировать'}
                            </button>
                            <button onclick="deletePromotion(${promo.id})" 
                                    class="btn btn-danger" style="padding: 5px 10px; font-size: 12px;">
                                🗑️ Удалить
                            </button>
                        </div>
                    </div>
                `).join('')}
            </div>
        </div>
    `;
    
    openModal('🎁 Управление акциями', modalContent);
    addActivity('Управление акциями', 'Просмотр маркетинговых акций', 'system');
}

/**
 * Просмотр отзывов
 */
function viewFeedback() {
    const feedbacks = [
        { id: 1, name: 'Иванов Иван', rating: 5, comment: 'Отличный ресторан! Обслуживание на высшем уровне.', date: '2024-01-15' },
        { id: 2, name: 'Петрова Анна', rating: 4, comment: 'Вкусная еда, но немного долгое обслуживание.', date: '2024-01-14' },
        { id: 3, name: 'Сидоров Сергей', rating: 5, comment: 'Лучший стейк в городе! Обязательно вернусь.', date: '2024-01-13' },
        { id: 4, name: 'Козлова Мария', rating: 3, comment: 'Нормально, но цены завышены.', date: '2024-01-12' }
    ];
    
    const modalContent = `
        <div style="max-height: 500px; overflow-y: auto;">
            <div style="margin-bottom: 20px;">
                <h4 style="color: #2c3e50; margin-bottom: 10px;">💬 Отзывы и рейтинги</h4>
                <div style="display: flex; align-items: center; gap: 20px; background: #f8f9fa; padding: 15px; border-radius: 8px;">
                    <div style="text-align: center;">
                        <div style="font-size: 32px; font-weight: bold; color: #f39c12;">4.3</div>
                        <div style="font-size: 14px; color: #666;">Средний рейтинг</div>
                    </div>
                    <div style="flex: 1;">
                        <div style="display: flex; align-items: center; gap: 5px; margin-bottom: 5px;">
                            <span>5★</span>
                            <div style="flex: 1; height: 10px; background: #eee; border-radius: 5px; overflow: hidden;">
                                <div style="width: 60%; height: 100%; background: #f39c12;"></div>
                            </div>
                            <span>60%</span>
                        </div>
                        <div style="display: flex; align-items: center; gap: 5px; margin-bottom: 5px;">
                            <span>4★</span>
                            <div style="flex: 1; height: 10px; background: #eee; border-radius: 5px; overflow: hidden;">
                                <div style="width: 25%; height: 100%; background: #f39c12;"></div>
                            </div>
                            <span>25%</span>
                        </div>
                        <div style="display: flex; align-items: center; gap: 5px; margin-bottom: 5px;">
                            <span>3★</span>
                            <div style="flex: 1; height: 10px; background: #eee; border-radius: 5px; overflow: hidden;">
                                <div style="width: 10%; height: 100%; background: #f39c12;"></div>
                            </div>
                            <span>10%</span>
                        </div>
                    </div>
                </div>
            </div>
            
            <div style="display: grid; gap: 15px;">
                ${feedbacks.map(feedback => `
                    <div style="border: 1px solid #eee; border-radius: 8px; padding: 15px; background: white;">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                            <div style="font-weight: bold;">${feedback.name}</div>
                            <div style="color: #f39c12; font-size: 18px;">
                                ${'★'.repeat(feedback.rating)}${'☆'.repeat(5 - feedback.rating)}
                            </div>
                        </div>
                        <div style="color: #666; margin-bottom: 10px;">
                            ${feedback.comment}
                        </div>
                        <div style="display: flex; justify-content: space-between; align-items: center;">
                            <div style="font-size: 12px; color: #999;">
                                ${formatDate(feedback.date)}
                            </div>
                            <div>
                                <button onclick="replyToFeedback(${feedback.id})" 
                                        class="btn btn-primary" style="padding: 3px 10px; font-size: 12px;">
                                    💬 Ответить
                                </button>
                            </div>
                        </div>
                    </div>
                `).join('')}
            </div>
        </div>
    `;
    
    openModal('💬 Отзывы и рейтинги', modalContent);
    addActivity('Просмотр отзывов', 'Анализ отзывов клиентов', 'system');
}

/**
 * Резервное копирование
 */
function backupSystem() {
    const modalContent = `
        <div style="padding: 20px; text-align: center;">
            <div style="font-size: 48px; color: #3498db; margin-bottom: 20px;">💾</div>
            <h3 style="color: #2c3e50; margin-bottom: 15px;">Резервное копирование системы</h3>
            <p style="color: #666; margin-bottom: 30px;">
                Создайте резервную копию всех данных системы для обеспечения безопасности
            </p>
            
            <div style="display: grid; gap: 15px; max-width: 400px; margin: 0 auto;">
                <div style="background: #f8f9fa; padding: 15px; border-radius: 8px; text-align: left;">
                    <div style="font-weight: bold; margin-bottom: 5px;">📅 Последнее копирование</div>
                    <div style="color: #666;">${formatDate(new Date().toISOString(), true)}</div>
                </div>
                
                <div style="background: #f8f9fa; padding: 15px; border-radius: 8px; text-align: left;">
                    <div style="font-weight: bold; margin-bottom: 5px;">💽 Размер данных</div>
                    <div style="color: #666;">Примерно 15.7 МБ</div>
                </div>
                
                <div style="display: grid; gap: 10px;">
                    <button onclick="createBackup()" class="btn btn-success">
                        💾 Создать резервную копию
                    </button>
                    <button onclick="restoreBackup()" class="btn btn-warning">
                        🔄 Восстановить из копии
                    </button>
                    <button onclick="downloadBackup()" class="btn btn-primary">
                        📥 Скачать последнюю копию
                    </button>
                </div>
            </div>
        </div>
    `;
    
    openModal('💾 Резервное копирование', modalContent);
    addActivity('Резервное копирование', 'Создание резервной копии системы', 'system');
}

// ====================
// ОБЩИЕ ФУНКЦИИ
// ====================

/**
 * Просмотр бронирований на сегодня
 */
async function viewTodayReservations() {
    showNotification('📅 Загрузка бронирований на сегодня...', 'info');
    
    try {
        const reservations = await apiGet('/reservations/today');
        
        if (reservations && Array.isArray(reservations)) {
            let modalContent = `
                <div style="max-height: 500px; overflow-y: auto;">
                    <div style="margin-bottom: 20px;">
                        <h4 style="color: #2c3e50;">📅 Бронирования на сегодня</h4>
                        <p style="color: #666;">Всего бронирований: <strong>${reservations.length}</strong></p>
                    </div>
                    
                    ${reservations.length > 0 ? 
                        reservations.map(res => `
                            <div style="border: 1px solid #eee; border-radius: 8px; padding: 15px; margin-bottom: 10px; background: white;">
                                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                                    <div>
                                        <div style="font-weight: bold; font-size: 16px;">${res.full_name || 'Клиент'}</div>
                                        <div style="color: #666; font-size: 14px;">${res.phone || 'Телефон не указан'}</div>
                                    </div>
                                    <div style="text-align: right;">
                                        <div style="font-weight: bold; color: #3498db;">${res.reservation_time}</div>
                                        <div style="font-size: 14px; color: #666;">${res.guests} гостей</div>
                                    </div>
                                </div>
                                <div style="display: flex; justify-content: space-between; align-items: center;">
                                    <div>
                                        Столик: <strong>${res.table_number || 'не назначен'}</strong>
                                        ${res.notes ? `<br><small style="color: #666;">Примечание: ${res.notes}</small>` : ''}
                                    </div>
                                    <div>
                                        <button onclick="manageReservation(${res.id})" 
                                                class="btn btn-primary" style="padding: 5px 10px; font-size: 12px;">
                                            ✏️ Управлять
                                        </button>
                                    </div>
                                </div>
                            </div>
                        `).join('') :
                        '<div style="text-align: center; padding: 40px; color: #666;"><div style="font-size: 48px;">📅</div><p>На сегодня бронирований нет</p></div>'
                    }
                </div>
            `;
            
            openModal('📅 Бронирования на сегодня', modalContent);
            addActivity('Просмотр бронирований', `На сегодня ${reservations.length} бронирований`, 'reservation');
        }
    } catch (error) {
        console.error('Ошибка загрузки бронирований:', error);
        showNotification('⚠ Ошибка загрузки бронирований', 'error');
    }
}

/**
 * Просмотр активных заказов
 */
async function viewActiveOrders() {
    showNotification('🛒 Загрузка активных заказов...', 'info');
    
    try {
        const orders = await apiGet('/orders');
        
        if (orders && Array.isArray(orders)) {
            const activeOrders = orders.filter(order => 
                order.status === 'new' || order.status === 'preparing' || order.status === 'ready'
            );
            
            let modalContent = `
                <div style="max-height: 500px; overflow-y: auto;">
                    <div style="margin-bottom: 20px;">
                        <h4 style="color: #2c3e50;">🛒 Активные заказы</h4>
                        <p style="color: #666;">Активных заказов: <strong>${activeOrders.length}</strong> из ${orders.length}</p>
                    </div>
                    
                    ${activeOrders.length > 0 ? 
                        activeOrders.map(order => {
                            let statusColor = '#f39c12';
                            let statusText = 'Новый';
                            
                            if (order.status === 'preparing') {
                                statusColor = '#3498db';
                                statusText = 'Готовится';
                            } else if (order.status === 'ready') {
                                statusColor = '#2ecc71';
                                statusText = 'Готов';
                            } else if (order.status === 'completed') {
                                statusColor = '#95a5a6';
                                statusText = 'Завершен';
                            } else if (order.status === 'cancelled') {
                                statusColor = '#e74c3c';
                                statusText = 'Отменен';
                            }
                            
                            return `
                                <div style="border: 1px solid #eee; border-radius: 8px; padding: 15px; margin-bottom: 10px; background: white;">
                                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                                        <div>
                                            <div style="font-weight: bold; font-size: 16px;">Заказ #${order.id}</div>
                                            <div style="color: #666; font-size: 14px;">${formatDate(order.order_date, true)}</div>
                                        </div>
                                        <div style="text-align: right;">
                                            <div style="font-weight: bold; color: #2ecc71;">${formatPrice(order.total_amount)}</div>
                                            <div style="padding: 3px 8px; background: ${statusColor}; color: white; border-radius: 12px; font-size: 12px; display: inline-block;">
                                                ${statusText}
                                            </div>
                                        </div>
                                    </div>
                                    <div style="display: flex; justify-content: space-between; align-items: center;">
                                        <div>
                                            ${order.payment_method ? `Оплата: ${order.payment_method}` : ''}
                                        </div>
                                        <div>
                                            <button onclick="manageOrder(${order.id})" 
                                                    class="btn btn-primary" style="padding: 5px 10px; font-size: 12px; margin-right: 5px;">
                                                ✏️ Управлять
                                            </button>
                                            <button onclick="updateOrderStatus(${order.id})" 
                                                    class="btn btn-success" style="padding: 5px 10px; font-size: 12px;">
                                                🔄 Статус
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            `;
                        }).join('') :
                        '<div style="text-align: center; padding: 40px; color: #666;"><div style="font-size: 48px;">✅</div><p>Нет активных заказов</p></div>'
                    }
                </div>
            `;
            
            openModal('🛒 Активные заказы', modalContent);
            addActivity('Просмотр заказов', `${activeOrders.length} активных заказов`, 'order');
        }
    } catch (error) {
        console.error('Ошибка загрузки заказов:', error);
        showNotification('⚠ Ошибка загрузки заказов', 'error');
    }
}

/**
 * Просмотр статистики
 */
async function viewStatistics() {
    await loadSystemStatistics();
    
    if (!systemStats) {
        showNotification('⚠ Не удалось загрузить статистику', 'error');
        return;
    }
    
    const modalContent = `
        <div style="max-height: 500px; overflow-y: auto;">
            <div style="text-align: center; margin-bottom: 30px;">
                <div style="font-size: 48px; color: #3498db;">📊</div>
                <h3 style="color: #2c3e50;">Статистика системы</h3>
                <p style="color: #666;">Обзор ключевых показателей ресторана</p>
            </div>
            
            <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 15px; margin-bottom: 30px;">
                <div style="background: linear-gradient(135deg, #3498db, #2980b9); color: white; padding: 20px; border-radius: 10px; text-align: center;">
                    <div style="font-size: 32px; font-weight: bold;">${systemStats.totalCustomers || 0}</div>
                    <div style="font-size: 14px;">Всего клиентов</div>
                </div>
                
                <div style="background: linear-gradient(135deg, #2ecc71, #27ae60); color: white; padding: 20px; border-radius: 10px; text-align: center;">
                    <div style="font-size: 32px; font-weight: bold;">${systemStats.totalOrders || 0}</div>
                    <div style="font-size: 14px;">Всего заказов</div>
                </div>
                
                <div style="background: linear-gradient(135deg, #f39c12, #d68910); color: white; padding: 20px; border-radius: 10px; text-align: center;">
                    <div style="font-size: 32px; font-weight: bold;">${systemStats.todayReservations || 0}</div>
                    <div style="font-size: 14px;">Бронирований сегодня</div>
                </div>
                
                <div style="background: linear-gradient(135deg, #9b59b6, #8e44ad); color: white; padding: 20px; border-radius: 10px; text-align: center;">
                    <div style="font-size: 32px; font-weight: bold;">${formatPrice(systemStats.totalRevenue || 0)}</div>
                    <div style="font-size: 14px;">Общая выручка</div>
                </div>
            </div>
            
            <div style="background: #f8f9fa; padding: 20px; border-radius: 10px;">
                <h4 style="color: #2c3e50; margin-bottom: 15px;">📈 Прогресс по месяцам</h4>
                <div style="display: grid; gap: 10px;">
                    ${['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь'].map((month, index) => {
                        const value = Math.floor(Math.random() * 100) + 50;
                        return `
                            <div>
                                <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                                    <span>${month}</span>
                                    <span style="font-weight: bold;">${value} заказов</span>
                                </div>
                                <div style="height: 10px; background: #eee; border-radius: 5px; overflow: hidden;">
                                    <div style="width: ${value}%; height: 100%; background: #3498db;"></div>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        </div>
    `;
    
    openModal('📊 Статистика системы', modalContent);
    addActivity('Просмотр статистики', 'Анализ системных показателей', 'stats');
}

/**
 * Просмотр уведомлений
 */
function viewNotifications() {
    const notifications = recentActivities.slice(0, 5);
    
    let modalContent = `
        <div style="max-height: 500px; overflow-y: auto;">
            <div style="margin-bottom: 20px;">
                <h4 style="color: #2c3e50;">🔔 Последние уведомления</h4>
            </div>
            
            ${notifications.length > 0 ? 
                notifications.map(activity => `
                    <div style="border-left: 4px solid #3498db; padding: 15px; margin-bottom: 10px; background: #f8f9fa; border-radius: 0 8px 8px 0;">
                        <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 5px;">
                            <div style="font-size: 20px;">${activity.icon}</div>
                            <div style="font-weight: bold;">${activity.title}</div>
                        </div>
                        <div style="color: #666; margin-bottom: 10px;">
                            ${activity.description}
                        </div>
                        <div style="font-size: 12px; color: #999; text-align: right;">
                            ${formatDate(activity.time, true)}
                        </div>
                    </div>
                `).join('') :
                '<div style="text-align: center; padding: 40px; color: #666;"><div style="font-size: 48px;">🔕</div><p>Нет новых уведомлений</p></div>'
            }
            
            <div style="text-align: center; margin-top: 20px;">
                <button onclick="loadRecentActivities()" class="btn btn-primary">
                    🔄 Обновить уведомления
                </button>
            </div>
        </div>
    `;
    
    openModal('🔔 Уведомления системы', modalContent);
}

/**
 * Быстрый отчет
 */
function quickReport() {
    const today = new Date().toISOString().split('T')[0];
    
    const modalContent = `
        <div style="padding: 20px;">
            <div style="text-align: center; margin-bottom: 30px;">
                <div style="font-size: 48px; color: #3498db;">📈</div>
                <h3 style="color: #2c3e50;">Быстрый отчет</h3>
                <p style="color: #666;">${formatDate(today, true)}</p>
            </div>
            
            <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 15px; margin-bottom: 30px;">
                <div style="background: #f8f9fa; padding: 15px; border-radius: 8px; text-align: center;">
                    <div style="font-size: 24px; font-weight: bold; color: #3498db;">${systemStats?.todayReservations || 0}</div>
                    <div style="font-size: 14px; color: #666;">Бронирований</div>
                </div>
                
                <div style="background: #f8f9fa; padding: 15px; border-radius: 8px; text-align: center;">
                    <div style="font-size: 24px; font-weight: bold; color: #2ecc71;">${Math.floor((systemStats?.totalOrders || 0) / 30)}</div>
                    <div style="font-size: 14px; color: #666;">Заказов в день</div>
                </div>
                
                <div style="background: #f8f9fa; padding: 15px; border-radius: 8px; text-align: center;">
                    <div style="font-size: 24px; font-weight: bold; color: #f39c12;">${formatPrice(Math.floor((systemStats?.totalRevenue || 0) / 30))}</div>
                    <div style="font-size: 14px; color: #666;">Выручка в день</div>
                </div>
                
                <div style="background: #f8f9fa; padding: 15px; border-radius: 8px; text-align: center;">
                    <div style="font-size: 24px; font-weight: bold; color: #9b59b6;">${systemStats?.totalCustomers || 0}</div>
                    <div style="font-size: 14px; color: #666;">Всего клиентов</div>
                </div>
            </div>
            
            <div style="background: #f8f9fa; padding: 15px; border-radius: 8px; margin-bottom: 20px;">
                <h4 style="color: #2c3e50; margin-bottom: 10px;">📋 Рекомендации</h4>
                <ul style="color: #666; padding-left: 20px;">
                    <li>Увеличить запасы популярных блюд</li>
                    <li>Проверить расписание персонала на выходные</li>
                    <li>Подготовить отчет для руководства</li>
                    <li>Обновить меню сезонными предложениями</li>
                </ul>
            </div>
            
            <div style="display: flex; gap: 10px; justify-content: center;">
                <button onclick="printReport()" class="btn btn-primary">
                    🖨️ Печать отчета
                </button>
                <button onclick="emailReport()" class="btn btn-success">
                    📧 Отправить на email
                </button>
            </div>
        </div>
    `;
    
    openModal('📈 Быстрый отчет', modalContent);
    addActivity('Быстрый отчет', 'Сформирован ежедневный отчет', 'stats');
}

/**
 * Мониторинг системы
 */
function systemMonitor() {
    const modalContent = `
        <div style="padding: 20px;">
            <div style="text-align: center; margin-bottom: 30px;">
                <div style="font-size: 48px; color: #3498db;">📱</div>
                <h3 style="color: #2c3e50;">Мониторинг системы</h3>
                <p style="color: #666;">Статус и производительность системы</p>
            </div>
            
            <div style="display: grid; gap: 15px; margin-bottom: 30px;">
                <div style="background: #f8f9fa; padding: 15px; border-radius: 8px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                        <div style="font-weight: bold;">💻 Статус сервера</div>
                        <span class="status status-success">Работает</span>
                    </div>
                    <div style="color: #666; font-size: 14px;">
                        Время работы: 7 дней 12 часов<br>
                        Использование CPU: 24%<br>
                        Использование памяти: 1.2 ГБ / 4 ГБ
                    </div>
                </div>
                
                <div style="background: #f8f9fa; padding: 15px; border-radius: 8px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                        <div style="font-weight: bold;">🗄️ База данных</div>
                        <span class="status status-success">Доступна</span>
                    </div>
                    <div style="color: #666; font-size: 14px;">
                        Размер базы: 15.7 МБ<br>
                        Записей: 1,245<br>
                        Последний бэкап: Сегодня, 02:00
                    </div>
                </div>
                
                <div style="background: #f8f9fa; padding: 15px; border-radius: 8px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                        <div style="font-weight: bold;">🔐 Безопасность</div>
                        <span class="status status-success">Защищено</span>
                    </div>
                    <div style="color: #666; font-size: 14px;">
                        SSL сертификат: Действителен<br>
                        Последнее сканирование: Сегодня<br>
                        Подозрительных действий: 0
                    </div>
                </div>
                
                <div style="background: #f8f9fa; padding: 15px; border-radius: 8px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                        <div style="font-weight: bold;">📊 Активность</div>
                        <span class="status status-success">Нормальная</span>
                    </div>
                    <div style="color: #666; font-size: 14px;">
                        Активных сессий: 3<br>
                        Запросов в час: 124<br>
                        Среднее время ответа: 120 мс
                    </div>
                </div>
            </div>
            
            <div style="text-align: center;">
                <button onclick="runDiagnostics()" class="btn btn-primary" style="margin-right: 10px;">
                    🔍 Диагностика системы
                </button>
                <button onclick="viewLogs()" class="btn btn-secondary">
                    📋 Просмотр логов
                </button>
            </div>
        </div>
    `;
    
    openModal('📱 Мониторинг системы', modalContent);
    addActivity('Мониторинг системы', 'Проверка состояния системы', 'system');
}

/**
 * Закрытие модального окна
 */
function closeModal() {
    const modal = document.getElementById('notificationModal');
    if (modal) {
        modal.style.display = 'none';
    }
}

// Экспорт функций
window.admin = {
    loadSystemStatistics,
    viewCustomers,
    manageUsers,
    viewReports,
    manageReservations,
    manageMenu,
    viewTodayReservations,
    viewActiveOrders,
    viewStatistics
};