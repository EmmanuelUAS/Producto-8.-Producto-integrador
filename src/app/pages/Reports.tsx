import { useEffect, useMemo, useRef, useState } from 'react';
import { Sidebar } from '../components/Sidebar';
import { Header } from '../components/Header';
import { Calendar, Download, Edit } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useNavigate } from 'react-router';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

interface SalesPoint {
  date: string;
  sales: number;
}

interface TopDish {
  name: string;
  quantity: number;
  sales: number;
}

interface ReportOrder {
  id: string;
  customerName: string;
  date: string;
  status: string;
  total: number;
  items: {
    dish: string;
    quantity: number;
  }[];
}

interface SalesReport {
  summary: {
    totalSales: number;
    orderCount: number;
    averageTicket: number;
    customerCount: number;
    totalItems: number;
  };
  salesByDate: SalesPoint[];
  topDishes: TopDish[];
  orders: ReportOrder[];
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
  }).format(value);
}

function getCurrentMonthRange() {
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), 1);
  const end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
  const toDateInput = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

  return {
    startDate: toDateInput(start),
    endDate: toDateInput(end),
  };
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat('es-MX', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(value));
}

function getStatusLabel(status: string) {
  const labels: Record<string, string> = {
    pendiente: 'Pendiente',
    en_proceso: 'En proceso',
    terminado: 'Terminado',
    cancelado: 'Cancelado',
  };

  return labels[status] || status;
}

