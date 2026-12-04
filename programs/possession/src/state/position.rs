use anchor_lang::prelude::*;

pub const POSITION_SEED: &[u8] = b"position";

/// A user's shares in one market. PDA seeds: ["position", market, owner].
#[account]
#[derive(InitSpace)]
pub struct Position {
    pub market: Pubkey,
    pub owner: Pubkey,
    pub yes_shares: u64,
    pub no_shares: u64,
    /// Net pUSDC spent (buys minus sells), saturating at 0.
    pub cost_basis: u64,
    /// Last quote nonce used; the next quote must carry nonce + 1 (replay protection).
    pub nonce: u64,
    pub bump: u8,
}
