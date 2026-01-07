export interface Order {
  id: number;
  client_id: number | null;
  client_name: string | null;
  total_amount_usd: number;
  total_amount_bs: number;
  exchange_rate: number;
  total_tax_usd?: number;
  exchange_rate_eur?: number;
  exchange_rate_parallel?: number;
  status: string;
  created_at: string;
  notes: string | null;
  payment_method: string;
  delivery_window?: string;
  rush_fee_usd?: number;
  items?: OrderItem[];
  order_type?: string;
}

export interface OrderItem {
    id: number;
    product_id: number;
    product_name: string;
    quantity: number;
    unit_price_usd: number;
    subtotal_usd: number;
    tax_rate?: number;
}

export interface CreateOrderRequest {
    client_id: number | null;
    total_amount_usd: number;
    total_amount_bs: number;
    exchange_rate: number;
    exchange_rate_eur?: number;
    exchange_rate_parallel?: number;
    total_tax_usd: number;
    payment_method: string;
    notes: string | null;
    items: {
        product_id: number;
        quantity: number;
        unit_price_usd: number;
    }[];
    delivery_window?: string; 
    rush_fee_usd?: number;
}
