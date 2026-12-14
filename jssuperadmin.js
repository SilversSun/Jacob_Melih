// ====================
// SUPER ADMIN PANEL JS
// ====================

let superAdminData = null;
let allUsers = [];
let currentFilter = 'all';

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', async function() {
    console.log('👑 Инициализация панели суперадминистратора');
    
    // Проверяем авторизацию (только суперадмин)
    const token = localStorage.getItem('token');
    if (!token) {
        showNotification('⚠ У вас нет доступа к этой панели', 'error');
        setTimeout(() => window.location.href = 'login.html', 2000);
        return;
    }
    
    try {
        // Проверяем токен
        const response = await fetch('/api/verify-token', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        const data = await response.json();
        
        if (!response.ok || !data.user || data.user.role !== 'superadmin') {
            showNotification('⚠ У вас нет доступа к этой панели', 'error');
            setTimeout(() => window.location.href = 'login.html', 2000);
            return;
        }
        
        superAdminData = data.user;
        
        // Загружаем всех пользователей
        await loadAllUsers();
        
        // Инициализируем интерфейс
        initializeSuperAdminInterface();
        
    } catch (error) {
        console.error('Ошибка проверки авторизации:', error);
        showNotification('⚠ Ошибка проверки авторизации', 'error');
        setTimeout(() => window.location.href = 'login.html', 2000);
    }
});

/**
 * Загружает всех пользователей системы
 */
async function loadAllUsers() {
    try {
        const token = localStorage.getItem('token');
        const response = await fetch('/api/users/all', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (!response.ok) {
            throw new Error('Ошибка загрузки пользователей');
        }
        
        const users = await response.json();
        if (users && Array.isArray(users)) {
            allUsers = users;
            renderUsersTable();
            updateUserStats();
        }
    } catch (error) {
        console.error('Ошибка загрузки пользователей:', error);
        showNotification('⚠ Ошибка загрузки пользователей', 'error');
    }
}

/**
 * Инициализирует интерфейс суперадминистратора
 */
function initializeSuperAdminInterface() {
    if (!superAdminData) return;
    
    // Устанавливаем информацию о пользователе
    document.getElementById('currentUser').textContent = `👑 ${superAdminData.full_name || superAdminData.username}`;
    
    // Настраиваем фильтры
    setupFilters();
    
    // Настраиваем поиск
    setupSearch();
    
    // Обновляем статистику
    updateStats();
}

/**
 * Настраивает фильтры пользователей
 */
function setupFilters() {
    const filterButtons = document.querySelectorAll('.filter-btn');
    filterButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            // Убираем active у всех кнопок
            filterButtons.forEach(b => b.classList.remove('active'));
            // Добавляем active к текущей
            this.classList.add('active');
            
            currentFilter = this.dataset.filter;
            applyFilters();
        });
    });
}

/**
 * Настраивает поиск пользователей
 */
function setupSearch() {
    const searchInput = document.getElementById('userSearch');
    if (searchInput) {
        searchInput.addEventListener('input', debounce(function() {
            applyFilters();
        }, 300));
    }
}

/**
 * Применяет фильтры и поиск
 */
function applyFilters() {
    const searchTerm = document.getElementById('userSearch')?.value.toLowerCase() || '';
    
    let filtered = [...allUsers];
    
    // Применяем фильтр по статусу
    if (currentFilter !== 'all') {
        filtered = filtered.filter(user => user.status === currentFilter);
    }
    
    // Применяем поиск
    if (searchTerm) {
        filtered = filtered.filter(user => 
            (user.full_name && user.full_name.toLowerCase().includes(searchTerm)) ||
            (user.username && user.username.toLowerCase().includes(searchTerm)) ||
            (user.email && user.email.toLowerCase().includes(searchTerm))
        );
    }
    
    renderUsersTable(filtered);
}

/**
 * Рендерит таблицу пользователей
 */
