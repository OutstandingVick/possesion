use anchor_lang::prelude::*;
use anchor_spl::token_interface::{Mint, TokenAccount, TokenInterface};

use crate::state::{HouseConfig, HOUSE_SEED, VAULT_SEED};

#[derive(Accounts)]
pub struct InitializeHouse<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    #[account(
        init,
        payer = authority,
        space = 8 + HouseConfig::INIT_SPACE,
        seeds = [HOUSE_SEED],
        bump,
    )]
    pub house_config: Account<'info, HouseConfig>,

    #[account(mint::token_program = token_program)]
    pub usdc_mint: InterfaceAccount<'info, Mint>,

    /// Vault token account, owned by the house_config PDA.
    #[account(
        init,
        payer = authority,
        seeds = [VAULT_SEED],
        bump,
        token::mint = usdc_mint,
        token::authority = house_config,
        token::token_program = token_program,
    )]
    pub vault: InterfaceAccount<'info, TokenAccount>,

    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<InitializeHouse>, oracle_pubkey: Pubkey) -> Result<()> {
    ctx.accounts.house_config.set_inner(HouseConfig {
        authority: ctx.accounts.authority.key(),
        oracle_pubkey,
        usdc_mint: ctx.accounts.usdc_mint.key(),
        vault_bump: ctx.bumps.vault,
        bump: ctx.bumps.house_config,
    });
    Ok(())
}
