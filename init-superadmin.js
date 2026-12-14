[file name]: init-superadmin.js
[file content begin]
// Файл для инициализации суперадминистратора
// Добавьте эти строки в конец файла server.js

/**
 * Создание суперадминистратора при инициализации базы данных
 */
async function createSuperAdmin() {
    const superAdmin = {
        username: 'superadmin',
        password: 'SuperAdmin123!',
        full_name: 'Супер Администратор',
        email: 'superadmin@restaurant.com',
        role: 'superadmin'
    };

    // Проверяем, существует ли суперадмин
    db.get('SELECT * FROM users WHERE username = ?', [superAdmin.username], async (err, row) => {
        if (err) {
            console.error('❌ Ошибка проверки суперадмина:', err);
            return;
        }
        
        if (!row) {
            try {
                const password_hash = await bcrypt.hash(superAdmin.password, 10);
                
                db.run(`INSERT INTO users (username, password_hash, full_name, email, role, is_active, created_at) 
                        VALUES (?, ?, ?, ?, ?, 1, CURRENT_TIMESTAMP)`,
                    [superAdmin.username, password_hash, superAdmin.full_name, superAdmin.email, superAdmin.role],
                    function(err) {
                        if (err) {
                            console.error('❌ Ошибка создания суперадмина:', err);
                        } else {
                            console.log('✅ Суперадминистратор создан успешно');
                            console.log('🔑 Логин: superadmin');
                            console.log('🔑 Пароль: SuperAdmin123!');
                        }
                    }
                );
            } catch (error) {
                console.error('❌ Ошибка хеширования пароля суперадмина:', error);
            }
        } else {
            console.log('✅ Суперадминистратор уже существует');
        }
    });
}

// Вызываем функцию создания суперадмина при инициализации
createSuperAdmin();
[file content end]