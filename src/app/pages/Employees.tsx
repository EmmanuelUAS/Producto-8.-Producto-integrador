import { useEffect, useState } from 'react';
import { Sidebar } from '../components/Sidebar';
import { Header } from '../components/Header';
import { Edit, Plus, Trash2, UserCog } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

type EmployeeRole = 'admin' | 'cocina' | 'caja';

interface Employee {
  _id?: string;
  name: string;
  email: string;
  role: EmployeeRole;
  isActive: boolean;
}

const emptyEmployee: Employee = {
  name: '',
  email: '',
  role: 'caja',
  isActive: true,
};

const rolePermissions = {
  admin: 'Acceso completo a pedidos, catalogos, inventario, empleados y configuracion.',
  cocina: 'Puede revisar pedidos, cambiar estados y consultar recetas.',
  caja: 'Puede crear pedidos, cobrar y consultar clientes.',
};

export function Employees() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [editingEmployee, setEditingEmployee] = useState<Employee>(emptyEmployee);
  const [message, setMessage] = useState('');

  const loadEmployees = async () => {
    try {
      const response = await fetch(`${API_URL}/api/employees`);
      if (!response.ok) throw new Error('No se pudieron cargar los empleados.');
      setEmployees(await response.json());
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No se pudieron cargar los empleados.');
    }
  };

  useEffect(() => {
    loadEmployees();
  }, []);

  const saveEmployee = async () => {
    try {
      const response = await fetch(`${API_URL}/api/employees${editingEmployee._id ? `/${editingEmployee._id}` : ''}`, {
        method: editingEmployee._id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingEmployee),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.message || 'No se pudo guardar el empleado.');

      setMessage(editingEmployee._id ? 'Empleado actualizado.' : 'Empleado creado.');
      setEditingEmployee(emptyEmployee);
      await loadEmployees();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No se pudo guardar el empleado.');
    }
  };

  const deleteEmployee = async (employee: Employee) => {
    if (!employee._id) return;

    try {
      const response = await fetch(`${API_URL}/api/employees/${employee._id}`, { method: 'DELETE' });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.message || 'No se pudo eliminar el empleado.');
      setMessage('Empleado eliminado.');
      await loadEmployees();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No se pudo eliminar el empleado.');
    }
  };

  return (
    <div className="flex h-screen bg-[#1F1F1F]">
      <Sidebar />

      <div className="flex-1 flex flex-col overflow-hidden">
        <Header title="EMPLEADOS" />

        <div className="flex-1 overflow-auto bg-[#F5F3ED] p-8">
          <div className="max-w-7xl mx-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-2xl text-[#2E5D3E]">Empleados y roles</h3>
              <button onClick={() => setEditingEmployee(emptyEmployee)} className="px-6 py-2 bg-[#2E5D3E] text-white rounded-lg hover:bg-[#3d7a52] transition-colors flex items-center gap-2">
                <Plus className="w-5 h-5" />
                Nuevo empleado
              </button>
            </div>

            <div className="grid grid-cols-[1fr_380px] gap-6">
              <div className="bg-white rounded-lg shadow-sm overflow-hidden">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="text-left py-4 px-6 text-sm text-gray-600">Empleado</th>
                      <th className="text-left py-4 px-6 text-sm text-gray-600">Correo</th>
                      <th className="text-center py-4 px-6 text-sm text-gray-600">Rol</th>
                      <th className="text-center py-4 px-6 text-sm text-gray-600">Estado</th>
                      <th className="text-center py-4 px-6 text-sm text-gray-600">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {employees.map((employee) => (
                      <tr key={employee._id} className="border-t border-gray-100 hover:bg-gray-50">
                        <td className="py-4 px-6">{employee.name}</td>
                        <td className="py-4 px-6 text-sm text-gray-600">{employee.email}</td>
                        <td className="py-4 px-6 text-center">
                          <span className="rounded-full bg-[#edf4ef] px-3 py-1 text-xs text-[#2E5D3E]">{employee.role}</span>
                        </td>
                        <td className="py-4 px-6 text-center">{employee.isActive ? 'Activo' : 'Inactivo'}</td>
                        <td className="py-4 px-6">
                          <div className="flex items-center justify-center gap-2">
                            <button onClick={() => setEditingEmployee(employee)} className="p-2 text-[#2E5D3E] hover:bg-[#edf4ef] rounded-lg" aria-label="Editar empleado">
                              <Edit className="w-5 h-5" />
                            </button>
                            <button onClick={() => deleteEmployee(employee)} className="p-2 text-red-500 hover:bg-red-50 rounded-lg" aria-label="Eliminar empleado">
                              <Trash2 className="w-5 h-5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="space-y-6">
                <div className="bg-white rounded-lg p-6 shadow-sm">
                  <div className="flex items-center gap-2 mb-4">
                    <UserCog className="w-5 h-5 text-[#FF7000]" />
                    <h4 className="text-lg text-[#2E5D3E]">{editingEmployee._id ? 'Editar empleado' : 'Crear empleado'}</h4>
                  </div>
                  <div className="space-y-4">
                    <input value={editingEmployee.name} onChange={(event) => setEditingEmployee((employee) => ({ ...employee, name: event.target.value }))} placeholder="Nombre" className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]" />
                    <input value={editingEmployee.email} onChange={(event) => setEditingEmployee((employee) => ({ ...employee, email: event.target.value }))} placeholder="Correo" className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]" />
                    <select value={editingEmployee.role} onChange={(event) => setEditingEmployee((employee) => ({ ...employee, role: event.target.value as EmployeeRole }))} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]">
                      <option value="admin">admin</option>
                      <option value="cocina">cocina</option>
                      <option value="caja">caja</option>
                    </select>
                    <label className="flex items-center gap-2 text-sm text-gray-700">
                      <input type="checkbox" checked={editingEmployee.isActive} onChange={(event) => setEditingEmployee((employee) => ({ ...employee, isActive: event.target.checked }))} />
                      Empleado activo
                    </label>
                    <button onClick={saveEmployee} disabled={!editingEmployee.name} className="w-full px-6 py-3 bg-[#2E5D3E] text-white rounded-lg hover:bg-[#3d7a52] disabled:opacity-60">
                      Guardar empleado
                    </button>
                    {message && <p className="text-sm text-[#2E5D3E]">{message}</p>}
                  </div>
                </div>

                <div className="bg-white rounded-lg p-6 shadow-sm">
                  <h4 className="text-lg text-[#2E5D3E] mb-3">Permisos por rol</h4>
                  <div className="space-y-3">
                    {Object.entries(rolePermissions).map(([role, description]) => (
                      <div key={role} className="rounded-lg border border-gray-200 p-3">
                        <p className="text-sm text-[#2E5D3E]">{role}</p>
                        <p className="text-xs text-gray-600">{description}</p>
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
  );
}
