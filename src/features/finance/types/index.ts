export interface DailyFlashReport {
    date: string;
    total_sales_usd: number;
    total_cost_usd: number;
    gross_profit_usd: number;
    order_count: number;
}

export interface ExchangeRate {
    id: number;
    rate_usd: number;
    rate_eur?: number;
    rate_parallel?: number;
    source: string;
    fetched_at: string;
}

export interface DailySalesSummary {
    total_sales_usd: number;
    total_sales_bs: number;
    sales_by_method: Record<string, number>;
}

export interface CloseDayRequest {
    cash_count_usd: number;
    cash_count_bs: number;
    notes: string;
}

export interface DailyClosing {
    id: number;
    date: string;
    total_sales_usd: number;
    total_sales_bs: number;
    sales_by_method: string; // JSON string
    cash_count_usd: number;
    cash_count_bs: number;
    diff_usd: number;
    diff_bs: number;
    notes: string;
    created_at: string;
}

export interface ProfitabilityReport {
    total_sales_usd: number;
    total_cost_of_goods_usd: number;
    gross_profit_usd: number;
    gross_margin_percent: number;
    total_expenses_usd: number;
    net_profit_usd: number;
    net_margin_percent: number;
    break_even_point_usd: number;
}
