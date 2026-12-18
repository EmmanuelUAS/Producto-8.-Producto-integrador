import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
dotenv.config({ path: fileURLToPath(new URL('.env', import.meta.url)) });
import express from 'express';
import cors from 'cors';
import { MongoClient, ObjectId } from 'mongodb';
import nodemailer from 'nodemailer';
import crypto from 'node:crypto';

const app = express();
const port = process.env.PORT || 4000;
const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
const dbName = process.env.MONGODB_DB || 'cocina_economica';
const appUrl = process.env.APP_URL || 'http://localhost:5173';

const ORDER_STATUSES = ['pendiente', 'en_proceso', 'terminado', 'cancelado'];
const STOCK_STATUSES = ['en_proceso', 'terminado'];
const PAYMENT_METHODS = ['efectivo', 'tarjeta', 'transferencia'];

let db;
let mailTransporter;

const client = new MongoClient(mongoUri);

function getMailTransporter() {
  if (mailTransporter) return mailTransporter;

  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = String(process.env.SMTP_PASS || '').replace(/\s/g, '');

  if (!host || !user || !pass) {
    throw new Error('Configura SMTP_HOST, SMTP_PORT, SMTP_USER y SMTP_PASS para enviar correos.');
  }
  if (pass.length !== 16) {
    throw new Error('SMTP_PASS debe ser la contraseña de aplicación de Google de 16 caracteres, sin espacios.');
  }

  mailTransporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  return mailTransporter;
}

async function sendRecoveryEmail(employee) {
  const from = process.env.SMTP_FROM || process.env.SMTP_USER;
  const transporter = getMailTransporter();

  await transporter.sendMail({
    from,
    to: employee.email,
    subject: 'Recuperacion de acceso - Mayel Cocina Economica',
    text: [
      `Hola ${employee.name},`,
      '',
      'Recibimos una solicitud para recuperar tu acceso al sistema Mayel Cocina Economica.',
      `Puedes volver a iniciar sesion desde: ${appUrl}`,
      '',
      `Usuario registrado: ${employee.name}`,
      `Correo registrado: ${employee.email}`,
      '',
      'Si no solicitaste este correo, puedes ignorarlo.',
    ].join('\n'),
  });
}

function parseReportDate(value, fallback = new Date()) {
  if (!value) return fallback;

  const dateOnlyMatch = String(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnlyMatch) {
    const [, year, month, day] = dateOnlyMatch.map(Number);
    const parsed = new Date(year, month - 1, day);
    if (parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === day) return parsed;
    throw new RangeError('La fecha indicada no es válida.');
  }

  const isoDate = new Date(value);
  if (!Number.isNaN(isoDate.getTime())) return isoDate;

  const parts = String(value).split('/');
  if (parts.length === 3) {
    const [day, month, year] = parts.map(Number);
    const parsed = new Date(year, month - 1, day);
    if (!Number.isNaN(parsed.getTime()) && parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === day) return parsed;
  }

  throw new RangeError('La fecha indicada no es válida.');
}

function endOfDay(date) {
  const nextDate = new Date(date);
  nextDate.setHours(23, 59, 59, 999);
  return nextDate;
}

function toObjectId(value) {
  return ObjectId.isValid(value) ? new ObjectId(value) : null;
}

function handleRouteError(res, error, message) {
  if (error instanceof RangeError) {
    return res.status(400).json({ message: error.message });
  }
  console.error(error);
  return res.status(500).json({ message });
}

function formatMoney(value) {
  return Number(value || 0).toFixed(2);
}

