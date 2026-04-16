let currentPage = 'dashboard';
let charts = {};
window.allGuests = [];

document.addEventListener('DOMContentLoaded', async () => {
    setTimeout(() => {
        document.getElementById('loadingScreen').classList.add('hidden');
    }, 500);
    
    if (AuthModule.restoreSession()) {
        await showMainScreen();
    } else {
        showLoginScreen();
    }
    
    setupEventListeners();
});

function setupEventListeners() {
    document.getElementById('loginForm').addEventListener('submit', handleLogin);
    
    const toggleBtn = document.querySelector('.toggle-password');
    if (toggleBtn) toggleBtn.addEventListener('click', togglePasswordVisibility);
    
    document.getElementById('sidebarToggle')?.addEventListener('click', toggleSidebar);
    
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const page = item.dataset.page;
            if (page) switchPage(page);
        });
    });
    
    document.getElementById('sidebarLogout')?.addEventListener('click', handleLogout);
    document.querySelector('[data-action="logout"]')?.addEventListener('click', handleLogout);
    document.getElementById('userMenuBtn')?.addEventListener('click', toggleUserMenu);
    
    document.getElementById('addRoomBtn')?.addEventListener('click', () => openRoomModal());
    document.getElementById('newBookingBtn')?.addEventListener('click', () => openBookingModal());
    document.getElementById('quickBookingBtn')?.addEventListener('click', () => openBookingModal());
    
    document.getElementById('filterRoomsBtn')?.addEventListener('click', toggleFilters);
    document.getElementById('applyFilters')?.addEventListener('click', applyRoomFilters);
    document.getElementById('resetFilters')?.addEventListener('click', resetRoomFilters);
    
    document.getElementById('roomForm')?.addEventListener('submit', handleSaveRoom);
    document.getElementById('bookingForm')?.addEventListener('submit', handleSaveBooking);
    
    document.querySelectorAll('.modal-close').forEach(btn => {
        btn.addEventListener('click', closeAllModals);
    });
    
    document.getElementById('cancelRoomBtn')?.addEventListener('click', closeAllModals);
    document.getElementById('cancelBookingBtn')?.addEventListener('click', closeAllModals);
    document.getElementById('modalOverlay')?.addEventListener('click', closeAllModals);
    
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => switchBookingTab(btn.dataset.tab));
    });
    
    document.getElementById('bookingCheckIn')?.addEventListener('change', calculatePricePreview);
    document.getElementById('bookingCheckOut')?.addEventListener('change', calculatePricePreview);
    document.getElementById('bookingRoomSelect')?.addEventListener('change', calculatePricePreview);
    
    document.getElementById('globalSearch')?.addEventListener('input', handleGlobalSearch);
}

function switchPage(page) {
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.toggle('active', item.dataset.page === page);
    });
    
    document.querySelectorAll('.page').forEach(p => {
        p.classList.toggle('active', p.id === `${page}Page`);
    });
    
    const titles = {
        'dashboard': 'Дашборд',
        'rooms': 'Номерной фонд',
        'bookings': 'Бронирования',
        'guests': 'Гости',
        'services': 'Услуги',
        'staff': 'Персонал',
        'finance': 'Финансы',
        'reports': 'Отчеты',
        'settings': 'Настройки'
    };
    
    document.getElementById('pageTitle').textContent = titles[page] || page;
    document.querySelector('.breadcrumbs').innerHTML = `
        <span>Главная</span>
        <span class="separator">/</span>
        <span>${titles[page] || page}</span>
    `;
    
    currentPage = page;
    AuthModule.logAction('page_switched', { page });
    
    if (page === 'rooms') RoomsModule.getAll().then(rooms => renderRooms(rooms));
    else if (page === 'bookings') BookingsModule.getAll().then(bookings => renderBookings(bookings));
    else if (page === 'guests') loadGuests();
    else if (page === 'services') loadServices();
    else if (page === 'staff') loadStaff();
    else if (page === 'finance') loadFinance();
    else if (page === 'reports') loadReports();
    else if (page === 'settings') loadSettings();
}

async function handleLogin(e) {
    e.preventDefault();
    
    const username = AuthModule.sanitizeInput(document.getElementById('username').value);
    const password = document.getElementById('password').value;
    const rememberMe = document.getElementById('rememberMe')?.checked;
    
    const result = await AuthModule.login(username, password);
    
    if (result.success) {
        AuthModule.logAction('login', { username, rememberMe });
        await showMainScreen();
    } else {
        alert(result.error || 'Ошибка входа');
    }
}

function handleLogout(e) {
    e?.preventDefault();
    AuthModule.logAction('logout');
    AuthModule.logout();
    showLoginScreen();
}

function showLoginScreen() {
    document.getElementById('loginScreen').classList.add('active');
    document.getElementById('mainScreen').classList.remove('active');
    document.getElementById('loginForm').reset();
}

async function showMainScreen() {
    document.getElementById('loginScreen').classList.remove('active');
    document.getElementById('mainScreen').classList.add('active');
    
    const user = AuthModule.getCurrentUser();
    if (user) {
        document.getElementById('sidebarUserName').textContent = user.username;
        document.getElementById('sidebarUserRole').textContent = getRoleName(user.role);
        document.getElementById('topUserName').textContent = user.username;
    }
    
    applyPermissions();
    await loadAllData();
    initCharts();
}

function getRoleName(role) {
    const roles = {
        'admin': 'Администратор',
        'manager': 'Управляющий',
        'receptionist': 'Администратор',
        'housekeeping': 'Горничная'
    };
    return roles[role] || role;
}

function applyPermissions() {
    const canAddRoom = AuthModule.hasPermission('add_rooms');
    const canManageBookings = AuthModule.hasPermission('create_bookings');
    const canViewFinances = AuthModule.hasPermission('view_finances');
    const canManageStaff = AuthModule.hasPermission('manage_users');
    
    document.getElementById('addRoomBtn').style.display = canAddRoom ? 'flex' : 'none';
    document.getElementById('newBookingBtn').style.display = canManageBookings ? 'flex' : 'none';
    document.getElementById('quickBookingBtn').style.display = canManageBookings ? 'flex' : 'none';
    
    const staffLink = document.querySelector('[data-page="staff"]');
    const financeLink = document.querySelector('[data-page="finance"]');
    if (staffLink) staffLink.style.display = canManageStaff ? 'flex' : 'none';
    if (financeLink) financeLink.style.display = canViewFinances ? 'flex' : 'none';
}

