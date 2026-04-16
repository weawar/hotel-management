const AuthModule = (function() {
    // Приватные переменные
    let currentUser = null;
    let authToken = null;
    const API_URL = 'http://localhost:3000/api';
    
    // Роли и их права доступа
    const PERMISSIONS = {
        admin: [
            'view_rooms', 'edit_rooms', 'delete_rooms', 'add_rooms',
            'view_bookings', 'create_bookings', 'cancel_bookings',
            'view_stats', 'view_finances', 'manage_users',
            'export_data', 'view_reports'
        ],
        manager: [
            'view_rooms', 'edit_rooms', 'add_rooms',
            'view_bookings', 'create_bookings', 'cancel_bookings',
            'view_stats', 'view_reports'
        ],
        receptionist: [
            'view_rooms',
            'view_bookings', 'create_bookings',
            'view_stats'
        ],
        housekeeping: [
            'view_rooms', 'edit_rooms' // Только изменение статуса уборки
        ]
    };

    // Приватные методы
    function generateToken() {
        return Math.random().toString(36).substring(2) + 
               Date.now().toString(36);
    }

    function validatePassword(password) {
        const minLength = 6;
        const hasUpperCase = /[A-Z]/.test(password);
        const hasLowerCase = /[a-z]/.test(password);
        const hasNumbers = /\d/.test(password);
        
        return {
            isValid: password.length >= minLength && 
                     hasUpperCase && 
                     hasLowerCase && 
                     hasNumbers,
            errors: [
                password.length < minLength ? `Минимальная длина ${minLength} символов` : null,
                !hasUpperCase ? 'Должна быть хотя бы одна заглавная буква' : null,
                !hasLowerCase ? 'Должна быть хотя бы одна строчная буква' : null,
                !hasNumbers ? 'Должна быть хотя бы одна цифра' : null
            ].filter(Boolean)
        };
    }

    // Шифрование данных (простое, для демонстрации)
    function encryptData(data) {
        // В реальном приложении использовать crypto.subtle
        return btoa(JSON.stringify(data));
    }

    function decryptData(encryptedData) {
        try {
            return JSON.parse(atob(encryptedData));
        } catch {
            return null;
        }
    }

    // Публичные методы
    return {
        // Вход в систему
        async login(username, password) {
            try {
                const response = await fetch(`${API_URL}/login`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username, password })
                });
                
                if (response.ok) {
                    const data = await response.json();
                    currentUser = {
                        username,
                        role: data.role,
                        loginTime: new Date().toISOString()
                    };
                    authToken = generateToken();
                    
                    // Сохраняем сессию в localStorage
                    this.saveSession();
                    
                    return {
                        success: true,
                        user: currentUser
                    };
                } else {
                    return {
                        success: false,
                        error: 'Неверный логин или пароль'
                    };
                }
            } catch (error) {
                console.error('Ошибка входа:', error);
                return {
                    success: false,
                    error: 'Ошибка подключения к серверу'
                };
            }
        },

        // Выход из системы
        logout() {
            currentUser = null;
            authToken = null;
            localStorage.removeItem('hotel_session');
            
            return {
                success: true,
                message: 'Выход выполнен успешно'
            };
        },

        // Сохранение сессии
        saveSession() {
            if (currentUser) {
                const sessionData = {
                    user: currentUser,
                    token: authToken,
                    timestamp: new Date().toISOString()
                };
                localStorage.setItem('hotel_session', encryptData(sessionData));
            }
        },

        // Восстановление сессии
        restoreSession() {
            const encrypted = localStorage.getItem('hotel_session');
            if (encrypted) {
                const sessionData = decryptData(encrypted);
                if (sessionData) {
                    // Проверка срока сессии (24 часа)
                    const sessionTime = new Date(sessionData.timestamp);
                    const now = new Date();
                    const hoursDiff = (now - sessionTime) / (1000 * 60 * 60);
                    
                    if (hoursDiff < 24) {
                        currentUser = sessionData.user;
                        authToken = sessionData.token;
                        return true;
                    } else {
                        this.logout();
                    }
                }
            }
            return false;
        },

        // Проверка аутентификации
        isAuthenticated() {
            return currentUser !== null && authToken !== null;
        },

        // Получить текущего пользователя
        getCurrentUser() {
            return currentUser;
        },

        // Проверка прав доступа
        hasPermission(permission) {
            if (!this.isAuthenticated()) return false;
            
            const userPermissions = PERMISSIONS[currentUser.role] || [];
            return userPermissions.includes(permission);
        },

        // Проверка роли
        hasRole(role) {
            return this.isAuthenticated() && currentUser.role === role;
        },

        // Получить список доступных действий
        getAvailableActions() {
            if (!this.isAuthenticated()) return [];
            return PERMISSIONS[currentUser.role] || [];
        },

        // Валидация пароля при создании пользователя
        validateNewPassword(password) {
            return validatePassword(password);
        },

        // Логирование действий пользователя
        logAction(action, details = {}) {
            if (!this.isAuthenticated()) return;
            
            const logEntry = {
                user: currentUser.username,
                role: currentUser.role,
                action,
                details,
                timestamp: new Date().toISOString(),
                ip: 'client-side' // В реальном приложении получать с сервера
            };
            
            // Сохраняем в localStorage для демонстрации
            const logs = JSON.parse(localStorage.getItem('action_logs') || '[]');
            logs.push(logEntry);
            
            // Храним только последние 100 записей
            if (logs.length > 100) {
                logs.shift();
            }
            
            localStorage.setItem('action_logs', JSON.stringify(logs));
            
            console.log('Action logged:', logEntry);
        },

        // Получить логи действий
        getActionLogs(limit = 50) {
            const logs = JSON.parse(localStorage.getItem('action_logs') || '[]');
            return logs.slice(-limit);
        },

        // Очистка логов
        clearLogs() {
            if (this.hasPermission('manage_users')) {
                localStorage.removeItem('action_logs');
                return true;
            }
            return false;
        },

        // Защита от XSS (санитизация ввода)
        sanitizeInput(input) {
            if (typeof input !== 'string') return input;
            
            return input
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#x27;')
                .replace(/\//g, '&#x2F;');
        },

        // Защита данных гостя (маскирование)
        maskPersonalData(data, type) {
            switch(type) {
                case 'phone':
                    // +7 (XXX) XXX-XX-XX
                    return data.replace(/(\+\d{1})\s(\(\d{3}\))\s(\d{3})-(\d{2})-(\d{2})/, 
                                      '+7 (***) ***-$4-$5');
                case 'email':
                    // user***@domain.com
                    const [name, domain] = data.split('@');
                    return name.substring(0, 2) + '***@' + domain;
                case 'passport':
                    // **** ******
                    return '**** ******';
                default:
                    return '***';
            }
        },

        // Проверка срока действия сессии
        checkSession() {
            if (!this.isAuthenticated()) return false;
            
            const sessionStart = new Date(currentUser.loginTime);
            const now = new Date();
            const hoursDiff = (now - sessionStart) / (1000 * 60 * 60);
            
            if (hoursDiff > 8) {
                this.logout();
                return false;
            }
            
            return true;
        },

        // Обновление сессии
        refreshSession() {
            if (this.isAuthenticated()) {
                currentUser.loginTime = new Date().toISOString();
                this.saveSession();
                return true;
            }
            return false;
        }
    };
})();

// Экспорт для использования в других модулях
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AuthModule;
}