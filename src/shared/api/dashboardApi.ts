import { invoke } from "@tauri-apps/api/core";
import { DashboardStats } from "../types";

export const dashboardApi = {
    getDashboardStats: async (): Promise<DashboardStats> => {
        return await invoke("get_dashboard_stats");
    },
};
