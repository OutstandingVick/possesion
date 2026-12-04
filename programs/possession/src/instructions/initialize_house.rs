use anchor_lang::prelude::*;
use anchor_spl::token_interface::{Mint, TokenAccount, TokenInterface};

use crate::errors::PossessionError;
use crate::program::Possession;
use crate::state::{HouseConfig, HOUSE_SEED, VAULT_SEED};

#[derive(Accounts)]
pub struct InitializeHouse<'info> {
    /// Must be the program's upgrade authority; pays for the accounts.
    #[account(mut)]
    pub upgrade_authority: Signer<'info>,

    #[account(constraint = program.programdata_address()? == Some(program_data.key()) @ PossessionError::InvalidProgramData)]
    pub program: Program<'info, Possession>,

    #[account(constraint = program_data.upgrade_authority_address == Some(upgrade_authority.key()) @ PossessionError::NotUpgradeAuthority)]
    pub program_data: Account<'info, ProgramData>,

    #[account(
        init,
        payer = upgrade_authority,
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
        payer = upgrade_authority,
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

pub fn handler(
    ctx: Context<InitializeHouse>,
    house_authority: Pubkey,
    oracle_pubkey: Pubkey,
    quote_signer: Pubkey,
) -> Result<()> {
    ctx.accounts.house_config.set_inner(HouseConfig {
        authority: house_authority,
        oracle_pubkey,
        usdc_mint: ctx.accounts.usdc_mint.key(),
        vault_bump: ctx.bumps.vault,
        bump: ctx.bumps.house_config,
        quote_signer,
    });
    Ok(())
}
