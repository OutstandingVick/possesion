use anchor_lang::prelude::*;

pub mod ed25519;
pub mod errors;
pub mod instructions;
pub mod state;

use instructions::*;
use state::{MatchEventArgs, MatchStatus};

declare_id!("6Ji6N6pzAPfRTRKTFhzFLZpjkz2f7JHwtDnJPTEz95zS");

#[program]
pub mod possession {
    use super::*;

    /// Create the ["house"] config PDA and ["vault"] token account. Upgrade authority only.
    pub fn initialize_house(
        ctx: Context<InitializeHouse>,
        house_authority: Pubkey,
        oracle_pubkey: Pubkey,
    ) -> Result<()> {
        instructions::initialize_house::handler(ctx, house_authority, oracle_pubkey)
    }

    /// Transfer `amount` settlement tokens from the funder into the vault.
    pub fn fund_vault(ctx: Context<FundVault>, amount: u64) -> Result<()> {
        instructions::fund_vault::handler(ctx, amount)
    }

    /// Create the ["match", match_id] state account. House authority only.
    pub fn init_match(ctx: Context<InitMatch>, match_id: [u8; 32]) -> Result<()> {
        instructions::init_match::handler(ctx, match_id)
    }

    /// Apply one oracle-signed event (verified via the Ed25519 precompile).
    pub fn ingest_event(ctx: Context<IngestEvent>, event: MatchEventArgs) -> Result<()> {
        instructions::ingest_event::handler(ctx, event)
    }

    /// Kickoff (Scheduled -> Live) or full time (Live -> FullTime). Oracle-signed.
    pub fn set_status(ctx: Context<SetStatus>, status: MatchStatus) -> Result<()> {
        instructions::set_status::handler(ctx, status)
    }

    // Phase 2 stubs: no-ops until market logic lands.

    pub fn create_market(_ctx: Context<Stub>) -> Result<()> {
        Ok(())
    }

    pub fn buy(_ctx: Context<Stub>) -> Result<()> {
        Ok(())
    }

    pub fn sell(_ctx: Context<Stub>) -> Result<()> {
        Ok(())
    }

    pub fn resolve(_ctx: Context<Stub>) -> Result<()> {
        Ok(())
    }

    pub fn create_squad(_ctx: Context<Stub>) -> Result<()> {
        Ok(())
    }

    pub fn claim(_ctx: Context<Stub>) -> Result<()> {
        Ok(())
    }
}

/// Placeholder accounts context; replaced per-instruction in phase 2.
#[derive(Accounts)]
pub struct Stub<'info> {
    pub signer: Signer<'info>,
}
