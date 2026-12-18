import { useEffect, useMemo, useState } from 'react';
import { Sidebar } from '../components/Sidebar';
import { Header } from '../components/Header';
import { Edit, Plus, Save, Search, Trash2, Users } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

interface OrderItem {
  dish: string;
  price: number;
  quantity: number;
  subtotal: number;
}

interface RecentOrder {
  id: string;
  date: string;
  total: number;
  items: OrderItem[];
}

interface UnsoldOrder {
  orderId: string;
  date: string;
  dish: string;
  quantity: number;
  subtotal: number;
}

interface Customer {
  name: string;
  note?: string;
  orderCount: number;
  totalSpent: number;
  lastOrderDate: string | null;
  recentOrders: RecentOrder[];
  unsoldOrders: UnsoldOrder[];
}

interface EditablePendingOrder {
  id: number;
  dish: string;
  quantity: number;
  status: string;
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
  }).format(value);
}

function formatDate(value?: string | null) {
  if (!value) return 'Sin fecha';

  return new Intl.DateTimeFormat('es-MX', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(value));
}

export function Customers() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomerName, setSelectedCustomerName] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [customerNote, setCustomerNote] = useState('');
  const [pendingOrders, setPendingOrders] = useState<EditablePendingOrder[]>([]);
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const loadCustomers = async () => {
    setIsLoading(true);
    setError('');

    try {
      const response = await fetch(`${API_URL}/api/customers`);

      if (!response.ok) {
        throw new Error('No se pudieron cargar los clientes.');
      }

      const data: Customer[] = await response.json();
      setCustomers(data);
      setSelectedCustomerName((current) => current || data[0]?.name || '');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'No se pudieron cargar los clientes.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadCustomers();
  }, []);

  const filteredCustomers = useMemo(
    () =>
      customers.filter((customer) =>
        customer.name.toLowerCase().includes(searchTerm.trim().toLowerCase())
      ),
    [customers, searchTerm]
  );

  const selectedCustomer =
    customers.find((customer) => customer.name === selectedCustomerName) || filteredCustomers[0];

  const shownUnsoldOrders = selectedCustomer?.unsoldOrders ?? [];

  useEffect(() => {
    setCustomerNote(selectedCustomer?.note || '');
    setPendingOrders([]);
    setIsEditing(false);
  }, [selectedCustomer?.name, selectedCustomer?.note]);

  const updatePendingOrder = (
    id: number,
    field: keyof Omit<EditablePendingOrder, 'id'>,
    value: string
  ) => {
    setPendingOrders((orders) =>
      orders.map((order) =>
        order.id === id
          ? {
              ...order,
              [field]: field === 'quantity' ? Number(value) : value,
            }
          : order
      )
    );
  };

  const addPendingOrder = () => {
    setPendingOrders((orders) => [
      ...orders,
      { id: Date.now(), dish: '', quantity: 1, status: 'No vendido' },
    ]);
    setIsEditing(true);
  };

  const removePendingOrder = (id: number) => {
    setPendingOrders((orders) => orders.filter((order) => order.id !== id));
  };

  const saveCustomerData = async () => {
    if (!selectedCustomer?.name) return;

    setError('');

    try {
      const profileResponse = await fetch(`${API_URL}/api/customers/${encodeURIComponent(selectedCustomer.name)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note: customerNote }),
      });

      if (!profileResponse.ok) throw new Error('No se pudo guardar el cliente.');

      const ordersToSave = pendingOrders.filter((order) => order.dish.trim());

      const orderResponses = await Promise.all(
        ordersToSave.map((order) =>
          fetch(`${API_URL}/api/orders`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              customerName: selectedCustomer.name,
              date: new Date().toISOString(),
              status: order.status === 'Pendiente' ? 'pendiente' : 'cancelado',
              paymentMethod: 'efectivo',
              items: [
                {
                  dish: order.dish.trim(),
                  price: 0,
                  quantity: Number(order.quantity || 0),
                  subtotal: 0,
                },
              ],
            }),
          })
        )
      );

      const failedResponse = orderResponses.find((response) => !response.ok);
      if (failedResponse) {
        const result = await failedResponse.json().catch(() => null);
        throw new Error(result?.message || 'No se pudieron guardar todos los pedidos no vendidos.');
      }

      setPendingOrders([]);
      setIsEditing(false);
      await loadCustomers();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'No se pudo guardar el cliente.');
    }
  };

  return (
    <div className="flex h-screen bg-[#1F1F1F]">
      <Sidebar />

      <div className="flex-1 flex flex-col overflow-hidden">
        <Header title="CLIENTES" />

        <div className="flex-1 overflow-auto bg-[#F5F3ED] p-8">
          <div className="max-w-7xl mx-auto">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-2xl text-[#2E5D3E]">Clientes y pedidos</h3>
                <p className="text-sm text-gray-600">
                  Los nombres capturados en pedidos aparecen aquí al guardar.
                </p>
              </div>
              <button
                onClick={loadCustomers}
                disabled={isLoading}
                className="px-6 py-2 bg-[#2E5D3E] text-white rounded-lg hover:bg-[#3d7a52] disabled:opacity-60 transition-colors"
              >
                {isLoading ? 'Actualizando...' : 'Actualizar'}
              </button>
            </div>

            {error && (
              <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="grid grid-cols-[320px_1fr] gap-6">
              <div className="bg-white rounded-lg p-5 shadow-sm">
                <div className="relative mb-4">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                    placeholder="Buscar cliente..."
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]"
                  />
                </div>

                <div className="space-y-2">
                  {filteredCustomers.length > 0 ? (
                    filteredCustomers.map((customer) => (
                      <button
                        key={customer.name}
                        onClick={() => setSelectedCustomerName(customer.name)}
                        className={`w-full text-left rounded-lg border px-4 py-3 transition-colors ${
                          selectedCustomer?.name === customer.name
                            ? 'border-[#2E5D3E] bg-[#edf4ef]'
                            : 'border-gray-200 hover:bg-gray-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-[#2E5D3E]">{customer.name}</span>
                          <span className="text-xs text-gray-500">{customer.orderCount} pedidos</span>
                        </div>
                        <p className="mt-1 text-xs text-gray-500">{formatDate(customer.lastOrderDate)}</p>
                      </button>
                    ))
                  ) : (
                    <div className="rounded-lg border border-dashed border-gray-300 p-6 text-center text-sm text-gray-500">
                      No hay clientes todavía.
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-6">
                <div className="grid grid-cols-3 gap-4">
                  <div className="bg-white rounded-lg p-5 shadow-sm border-t-4 border-[#2E5D3E]">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">Cliente</span>
                      <Users className="w-5 h-5 text-[#FF7000]" />
                    </div>
                    <p className="mt-2 text-xl text-[#2E5D3E]">{selectedCustomer?.name || 'Sin cliente'}</p>
                  </div>
                  <div className="bg-white rounded-lg p-5 shadow-sm border-t-4 border-[#FF7000]">
                    <span className="text-sm text-gray-600">Pedidos recientes</span>
                    <p className="mt-2 text-3xl text-[#2E5D3E]">{selectedCustomer?.orderCount ?? 0}</p>
                  </div>
                  <div className="bg-white rounded-lg p-5 shadow-sm border-t-4 border-[#FFCE32]">
                    <span className="text-sm text-gray-600">Total vendido</span>
                    <p className="mt-2 text-2xl text-[#2E5D3E]">
                      {formatCurrency(selectedCustomer?.totalSpent ?? 0)}
                    </p>
                  </div>
                </div>

                <div className="bg-white rounded-lg p-6 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="text-lg text-[#2E5D3E]">Datos editables</h4>
                    <button
                      onClick={isEditing ? saveCustomerData : () => setIsEditing(true)}
                      className="px-4 py-2 bg-[#F5F3ED] text-[#2E5D3E] rounded-lg hover:bg-[#2E5D3E] hover:text-white transition-colors flex items-center gap-2"
                    >
                      {isEditing ? <Save className="w-4 h-4" /> : <Edit className="w-4 h-4" />}
                      {isEditing ? 'Guardar' : 'Editar'}
                    </button>
                  </div>
                  <label className="block text-sm text-gray-600 mb-2">Nota del cliente</label>
                  <textarea
                    value={customerNote}
                    onChange={(event) => setCustomerNote(event.target.value)}
                    disabled={!isEditing}
                    placeholder="Preferencias, teléfono o comentarios del cliente..."
                    className="min-h-24 w-full resize-none rounded-lg border border-gray-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#2E5D3E] disabled:bg-gray-50"
                  />
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="bg-white rounded-lg p-6 shadow-sm">
                    <h4 className="text-lg text-[#2E5D3E] mb-4">Pedidos recientes</h4>
                    <div className="space-y-3">
                      {(selectedCustomer?.recentOrders ?? []).length > 0 ? (
                        selectedCustomer?.recentOrders.map((order) => (
                          <div key={order.id} className="rounded-lg border border-gray-200 p-4">
                            <div className="flex items-center justify-between gap-3">
                              <span className="text-sm text-gray-600">{formatDate(order.date)}</span>
                              <span className="text-[#FF7000]">{formatCurrency(order.total)}</span>
                            </div>
                            <p className="mt-2 text-sm text-gray-700">
                              {order.items.map((item) => `${item.quantity} ${item.dish}`).join(', ')}
                            </p>
                          </div>
                        ))
                      ) : (
                        <p className="text-sm text-gray-500">Guarda un pedido con este nombre para verlo aquí.</p>
                      )}
                    </div>
                  </div>

                  <div className="bg-white rounded-lg p-6 shadow-sm">
                    <div className="flex items-center justify-between mb-4">
                      <h4 className="text-lg text-[#2E5D3E]">Pedidos no vendidos</h4>
                      <button
                        onClick={addPendingOrder}
                        disabled={!selectedCustomer}
                        className="p-2 rounded-lg border border-gray-300 hover:bg-gray-50"
                        aria-label="Agregar pedido no vendido"
                      >
                        <Plus className="w-5 h-5" />
                      </button>
                    </div>

                    {shownUnsoldOrders.length > 0 && (
                      <div className="mb-4 space-y-2">
                        {shownUnsoldOrders.map((order) => (
                          <div key={`${order.orderId}-${order.dish}`} className="rounded-lg bg-orange-50 px-3 py-2 text-sm text-orange-700">
                            {order.dish} registrado sin venta el {formatDate(order.date)}
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="space-y-3">
                      {pendingOrders.map((order) => (
                        <div key={order.id} className="grid grid-cols-[1fr_80px_120px_36px] gap-2">
                          <input
                            value={order.dish}
                            onChange={(event) => updatePendingOrder(order.id, 'dish', event.target.value)}
                            disabled={!isEditing}
                            placeholder="Platillo"
                            className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E5D3E] disabled:bg-gray-50"
                          />
                          <input
                            type="number"
                            min="0"
                            value={order.quantity}
                            onChange={(event) => updatePendingOrder(order.id, 'quantity', event.target.value)}
                            disabled={!isEditing}
                            className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E5D3E] disabled:bg-gray-50"
                          />
                          <select
                            value={order.status}
                            onChange={(event) => updatePendingOrder(order.id, 'status', event.target.value)}
                            disabled={!isEditing}
                            className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E5D3E] disabled:bg-gray-50"
                          >
                            <option>No vendido</option>
                            <option>Pendiente</option>
                            <option>Cancelado</option>
                          </select>
                          <button
                            onClick={() => removePendingOrder(order.id)}
                            disabled={!isEditing}
                            className="rounded-lg text-red-500 hover:bg-red-50 disabled:text-gray-300"
                            aria-label="Eliminar pedido no vendido"
                          >
                            <Trash2 className="mx-auto w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
