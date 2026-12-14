// ====================
// УТИЛИТЫ ДЛЯ СИСТЕМЫ
// ====================

// Базовый URL API
const API_BASE_URL = 'http://localhost:3000/api';

// ====================
// РАБОТА С СЕССИЕЙ
// ====================

/**
 * Сохраняет данные пользователя в localStorage
 */
function saveUserSession(userData) {
    try {
        localStorage.setItem('currentUser', JSON.stringify(userData));
        localStorage.setItem('lastLogin', new Date().toISOString());
        console.log('✅ Сессия сохранена:', userData.username);
        return true;
    } catch (error) {
        console.error('❌ Ошибка сохранения сессии:', error);
        return false;
    }
}

/**
 * Получает данные пользователя из localStorage
 */
function getUserSession() {
    try {
        const userData = localStorage.getItem('currentUser');
        if (!userData) return null;
        
        const user = JSON.parse(userData);
        
        // Проверяем, не истекла ли сессия (24 часа)
        const lastLogin = localStorage.getItem('lastLogin');
        if (lastLogin) {
            const hoursDiff = (new Date() - new Date(lastLogin)) / (1000 * 60 * 60);
            if (hoursDiff > 24) {
                clearSession();
                return null;
            }
        }
        
        return user;
    } catch (error) {
        console.error('❌ Ошибка чтения сессии:', error);
        return null;
    }
}

/**
 * Очищает сессию пользователя
 */
function clearSession() {
    try {
        localStorage.removeItem('currentUser');
        localStorage.removeItem('lastLogin');
        console.log('✅ Сессия очищена');
        return true;
    } catch (error) {
        console.error('❌ Ошибка очистки сессии:', error);
        return false;
    }
}

/**
 * Проверяет авторизацию пользователя
 */
function checkAuth() {
    const user = getUserSession();
    if (!user) {
        return false;
    }
    return true;
}

// ====================
// ВАЛИДАЦИЯ
// ====================

/**
 * Валидация email
 */
function isValidEmail(email) {
    if (!email) return false;
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
}

/**
 * Валидация телефона
 */
function isValidPhone(phone) {
    if (!phone) return false;
    const cleaned = phone.replace(/[^\d+]/g, '');
    return cleaned.startsWith('+7') && cleaned.length === 12;
}

/**
 * Валидация пароля
 */
function validatePassword(password) {
    const errors = [];
    const warnings = [];
    
    if (!password) {
        errors.push('Пароль обязателен');
        return { isValid: false, errors, warnings, score: 0 };
    }
    
    if (password.length < 8) {
        errors.push('Минимум 8 символов');
    }
    
    if (!/[A-Z]/.test(password)) {
        errors.push('Хотя бы одна заглавная буква');
    }
    
    if (!/[a-z]/.test(password)) {
        errors.push('Хотя бы одна строчная буква');
    }
    
    if (!/\d/.test(password)) {
        errors.push('Хотя бы одна цифра');
    }
    
    if (!/[@$!%*?&]/.test(password)) {
        warnings.push('Добавьте специальный символ (@$!%*?&) для усиления безопасности');
    }
    
    const score = calculatePasswordStrength(password);
    
    return {
        isValid: errors.length === 0,
        errors,
        warnings,
        score,
        strength: getPasswordStrengthText(score)
    };
}

/**
 * Расчет силы пароля (0-100)
 */
function calculatePasswordStrength(password) {
    if (!password) return 0;
    
    let score = 0;
    
    // Длина пароля
    if (password.length >= 8) score += 25;
    if (password.length >= 12) score += 15;
    if (password.length >= 16) score += 10;
    
    // Разнообразие символов
    if (/[a-z]/.test(password)) score += 10;
    if (/[A-Z]/.test(password)) score += 10;
    if (/\d/.test(password)) score += 10;
    if (/[@$!%*?&]/.test(password)) score += 15;
    
    // Бонус за разнообразие
    const charTypes = [
        /[a-z]/.test(password),
        /[A-Z]/.test(password),
        /\d/.test(password),
        /[@$!%*?&]/.test(password)
    ].filter(Boolean).length;
    
    score += charTypes * 5;
    
    // Штраф за последовательности
    if (/(.)\1{2,}/.test(password)) score -= 10;
    if (/123|234|345|456|567|678|789/.test(password)) score -= 15;
    if (/qwe|wer|ert|rty|tyu|yui|uio|iop/.test(password)) score -= 10;
    
    // Штраф за общие пароли
    const commonPasswords = ['password', '123456', 'qwerty', 'admin', 'letmein', 'welcome'];
    if (commonPasswords.includes(password.toLowerCase())) {
        score = Math.max(0, score - 30);
    }
    
    return Math.max(0, Math.min(100, score));
}