async function loadAllData() {
    try {
        const [rooms, bookings] = await Promise.all([
            RoomsModule.getAll(),
            BookingsModule.getAll()
        ]);
        
        updateDashboardStats(rooms, bookings);
        renderRooms(rooms);
        renderBookings(bookings);
        updateRoomSelect();
        
        AuthModule.logAction('data_loaded', { 
            roomsCount: rooms.length, 
            bookingsCount: bookings.length 
        });
    } catch (error) {
        console.error('Ошибка загрузки данных:', error);
    }
}

function updateDashboardStats(rooms, bookings) {
    const roomsStats = RoomsModule.getStats();
    
    document.getElementById('statTotalRooms').textContent = roomsStats.total;
    document.getElementById('statFreeRooms').textContent = `Свободно: ${roomsStats.free}`;
    document.getElementById('statOccupancy').textContent = `${roomsStats.occupancyRate.toFixed(1)}%`;
    document.getElementById('statOccupiedRooms').textContent = `Занято: ${roomsStats.occupied}`;
    
    const activeBookings = BookingsModule.getActive();
    const monthlyRevenue = activeBookings.reduce((sum, b) => sum + b.totalPrice, 0);
    const todayRevenue = calculateTodayRevenue(activeBookings);
    
    document.getElementById('statMonthlyRevenue').textContent = `${monthlyRevenue.toLocaleString()} ₽`;
    document.getElementById('statTodayRevenue').textContent = `Сегодня: ${todayRevenue.toLocaleString()} ₽`;
    
    const currentGuests = activeBookings.reduce((sum, b) => sum + (b.guests || 1), 0);
    const todayArrivals = BookingsModule.getTodayCheckIns().length;
    
    document.getElementById('statCurrentGuests').textContent = currentGuests;
    document.getElementById('statTodayArrivals').textContent = `Заездов сегодня: ${todayArrivals}`;
    
    renderTodayArrivals(BookingsModule.getTodayCheckIns());
    renderTodayDepartures(BookingsModule.getTodayCheckOuts());
}

function calculateTodayRevenue(bookings) {
    const today = new Date().toISOString().split('T')[0];
    return bookings
        .filter(b => b.checkIn <= today && b.checkOut >= today)
        .reduce((sum, b) => sum + (b.totalPrice / b.nights), 0);
}

function renderTodayArrivals(arrivals) {
    const container = document.getElementById('todayArrivalsTable');
    if (!container) return;
    
    if (arrivals.length === 0) {
        container.innerHTML = '<p class="no-data">Нет заездов на сегодня</p>';
        return;
    }
    
    container.innerHTML = arrivals.map(booking => `
        <div class="arrival-item">
            <div>
                <strong>${booking.guestName}</strong>
                <div class="text-sm">Номер ${booking.roomNumber}</div>
            </div>
            <div class="text-right">
                <div>${booking.nights} ноч.</div>
                <div class="text-sm">${booking.totalPrice} ₽</div>
            </div>
        </div>
    `).join('');
}

function renderTodayDepartures(departures) {
    const container = document.getElementById('todayDeparturesTable');
    if (!container) return;
    
    if (departures.length === 0) {
        container.innerHTML = '<p class="no-data">Нет выездов на сегодня</p>';
        return;
    }
    
    container.innerHTML = departures.map(booking => `
        <div class="departure-item">
            <div>
                <strong>${booking.guestName}</strong>
                <div class="text-sm">Номер ${booking.roomNumber}</div>
            </div>
            <div class="text-right">
                <span class="badge ${booking.paymentStatus === 'Оплачено' ? 'bg-success' : 'bg-warning'}">
                    ${booking.paymentStatus}
                </span>
            </div>
        </div>
    `).join('');
}

function renderRooms(rooms) {
    const container = document.getElementById('roomsGrid');
    if (!container) return;
    
    const filteredRooms = filterRooms(rooms);
    const recommended = RoomsModule.getRecommended();
    
    container.innerHTML = filteredRooms.map(room => {
        const isRecommended = recommended.some(r => r.id === room.id);
        const statusClass = getRoomStatusClass(room.status);
        
        return `
            <div class="room-card ${isRecommended ? 'recommended' : ''}" onclick="editRoom(${room.id})">
                ${isRecommended ? '<div class="recommended-badge">🌟 Рекомендуем</div>' : ''}
                <div class="room-header">
                    <div class="room-number">№${room.number}</div>
                    <div class="room-status ${statusClass}">${room.status}</div>
                </div>
                <div class="room-category">${room.category}</div>
                <div class="room-details">
                    <div>👥 ${room.beds} мест</div>
                    <div>📐 ${room.area || 25} м²</div>
                    <div>🏢 ${room.floor || 1} этаж</div>
                </div>
                <div class="room-price">${room.price.toLocaleString()} ₽/ночь</div>
                <div class="room-amenities">
                    ${(room.amenities || ['Wi-Fi']).slice(0, 4).map(a => 
                        `<span class="amenity-tag">${a}</span>`
                    ).join('')}
                </div>
            </div>
        `;
    }).join('');
}

function getRoomStatusClass(status) {
    const classes = {
        'Свободен': 'status-free',
        'Занят': 'status-occupied',
        'На ремонте': 'status-maintenance'
    };
    return classes[status] || '';
}

let currentFilters = {};

function filterRooms(rooms) {
    return rooms.filter(room => {
        if (currentFilters.category && room.category !== currentFilters.category) return false;
        if (currentFilters.status && room.status !== currentFilters.status) return false;
        if (currentFilters.floor && room.floor != currentFilters.floor) return false;
        return true;
    });
}

function applyRoomFilters() {
    currentFilters = {
        category: document.getElementById('filterCategory')?.value || '',
        status: document.getElementById('filterStatus')?.value || '',
        floor: document.getElementById('filterFloor')?.value || ''
    };
    
    RoomsModule.getAll().then(rooms => {
        renderRooms(rooms);
        closeFilters();
    });
}

function resetRoomFilters() {
    currentFilters = {};
    document.getElementById('filterCategory').value = '';
    document.getElementById('filterStatus').value = '';
    document.getElementById('filterFloor').value = '';
    RoomsModule.getAll().then(rooms => renderRooms(rooms));
}

function renderBookings(bookings) {
    const activeBookings = BookingsModule.getActive();
    const upcomingBookings = bookings.filter(b => b.status === 'Подтверждено');
    const completedBookings = bookings.filter(b => b.status === 'Завершено');
    const cancelledBookings = bookings.filter(b => b.status === 'Отменено');
    
    renderBookingList('activeBookingsList', activeBookings);
    renderBookingList('upcomingBookingsList', upcomingBookings);
    renderBookingList('completedBookingsList', completedBookings);
    renderBookingList('cancelledBookingsList', cancelledBookings);
}

