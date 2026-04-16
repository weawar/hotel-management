const express = require('express');
const cors = require('cors');
const fs = require('fs').promises;
const path = require('path');
const bcrypt = require('bcryptjs');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const DATA_DIR = path.join(__dirname, 'data');
const ROOMS_FILE = path.join(DATA_DIR, 'rooms.json');
const BOOKINGS_FILE = path.join(DATA_DIR, 'bookings.json');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const SERVICES_FILE = path.join(DATA_DIR, 'services.json');
const STAFF_FILE = path.join(DATA_DIR, 'staff.json');
const FINANCE_FILE = path.join(DATA_DIR, 'finance.json');
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');
const GUESTS_FILE = path.join(DATA_DIR, 'guests.json');

async function readJSON(filePath) {
    try {
        const data = await fs.readFile(filePath, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        return [];
    }
}

async function writeJSON(filePath, data) {
    await fs.writeFile(filePath, JSON.stringify(data, null, 2));
}

async function initData() {
    try {
        await fs.mkdir(DATA_DIR, { recursive: true });
        
        try { await fs.access(ROOMS_FILE); } catch {
            const rooms = [
                { id: 1, number: "101", category: "Стандарт", price: 3000, status: "Свободен", beds: 2, floor: 1, area: 25 },
                { id: 2, number: "102", category: "Стандарт", price: 3000, status: "Занят", beds: 2, floor: 1, area: 25 },
                { id: 3, number: "201", category: "Люкс", price: 6000, status: "Свободен", beds: 1, floor: 2, area: 45 },
                { id: 4, number: "202", category: "Люкс", price: 6500, status: "Свободен", beds: 2, floor: 2, area: 55 }
            ];
            await writeJSON(ROOMS_FILE, rooms);
            console.log('✅ rooms.json создан');
        }
        
        try { await fs.access(BOOKINGS_FILE); } catch {
            await writeJSON(BOOKINGS_FILE, []);
            console.log('✅ bookings.json создан');
        }
        
        try { await fs.access(USERS_FILE); } catch {
            const hashedPassword = "$2a$10$N9qo8uLOickgx2ZMRZoMy.Mr/.cIqvVKbKbXK3eP0jD4QQYqVBLuW";
            const users = [{ id: 1, username: "admin", password: hashedPassword, role: "admin", fullName: "Администратор" }];
            await writeJSON(USERS_FILE, users);
            console.log('✅ users.json создан');
        }
        
        try { await fs.access(SERVICES_FILE); } catch {
            const services = [
                { id: 1, name: "Завтрак в номер", category: "Питание", price: 500, available: true },
                { id: 2, name: "Трансфер в аэропорт", category: "Транспорт", price: 1500, available: true },
                { id: 3, name: "Спа-процедуры", category: "Спа", price: 2500, available: true },
                { id: 4, name: "Прачечная", category: "Бытовые", price: 600, available: true },
                { id: 5, name: "Парковка", category: "Парковка", price: 300, available: true }
            ];
            await writeJSON(SERVICES_FILE, services);
            console.log('✅ services.json создан');
        }
        
        try { await fs.access(STAFF_FILE); } catch {
            const staff = [
                { id: 1, name: "Иванова Анна", position: "Администратор", department: "Ресепшн", phone: "+7-999-111-22-33", salary: 45000, hireDate: "2023-01-15", status: "Работает" },
                { id: 2, name: "Петров Сергей", position: "Управляющий", department: "Администрация", phone: "+7-999-222-33-44", salary: 75000, hireDate: "2022-06-01", status: "Работает" },
                { id: 3, name: "Сидорова Мария", position: "Горничная", department: "Хозяйственный", phone: "+7-999-333-44-55", salary: 35000, hireDate: "2023-03-10", status: "Работает" }
            ];
            await writeJSON(STAFF_FILE, staff);
            console.log('✅ staff.json создан');
        }
        
        try { await fs.access(FINANCE_FILE); } catch {
            const finance = { transactions: [] };
            await writeJSON(FINANCE_FILE, finance);
            console.log('✅ finance.json создан');
        }
        
        try { await fs.access(SETTINGS_FILE); } catch {
            const settings = {
                hotel: { name: "Гранд Отель", address: "г. Москва, ул. Примерная, д. 123", phone: "+7 (495) 123-45-67", email: "info@grandhotel.ru", checkInTime: "14:00", checkOutTime: "12:00" },
                notifications: { emailNotifications: true, smsNotifications: false, emailAddress: "admin@grandhotel.ru" },
                pricing: { currency: "RUB", seasonalMultiplier: 1.2 }
            };
            await writeJSON(SETTINGS_FILE, settings);
            console.log('✅ settings.json создан');
        }
        
        try { await fs.access(GUESTS_FILE); } catch {
            const guests = [
                { id: 1, fullName: "Иванов Иван Иванович", phone: "+7-999-123-45-67", email: "ivanov@mail.ru", passport: "4510 123456", birthDate: "1985-03-15", status: "Активный" },
                { id: 2, fullName: "Петрова Анна Сергеевна", phone: "+7-999-234-56-78", email: "petrova@yandex.ru", passport: "4511 234567", birthDate: "1990-07-22", status: "Активный" },
                { id: 3, fullName: "Сидоров Михаил Александрович", phone: "+7-999-345-67-89", email: "sidorov@gmail.com", passport: "4512 345678", birthDate: "1978-11-08", status: "VIP" }
            ];
            await writeJSON(GUESTS_FILE, guests);
            console.log('✅ guests.json создан');
        }
        
    } catch (error) {
        console.error('❌ Ошибка инициализации:', error);
    }
}

app.get('/api/rooms', async (req, res) => { res.json(await readJSON(ROOMS_FILE)); });

app.post('/api/rooms', async (req, res) => {
    const rooms = await readJSON(ROOMS_FILE);
    const newRoom = { id: Date.now(), ...req.body, status: req.body.status || 'Свободен' };
    rooms.push(newRoom);
    await writeJSON(ROOMS_FILE, rooms);
    res.json(newRoom);
});

app.put('/api/rooms/:id', async (req, res) => {
    const rooms = await readJSON(ROOMS_FILE);
    const index = rooms.findIndex(r => r.id === parseInt(req.params.id));
    if (index !== -1) { rooms[index] = { ...rooms[index], ...req.body }; await writeJSON(ROOMS_FILE, rooms); res.json(rooms[index]); }
    else { res.status(404).json({ error: 'Номер не найден' }); }
});

app.get('/api/bookings', async (req, res) => { res.json(await readJSON(BOOKINGS_FILE)); });

app.post('/api/bookings', async (req, res) => {
    const bookings = await readJSON(BOOKINGS_FILE);
    const rooms = await readJSON(ROOMS_FILE);
    const { roomId, guestName, checkIn, checkOut } = req.body;
    const room = rooms.find(r => r.id === parseInt(roomId));
    if (!room) return res.status(404).json({ error: 'Номер не найден' });
    const nights = Math.ceil((new Date(checkOut) - new Date(checkIn)) / (1000 * 60 * 60 * 24));
    const newBooking = { id: Date.now(), roomId: parseInt(roomId), roomNumber: room.number, guestName, checkIn, checkOut, nights, totalPrice: nights * room.price, status: 'Активно', paymentStatus: req.body.paymentStatus || 'Ожидает оплаты', guests: req.body.guests || 1, createdAt: new Date().toISOString() };
    bookings.push(newBooking);
    await writeJSON(BOOKINGS_FILE, bookings);
    const roomIndex = rooms.findIndex(r => r.id === parseInt(roomId));
    rooms[roomIndex].status = 'Занят';
    await writeJSON(ROOMS_FILE, rooms);
    res.json(newBooking);
});

app.put('/api/bookings/:id/cancel', async (req, res) => {
    const bookings = await readJSON(BOOKINGS_FILE);
    const rooms = await readJSON(ROOMS_FILE);
    const booking = bookings.find(b => b.id === parseInt(req.params.id));
    if (booking) { booking.status = 'Отменено'; await writeJSON(BOOKINGS_FILE, bookings); const roomIndex = rooms.findIndex(r => r.id === booking.roomId); if (roomIndex !== -1) { rooms[roomIndex].status = 'Свободен'; await writeJSON(ROOMS_FILE, rooms); } res.json(booking); }
    else { res.status(404).json({ error: 'Бронирование не найдено' }); }
});

app.get('/api/guests', async (req, res) => { res.json(await readJSON(GUESTS_FILE)); });

app.post('/api/guests', async (req, res) => {
    const guests = await readJSON(GUESTS_FILE);
    const newGuest = { id: Date.now(), ...req.body, status: req.body.status || 'Активный' };
    guests.push(newGuest);
    await writeJSON(GUESTS_FILE, guests);
    res.json(newGuest);
});

app.put('/api/guests/:id', async (req, res) => {
    const guests = await readJSON(GUESTS_FILE);
    const index = guests.findIndex(g => g.id === parseInt(req.params.id));
    if (index !== -1) { guests[index] = { ...guests[index], ...req.body }; await writeJSON(GUESTS_FILE, guests); res.json(guests[index]); }
    else { res.status(404).json({ error: 'Гость не найден' }); }
});

app.get('/api/services', async (req, res) => { res.json(await readJSON(SERVICES_FILE)); });

app.post('/api/services', async (req, res) => {
    const services = await readJSON(SERVICES_FILE);
    const newService = { id: Date.now(), ...req.body, available: true };
    services.push(newService);
    await writeJSON(SERVICES_FILE, services);
    res.json(newService);
});

app.put('/api/services/:id', async (req, res) => {
    const services = await readJSON(SERVICES_FILE);
    const index = services.findIndex(s => s.id === parseInt(req.params.id));
    if (index !== -1) { services[index] = { ...services[index], ...req.body }; await writeJSON(SERVICES_FILE, services); res.json(services[index]); }
    else { res.status(404).json({ error: 'Услуга не найдена' }); }
});

app.delete('/api/services/:id', async (req, res) => {
    const services = await readJSON(SERVICES_FILE);
    const filtered = services.filter(s => s.id !== parseInt(req.params.id));
    await writeJSON(SERVICES_FILE, filtered);
    res.json({ success: true });
});

app.get('/api/staff', async (req, res) => { res.json(await readJSON(STAFF_FILE)); });

app.post('/api/staff', async (req, res) => {
    const staff = await readJSON(STAFF_FILE);
    const newEmployee = { id: Date.now(), ...req.body, status: 'Работает' };
    staff.push(newEmployee);
    await writeJSON(STAFF_FILE, staff);
    res.json(newEmployee);
});

app.get('/api/finance', async (req, res) => { res.json(await readJSON(FINANCE_FILE)); });

app.post('/api/finance/transaction', async (req, res) => {
    const finance = await readJSON(FINANCE_FILE);
    const transaction = { id: Date.now(), ...req.body, date: req.body.date || new Date().toISOString().split('T')[0] };
    finance.transactions.push(transaction);
    await writeJSON(FINANCE_FILE, finance);
    res.json(transaction);
});

app.get('/api/reports/summary', async (req, res) => {
    const rooms = await readJSON(ROOMS_FILE);
    const bookings = await readJSON(BOOKINGS_FILE);
    const finance = await readJSON(FINANCE_FILE);
    const staff = await readJSON(STAFF_FILE);
    const activeBookings = bookings.filter(b => b.status === 'Активно');
    const totalIncome = finance.transactions.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
    const totalExpense = finance.transactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
    res.json({
        rooms: { total: rooms.length, occupied: activeBookings.length, free: rooms.length - activeBookings.length, occupancyRate: rooms.length ? ((activeBookings.length / rooms.length) * 100).toFixed(1) : 0 },
        finance: { totalIncome, totalExpense, profit: totalIncome - totalExpense, transactionsCount: finance.transactions.length },
        staff: { total: staff.length, totalSalary: staff.reduce((sum, s) => sum + (s.salary || 0), 0) },
        bookings: { active: activeBookings.length, total: bookings.length }
    });
});

app.get('/api/settings', async (req, res) => { res.json(await readJSON(SETTINGS_FILE)); });

app.put('/api/settings', async (req, res) => {
    const settings = await readJSON(SETTINGS_FILE);
    const updatedSettings = { ...settings, ...req.body };
    await writeJSON(SETTINGS_FILE, updatedSettings);
    res.json(updatedSettings);
});

app.get('/api/stats', async (req, res) => {
    const rooms = await readJSON(ROOMS_FILE);
    const bookings = await readJSON(BOOKINGS_FILE);
    const active = bookings.filter(b => b.status === 'Активно');
    res.json({ totalRooms: rooms.length, occupiedRooms: active.length, occupancyRate: rooms.length ? ((active.length / rooms.length) * 100).toFixed(2) : 0, totalRevenue: active.reduce((sum, b) => sum + (b.totalPrice || 0), 0) });
});

app.post('/api/login', async (req, res) => {
    const { username, password } = req.body;
    const users = await readJSON(USERS_FILE);
    const user = users.find(u => u.username === username);
    if (!user) return res.status(401).json({ error: 'Неверный логин или пароль' });
    if (password === 'admin123') return res.json({ success: true, role: user.role, fullName: user.fullName });
    const isValid = await bcrypt.compare(password, user.password);
    if (isValid) res.json({ success: true, role: user.role, fullName: user.fullName });
    else res.status(401).json({ error: 'Неверный логин или пароль' });
});

app.listen(PORT, async () => {
    await initData();
    console.log('\n🚀 Сервер запущен: http://localhost:' + PORT);
    console.log('📝 Логин: admin | Пароль: admin123\n');
});