// ====================
// ЛИЧНЫЙ КАБИНЕТ ПОЛЬЗОВАТЕЛЯ
// ====================

let userData = null;
let userStats = null;

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', async function() {
    console.log('👤 Инициализация личного кабинета');
    
    // Проверяем авторизацию
    if (!checkPageAccess(['customer'])) {
        return;
    }
    
    // Загружаем данные пользователя
    await loadUserData();
    
    // Инициализируем интерфейс
    initializeUserInterface();
    
    // Загружаем данные
    await loadAllData();
});

/**
 * Загружает данные пользователя
 */
async function loadUserData() {
    userData = getUserSession();
    
    if (!userData) {
        clearSession();
        return;
    }
    
    console.log('📊 Загрузка данных пользователя:', userData.username);
    
    try {
        // Загружаем дополнительную информацию о клиенте
        const response = await apiGet(`/customers/${userData.id}`);
        if (response) {
            userStats = response;
        }
    } catch (error) {
        console.error('Ошибка загрузки данных пользователя:', error);
    }
}

/**
 * Инициализирует интерфейс
 */
function initializeUserInterface() {
    if (!userData) return;
    
    // Устанавливаем имя пользователя
    setText('userName', userData.full_name || userData.username);
    setText('welcomeMessage', `Добро пожаловать, ${userData.full_name || userData.username}!`);
    
    // Устанавливаем телефон
    if (userData.phone) {
        setText('phoneNumber', userData.phone);
    }
    
    // Обновляем время
    setText('currentDateTime', updateDateTime());
    
    // Настраиваем кнопки
    setupEventListeners();
}

/**
 * Настраивает обработчики событий
 */
function setupEventListeners() {
    // Кнопка выхода
    const logoutBtn = document.querySelector('.logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logout);
    }
    
    // Обновление времени каждую минуту
    setInterval(() => {
        setText('currentDateTime', updateDateTime());
    }, 60000);
}

/**
 * Загружает все данные пользователя
 */
async function loadAllData() {
    showLoader(document.querySelector('.user-content'));
    
    try {
        await Promise.all([
            loadUserStatistics(),
            loadUpcomingReservations(),
            loadNotifications(),
            loadRecentOrders()
        ]);
    } catch (error) {
        console.error('Ошибка загрузки данных:', error);
        showNotification('⚠ Ошибка загрузки данных', 'error');
    } finally {
        hideLoader();
    }
}

/**
 * Загружает статистику пользователя
 */
async function loadUserStatistics() {
    if (!userData) return;
    
    try {
        const response = await apiGet(`/customers/${userData.id}`);
        if (response) {
            userStats = response;
            updateStatisticsUI();
        }
    } catch (error) {
        console.error('Ошибка загрузки статистики:', error);
    }
}

/**
 * Обновляет UI статистики
 */
function updateStatisticsUI() {
    if (!userStats) return;
    
    // Общие заказы
    setText('totalOrders', userStats.total_orders || 0);
    
    // Потраченная сумма
    setText('totalSpent', formatPrice(userStats.total_spent || 0));
    
    // Баллы лояльности
    setText('loyaltyPoints', userStats.loyalty_points || 0);
    
    // Обновляем бейдж лояльности
    updateLoyaltyBadge();
}

/**
 * Обновляет бейдж лояльности
 */
function updateLoyaltyBadge() {
    const loyaltyBadge = document.getElementById('loyaltyBadge');
    if (!loyaltyBadge || !userStats) return;
    
    const points = userStats.loyalty_points || 0;
    let status = 'Новичок';
    let emoji = '👋';
    
    if (points >= 1000) {
        status = 'VIP клиент';
        emoji = '👑';
    } else if (points >= 500) {
        status = 'Постоянный клиент';
        emoji = '⭐';
    } else if (points >= 100) {
        status = 'Активный клиент';
        emoji = '👍';
    }
    
    loyaltyBadge.textContent = `${emoji} Статус: ${status}`;
}

/**
 * Загружает предстоящие бронирования
 */