export function Reports() {
  const navigate = useNavigate();
  const currentMonthRange = getCurrentMonthRange();
  const [startDate, setStartDate] = useState(currentMonthRange.startDate);
  const [endDate, setEndDate] = useState(currentMonthRange.endDate);
  const [reportType, setReportType] = useState('day');
  const [report, setReport] = useState<SalesReport | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const startDateInput = useRef<HTMLInputElement>(null);
  const endDateInput = useRef<HTMLInputElement>(null);

  const query = useMemo(
    () => new URLSearchParams({ startDate, endDate, type: reportType }).toString(),
    [endDate, reportType, startDate]
  );

  const loadReport = async () => {
    setIsLoading(true);
    setError('');

    try {
      const response = await fetch(`${API_URL}/api/reports/sales?${query}`);

      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.message || 'No se pudo cargar el reporte.');
      }

      setReport(await response.json());
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'No se pudo cargar el reporte.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, [query]);

  const exportCsv = () => {
    window.location.href = `${API_URL}/api/reports/sales.csv?${query}`;
  };

  const hasValidRange = Boolean(startDate && endDate && startDate <= endDate);

  const salesData = report?.salesByDate.map((point) => ({
    date: point.date.slice(5),
    sales: point.sales,
  })) ?? [];

  const topDishes = report?.topDishes ?? [];
  const reportOrders = report?.orders ?? [];
  const maxDishQuantity = Math.max(...topDishes.map((dish) => dish.quantity), 1);

  const statistics = [
    { label: 'Ventas totales', value: formatCurrency(report?.summary.totalSales ?? 0) },
    { label: 'Pedidos realizados', value: report?.summary.orderCount ?? 0 },
    { label: 'Ticket promedio', value: formatCurrency(report?.summary.averageTicket ?? 0) },
    { label: 'Clientes atendidos', value: report?.summary.customerCount ?? 0 },
    { label: 'Platillos vendidos', value: report?.summary.totalItems ?? 0 },
  ];

  return (
    <div className="flex h-screen bg-[#1F1F1F]">
      <Sidebar />

      <div className="flex-1 flex flex-col overflow-hidden">
        <Header title="REPORTES" />

        <div className="flex-1 overflow-auto bg-[#F5F3ED] p-8">
          <div className="max-w-7xl mx-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-2xl text-[#2E5D3E]">Reportes de Ventas</h3>
              <div className="flex items-center gap-3">
                <button
                  onClick={loadReport}
                  disabled={isLoading || !hasValidRange}
                  className="px-6 py-2 bg-[#2E5D3E] text-white rounded-lg hover:bg-[#3d7a52] disabled:opacity-60 transition-colors flex items-center gap-2"
                >
                  Generar reporte
                </button>
                <button
                  onClick={exportCsv}
                  disabled={!hasValidRange}
                  className="px-5 py-2 border border-[#2E5D3E] text-[#2E5D3E] rounded-lg hover:bg-[#edf4ef] transition-colors flex items-center gap-2"
                >
                  <Download className="w-5 h-5" />
                  Exportar CSV
                </button>
              </div>
            </div>

            {/* Filters */}
            <div className="bg-white rounded-lg p-4 shadow-sm mb-6">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm text-gray-600 mb-2">Fecha inicial</label>
                  <div className="flex items-center gap-2">
                    <input
                      ref={startDateInput}
                      type="date"
                      value={startDate}
                      onChange={(event) => setStartDate(event.target.value)}
                      max={endDate || undefined}
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]"
                    />
                    <button type="button" onClick={() => startDateInput.current?.showPicker?.()} className="p-2 border border-gray-300 rounded-lg hover:bg-gray-50" aria-label="Elegir fecha inicial">
                      <Calendar className="w-5 h-5" />
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-2">Fecha final</label>
                  <div className="flex items-center gap-2">
                    <input
                      ref={endDateInput}
                      type="date"
                      value={endDate}
                      onChange={(event) => setEndDate(event.target.value)}
                      min={startDate || undefined}
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]"
                    />
                    <button type="button" onClick={() => endDateInput.current?.showPicker?.()} className="p-2 border border-gray-300 rounded-lg hover:bg-gray-50" aria-label="Elegir fecha final">
                      <Calendar className="w-5 h-5" />
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-2">Tipo de reporte</label>
                  <select
                    value={reportType}
                    onChange={(event) => setReportType(event.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]"
                  >
                    <option value="day">Ventas por día</option>
                    <option value="week">Ventas por semana</option>
                    <option value="month">Ventas por mes</option>
                  </select>
                </div>
              </div>
            </div>

            {error && (
              <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="grid grid-cols-3 gap-6">
              {/* Sales Chart */}
              <div className="col-span-2 bg-white rounded-lg p-6 shadow-sm">
                <h4 className="text-lg text-[#2E5D3E] mb-4">Ventas por periodo</h4>
                {salesData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={salesData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                      <XAxis dataKey="date" stroke="#6b7280" />
                      <YAxis stroke="#6b7280" />
                      <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                      <Line
                        type="monotone"
                        dataKey="sales"
                        stroke="#2E5D3E"
                        strokeWidth={3}
                        dot={{ fill: '#2E5D3E', r: 4 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[300px] flex items-center justify-center text-gray-500">
                    {isLoading ? 'Cargando reporte...' : 'No hay ventas en este periodo'}
                  </div>
                )}
              </div>

              {/* Statistics */}
              <div className="bg-white rounded-lg p-6 shadow-sm">
                <h4 className="text-lg text-[#2E5D3E] mb-4">Resumen</h4>
                <div className="space-y-4">
                  {statistics.map((stat, index) => (
                    <div key={index} className={`${index === 0 ? 'pb-4 border-b border-gray-200' : ''}`}>
                      <p className="text-sm text-gray-600">{stat.label}</p>
                      <p className="text-xl text-[#2E5D3E]">{stat.value}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Top Dishes */}
              <div className="bg-white rounded-lg p-6 shadow-sm">
                <h4 className="text-lg text-[#2E5D3E] mb-4">Platillos más vendidos</h4>
                <div className="space-y-3">
                  {topDishes.length > 0 ? topDishes.map((dish, index) => (
                    <div key={dish.name} className="flex items-center justify-between">
                      <span className="text-sm text-gray-700">{dish.name}</span>
                      <div className="flex items-center gap-2">
                        <div className="w-32 h-2 bg-gray-200 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#2E5D3E] rounded-full"
                            style={{ width: `${(dish.quantity / maxDishQuantity) * 100}%` }}
                          ></div>
                        </div>
                        <span className="text-sm text-gray-600 w-8">{dish.quantity}</span>
                      </div>
                    </div>
                  )) : (
                    <p className="text-sm text-gray-500">Sin platillos vendidos en este periodo.</p>
                  )}
                </div>
              </div>

              {/* Popular Dishes List */}
              <div className="col-span-2 bg-white rounded-lg p-6 shadow-sm">
                <h4 className="text-lg text-[#2E5D3E] mb-4">Detalles de platillos populares</h4>
                <div className="space-y-3">
                  {topDishes.length > 0 ? topDishes.map((dish) => (
                    <div key={dish.name} className="flex items-center gap-4">
                      <span className="text-sm text-gray-700 w-48">{dish.name}</span>
                      <div className="flex-1 h-6 bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#2E5D3E] rounded-full flex items-center justify-end pr-2"
                          style={{ width: `${(dish.quantity / maxDishQuantity) * 100}%` }}
                        >
                          <span className="text-xs text-white">{dish.quantity}</span>
                        </div>
                      </div>
                    </div>
                  )) : (
                    <p className="text-sm text-gray-500">Genera pedidos para ver este detalle.</p>
                  )}
                </div>
              </div>

              <div className="col-span-3 bg-white rounded-lg p-6 shadow-sm">
                <h4 className="text-lg text-[#2E5D3E] mb-4">Pedidos en el reporte</h4>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-gray-200">
                        <th className="text-left py-3 px-2 text-sm text-gray-600">Cliente</th>
                        <th className="text-left py-3 px-2 text-sm text-gray-600">Fecha</th>
                        <th className="text-center py-3 px-2 text-sm text-gray-600">Estado</th>
                        <th className="text-left py-3 px-2 text-sm text-gray-600">Platillos</th>
                        <th className="text-right py-3 px-2 text-sm text-gray-600">Total</th>
                        <th className="text-center py-3 px-2 text-sm text-gray-600">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reportOrders.length > 0 ? reportOrders.map((order) => (
                        <tr key={order.id} className="border-b border-gray-100 hover:bg-gray-50">
                          <td className="py-3 px-2 text-sm">{order.customerName}</td>
                          <td className="py-3 px-2 text-sm">{formatDateTime(order.date)}</td>
                          <td className="py-3 px-2 text-center">
                            <span className="rounded-full bg-[#edf4ef] px-3 py-1 text-xs text-[#2E5D3E]">
                              {getStatusLabel(order.status)}
                            </span>
                          </td>
                          <td className="py-3 px-2 text-sm text-gray-700">
                            {order.items.map((item) => `${item.quantity} ${item.dish}`).join(', ')}
                          </td>
                          <td className="py-3 px-2 text-right text-sm">{formatCurrency(order.total)}</td>
                          <td className="py-3 px-2 text-center">
                            <button
                              onClick={() => navigate(`/order-registration?orderId=${order.id}`)}
                              className="mx-auto rounded-lg p-2 text-[#2E5D3E] hover:bg-[#edf4ef]"
                              aria-label="Editar pedido"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      )) : (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-sm text-gray-500">
                            No hay pedidos en este periodo.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
