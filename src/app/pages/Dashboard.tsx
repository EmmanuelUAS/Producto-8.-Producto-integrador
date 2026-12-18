import { useEffect, useState } from 'react';
import { Sidebar } from '../components/Sidebar';
import { Header } from '../components/Header';
import { ShoppingBag, DollarSign, Clock, Users, Edit, Plus, Save, Trash2 } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

interface DashboardCard {
  label: string;
  value: string;
  color: 'green' | 'orange' | 'yellow';
}

interface DashboardOrder {
  id: string;
  client: string;
  date: string;
  status: string;
  total: string;
}

interface DashboardSettings {
  businessName: string;
  taxRate: number;
  currency: string;
  lowStockAlert: boolean;
  dashboardTitle: string;
  dashboardSubtitle: string;
  dashboardCards: DashboardCard[];
  dashboardRecentTitle: string;
  dashboardPendingTitle: string;
  dashboardRecentOrders: DashboardOrder[];
  dashboardPendingOrders: DashboardOrder[];
}

const defaultSettings: DashboardSettings = {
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
};

const cardIcons = [ShoppingBag, DollarSign, Clock, Users];

function getCardBorder(color: DashboardCard['color']) {
  if (color === 'orange') return 'border-[#FF7000]';
  if (color === 'yellow') return 'border-[#FFCE32]';
  return 'border-[#2E5D3E]';
}

function getStatusClass(status: string) {
  if (status === 'En proceso') return 'bg-yellow-100 text-yellow-700';
  if (status === 'Cancelado') return 'bg-red-100 text-red-700';
  return 'bg-gray-100 text-gray-700';
}

