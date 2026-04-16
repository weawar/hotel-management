const RoomsModule = (function() {
    // Приватные переменные
    let rooms = [];
    const API_URL = 'http://localhost:3000/api';

    // Приватные методы
    function validateRoom(room) {
        const errors = [];
        
        if (!room.number || room.number.trim() === '') {
            errors.push('Номер комнаты обязателен');
        }
        
        if (!room.category) {
            errors.push('Категория обязательна');
        }
        
        if (!room.price || room.price <= 0) {
            errors.push('Цена должна быть больше 0');
        }
        
        if (!room.beds || room.beds <= 0) {
            errors.push('Количество мест должно быть больше 0');
        }
        
        return {
            isValid: errors.length === 0,
            errors
        };
    }

    // Публичные методы
    return {
        // Получить все номера
        async getAll() {
            try {
                const response = await fetch(`${API_URL}/rooms`);
                rooms = await response.json();
                return rooms;
            } catch (error) {
                console.error('Ошибка загрузки номеров:', error);
                throw error;
            }
        },

        // Получить номер по ID
        getById(id) {
            return rooms.find(room => room.id === id);
        },

        // Получить свободные номера
        getFreeRooms() {
            return rooms.filter(room => room.status === 'Свободен');
        },

        // Получить занятые номера
        getOccupiedRooms() {
            return rooms.filter(room => room.status === 'Занят');
        },

        // Добавить новый номер
        async add(roomData) {
            const validation = validateRoom(roomData);
            if (!validation.isValid) {
                throw new Error(validation.errors.join(', '));
            }

            try {
                const response = await fetch(`${API_URL}/rooms`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(roomData)
                });
                
                const newRoom = await response.json();
                rooms.push(newRoom);
                return newRoom;
            } catch (error) {
                console.error('Ошибка добавления номера:', error);
                throw error;
            }
        },

        // Обновить статус номера
        async updateStatus(id, status) {
            try {
                const response = await fetch(`${API_URL}/rooms/${id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ status })
                });
                
                const updatedRoom = await response.json();
                const index = rooms.findIndex(r => r.id === id);
                if (index !== -1) {
                    rooms[index] = updatedRoom;
                }
                return updatedRoom;
            } catch (error) {
                console.error('Ошибка обновления статуса:', error);
                throw error;
            }
        },

        // Получить статистику по номерам
        getStats() {
            const total = rooms.length;
            const occupied = rooms.filter(r => r.status === 'Занят').length;
            const free = total - occupied;
            const occupancyRate = total > 0 ? (occupied / total) * 100 : 0;
            
            // Группировка по категориям
            const byCategory = rooms.reduce((acc, room) => {
                if (!acc[room.category]) {
                    acc[room.category] = {
                        count: 0,
                        totalRevenue: 0,
                        avgPrice: 0
                    };
                }
                acc[room.category].count++;
                acc[room.category].totalRevenue += room.price;
                acc[room.category].avgPrice = acc[room.category].totalRevenue / acc[room.category].count;
                return acc;
            }, {});
            
            return {
                total,
                occupied,
                free,
                occupancyRate,
                byCategory
            };
        },

        // Поиск номеров по критериям
        search(criteria) {
            return rooms.filter(room => {
                let match = true;
                
                if (criteria.category && room.category !== criteria.category) {
                    match = false;
                }
                
                if (criteria.status && room.status !== criteria.status) {
                    match = false;
                }
                
                if (criteria.minPrice && room.price < criteria.minPrice) {
                    match = false;
                }
                
                if (criteria.maxPrice && room.price > criteria.maxPrice) {
                    match = false;
                }
                
                if (criteria.beds && room.beds < criteria.beds) {
                    match = false;
                }
                
                return match;
            });
        },

        // Получить рекомендуемые номера (самые популярные по цене/качеству)
        getRecommended() {
            const freeRooms = this.getFreeRooms();
            
            // Сортировка по соотношению цена/количество мест (чем меньше цена за место, тем лучше)
            return freeRooms.sort((a, b) => {
                const ratioA = a.price / a.beds;
                const ratioB = b.price / b.beds;
                return ratioA - ratioB;
            }).slice(0, 3); // Топ-3 рекомендации
        }
    };
})();

// Экспорт для использования в других модулях
if (typeof module !== 'undefined' && module.exports) {
    module.exports = RoomsModule;
}