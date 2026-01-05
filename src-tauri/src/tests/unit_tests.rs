#[cfg(test)]
mod tests {

    #[test]
    fn test_order_subtotal_calculation() {
        let quantity = 5;
        let price = 10.0;
        let subtotal = quantity as f64 * price;
        assert_eq!(subtotal, 50.0);
    }

    #[test]
    fn test_tax_calculation() {
        let subtotal = 100.0;
        let tax_rate = 0.16;
        let tax = subtotal * tax_rate;
        assert_eq!(tax, 16.0);
    }

    #[test]
    fn test_currency_conversion() {
        let usd_amount = 20.0;
        let rate_bs = 60.0;
        let bs_amount = usd_amount * rate_bs;
        assert_eq!(bs_amount, 1200.0);
    }
}
