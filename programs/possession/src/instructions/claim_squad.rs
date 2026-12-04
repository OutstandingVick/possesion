//! claim_squad: once every unsold leg's market is resolved, pay 1 pUSDC per winning share.
use anchor_lang::prelude::*;
use anchor_spl::token_interface::{self, Mint, TokenAccount, TokenInterface, TransferChecked};

use crate::errors::PossessionError;
use crate::state::*;

#[event]
pub struct SquadSettled {
    pub squad: Pubkey,
    pub owner: Pubkey,
    pub total_payout: u64,
    pub total_stake: u64,
}

#[derive(Accounts)]
pub struct ClaimSquad<'info> {
    pub owner: Signer<'info>,

    #[account(seeds = [HOUSE_SEED], bump = house_config.bump, has_one = usdc_mint)]
    pub house_config: Box<Account<'info, HouseConfig>>,

    #[account(
        mut,
        seeds = [SQUAD_SEED, squad.match_state.as_ref(), owner.key().as_ref(), &squad.squad_id.to_le_bytes()],
        bump = squad.bump,
        has_one = owner,
    )]
    pub squad: Box<Account<'info, Squad>>,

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
    // remaining_accounts: every leg's Market (read-only), in leg order.
}

pub fn handler<'info>(ctx: Context<'_, '_, 'info, 'info, ClaimSquad<'info>>) -> Result<()> {
    let squad = &ctx.accounts.squad;
    require!(squad.status == SquadStatus::Active, PossessionError::SquadSettled);
    require!(
        ctx.remaining_accounts.len() == squad.legs.len(),
        PossessionError::MarketAccountMismatch
    );

    let mut payout: u64 = 0;
    for (leg, info) in squad.legs.iter().zip(ctx.remaining_accounts.iter()) {
        require_keys_eq!(info.key(), leg.market, PossessionError::MarketAccountMismatch);
        if leg.sold {
            continue;
        }
        let market: Account<'info, Market> = Account::try_from(info)?;
        let won = match market.status {
            MarketStatus::Open => return err!(PossessionError::MarketNotResolved),
            MarketStatus::ResolvedYes => leg.side == SIDE_YES,
            MarketStatus::ResolvedNo => leg.side == SIDE_NO,
        };
        if won {
            let leg_pay = leg.shares.checked_mul(SHARE_PAYOUT).ok_or(PossessionError::Overflow)?;
            payout = payout.checked_add(leg_pay).ok_or(PossessionError::Overflow)?;
        }
    }

    let total_stake = squad.total_stake;
    ctx.accounts.squad.status = SquadStatus::Settled;

    let a = &ctx.accounts;
    if payout > 0 {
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
    }
    emit!(SquadSettled {
        squad: a.squad.key(),
        owner: a.owner.key(),
        total_payout: payout,
        total_stake,
    });
    Ok(())
}
