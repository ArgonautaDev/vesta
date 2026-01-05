import { financeApi } from "@/features/finance/api";
import { dashboardApi } from "@/shared/api/dashboardApi";
import { productionApi } from "@/features/production/api";
import { productsApi as costingProxy } from "@/features/costing/api";
import { settingsApi as settingsProxy } from "@/features/settings/api";
import { inventoryApi as inventoryProxy } from "@/features/inventory/api";

// Re-export Feature APIs
export { ordersApi } from "@/features/orders/api";
export { clientsApi } from "@/features/clients/api";
export { inventoryApi } from "@/features/inventory/api";
export { productsApi } from "@/features/costing/api";
export { settingsApi } from "@/features/settings/api";

// Re-construct generalApi for backward capability
export const generalApi = {
    ...financeApi,
    ...dashboardApi,
    ...productionApi,
    getMenuEngineeringReport: costingProxy.getMenuEngineeringReport, // Was in generalApi
    createWasteLog: inventoryProxy.createWasteLog, // Was in generalApi
    getAppSetting: settingsProxy.getAppSetting, // Was in generalApi
    setAppSetting: settingsProxy.setAppSetting, // Was in generalApi
};
