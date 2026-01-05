import { invoke } from "@tauri-apps/api/core";
import { ProductionPlan } from "../types";

export const productionApi = {
    getProductionPlan: async (date: string): Promise<ProductionPlan> => {
        return await invoke("get_production_plan", { date });
    },
};
