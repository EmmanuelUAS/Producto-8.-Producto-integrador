import { useEffect, useState } from 'react';
import { Bell, RefreshCw, User } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

interface HeaderProps {
  title: string;
}

interface Notification {
  id: string;
  title: string;
  message: string;
  type: string;
}

export function Header({ title }: HeaderProps) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const loadNotifications = async () => {
    setIsLoading(true);

    try {
      const response = await fetch(`${API_URL}/api/notifications`);
      if (!response.ok) throw new Error('No se pudieron cargar las notificaciones.');
      setNotifications(await response.json());
    } catch {
      setNotifications([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  return (
    <div className="bg-[#1F1F1F] text-white px-8 py-4 flex items-center justify-between">
      <h2 className="text-lg">{title}</h2>
      
      <div className="flex items-center gap-4">
        <div className="relative">
          <button onClick={() => setIsOpen((open) => !open)} className="relative rounded-lg p-2 hover:bg-white/10" aria-label="Ver notificaciones">
            <Bell className="w-5 h-5" />
            {notifications.length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 bg-[#FF7000] rounded-full text-xs flex items-center justify-center">
                {notifications.length}
              </span>
            )}
          </button>

          {isOpen && (
            <div className="absolute right-0 top-11 z-50 w-80 rounded-lg border border-gray-200 bg-white text-[#1F1F1F] shadow-xl">
              <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
                <h3 className="text-sm font-semibold text-[#2E5D3E]">Notificaciones</h3>
                <button onClick={loadNotifications} className="rounded-lg p-1 text-gray-500 hover:bg-gray-100" aria-label="Actualizar notificaciones">
                  <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>
              <div className="max-h-80 overflow-auto p-2">
                {notifications.length > 0 ? (
                  notifications.map((notification) => (
                    <div key={notification.id} className="rounded-lg px-3 py-3 hover:bg-[#F5F3ED]">
                      <p className="text-sm font-medium text-[#2E5D3E]">{notification.title}</p>
                      <p className="mt-1 text-xs text-gray-600">{notification.message}</p>
                    </div>
                  ))
                ) : (
                  <p className="px-3 py-6 text-center text-sm text-gray-500">
                    No hay notificaciones pendientes.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
        
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-[#FF7000] rounded-full flex items-center justify-center">
            <User className="w-5 h-5" />
          </div>
          <span className="text-sm">Empleado</span>
        </div>
      </div>
    </div>
  );
}
