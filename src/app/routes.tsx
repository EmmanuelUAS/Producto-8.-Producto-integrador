import { createBrowserRouter } from "react-router";

import { Login } from "./pages/Login";
import { Dashboard } from "./pages/Dashboard";
import { OrderRegistration } from "./pages/OrderRegistration";
import { Inventory } from "./pages/Inventory";
import { DishCatalog } from "./pages/DishCatalog";
import { Reports } from "./pages/Reports";
import { Customers } from "./pages/Customers";
import { Employees } from "./pages/Employees";
import { Settings } from "./pages/Settings";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <Login />,
    errorElement: <h1>Error en Login</h1>,
  },
  {
    path: "/dashboard",
    element: <Dashboard />,
  },
  {
    path: "/order-registration",
    element: <OrderRegistration />,
  },
  {
    path: "/inventory",
    element: <Inventory />,
  },
  {
    path: "/catalog",
    element: <DishCatalog />,
  },
  {
    path: "/reports",
    element: <Reports />,
  },

  // 🔹 rutas que querías
  {
    path: "/clientes",
    element: <Customers />,
  },
  {
    path: "/generacion",
    element: <OrderRegistration />,
  },
  {
    path: "/empleados",
    element: <Employees />,
  },
  {
    path: "/configuracion",
    element: <Settings />,
  },

  // 🔹 evita error global
  {
    path: "*",
    element: <h1>404 - Página no encontrada</h1>,
  },
]);
