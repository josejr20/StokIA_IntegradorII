# StockIA Backend

API RESTful para gestión de inventario con arquitectura MVC + DTO, autenticación JWT, integración ML y documentación Swagger.

## Requisitos

- Node.js 18+
- PostgreSQL 15+
- npm 9+

## Variables de entorno

Copiar `.env.example` a `.env` y ajustar:

| Variable | Descripción | Ejemplo |
|----------|-------------|---------|
| `PORT` | Puerto del servidor | `3000` |
| `DB_HOST` | Host PostgreSQL | `localhost` |
| `DB_PORT` | Puerto PostgreSQL | `5432` |
| `DB_NAME` | Nombre de base de datos | `stockia` |
| `DB_USER` | Usuario PostgreSQL | `postgres` |
| `DB_PASSWORD` | Contraseña PostgreSQL | `secret` |
| `JWT_SECRET` | Secreto para firmar tokens | `clave-secreta-larga` |
| `JWT_EXPIRES_IN` | Expiración access token | `15m` |
| `JWT_REFRESH_EXPIRES_IN` | Expiración refresh token | `7d` |
| `BREVO_API_KEY` | Clave API REST de Brevo (no la clave SMTP) | No publicar |
| `BREVO_SENDER_EMAIL` | Remitente verificado en Brevo (alternativo a `EMAIL_FROM`) | `correo@dominio.com` |
| `EMAIL_FROM` | Remitente verificado en Brevo | `correo@dominio.com` |
| `FRONTEND_URL` | URL del frontend para CORS | `http://localhost:5173` |

## Instalación

```bash
cd backend
npm install
```

## Base de datos

### Esquema automático (development)

```bash
npm run seed
```

Ejecuta `src/utils/seed.js` que a su vez invoca `seedService.seedInicial()` para crear:
- Permisos y roles base (Administrador, Encargado de Inventario, Encargado de Almacén, Jefe de Ventas)
- Unidades de medida
- Tipos de envase

### Esquema SQL (producción / migraciones)

Para una base nueva, usar este orden real de carga:

1. `postgresql/BackupStokIAV3.sql` - esquema base y datos principales
2. `postgresql/manual/05_importaciones_ventas.sql` - permisos y soporte de importación de ventas
3. `npm run seed` - permisos, roles y catálogos base del sistema

> **Nota:** Este orden es el que deja la base compatible con el código actual. Si se ejecuta solo el dump, faltarán columnas/permisos requeridos por `POST /api/ventas/importar` y por el bootstrap del módulo de ventas.

## Scripts disponibles

| Comando | Descripción |
|---------|-------------|
| `npm start` | Inicia servidor en producción (`server.js`) |
| `npm run dev` | Inicia servidor en desarrollo (`server.js`) |
| `npm run seed` | Sembrar datos iniciales (roles, permisos, catálogos) |
| `npm test` | Ejecuta suite de tests (`node --test tests/*.test.js`) |

## Endpoints principales

- `POST /api/auth/login` - Login, devuelve access + refresh token (cookies HttpOnly)
- `POST /api/auth/refresh` - Renueva access token
- `POST /api/auth/forgot-password` - Envía un enlace de recuperación al correo registrado; vence en 10 minutos
- `POST /api/auth/reset-password` - Cambia la contraseña usando el token de un solo uso y verificando la contraseña actual
- `POST /api/auth/change-password` - Cambia la contraseña de la sesión activa verificando la contraseña actual
- `GET /api/productos` - Listar productos (paginado, filtros)
- `POST /api/productos` - Crear producto
- `GET /api/lotes` - Listar lotes con stock
- `POST /api/operaciones` - Registrar operación (entrada/salida/ajuste/devolución)
- `GET /api/kardex/:productoId` - Kardex de un producto
- `POST /api/importar-kardex` - Importar kardex histórico desde Excel
- `GET /api/reportes/*` - Reportes y KPIs
- `GET /api/alertas` - Alertas de stock bajo / vencimiento

Documentación completa en Swagger UI: `http://localhost:3000/api-docs`

## Autenticación y permisos

- JWT en cookie HttpOnly (`access_token`) + refresh token rotativo (`refresh_token`)
- Middleware `permission('codigo_permiso')` protege rutas según rol
- Roles y permisos se gestionan en `/api/roles` y `/api/permisos`

## Alertas por correo

El envío usa la API REST de Brevo, configurada con una clave API (no una clave SMTP) y un remitente verificado mediante `EMAIL_FROM` o `BREVO_SENDER_EMAIL`; no requiere variables SMTP ni guarda credenciales de correo en la base de datos. Las alertas críticas por rol se envían únicamente a usuarios activos con rol Administrador. Cada usuario con acceso a Configuración puede activar su destinatario y elegir alertas de stock bajo y riesgo de vencimiento. La preferencia se guarda en `preferencias_usuario` bajo la clave `email_alertas_inventario`.

La evaluación de stock mínimo envía un único correo de resumen al usuario autenticado que inició la acción, con todos los productos bajo el umbral en una tabla; nunca se consultan preferencias de otros usuarios. Puede incluir alertas activas existentes si el usuario aún no recibió el resumen correspondiente. Los envíos y fallos se registran en `notificaciones_correo` para evitar reenvíos. Las alertas de vencimiento se sincronizan al consultar `/api/riesgo-vencimiento` y, si se generan, se notifican solo al usuario autenticado.

## Estructura del proyecto

```
src/
├── config/         # Configuración DB, Swagger
├── controllers/    # Controladores (request/response)
├── dtos/           # Data Transfer Objects + validación Zod
├── middleware/     # Auth, permisos, rate-limit, auditoría, errores
├── models/         # Modelos Sequelize + asociaciones
├── routes/         # Definición de rutas Express
├── services/       # Lógica de negocio
├── utils/          # Logger, JWT, seed, helpers
└── app.js          # App Express + middlewares globales
```

## Tests

```bash
npm test
```

Incluye:
- Tests de autenticación y rate-limit
- Tests de productos, lotes, operaciones, kardex
- Test de humo `routes-smoke.test.js` que verifica que todas las rutas cargan sin dependencias faltantes

## Notas de seguridad

- `xlsx@0.18.5` tiene advisories conocidos (prototype pollution en parser). Los archivos los sube usuario autenticado con límite 10 MB; riesgo acotado. Evaluar migración a `exceljs` o uso de CDN oficial SheetJS en futuras versiones.
- Contraseñas hasheadas con bcrypt (cost 10)
- Tokens JWT con expiración corta + refresh rotativo
- Rate-limit en `/auth/login` y endpoints sensibles
- Auditoría automática en operaciones críticas

## Despliegue

1. Configurar variables de entorno en servidor
2. Ejecutar scripts SQL en orden (ver sección Base de datos)
3. `npm ci && npm run seed` (opcional si ya corrieron SQL)
4. `npm start` (recomendado detrás de PM2 / systemd / Docker)
5. Configurar reverse proxy (Nginx) + TLS