use anchor_lang::prelude::*;
use anchor_spl::token_interface::{self, Mint, TokenAccount, TokenInterface, TransferChecked};

use crate::errors::PossessionError;
use crate::state::*;

#[event]
pub struct Claimed {
    pub market: Pubkey,
    pub owner: Pubkey,
    pub shares: u64,
    pub usdc: u64,
}

#[derive(Accounts)]
pub struct Claim<'info> {
    pub owner: Signer<'info>,

    #[account(seeds = [HOUSE_SEED], bump = house_config.bump, has_one = usdc_mint)]
    pub house_config: Box<Account<'info, HouseConfig>>,

    pub market: Box<Account<'info, Market>>,

    #[account(
        mut,
        seeds = [POSITION_SEED, market.key().as_ref(), owner.key().as_ref()],
        bump = position.bump,
        has_one = owner,
        has_one = market,
    )]
    pub position: Box<Account<'info, Position>>,

    #[account(mint::token_program = token_program)]
    pub usdc_mint: Box<InterfaceAccount<'info, Mint>>,

    #[account(
        mut,
        token::mint = usdc_mint,
        token::authority = owner,
        token::token_program = token_program,
    )]
    pub owner_token_account: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(
        mut,
        seeds = [VAULT_SEED],
        bump = house_config.vault_bump,
        token::mint = usdc_mint,
        token::authority = house_config,
        token::token_program = token_program,
    )]
    pub vault: Box<InterfaceAccount<'info, TokenAccount>>,

    pub token_program: Interface<'info, TokenInterface>,
}

/// Pays 1 pUSDC per winning share and zeroes the position.
pub fn handler(ctx: Context<Claim>) -> Result<()> {
    let winning = match ctx.accounts.market.status {
        MarketStatus::ResolvedYes => ctx.accounts.position.yes_shares,
        MarketStatus::ResolvedNo => ctx.accounts.position.no_shares,
        MarketStatus::Open => return err!(PossessionError::MarketNotResolved),
    };
    require!(winning > 0, PossessionError::NothingToClaim);
    let payout = winning.checked_mul(SHARE_PAYOUT).ok_or(PossessionError::Overflow)?;

    let position = &mut ctx.accounts.position;
    position.yes_shares = 0;
    position.no_shares = 0;

    let a = &ctx.accounts;
    let bump = [a.house_config.bump];
    let seeds: &[&[u8]] = &[HOUSE_SEED, &bump];
    token_interface::transfer_checked(
        CpiContext::new_with_signer(
            a.token_program.to_account_info(),
            TransferChecked {
                from: a.vault.to_account_info(),
                mint: a.usdc_mint.to_account_info(),
                to: a.owner_token_account.to_account_info(),
                authority: a.house_config.to_account_info(),
            },
            &[seeds],
        ),
        payout,
        a.usdc_mint.decimals,
    )?;
    emit!(Claimed { market: a.market.key(), owner: a.owner.key(), shares: winning, usdc: payout });
    Ok(())
}