function escapeCsv(value) {
  const text = String(value ?? '');
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

function toCsv(rows) {
  const headers = ['Fecha', 'Cliente', 'Estado', 'Platillo', 'Cantidad', 'Precio', 'Subtotal', 'Total pedido'];

  const lines = rows.map((row) =>
    [
      row.date,
      row.customerName,
      row.status,
      row.dish,
      row.quantity,
      formatMoney(row.price),
      formatMoney(row.subtotal),
      formatMoney(row.orderTotal),
    ]
      .map(escapeCsv)
      .join(',')
  );

  return [headers.join(','), ...lines].join('\n');
}

function getDateRange(query) {
  const today = new Date();
  const defaultStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const defaultEnd = today;
  const startDate = parseReportDate(query.startDate, defaultStart);
  const endDate = endOfDay(parseReportDate(query.endDate, defaultEnd));

  if (startDate > endDate) throw new RangeError('La fecha inicial debe ser anterior o igual a la fecha final.');

  return { startDate, endDate };
}

function localDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function getReportGroupKey(date, type) {
  if (type === 'month') {
    return localDateKey(date).slice(0, 7);
  }

  if (type === 'week') {
    const weekDate = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const weekday = weekDate.getUTCDay() || 7;
    weekDate.setUTCDate(weekDate.getUTCDate() + 4 - weekday);
    const yearStart = new Date(Date.UTC(weekDate.getUTCFullYear(), 0, 1));
    const week = Math.ceil((((weekDate - yearStart) / 86400000) + 1) / 7);
    return `${weekDate.getUTCFullYear()}-S${String(week).padStart(2, '0')}`;
  }

  return localDateKey(date);
}

function normalizeOrderItems(items) {
  return items.map((item) => {
    const value = item && typeof item === 'object' ? item : {};
    const price = Number(value.price || 0);
    const quantity = Number(value.quantity || 0);

    return {
      dish: String(value.dish || '').trim(),
      price,
      quantity,
      subtotal: Math.round(price * quantity * 100) / 100,
    };
  });
}

function hasValidOrderItems(items) {
  return items.length > 0 && items.every((item) =>
    item.dish && Number.isFinite(item.price) && item.price >= 0 &&
    Number.isInteger(item.quantity) && item.quantity > 0
  );
}

function buildOrderPayload(body, existingOrder = {}) {
  const items = Array.isArray(body.items) ? normalizeOrderItems(body.items) : existingOrder.items || [];
  const status = ORDER_STATUSES.includes(body.status) ? body.status : existingOrder.status || 'pendiente';
  const paymentMethod = PAYMENT_METHODS.includes(body.paymentMethod)
    ? body.paymentMethod
    : existingOrder.paymentMethod || 'efectivo';

  return {
    customerName: String(body.customerName ?? existingOrder.customerName ?? '').trim(),
    date: parseReportDate(body.date, existingOrder.date || new Date()),
    status,
    paymentMethod,
    items,
    total: items.reduce((sum, item) => sum + Number(item.subtotal || 0), 0),
  };
}

function buildOrderMatch(query) {
  const match = {};

  if (query.customer) {
    const customer = String(query.customer).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    match.customerName = { $regex: customer, $options: 'i' };
  }

  if (ORDER_STATUSES.includes(query.status)) {
    match.status = query.status;
  }

  if (query.startDate || query.endDate) {
    const { startDate, endDate } = getDateRange(query);
    match.date = { $gte: startDate, $lte: endDate };
  }

  return match;
}

async function adjustInventoryForOrder(order, direction) {
  for (const item of order.items || []) {
    const dish = await db.collection('dishes').findOne({
      name: item.dish,
    });

    for (const recipeItem of dish?.ingredients || []) {
      const ingredientMatch = recipeItem.ingredientId && ObjectId.isValid(recipeItem.ingredientId)
        ? { _id: new ObjectId(recipeItem.ingredientId) }
        : { name: recipeItem.name };

      await db.collection('ingredients').updateOne(ingredientMatch, {
        $inc: {
          currentStock: Number(recipeItem.quantity || 0) * Number(item.quantity || 0) * direction,
        },
        $set: { updatedAt: new Date() },
      });
    }
  }
}

async function syncOrderStock(previousOrder, nextOrder) {
  if (previousOrder?.stockApplied) {
    await adjustInventoryForOrder(previousOrder, 1);
  }

  const shouldApplyStock = STOCK_STATUSES.includes(nextOrder.status);
  if (shouldApplyStock) {
    await adjustInventoryForOrder(nextOrder, -1);
  }

  return shouldApplyStock;
}

async function buildSalesReport(query) {
  const { startDate, endDate } = getDateRange(query);
  const reportType = ['day', 'week', 'month'].includes(query.type) ? query.type : 'day';
  const orders = await db
    .collection('orders')
    .find({
      date: {
        $gte: startDate,
        $lte: endDate,
      },
      status: { $ne: 'cancelado' },
    })
    .sort({ date: 1 })
    .toArray();

  const totalSales = orders.reduce((sum, order) => sum + Number(order.total || 0), 0);
  const totalItems = orders.reduce(
    (sum, order) => sum + (order.items || []).reduce((itemSum, item) => itemSum + Number(item.quantity || 0), 0),
    0
  );
  const customers = new Set(orders.map((order) => order.customerName).filter(Boolean));

  const salesByDate = new Map();
  const dishTotals = new Map();
  const csvRows = [];

  orders.forEach((order) => {
    const dateKey = getReportGroupKey(order.date, reportType);
    salesByDate.set(dateKey, (salesByDate.get(dateKey) || 0) + Number(order.total || 0));

    (order.items || []).forEach((item) => {
      const current = dishTotals.get(item.dish) || { name: item.dish, quantity: 0, sales: 0 };
      current.quantity += Number(item.quantity || 0);
      current.sales += Number(item.subtotal || 0);
      dishTotals.set(item.dish, current);
      csvRows.push({
        date: dateKey,
        customerName: order.customerName,
        status: order.status,
        dish: item.dish,
        quantity: item.quantity,
        price: item.price,
        subtotal: item.subtotal,
        orderTotal: order.total,
      });
    });
  });

  return {
    range: {
      startDate: localDateKey(startDate),
      endDate: localDateKey(endDate),
    },
    summary: {
      totalSales,
      orderCount: orders.length,
      averageTicket: orders.length ? totalSales / orders.length : 0,
      customerCount: customers.size,
      totalItems,
    },
    salesByDate: Array.from(salesByDate, ([date, sales]) => ({ date, sales })),
    topDishes: Array.from(dishTotals.values()).sort((a, b) => b.quantity - a.quantity).slice(0, 5),
    orders: orders.map((order) => ({
      id: order._id,
      customerName: order.customerName,
      date: order.date,
      status: order.status || 'pendiente',
      total: Number(order.total || 0),
      items: Array.isArray(order.items) ? order.items : [],
    })),
    csvRows,
  };
}

async function seedCollection(collectionName, rows) {
  const count = await db.collection(collectionName).countDocuments();
  if (count > 0) return;

  await db.collection(collectionName).insertMany(rows.map((row) => ({ ...row, createdAt: new Date() })));
}

async function seedMissingByName(collectionName, rows) {
  for (const row of rows) {
    await db.collection(collectionName).updateOne(
      { name: row.name },
      {
        $setOnInsert: {
          ...row,
          createdAt: new Date(),
        },
      },
      { upsert: true }
    );
  }
}

async function seedData() {
  await seedCollection('ingredients', [
    { name: 'Pollo', unit: 'kg', currentStock: 20, minStock: 10 },
    { name: 'Frijol', unit: 'kg', currentStock: 18, minStock: 10 },
    { name: 'Tortilla', unit: 'kg', currentStock: 15, minStock: 10 },
    { name: 'Pasta', unit: 'kg', currentStock: 12, minStock: 10 },
    { name: 'Arroz', unit: 'kg', currentStock: 8, minStock: 10 },
    { name: 'Cebolla', unit: 'kg', currentStock: 0, minStock: 10 },
    { name: 'Chile poblano', unit: 'kg', currentStock: 2, minStock: 5 },
  ]);

  const defaultDishes = [
    {
      name: 'Enchiladas',
      price: 70,
      image: 'https://images.unsplash.com/photo-1676081986290-ac79c2968c3f?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixlib=rb-4.1.0&q=80&w=400',
      isActive: true,
      ingredients: [{ name: 'Tortilla', quantity: 0.2, unit: 'kg' }],
    },
    {
      name: 'Tacos dorados',
      price: 65,
      image: 'https://images.unsplash.com/photo-1619684269835-152b5bcdad79?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixlib=rb-4.1.0&q=80&w=400',
      isActive: true,
      ingredients: [{ name: 'Tortilla', quantity: 0.15, unit: 'kg' }],
    },
    {
      name: 'Chiles rellenos',
      price: 65,
      image: 'https://images.unsplash.com/photo-1708536892634-18ccb18cd513?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixlib=rb-4.1.0&q=80&w=400',
      isActive: true,
      ingredients: [{ name: 'Chile poblano', quantity: 0.25, unit: 'kg' }],
    },
  ];

  const defaultDrinks = [
    {
      name: 'Agua de jamaica',
      price: 25,
      image: 'https://images.unsplash.com/photo-1621263764928-df1444c5e859?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixlib=rb-4.1.0&q=80&w=400',
      isActive: true,
      ingredients: [],
    },
    {
      name: 'Agua de horchata',
      price: 25,
      image: 'https://images.unsplash.com/photo-1544145945-f90425340c7e?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixlib=rb-4.1.0&q=80&w=400',
      isActive: true,
      ingredients: [],
    },
    {
      name: 'Refresco',
      price: 22,
      image: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixlib=rb-4.1.0&q=80&w=400',
      isActive: true,
      ingredients: [],
    },
    {
      name: 'Cafe de olla',
      price: 20,
      image: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixlib=rb-4.1.0&q=80&w=400',
      isActive: true,
      ingredients: [],
    },
  ];

  await seedCollection('dishes', [...defaultDishes, ...defaultDrinks]);
  await seedMissingByName('dishes', defaultDrinks);

  await seedCollection('employees', [
    { name: 'Empleado Admin', email: 'admin@mayel.local', role: 'admin', isActive: true },
    { name: 'Caja Principal', email: 'caja@mayel.local', role: 'caja', isActive: true },
    { name: 'Cocina', email: 'cocina@mayel.local', role: 'cocina', isActive: true },
  ]);

  await db.collection('settings').updateOne(
    { key: 'system' },
    {
      $setOnInsert: {
        key: 'system',
        businessName: 'Mayel Cocina Economica',
        taxRate: 0,
        currency: 'MXN',
        lowStockAlert: true,
        dashboardTitle: '¡Bienvenido, Empleado!',
        dashboardSubtitle: 'Aquí tienes un resumen de la información importante.',
        dashboardCards: [
          { label: 'Pedidos de hoy', value: '0', color: 'green' },
          { label: 'Ventas de hoy', value: '$0.00', color: 'orange' },
          { label: 'Pedidos no vendidos', value: '0', color: 'yellow' },
          { label: 'Clientes atendidos', value: '0', color: 'green' },
        ],
        dashboardRecentTitle: 'Pedidos recientes',
        dashboardPendingTitle: 'Pedidos no vendidos',
        dashboardRecentOrders: [],
        dashboardPendingOrders: [],
        updatedAt: new Date(),
      },
    },
    { upsert: true }
  );
}

app.use(cors());
app.use(express.json());

app.get('/api/health', async (_req, res) => {
  try {
    await db.command({ ping: 1 });
    res.json({ ok: true, database: dbName });
  } catch (error) {
    console.error('No se pudo verificar MongoDB:', error);
    res.status(503).json({ ok: false, database: dbName, message: 'MongoDB no está disponible.' });
  }
});

function hashPassword(password) {
  return crypto.scryptSync(password, 'mayel-cocina-auth-v1', 64).toString('hex');
}

app.get('/api/auth/username', async (_req, res) => {
  const credentials = await db.collection('settings').findOne({ key: 'auth' });
  res.json({ username: credentials?.username || 'Mayel' });
});

app.post('/api/auth/login', async (req, res) => {
  const user = String(req.body.user || '').trim();
  const password = String(req.body.password || '');
  const credentials = await db.collection('settings').findOne({ key: 'auth' });
  const username = credentials?.username || 'Mayel';
  if (user.toLowerCase() !== username.toLowerCase() || hashPassword(password) !== (credentials?.passwordHash || hashPassword('Cocina'))) {
    return res.status(401).json({ message: 'Usuario o contraseña incorrectos.' });
  }
  res.json({ user: username });
});

app.post('/api/auth/change-username', async (req, res) => {
  const currentUser = String(req.body.currentUser || '').trim();
  const currentPassword = String(req.body.currentPassword || '');
  const newUsername = String(req.body.newUsername || '').trim();
  if (!/^[\p{L}\p{N}._-]{3,32}$/u.test(newUsername)) {
    return res.status(400).json({ message: 'El usuario debe tener entre 3 y 32 caracteres (letras, números, punto, guion o guion bajo).' });
  }
  const credentials = await db.collection('settings').findOne({ key: 'auth' });
  const username = credentials?.username || 'Mayel';
  if (currentUser.toLowerCase() !== username.toLowerCase() || hashPassword(currentPassword) !== (credentials?.passwordHash || hashPassword('Cocina'))) {
    return res.status(401).json({ message: 'Usuario actual o contraseña incorrectos.' });
  }
  await db.collection('settings').updateOne(
    { key: 'auth' },
    { $set: { username: newUsername, passwordHash: credentials?.passwordHash || hashPassword(currentPassword), updatedAt: new Date() } },
    { upsert: true }
  );
  res.json({ user: newUsername, message: 'Nombre de usuario actualizado.' });
});

app.post('/api/auth/reset-password', async (req, res) => {
  const token = String(req.body.token || '');
  const password = String(req.body.password || '');
  if (password.length < 6) return res.status(400).json({ message: 'La contraseña debe tener al menos 6 caracteres.' });
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const credentials = await db.collection('settings').findOne({ key: 'auth', resetTokenHash: tokenHash, resetExpiresAt: { $gt: new Date() } });
  if (!credentials) return res.status(400).json({ message: 'El enlace venció o no es válido. Solicita otro.' });
  await db.collection('settings').updateOne({ key: 'auth' }, { $set: { passwordHash: hashPassword(password), updatedAt: new Date() }, $unset: { resetTokenHash: '', resetExpiresAt: '' } });
  res.json({ message: 'Contraseña actualizada.' });
});

app.post('/api/auth/recover-password', async (req, res) => {
  try {
    const identifier = String(req.body.identifier || req.body.email || req.body.user || '').trim();
    const recoveryEmail = String(process.env.AUTH_EMAIL || process.env.SMTP_USER || '').trim().toLowerCase();
    const credentials = await db.collection('settings').findOne({ key: 'auth' });
    const username = credentials?.username || 'Mayel';
    const isUsername = identifier.toLowerCase() === username.toLowerCase();
    const isRecoveryEmail = identifier.toLowerCase() === recoveryEmail;
    if (!isUsername && !isRecoveryEmail) return res.status(400).json({ message: 'Ingresa el usuario actual o el Gmail configurado para la cuenta.' });
    if (!recoveryEmail || !/^[^\s@]+@gmail\.com$/i.test(recoveryEmail)) return res.status(500).json({ message: 'Configura AUTH_EMAIL con el Gmail que recibirá la recuperación.' });
    const token = crypto.randomBytes(32).toString('hex');
    await db.collection('settings').updateOne({ key: 'auth' }, { $set: { resetTokenHash: crypto.createHash('sha256').update(token).digest('hex'), resetExpiresAt: new Date(Date.now() + 30 * 60 * 1000) } }, { upsert: true });
    await getMailTransporter().sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER, to: recoveryEmail, subject: 'Restablecer contraseña - Mayel Cocina Económica', text: `Usuario de acceso: ${username}.\n\nRecibimos una solicitud para cambiar tu contraseña. Abre este enlace dentro de 30 minutos:\n\n${appUrl}/?token=${token}\n\nSi no lo solicitaste, ignora este correo.` });
    return res.json({ message: 'Enviamos un enlace para cambiar la contraseña a tu Gmail.' });
  } catch (error) {
    console.error(error);
    const message = error?.code === 'EAUTH'
      ? 'Gmail rechazó las credenciales SMTP. Genera una nueva contraseña de aplicación y actualiza SMTP_PASS.'
      : error instanceof Error && error.message.startsWith('SMTP_PASS')
        ? error.message
        : 'No se pudo conectar con Gmail. Revisa SMTP_HOST, SMTP_PORT y la conexión a internet del servidor.';
    return res.status(500).json({ message });
  }
});

