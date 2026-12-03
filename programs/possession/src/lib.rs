use anchor_lang::prelude::*;

pub mod errors;
pub mod instructions;
pub mod state;

use instructions::*;

declare_id!("6Ji6N6pzAPfRTRKTFhzFLZpjkz2f7JHwtDnJPTEz95zS");

#[program]
pub mod possession {
    use super::*;

    /// Create the ["house"] config PDA and the ["vault"] token account.
    pub fn initialize_house(ctx: Context<InitializeHouse>, oracle_pubkey: Pubkey) -> Result<()> {
        instructions::initialize_house::handler(ctx, oracle_pubkey)
    }

    /// Transfer `amount` settlement tokens from the funder into the vault.
    pub fn fund_vault(ctx: Context<FundVault>, amount: u64) -> Result<()> {
        instructions::fund_vault::handler(ctx, amount)
    }

    // Phase 1 stubs: no-ops until market logic lands.

    pub fn init_match(_ctx: Context<Stub>) -> Result<()> {
        Ok(())
    }

    pub fn ingest_event(_ctx: Context<Stub>) -> Result<()> {
        Ok(())
    }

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

/// Placeholder accounts context; replaced per-instruction in phase 1.
#[derive(Accounts)]
pub struct Stub<'info> {
    pub signer: Signer<'info>,
}