export function Dashboard() {
  const [settings, setSettings] = useState<DashboardSettings>(defaultSettings);
  const [isEditingInicio, setIsEditingInicio] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const loadSettings = async () => {
    try {
      const response = await fetch(`${API_URL}/api/settings`);
      if (!response.ok) return;

      const data = await response.json();
      setSettings({
        ...defaultSettings,
        ...data,
        dashboardCards: data?.dashboardCards?.length ? data.dashboardCards : defaultSettings.dashboardCards,
        dashboardRecentOrders: data?.dashboardRecentOrders?.length ? data.dashboardRecentOrders : defaultSettings.dashboardRecentOrders,
        dashboardPendingOrders: data?.dashboardPendingOrders?.length ? data.dashboardPendingOrders : defaultSettings.dashboardPendingOrders,
      });
    } catch {
      setStatusMessage('No se pudo cargar la configuración del inicio.');
    }
  };

  const saveSettings = async () => {
    setStatusMessage('');

    try {
      const response = await fetch(`${API_URL}/api/settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });

      if (!response.ok) {
        throw new Error('No se pudo guardar el inicio.');
      }

      setIsEditingInicio(false);
      setStatusMessage('Inicio actualizado.');
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : 'No se pudo guardar el inicio.');
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const updateCard = (index: number, field: keyof DashboardCard, value: string) => {
    setSettings((current) => ({
      ...current,
      dashboardCards: current.dashboardCards.map((card, cardIndex) =>
        cardIndex === index ? { ...card, [field]: value } : card
      ),
    }));
  };

  const updateOrder = (
    table: 'dashboardRecentOrders' | 'dashboardPendingOrders',
    index: number,
    field: keyof DashboardOrder,
    value: string
  ) => {
    setSettings((current) => ({
      ...current,
      [table]: current[table].map((order, orderIndex) =>
        orderIndex === index ? { ...order, [field]: value } : order
      ),
    }));
  };

  const addOrder = (table: 'dashboardRecentOrders' | 'dashboardPendingOrders') => {
    setSettings((current) => ({
      ...current,
      [table]: [...current[table], { id: '', client: '', date: '', status: '', total: '' }],
    }));
  };

  const removeOrder = (table: 'dashboardRecentOrders' | 'dashboardPendingOrders', index: number) => {
    setSettings((current) => ({
      ...current,
      [table]: current[table].filter((_, orderIndex) => orderIndex !== index),
    }));
  };

  const renderEditableOrderRows = (table: 'dashboardRecentOrders' | 'dashboardPendingOrders') =>
    settings[table].map((order, index) => (
      <tr key={`${table}-${index}`} className="border-b border-gray-100">
        {(['id', 'client', 'date', 'status', 'total'] as (keyof DashboardOrder)[]).map((field) => (
          <td key={field} className="py-2 px-2">
            <input
              value={order[field]}
              onChange={(event) => updateOrder(table, index, field, event.target.value)}
              className="w-full rounded border border-gray-300 px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]"
            />
          </td>
        ))}
        <td className="py-2 px-2 text-center">
          <button onClick={() => removeOrder(table, index)} className="text-red-500 hover:text-red-700" aria-label="Eliminar fila">
            <Trash2 className="w-4 h-4" />
          </button>
        </td>
      </tr>
    ));

  const renderReadOnlyRows = (orders: DashboardOrder[]) =>
    orders.map((order, index) => (
      <tr key={`${order.id}-${index}`} className="border-b border-gray-100 hover:bg-gray-50">
        <td className="py-3 px-2 text-sm">{order.id}</td>
        <td className="py-3 px-2 text-sm">{order.client}</td>
        <td className="py-3 px-2 text-sm">{order.date}</td>
        <td className="py-3 px-2 text-sm">
          <span className={`px-2 py-1 rounded-full text-xs ${getStatusClass(order.status)}`}>
            {order.status}
          </span>
        </td>
        <td className="py-3 px-2 text-sm">{order.total}</td>
      </tr>
    ));

  return (
    <div className="flex h-screen bg-[#1F1F1F]">
      <Sidebar />

      <div className="flex-1 flex flex-col overflow-hidden">
        <Header title="MENÚ PRINCIPAL (DASHBOARD)" />

        <div className="flex-1 overflow-auto bg-[#F5F3ED] p-8">
          <div className="mb-6 bg-white rounded-lg p-5 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                {isEditingInicio ? (
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={settings.dashboardTitle}
                      onChange={(event) => setSettings((current) => ({ ...current, dashboardTitle: event.target.value }))}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg text-2xl text-[#2E5D3E] focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]"
                    />
                    <input
                      type="text"
                      value={settings.dashboardSubtitle}
                      onChange={(event) => setSettings((current) => ({ ...current, dashboardSubtitle: event.target.value }))}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg text-gray-600 focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]"
                    />
                  </div>
                ) : (
                  <>
                    <h3 className="text-2xl text-[#2E5D3E] mb-1">{settings.dashboardTitle}</h3>
                    <p className="text-gray-600">{settings.dashboardSubtitle}</p>
                  </>
                )}
                {statusMessage && <p className="mt-2 text-sm text-[#2E5D3E]">{statusMessage}</p>}
              </div>
              <button
                onClick={isEditingInicio ? saveSettings : () => setIsEditingInicio(true)}
                className="px-4 py-2 bg-[#F5F3ED] text-[#2E5D3E] rounded-lg hover:bg-[#2E5D3E] hover:text-white transition-colors flex items-center gap-2"
              >
                {isEditingInicio ? <Save className="w-4 h-4" /> : <Edit className="w-4 h-4" />}
                {isEditingInicio ? 'Guardar todo' : 'Editar inicio'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-6 mb-8">
            {settings.dashboardCards.map((card, index) => {
              const Icon = cardIcons[index] || ShoppingBag;
              return (
                <div key={index} className={`bg-white rounded-lg p-6 shadow-sm border-t-4 ${getCardBorder(card.color)}`}>
                  <div className="flex items-center justify-between mb-2">
                    {isEditingInicio ? (
                      <input
                        value={card.label}
                        onChange={(event) => updateCard(index, 'label', event.target.value)}
                        className="w-full rounded border border-gray-300 px-2 py-1 text-sm text-gray-600 focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]"
                      />
                    ) : (
                      <span className="text-gray-600 text-sm">{card.label}</span>
                    )}
                    <Icon className="w-6 h-6 text-[#FF7000] ml-2" />
                  </div>
                  {isEditingInicio ? (
                    <div className="space-y-2">
                      <input
                        value={card.value}
                        onChange={(event) => updateCard(index, 'value', event.target.value)}
                        className="w-full rounded border border-gray-300 px-2 py-1 text-2xl text-[#2E5D3E] focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]"
                      />
                      <select
                        value={card.color}
                        onChange={(event) => updateCard(index, 'color', event.target.value)}
                        className="w-full rounded border border-gray-300 px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]"
                      >
                        <option value="green">Verde</option>
                        <option value="orange">Naranja</option>
                        <option value="yellow">Amarillo</option>
                      </select>
                    </div>
                  ) : (
                    <p className="text-3xl text-[#2E5D3E]">{card.value}</p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-6">
            <div className="bg-white rounded-lg p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                {isEditingInicio ? (
                  <input
                    value={settings.dashboardRecentTitle}
                    onChange={(event) => setSettings((current) => ({ ...current, dashboardRecentTitle: event.target.value }))}
                    className="w-full rounded border border-gray-300 px-3 py-2 text-lg text-[#2E5D3E] focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]"
                  />
                ) : (
                  <h4 className="text-lg text-[#2E5D3E]">{settings.dashboardRecentTitle}</h4>
                )}
                {isEditingInicio && (
                  <button onClick={() => addOrder('dashboardRecentOrders')} className="ml-2 p-2 border border-gray-300 rounded-lg hover:bg-gray-50" aria-label="Agregar fila">
                    <Plus className="w-4 h-4" />
                  </button>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200">
                      {['#Pedido', 'Cliente', 'Fecha', 'Estado', 'Total'].map((header) => (
                        <th key={header} className="text-left py-3 px-2 text-sm text-gray-600">{header}</th>
                      ))}
                      {isEditingInicio && <th className="py-3 px-2 text-sm text-gray-600">Quitar</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {isEditingInicio ? renderEditableOrderRows('dashboardRecentOrders') : renderReadOnlyRows(settings.dashboardRecentOrders)}
                  </tbody>
                </table>
              </div>
              {!isEditingInicio && (
                <button className="mt-4 text-[#2E5D3E] text-sm hover:underline">
                  Ver todos los pedidos
                </button>
              )}
            </div>

            <div className="bg-white rounded-lg p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                {isEditingInicio ? (
                  <input
                    value={settings.dashboardPendingTitle}
                    onChange={(event) => setSettings((current) => ({ ...current, dashboardPendingTitle: event.target.value }))}
                    className="w-full rounded border border-gray-300 px-3 py-2 text-lg text-[#2E5D3E] focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]"
                  />
                ) : (
                  <h4 className="text-lg text-[#2E5D3E]">{settings.dashboardPendingTitle}</h4>
                )}
                {isEditingInicio && (
                  <button onClick={() => addOrder('dashboardPendingOrders')} className="ml-2 p-2 border border-gray-300 rounded-lg hover:bg-gray-50" aria-label="Agregar fila">
                    <Plus className="w-4 h-4" />
                  </button>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200">
                      {['#Pedido', 'Cliente', 'Fecha', 'Estado', 'Total'].map((header) => (
                        <th key={header} className="text-left py-3 px-2 text-sm text-gray-600">{header}</th>
                      ))}
                      {isEditingInicio && <th className="py-3 px-2 text-sm text-gray-600">Quitar</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {isEditingInicio ? renderEditableOrderRows('dashboardPendingOrders') : renderReadOnlyRows(settings.dashboardPendingOrders)}
                  </tbody>
                </table>
              </div>
              {!isEditingInicio && (
                <button className="mt-4 text-[#2E5D3E] text-sm hover:underline">
                  Ver reportes completos
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