app.post('/api/auth/recover-password', async (req, res) => {
  try {
    const user = String(req.body.user || '').trim();
    if (!user) return res.status(400).json({ message: 'Ingresa tu usuario o correo.' });

    const employee = await db.collection('employees').findOne({
      isActive: { $ne: false },
      $or: [
        { email: { $regex: `^${user.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } },
        { name: { $regex: `^${user.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } },
      ],
    });

    if (employee?.email) {
      await sendRecoveryEmail(employee);
    }

    res.json({
      message: 'Si el usuario existe, se enviaron instrucciones al correo para recuperar la contraseña.',
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'No se pudo procesar la recuperacion.' });
  }
});

app.get('/api/notifications', async (_req, res) => {
  try {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [pendingOrders, canceledToday, ingredients] = await Promise.all([
      db.collection('orders').countDocuments({ status: { $in: ['pendiente', 'en_proceso'] } }),
      db.collection('orders').countDocuments({ status: 'cancelado', date: { $gte: todayStart } }),
      db.collection('ingredients').find({}).sort({ name: 1 }).toArray(),
    ]);

    const lowStockIngredients = ingredients.filter(
      (item) => item.isActive !== false && Number(item.currentStock || 0) <= Number(item.minStock || 0)
    );

    const notifications = [];

    if (pendingOrders > 0) {
      notifications.push({
        id: 'pending-orders',
        title: 'Pedidos pendientes',
        message: `${pendingOrders} pedido${pendingOrders === 1 ? '' : 's'} necesitan seguimiento.`,
        type: 'orders',
      });
    }

    if (lowStockIngredients.length > 0) {
      notifications.push({
        id: 'low-stock',
        title: 'Inventario bajo',
        message: `${lowStockIngredients.length} ingrediente${lowStockIngredients.length === 1 ? '' : 's'} bajo minimo.`,
        type: 'inventory',
      });
    }

    if (canceledToday > 0) {
      notifications.push({
        id: 'canceled-orders',
        title: 'Pedidos no vendidos',
        message: `${canceledToday} pedido${canceledToday === 1 ? '' : 's'} cancelado${canceledToday === 1 ? '' : 's'} hoy.`,
        type: 'customers',
      });
    }

    res.json(notifications);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'No se pudieron consultar las notificaciones.' });
  }
});