function renderBookingList(containerId, bookings) {
    const container = document.getElementById(containerId);
    if (!container) return;
    
    if (bookings.length === 0) {
        container.innerHTML = '<p class="no-data">Нет бронирований</p>';
        return;
    }
    
    container.innerHTML = bookings.map(booking => {
        const seasonInfo = PricingModule.getSeasonInfo(booking.checkIn);
        const isRegular = BookingsModule.isRegularGuest(booking.guestName);
        
        return `
            <div class="booking-card">
                <div class="booking-info">
                    <h3>
                        Номер ${booking.roomNumber} - ${booking.guestName}
                        ${seasonInfo.season !== 'Средний сезон' ? 
                            `<span class="season-badge">${seasonInfo.season}</span>` : ''}
                    </h3>
                    <div class="booking-dates">
                        📅 ${formatDate(booking.checkIn)} - ${formatDate(booking.checkOut)} 
                        (${booking.nights} ноч.)
                    </div>
                    <div class="booking-meta">
                        <span>👥 ${booking.guests || 1} гостей</span>
                        <span>💳 ${booking.paymentStatus || 'Не указано'}</span>
                        ${booking.guestPhone ? `<span>📞 ${booking.guestPhone}</span>` : ''}
                    </div>
                    ${isRegular ? '<span class="regular-badge">⭐ Постоянный гость</span>' : ''}
                </div>
                <div class="booking-actions">
                    <div class="booking-price">${booking.totalPrice.toLocaleString()} ₽</div>
                    ${booking.status === 'Активно' ? 
                        `<button class="btn-danger btn-sm" onclick="cancelBooking(${booking.id})">Отменить</button>` : ''}
                </div>
            </div>
        `;
    }).join('');
}

function formatDate(dateString) {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString('ru-RU', {
        day: '2-digit', month: '2-digit', year: 'numeric'
    });
}

function openRoomModal(roomId = null) {
    if (!AuthModule.hasPermission('add_rooms')) {
        alert('Недостаточно прав');
        return;
    }
    
    const modal = document.getElementById('roomModal');
    const title = document.getElementById('roomModalTitle');
    const form = document.getElementById('roomForm');
    
    form.reset();
    
    if (roomId) {
        title.textContent = 'Редактировать номер';
        const room = RoomsModule.getById(roomId);
        if (room) {
            document.getElementById('roomId').value = room.id;
            document.getElementById('roomNumberInput').value = room.number;
            document.getElementById('roomCategoryInput').value = room.category;
            document.getElementById('roomPriceInput').value = room.price;
            document.getElementById('roomBedsInput').value = room.beds;
            document.getElementById('roomFloorInput').value = room.floor || 1;
            document.getElementById('roomAreaInput').value = room.area || 25;
            document.getElementById('roomDescriptionInput').value = room.description || '';
            document.getElementById('roomStatusInput').value = room.status;
        }
    } else {
        title.textContent = 'Добавить номер';
        document.getElementById('roomId').value = '';
    }
    
    document.getElementById('modalOverlay').classList.add('active');
    modal.classList.add('active');
}

function openBookingModal() {
    if (!AuthModule.hasPermission('create_bookings')) {
        alert('Недостаточно прав');
        return;
    }
    
    const modal = document.getElementById('bookingModal');
    const form = document.getElementById('bookingForm');
    
    form.reset();
    
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    document.getElementById('bookingCheckIn').value = today.toISOString().split('T')[0];
    document.getElementById('bookingCheckOut').value = tomorrow.toISOString().split('T')[0];
    
    updateRoomSelect();
    
    document.getElementById('modalOverlay').classList.add('active');
    modal.classList.add('active');
}

function closeAllModals() {
    document.getElementById('modalOverlay').classList.remove('active');
    document.querySelectorAll('.modal').forEach(m => m.classList.remove('active'));
}

