# Prototipo API Cocina Económica

Aplicación web para administrar pedidos, platillos, inventario, clientes y reportes. La API guarda los datos en MongoDB.

## Requisitos

- Node.js 18 o posterior.
- MongoDB local o una instancia de MongoDB Atlas.

## Configuración

1. Instala las dependencias desde la carpeta principal: `npm install`.
2. Instala las dependencias de la API: `npm --prefix server install`.
3. Copia `server/.env.example` como `server/.env` y ajusta `MONGODB_URI` y `MONGODB_DB` a tu instancia. Para MongoDB local puedes dejar los valores de ejemplo.
4. Si la API está en otra dirección, crea un archivo `.env` en la carpeta principal y define `VITE_API_URL` con la URL base de la API (por ejemplo, `http://localhost:4000`).

## Iniciar en desarrollo

Abre dos terminales en la carpeta principal:

- Terminal 1: `npm run dev:api`
- Terminal 2: `npm run dev`
- usuario: Mayel
- contrasena: 123456

Abre la dirección que muestra Vite, normalmente `http://localhost:5173`. La API está en `http://localhost:4000`; puedes comprobar MongoDB en `http://localhost:4000/api/health`.

La API crea datos de ejemplo en una base vacía. Conserva los registros que ya existen.

## Producción

Genera el sitio con `npm run build`. Inicia la API con `npm run start:api` y configura el servidor web para servir `dist/`. Define `PORT`, `MONGODB_URI`, `MONGODB_DB` y `APP_URL` en el entorno del servidor. La recuperación por correo también requiere las variables `SMTP_*` documentadas en `server/.env.example`.