app.get('/api/orders', async (req, res) => {
  try {
    const orders = await db.collection('orders').find(buildOrderMatch(req.query)).sort({ date: -1 }).toArray();
    res.json(orders);
  } catch (error) {
    handleRouteError(res, error, 'No se pudieron consultar los pedidos.');
  }
});

app.post('/api/orders', async (req, res) => {
  try {
    const order = buildOrderPayload(req.body);

    if (!order.customerName || !hasValidOrderItems(order.items)) {
      return res.status(400).json({ message: 'El pedido necesita cliente y platillos con precio y cantidad válidos.' });
    }

    const stockApplied = await syncOrderStock(null, order);
    const result = await db.collection('orders').insertOne({
      ...order,
      stockApplied,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    res.status(201).json({ _id: result.insertedId, ...order, stockApplied });
  } catch (error) {
    handleRouteError(res, error, 'No se pudo guardar el pedido.');
  }
});

app.put('/api/orders/:id', async (req, res) => {
  try {
    const orderId = toObjectId(req.params.id);
    if (!orderId) return res.status(400).json({ message: 'Id de pedido invalido.' });

    const previousOrder = await db.collection('orders').findOne({ _id: orderId });
    if (!previousOrder) return res.status(404).json({ message: 'Pedido no encontrado.' });

    const nextOrder = buildOrderPayload(req.body, previousOrder);
    if (!nextOrder.customerName || !hasValidOrderItems(nextOrder.items)) {
      return res.status(400).json({ message: 'El pedido necesita cliente y platillos con precio y cantidad válidos.' });
    }
    const stockApplied = await syncOrderStock(previousOrder, nextOrder);

    await db.collection('orders').updateOne(
      { _id: orderId },
      {
        $set: {
          ...nextOrder,
          stockApplied,
          updatedAt: new Date(),
        },
      }
    );

    res.json({ _id: orderId, ...nextOrder, stockApplied });
  } catch (error) {
    handleRouteError(res, error, 'No se pudo actualizar el pedido.');
  }
});

app.patch('/api/orders/:id/status', async (req, res) => {
  try {
    const orderId = toObjectId(req.params.id);
    if (!orderId) return res.status(400).json({ message: 'Id de pedido invalido.' });

    const previousOrder = await db.collection('orders').findOne({ _id: orderId });
    if (!previousOrder) return res.status(404).json({ message: 'Pedido no encontrado.' });

    const nextOrder = buildOrderPayload({ status: req.body.status }, previousOrder);
    const stockApplied = await syncOrderStock(previousOrder, nextOrder);

    await db.collection('orders').updateOne(
      { _id: orderId },
      {
        $set: {
          status: nextOrder.status,
          stockApplied,
          updatedAt: new Date(),
        },
      }
    );

    res.json({ _id: orderId, ...previousOrder, status: nextOrder.status, stockApplied });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'No se pudo actualizar el estado.' });
  }
});

