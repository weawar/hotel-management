const PricingModule = (function() {
    // Приватные константы и переменные
    
    // Сезонные коэффициенты
    const SEASONAL_RATES = {
        // Зима
        0: 0.8,  // Январь
        1: 0.8,  // Февраль
        11: 1.2, // Декабрь (праздники)
        // Весна
        2: 0.9,  // Март
        3: 1.0,  // Апрель
        4: 1.1,  // Май (праздники)
        // Лето (высокий сезон)
        5: 1.5,  // Июнь
        6: 1.7,  // Июль
        7: 1.7,  // Август
        // Осень
        8: 1.2,  // Сентябрь
        9: 1.0,  // Октябрь
        10: 0.9  // Ноябрь
    };
    
    // Коэффициенты выходных дней
    const WEEKEND_MULTIPLIER = 1.2;
    
    // Скидки
    const DISCOUNTS = {
        LONG_STAY: { days: 7, discount: 0.1 },      // 10% за неделю
        EARLY_BOOKING: { days: 30, discount: 0.15 }, // 15% за раннее бронирование
        LAST_MINUTE: { days: 3, discount: 0.2 },     // 20% горящее предложение
        REGULAR_GUEST: 0.1                           // 10% постоянным гостям
    };

    // Приватные методы
    function getSeasonalMultiplier(date) {
        const month = new Date(date).getMonth();
        return SEASONAL_RATES[month] || 1.0;
    }

    function isWeekend(date) {
        const day = new Date(date).getDay();
        return day === 0 || day === 6; // 0 - воскресенье, 6 - суббота
    }

    function getDaysDifference(startDate, endDate) {
        const start = new Date(startDate);
        const end = new Date(endDate);
        const diffTime = Math.abs(end - start);
        return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    }

    // Расчет стоимости по дням с учетом сезона и выходных
    function calculateDailyPrice(basePrice, date) {
        let price = basePrice;
        
        // Применяем сезонный коэффициент
        price *= getSeasonalMultiplier(date);
        
        // Применяем коэффициент выходного дня
        if (isWeekend(date)) {
            price *= WEEKEND_MULTIPLIER;
        }
        
        return Math.round(price);
    }

    // Публичные методы
    return {
        // Основной метод расчета стоимости проживания
        calculateTotalPrice(basePrice, checkIn, checkOut, options = {}) {
            const start = new Date(checkIn);
            const end = new Date(checkOut);
            let totalPrice = 0;
            let dailyBreakdown = [];
            
            // Расчет по каждому дню
            for (let date = new Date(start); date < end; date.setDate(date.getDate() + 1)) {
                const dailyPrice = calculateDailyPrice(basePrice, date);
                totalPrice += dailyPrice;
                
                dailyBreakdown.push({
                    date: new Date(date).toISOString().split('T')[0],
                    basePrice: basePrice,
                    seasonalMultiplier: getSeasonalMultiplier(date),
                    weekendMultiplier: isWeekend(date) ? WEEKEND_MULTIPLIER : 1.0,
                    finalPrice: dailyPrice
                });
            }
            
            // Применение скидок
            const nights = dailyBreakdown.length;
            let discount = 0;
            let discountReason = '';
            
            // Скидка за длительное проживание
            if (nights >= DISCOUNTS.LONG_STAY.days && !options.noDiscounts) {
                discount = Math.max(discount, DISCOUNTS.LONG_STAY.discount);
                discountReason = `Длительное проживание (${nights}+ дней)`;
            }
            
            // Скидка постоянного гостя
            if (options.isRegularGuest && !options.noDiscounts) {
                discount = Math.max(discount, DISCOUNTS.REGULAR_GUEST);
                discountReason = 'Постоянный гость';
            }
            
            // Скидка за раннее бронирование
            if (options.bookingDate && !options.noDiscounts) {
                const daysUntilCheckIn = getDaysDifference(options.bookingDate, checkIn);
                if (daysUntilCheckIn >= DISCOUNTS.EARLY_BOOKING.days) {
                    discount = Math.max(discount, DISCOUNTS.EARLY_BOOKING.discount);
                    discountReason = `Раннее бронирование (за ${daysUntilCheckIn} дней)`;
                }
            }
            
            const discountAmount = Math.round(totalPrice * discount);
            const finalPrice = totalPrice - discountAmount;
            
            return {
                baseTotal: totalPrice,
                nights,
                dailyBreakdown,
                discount: {
                    percent: discount * 100,
                    amount: discountAmount,
                    reason: discountReason
                },
                finalPrice
            };
        },

        // Прогнозирование загрузки (простая линейная регрессия)
        predictOccupancy(historicalData, daysToPredict = 7) {
            // historicalData: массив объектов { date, occupancy }
            if (historicalData.length < 2) {
                throw new Error('Недостаточно данных для прогнозирования');
            }
            
            // Сортировка по дате
            const sortedData = historicalData.sort((a, b) => 
                new Date(a.date) - new Date(b.date)
            );
            
            // Простое скользящее среднее
            const predictions = [];
            const lastDate = new Date(sortedData[sortedData.length - 1].date);
            
            // Расчет среднего за последние 7 дней
            const recentData = sortedData.slice(-7);
            const avgOccupancy = recentData.reduce((sum, d) => sum + d.occupancy, 0) / recentData.length;
            
            // Учет сезонности (сравнение с тем же периодом)
            let seasonalAdjustment = 1.0;
            const currentMonth = lastDate.getMonth();
            seasonalAdjustment = SEASONAL_RATES[currentMonth] || 1.0;
            
            // Прогноз на следующие дни
            for (let i = 1; i <= daysToPredict; i++) {
                const predictDate = new Date(lastDate);
                predictDate.setDate(predictDate.getDate() + i);
                
                // Корректировка на день недели
                let dayMultiplier = 1.0;
                if (isWeekend(predictDate)) {
                    dayMultiplier = 1.15; // В выходные загрузка выше
                }
                
                const predictedOccupancy = avgOccupancy * seasonalAdjustment * dayMultiplier;
                
                predictions.push({
                    date: predictDate.toISOString().split('T')[0],
                    predictedOccupancy: Math.min(100, Math.round(predictedOccupancy)),
                    confidence: Math.max(60, 100 - (i * 5)) // Снижение уверенности с каждым днем
                });
            }
            
            return {
                predictions,
                averageOccupancy: avgOccupancy.toFixed(2),
                trend: this.calculateTrend(sortedData),
                seasonalAdjustment
            };
        },

        // Расчет тренда (растет или падает загрузка)
        calculateTrend(historicalData) {
            if (historicalData.length < 2) return 'stable';
            
            const firstHalf = historicalData.slice(0, Math.floor(historicalData.length / 2));
            const secondHalf = historicalData.slice(Math.floor(historicalData.length / 2));
            
            const firstAvg = firstHalf.reduce((sum, d) => sum + d.occupancy, 0) / firstHalf.length;
            const secondAvg = secondHalf.reduce((sum, d) => sum + d.occupancy, 0) / secondHalf.length;
            
            const difference = secondAvg - firstAvg;
            
            if (difference > 5) return 'rising';
            if (difference < -5) return 'falling';
            return 'stable';
        },

        // Оптимизация цены для максимальной загрузки
        optimizePrice(currentPrice, currentOccupancy, targetOccupancy = 80) {
            const OCCUPANCY_WEIGHT = 0.6;
            const PROFIT_WEIGHT = 0.4;
            
            let recommendations = [];
            
            // Проверка разных вариантов цен
            for (let priceChange = -30; priceChange <= 30; priceChange += 10) {
                const newPrice = currentPrice * (1 + priceChange / 100);
                
                // Моделирование изменения загрузки
                let estimatedOccupancyChange = 0;
                if (priceChange < 0) {
                    estimatedOccupancyChange = Math.abs(priceChange) * 1.5; // Снижение цены увеличивает загрузку
                } else {
                    estimatedOccupancyChange = -Math.abs(priceChange) * 1.2; // Повышение цены снижает загрузку
                }
                
                const estimatedOccupancy = Math.min(100, Math.max(0, 
                    currentOccupancy + estimatedOccupancyChange
                ));
                
                const currentRevenue = currentPrice * currentOccupancy;
                const estimatedRevenue = newPrice * estimatedOccupancy;
                const profitChange = ((estimatedRevenue - currentRevenue) / currentRevenue) * 100;
                
                const score = (estimatedOccupancy * OCCUPANCY_WEIGHT) + 
                             (profitChange * PROFIT_WEIGHT);
                
                recommendations.push({
                    priceChange: priceChange,
                    newPrice: Math.round(newPrice),
                    estimatedOccupancy: estimatedOccupancy.toFixed(1),
                    estimatedRevenueChange: profitChange.toFixed(1),
                    score: score.toFixed(2)
                });
            }
            
            // Сортировка по score
            recommendations.sort((a, b) => b.score - a.score);
            
            return {
                currentPrice,
                currentOccupancy,
                targetOccupancy,
                recommendations: recommendations.slice(0, 3) // Топ-3 рекомендации
            };
        },

        // Расчет дополнительных услуг
        calculateServicesTotal(services) {
            return services.reduce((total, service) => {
                let servicePrice = service.price;
                
                // Скидка на услуги для длительного проживания
                if (service.discount) {
                    servicePrice *= (1 - service.discount);
                }
                
                return total + (servicePrice * service.quantity);
            }, 0);
        },

        // Расчет предварительной стоимости (быстрый расчет)
        quickEstimate(basePrice, nights) {
            const avgSeasonalMultiplier = 1.2; // Средний коэффициент
            const estimatedPrice = basePrice * nights * avgSeasonalMultiplier;
            
            return {
                min: Math.round(estimatedPrice * 0.8),
                max: Math.round(estimatedPrice * 1.5),
                average: Math.round(estimatedPrice)
            };
        },

        // Получить сезонную информацию
        getSeasonInfo(date) {
            const month = new Date(date).getMonth();
            const multiplier = SEASONAL_RATES[month] || 1.0;
            
            let seasonName;
            if (month >= 5 && month <= 7) seasonName = 'Высокий сезон';
            else if (month === 11 || month === 0) seasonName = 'Праздничный сезон';
            else if (month >= 8 && month <= 10) seasonName = 'Средний сезон';
            else seasonName = 'Низкий сезон';
            
            return {
                month: new Date(date).toLocaleString('ru-RU', { month: 'long' }),
                season: seasonName,
                multiplier,
                isWeekend: isWeekend(date)
            };
        }
    };
})();

// Экспорт для использования в других модулях
if (typeof module !== 'undefined' && module.exports) {
    module.exports = PricingModule;
}