import { useEffect, useMemo, useState } from 'react';
import { Sidebar } from '../components/Sidebar';
import { Header } from '../components/Header';
import { Calendar, Check, Edit, Minus, Plus, Search, Trash2 } from 'lucide-react';
import { useSearchParams } from 'react-router';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';
const ORDER_STATUSES = ['pendiente', 'en_proceso', 'terminado', 'cancelado'] as const;
const PAYMENT_METHODS = ['efectivo', 'tarjeta', 'transferencia'] as const;

type OrderStatus = typeof ORDER_STATUSES[number];
type PaymentMethod = typeof PAYMENT_METHODS[number];

interface Dish {
  _id: string;
  name: string;
  price: number;
  image?: string;
}

interface OrderItem {
  id: number;
  dish: string;
  price: number;
  quantity: number;
  subtotal: number;
}

interface Order {
  _id: string;
  customerName: string;
  date: string;
  status: OrderStatus;
  paymentMethod?: PaymentMethod;
  items: Omit<OrderItem, 'id'>[];
  total: number;
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(value);
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat('es-MX', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
}

function datePart(value: string) {
  return value ? new Date(value).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);
}

function timePart(value: string) {
  return value ? new Date(value).toTimeString().slice(0, 5) : '12:00';
}

function getNextStatus(status: OrderStatus) {
  if (status === 'pendiente') return 'en_proceso';
  if (status === 'en_proceso') return 'terminado';
  return status;
}

function getStatusLabel(status: OrderStatus) {
  const labels = {
    pendiente: 'Pendiente',
    en_proceso: 'En proceso',
    terminado: 'Terminado',
    cancelado: 'Cancelado',
  };

  return labels[status];
}

function getPaymentMethodLabel(paymentMethod: PaymentMethod | undefined) {
  const labels = {
    efectivo: 'Efectivo',
    tarjeta: 'Tarjeta',
    transferencia: 'Transferencia',
  };

  return labels[paymentMethod || 'efectivo'];
}