app.delete('/api/orders/:id', async (req, res) => {
  try {
    const orderId = toObjectId(req.params.id);
    if (!orderId) return res.status(400).json({ message: 'Id de pedido invalido.' });

    const order = await db.collection('orders').findOne({ _id: orderId });
    if (!order) return res.status(404).json({ message: 'Pedido no encontrado.' });

    if (order.stockApplied) {
      await adjustInventoryForOrder(order, 1);
    }

    await db.collection('orders').deleteOne({ _id: orderId });
    res.json({ deleted: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'No se pudo eliminar el pedido.' });
  }
});

app.get('/api/customers', async (_req, res) => {
  try {
    const orders = await db.collection('orders').find({}).sort({ date: -1 }).toArray();
    const profiles = await db.collection('customerProfiles').find({}).toArray();
    const profileByName = new Map(profiles.map((profile) => [profile.name, profile]));
    const customers = new Map();

    orders.forEach((order) => {
      const customerName = String(order.customerName || 'Cliente sin nombre').trim();
      const profile = profileByName.get(customerName);
      const current = customers.get(customerName) || {
        name: customerName,
        note: profile?.note || '',
        orderCount: 0,
        totalSpent: 0,
        lastOrderDate: null,
        recentOrders: [],
        unsoldOrders: [],
      };

      const normalizedOrder = {
        id: order._id,
        date: order.date,
        status: order.status || 'pendiente',
        total: Number(order.total || 0),
        items: Array.isArray(order.items) ? order.items : [],
      };

      current.orderCount += 1;
      current.totalSpent += Number(order.total || 0);
      current.lastOrderDate = current.lastOrderDate || order.date;
      current.recentOrders.push(normalizedOrder);

      if (order.status === 'cancelado') {
        current.unsoldOrders.push({
          orderId: order._id,
          date: order.date,
          dish: 'Pedido cancelado',
          quantity: 0,
          subtotal: 0,
        });
      }

      customers.set(customerName, current);
    });

    profiles.forEach((profile) => {
      if (customers.has(profile.name)) return;

      customers.set(profile.name, {
        name: profile.name,
        note: profile.note || '',
        orderCount: 0,
        totalSpent: 0,
        lastOrderDate: null,
        recentOrders: [],
        unsoldOrders: [],
      });
    });

    res.json(
      Array.from(customers.values()).map((customer) => ({
        ...customer,
        recentOrders: customer.recentOrders.slice(0, 5),
        unsoldOrders: customer.unsoldOrders.slice(0, 5),
      }))
    );
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'No se pudieron consultar los clientes.' });
  }
});

