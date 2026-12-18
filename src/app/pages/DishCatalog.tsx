import { useEffect, useMemo, useState } from 'react';
import { Sidebar } from '../components/Sidebar';
import { Header } from '../components/Header';
import { Edit, Plus, Search, Trash2 } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

interface Ingredient {
  _id: string;
  name: string;
  unit: string;
}

interface RecipeItem {
  ingredientId?: string;
  name: string;
  quantity: number;
  unit: string;
}

interface Dish {
  _id?: string;
  name: string;
  price: number;
  image: string;
  isActive: boolean;
  ingredients: RecipeItem[];
}

const emptyDish: Dish = {
  name: '',
  price: 0,
  image: '',
  isActive: true,
  ingredients: [],
};

export function DishCatalog() {
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [editingDish, setEditingDish] = useState<Dish>(emptyDish);
  const [message, setMessage] = useState('');

  const loadData = async () => {
    try {
      const [dishResponse, ingredientResponse] = await Promise.all([
        fetch(`${API_URL}/api/dishes?includeInactive=true`),
        fetch(`${API_URL}/api/ingredients`),
      ]);
      if (!dishResponse.ok || !ingredientResponse.ok) throw new Error('No se pudo cargar el catálogo y sus ingredientes.');
      setDishes(await dishResponse.json());
      setIngredients(await ingredientResponse.json());
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No se pudo cargar el catálogo.');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredDishes = useMemo(
    () => dishes.filter((dish) => dish.name.toLowerCase().includes(searchTerm.toLowerCase())),
    [dishes, searchTerm]
  );

  const setRecipeIngredient = (index: number, ingredientId: string) => {
    const ingredient = ingredients.find((item) => item._id === ingredientId);
    if (!ingredient) return;

    setEditingDish((dish) => ({
      ...dish,
      ingredients: dish.ingredients.map((item, itemIndex) =>
        itemIndex === index
          ? { ...item, ingredientId: ingredient._id, name: ingredient.name, unit: ingredient.unit }
          : item
      ),
    }));
  };

  const setRecipeQuantity = (index: number, quantity: number) => {
    setEditingDish((dish) => ({
      ...dish,
      ingredients: dish.ingredients.map((item, itemIndex) =>
        itemIndex === index ? { ...item, quantity } : item
      ),
    }));
  };

  const addRecipeItem = () => {
    const ingredient = ingredients[0];
    if (!ingredient) return;

    setEditingDish((dish) => ({
      ...dish,
      ingredients: [
        ...dish.ingredients,
        { ingredientId: ingredient._id, name: ingredient.name, quantity: 1, unit: ingredient.unit },
      ],
    }));
  };

  const removeRecipeItem = (index: number) => {
    setEditingDish((dish) => ({
      ...dish,
      ingredients: dish.ingredients.filter((_, itemIndex) => itemIndex !== index),
    }));
  };

  const saveDish = async () => {
    setMessage('');

    try {
      const response = await fetch(`${API_URL}/api/dishes${editingDish._id ? `/${editingDish._id}` : ''}`, {
        method: editingDish._id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingDish),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.message || 'No se pudo guardar el platillo.');

      setMessage(editingDish._id ? 'Platillo actualizado.' : 'Platillo creado.');
      setEditingDish(emptyDish);
      await loadData();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No se pudo guardar el platillo.');
    }
  };

  const deleteDish = async (dish: Dish) => {
    if (!dish._id) return;

    const response = await fetch(`${API_URL}/api/dishes/${dish._id}`, { method: 'DELETE' });
    if (response.ok) {
      const result = await response.json();
      setMessage(result.deactivated ? 'Platillo desactivado porque ya existe en pedidos.' : 'Platillo eliminado.');
      await loadData();
    } else {
      const result = await response.json().catch(() => null);
      setMessage(result?.message || 'No se pudo eliminar el platillo.');
    }
  };

  return (
    <div className="flex h-screen bg-[#1F1F1F]">
      <Sidebar />

      <div className="flex-1 flex flex-col overflow-hidden">
        <Header title="CATALOGO DE PLATILLOS" />

        <div className="flex-1 overflow-auto bg-[#F5F3ED] p-8">
          <div className="max-w-7xl mx-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-2xl text-[#2E5D3E]">Catalogo de platillos</h3>
              <button
                onClick={() => setEditingDish(emptyDish)}
                className="px-6 py-2 bg-[#2E5D3E] text-white rounded-lg hover:bg-[#3d7a52] transition-colors flex items-center gap-2"
              >
                <Plus className="w-5 h-5" />
                Nuevo platillo
              </button>
            </div>

            <div className="grid grid-cols-[1fr_420px] gap-6">
              <div>
                <div className="bg-white rounded-lg p-4 shadow-sm mb-6">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(event) => setSearchTerm(event.target.value)}
                      placeholder="Buscar platillo..."
                      className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  {filteredDishes.map((dish) => (
                    <div key={dish._id} className={`bg-white rounded-lg shadow-sm overflow-hidden ${dish.isActive ? '' : 'opacity-60'}`}>
                      <div className="relative h-40 bg-gray-200">
                        {dish.image ? (
                          <img src={dish.image} alt={dish.name} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-gray-500">Sin imagen</div>
                        )}
                      </div>
                      <div className="p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h4 className="text-lg text-[#2E5D3E]">{dish.name}</h4>
                            <p className="text-xl text-[#FF7000]">${Number(dish.price || 0).toFixed(2)}</p>
                            {!dish.isActive && <p className="text-xs text-gray-500">Desactivado</p>}
                          </div>
                          <div className="flex gap-2">
                            <button onClick={() => setEditingDish(dish)} className="p-2 text-[#2E5D3E] hover:bg-[#edf4ef] rounded-lg" aria-label="Editar platillo">
                              <Edit className="w-5 h-5" />
                            </button>
                            <button onClick={() => deleteDish(dish)} className="p-2 text-red-500 hover:bg-red-50 rounded-lg" aria-label="Eliminar platillo">
                              <Trash2 className="w-5 h-5" />
                            </button>
                          </div>
                        </div>
                        <p className="mt-3 text-sm text-gray-600">
                          {dish.ingredients?.length ? dish.ingredients.map((item) => item.name).join(', ') : 'Sin ingredientes ligados'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-lg p-6 shadow-sm h-fit">
                <h4 className="text-lg text-[#2E5D3E] mb-4">{editingDish._id ? 'Editar platillo' : 'Crear platillo'}</h4>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm text-gray-600 mb-2">Nombre</label>
                    <input value={editingDish.name} onChange={(event) => setEditingDish((dish) => ({ ...dish, name: event.target.value }))} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]" />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-600 mb-2">Precio</label>
                    <input type="number" value={editingDish.price} onChange={(event) => setEditingDish((dish) => ({ ...dish, price: Number(event.target.value) }))} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]" />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-600 mb-2">Imagen URL</label>
                    <input value={editingDish.image} onChange={(event) => setEditingDish((dish) => ({ ...dish, image: event.target.value }))} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]" />
                  </div>
                  <label className="flex items-center gap-2 text-sm text-gray-700">
                    <input type="checkbox" checked={editingDish.isActive} onChange={(event) => setEditingDish((dish) => ({ ...dish, isActive: event.target.checked }))} />
                    Activo para venta
                  </label>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-sm text-gray-600">Ingredientes del platillo</label>
                      <button onClick={addRecipeItem} className="p-2 border border-gray-300 rounded-lg hover:bg-gray-50" aria-label="Agregar ingrediente">
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="space-y-2">
                      {editingDish.ingredients.map((item, index) => (
                        <div key={`${item.name}-${index}`} className="grid grid-cols-[1fr_88px_32px] gap-2">
                          <select value={item.ingredientId || ''} onChange={(event) => setRecipeIngredient(index, event.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]">
                            {ingredients.map((ingredient) => (
                              <option key={ingredient._id} value={ingredient._id}>{ingredient.name} ({ingredient.unit})</option>
                            ))}
                          </select>
                          <input type="number" min="0" value={item.quantity} onChange={(event) => setRecipeQuantity(index, Number(event.target.value))} className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]" />
                          <button onClick={() => removeRecipeItem(index)} className="text-red-500 hover:bg-red-50 rounded-lg" aria-label="Quitar ingrediente">
                            <Trash2 className="mx-auto w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <button onClick={saveDish} disabled={!editingDish.name} className="w-full px-6 py-3 bg-[#2E5D3E] text-white rounded-lg hover:bg-[#3d7a52] disabled:opacity-60">
                    Guardar platillo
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
