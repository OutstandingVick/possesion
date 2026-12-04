use anchor_lang::prelude::*;

pub const SIDE_YES: u8 = 0;
pub const SIDE_NO: u8 = 1;
pub const ACTION_BUY: u8 = 0;
pub const ACTION_SELL: u8 = 1;

/// Quote signed off-chain by HouseConfig.quote_signer. The signed bytes are its Borsh
/// encoding (102 bytes); must match `encodeQuote` in packages/shared.
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug)]
pub struct Quote {
    pub market: Pubkey,
    pub owner: Pubkey,
    pub side: u8,
    pub action: u8,
    /// Shares, 6 decimals.
    pub shares: u64,
    /// pUSDC paid (buy) or received (sell), 6 decimals.
    pub usdc_amount: u64,
    /// MatchState.last_seq the price was computed at; any new event invalidates the quote.
    pub match_last_seq: u32,
    /// Unix seconds.
    pub expires_at: i64,
    pub nonce: u64,
}

impl Quote {
    pub fn to_bytes(&self) -> Vec<u8> {
        self.try_to_vec().unwrap_or_default()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Shared fixture: keep in sync with packages/shared/src/quote.test.ts.
    #[test]
    fn quote_bytes_match_fixture() {
        let quote = Quote {
            market: Pubkey::new_from_array([1u8; 32]),
            owner: Pubkey::new_from_array([2u8; 32]),
            side: SIDE_NO,
            action: ACTION_BUY,
            shares: 1_500_000,
            usdc_amount: 750_000,
            match_last_seq: 3,
            expires_at: 1_700_000_000,
            nonce: 7,
        };
        let hex: String = quote.to_bytes().iter().map(|b| format!("{b:02x}")).collect();
        let expected = format!(
            "{}{}0100{}{}{}{}{}",
            "01".repeat(32),
            "02".repeat(32),
            "60e3160000000000",
            "b0710b0000000000",
            "03000000",
            "00f1536500000000",
            "0700000000000000"
        );
        assert_eq!(hex, expected);
        assert_eq!(quote.to_bytes().len(), 102);
    }
}