app.put('/api/customers/:name', async (req, res) => {
  try {
    const name = String(req.params.name || '').trim();
    if (!name) return res.status(400).json({ message: 'Nombre de cliente invalido.' });

    const update = {
      name,
      note: String(req.body.note || ''),
      updatedAt: new Date(),
    };

    await db.collection('customerProfiles').updateOne(
      { name },
      {
        $set: update,
        $setOnInsert: { createdAt: new Date() },
      },
      { upsert: true }
    );

    res.json(update);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'No se pudo guardar el cliente.' });
  }
});

app.get('/api/dishes', async (req, res) => {
  try {
    const match = req.query.includeInactive === 'true' ? {} : { isActive: { $ne: false } };
    const dishes = await db.collection('dishes').find(match).sort({ name: 1 }).toArray();
    res.json(dishes);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'No se pudieron consultar los platillos.' });
  }
});

app.post('/api/dishes', async (req, res) => {
  try {
    const dish = {
      name: String(req.body.name || '').trim(),
      price: Number(req.body.price || 0),
      image: String(req.body.image || ''),
      isActive: req.body.isActive !== false,
      ingredients: Array.isArray(req.body.ingredients) ? req.body.ingredients : [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    if (!dish.name || !Number.isFinite(dish.price) || dish.price < 0 || dish.ingredients.some((item) =>
      !item?.name || !Number.isFinite(Number(item.quantity)) || Number(item.quantity) <= 0
    )) {
      return res.status(400).json({ message: 'Revisa el nombre, precio y receta del platillo.' });
    }

    const result = await db.collection('dishes').insertOne(dish);
    res.status(201).json({ _id: result.insertedId, ...dish });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'No se pudo crear el platillo.' });
  }
});

app.put('/api/dishes/:id', async (req, res) => {
  try {
    const dishId = toObjectId(req.params.id);
    if (!dishId) return res.status(400).json({ message: 'Id de platillo invalido.' });

    const update = {
      name: String(req.body.name || '').trim(),
      price: Number(req.body.price || 0),
      image: String(req.body.image || ''),
      isActive: req.body.isActive !== false,
      ingredients: Array.isArray(req.body.ingredients) ? req.body.ingredients : [],
      updatedAt: new Date(),
    };

    if (!update.name || !Number.isFinite(update.price) || update.price < 0 || update.ingredients.some((item) =>
      !item?.name || !Number.isFinite(Number(item.quantity)) || Number(item.quantity) <= 0
    )) {
      return res.status(400).json({ message: 'Revisa el nombre, precio y receta del platillo.' });
    }

    const result = await db.collection('dishes').updateOne({ _id: dishId }, { $set: update });
    if (!result.matchedCount) return res.status(404).json({ message: 'Platillo no encontrado.' });
    res.json({ _id: dishId, ...update });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'No se pudo actualizar el platillo.' });
  }
});