async function handleSaveRoom(e) {
    e.preventDefault();
    
    const roomData = {
        number: document.getElementById('roomNumberInput').value,
        category: document.getElementById('roomCategoryInput').value,
        price: parseInt(document.getElementById('roomPriceInput').value),
        beds: parseInt(document.getElementById('roomBedsInput').value),
        floor: parseInt(document.getElementById('roomFloorInput').value) || 1,
        area: parseInt(document.getElementById('roomAreaInput').value) || 25,
        description: document.getElementById('roomDescriptionInput').value,
        status: document.getElementById('roomStatusInput').value,
        amenities: Array.from(document.querySelectorAll('.amenities-grid input:checked')).map(cb => cb.value)
    };
    
    const roomId = document.getElementById('roomId').value;
    
    try {
        if (roomId) {
            await fetch(`/api/rooms/${roomId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(roomData)
            });
        } else {
            await fetch('/api/rooms', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(roomData)
            });
        }
        
        AuthModule.logAction(roomId ? 'room_updated' : 'room_added', { roomNumber: roomData.number });
        closeAllModals();
        await loadAllData();
    } catch (error) {
        alert(error.message);
    }
}

async function handleSaveBooking(e) {
    e.preventDefault();
    
    const bookingData = {
        roomId: parseInt(document.getElementById('bookingRoomSelect').value),
        guestName: AuthModule.sanitizeInput(document.getElementById('bookingGuestName').value),
        checkIn: document.getElementById('bookingCheckIn').value,
        checkOut: document.getElementById('bookingCheckOut').value,
        guests: parseInt(document.getElementById('bookingGuests').value) || 1,
        guestPhone: document.getElementById('bookingGuestPhone').value,
        guestEmail: document.getElementById('bookingGuestEmail').value,
        specialRequests: document.getElementById('bookingSpecialRequests').value,
        paymentStatus: document.getElementById('bookingPaymentStatus').value
    };
    
    try {
        const response = await fetch('/api/bookings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(bookingData)
        });
        const newBooking = await response.json();
        
        AuthModule.logAction('booking_created', { 
            roomNumber: newBooking.roomNumber, 
            guest: newBooking.guestName 
        });
        
        alert(`Бронирование создано!\nСтоимость: ${newBooking.totalPrice.toLocaleString()} ₽`);
        closeAllModals();
        await loadAllData();
    } catch (error) {
        alert(error.message);
    }
}

async function calculatePricePreview() {
    const roomSelect = document.getElementById('bookingRoomSelect');
    const checkIn = document.getElementById('bookingCheckIn').value;
    const checkOut = document.getElementById('bookingCheckOut').value;
    
    if (!roomSelect.value || !checkIn || !checkOut) return;
    
    const roomId = parseInt(roomSelect.value);
    const room = RoomsModule.getById(roomId);
    
    if (!room) return;
    
    const nights = Math.ceil((new Date(checkOut) - new Date(checkIn)) / (1000 * 60 * 60 * 24));
    
    if (nights <= 0) {
        alert('Дата выезда должна быть позже даты заезда');
        return;
    }
    
    const pricing = PricingModule.calculateTotalPrice(room.price, checkIn, checkOut);
    
    document.getElementById('previewNights').textContent = nights;
    document.getElementById('previewBasePrice').textContent = pricing.baseTotal.toLocaleString();
    document.getElementById('previewSeasonal').textContent = (pricing.baseTotal / (room.price * nights)).toFixed(2);
    document.getElementById('previewTotalPrice').textContent = pricing.finalPrice.toLocaleString();
}

async function updateRoomSelect() {
    const select = document.getElementById('bookingRoomSelect');
    if (!select) return;
    
    const freeRooms = RoomsModule.getFreeRooms();
    
    select.innerHTML = '<option value="">Выберите номер</option>' +
        freeRooms.map(room => `
            <option value="${room.id}">
                №${room.number} - ${room.category} (${room.price.toLocaleString()} ₽/ночь, ${room.beds} мест)
            </option>
        `).join('');
}

function toggleSidebar() {
    document.querySelector('.sidebar').classList.toggle('collapsed');
    document.querySelector('.main-content').classList.toggle('expanded');
}

function toggleUserMenu() {
    document.getElementById('userDropdown').classList.toggle('active');
}

function toggleFilters() {
    const panel = document.getElementById('roomsFilters');
    panel.style.display = panel.style.display === 'none' ? 'flex' : 'none';
}

function closeFilters() {
    document.getElementById('roomsFilters').style.display = 'none';
}

function switchBookingTab(tabId) {
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tabId);
    });
    
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.toggle('active', content.id === tabId);
    });
}

function togglePasswordVisibility() {
    const input = document.getElementById('password');
    const button = document.querySelector('.toggle-password');
    
    if (input.type === 'password') {
        input.type = 'text';
        button.textContent = '🙈';
    } else {
        input.type = 'password';
        button.textContent = '👁️';
    }
}

function initCharts() {
    const occCtx = document.getElementById('occupancyChart')?.getContext('2d');
    if (occCtx) {
        charts.occupancy = new Chart(occCtx, {
            type: 'line',
            data: {
                labels: ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'],
                datasets: [{
                    label: 'Загрузка %',
                    data: [65, 59, 70, 75, 82, 88, 92, 95, 85, 78, 72, 80],
                    borderColor: '#4f46e5',
                    backgroundColor: 'rgba(79, 70, 229, 0.1)',
                    tension: 0.4,
                    fill: true
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } }
            }
        });
    }
    
    const revCtx = document.getElementById('revenueChart')?.getContext('2d');
    if (revCtx) {
        charts.revenue = new Chart(revCtx, {
            type: 'doughnut',
            data: {
                labels: ['Номера', 'Ресторан', 'Спа', 'Трансфер', 'Прочее'],
                datasets: [{
                    data: [65, 15, 10, 5, 5],
                    backgroundColor: ['#4f46e5', '#10b981', '#f59e0b', '#3b82f6', '#6b7280']
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom' } }
            }
        });
    }
}

function handleGlobalSearch(e) {
    const query = e.target.value.toLowerCase();
    
    if (currentPage === 'rooms') {
        RoomsModule.getAll().then(rooms => {
            const filtered = rooms.filter(room => 
                room.number.toLowerCase().includes(query) ||
                room.category.toLowerCase().includes(query)
            );
            renderRooms(filtered);
        });
    } else if (currentPage === 'bookings') {
        BookingsModule.getAll().then(bookings => {
            const filtered = BookingsModule.getByGuest(query);
            renderBookings(filtered);
        });
    }
}

async function loadGuests() {
    try {
        const response = await fetch('/api/guests');
        let guests = await response.json();
        if (!Array.isArray(guests)) guests = [];
        window.allGuests = guests;
        renderGuests(guests);
    } catch (error) {
        console.error('Ошибка загрузки гостей:', error);
        window.allGuests = [];
        renderGuests([]);
    }
}

function renderGuests(guests) {
    const container = document.querySelector('#guestsPage');
    if (!container) return;
    
    container.innerHTML = `
        <div class="page-header">
            <h2>👥 База гостей</h2>
            <div class="page-actions">
                <button class="btn-secondary" onclick="exportGuests()">
                    <span>📥</span> Экспорт
                </button>
                <button class="btn-primary" onclick="openGuestModal()">
                    <span>➕</span> Добавить гостя
                </button>
            </div>
        </div>
        <div class="search-bar">
            <input type="text" placeholder="🔍 Поиск по имени, телефону или email..." id="guestSearch" oninput="filterGuests(this.value)">
        </div>
        <div class="staff-table-wrapper">
            <table class="data-table">
                <thead>
                    <tr>
                        <th>ФИО</th>
                        <th>Телефон</th>
                        <th>Email</th>
                        <th>Паспорт</th>
                        <th>Дата рождения</th>
                        <th>Статус</th>
                        <th></th>
                    </tr>
                </thead>
                <tbody id="guestsTableBody">
                    ${guests.map(guest => `
                        <tr>
                            <td><strong>${guest.fullName || guest.name || '-'}</strong></td>
                            <td>${guest.phone || '-'}</td>
                            <td>${guest.email || '-'}</td>
                            <td>${guest.passport || '-'}</td>
                            <td>${guest.birthDate ? formatDate(guest.birthDate) : '-'}</td>
                            <td>
                                <span class="badge ${guest.status === 'Активный' ? 'bg-success' : 'bg-secondary'}">
                                    ${guest.status || 'Активный'}
                                </span>
                            </td>
                            <td>
                                <button class="btn-secondary btn-sm" onclick="editGuest(${guest.id})">✏️</button>
                                <button class="btn-secondary btn-sm" onclick="viewGuestHistory(${guest.id})">📋</button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
}

function filterGuests(query) {
    const filtered = window.allGuests.filter(g => 
        (g.fullName && g.fullName.toLowerCase().includes(query.toLowerCase())) ||
        (g.name && g.name.toLowerCase().includes(query.toLowerCase())) ||
        (g.phone && g.phone.includes(query)) ||
        (g.email && g.email.toLowerCase().includes(query))
    );
    document.getElementById('guestsTableBody').innerHTML = filtered.map(guest => `
        <tr>
            <td><strong>${guest.fullName || guest.name || '-'}</strong></td>
            <td>${guest.phone || '-'}</td>
            <td>${guest.email || '-'}</td>
            <td>${guest.passport || '-'}</td>
            <td>${guest.birthDate ? formatDate(guest.birthDate) : '-'}</td>
            <td><span class="badge ${guest.status === 'Активный' ? 'bg-success' : 'bg-secondary'}">${guest.status || 'Активный'}</span></td>
            <td>
                <button class="btn-secondary btn-sm" onclick="editGuest(${guest.id})">✏️</button>
                <button class="btn-secondary btn-sm" onclick="viewGuestHistory(${guest.id})">📋</button>
            </td>
        </tr>
    `).join('');
}

function openGuestModal(guestId = null) {
    const modal = document.createElement('div');
    modal.className = 'modal active';
    modal.innerHTML = `
        <div class="modal-header">
            <h3>${guestId ? 'Редактировать' : 'Добавить'} гостя</h3>
            <button class="modal-close" onclick="closeModal(this)">&times;</button>
        </div>
        <div class="modal-body">
            <form id="guestForm">
                <div class="form-row">
                    <div class="form-group">
                        <label>ФИО</label>
                        <input type="text" id="guestFullName" required>
                    </div>
                    <div class="form-group">
                        <label>Телефон</label>
                        <input type="tel" id="guestPhone">
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>Email</label>
                        <input type="email" id="guestEmail">
                    </div>
                    <div class="form-group">
                        <label>Дата рождения</label>
                        <input type="date" id="guestBirthDate">
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>Паспорт</label>
                        <input type="text" id="guestPassport">
                    </div>
                    <div class="form-group">
                        <label>Статус</label>
                        <select id="guestStatus">
                            <option value="Активный">Активный</option>
                            <option value="Неактивный">Неактивный</option>
                            <option value="VIP">VIP</option>
                        </select>
                    </div>
                </div>
                <div class="form-group">
                    <label>Заметки</label>
                    <textarea id="guestNotes" rows="3"></textarea>
                </div>
            </form>
        </div>
        <div class="modal-footer">
            <button class="btn-secondary" onclick="closeModal(this)">Отмена</button>
            <button class="btn-primary" onclick="saveGuest(${guestId || 'null'})">Сохранить</button>
        </div>
    `;
    
    document.body.appendChild(modal);
    document.getElementById('modalOverlay').classList.add('active');
    
    if (guestId) {
        const guest = window.allGuests.find(g => g.id === guestId);
        if (guest) {
            document.getElementById('guestFullName').value = guest.fullName || guest.name || '';
            document.getElementById('guestPhone').value = guest.phone || '';
            document.getElementById('guestEmail').value = guest.email || '';
            document.getElementById('guestBirthDate').value = guest.birthDate || '';
            document.getElementById('guestPassport').value = guest.passport || '';
            document.getElementById('guestStatus').value = guest.status || 'Активный';
            document.getElementById('guestNotes').value = guest.notes || '';
        }
    }
}

async function saveGuest(guestId) {
    const data = {
        fullName: document.getElementById('guestFullName').value,
        name: document.getElementById('guestFullName').value,
        phone: document.getElementById('guestPhone').value,
        email: document.getElementById('guestEmail').value,
        birthDate: document.getElementById('guestBirthDate').value,
        passport: document.getElementById('guestPassport').value,
        status: document.getElementById('guestStatus').value,
        notes: document.getElementById('guestNotes').value
    };
    
    const url = guestId ? `/api/guests/${guestId}` : '/api/guests';
    const method = guestId ? 'PUT' : 'POST';
    
    try {
        await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        
        closeAllModals();
        loadGuests();
    } catch (error) {
        alert('Ошибка сохранения');
    }
}

function editGuest(id) {
    openGuestModal(id);
}

function viewGuestHistory(id) {
    const guest = window.allGuests.find(g => g.id === id);
    alert(`История гостя: ${guest?.fullName || guest?.name}\nФункция в разработке`);
}

function exportGuests() {
    alert('📥 Экспорт списка гостей...\nФункция в разработке');
}

async function loadServices() {
    try {
        const response = await fetch('/api/services');
        const services = await response.json();
        renderServices(services);
    } catch (error) {
        console.error('Ошибка загрузки услуг:', error);
    }
}

function renderServices(services) {
    const container = document.querySelector('#servicesPage');
    if (!container) return;
    
    container.innerHTML = `
        <div class="page-header">
            <h2>🛎️ Дополнительные услуги</h2>
            <div class="page-actions">
                <button class="btn-primary" onclick="openServiceModal()">
                    <span>➕</span> Добавить услугу
                </button>
            </div>
        </div>
        <div class="services-grid">
            ${services.map(service => `
                <div class="service-card ${service.available ? '' : 'disabled'}">
                    <div class="service-icon">${getServiceIcon(service.category)}</div>
                    <div class="service-info">
                        <h3>${service.name}</h3>
                        <div class="service-category">${service.category}</div>
                        <div class="service-price">${service.price} ₽</div>
                        <div class="service-status">
                            <span class="badge ${service.available ? 'bg-success' : 'bg-danger'}">
                                ${service.available ? 'Доступно' : 'Недоступно'}
                            </span>
                        </div>
                    </div>
                    <div class="service-actions">
                        <button class="btn-secondary btn-sm" onclick="editService(${service.id})">✏️</button>
                        <button class="btn-secondary btn-sm" onclick="toggleService(${service.id})">
                            ${service.available ? '🔴' : '🟢'}
                        </button>
                        <button class="btn-secondary btn-sm" onclick="deleteService(${service.id})">🗑️</button>
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

function getServiceIcon(category) {
    const icons = {
        'Питание': '🍽️',
        'Транспорт': '🚗',
        'Спа': '💆',
        'Бытовые': '🧺',
        'Парковка': '🅿️'
    };
    return icons[category] || '📦';
}

function openServiceModal(serviceId = null) {
    const modal = document.createElement('div');
    modal.className = 'modal active';
    modal.innerHTML = `
        <div class="modal-header">
            <h3>${serviceId ? 'Редактировать' : 'Добавить'} услугу</h3>
            <button class="modal-close" onclick="closeModal(this)">&times;</button>
        </div>
        <div class="modal-body">
            <form id="serviceForm">
                <div class="form-group">
                    <label>Название</label>
                    <input type="text" id="serviceName" required>
                </div>
                <div class="form-group">
                    <label>Категория</label>
                    <select id="serviceCategory">
                        <option value="Питание">Питание</option>
                        <option value="Транспорт">Транспорт</option>
                        <option value="Спа">Спа</option>
                        <option value="Бытовые">Бытовые</option>
                        <option value="Парковка">Парковка</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Цена (₽)</label>
                    <input type="number" id="servicePrice" min="0" required>
                </div>
            </form>
        </div>
        <div class="modal-footer">
            <button class="btn-secondary" onclick="closeModal(this)">Отмена</button>
            <button class="btn-primary" onclick="saveService(${serviceId || 'null'})">Сохранить</button>
        </div>
    `;
    
    document.body.appendChild(modal);
    document.getElementById('modalOverlay').classList.add('active');
    
    if (serviceId) {
        fetch('/api/services').then(r => r.json()).then(services => {
            const service = services.find(s => s.id === serviceId);
            if (service) {
                document.getElementById('serviceName').value = service.name;
                document.getElementById('serviceCategory').value = service.category;
                document.getElementById('servicePrice').value = service.price;
            }
        });
    }
}

async function saveService(serviceId) {
    const data = {
        name: document.getElementById('serviceName').value,
        category: document.getElementById('serviceCategory').value,
        price: parseInt(document.getElementById('servicePrice').value)
    };
    
    const url = serviceId ? `/api/services/${serviceId}` : '/api/services';
    const method = serviceId ? 'PUT' : 'POST';
    
    try {
        await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        
        closeAllModals();
        loadServices();
    } catch (error) {
        alert('Ошибка сохранения');
    }
}

async function toggleService(id) {
    try {
        const response = await fetch('/api/services');
        const services = await response.json();
        const service = services.find(s => s.id === id);
        
        await fetch(`/api/services/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ available: !service.available })
        });
        
        loadServices();
    } catch (error) {
        alert('Ошибка');
    }
}

async function deleteService(id) {
    if (!confirm('Удалить услугу?')) return;
    
    try {
        await fetch(`/api/services/${id}`, { method: 'DELETE' });
        loadServices();
    } catch (error) {
        alert('Ошибка удаления');
    }
}

async function loadStaff() {
    try {
        const response = await fetch('/api/staff');
        const staff = await response.json();
        renderStaff(staff);
    } catch (error) {
        console.error('Ошибка загрузки персонала:', error);
    }
}

function renderStaff(staff) {
    const container = document.querySelector('#staffPage');
    if (!container) return;
    
    const totalSalary = staff.reduce((sum, s) => sum + (s.salary || 0), 0);
    
    container.innerHTML = `
        <div class="page-header">
            <h2>👨‍💼 Управление персоналом</h2>
            <div class="page-actions">
                <button class="btn-primary" onclick="openStaffModal()">
                    <span>➕</span> Добавить сотрудника
                </button>
            </div>
        </div>
        <div class="staff-summary">
            <div class="summary-card">
                <span>👥 Всего сотрудников</span>
                <strong>${staff.length}</strong>
            </div>
            <div class="summary-card">
                <span>💰 Фонд оплаты</span>
                <strong>${totalSalary.toLocaleString()} ₽</strong>
            </div>
        </div>
        <div class="staff-table-wrapper">
            <table class="data-table">
                <thead>
                    <tr>
                        <th>ФИО</th>
                        <th>Должность</th>
                        <th>Отдел</th>
                        <th>Телефон</th>
                        <th>Зарплата</th>
                        <th>Дата найма</th>
                        <th>Статус</th>
                        <th></th>
                    </tr>
                </thead>
                <tbody>
                    ${staff.map(employee => `
                        <tr>
                            <td><strong>${employee.name}</strong></td>
                            <td>${employee.position}</td>
                            <td>${employee.department}</td>
                            <td>${employee.phone}</td>
                            <td>${employee.salary?.toLocaleString()} ₽</td>
                            <td>${formatDate(employee.hireDate)}</td>
                            <td>
                                <span class="badge ${employee.status === 'Работает' ? 'bg-success' : 'bg-secondary'}">
                                    ${employee.status}
                                </span>
                            </td>
                            <td>
                                <button class="btn-secondary btn-sm" onclick="editStaff(${employee.id})">✏️</button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
}

function openStaffModal(staffId = null) {
    const modal = document.createElement('div');
    modal.className = 'modal active';
    modal.innerHTML = `
        <div class="modal-header">
            <h3>${staffId ? 'Редактировать' : 'Добавить'} сотрудника</h3>
            <button class="modal-close" onclick="closeModal(this)">&times;</button>
        </div>
        <div class="modal-body">
            <form id="staffForm">
                <div class="form-row">
                    <div class="form-group">
                        <label>ФИО</label>
                        <input type="text" id="staffName" required>
                    </div>
                    <div class="form-group">
                        <label>Должность</label>
                        <input type="text" id="staffPosition" required>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>Отдел</label>
                        <select id="staffDepartment">
                            <option value="Администрация">Администрация</option>
                            <option value="Ресепшн">Ресепшн</option>
                            <option value="Хозяйственный">Хозяйственный</option>
                            <option value="Безопасность">Безопасность</option>
                            <option value="Ресторан">Ресторан</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Телефон</label>
                        <input type="tel" id="staffPhone">
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>Зарплата (₽)</label>
                        <input type="number" id="staffSalary" min="0" required>
                    </div>
                    <div class="form-group">
                        <label>Дата найма</label>
                        <input type="date" id="staffHireDate" required>
                    </div>
                </div>
            </form>
        </div>
        <div class="modal-footer">
            <button class="btn-secondary" onclick="closeModal(this)">Отмена</button>
            <button class="btn-primary" onclick="saveStaff()">Сохранить</button>
        </div>
    `;
    
    document.body.appendChild(modal);
    document.getElementById('modalOverlay').classList.add('active');
}

async function saveStaff() {
    const data = {
        name: document.getElementById('staffName').value,
        position: document.getElementById('staffPosition').value,
        department: document.getElementById('staffDepartment').value,
        phone: document.getElementById('staffPhone').value,
        salary: parseInt(document.getElementById('staffSalary').value),
        hireDate: document.getElementById('staffHireDate').value
    };
    
    try {
        await fetch('/api/staff', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        
        closeAllModals();
        loadStaff();
    } catch (error) {
        alert('Ошибка сохранения');
    }
}

function editStaff(id) {
    openStaffModal(id);
}

async function loadFinance() {
    try {
        const response = await fetch('/api/finance');
        const finance = await response.json();
        renderFinance(finance);
    } catch (error) {
        console.error('Ошибка загрузки финансов:', error);
    }
}

function renderFinance(finance) {
    const container = document.querySelector('#financePage');
    if (!container) return;
    
    const transactions = finance.transactions || [];
    const income = transactions.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
    const expense = transactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
    const profit = income - expense;
    
    container.innerHTML = `
        <div class="page-header">
            <h2>💰 Финансовый учет</h2>
            <div class="page-actions">
                <button class="btn-primary" onclick="openTransactionModal()">
                    <span>➕</span> Добавить транзакцию
                </button>
            </div>
        </div>
        <div class="finance-summary">
            <div class="finance-card income">
                <span>📈 Доходы</span>
                <strong class="text-success">+${income.toLocaleString()} ₽</strong>
            </div>
            <div class="finance-card expense">
                <span>📉 Расходы</span>
                <strong class="text-danger">-${expense.toLocaleString()} ₽</strong>
            </div>
            <div class="finance-card profit">
                <span>💎 Прибыль</span>
                <strong class="${profit >= 0 ? 'text-success' : 'text-danger'}">${profit.toLocaleString()} ₽</strong>
            </div>
        </div>
        <div class="transactions-list">
            <h3>📋 Последние транзакции</h3>
            ${transactions.slice(-10).reverse().map(t => `
                <div class="transaction-item ${t.type}">
                    <div class="transaction-icon">${t.type === 'income' ? '📈' : '📉'}</div>
                    <div class="transaction-info">
                        <div class="transaction-desc">${t.description || t.category}</div>
                        <div class="transaction-category">${t.category}</div>
                    </div>
                    <div class="transaction-amount ${t.type === 'income' ? 'text-success' : 'text-danger'}">
                        ${t.type === 'income' ? '+' : '-'}${t.amount.toLocaleString()} ₽
                    </div>
                    <div class="transaction-date">${formatDate(t.date)}</div>
                </div>
            `).join('')}
        </div>
    `;
}

function openTransactionModal() {
    const modal = document.createElement('div');
    modal.className = 'modal active';
    modal.innerHTML = `
        <div class="modal-header">
            <h3>Добавить транзакцию</h3>
            <button class="modal-close" onclick="closeModal(this)">&times;</button>
        </div>
        <div class="modal-body">
            <form id="transactionForm">
                <div class="form-group">
                    <label>Тип</label>
                    <select id="transactionType">
                        <option value="income">Доход</option>
                        <option value="expense">Расход</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Категория</label>
                    <select id="transactionCategory">
                        <option value="Проживание">Проживание</option>
                        <option value="Услуги">Услуги</option>
                        <option value="Ресторан">Ресторан</option>
                        <option value="Зарплата">Зарплата</option>
                        <option value="Коммунальные">Коммунальные</option>
                        <option value="Прочее">Прочее</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Сумма (₽)</label>
                    <input type="number" id="transactionAmount" min="0" required>
                </div>
                <div class="form-group">
                    <label>Описание</label>
                    <input type="text" id="transactionDesc">
                </div>
                <div class="form-group">
                    <label>Дата</label>
                    <input type="date" id="transactionDate" value="${new Date().toISOString().split('T')[0]}">
                </div>
            </form>
        </div>
        <div class="modal-footer">
            <button class="btn-secondary" onclick="closeModal(this)">Отмена</button>
            <button class="btn-primary" onclick="saveTransaction()">Сохранить</button>
        </div>
    `;
    
    document.body.appendChild(modal);
    document.getElementById('modalOverlay').classList.add('active');
}

async function saveTransaction() {
    const data = {
        type: document.getElementById('transactionType').value,
        category: document.getElementById('transactionCategory').value,
        amount: parseInt(document.getElementById('transactionAmount').value),
        description: document.getElementById('transactionDesc').value,
        date: document.getElementById('transactionDate').value
    };
    
    try {
        await fetch('/api/finance/transaction', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        
        closeAllModals();
        loadFinance();
    } catch (error) {
        alert('Ошибка сохранения');
    }
}

async function loadReports() {
    try {
        const response = await fetch('/api/reports/summary');
        const report = await response.json();
        renderReports(report);
    } catch (error) {
        console.error('Ошибка загрузки отчетов:', error);
    }
}

function renderReports(report) {
    const container = document.querySelector('#reportsPage');
    if (!container) return;
    
    container.innerHTML = `
        <div class="page-header">
            <h2>📈 Отчеты и аналитика</h2>
            <div class="page-actions">
                <button class="btn-secondary" onclick="exportReport()">
                    <span>📥</span> Экспорт
                </button>
            </div>
        </div>
        <div class="reports-grid">
            <div class="report-card">
                <h3>🚪 Номерной фонд</h3>
                <div class="report-stats">
                    <div class="stat-row"><span>Всего номеров:</span><strong>${report.rooms.total}</strong></div>
                    <div class="stat-row"><span>Занято:</span><strong>${report.rooms.occupied}</strong></div>
                    <div class="stat-row"><span>Свободно:</span><strong>${report.rooms.free}</strong></div>
                    <div class="stat-row highlight"><span>Загрузка:</span><strong>${report.rooms.occupancyRate}%</strong></div>
                </div>
            </div>
            <div class="report-card">
                <h3>💰 Финансы</h3>
                <div class="report-stats">
                    <div class="stat-row"><span>Доходы:</span><strong class="text-success">+${report.finance.totalIncome.toLocaleString()} ₽</strong></div>
                    <div class="stat-row"><span>Расходы:</span><strong class="text-danger">-${report.finance.totalExpense.toLocaleString()} ₽</strong></div>
                    <div class="stat-row highlight"><span>Прибыль:</span><strong>${report.finance.profit.toLocaleString()} ₽</strong></div>
                    <div class="stat-row"><span>Транзакций:</span><strong>${report.finance.transactionsCount}</strong></div>
                </div>
            </div>
            <div class="report-card">
                <h3>👥 Персонал</h3>
                <div class="report-stats">
                    <div class="stat-row"><span>Сотрудников:</span><strong>${report.staff.total}</strong></div>
                    <div class="stat-row"><span>Фонд оплаты:</span><strong>${report.staff.totalSalary.toLocaleString()} ₽</strong></div>
                    <div class="stat-row"><span>Средняя ЗП:</span><strong>${(report.staff.totalSalary / report.staff.total).toFixed(0).toLocaleString()} ₽</strong></div>
                </div>
            </div>
            <div class="report-card">
                <h3>📅 Бронирования</h3>
                <div class="report-stats">
                    <div class="stat-row"><span>Активных:</span><strong>${report.bookings.active}</strong></div>
                    <div class="stat-row"><span>Всего:</span><strong>${report.bookings.total}</strong></div>
                </div>
            </div>
        </div>
    `;
}

function exportReport() {
    alert('📥 Экспорт отчета...');
}

async function loadSettings() {
    try {
        const response = await fetch('/api/settings');
        const settings = await response.json();
        renderSettings(settings);
    } catch (error) {
        console.error('Ошибка загрузки настроек:', error);
    }
}

function renderSettings(settings) {
    const container = document.querySelector('#settingsPage');
    if (!container) return;
    
    container.innerHTML = `
        <div class="page-header">
            <h2>⚙️ Настройки системы</h2>
        </div>
        <div class="settings-container">
            <div class="settings-section">
                <h3>🏨 Информация об отеле</h3>
                <form id="hotelSettingsForm">
                    <div class="form-group"><label>Название отеля</label><input type="text" id="hotelName" value="${settings.hotel?.name || ''}"></div>
                    <div class="form-group"><label>Адрес</label><input type="text" id="hotelAddress" value="${settings.hotel?.address || ''}"></div>
                    <div class="form-row">
                        <div class="form-group"><label>Телефон</label><input type="tel" id="hotelPhone" value="${settings.hotel?.phone || ''}"></div>
                        <div class="form-group"><label>Email</label><input type="email" id="hotelEmail" value="${settings.hotel?.email || ''}"></div>
                    </div>
                    <div class="form-row">
                        <div class="form-group"><label>Время заезда</label><input type="time" id="checkInTime" value="${settings.hotel?.checkInTime || '14:00'}"></div>
                        <div class="form-group"><label>Время выезда</label><input type="time" id="checkOutTime" value="${settings.hotel?.checkOutTime || '12:00'}"></div>
                    </div>
                </form>
            </div>
            <div class="settings-section">
                <h3>🔔 Уведомления</h3>
                <form id="notificationSettingsForm">
                    <div class="form-group"><label class="checkbox"><input type="checkbox" id="emailNotifications" ${settings.notifications?.emailNotifications ? 'checked' : ''}> <span>Email уведомления</span></label></div>
                    <div class="form-group"><label class="checkbox"><input type="checkbox" id="smsNotifications" ${settings.notifications?.smsNotifications ? 'checked' : ''}> <span>SMS уведомления</span></label></div>
                    <div class="form-group"><label>Email для уведомлений</label><input type="email" id="notificationEmail" value="${settings.notifications?.emailAddress || ''}"></div>
                </form>
            </div>
            <div class="settings-section">
                <h3>💵 Ценообразование</h3>
                <form id="pricingSettingsForm">
                    <div class="form-row">
                        <div class="form-group"><label>Валюта</label><select id="currency"><option value="RUB" ${settings.pricing?.currency === 'RUB' ? 'selected' : ''}>RUB (₽)</option><option value="USD">USD ($)</option><option value="EUR">EUR (€)</option></select></div>
                        <div class="form-group"><label>Сезонный коэффициент</label><input type="number" id="seasonalMultiplier" value="${settings.pricing?.seasonalMultiplier || 1.2}" step="0.1" min="0.5" max="3"></div>
                    </div>
                </form>
            </div>
            <div class="settings-actions">
                <button class="btn-primary" onclick="saveAllSettings()">💾 Сохранить настройки</button>
                <button class="btn-secondary" onclick="resetSettings()">🔄 Сбросить</button>
            </div>
        </div>
    `;
}

async function saveAllSettings() {
    const settings = {
        hotel: {
            name: document.getElementById('hotelName')?.value,
            address: document.getElementById('hotelAddress')?.value,
            phone: document.getElementById('hotelPhone')?.value,
            email: document.getElementById('hotelEmail')?.value,
            checkInTime: document.getElementById('checkInTime')?.value,
            checkOutTime: document.getElementById('checkOutTime')?.value
        },
        notifications: {
            emailNotifications: document.getElementById('emailNotifications')?.checked,
            smsNotifications: document.getElementById('smsNotifications')?.checked,
            emailAddress: document.getElementById('notificationEmail')?.value
        },
        pricing: {
            currency: document.getElementById('currency')?.value,
            seasonalMultiplier: parseFloat(document.getElementById('seasonalMultiplier')?.value)
        }
    };
    
    try {
        await fetch('/api/settings', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(settings)
        });
        alert('✅ Настройки сохранены!');
    } catch (error) {
        alert('❌ Ошибка сохранения');
    }
}

async function resetSettings() {
    if (!confirm('Сбросить настройки?')) return;
    loadSettings();
}

function closeModal(btn) {
    const modal = btn.closest('.modal');
    if (modal) modal.remove();
    document.getElementById('modalOverlay').classList.remove('active');
}

window.editRoom = function(roomId) { openRoomModal(roomId); };
window.cancelBooking = async function(bookingId) {
    if (!AuthModule.hasPermission('cancel_bookings')) { alert('Недостаточно прав'); return; }
    if (!confirm('Отменить бронирование?')) return;
    try {
        await fetch(`/api/bookings/${bookingId}/cancel`, { method: 'PUT' });
        AuthModule.logAction('booking_cancelled', { bookingId });
        await loadAllData();
    } catch (error) { alert('Ошибка отмены'); }
};
window.openGuestModal = openGuestModal;
window.editGuest = editGuest;
window.viewGuestHistory = viewGuestHistory;
window.exportGuests = exportGuests;
window.saveGuest = saveGuest;
window.filterGuests = filterGuests;
window.openServiceModal = openServiceModal;
window.editService = openServiceModal;
window.toggleService = toggleService;
window.deleteService = deleteService;
window.saveService = saveService;
window.openStaffModal = openStaffModal;
window.saveStaff = saveStaff;
window.editStaff = editStaff;
window.openTransactionModal = openTransactionModal;
window.saveTransaction = saveTransaction;
window.exportReport = exportReport;
window.saveAllSettings = saveAllSettings;
window.resetSettings = resetSettings;
window.closeModal = closeModal;

setInterval(() => {
    if (!AuthModule.checkSession() && document.getElementById('mainScreen').classList.contains('active')) {
        alert('Сессия истекла. Войдите снова.');
        showLoginScreen();
    }
}, 60000);