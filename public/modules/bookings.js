

const BookingsModule = (function() {
    // Приватные переменные
    let bookings = [];
    const API_URL = 'http://localhost:3000/api';

    // Приватные методы
    function formatDate(date) {
        return new Date(date).toISOString().split('T')[0];
    }

    function calculateNights(checkIn, checkOut) {
        const start = new Date(checkIn);
        const end = new Date(checkOut);
        const diffTime = Math.abs(end - start);
        return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    }

    function validateBooking(booking) {
        const errors = [];
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        const checkIn = new Date(booking.checkIn);
        const checkOut = new Date(booking.checkOut);
        
        if (!booking.roomId) {
            errors.push('Не выбран номер');
        }
        
        if (!booking.guestName || booking.guestName.trim() === '') {
            errors.push('Имя гостя обязательно');
        }
        
        if (!booking.checkIn) {
            errors.push('Дата заезда обязательна');
        } else if (checkIn < today) {
            errors.push('Дата заезда не может быть в прошлом');
        }
        
        if (!booking.checkOut) {
            errors.push('Дата выезда обязательна');
        } else if (checkOut <= checkIn) {
            errors.push('Дата выезда должна быть позже даты заезда');
        }
        
        return {
            isValid: errors.length === 0,
            errors
        };
    }

    // Проверка пересечения дат
    function isDateOverlap(start1, end1, start2, end2) {
        return (start1 < end2 && end1 > start2);
    }

    // Публичные методы
    return {
        // Получить все бронирования
        async getAll() {
            try {
                const response = await fetch(`${API_URL}/bookings`);
                bookings = await response.json();
                return bookings;
            } catch (error) {
                console.error('Ошибка загрузки бронирований:', error);
                throw error;
            }
        },

        // Получить активные бронирования
        getActive() {
            return bookings.filter(b => b.status === 'Активно');
        },

        // Получить бронирования по номеру
        getByRoomId(roomId) {
            return bookings.filter(b => b.roomId === roomId);
        },

        // Получить бронирования по гостю
        getByGuest(guestName) {
            return bookings.filter(b => 
                b.guestName.toLowerCase().includes(guestName.toLowerCase())
            );
        },

        // Проверить доступность номера на даты
        checkAvailability(roomId, checkIn, checkOut) {
            const roomBookings = this.getByRoomId(roomId)
                .filter(b => b.status === 'Активно');
            
            const checkInDate = new Date(checkIn);
            const checkOutDate = new Date(checkOut);
            
            const isAvailable = !roomBookings.some(booking => {
                const bookingStart = new Date(booking.checkIn);
                const bookingEnd = new Date(booking.checkOut);
                return isDateOverlap(checkInDate, checkOutDate, bookingStart, bookingEnd);
            });
            
            return {
                available: isAvailable,
                conflictingBookings: roomBookings.filter(booking => {
                    const bookingStart = new Date(booking.checkIn);
                    const bookingEnd = new Date(booking.checkOut);
                    return isDateOverlap(checkInDate, checkOutDate, bookingStart, bookingEnd);
                })
            };
        },

        // Создать новое бронирование
        async create(bookingData) {
            const validation = validateBooking(bookingData);
            if (!validation.isValid) {
                throw new Error(validation.errors.join(', '));
            }

            // Проверка доступности
            const availability = this.checkAvailability(
                bookingData.roomId,
                bookingData.checkIn,
                bookingData.checkOut
            );
            
            if (!availability.available) {
                throw new Error('Номер недоступен на выбранные даты');
            }

            try {
                const response = await fetch(`${API_URL}/bookings`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(bookingData)
                });
                
                if (!response.ok) {
                    const error = await response.json();
                    throw new Error(error.error);
                }
                
                const newBooking = await response.json();
                bookings.push(newBooking);
                return newBooking;
            } catch (error) {
                console.error('Ошибка создания бронирования:', error);
                throw error;
            }
        },

        // Отменить бронирование
        async cancel(id) {
            try {
                const response = await fetch(`${API_URL}/bookings/${id}/cancel`, {
                    method: 'PUT'
                });
                
                const updatedBooking = await response.json();
                const index = bookings.findIndex(b => b.id === id);
                if (index !== -1) {
                    bookings[index] = updatedBooking;
                }
                return updatedBooking;
            } catch (error) {
                console.error('Ошибка отмены бронирования:', error);
                throw error;
            }
        },

        // Получить бронирования на сегодня
        getTodayCheckIns() {
            const today = formatDate(new Date());
            return bookings.filter(b => 
                b.status === 'Активно' && 
                b.checkIn === today
            );
        },

        getTodayCheckOuts() {
            const today = formatDate(new Date());
            return bookings.filter(b => 
                b.status === 'Активно' && 
                b.checkOut === today
            );
        },

        // Получить статистику по бронированиям
        getStats() {
            const active = this.getActive();
            const total = bookings.length;
            const cancelled = bookings.filter(b => b.status === 'Отменено').length;
            
            // Бронирования по месяцам
            const byMonth = bookings.reduce((acc, booking) => {
                const month = new Date(booking.checkIn).toLocaleString('ru-RU', { month: 'long' });
                if (!acc[month]) {
                    acc[month] = {
                        count: 0,
                        revenue: 0
                    };
                }
                acc[month].count++;
                if (booking.status === 'Активно') {
                    acc[month].revenue += booking.totalPrice;
                }
                return acc;
            }, {});
            
            // Средняя продолжительность проживания
            const avgNights = active.length > 0 
                ? active.reduce((sum, b) => sum + b.nights, 0) / active.length 
                : 0;
            
            return {
                total,
                active: active.length,
                cancelled,
                avgNights: avgNights.toFixed(1),
                byMonth
            };
        },

        // Получить историю гостя
        getGuestHistory(guestName) {
            return bookings
                .filter(b => b.guestName === guestName)
                .sort((a, b) => new Date(b.checkIn) - new Date(a.checkIn));
        },

        // Проверить, является ли гость постоянным (более 3 бронирований)
        isRegularGuest(guestName) {
            const guestBookings = this.getGuestHistory(guestName);
            return guestBookings.length >= 3;
        }
    };
})();

// Экспорт для использования в других модулях
if (typeof module !== 'undefined' && module.exports) {
    module.exports = BookingsModule;
}