function renderUsersTable(users = allUsers) {
    const tbody = document.getElementById('usersTableBody');
    if (!tbody) return;
    
    tbody.innerHTML = users.map(user => `
        <tr>
            <td>
                <div class="user-info-cell">
                    <div class="user-avatar">
                        ${getInitials(user.full_name || user.username)}
                    </div>
                    <div class="user-details">
                        <div class="user-name">${user.full_name || user.username}</div>
                        <div class="user-email">${user.email || 'Нет email'}</div>
                        <div style="font-size: 12px; color: #8b949e; margin-top: 2px;">
                            @${user.username} ${user.phone ? '• ' + user.phone : ''}
                        </div>
                    </div>
                </div>
            </td>
            <td>
                <span class="role-badge role-${user.role}">
                    ${formatUserRole(user.role)}
                </span>
            </td>
            <td>
                <span class="status-badge status-${user.status}">
                    ${formatUserStatus(user.status)}
                </span>
            </td>
            <td>${formatDate(user.created_at)}</td>
            <td>
                ${user.last_login ? 
                    `<div>${formatDate(user.last_login)}</div>
                     <div style="font-size: 12px; color: #8b949e;">
                        ${formatTime(user.last_login)}
                     </div>` : 
                    'Никогда'
                }
            </td>
            <td>
                <div class="action-buttons">
                    <button class="btn-icon btn-edit" onclick="editSuperUser(${user.id})" title="Редактировать">
                        ✏️
                    </button>
                    ${user.role !== 'superadmin' ? `
                        <button class="btn-icon btn-toggle-status" 
                                onclick="toggleUserStatus(${user.id}, '${user.status}')"
                                title="${user.status === 'active' ? 'Заблокировать' : 'Разблокировать'}">
                            ${user.status === 'active' ? '🚫' : '✅'}
                        </button>
                        <button class="btn-icon btn-delete" onclick="deleteSuperUser(${user.id})" title="Удалить">
                            🗑️
                        </button>
                        <button class="btn-icon" onclick="changeUserPassword(${user.id})" title="Сменить пароль">
                            🔑
                        </button>
                    ` : ''}
                </div>
            </td>
        </tr>
    `).join('');
}

/**
 * Форматирует роль пользователя
 */
function formatUserRole(role) {
    const roles = {
        'superadmin': 'Суперадмин',
        'director': 'Директор',
        'manager': 'Менеджер',
        'administrator': 'Администратор',
        'customer': 'Клиент'
    };
    return roles[role] || role;
}

/**
 * Форматирует статус пользователя
 */
function formatUserStatus(status) {
    const statuses = {
        'active': 'Активен',
        'blocked': 'Заблокирован',
        'pending': 'Ожидание',
        'inactive': 'Неактивен'
    };
    return statuses[status] || status;
}

/**
 * Форматирует дату
 */
function formatDate(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('ru-RU');
}

/**
 * Форматирует время
 */
