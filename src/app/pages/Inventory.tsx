import { useEffect, useMemo, useState } from 'react';
import { Sidebar } from '../components/Sidebar';
import { Header } from '../components/Header';
import { AlertTriangle, Edit, Package, Plus, Search, Trash2 } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

interface Ingredient {
  _id?: string;
  name: string;
  unit: string;
  currentStock: number;
  minStock: number;
  isActive: boolean;
}

interface InventorySummary {
  totalIngredients: number;
  lowStockCount: number;
  outOfStockCount: number;
  ingredients: Ingredient[];
}

const emptyIngredient: Ingredient = {
  name: '',
  unit: 'kg',
  currentStock: 0,
  minStock: 0,
  isActive: true,
};

function getStatus(ingredient: Ingredient) {
  if (Number(ingredient.currentStock || 0) <= 0) return 'Agotado';
  if (Number(ingredient.currentStock || 0) <= Number(ingredient.minStock || 0)) return 'Bajo stock';
  return 'Disponible';
}

function getStatusStyle(status: string) {
  if (status === 'Disponible') return 'bg-green-100 text-green-700';
  if (status === 'Bajo stock') return 'bg-orange-100 text-orange-700';
  if (status === 'Agotado') return 'bg-red-100 text-red-700';
  return 'bg-gray-100 text-gray-700';
}

