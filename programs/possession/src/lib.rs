use anchor_lang::prelude::*;

declare_id!("6Ji6N6pzAPfRTRKTFhzFLZpjkz2f7JHwtDnJPTEz95zS");

/// Phase 0 stubs: every instruction is a no-op until business logic lands.
#[program]
pub mod possession {
    use super::*;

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
