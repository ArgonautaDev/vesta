# Documentación de Componentes Frontend

Este documento lista los componentes de React disponibles en el frontend (`src/components/`).

## Componentes Globales

### `AppSidebar` (`src/components/app-sidebar.tsx`)
- **Propósito**: La navegación lateral principal para la aplicación.
- **Características**: nombre del sistema dinámico ("VESTA"), visualización de versión, enlaces de navegación.

### `CommandMenu` (`src/components/command-menu.tsx`)
- **Propósito**: Una paleta de comandos global (Ctrl+K / Cmd+K) para navegación rápida y acciones.

### `GlobalEventsListener` (`src/components/global-events-listener.tsx`)
- **Propósito**: Escucha eventos globales de Tauri (como "order_update") y dispara actualizaciones de UI (ej. llamando `router.refresh()`).

### `Receipt` (`src/components/receipt.tsx`)
- **Propósito**: Componente para renderizar e imprimir recibos de órdenes.

## Librería UI (`src/components/ui/`)
Este proyecto utiliza **shadcn/ui** para su librería de componentes. Estos componentes están construidos con Radix UI y Tailwind CSS.

- `alert-dialog.tsx`: Diálogos modales para alertas.
- `avatar.tsx`: Avatares de usuario.
- `badge.tsx`: Insignias/Chips de estado.
- `button.tsx`: Botones estándar (primario, secundario, destructivo, ghost).
- `calendar.tsx`: Calendario selector de fechas.
- `card.tsx`: Contenedor tipo tarjeta con cabecera, contenido, pie.
- `command.tsx`: Implementación de paleta de comandos (cmdk).
- `data-table.tsx`: Componente genérico de tabla de datos (wrapper de TanStack Table).
- `dialog.tsx`: Modales.
- `dropdown-menu.tsx`: Menús desplegables.
- `form.tsx`: Wrappers de formularios (react-hook-form + zod).
- `input.tsx`: Entradas de texto.
- `label.tsx`: Etiquetas de inputs.
- `popover.tsx`: Ventanas emergentes (Popovers).
- `scroll-area.tsx`: Barras de desplazamiento personalizadas.
- `select.tsx`: Listas desplegables de selección.
- `separator.tsx`: Divisores visuales.
- `sheet.tsx`: Paneles laterales / off-canvas.
- `sonner.tsx`: Notificaciones tipo Toast.
- `switch.tsx`: Interruptores (Toggle switches).
- `table.tsx`: Estilos de tabla HTML.
- `tabs.tsx`: Interfaces con pestañas.
- `textarea.tsx`: Áreas de texto.
- `tooltip.tsx`: Tooltips (información sobre el cursor).