/**
 * Получение текстового описания силы пароля
 */
function getPasswordStrengthText(score) {
    if (score >= 80) return 'Очень сильный';
    if (score >= 60) return 'Сильный';
    if (score >= 40) return 'Средний';
    if (score >= 20) return 'Слабый';
    return 'Очень слабый';
}

/**
 * Создание безопасного пароля
 */
function generateSecurePassword(length = 12) {
    const uppercase = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lowercase = 'abcdefghijkmnpqrstuvwxyz';
    const numbers = '23456789';
    const symbols = '@$!%*?&';
    
    const allChars = uppercase + lowercase + numbers + symbols;
    
    // Гарантируем наличие хотя бы одного символа каждого типа
    let password = [
        uppercase[Math.floor(Math.random() * uppercase.length)],
        lowercase[Math.floor(Math.random() * lowercase.length)],
        numbers[Math.floor(Math.random() * numbers.length)],
        symbols[Math.floor(Math.random() * symbols.length)]
    ];
    
    // Дополняем случайными символами
    for (let i = 4; i < length; i++) {
        password.push(allChars[Math.floor(Math.random() * allChars.length)]);
    }
    
    // Перемешиваем
    for (let i = password.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [password[i], password[j]] = [password[j], password[i]];
    }
    
    return password.join('');
}

// ====================
// РАБОТА С API
// ====================

/**
 * Универсальная функция для отправки запросов к API
 */