function formatTime(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

/**
 * Получает инициалы из имени
 */
function getInitials(name) {
    if (!name) return '??';
    return name.split(' ').map(word => word[0]).join('').toUpperCase().substring(0, 2);
}

/**
 * Обновляет статистику пользователей
 */
function updateUserStats() {
    const total = allUsers.length;
    const active = allUsers.filter(u => u.status === 'active').length;
    const blocked = allUsers.filter(u => u.status === 'blocked').length;
    const pending = allUsers.filter(u => u.status === 'pending').length;
    
    document.getElementById('totalUsers').textContent = total;
    document.getElementById('activeUsersInfo').textContent = `${active} активных`;
    
    document.getElementById('blockedUsers').textContent = blocked;
    document.getElementById('blockedPercent').textContent = `${Math.round((blocked / total) * 100)}% от всех`;
    
    const admins = allUsers.filter(u => u.role === 'administrator' || u.role === 'director' || u.role === 'manager' || u.role === 'superadmin').length;
    document.getElementById('adminUsers').textContent = admins;
    document.getElementById('adminPercent').textContent = `${Math.round((admins / total) * 100)}% от всех`;
}

/**
 * Обновляет статистику
 */
async function updateStats() {
    const token = localStorage.getItem('token');
    
    try {
        // Загрузка статистики пользователей
        const usersResponse = await fetch('/api/statistics/users', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (usersResponse.ok) {
            const userStats = await usersResponse.json();
            
            document.getElementById('totalUsers').textContent = userStats.total || 0;
            document.getElementById('activeUsersInfo').textContent = `${userStats.active || 0} активных`;
            
            document.getElementById('blockedUsers').textContent = userStats.blocked || 0;
            document.getElementById('blockedPercent').textContent = 
                userStats.total > 0 ? `${Math.round((userStats.blocked / userStats.total) * 100)}% от всех` : '0% от всех';
            
            // Подсчитываем администраторов
            const adminRoles = userStats.byRole?.filter(role => 
                ['administrator', 'director', 'manager', 'superadmin'].includes(role.role)
            ) || [];
            const totalAdmins = adminRoles.reduce((sum, role) => sum + role.count, 0);
            
            document.getElementById('adminUsers').textContent = totalAdmins;
            document.getElementById('adminPercent').textContent = 
                userStats.total > 0 ? `${Math.round((totalAdmins / userStats.total) * 100)}% от всех` : '0% от всех';
        }
        
        // Загрузка активности за 24 часа
        const logsResponse = await fetch('/api/audit-logs?limit=100', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (logsResponse.ok) {
            const logs = await logsResponse.json();
            const now = new Date();
            const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
            
            const recentActivity = logs.filter(log => 
                new Date(log.created_at) > yesterday
            ).length;
            
            document.getElementById('recentActivity').textContent = recentActivity;
        }
        
    } catch (error) {
        console.error('Ошибка загрузки статистики:', error);
    }
}

/**
 * Показывает модальное окно
 */
function openModal(title, content, onConfirm) {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(13, 17, 23, 0.9);
        z-index: 2000;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
    `;
    
    modal.innerHTML = `
        <div class="modal-content" style="background: #1c2128; border: 1px solid #30363d; padding: 40px; max-width: 500px; width: 100%; border-radius: 12px; box-shadow: 0 20px 60px rgba(0,0,0,0.4);">
            <h3 class="modal-title" style="color: #f0f6fc; margin-bottom: 25px; font-size: 24px; text-align: center;">${title}</h3>
            ${content}
            <div class="modal-buttons" style="display: flex; gap: 15px; justify-content: flex-end; margin-top: 30px;">
                <button class="modal-btn modal-btn-cancel" onclick="this.closest('.modal').remove()" style="padding: 12px 24px; background: transparent; border: 1px solid #30363d; color: #c9d1d9; border-radius: 6px; cursor: pointer; font-weight: bold; transition: all 0.3s;">Отмена</button>
                <button class="modal-btn modal-btn-save" onclick="this.closest('.modal').remove(); ${onConfirm.name}()" style="padding: 12px 24px; background: linear-gradient(135deg, #238636, #2ea043); color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: bold; transition: all 0.3s;">Подтвердить</button>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
}

/**
 * Создает нового пользователя
 */
async function createNewUser() {
    const modalContent = `
        <form id="createUserForm">
            <div class="form-group" style="margin-bottom: 20px;">
                <label class="form-label" style="display: block; margin-bottom: 8px; color: #c9d1d9; font-weight: 500;">Имя пользователя *</label>
                <input type="text" id="newUsername" class="form-control" required style="width: 100%; padding: 12px 15px; background: #0d1117; border: 1px solid #30363d; color: #c9d1d9; border-radius: 6px; font-size: 14px;">
            </div>
            
            <div class="form-group" style="margin-bottom: 20px;">
                <label class="form-label" style="display: block; margin-bottom: 8px; color: #c9d1d9; font-weight: 500;">Полное имя *</label>
                <input type="text" id="newFullName" class="form-control" required style="width: 100%; padding: 12px 15px; background: #0d1117; border: 1px solid #30363d; color: #c9d1d9; border-radius: 6px; font-size: 14px;">
            </div>
            
            <div class="form-group" style="margin-bottom: 20px;">
                <label class="form-label" style="display: block; margin-bottom: 8px; color: #c9d1d9; font-weight: 500;">Email *</label>
                <input type="email" id="newEmail" class="form-control" required style="width: 100%; padding: 12px 15px; background: #0d1117; border: 1px solid #30363d; color: #c9d1d9; border-radius: 6px; font-size: 14px;">
            </div>
            
            <div class="form-group" style="margin-bottom: 20px;">
                <label class="form-label" style="display: block; margin-bottom: 8px; color: #c9d1d9; font-weight: 500;">Телефон</label>
                <input type="tel" id="newPhone" class="form-control" style="width: 100%; padding: 12px 15px; background: #0d1117; border: 1px solid #30363d; color: #c9d1d9; border-radius: 6px; font-size: 14px;">
            </div>
            
            <div class="form-group" style="margin-bottom: 20px;">
                <label class="form-label" style="display: block; margin-bottom: 8px; color: #c9d1d9; font-weight: 500;">Пароль *</label>
                <input type="password" id="newPassword" class="form-control" required style="width: 100%; padding: 12px 15px; background: #0d1117; border: 1px solid #30363d; color: #c9d1d9; border-radius: 6px; font-size: 14px;">
            </div>
            
            <div class="form-group" style="margin-bottom: 20px;">
                <label class="form-label" style="display: block; margin-bottom: 8px; color: #c9d1d9; font-weight: 500;">Роль *</label>
                <select id="newRole" class="form-control" required style="width: 100%; padding: 12px 15px; background: #0d1117; border: 1px solid #30363d; color: #c9d1d9; border-radius: 6px; font-size: 14px;">
                    <option value="customer">Клиент</option>
                    <option value="administrator">Администратор</option>
                    <option value="manager">Менеджер</option>
                    <option value="director">Директор</option>
                    <option value="superadmin">Суперадмин</option>
                </select>
            </div>
            
            <div class="form-group" style="margin-bottom: 20px;">
                <label class="form-label" style="display: block; margin-bottom: 8px; color: #c9d1d9; font-weight: 500;">Статус *</label>
                <select id="newStatus" class="form-control" required style="width: 100%; padding: 12px 15px; background: #0d1117; border: 1px solid #30363d; color: #c9d1d9; border-radius: 6px; font-size: 14px;">
                    <option value="active">Активен</option>
                    <option value="pending">Ожидание</option>
                    <option value="blocked">Заблокирован</option>
                    <option value="inactive">Неактивен</option>
                </select>
            </div>
        </form>
    `;
    
    openModal('➕ Создание пользователя', modalContent, async function createUserHandler() {
        const form = document.getElementById('createUserForm');
        if (!form.checkValidity()) {
            showNotification('⚠ Заполните все обязательные поля', 'error');
            return;
        }
        
        const userData = {
            username: document.getElementById('newUsername').value,
            full_name: document.getElementById('newFullName').value,
            email: document.getElementById('newEmail').value,
            phone: document.getElementById('newPhone').value || null,
            password: document.getElementById('newPassword').value,
            role: document.getElementById('newRole').value,
            status: document.getElementById('newStatus').value
        };
        
        try {
            const token = localStorage.getItem('token');
            const response = await fetch('/api/users', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(userData)
            });
            
            const result = await response.json();
            
            if (response.ok && result.success) {
                showNotification('✅ Пользователь успешно создан!', 'success');
                await loadAllUsers();
            } else {
                showNotification('⚠ Ошибка создания пользователя: ' + (result.error || 'Неизвестная ошибка'), 'error');
            }
        } catch (error) {
            console.error('Ошибка создания пользователя:', error);
            showNotification('⚠ Ошибка создания пользователя', 'error');
        }
    });
}

/**
 * Редактирует пользователя
 */
async function editSuperUser(userId) {
    const user = allUsers.find(u => u.id === userId);
    if (!user) return;
    
    const modalContent = `
        <form id="editUserForm">
            <input type="hidden" id="editUserId" value="${user.id}">
            
            <div class="form-group" style="margin-bottom: 20px;">
                <label class="form-label" style="display: block; margin-bottom: 8px; color: #c9d1d9; font-weight: 500;">Имя пользователя *</label>
                <input type="text" id="editUsername" class="form-control" value="${user.username}" required style="width: 100%; padding: 12px 15px; background: #0d1117; border: 1px solid #30363d; color: #c9d1d9; border-radius: 6px; font-size: 14px;">
            </div>
            
            <div class="form-group" style="margin-bottom: 20px;">
                <label class="form-label" style="display: block; margin-bottom: 8px; color: #c9d1d9; font-weight: 500;">Полное имя *</label>
                <input type="text" id="editFullName" class="form-control" value="${user.full_name || ''}" required style="width: 100%; padding: 12px 15px; background: #0d1117; border: 1px solid #30363d; color: #c9d1d9; border-radius: 6px; font-size: 14px;">
            </div>
            
            <div class="form-group" style="margin-bottom: 20px;">
                <label class="form-label" style="display: block; margin-bottom: 8px; color: #c9d1d9; font-weight: 500;">Email *</label>
                <input type="email" id="editEmail" class="form-control" value="${user.email}" required style="width: 100%; padding: 12px 15px; background: #0d1117; border: 1px solid #30363d; color: #c9d1d9; border-radius: 6px; font-size: 14px;">
            </div>
            
            <div class="form-group" style="margin-bottom: 20px;">
                <label class="form-label" style="display: block; margin-bottom: 8px; color: #c9d1d9; font-weight: 500;">Телефон</label>
                <input type="tel" id="editPhone" class="form-control" value="${user.phone || ''}" style="width: 100%; padding: 12px 15px; background: #0d1117; border: 1px solid #30363d; color: #c9d1d9; border-radius: 6px; font-size: 14px;">
            </div>
            
            <div class="form-group" style="margin-bottom: 20px;">
                <label class="form-label" style="display: block; margin-bottom: 8px; color: #c9d1d9; font-weight: 500;">Роль *</label>
                <select id="editRole" class="form-control" required style="width: 100%; padding: 12px 15px; background: #0d1117; border: 1px solid #30363d; color: #c9d1d9; border-radius: 6px; font-size: 14px;">
                    <option value="customer" ${user.role === 'customer' ? 'selected' : ''}>Клиент</option>
                    <option value="administrator" ${user.role === 'administrator' ? 'selected' : ''}>Администратор</option>
                    <option value="manager" ${user.role === 'manager' ? 'selected' : ''}>Менеджер</option>
                    <option value="director" ${user.role === 'director' ? 'selected' : ''}>Директор</option>
                    <option value="superadmin" ${user.role === 'superadmin' ? 'selected' : ''}>Суперадмин</option>
                </select>
            </div>
            
            <div class="form-group" style="margin-bottom: 20px;">
                <label class="form-label" style="display: block; margin-bottom: 8px; color: #c9d1d9; font-weight: 500;">Статус *</label>
                <select id="editStatus" class="form-control" required style="width: 100%; padding: 12px 15px; background: #0d1117; border: 1px solid #30363d; color: #c9d1d9; border-radius: 6px; font-size: 14px;">
                    <option value="active" ${user.status === 'active' ? 'selected' : ''}>Активен</option>
                    <option value="blocked" ${user.status === 'blocked' ? 'selected' : ''}>Заблокирован</option>
                    <option value="pending" ${user.status === 'pending' ? 'selected' : ''}>Ожидание</option>
                    <option value="inactive" ${user.status === 'inactive' ? 'selected' : ''}>Неактивен</option>
                </select>
            </div>
        </form>
    `;
    
    openModal('✏️ Редактирование пользователя', modalContent, async function editUserHandler() {
        const form = document.getElementById('editUserForm');
        if (!form.checkValidity()) {
            showNotification('⚠ Заполните все обязательные поля', 'error');
            return;
        }
        
        const updates = {
            username: document.getElementById('editUsername').value,
            full_name: document.getElementById('editFullName').value,
            email: document.getElementById('editEmail').value,
            phone: document.getElementById('editPhone').value || null,
            role: document.getElementById('editRole').value,
            status: document.getElementById('editStatus').value
        };
        
        try {
            const token = localStorage.getItem('token');
            const response = await fetch(`/api/users/${userId}`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(updates)
            });
            
            const result = await response.json();
            
            if (response.ok && result.success) {
                showNotification('✅ Изменения сохранены!', 'success');
                await loadAllUsers();
            } else {
                showNotification('⚠ Ошибка сохранения изменений: ' + (result.error || 'Неизвестная ошибка'), 'error');
            }
        } catch (error) {
            console.error('Ошибка редактирования пользователя:', error);
            showNotification('⚠ Ошибка редактирования пользователя', 'error');
        }
    });
}

/**
 * Изменяет статус пользователя
 */
async function toggleUserStatus(userId, currentStatus) {
    const newStatus = currentStatus === 'active' ? 'blocked' : 'active';
    const action = newStatus === 'blocked' ? 'заблокировать' : 'разблокировать';
    const user = allUsers.find(u => u.id === userId);
    
    const modalContent = `
        <div class="confirmation-text" style="color: #c9d1d9; margin-bottom: 30px; font-size: 16px; line-height: 1.5; text-align: center;">
            Вы уверены, что хотите ${action} пользователя <strong>${user.full_name || user.username}</strong>?
        </div>
    `;
    
    openModal('Подтверждение', modalContent, async function toggleStatusHandler() {
        try {
            const token = localStorage.getItem('token');
            const response = await fetch(`/api/users/${userId}/status`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ status: newStatus })
            });
            
            const result = await response.json();
            
            if (response.ok && result.success) {
                showNotification(`✅ Пользователь успешно ${action}ен!`, 'success');
                await loadAllUsers();
            } else {
                showNotification('⚠ Ошибка изменения статуса: ' + (result.error || 'Неизвестная ошибка'), 'error');
            }
        } catch (error) {
            console.error('Ошибка изменения статуса:', error);
            showNotification('⚠ Ошибка изменения статуса', 'error');
        }
    });
}

