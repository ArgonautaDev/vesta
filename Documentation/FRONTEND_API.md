# Documentación de API Frontend

Este documento describe el "wrapper" de API del frontend (`src/lib/api.ts`) que interactúa con los comandos del backend de Tauri.

## Módulos

### `clientsApi`
- `getAll()`: Retorna `Promise<Client[]>`.
- `create(data)`: Crea un cliente.
- `update(id, data)`: Actualiza un cliente.
- `delete(id)`: Elimina un cliente.
- `toggleActive(id, active)`: Cambia el estado activo.

### `inventoryApi`
- `getAll()`: Retorna `Promise<Ingredient[]>`.
- `create(data)`: Crea un ingrediente.
- `update(id, data)`: Actualiza un ingrediente.
- `delete(id)`: Elimina un ingrediente.
- `toggleActive(id, active)`: Cambia el estado activo.

### `productsApi`
- `getAllWithCosts()`: Retorna `Promise<ProductWithCost[]>`.
- `getRecipe(productId)`: Retorna `Promise<RecipeItem[]>`.
- `createRecipe(data)`: Crea un producto con su receta.
- `updateRecipe(data)`: Actualiza producto y receta.
- `delete(id)`: Elimina producto.
- `toggleActive(id, active)`: Cambia el estado activo.

### `ordersApi`
- `getAll()`: Retorna `Promise<Order[]>`.
- `create(data)`: Crea una orden. Sanitiza entradas (fuerza enteros para cantidades).
- `update(data)`: Actualiza una orden.
- `delete(id)`: Elimina una orden.

### `generalApi`
- `getExchangeRate()`: Retorna `Promise<ExchangeRate>`.
- `setManualRate(rate)`: Establece tasa USD.
- `setManualParallelRate(rate)`: Establece tasa Paralela.
- `getDashboardStats()`: Retorna `Promise<DashboardStats>`.
- `createWasteLog(data)`: Registra desperdicio.
- `getDailySalesSummary()`: Retorna resumen diario.
- `closeDay(data)`: Realiza cierre diario.
- `getDailyClosingsHistory()`: Retorna historial.
- `getMenuEngineeringReport()`: Retorna datos de matriz BCG.
- `getProfitabilityReport(startDate, endDate)`: Retorna reporte de rentabilidad.
- `getProductionPlan(date)`: Retorna plan de producción.
- `getAppSetting(key)`: Obtiene valor de configuración.
- `setAppSetting(key, value)`: Establece valor de configuración.
- `getDailyFlashReport(date)`: Retorna reporte flash.

### `settingsApi`
- `getAll()`: Retorna todas las configuraciones.
- `save(key, value)`: Guarda una configuración.
- `backup(targetPath)`: Respalda la BD.
- `exportCsv(targetDir)`: Exporta datos a CSV.
