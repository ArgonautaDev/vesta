import { invoke } from "@tauri-apps/api/core";
import { AppSetting } from "../types";

export const settingsApi = {
    getAll: async (): Promise<AppSetting[]> => {
        return await invoke("get_settings");
    },
    save: async (key: string, value: string): Promise<void> => {
        return await invoke("save_setting", { key, value });
    },
    backup: async (targetPath: string): Promise<void> => {
        return await invoke("backup_database", { targetPath });
    },
    exportCsv: async (targetDir: string): Promise<void> => {
        return await invoke("export_data_csv", { targetDir });
    },
    getDatabaseKey: async (): Promise<string> => {
        return await invoke("get_db_key");
    },
    getAppSetting: async (key: string): Promise<string | null> => {
        return await invoke("get_app_setting", { key });
    },
    setAppSetting: async (key: string, value: string): Promise<void> => {
        return await invoke("set_app_setting", { key, value });
    },
};