/**
 * Удаляет пользователя
 */
async function deleteSuperUser(userId) {
    const user = allUsers.find(u => u.id === userId);
    if (!user) return;
    
    const modalContent = `
        <div class="confirmation-text" style="color: #c9d1d9; margin-bottom: 30px; font-size: 16px; line-height: 1.5; text-align: center;">
            Вы уверены, что хотите удалить пользователя <strong>${user.full_name || user.username}</strong>?<br><br>
            <strong style="color: #f85149;">Это действие необратимо!</strong>
        </div>
    `;
    
    openModal('Подтверждение удаления', modalContent, async function deleteUserHandler() {
        try {
            const token = localStorage.getItem('token');
            const response = await fetch(`/api/users/${userId}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            
            const result = await response.json();
            
            if (response.ok && result.success) {
                showNotification('✅ Пользователь успешно удален!', 'success');
                await loadAllUsers();
            } else {
                showNotification('⚠ Ошибка удаления пользователя: ' + (result.error || 'Неизвестная ошибка'), 'error');
            }
        } catch (error) {
            console.error('Ошибка удаления пользователя:', error);
            showNotification('⚠ Ошибка удаления пользователя', 'error');
        }
    });
}

/**
 * Меняет пароль пользователя
 */
async function changeUserPassword(userId) {
    const user = allUsers.find(u => u.id === userId);
    if (!user) return;
    
    const modalContent = `
        <form id="changePasswordForm">
            <div class="form-group" style="margin-bottom: 20px;">
                <label class="form-label" style="display: block; margin-bottom: 8px; color: #c9d1d9; font-weight: 500;">Новый пароль *</label>
                <input type="password" id="newUserPassword" class="form-control" required style="width: 100%; padding: 12px 15px; background: #0d1117; border: 1px solid #30363d; color: #c9d1d9; border-radius: 6px; font-size: 14px;">
            </div>
            
            <div class="form-group" style="margin-bottom: 20px;">
                <label class="form-label" style="display: block; margin-bottom: 8px; color: #c9d1d9; font-weight: 500;">Подтверждение пароля *</label>
                <input type="password" id="confirmUserPassword" class="form-control" required style="width: 100%; padding: 12px 15px; background: #0d1117; border: 1px solid #30363d; color: #c9d1d9; border-radius: 6px; font-size: 14px;">
            </div>
            
            <div style="background: linear-gradient(135deg, #161b22, #0d1117); padding: 15px; border-radius: 6px; margin-top: 20px;">
                <div style="color: #f0f6fc; font-weight: bold; margin-bottom: 10px;">Требования к паролю:</div>
                <div style="font-size: 12px; color: #8b949e; line-height: 1.5;">
                    • Минимум 6 символов<br>
                    • Заглавные и строчные буквы<br>
                    • Цифры<br>
                    • Специальные символы (по желанию)
                </div>
            </div>
        </form>
    `;
    
    openModal('🔑 Смена пароля', modalContent, async function changePasswordHandler() {
        const newPassword = document.getElementById('newUserPassword').value;
        const confirmPassword = document.getElementById('confirmUserPassword').value;
        
        if (!newPassword || !confirmPassword) {
            showNotification('⚠ Заполните все поля пароля', 'error');
            return;
        }
        
        if (newPassword !== confirmPassword) {
            showNotification('⚠ Пароли не совпадают', 'error');
            return;
        }
        
        if (newPassword.length < 6) {
            showNotification('⚠ Пароль должен содержать минимум 6 символов', 'error');
            return;
        }
        
        try {
            const token = localStorage.getItem('token');
            const response = await fetch(`/api/user/profile`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    current_password: 'superadmin123', // временное решение
                    new_password: newPassword
                })
            });
            
            const result = await response.json();
            
            if (response.ok && result.success) {
                showNotification('✅ Пароль успешно изменен!', 'success');
            } else {
                showNotification('⚠ Ошибка изменения пароля: ' + (result.error || 'Неизвестная ошибка'), 'error');
            }
        } catch (error) {
            console.error('Ошибка изменения пароля:', error);
            showNotification('⚠ Ошибка изменения пароля', 'error');
        }
    });
}

/**
 * Дебаунс для поиска
 */
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

/**
 * Показывает уведомление
 */
function showNotification(message, type = 'success') {
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 20px;
        background: ${type === 'success' ? '#2ea043' : '#f85149'};
        color: white;
        border-radius: 8px;
        z-index: 10000;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        animation: slideIn 0.3s ease;
    `;
    
    notification.textContent = message;
    document.body.appendChild(notification);
    
    // Добавляем стили для анимации
    const style = document.createElement('style');
    style.textContent = `
        @keyframes slideIn {
            from {
                transform: translateX(100%);
                opacity: 0;
            }
            to {
                transform: translateX(0);
                opacity: 1;
            }
        }
        @keyframes slideOut {
            from {
                transform: translateX(0);
                opacity: 1;
            }
            to {
                transform: translateX(100%);
                opacity: 0;
            }
        }
    `;
    document.head.appendChild(style);
    
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

/**
 * Выход из системы
 */
function logout() {
    if (confirm('Вы уверены, что хотите выйти?')) {
        localStorage.removeItem('token');
        window.location.href = 'login.html';
    }
}

/**
 * Переключение вкладок
 */
function switchTab(tabName) {
    // Скрыть все вкладки
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.remove('active');
    });
    
    // Убрать active у всех кнопок
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    
    // Показать выбранную вкладку
    document.getElementById(`${tabName}Tab`).classList.add('active');
    
    // Активировать кнопку
    event.target.classList.add('active');
}

// Экспорт функций в глобальную область видимости
window.createNewUser = createNewUser;
window.editSuperUser = editSuperUser;
window.toggleUserStatus = toggleUserStatus;
window.deleteSuperUser = deleteSuperUser;
window.changeUserPassword = changeUserPassword;
window.logout = logout;
window.switchTab = switchTab;