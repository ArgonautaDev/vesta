import { invoke } from "@tauri-apps/api/core";
import { ExchangeRate, DailySalesSummary, CloseDayRequest, DailyClosing, DailyFlashReport, ProfitabilityReport } from "../types";

export const financeApi = {
    getExchangeRate: async (): Promise<ExchangeRate> => {
        return await invoke("get_exchange_rate");
    },
    setManualRate: async (rate: number): Promise<void> => {
        return await invoke("set_manual_rate", { rate });
    },
    setManualParallelRate: async (rate: number): Promise<void> => {
        return await invoke("set_manual_parallel_rate", { rate });
    },
    getDailySalesSummary: async (): Promise<DailySalesSummary> => {
        return await invoke("get_daily_sales_summary");
    },
    closeDay: async (data: CloseDayRequest): Promise<void> => {
        return await invoke("close_day", { data });
    },
    getDailyClosingsHistory: async (): Promise<DailyClosing[]> => {
        return await invoke("get_daily_closings_history");
    },
    getProfitabilityReport: async (startDate: string, endDate: string): Promise<ProfitabilityReport> => {
        return await invoke("get_profitability_report", { startDate, endDate });
    },
    getDailyFlashReport: async (date: string): Promise<DailyFlashReport> => {
        return await invoke("get_daily_flash_report", { date });
    }
};
