# Índice de Documentación

Bienvenido a la **Documentación del Sistema VESTA (anteriormente Masafina)**.

## Contenido

### Backend (Rust/Tauri)
- [**Comandos Backend**](./BACKEND_COMMANDS.md): Referencia detallada de todos los comandos Tauri invocables desde el frontend.
- [**Base de Datos**](./BACKEND_DB.md): Esquema de base de datos, lógica de inicialización y migraciones.
- [**Bot de WhatsApp**](./BACKEND_WHATSAPP.md): Lógica para el bot de WhatsApp potenciado por IA.

### Frontend (React/TypeScript)
- [**API Frontend**](./FRONTEND_API.md): Funciones wrapper de API en `src/lib/api.ts`.
- [**Tipos Frontend**](./FRONTEND_TYPES.md): Modelos de datos e interfaces en `src/lib/types.ts`.
- [**Componentes**](./FRONTEND_COMPONENTS.md): Guía de componentes de UI y librería.

## Estructura del Proyecto

### `src-tauri/`
Contiene el código backend en Rust.
- `src/main.rs`: Punto de entrada.
- `src/lib.rs`: Configuración de la aplicación.
- `src/commands.rs`: Lógica de negocio de la aplicación.
- `src/db.rs`: Capa de base de datos.
- `src/whatsapp/`: Módulo del bot de WhatsApp.

### `src/`
Contiene el código frontend en Next.js.
- `app/`: Páginas y layouts del App Router de Next.js.
- `components/`: Componentes de UI reutilizables (shadcn/ui, personalizados).
- `lib/`: Librerías de utilidad y definiciones de API.

## Primeros Pasos
Para ejecutar el proyecto en modo desarrollo:
```bash
bun tauri dev
```
Para construir para producción:
```bash
bun tauri build
```
