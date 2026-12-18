import { useEffect, useState } from 'react';
import { Sidebar } from '../components/Sidebar';
import { Header } from '../components/Header';
import { Save, Settings as SettingsIcon } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

interface SystemSettings {
  businessName: string;
  taxRate: number;
  currency: string;
  lowStockAlert: boolean;
}

const defaultSettings: SystemSettings = {
  businessName: 'Mayel Cocina Economica',
  taxRate: 0,
  currency: 'MXN',
  lowStockAlert: true,
};

export function Settings() {
  const [settings, setSettings] = useState<SystemSettings>(defaultSettings);
  const [message, setMessage] = useState('');
  const [currentUser, setCurrentUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('mayel-session') || '{}').user || 'Mayel'; }
    catch { return 'Mayel'; }
  });
  const [currentPassword, setCurrentPassword] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [accountMessage, setAccountMessage] = useState('');

  const loadSettings = async () => {
    try {
      const response = await fetch(`${API_URL}/api/settings`);
      if (!response.ok) throw new Error('No se pudo cargar la configuración.');
      const data = await response.json();
      setSettings({
        businessName: data?.businessName || defaultSettings.businessName,
        taxRate: Number(data?.taxRate || 0),
        currency: data?.currency || 'MXN',
        lowStockAlert: data?.lowStockAlert !== false,
      });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No se pudo cargar la configuración.');
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const saveSettings = async () => {
    try {
      const response = await fetch(`${API_URL}/api/settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      if (!response.ok) throw new Error('No se pudo guardar la configuración.');
      setMessage('Configuración guardada.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No se pudo guardar la configuración.');
    }
  };

  const changeUsername = async (event: React.FormEvent) => {
    event.preventDefault();
    setAccountMessage('');
    try {
      const response = await fetch(`${API_URL}/api/auth/change-username`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentUser, currentPassword, newUsername }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'No se pudo cambiar el usuario.');
      const nextUser = result.user;
      setCurrentUser(nextUser);
      setNewUsername('');
      setCurrentPassword('');
      const session = JSON.parse(localStorage.getItem('mayel-session') || '{}');
      localStorage.setItem('mayel-session', JSON.stringify({ ...session, user: nextUser }));
      if (localStorage.getItem('mayel-remember-user')) localStorage.setItem('mayel-remember-user', nextUser);
      setAccountMessage('Nombre de usuario actualizado.');
    } catch (error) {
      setAccountMessage(error instanceof Error ? error.message : 'No se pudo cambiar el usuario.');
    }
  };

  return (
    <div className="flex h-screen bg-[#1F1F1F]">
      <Sidebar />

      <div className="flex-1 flex flex-col overflow-hidden">
        <Header title="CONFIGURACION" />

        <div className="flex-1 overflow-auto bg-[#F5F3ED] p-8">
          <div className="max-w-4xl mx-auto">
            <div className="flex items-center gap-3 mb-6">
              <SettingsIcon className="w-7 h-7 text-[#FF7000]" />
              <h3 className="text-2xl text-[#2E5D3E]">Parametros del sistema</h3>
            </div>

            <div className="bg-white rounded-lg p-6 shadow-sm">
              <div className="grid grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm text-gray-600 mb-2">Nombre del negocio</label>
                  <input
                    value={settings.businessName}
                    onChange={(event) => setSettings((current) => ({ ...current, businessName: event.target.value }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-2">Moneda</label>
                  <select
                    value={settings.currency}
                    onChange={(event) => setSettings((current) => ({ ...current, currency: event.target.value }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]"
                  >
                    <option value="MXN">MXN</option>
                    <option value="USD">USD</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-2">Impuesto</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={settings.taxRate}
                    onChange={(event) => setSettings((current) => ({ ...current, taxRate: Number(event.target.value) }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2E5D3E]"
                  />
                </div>
                <div className="flex items-end">
                  <label className="flex items-center gap-2 text-sm text-gray-700">
                    <input
                      type="checkbox"
                      checked={settings.lowStockAlert}
                      onChange={(event) => setSettings((current) => ({ ...current, lowStockAlert: event.target.checked }))}
                    />
                    Activar alertas de inventario bajo
                  </label>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-gray-200 pt-5">
                <p className="text-sm text-gray-600">{message}</p>
                <button onClick={saveSettings} className="px-6 py-3 bg-[#2E5D3E] text-white rounded-lg hover:bg-[#3d7a52] flex items-center gap-2">
                  <Save className="w-5 h-5" />
                  Guardar configuracion
                </button>
              </div>
            </div>

            <div className="mt-8 bg-white rounded-lg p-6 shadow-sm">
              <h3 className="text-xl text-[#2E5D3E] mb-2">Cuenta de acceso</h3>
              <p className="text-sm text-gray-600 mb-5">Usuario actual: <strong>{currentUser}</strong></p>
              <form onSubmit={changeUsername} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                <div>
                  <label className="block text-sm text-gray-600 mb-2">Contraseña actual</label>
                  <input type="password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className="w-full px-4 py-2 border border-gray-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-2">Nuevo usuario</label>
                  <input type="text" required minLength={3} maxLength={32} value={newUsername} onChange={(event) => setNewUsername(event.target.value)} className="w-full px-4 py-2 border border-gray-300 rounded-lg" />
                </div>
                <button type="submit" className="px-6 py-2 bg-[#2E5D3E] text-white rounded-lg hover:bg-[#3d7a52]">Cambiar usuario</button>
              </form>
              {accountMessage && <p className="mt-4 text-sm text-[#2E5D3E]">{accountMessage}</p>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