async function apiRequest(endpoint, options = {}) {
    const url = `${API_BASE_URL}${endpoint}`;
    
    const defaultOptions = {
        headers: {
            'Content-Type': 'application/json',
        },
        credentials: 'include'
    };
    
    try {
        const response = await fetch(url, { ...defaultOptions, ...options });
        
        // Проверяем статус ответа
        if (response.status === 401) {
            // Не авторизован
            showNotification('Сессия истекла. Пожалуйста, войдите снова.', 'error');
            clearSession();
            return null;
        }
        
        if (response.status === 403) {
            // Доступ запрещен
            showNotification('Доступ запрещен', 'error');
            return null;
        }
        
        if (!response.ok) {
            const error = await response.json().catch(() => ({ error: 'Ошибка сервера' }));
            throw new Error(error.error || `Ошибка HTTP: ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error(`❌ Ошибка запроса ${endpoint}:`, error);
        
        if (error.message.includes('Failed to fetch')) {
            showNotification('Ошибка соединения с сервером', 'error');
        } else {
            showNotification(error.message, 'error');
        }
        
        return null;
    }
}

/**
 * GET запрос
 */
async function apiGet(endpoint) {
    return await apiRequest(endpoint, { method: 'GET' });
}

/**
 * POST запрос
 */
async function apiPost(endpoint, data) {
    return await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify(data)
    });
}

/**
 * PUT запрос
 */
async function apiPut(endpoint, data) {
    return await apiRequest(endpoint, {
        method: 'PUT',
        body: JSON.stringify(data)
    });
}

/**
 * DELETE запрос
 */
async function apiDelete(endpoint) {
    return await apiRequest(endpoint, { method: 'DELETE' });
}

// ====================
// УВЕДОМЛЕНИЯ
// ====================

/**
 * Показывает уведомление
 */
function showNotification(message, type = 'info', duration = 3000) {
    // Удаляем старые уведомления
    const oldNotifications = document.querySelectorAll('.notification');
    oldNotifications.forEach(notification => {
        notification.remove();
    });
    
    // Создаем новое уведомление
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = `
        <div class="notification-content">${message}</div>
        <button class="notification-close" onclick="this.parentElement.remove()">×</button>
    `;
    
    // Добавляем стили, если их нет
    if (!document.querySelector('#notification-styles')) {
        const style = document.createElement('style');
        style.id = 'notification-styles';
        style.textContent = `
            .notification {
                position: fixed;
                top: 20px;
                right: 20px;
                padding: 15px 20px;
                background: white;
                border-radius: 8px;
                box-shadow: 0 5px 15px rgba(0,0,0,0.2);
                z-index: 10000;
                min-width: 300px;
                max-width: 400px;
                animation: slideIn 0.3s ease;
                border-left: 5px solid;
            }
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
            .notification.success {
                border-left-color: #2ecc71;
                background: #d4edda;
                color: #155724;
            }
            .notification.error {
                border-left-color: #e74c3c;
                background: #f8d7da;
                color: #721c24;
            }
            .notification.warning {
                border-left-color: #f39c12;
                background: #fff3cd;
                color: #856404;
            }
            .notification.info {
                border-left-color: #3498db;
                background: #d1ecf1;
                color: #0c5460;
            }
            .notification-close {
                position: absolute;
                top: 5px;
                right: 5px;
                background: none;
                border: none;
                font-size: 20px;
                cursor: pointer;
                color: inherit;
                opacity: 0.7;
            }
            .notification-close:hover {
                opacity: 1;
            }
        `;
        document.head.appendChild(style);
    }
    
    document.body.appendChild(notification);
    
    // Автоматическое удаление
    if (duration > 0) {
        setTimeout(() => {
            if (notification.parentElement) {
                notification.remove();
            }
        }, duration);
    }
    
    return notification;
}

// ====================
// ФОРМАТИРОВАНИЕ
// ====================

/**
 * Форматирует дату в читаемый вид
 */
function formatDate(date, includeTime = false) {
    if (!date) return '';
    
    const d = new Date(date);
    if (isNaN(d.getTime())) return '';
    
    const options = { 
        day: '2-digit', 
        month: '2-digit', 
        year: 'numeric' 
    };
    
    if (includeTime) {
        options.hour = '2-digit';
        options.minute = '2-digit';
    }
    
    return d.toLocaleString('ru-RU', options);
}

/**
 * Форматирует цену
 */
function formatPrice(amount) {
    if (amount === undefined || amount === null || isNaN(amount)) return '0 ₽';
    
    return new Intl.NumberFormat('ru-RU', {
        style: 'currency',
        currency: 'RUB',
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    }).format(amount);
}

/**
 * Форматирует время из минут
 */
function formatTime(minutes) {
    if (!minutes || isNaN(minutes)) return '0 мин';
    
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    
    if (hours > 0) {
        return `${hours} ч ${mins} мин`;
    }
    return `${mins} мин`;
}

// ====================
// МОДАЛЬНЫЕ ОКНА
// ====================

/**
 * Открывает модальное окно
 */
function openModal(title, content, onConfirm = null) {
    // Создаем модальное окно, если его нет
    if (!document.getElementById('modal')) {
        const modalHTML = `
            <div id="modal" class="modal" style="display: none; position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); z-index: 10000; align-items: center; justify-content: center;">
                <div id="modalContent" style="background: white; padding: 30px; border-radius: 10px; max-width: 500px; width: 90%;">
                    <h3 id="modalTitle" style="margin-bottom: 20px;"></h3>
                    <div id="modalBody"></div>
                    <div id="modalFooter" style="margin-top: 20px; text-align: right;">
                        <button onclick="closeModal()" style="padding: 10px 20px; background: #95a5a6; color: white; border: none; border-radius: 5px; cursor: pointer;">Закрыть</button>
                    </div>
                </div>
            </div>
        `;
        document.body.insertAdjacentHTML('beforeend', modalHTML);
    }
    
    const modal = document.getElementById('modal');
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').innerHTML = content;
    
    modal.style.display = 'flex';
}

/**
 * Закрывает модальное окно
 */
function closeModal() {
    const modal = document.getElementById('modal');
    if (modal) {
        modal.style.display = 'none';
    }
}

// ====================
// ЗАГРУЗКА ДАННЫХ
// ====================

/**
 * Показывает индикатор загрузки
 */
function showLoader(element = document.body) {
    // Удаляем старый лоадер
    hideLoader();
    
    const loader = document.createElement('div');
    loader.id = 'pageLoader';
    loader.innerHTML = `
        <div style="
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(255,255,255,0.8);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 9999;
        ">
            <div style="
                width: 50px;
                height: 50px;
                border: 5px solid #f3f3f3;
                border-top: 5px solid #3498db;
                border-radius: 50%;
                animation: spin 1s linear infinite;
            "></div>
        </div>
        <style>
            @keyframes spin {
                0% { transform: rotate(0deg); }
                100% { transform: rotate(360deg); }
            }
        </style>
    `;
    
    element.appendChild(loader);
}

/**
 * Скрывает индикатор загрузки
 */
function hideLoader() {
    const loader = document.getElementById('pageLoader');
    if (loader) {
        loader.remove();
    }
}

// ====================
// ОБРАБОТКА ОШИБОК
// ====================

/**
 * Обрабатывает ошибки API
 */
function handleApiError(error) {
    console.error('API Error:', error);
    
    if (error.message.includes('Network Error') || error.message.includes('Failed to fetch')) {
        showNotification('Ошибка сети. Проверьте подключение к интернету.', 'error');
    } else if (error.message.includes('401')) {
        showNotification('Сессия истекла. Пожалуйста, войдите снова.', 'error');
        clearSession();
    } else if (error.message.includes('403')) {
        showNotification('Доступ запрещен', 'error');
    } else if (error.message.includes('404')) {
        showNotification('Ресурс не найден', 'error');
    } else if (error.message.includes('500')) {
        showNotification('Ошибка сервера. Попробуйте позже.', 'error');
    } else {
        showNotification(error.message, 'error');
    }
}

// ====================
// УТИЛИТЫ ДЛЯ UI
// ====================

/**
 * Переключает видимость элемента
 */
function toggleElement(elementId) {
    const element = document.getElementById(elementId);
    if (element) {
        element.style.display = element.style.display === 'none' ? 'block' : 'none';
    }
}

/**
 * Устанавливает текст элемента
 */
function setText(elementId, text) {
    const element = document.getElementById(elementId);
    if (element) {
        element.textContent = text;
    }
}

/**
 * Устанавливает HTML элемента
 */
function setHTML(elementId, html) {
    const element = document.getElementById(elementId);
    if (element) {
        element.innerHTML = html;
    }
}

/**
 * Обновляет время на странице
 */
function updateDateTime() {
    const now = new Date();
    const options = { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    };
    
    return now.toLocaleDateString('ru-RU', options);
}

/**
 * Копирует текст в буфер обмена
 */
function copyToClipboard(text) {
    if (!navigator.clipboard) {
        // Fallback для старых браузеров
        const textArea = document.createElement('textarea');
        textArea.value = text;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
        showNotification('Скопировано в буфер обмена', 'success');
        return;
    }
    
    navigator.clipboard.writeText(text).then(() => {
        showNotification('Скопировано в буфер обмена', 'success');
    }).catch(err => {
        console.error('Ошибка копирования:', err);
        showNotification('Ошибка копирования', 'error');
    });
}

// ====================
// ИНИЦИАЛИЗАЦИЯ
// ====================

/**
 * Инициализация при загрузке страницы
 */
function initializePage() {
    // Обновляем время
    const dateTimeElements = document.querySelectorAll('.current-datetime');
    dateTimeElements.forEach(element => {
        element.textContent = updateDateTime();
    });
    
    // Автоматическое обновление времени каждую минуту
    setInterval(() => {
        dateTimeElements.forEach(element => {
            element.textContent = updateDateTime();
        });
    }, 60000);
    
    // Проверяем авторизацию
    const user = getUserSession();
    if (user) {
        console.log('👤 Пользователь авторизован:', user.username);
    }
}

// Автоматическая инициализация при загрузке DOM
document.addEventListener('DOMContentLoaded', initializePage);

// Экспорт функций для использования в других файлах
window.utils = {
    // Работа с сессией
    saveUserSession,
    getUserSession,
    clearSession,
    checkAuth,
    
    // Валидация
    isValidEmail,
    isValidPhone,
    validatePassword,
    calculatePasswordStrength,
    getPasswordStrengthText,
    generateSecurePassword,
    
    // API
    apiGet,
    apiPost,
    apiPut,
    apiDelete,
    
    // Уведомления
    showNotification,
    
    // Форматирование
    formatDate,
    formatPrice,
    formatTime,
    
    // Модальные окна
    openModal,
    closeModal,
    
    // Загрузка
    showLoader,
    hideLoader,
    
    // Обработка ошибок
    handleApiError,
    
    // UI утилиты
    toggleElement,
    setText,
    setHTML,
    updateDateTime,
    copyToClipboard
};