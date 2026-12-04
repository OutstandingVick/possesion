use anchor_lang::prelude::*;

use crate::state::{HouseConfig, HOUSE_SEED};

#[derive(Accounts)]
pub struct SetQuoteSigner<'info> {
    pub authority: Signer<'info>,

    #[account(mut, seeds = [HOUSE_SEED], bump = house_config.bump, has_one = authority)]
    pub house_config: Account<'info, HouseConfig>,
}

pub fn handler(ctx: Context<SetQuoteSigner>, quote_signer: Pubkey) -> Result<()> {
    ctx.accounts.house_config.quote_signer = quote_signer;
    Ok(())
}