app.delete('/api/dishes/:id', async (req, res) => {
  try {
    const dishId = toObjectId(req.params.id);
    if (!dishId) return res.status(400).json({ message: 'Id de platillo invalido.' });

    const dish = await db.collection('dishes').findOne({ _id: dishId });
    if (!dish) return res.status(404).json({ message: 'Platillo no encontrado.' });

    const usedInOrders = await db.collection('orders').countDocuments({ 'items.dish': dish.name });
    if (usedInOrders > 0) {
      await db.collection('dishes').updateOne({ _id: dishId }, { $set: { isActive: false, updatedAt: new Date() } });
      return res.json({ deleted: false, deactivated: true });
    }

    await db.collection('dishes').deleteOne({ _id: dishId });
    res.json({ deleted: true, deactivated: false });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'No se pudo eliminar el platillo.' });
  }
});

app.get('/api/ingredients', async (req, res) => {
  try {
    const match = req.query.includeInactive === 'true' ? {} : { isActive: { $ne: false } };
    const ingredients = await db.collection('ingredients').find(match).sort({ name: 1 }).toArray();
    res.json(ingredients);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'No se pudieron consultar los ingredientes.' });
  }
});

app.post('/api/ingredients', async (req, res) => {
  try {
    const ingredient = {
      name: String(req.body.name || '').trim(),
      unit: String(req.body.unit || 'kg'),
      currentStock: Number(req.body.currentStock || 0),
      minStock: Number(req.body.minStock || 0),
      isActive: req.body.isActive !== false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    if (!ingredient.name || !Number.isFinite(ingredient.currentStock) || ingredient.currentStock < 0 ||
      !Number.isFinite(ingredient.minStock) || ingredient.minStock < 0) {
      return res.status(400).json({ message: 'Revisa el nombre y las cantidades del ingrediente.' });
    }

    const result = await db.collection('ingredients').insertOne(ingredient);
    res.status(201).json({ _id: result.insertedId, ...ingredient });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'No se pudo crear el ingrediente.' });
  }
});

app.put('/api/ingredients/:id', async (req, res) => {
  try {
    const ingredientId = toObjectId(req.params.id);
    if (!ingredientId) return res.status(400).json({ message: 'Id de ingrediente invalido.' });

    const update = {
      name: String(req.body.name || '').trim(),
      unit: String(req.body.unit || 'kg'),
      currentStock: Number(req.body.currentStock || 0),
      minStock: Number(req.body.minStock || 0),
      isActive: req.body.isActive !== false,
      updatedAt: new Date(),
    };

    if (!update.name || !Number.isFinite(update.currentStock) || update.currentStock < 0 ||
      !Number.isFinite(update.minStock) || update.minStock < 0) {
      return res.status(400).json({ message: 'Revisa el nombre y las cantidades del ingrediente.' });
    }

    const result = await db.collection('ingredients').updateOne({ _id: ingredientId }, { $set: update });
    if (!result.matchedCount) return res.status(404).json({ message: 'Ingrediente no encontrado.' });
    res.json({ _id: ingredientId, ...update });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'No se pudo actualizar el ingrediente.' });
  }
});

app.delete('/api/ingredients/:id', async (req, res) => {
  try {
    const ingredientId = toObjectId(req.params.id);
    if (!ingredientId) return res.status(400).json({ message: 'Id de ingrediente invalido.' });

    const ingredient = await db.collection('ingredients').findOne({ _id: ingredientId });
    if (!ingredient) return res.status(404).json({ message: 'Ingrediente no encontrado.' });

    const usedInDishes = await db.collection('dishes').countDocuments({
      $or: [
        { 'ingredients.ingredientId': String(ingredientId) },
        { 'ingredients.ingredientId': ingredientId },
        { 'ingredients.name': ingredient.name },
      ],
    });
    if (usedInDishes > 0) {
      return res.status(409).json({ message: 'No se puede eliminar: esta relacionado con platillos.' });
    }

    await db.collection('ingredients').deleteOne({ _id: ingredientId });
    res.json({ deleted: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'No se pudo eliminar el ingrediente.' });
  }
});

app.get('/api/inventory/summary', async (_req, res) => {
  try {
    const ingredients = await db.collection('ingredients').find({}).sort({ name: 1 }).toArray();
    res.json({
      totalIngredients: ingredients.length,
      lowStockCount: ingredients.filter((item) => item.isActive !== false && Number(item.currentStock || 0) > 0 && Number(item.currentStock || 0) <= Number(item.minStock || 0)).length,
      outOfStockCount: ingredients.filter((item) => item.isActive !== false && Number(item.currentStock || 0) <= 0).length,
      ingredients,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'No se pudo consultar el inventario.' });
  }
});

app.get('/api/employees', async (_req, res) => {
  try {
    const employees = await db.collection('employees').find({}).sort({ name: 1 }).toArray();
    res.json(employees);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'No se pudieron consultar los empleados.' });
  }
});

app.post('/api/employees', async (req, res) => {
  try {
    const employee = {
      name: String(req.body.name || '').trim(),
      email: String(req.body.email || '').trim(),
      role: ['admin', 'cocina', 'caja'].includes(req.body.role) ? req.body.role : 'caja',
      isActive: req.body.isActive !== false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    if (!employee.name) return res.status(400).json({ message: 'El empleado necesita nombre.' });

    const result = await db.collection('employees').insertOne(employee);
    res.status(201).json({ _id: result.insertedId, ...employee });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'No se pudo crear el empleado.' });
  }
});

