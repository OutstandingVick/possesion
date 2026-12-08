use anchor_lang::prelude::*;

/// One leg of a CashoutQuote: sells the full `shares` of squad leg `leg_index`.
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug)]
pub struct CashoutQuoteLeg {
    pub leg_index: u8,
    pub market: Pubkey,
    /// Shares, 6 decimals. Must equal the leg's full share count.
    pub shares: u64,
    /// pUSDC paid for this leg, 6 decimals.
    pub usdc_amount: u64,
}

/// Whole-slip cash out priced off-chain and signed once by HouseConfig.quote_signer. The signed
/// bytes are its Borsh encoding (96 + 49 * legs bytes); must match `encodeCashoutQuote` in
/// packages/shared.
#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq, Debug)]
pub struct CashoutQuote {
    pub owner: Pubkey,
    pub squad: Pubkey,
    pub legs: Vec<CashoutQuoteLeg>,
    /// Sum of legs' usdc_amount.
    pub total_usdc: u64,
    pub match_last_seq: u32,
    /// Unix seconds.
    pub expires_at: i64,
    /// Bound into the signature. Replay fails because every quoted leg is marked sold.
    pub nonce: u64,
}

impl CashoutQuote {
    pub fn to_bytes(&self) -> Vec<u8> {
        self.try_to_vec().unwrap_or_default()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Shared fixture: keep in sync with packages/shared/src/cashout-quote.test.ts.
    #[test]
    fn cashout_quote_bytes_match_fixture() {
        let q = CashoutQuote {
            owner: Pubkey::new_from_array([2u8; 32]),
            squad: Pubkey::new_from_array([3u8; 32]),
            legs: vec![
                CashoutQuoteLeg {
                    leg_index: 0,
                    market: Pubkey::new_from_array([1u8; 32]),
                    shares: 1_500_000,
                    usdc_amount: 750_000,
                },
                CashoutQuoteLeg {
                    leg_index: 2,
                    market: Pubkey::new_from_array([4u8; 32]),
                    shares: 2_000_000,
                    usdc_amount: 1_000_000,
                },
            ],
            total_usdc: 1_750_000,
            match_last_seq: 3,
            expires_at: 1_700_000_000,
            nonce: 7,
        };
        let hex: String = q.to_bytes().iter().map(|b| format!("{b:02x}")).collect();
        let expected = [
            "02".repeat(32),
            "03".repeat(32),
            "02000000".into(),
            "00".into(),
            "01".repeat(32),
            "60e3160000000000".into(),
            "b0710b0000000000".into(),
            "02".into(),
            "04".repeat(32),
            "80841e0000000000".into(),
            "40420f0000000000".into(),
            "f0b31a0000000000".into(),
            "03000000".into(),
            "00f1536500000000".into(),
            "0700000000000000".into(),
        ]
        .concat();
        assert_eq!(hex, expected);
        assert_eq!(q.to_bytes().len(), 96 + 49 * 2);
    }
}
