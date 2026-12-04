use anchor_lang::prelude::*;

/// One leg of a SquadQuote.
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug)]
pub struct SquadQuoteLeg {
    pub market: Pubkey,
    pub side: u8,
    /// Shares, 6 decimals.
    pub shares: u64,
    /// pUSDC for this leg, 6 decimals.
    pub usdc_amount: u64,
}

/// Squad buy priced off-chain and signed once by HouseConfig.quote_signer. The signed bytes are
/// its Borsh encoding (100 + 49 * legs bytes); must match `encodeSquadQuote` in packages/shared.
#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq, Debug)]
pub struct SquadQuote {
    pub owner: Pubkey,
    pub match_state: Pubkey,
    pub squad_id: u32,
    pub legs: Vec<SquadQuoteLeg>,
    /// Sum of legs' usdc_amount.
    pub total_usdc: u64,
    pub match_last_seq: u32,
    /// Unix seconds.
    pub expires_at: i64,
    /// Bound into the signature. Replay is prevented by the squad PDA (init fails if it exists).
    pub nonce: u64,
}

impl SquadQuote {
    pub fn to_bytes(&self) -> Vec<u8> {
        self.try_to_vec().unwrap_or_default()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Shared fixture: keep in sync with packages/shared/src/squad-quote.test.ts.
    #[test]
    fn squad_quote_bytes_match_fixture() {
        let q = SquadQuote {
            owner: Pubkey::new_from_array([2u8; 32]),
            match_state: Pubkey::new_from_array([3u8; 32]),
            squad_id: 9,
            legs: vec![
                SquadQuoteLeg {
                    market: Pubkey::new_from_array([1u8; 32]),
                    side: 0,
                    shares: 1_500_000,
                    usdc_amount: 750_000,
                },
                SquadQuoteLeg {
                    market: Pubkey::new_from_array([4u8; 32]),
                    side: 1,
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
            "09000000".into(),
            "02000000".into(),
            "01".repeat(32),
            "00".into(),
            "60e3160000000000".into(),
            "b0710b0000000000".into(),
            "04".repeat(32),
            "01".into(),
            "80841e0000000000".into(),
            "40420f0000000000".into(),
            "f0b31a0000000000".into(),
            "03000000".into(),
            "00f1536500000000".into(),
            "0700000000000000".into(),
        ]
        .concat();
        assert_eq!(hex, expected);
        assert_eq!(q.to_bytes().len(), 100 + 49 * 2);
    }
}