export function Inventory() {
  const [summary, setSummary] = useState<InventorySummary>({
    totalIngredients: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    ingredients: [],
  });
  const [editingIngredient, setEditingIngredient] = useState<Ingredient>(emptyIngredient);
  const [searchTerm, setSearchTerm] = useState('');
  const [message, setMessage] = useState('');

  const loadInventory = async () => {
    try {
      const response = await fetch(`${API_URL}/api/inventory/summary`);
      if (!response.ok) throw new Error('No se pudo cargar el inventario.');
      setSummary(await response.json());
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No se pudo cargar el inventario.');
    }
  };

  useEffect(() => {
    loadInventory();
  }, []);

  const filteredIngredients = useMemo(
    () => summary.ingredients.filter((ingredient) => ingredient.name.toLowerCase().includes(searchTerm.toLowerCase())),
    [summary.ingredients, searchTerm]
  );

  const saveIngredient = async () => {
    setMessage('');

    try {
      const response = await fetch(`${API_URL}/api/ingredients${editingIngredient._id ? `/${editingIngredient._id}` : ''}`, {
        method: editingIngredient._id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingIngredient),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.message || 'No se pudo guardar el ingrediente.');

      setMessage(editingIngredient._id ? 'Ingrediente actualizado.' : 'Ingrediente creado.');
      setEditingIngredient(emptyIngredient);
      await loadInventory();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No se pudo guardar el ingrediente.');
    }
  };

  const deleteIngredient = async (ingredient: Ingredient) => {
    if (!ingredient._id) return;

    const response = await fetch(`${API_URL}/api/ingredients/${ingredient._id}`, { method: 'DELETE' });
    if (!response.ok) {
      const result = await response.json().catch(() => null);
      setMessage(result?.message || 'No se pudo eliminar el ingrediente.');
      return;
    }

    setMessage('Ingrediente eliminado.');
    await loadInventory();
  };

  return (
    <div className="flex h-screen bg-[#1F1F1F]">
      <Sidebar />

      <div className="flex-1 flex flex-col overflow-hidden">
        <Header title="INVENTARIO" />

        <div className="flex-1 overflow-auto bg-[#F5F3ED] p-8">
          <div className="max-w-7xl mx-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-2xl text-[#2E5D3E]">Inventario de ingredientes</h3>
              <button
                onClick={() => setEditingIngredient(emptyIngredient)}
                className="px-6 py-2 bg-[#2E5D3E] text-white rounded-lg hover:bg-[#3d7a52] transition-colors flex items-center gap-2"
              >
                <Plus className="w-5 h-5" />
                Nuevo ingrediente
              </button>
            </div>

            <div className="grid grid-cols-3 gap-6 mb-6">
              <div className="bg-white rounded-lg p-5 shadow-sm border-t-4 border-[#2E5D3E]">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Ingredientes</span>
                  <Package className="w-5 h-5 text-[#FF7000]" />
                </div>
                <p className="mt-2 text-3xl text-[#2E5D3E]">{summary.totalIngredients}</p>
              </div>
              <div className="bg-white rounded-lg p-5 shadow-sm border-t-4 border-[#FFCE32]">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Inventario bajo</span>
                  <AlertTriangle className="w-5 h-5 text-[#FF7000]" />
                </div>
                <p className="mt-2 text-3xl text-[#2E5D3E]">{summary.lowStockCount}</p>
              </div>
              <div className="bg-white rounded-lg p-5 shadow-sm border-t-4 border-red-400">
                <span className="text-sm text-gray-600">Agotados</span>
                <p className="mt-2 text-3xl text-[#2E5D3E]">{summary.outOfStockCount}</p>
              </div>
            </div>

            <div className="grid grid-cols-[1fr_360px] gap-6">
              <div>
                <div className="bg-white rounded-lg p-4 shadow-sm mb-6">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(event) => setSearchTerm(event.target.value)}
                      placeholder="Buscar ingrediente..."
                      className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]"
                    />
                  </div>
                </div>

                <div className="bg-white rounded-lg shadow-sm overflow-hidden">
                  <table className="w-full">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="text-left py-4 px-6 text-sm text-gray-600">Ingrediente</th>
                        <th className="text-center py-4 px-6 text-sm text-gray-600">Unidad</th>
                        <th className="text-center py-4 px-6 text-sm text-gray-600">Stock</th>
                        <th className="text-center py-4 px-6 text-sm text-gray-600">Minimo</th>
                        <th className="text-center py-4 px-6 text-sm text-gray-600">Nivel de stock</th>
                        <th className="text-center py-4 px-6 text-sm text-gray-600">Estado</th>
                        <th className="text-center py-4 px-6 text-sm text-gray-600">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredIngredients.map((ingredient) => {
                        const status = getStatus(ingredient);

                        return (
                          <tr key={ingredient._id} className="border-t border-gray-100 hover:bg-gray-50">
                            <td className="py-4 px-6">{ingredient.name}</td>
                            <td className="py-4 px-6 text-center">{ingredient.unit}</td>
                            <td className="py-4 px-6 text-center">{Number(ingredient.currentStock || 0).toFixed(2)}</td>
                            <td className="py-4 px-6 text-center">{Number(ingredient.minStock || 0).toFixed(2)}</td>
                            <td className="py-4 px-6 text-center">
                              <span className={`px-3 py-1 rounded-full text-xs ${getStatusStyle(status)}`}>{status}</span>
                            </td>
                            <td className="py-4 px-6 text-center">
                              <span className={`px-3 py-1 rounded-full text-xs ${ingredient.isActive === false ? 'bg-gray-100 text-gray-600' : 'bg-green-100 text-green-700'}`}>
                                {ingredient.isActive === false ? 'Inactivo' : 'Activo'}
                              </span>
                            </td>
                            <td className="py-4 px-6">
                              <div className="flex items-center justify-center gap-2">
                                <button onClick={() => setEditingIngredient(ingredient)} className="p-2 text-[#2E5D3E] hover:bg-[#edf4ef] rounded-lg" aria-label="Editar ingrediente">
                                  <Edit className="w-5 h-5" />
                                </button>
                                <button onClick={() => deleteIngredient(ingredient)} className="p-2 text-red-500 hover:bg-red-50 rounded-lg" aria-label="Eliminar ingrediente">
                                  <Trash2 className="w-5 h-5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white rounded-lg p-6 shadow-sm h-fit">
                <h4 className="text-lg text-[#2E5D3E] mb-4">{editingIngredient._id ? 'Editar ingrediente' : 'Crear ingrediente'}</h4>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm text-gray-600 mb-2">Nombre</label>
                    <input value={editingIngredient.name} onChange={(event) => setEditingIngredient((item) => ({ ...item, name: event.target.value }))} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]" />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-600 mb-2">Unidad</label>
                    <input value={editingIngredient.unit} onChange={(event) => setEditingIngredient((item) => ({ ...item, unit: event.target.value }))} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]" />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-600 mb-2">Estado</label>
                    <select
                      value={editingIngredient.isActive === false ? 'inactive' : 'active'}
                      onChange={(event) => setEditingIngredient((item) => ({ ...item, isActive: event.target.value === 'active' }))}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]"
                    >
                      <option value="active">Activo</option>
                      <option value="inactive">Inactivo</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm text-gray-600 mb-2">Stock actual</label>
                      <input type="number" value={editingIngredient.currentStock} onChange={(event) => setEditingIngredient((item) => ({ ...item, currentStock: Number(event.target.value) }))} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]" />
                    </div>
                    <div>
                      <label className="block text-sm text-gray-600 mb-2">Stock minimo</label>
                      <input type="number" value={editingIngredient.minStock} onChange={(event) => setEditingIngredient((item) => ({ ...item, minStock: Number(event.target.value) }))} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]" />
                    </div>
                  </div>
                  <button onClick={saveIngredient} disabled={!editingIngredient.name} className="w-full px-6 py-3 bg-[#2E5D3E] text-white rounded-lg hover:bg-[#3d7a52] disabled:opacity-60">
                    Guardar ingrediente
                  </button>
                  {message && <p className="text-sm text-[#2E5D3E]">{message}</p>}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
