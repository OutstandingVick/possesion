use anchor_lang::prelude::*;

pub const SQUAD_SEED: &[u8] = b"squad";
pub const MAX_SQUAD_LEGS: usize = 5;

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum SquadStatus {
    Active,
    Settled,
}

/// One micro-position inside a squad. Shares are held here, not in a Position PDA.
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub struct SquadLeg {
    pub market: Pubkey,
    pub side: u8,
    /// Shares, 6 decimals.
    pub shares: u64,
    /// pUSDC paid for this leg, 6 decimals.
    pub cost_usdc: u64,
    pub sold: bool,
    /// pUSDC received when the leg was sold (0 while unsold).
    pub sold_usdc: u64,
}

/// A user's stake split across up to 5 markets of one match.
/// PDA seeds: ["squad", match_state, owner, squad_id (u32 LE)].
#[account]
#[derive(InitSpace)]
pub struct Squad {
    pub owner: Pubkey,
    pub match_state: Pubkey,
    pub squad_id: u32,
    #[max_len(5)]
    pub legs: Vec<SquadLeg>,
    /// Total pUSDC paid, 6 decimals.
    pub total_stake: u64,
    pub status: SquadStatus,
    pub created_at: i64,
    pub bump: u8,
}
