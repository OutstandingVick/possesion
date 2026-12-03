use anchor_lang::prelude::*;

pub const HOUSE_SEED: &[u8] = b"house";
pub const VAULT_SEED: &[u8] = b"vault";

/// Global house settings. PDA seeds: ["house"].
#[account]
#[derive(InitSpace)]
pub struct HouseConfig {
    /// House authority (house keypair).
    pub authority: Pubkey,
    /// Oracle allowed to sign match events.
    pub oracle_pubkey: Pubkey,
    /// Settlement token mint (pUSDC on devnet).
    pub usdc_mint: Pubkey,
    /// Bump of the ["vault"] token account PDA.
    pub vault_bump: u8,
    /// Bump of this PDA.
    pub bump: u8,
}