app.put('/api/employees/:id', async (req, res) => {
  try {
    const employeeId = toObjectId(req.params.id);
    if (!employeeId) return res.status(400).json({ message: 'Id de empleado invalido.' });

    const update = {
      name: String(req.body.name || '').trim(),
      email: String(req.body.email || '').trim(),
      role: ['admin', 'cocina', 'caja'].includes(req.body.role) ? req.body.role : 'caja',
      isActive: req.body.isActive !== false,
      updatedAt: new Date(),
    };

    const result = await db.collection('employees').updateOne({ _id: employeeId }, { $set: update });
    if (!result.matchedCount) return res.status(404).json({ message: 'Empleado no encontrado.' });
    res.json({ _id: employeeId, ...update });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'No se pudo actualizar el empleado.' });
  }
});

app.delete('/api/employees/:id', async (req, res) => {
  try {
    const employeeId = toObjectId(req.params.id);
    if (!employeeId) return res.status(400).json({ message: 'Id de empleado invalido.' });

    const result = await db.collection('employees').deleteOne({ _id: employeeId });
    if (!result.deletedCount) return res.status(404).json({ message: 'Empleado no encontrado.' });
    res.json({ deleted: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'No se pudo eliminar el empleado.' });
  }
});

app.get('/api/settings', async (_req, res) => {
  try {
    const settings = await db.collection('settings').findOne({ key: 'system' });
    res.json(settings);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'No se pudo consultar la configuracion.' });
  }
});

app.put('/api/settings', async (req, res) => {
  try {
    const current = await db.collection('settings').findOne({ key: 'system' });
    const update = {
      businessName: String(req.body.businessName ?? current?.businessName ?? '').trim(),
      taxRate: Number(req.body.taxRate ?? current?.taxRate ?? 0),
      currency: String(req.body.currency ?? current?.currency ?? 'MXN'),
      lowStockAlert: req.body.lowStockAlert ?? current?.lowStockAlert ?? true,
      dashboardTitle: String(req.body.dashboardTitle ?? current?.dashboardTitle ?? '¡Bienvenido, Empleado!').trim(),
      dashboardSubtitle: String(req.body.dashboardSubtitle ?? current?.dashboardSubtitle ?? 'Aquí tienes un resumen de la información importante.').trim(),
      dashboardCards: Array.isArray(req.body.dashboardCards) ? req.body.dashboardCards : current?.dashboardCards ?? [],
      dashboardRecentTitle: String(req.body.dashboardRecentTitle ?? current?.dashboardRecentTitle ?? 'Pedidos recientes').trim(),
      dashboardPendingTitle: String(req.body.dashboardPendingTitle ?? current?.dashboardPendingTitle ?? 'Pedidos no vendidos').trim(),
      dashboardRecentOrders: Array.isArray(req.body.dashboardRecentOrders) ? req.body.dashboardRecentOrders : current?.dashboardRecentOrders ?? [],
      dashboardPendingOrders: Array.isArray(req.body.dashboardPendingOrders) ? req.body.dashboardPendingOrders : current?.dashboardPendingOrders ?? [],
      updatedAt: new Date(),
    };

    await db.collection('settings').updateOne({ key: 'system' }, { $set: update }, { upsert: true });
    res.json({ key: 'system', ...update });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'No se pudo guardar la configuracion.' });
  }
});

app.get('/api/reports/sales', async (req, res) => {
  try {
    const report = await buildSalesReport(req.query);
    res.json(report);
  } catch (error) {
    handleRouteError(res, error, 'No se pudo generar el reporte.');
  }
});

app.get('/api/reports/sales.csv', async (req, res) => {
  try {
    const report = await buildSalesReport(req.query);
    const csv = toCsv(report.csvRows);

    res.header('Content-Type', 'text/csv; charset=utf-8');
    res.header('Content-Disposition', 'attachment; filename="reporte-ventas.csv"');
    res.send(`\uFEFF${csv}`);
  } catch (error) {
    handleRouteError(res, error, 'No se pudo exportar el CSV.');
  }
});

app.get('/api/orders/:id', async (req, res) => {
  try {
    const orderId = toObjectId(req.params.id);
    if (!orderId) return res.status(400).json({ message: 'Id de pedido invalido.' });

    const order = await db.collection('orders').findOne({ _id: orderId });
    if (!order) return res.status(404).json({ message: 'Pedido no encontrado.' });

    res.json(order);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'No se pudo consultar el pedido.' });
  }
});

async function start() {
  await client.connect();
  db = client.db(dbName);
  await seedData();

  await db.collection('orders').createIndex({ date: 1 });
  await db.collection('orders').createIndex({ customerName: 1 });
  await db.collection('orders').createIndex({ status: 1 });
  await db.collection('dishes').createIndex({ name: 1 });
  await db.collection('ingredients').createIndex({ name: 1 });

  app.listen(port, () => {
    console.log(`API Cocina Economica escuchando en http://localhost:${port}`);
  });
}

start().catch((error) => {
  console.error('No se pudo iniciar la API:', error);
  process.exit(1);
});