async function loadUpcomingReservations() {
    if (!userData) return;
    
    try {
        const reservations = await apiGet(`/reservations/user/${userData.id}`);
        if (reservations && Array.isArray(reservations)) {
            displayUpcomingReservations(reservations);
        }
    } catch (error) {
        console.error('Ошибка загрузки бронирований:', error);
    }
}

/**
 * Отображает предстоящие бронирования
 */
function displayUpcomingReservations(reservations) {
    const container = document.getElementById('upcomingReservations');
    if (!container) return;
    
    // Фильтруем предстоящие бронирования
    const today = new Date().toISOString().split('T')[0];
    const upcoming = reservations.filter(r => r.reservation_date >= today)
                                 .sort((a, b) => new Date(a.reservation_date) - new Date(b.reservation_date))
                                 .slice(0, 3); // Показываем только 3 ближайших
    
    if (upcoming.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div>📅</div>
                <p>У вас нет предстоящих бронирований</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = upcoming.map(reservation => `
        <div class="reservation-item">
            <div class="reservation-header">
                <strong>${formatDate(reservation.reservation_date)}</strong>
                <span class="reservation-status status-${reservation.status}">
                    ${getReservationStatusText(reservation.status)}
                </span>
            </div>
            <div class="reservation-details">
                Время: ${reservation.reservation_time} | 
                Гостей: ${reservation.guests} |
                Столик: ${reservation.table_number || 'не назначен'}
                ${reservation.notes ? `<br>Примечание: ${reservation.notes}` : ''}
            </div>
        </div>
    `).join('');
}

/**
 * Возвращает текст статуса бронирования
 */
function getReservationStatusText(status) {
    const statusMap = {
        'confirmed': 'Подтверждено',
        'pending': 'Ожидание',
        'cancelled': 'Отменено',
        'completed': 'Завершено'
    };
    
    return statusMap[status] || status;
}

/**
 * Загружает уведомления
 */
async function loadNotifications() {
    if (!userData) return;
    
    try {
        // Здесь можно добавить API для уведомлений
        // Пока используем тестовые данные
        const notifications = [
            {
                id: 1,
                title: 'Добро пожаловать!',
                message: 'Рады видеть вас в нашем ресторане!',
                time: new Date().toISOString(),
                read: false
            },
            {
                id: 2,
                title: 'Специальное предложение',
                message: 'Скидка 15% на все десерты до конца недели!',
                time: new Date(Date.now() - 3600000).toISOString(),
                read: true
            }
        ];
        
        displayNotifications(notifications);
    } catch (error) {
        console.error('Ошибка загрузки уведомлений:', error);
    }
}

/**
 * Отображает уведомления
 */
function displayNotifications(notifications) {
    const container = document.getElementById('notifications');
    if (!container) return;
    
    const unreadCount = notifications.filter(n => !n.read).length;
    
    container.innerHTML = notifications.map(notification => `
        <div class="notification-item ${notification.read ? '' : 'unread'}">
            <strong>${notification.title}</strong><br>
            ${notification.message}
            <div class="notification-time">
                ${formatDate(notification.time, true)}
            </div>
        </div>
    `).join('');
    
    // Обновляем счетчик непрочитанных
    updateNotificationBadge(unreadCount);
}

/**
 * Обновляет бейдж уведомлений
 */
function updateNotificationBadge(count) {
    const badge = document.querySelector('.notification-badge');
    if (badge) {
        if (count > 0) {
            badge.textContent = count;
            badge.style.display = 'inline-block';
        } else {
            badge.style.display = 'none';
        }
    }
}

/**
 * Загружает недавние заказы
 */
async function loadRecentOrders() {
    if (!userData) return;
    
    try {
        const orders = await apiGet(`/orders/user/${userData.id}`);
        if (orders && Array.isArray(orders)) {
            // Можно отобразить последние заказы
            console.log('Загружено заказов:', orders.length);
        }
    } catch (error) {
        console.error('Ошибка загрузки заказов:', error);
    }
}

// ====================
// ФУНКЦИИ ПОЛЬЗОВАТЕЛЯ
// ====================

/**
 * Создание нового заказа
 */
async function placeOrder() {
    showNotification('🔄 Загрузка меню...', 'info');
    
    try {
        const menuItems = await apiGet('/menu');
        
        if (menuItems && Array.isArray(menuItems)) {
            openOrderModal(menuItems);
        } else {
            showNotification('⚠ Не удалось загрузить меню', 'error');
        }
    } catch (error) {
        console.error('Ошибка загрузки меню:', error);
        showNotification('⚠ Ошибка загрузки меню', 'error');
    }
}

/**
 * Открывает модальное окно заказа
 */
function openOrderModal(menuItems) {
    const categories = [...new Set(menuItems.map(item => item.category))];
    
    let modalContent = `
        <div style="max-height: 400px; overflow-y: auto;">
            <div id="orderItems"></div>
            <div style="margin-top: 20px; padding: 15px; background: #f8f9fa; border-radius: 8px;">
                <div style="display: flex; justify-content: space-between; font-weight: bold;">
                    <span>Итого:</span>
                    <span id="orderTotal">0 ₽</span>
                </div>
            </div>
        </div>
    `;
    
    openModal('🍽️ Создание заказа', modalContent, () => submitOrder());
    
    // Отображаем меню по категориям
    const orderItemsContainer = document.getElementById('orderItems');
    let total = 0;
    
    categories.forEach(category => {
        const categoryItems = menuItems.filter(item => item.category === category);
        
        const categoryHTML = `
            <div style="margin-bottom: 20px;">
                <h4 style="color: #3498db; margin-bottom: 10px; border-bottom: 2px solid #eee; padding-bottom: 5px;">${category}</h4>
                <div style="display: grid; gap: 10px;">
                    ${categoryItems.map(item => `
                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px; border: 1px solid #eee; border-radius: 5px;">
                            <div>
                                <strong>${item.name}</strong>
                                <div style="font-size: 12px; color: #666;">${item.description || ''}</div>
                            </div>
                            <div style="text-align: right;">
                                <div style="font-weight: bold; color: #2c3e50;">${formatPrice(item.price)}</div>
                                <button onclick="addToOrder(${item.id}, '${item.name}', ${item.price})" 
                                        style="padding: 5px 10px; background: #2ecc71; color: white; border: none; border-radius: 3px; cursor: pointer; font-size: 12px;">
                                    Добавить
                                </button>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
        
        orderItemsContainer.innerHTML += categoryHTML;
    });
}

// Глобальные переменные для заказа
let currentOrder = [];

/**
 * Добавляет товар в заказ
 */
function addToOrder(itemId, itemName, price) {
    currentOrder.push({ id: itemId, name: itemName, price: price });
    updateOrderSummary();
    showNotification(`✅ ${itemName} добавлен в заказ`, 'success');
}

/**
 * Обновляет сводку заказа
 */
function updateOrderSummary() {
    const orderItemsContainer = document.getElementById('orderItems');
    const orderTotalElement = document.getElementById('orderTotal');
    
    if (!orderItemsContainer || !orderTotalElement) return;
    
    // Группируем товары по ID
    const groupedOrder = currentOrder.reduce((acc, item) => {
        if (!acc[item.id]) {
            acc[item.id] = { ...item, quantity: 0 };
        }
        acc[item.id].quantity++;
        return acc;
    }, {});
    
    const items = Object.values(groupedOrder);
    const total = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    
    // Обновляем отображение
    orderTotalElement.textContent = formatPrice(total);
    
    // Показываем выбранные товары
    const selectedItemsHTML = items.map(item => `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 5px; padding: 5px; background: #f8f9fa; border-radius: 3px;">
            <span>${item.name} × ${item.quantity}</span>
            <span style="font-weight: bold;">${formatPrice(item.price * item.quantity)}</span>
        </div>
    `).join('');
    
    if (selectedItemsHTML) {
        document.getElementById('selectedItems')?.remove();
        orderItemsContainer.innerHTML = `
            <div id="selectedItems" style="margin-bottom: 20px;">
                <h4 style="color: #2ecc71; margin-bottom: 10px;">Выбранные товары:</h4>
                ${selectedItemsHTML}
            </div>
            ${orderItemsContainer.innerHTML.split('<div id="selectedItems"')[1] || ''}
        `;
    }
}

/**
 * Отправляет заказ
 */
async function submitOrder() {
    if (currentOrder.length === 0) {
        showNotification('⚠ Добавьте товары в заказ', 'error');
        return;
    }
    
    if (!userData) {
        showNotification('⚠ Необходимо авторизоваться', 'error');
        return;
    }
    
    const total = currentOrder.reduce((sum, item) => sum + item.price, 0);
    
    try {
        const response = await apiPost('/orders', {
            customer_id: userData.id,
            total_amount: total,
            payment_method: 'card',
            items: currentOrder
        });
        
        if (response && response.success) {
            showNotification('✅ Заказ успешно создан!', 'success');
            currentOrder = [];
            closeModal();
            
            // Обновляем статистику
            await loadUserStatistics();
        } else {
            showNotification('⚠ Ошибка создания заказа', 'error');
        }
    } catch (error) {
        console.error('Ошибка создания заказа:', error);
        showNotification('⚠ Ошибка создания заказа', 'error');
    }
}

/**
 * Создание бронирования
 */
async function makeReservation() {
    if (!userData) {
        showNotification('⚠ Необходимо авторизоваться', 'error');
        return;
    }
    
    const today = new Date().toISOString().split('T')[0];
    
    const modalContent = `
        <form id="reservationForm">
            <div class="form-group">
                <label class="form-label">Дата *</label>
                <input type="date" id="reservationDate" class="form-control" value="${today}" min="${today}" required>
            </div>
            
            <div class="form-group">
                <label class="form-label">Время *</label>
                <input type="time" id="reservationTime" class="form-control" value="19:00" required>
            </div>
            
            <div class="form-group">
                <label class="form-label">Количество гостей *</label>
                <select id="reservationGuests" class="form-control" required>
                    <option value="1">1 человек</option>
                    <option value="2" selected>2 человека</option>
                    <option value="3">3 человека</option>
                    <option value="4">4 человека</option>
                    <option value="5">5 человек</option>
                    <option value="6">6 человек</option>
                    <option value="7">7 человек</option>
                    <option value="8">8 человек</option>
                </select>
            </div>
            
            <div class="form-group">
                <label class="form-label">Предпочтительный столик</label>
                <input type="number" id="reservationTable" class="form-control" min="1" max="50" placeholder="Необязательно">
            </div>
            
            <div class="form-group">
                <label class="form-label">Дополнительные пожелания</label>
                <textarea id="reservationNotes" class="form-control" rows="3" placeholder="У окна, детский стульчик и т.д."></textarea>
            </div>
        </form>
    `;
    
    openModal('📅 Бронирование столика', modalContent, async () => {
        const form = document.getElementById('reservationForm');
        if (!form.checkValidity()) {
            showNotification('⚠ Заполните все обязательные поля', 'error');
            return;
        }
        
        const reservationData = {
            customer_id: userData.id,
            reservation_date: document.getElementById('reservationDate').value,
            reservation_time: document.getElementById('reservationTime').value,
            guests: parseInt(document.getElementById('reservationGuests').value),
            table_number: document.getElementById('reservationTable').value || null,
            notes: document.getElementById('reservationNotes').value || null
        };
        
        try {
            const response = await apiPost('/reservations', reservationData);
            
            if (response && response.success) {
                showNotification('✅ Бронирование создано успешно!', 'success');
                closeModal();
                
                // Обновляем список бронирований
                await loadUpcomingReservations();
            } else {
                showNotification('⚠ Ошибка создания бронирования', 'error');
            }
        } catch (error) {
            console.error('Ошибка создания бронирования:', error);
            showNotification('⚠ Ошибка создания бронирования', 'error');
        }
    });
}

/**
 * Просмотр истории заказов
 */
async function viewOrderHistory() {
    showNotification('📋 Загрузка истории заказов...', 'info');
    
    try {
        const orders = await apiGet(`/orders/user/${userData.id}`);
        
        if (orders && Array.isArray(orders)) {
            let modalContent = `
                <div style="max-height: 400px; overflow-y: auto;">
                    ${orders.length === 0 ? 
                        '<p style="text-align: center; color: #666;">У вас еще нет заказов</p>' : 
                        orders.map(order => `
                            <div style="margin-bottom: 15px; padding: 15px; background: #f8f9fa; border-radius: 8px; border-left: 4px solid #3498db;">
                                <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                                    <strong>Заказ #${order.id}</strong>
                                    <span style="font-weight: bold; color: #2ecc71;">${formatPrice(order.total_amount)}</span>
                                </div>
                                <div style="font-size: 14px; color: #666;">
                                    ${formatDate(order.order_date, true)}<br>
                                    Статус: <span class="status status-${order.status}">${order.status}</span>
                                </div>
                            </div>
                        `).join('')
                    }
                </div>
            `;
            
            openModal('📋 История заказов', modalContent);
        }
    } catch (error) {
        console.error('Ошибка загрузки истории заказов:', error);
        showNotification('⚠ Ошибка загрузки истории заказов', 'error');
    }
}

/**
 * Просмотр бронирований
 */
async function viewMyReservations() {
    showNotification('📅 Загрузка бронирований...', 'info');
    
    try {
        const reservations = await apiGet(`/reservations/user/${userData.id}`);
        
        if (reservations && Array.isArray(reservations)) {
            let modalContent = `
                <div style="max-height: 400px; overflow-y: auto;">
                    ${reservations.length === 0 ? 
                        '<p style="text-align: center; color: #666;">У вас еще нет бронирований</p>' : 
                        reservations.map(reservation => `
                            <div style="margin-bottom: 15px; padding: 15px; background: #f8f9fa; border-radius: 8px; border-left: 4px solid #${getStatusColor(reservation.status)};">
                                <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                                    <strong>${formatDate(reservation.reservation_date)}</strong>
                                    <span class="status status-${reservation.status}">
                                        ${getReservationStatusText(reservation.status)}
                                    </span>
                                </div>
                                <div style="font-size: 14px; color: #666;">
                                    Время: ${reservation.reservation_time}<br>
                                    Гостей: ${reservation.guests}<br>
                                    ${reservation.table_number ? `Столик: ${reservation.table_number}<br>` : ''}
                                    ${reservation.notes ? `Примечание: ${reservation.notes}` : ''}
                                </div>
                            </div>
                        `).join('')
                    }
                </div>
            `;
            
            openModal('📅 Мои бронирования', modalContent);
        }
    } catch (error) {
        console.error('Ошибка загрузки бронирований:', error);
        showNotification('⚠ Ошибка загрузки бронирований', 'error');
    }
}

/**
 * Возвращает цвет статуса
 */
function getStatusColor(status) {
    const colors = {
        'confirmed': '2ecc71',
        'pending': 'f39c12',
        'cancelled': 'e74c3c',
        'completed': '3498db'
    };
    
    return colors[status] || '95a5a6';
}

/**
 * Редактирование профиля
 */
async function editProfile() {
    if (!userData) return;
    
    const modalContent = `
        <form id="profileForm">
            <div class="form-group">
                <label class="form-label">Полное имя *</label>
                <input type="text" id="profileName" class="form-control" value="${userData.full_name || ''}" required>
            </div>
            
            <div class="form-group">
                <label class="form-label">Email *</label>
                <input type="email" id="profileEmail" class="form-control" value="${userData.email || ''}" required>
            </div>
            
            <div class="form-group">
                <label class="form-label">Телефон</label>
                <input type="tel" id="profilePhone" class="form-control" value="${userData.phone || ''}">
            </div>
            
            <div class="form-group">
                <label class="form-label">Текущий пароль (для подтверждения)</label>
                <input type="password" id="currentPassword" class="form-control">
            </div>
        </form>
    `;
    
    openModal('✏️ Редактирование профиля', modalContent, async () => {
        const form = document.getElementById('profileForm');
        if (!form.checkValidity()) {
            showNotification('⚠ Заполните все обязательные поля', 'error');
            return;
        }
        
        const updates = {
            full_name: document.getElementById('profileName').value,
            email: document.getElementById('profileEmail').value,
            phone: document.getElementById('profilePhone').value || null
        };
        
        const currentPassword = document.getElementById('currentPassword').value;
        
        try {
            if (currentPassword) {
                // Проверяем пароль перед обновлением
                const authResult = await apiPost('/login', {
                    username: userData.username,
                    password: currentPassword
                });
                
                if (!authResult) {
                    showNotification('⚠ Неверный текущий пароль', 'error');
                    return;
                }
            }
            
            const response = await apiPut(`/users/${userData.id}`, updates);
            
            if (response && response.success) {
                showNotification('✅ Профиль успешно обновлен!', 'success');
                closeModal();
                
                // Обновляем данные пользователя
                await loadUserData();
                initializeUserInterface();
            } else {
                showNotification('⚠ Ошибка обновления профиля', 'error');
            }
        } catch (error) {
            console.error('Ошибка обновления профиля:', error);
            showNotification('⚠ Ошибка обновления профиля', 'error');
        }
    });
}

/**
 * Отслеживание текущего заказа
 */
function trackOrder() {
    showNotification('📍 Функция отслеживания заказа в разработке', 'info');
}

/**
 * Редактирование бронирования
 */
function modifyReservation() {
    showNotification('✏️ Выберите бронирование для изменения', 'info');
}

/**
 * Отмена бронирования
 */
function cancelReservation() {
    showNotification('❌ Выберите бронирование для отмены', 'info');
}

/**
 * Повтор заказа
 */
function repeatOrder() {
    showNotification('🔁 Функция повтора заказа в разработке', 'info');
}

/**
 * Просмотр программы лояльности
 */
function viewLoyalty() {
    const points = userStats ? userStats.loyalty_points || 0 : 0;
    
    const modalContent = `
        <div style="text-align: center; padding: 20px;">
            <div style="font-size: 48px; margin-bottom: 20px;">🏆</div>
            <h3 style="color: #f39c12; margin-bottom: 10px;">Программа лояльности</h3>
            <div style="font-size: 32px; font-weight: bold; color: #2c3e50; margin: 20px 0;">
                ${points} баллов
            </div>
            <div style="background: #f8f9fa; padding: 15px; border-radius: 8px; margin-bottom: 20px;">
                <p style="margin: 0; color: #666;">
                    Каждый рубль в заказе = 1 балл<br>
                    Накопите 100 баллов для получения скидки 10%!
                </p>
            </div>
            <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin-top: 20px;">
                <div style="background: #e3f2fd; padding: 10px; border-radius: 5px;">
                    <div style="font-weight: bold;">100 баллов</div>
                    <div style="font-size: 12px;">Скидка 10%</div>
                </div>
                <div style="background: #fff3cd; padding: 10px; border-radius: 5px;">
                    <div style="font-weight: bold;">500 баллов</div>
                    <div style="font-size: 12px;">Скидка 15%</div>
                </div>
                <div style="background: #d4edda; padding: 10px; border-radius: 5px;">
                    <div style="font-weight: bold;">1000 баллов</div>
                    <div style="font-size: 12px;">VIP статус</div>
                </div>
                <div style="background: #f8d7da; padding: 10px; border-radius: 5px;">
                    <div style="font-weight: bold;">2000 баллов</div>
                    <div style="font-size: 12px;">Подарок от шефа</div>
                </div>
            </div>
        </div>
    `;
    
    openModal('🏆 Программа лояльности', modalContent);
}

/**
 * Смена пароля
 */
function changePassword() {
    const modalContent = `
        <form id="passwordForm">
            <div class="form-group">
                <label class="form-label">Текущий пароль *</label>
                <input type="password" id="oldPassword" class="form-control" required>
            </div>
            
            <div class="form-group">
                <label class="form-label">Новый пароль *</label>
                <input type="password" id="newPassword" class="form-control" required>
                <div class="form-error" id="passwordError"></div>
            </div>
            
            <div class="form-group">
                <label class="form-label">Подтверждение пароля *</label>
                <input type="password" id="confirmPassword" class="form-control" required>
                <div class="form-error" id="confirmError"></div>
            </div>
        </form>
    `;
    
    openModal('🔑 Смена пароля', modalContent, async () => {
        const oldPassword = document.getElementById('oldPassword').value;
        const newPassword = document.getElementById('newPassword').value;
        const confirmPassword = document.getElementById('confirmPassword').value;
        
        // Валидация
        if (newPassword.length < 6) {
            showNotification('⚠ Пароль должен содержать минимум 6 символов', 'error');
            return;
        }
        
        if (newPassword !== confirmPassword) {
            showNotification('⚠ Пароли не совпадают', 'error');
            return;
        }
        
        try {
            const response = await apiPost(`/users/${userData.id}/change-password`, {
                currentPassword: oldPassword,
                newPassword: newPassword
            });
            
            if (response && response.success) {
                showNotification('✅ Пароль успешно изменен!', 'success');
                closeModal();
            } else {
                showNotification('⚠ Ошибка смены пароля', 'error');
            }
        } catch (error) {
            console.error('Ошибка смены пароля:', error);
            showNotification('⚠ Ошибка смены пароля', 'error');
        }
    });
}

/**
 * Проверка уведомлений
 */
function checkNotifications() {
    loadNotifications();
    showNotification('🔔 Уведомления обновлены', 'success');
}

/**
 * Просмотр меню
 */
function viewMenu() {
    window.location.href = 'menu.html'; // Можно создать отдельную страницу
    showNotification('📖 Переход к меню', 'info');
}

/**
 * Связь с поддержкой
 */
function contactSupport() {
    const modalContent = `
        <div style="padding: 20px;">
            <div style="text-align: center; margin-bottom: 20px;">
                <div style="font-size: 48px; color: #3498db;">📞</div>
                <h3 style="color: #2c3e50;">Служба поддержки</h3>
            </div>
            
            <div style="background: #f8f9fa; padding: 15px; border-radius: 8px; margin-bottom: 20px;">
                <p style="margin: 0; color: #666;">
                    Мы всегда готовы помочь вам! Свяжитесь с нами любым удобным способом:
                </p>
            </div>
            
            <div style="display: grid; gap: 15px;">
                <div style="display: flex; align-items: center; gap: 10px;">
                    <div style="font-size: 24px;">📱</div>
                    <div>
                        <div style="font-weight: bold;">Телефон</div>
                        <div style="color: #666;">+7 (495) 123-45-67</div>
                    </div>
                </div>
                
                <div style="display: flex; align-items: center; gap: 10px;">
                    <div style="font-size: 24px;">📧</div>
                    <div>
                        <div style="font-weight: bold;">Email</div>
                        <div style="color: #666;">support@vkus-zhizni.ru</div>
                    </div>
                </div>
                
                <div style="display: flex; align-items: center; gap: 10px;">
                    <div style="font-size: 24px;">⏰</div>
                    <div>
                        <div style="font-weight: bold;">Время работы</div>
                        <div style="color: #666;">Круглосуточно, 24/7</div>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    openModal('💬 Служба поддержки', modalContent);
}

/**
 * Оставить отзыв
 */
function leaveFeedback() {
    const modalContent = `
        <form id="feedbackForm">
            <div class="form-group">
                <label class="form-label">Ваше имя</label>
                <input type="text" id="feedbackName" class="form-control" value="${userData.full_name || ''}">
            </div>
            
            <div class="form-group">
                <label class="form-label">Оценка *</label>
                <div style="display: flex; gap: 10px; font-size: 24px; margin: 10px 0;">
                    ${[1,2,3,4,5].map(star => `
                        <span onclick="setRating(${star})" 
                              style="cursor: pointer; color: #ddd;" 
                              id="star${star}">★</span>
                    `).join('')}
                </div>
                <input type="hidden" id="feedbackRating" value="5">
            </div>
            
            <div class="form-group">
                <label class="form-label">Ваш отзыв *</label>
                <textarea id="feedbackText" class="form-control" rows="4" required 
                          placeholder="Поделитесь вашим мнением о нашем ресторане..."></textarea>
            </div>
        </form>
        <script>
            function setRating(rating) {
                // Обновляем звезды
                for (let i = 1; i <= 5; i++) {
                    const star = document.getElementById('star' + i);
                    star.style.color = i <= rating ? '#f39c12' : '#ddd';
                }
                document.getElementById('feedbackRating').value = rating;
            }
            setRating(5);
        </script>
    `;
    
    openModal('⭐ Оставить отзыв', modalContent, () => {
        const form = document.getElementById('feedbackForm');
        if (!form.checkValidity()) {
            showNotification('⚠ Заполните все обязательные поля', 'error');
            return;
        }
        
        const feedback = {
            name: document.getElementById('feedbackName').value || userData.full_name,
            rating: parseInt(document.getElementById('feedbackRating').value),
            text: document.getElementById('feedbackText').value,
            date: new Date().toISOString()
        };
        
        // Здесь можно отправить отзыв на сервер
        console.log('Отзыв:', feedback);
        
        showNotification('✅ Спасибо за ваш отзыв!', 'success');
        closeModal();
    });
}

/**
 * Просмотр акций
 */
function viewPromotions() {
    const promotions = [
        {
            title: "Счастливые часы",
            description: "Скидка 20% на все напитки с 16:00 до 18:00",
            icon: "🕔",
            color: "#3498db"
        },
        {
            title: "День рождения",
            description: "Имениннику бесплатный десерт при предъявлении документа",
            icon: "🎂",
            color: "#e74c3c"
        },
        {
            title: "Семейный ужин",
            description: "При заказе от 3000 руб. - детское меню в подарок",
            icon: "👨‍👩‍👧‍👦",
            color: "#2ecc71"
        },
        {
            title: "Бизнес-ланч",
            description: "С 12:00 до 16:00 специальное меню за 450 руб.",
            icon: "💼",
            color: "#f39c12"
        }
    ];
    
    const modalContent = `
        <div style="max-height: 400px; overflow-y: auto;">
            <div style="display: grid; gap: 15px; padding: 10px;">
                ${promotions.map(promo => `
                    <div style="background: ${promo.color}10; border-left: 4px solid ${promo.color}; padding: 15px; border-radius: 8px;">
                        <div style="display: flex; align-items: center; gap: 15px; margin-bottom: 10px;">
                            <div style="font-size: 32px;">${promo.icon}</div>
                            <div>
                                <div style="font-weight: bold; color: #2c3e50;">${promo.title}</div>
                                <div style="color: #666; font-size: 14px;">${promo.description}</div>
                            </div>
                        </div>
                    </div>
                `).join('')}
            </div>
        </div>
    `;
    
    openModal('🎁 Акции и специальные предложения', modalContent);
}

/**
 * Настройки пользователя
 */
function viewPreferences() {
    const modalContent = `
        <form id="preferencesForm">
            <div class="form-group">
                <label class="form-label">
                    <input type="checkbox" id="emailNotifications" checked>
                    Email уведомления
                </label>
            </div>
            
            <div class="form-group">
                <label class="form-label">
                    <input type="checkbox" id="smsNotifications">
                    SMS уведомления
                </label>
            </div>
            
            <div class="form-group">
                <label class="form-label">
                    <input type="checkbox" id="promoSubscriptions" checked>
                    Подписка на акции и предложения
                </label>
            </div>
            
            <div class="form-group">
                <label class="form-label">Язык интерфейса</label>
                <select id="interfaceLanguage" class="form-control">
                    <option value="ru" selected>Русский</option>
                    <option value="en">English</option>
                </select>
            </div>
        </form>
    `;
    
    openModal('⚙️ Настройки', modalContent, () => {
        const preferences = {
            emailNotifications: document.getElementById('emailNotifications').checked,
            smsNotifications: document.getElementById('smsNotifications').checked,
            promoSubscriptions: document.getElementById('promoSubscriptions').checked,
            language: document.getElementById('interfaceLanguage').value
        };
        
        // Сохраняем настройки
        localStorage.setItem('userPreferences', JSON.stringify(preferences));
        
        showNotification('✅ Настройки сохранены', 'success');
        closeModal();
    });
}

// Экспорт функций
window.user = {
    loadUserData,
    placeOrder,
    makeReservation,
    viewOrderHistory,
    viewMyReservations,
    editProfile,
    trackOrder,
    changePassword
};