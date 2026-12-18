import { Home, Package, Users, UtensilsCrossed, BarChart3, ShoppingCart, ClipboardList, Settings, LogOut } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router';

export function Sidebar() {
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem('mayel-session');
    navigate('/');
  };
  
  const menuItems = [
    { icon: Home, label: 'Inicio', path: '/dashboard' },
    { icon: Package, label: 'Pedidos', path: '/order-registration' },
    { icon: Users, label: 'Clientes', path: '/clientes' },
    { icon: UtensilsCrossed, label: 'Platillos', path: '/catalog' },
    { icon: ClipboardList, label: 'Ingredientes', path: '/inventory' },
    { icon: ShoppingCart, label: 'Generación', path: '/generacion' },
    { icon: Package, label: 'Empleados', path: '/empleados' },
    { icon: BarChart3, label: 'Reportes', path: '/reports' },
    { icon: Settings, label: 'Configuración', path: '/configuracion' },
  ];

  return (
    <div className="w-64 bg-[#2E5D3E] h-screen flex flex-col">
      <div className="p-6 border-b border-[#3d7a52]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center">
            <UtensilsCrossed className="w-6 h-6 text-[#2E5D3E]" />
          </div>
          <div>
            <h1 className="text-[#FF7000] text-xl font-semibold italic" translate="no">Mayel</h1>
            <p className="text-white text-xs">COCINA ECONÓMICA</p>
          </div>
        </div>
      </div>
      
      <nav className="flex-1 py-4">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;
          
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex items-center gap-3 px-6 py-3 transition-colors ${
                isActive 
                  ? 'bg-[#3d7a52] text-white border-l-4 border-[#FF7000]' 
                  : 'text-gray-200 hover:bg-[#3d7a52]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
      
      <div className="p-6 border-t border-[#3d7a52]">
        <button onClick={handleLogout} className="flex items-center gap-3 text-gray-200 hover:text-white transition-colors w-full">
          <div className="w-8 h-8 bg-[#FF7000] rounded-full flex items-center justify-center text-white">
            <LogOut className="w-4 h-4" />
          </div>
          <span>Cerrar sesión</span>
        </button>
      </div>
    </div>
  );
}