export function OrderRegistration() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [orders, setOrders] = useState<Order[]>([]);
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [orderDate, setOrderDate] = useState(new Date().toISOString().slice(0, 10));
  const [orderTime, setOrderTime] = useState('12:00');
  const [orderStatus, setOrderStatus] = useState<OrderStatus>('pendiente');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('efectivo');
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [filters, setFilters] = useState({ customer: '', status: '', startDate: '', endDate: '' });
  const [selectedDishName, setSelectedDishName] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const loadDishes = async () => {
    try {
      const response = await fetch(`${API_URL}/api/dishes`);
      if (!response.ok) throw new Error('No se pudieron cargar los platillos.');
      const data: Dish[] = await response.json();
      setDishes(data);
      setSelectedDishName((current) => current || data[0]?.name || '');
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : 'No se pudieron cargar los platillos.');
    }
  };

  const loadOrders = async () => {
    const query = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) query.set(key, value);
    });

    try {
      const response = await fetch(`${API_URL}/api/orders?${query.toString()}`);
      if (!response.ok) throw new Error('No se pudieron cargar los pedidos.');
      setOrders(await response.json());
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : 'No se pudieron cargar los pedidos.');
    }
  };

  useEffect(() => {
    loadDishes();
  }, []);

  useEffect(() => {
    loadOrders();
  }, [filters]);

  useEffect(() => {
    const orderId = searchParams.get('orderId');
    if (!orderId) return;

    const loadOrderForEdit = async () => {
      try {
        const response = await fetch(`${API_URL}/api/orders/${orderId}`);
        if (!response.ok) throw new Error('No se pudo cargar el pedido para editarlo.');
        editOrder(await response.json());
      } catch (error) {
        setStatusMessage(error instanceof Error ? error.message : 'No se pudo cargar el pedido para editarlo.');
      }
    };

    loadOrderForEdit();
  }, [searchParams]);

  const total = useMemo(() => orderItems.reduce((sum, item) => sum + item.subtotal, 0), [orderItems]);

  const resetForm = () => {
    setSearchParams({});
    setSelectedOrderId('');
    setCustomerName('');
    setOrderDate(new Date().toISOString().slice(0, 10));
    setOrderTime('12:00');
    setOrderStatus('pendiente');
    setPaymentMethod('efectivo');
    setOrderItems([]);
    setStatusMessage('');
  };

  const editOrder = (order: Order) => {
    setSelectedOrderId(order._id);
    setCustomerName(order.customerName);
    setOrderDate(datePart(order.date));
    setOrderTime(timePart(order.date));
    setOrderStatus(order.status || 'pendiente');
    setPaymentMethod(order.paymentMethod || 'efectivo');
    setOrderItems(order.items.map((item, index) => ({ id: index + 1, ...item })));
  };

  const addDish = () => {
    const dish = dishes.find((item) => item.name === selectedDishName);
    if (!dish) return;

    setOrderItems((items) => [
      ...items,
      {
        id: Date.now(),
        dish: dish.name,
        price: Number(dish.price || 0),
        quantity: 1,
        subtotal: Number(dish.price || 0),
      },
    ]);
  };

  const updateQuantity = (id: number, change: number) => {
    setOrderItems((items) =>
      items.map((item) => {
        if (item.id !== id) return item;
        const quantity = Math.max(1, item.quantity + change);
        return { ...item, quantity, subtotal: item.price * quantity };
      })
    );
  };

  const removeItem = (id: number) => {
    setOrderItems((items) => items.filter((item) => item.id !== id));
  };

  const saveOrder = async () => {
    setIsSaving(true);
    setStatusMessage('');

    try {
      const response = await fetch(`${API_URL}/api/orders${selectedOrderId ? `/${selectedOrderId}` : ''}`, {
        method: selectedOrderId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          date: `${orderDate}T${orderTime}:00`,
          status: orderStatus,
          paymentMethod,
          items: orderItems.map(({ dish, price, quantity, subtotal }) => ({ dish, price, quantity, subtotal })),
        }),
      });

      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.message || 'No se pudo guardar el pedido.');

      setStatusMessage(selectedOrderId ? 'Pedido actualizado.' : 'Pedido creado.');
      await loadOrders();
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : 'No se pudo guardar el pedido.');
    } finally {
      setIsSaving(false);
    }
  };

  const advanceStatus = async (order: Order) => {
    const nextStatus = getNextStatus(order.status);
    if (nextStatus === order.status) return;

    try {
      const response = await fetch(`${API_URL}/api/orders/${order._id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.message || 'No se pudo actualizar el estado.');
      await loadOrders();
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : 'No se pudo actualizar el estado.');
    }
  };

  const deleteOrder = async (order: Order) => {
    try {
      const response = await fetch(`${API_URL}/api/orders/${order._id}`, { method: 'DELETE' });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.message || 'No se pudo eliminar el pedido.');
      if (selectedOrderId === order._id) resetForm();
      setStatusMessage('Pedido eliminado.');
      await loadOrders();
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : 'No se pudo eliminar el pedido.');
    }
  };

  return (
    <div className="flex h-screen bg-[#1F1F1F]">
      <Sidebar />

      <div className="flex-1 flex flex-col overflow-hidden">
        <Header title="PEDIDOS" />

        <div className="flex-1 overflow-auto bg-[#F5F3ED] p-8">
          <div className="max-w-7xl mx-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-2xl text-[#2E5D3E]">{selectedOrderId ? 'Editar pedido' : 'Nuevo pedido'}</h3>
              <button onClick={resetForm} className="px-5 py-2 border border-[#2E5D3E] text-[#2E5D3E] rounded-lg hover:bg-[#edf4ef]">
                Nuevo pedido
              </button>
            </div>

            <div className="grid grid-cols-[1fr_420px] gap-6">
              <div className="space-y-6">
                <div className="bg-white rounded-lg p-5 shadow-sm">
                  <div className="grid grid-cols-4 gap-3">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                      <input
                        value={filters.customer}
                        onChange={(event) => setFilters((current) => ({ ...current, customer: event.target.value }))}
                        placeholder="Cliente"
                        className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]"
                      />
                    </div>
                    <select
                      value={filters.status}
                      onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}
                      className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]"
                    >
                      <option value="">Todos los estados</option>
                      {ORDER_STATUSES.map((status) => (
                        <option key={status} value={status}>{getStatusLabel(status)}</option>
                      ))}
                    </select>
                    <input
                      type="date"
                      value={filters.startDate}
                      onChange={(event) => setFilters((current) => ({ ...current, startDate: event.target.value }))}
                      className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]"
                    />
                    <input
                      type="date"
                      value={filters.endDate}
                      onChange={(event) => setFilters((current) => ({ ...current, endDate: event.target.value }))}
                      className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]"
                    />
                  </div>
                </div>

                <div className="bg-white rounded-lg shadow-sm overflow-hidden">
                  <table className="w-full">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="text-left py-3 px-4 text-sm text-gray-600">Cliente</th>
                        <th className="text-left py-3 px-4 text-sm text-gray-600">Fecha</th>
                        <th className="text-center py-3 px-4 text-sm text-gray-600">Estado</th>
                        <th className="text-center py-3 px-4 text-sm text-gray-600">Pago</th>
                        <th className="text-right py-3 px-4 text-sm text-gray-600">Total</th>
                        <th className="text-center py-3 px-4 text-sm text-gray-600">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.map((order) => (
                        <tr key={order._id} className="border-t border-gray-100 hover:bg-gray-50">
                          <td className="py-3 px-4 text-sm">{order.customerName}</td>
                          <td className="py-3 px-4 text-sm">{formatDateTime(order.date)}</td>
                          <td className="py-3 px-4 text-center">
                            <span className="rounded-full bg-[#edf4ef] px-3 py-1 text-xs text-[#2E5D3E]">
                              {getStatusLabel(order.status || 'pendiente')}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className="rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-700">
                              {getPaymentMethodLabel(order.paymentMethod)}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right text-sm">{formatCurrency(order.total || 0)}</td>
                          <td className="py-3 px-4">
                            <div className="flex items-center justify-center gap-2">
                              <button onClick={() => editOrder(order)} className="p-2 text-[#2E5D3E] hover:bg-[#edf4ef] rounded-lg" aria-label="Editar pedido">
                                <Edit className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => advanceStatus(order)}
                                disabled={order.status === 'terminado' || order.status === 'cancelado'}
                                className="p-2 text-[#FF7000] hover:bg-orange-50 rounded-lg disabled:text-gray-300"
                                aria-label="Avanzar estado"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button onClick={() => deleteOrder(order)} className="p-2 text-red-500 hover:bg-red-50 rounded-lg" aria-label="Eliminar pedido">
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="space-y-6">
                <div className="bg-white rounded-lg p-6 shadow-sm">
                  <h4 className="text-lg text-[#2E5D3E] mb-4">Datos del pedido</h4>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm text-gray-600 mb-2">Cliente</label>
                      <input value={customerName} onChange={(event) => setCustomerName(event.target.value)} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm text-gray-600 mb-2">Fecha</label>
                        <div className="flex gap-2">
                          <input type="date" value={orderDate} onChange={(event) => setOrderDate(event.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]" />
                          <Calendar className="mt-2 w-5 h-5 text-gray-400" />
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm text-gray-600 mb-2">Hora</label>
                        <input type="time" value={orderTime} onChange={(event) => setOrderTime(event.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]" />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm text-gray-600 mb-2">Estado</label>
                        <select value={orderStatus} onChange={(event) => setOrderStatus(event.target.value as OrderStatus)} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]">
                          {ORDER_STATUSES.map((status) => (
                            <option key={status} value={status}>{getStatusLabel(status)}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm text-gray-600 mb-2">Pago</label>
                        <select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value as PaymentMethod)} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]">
                          {PAYMENT_METHODS.map((method) => (
                            <option key={method} value={method}>{getPaymentMethodLabel(method)}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-lg p-6 shadow-sm">
                  <h4 className="text-lg text-[#2E5D3E] mb-4">Platillos y bebidas</h4>
                  <div className="flex gap-2 mb-4">
                    <select value={selectedDishName} onChange={(event) => setSelectedDishName(event.target.value)} className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]">
                      {dishes.map((dish) => <option key={dish._id} value={dish.name}>{dish.name}</option>)}
                    </select>
                    <button onClick={addDish} className="px-4 py-2 bg-[#2E5D3E] text-white rounded-lg hover:bg-[#3d7a52]" aria-label="Agregar platillo o bebida">
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="space-y-3">
                    {orderItems.map((item) => (
                      <div key={item.id} className="grid grid-cols-[1fr_104px_36px] gap-2 items-center">
                        <div>
                          <p className="text-sm text-[#2E5D3E]">{item.dish}</p>
                          <p className="text-xs text-gray-500">{formatCurrency(item.subtotal)}</p>
                        </div>
                        <div className="flex items-center justify-center gap-2">
                          <button onClick={() => updateQuantity(item.id, -1)} className="w-8 h-8 bg-gray-200 rounded hover:bg-gray-300 flex items-center justify-center"><Minus className="w-4 h-4" /></button>
                          <span className="w-6 text-center text-sm">{item.quantity}</span>
                          <button onClick={() => updateQuantity(item.id, 1)} className="w-8 h-8 bg-gray-200 rounded hover:bg-gray-300 flex items-center justify-center"><Plus className="w-4 h-4" /></button>
                        </div>
                        <button onClick={() => removeItem(item.id)} className="text-red-500 hover:text-red-700" aria-label="Quitar platillo o bebida"><Trash2 className="w-5 h-5" /></button>
                      </div>
                    ))}
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t border-gray-200 pt-5">
                    <div>
                      <p className="text-sm text-gray-600">Total</p>
                      <p className="text-2xl text-[#2E5D3E]">{formatCurrency(total)}</p>
                    </div>
                    <button onClick={saveOrder} disabled={isSaving || !customerName || orderItems.length === 0} className="px-6 py-3 bg-[#2E5D3E] text-white rounded-lg hover:bg-[#3d7a52] disabled:opacity-60">
                      {isSaving ? 'Guardando...' : selectedOrderId ? 'Actualizar' : 'Guardar'}
                    </button>
                  </div>
                  {statusMessage && <p className="mt-3 text-sm text-[#2E5D3E]">{statusMessage}</p>}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
