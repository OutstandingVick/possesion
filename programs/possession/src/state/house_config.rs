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
    /// Signs off-chain LMSR quotes (house bot, .keys/quoter.json). Added in v2: appended so
    /// v1 accounts migrate in place with `migrate_house_config` (realloc + write).
    pub quote_signer: Pubkey,
}

/// Size of the v1 HouseConfig (before `quote_signer`), including the 8-byte discriminator.
pub const HOUSE_CONFIG_V1_LEN: usize = 8 + 32 * 3 + 1 + 1;
