// ====================
// АУТЕНТИФИКАЦИЯ И АВТОРИЗАЦИЯ
// ====================

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', function() {
    console.log('🔐 Система аутентификации инициализирована');
    
    // Проверяем, если пользователь уже авторизован
    checkAutoRedirect();
    
    // Настраиваем форму входа
    setupLoginForm();
});

/**
 * Проверяет и перенаправляет авторизованного пользователя
 */
function checkAutoRedirect() {
    const user = getUserSession();
    
    if (user) {
        console.log('👤 Пользователь уже авторизован:', user.username);
        
        // Проверяем текущую страницу
        const currentPage = window.location.pathname.split('/').pop();
        
        if (currentPage === 'login.html' || currentPage === 'register.html') {
            // Если на странице входа/регистрации - перенаправляем
            redirectByRole(user.role);
        } else if (currentPage === 'index.html' && user.role !== 'customer') {
            // Если на главной странице и не клиент - перенаправляем в админку
            window.location.href = 'admin-panel.html';
        }
    }
}

/**
 * Настраивает форму входа
 */
function setupLoginForm() {
    const loginForm = document.getElementById('loginForm');
    
    if (loginForm) {
        console.log('📝 Настройка формы входа');
        
        loginForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const username = document.getElementById('username').value.trim();
            const password = document.getElementById('password').value;
            
            // Валидация
            if (!username || !password) {
                showNotification('Пожалуйста, заполните все поля', 'error');
                return;
            }
            
            // Показываем индикатор загрузки
            const submitBtn = loginForm.querySelector('button[type="submit"]');
            const originalText = submitBtn.textContent;
            submitBtn.textContent = 'Вход...';
            submitBtn.disabled = true;
            
            try {
                // Выполняем аутентификацию
                const user = await authenticateUser(username, password);
                
                if (user) {
                    showNotification('✅ Вход выполнен успешно!', 'success');
                    
                    // Сохраняем сессию и перенаправляем
                    saveUserSession(user);
                    setTimeout(() => redirectByRole(user.role), 1000);
                } else {
                    showNotification('❌ Неверное имя пользователя или пароль', 'error');
                    submitBtn.textContent = originalText;
                    submitBtn.disabled = false;
                }
            } catch (error) {
                console.error('Ошибка аутентификации:', error);
                showNotification('⚠ Ошибка соединения с сервером', 'error');
                submitBtn.textContent = originalText;
                submitBtn.disabled = false;
            }
        });
        
        // Добавляем обработчик для клавиши Enter
        loginForm.querySelectorAll('input').forEach(input => {
            input.addEventListener('keypress', function(e) {
                if (e.key === 'Enter') {
                    loginForm.dispatchEvent(new Event('submit'));
                }
            });
        });
    }
}

/**
 * Аутентификация пользователя
 */
async function authenticateUser(username, password) {
    console.log('🔐 Попытка аутентификации для пользователя:', username);
    
    try {
        const response = await apiPost('/login', { username, password });
        
        if (response && response.id) {
            console.log('✅ Аутентификация успешна:', response.username);
            return response;
        }
        
        return null;
    } catch (error) {
        console.error('❌ Ошибка аутентификации:', error);
        throw error;
    }
}

/**
 * Регистрация нового пользователя
 */
async function registerUser(userData) {
    console.log('📝 Регистрация нового пользователя:', userData.username);
    
    try {
        const response = await apiPost('/register', userData);
        
        if (response && response.success) {
            console.log('✅ Регистрация успешна, ID:', response.userId);
            return response;
        }
        
        return null;
    } catch (error) {
        console.error('❌ Ошибка регистрации:', error);
        throw error;
    }
}

/**
 * Перенаправление по роли
 */
function redirectByRole(role) {
    console.log('🔄 Перенаправление по роли:', role);
    
    switch(role.toLowerCase()) {
        case 'customer':
            window.location.href = 'user-panel.html';
            break;
        case 'director':
        case 'manager':
        case 'administrator':
            window.location.href = 'admin-panel.html';
            break;
        default:
            console.warn('⚠ Неизвестная роль:', role);
            window.location.href = 'index.html';
    }
}

/**
 * Выход из системы
 */
function logout() {
    console.log('🚪 Выход из системы');
    
    // Показываем подтверждение
    openModal(
        'Подтверждение выхода',
        'Вы уверены, что хотите выйти из системы?',
        () => {
            clearSession();
            showNotification('✅ Выход выполнен успешно', 'success');
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 1000);
        }
    );
}

/**
 * Проверяет доступ к странице
 */
function checkPageAccess(allowedRoles = []) {
    const user = getUserSession();
    
    if (!user) {
        // Не авторизован
        clearSession();
        return false;
    }
    
    if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
        // Нет доступа
        showNotification('⚠ У вас нет доступа к этой странице', 'error');
        setTimeout(() => {
            redirectByRole(user.role);
        }, 2000);
        return false;
    }
    
    return true;
}

/**
 * Получает информацию о текущем пользователе
 */
async function getCurrentUserInfo() {
    const user = getUserSession();
    
    if (!user) return null;
    
    try {
        // Можно добавить запрос для получения дополнительной информации
        return user;
    } catch (error) {
        console.error('Ошибка получения информации о пользователе:', error);
        return user;
    }
}

/**
 * Обновляет данные пользователя
 */
async function updateUserProfile(userId, updates) {
    try {
        const response = await apiPut(`/users/${userId}`, updates);
        
        if (response && response.success) {
            // Обновляем данные в localStorage
            const currentUser = getUserSession();
            if (currentUser && currentUser.id === userId) {
                const updatedUser = { ...currentUser, ...updates };
                saveUserSession(updatedUser);
            }
            
            return response;
        }
        
        return null;
    } catch (error) {
        console.error('Ошибка обновления профиля:', error);
        throw error;
    }
}

/**
 * Смена пароля
 */
async function changePassword(userId, currentPassword, newPassword) {
    try {
        const response = await apiPost(`/users/${userId}/change-password`, {
            currentPassword,
            newPassword
        });
        
        return response;
    } catch (error) {
        console.error('Ошибка смены пароля:', error);
        throw error;
    }
}

/**
 * Проверяет сессию и обновляет таймер
 */
function checkAndRefreshSession() {
    const user = getUserSession();
    
    if (user) {
        // Обновляем время последней активности
        localStorage.setItem('lastActivity', new Date().toISOString());
    }
}

// Настраиваем автоматическую проверку сессии
setInterval(checkAndRefreshSession, 60000); // Каждую минуту

// Экспорт функций
window.auth = {
    authenticateUser,
    registerUser,
    redirectByRole,
    logout,
    checkPageAccess,
    getCurrentUserInfo,
    updateUserProfile,
    changePassword
};