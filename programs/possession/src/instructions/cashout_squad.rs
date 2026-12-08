//! cashout_squad: sell every open pick of a slip in one transaction against one CashoutQuote.
use anchor_lang::prelude::*;
use anchor_lang::solana_program::sysvar::instructions as ix_sysvar;
use anchor_spl::token_interface::{self, Mint, TokenAccount, TokenInterface, TransferChecked};

use super::trade::Filled;
use crate::ed25519::verify_previous_ed25519;
use crate::errors::PossessionError;
use crate::state::*;

#[event]
pub struct SquadCashedOut {
    pub squad: Pubkey,
    pub owner: Pubkey,
    pub legs_sold: u8,
    pub total_usdc: u64,
}

#[derive(Accounts)]
pub struct CashoutSquad<'info> {
    pub owner: Signer<'info>,

    #[account(seeds = [HOUSE_SEED], bump = house_config.bump, has_one = usdc_mint)]
    pub house_config: Box<Account<'info, HouseConfig>>,

    #[account(seeds = [MATCH_SEED, match_state.match_id.as_ref()], bump = match_state.bump)]
    pub match_state: Box<Account<'info, MatchState>>,

    #[account(
        mut,
        seeds = [SQUAD_SEED, match_state.key().as_ref(), owner.key().as_ref(), &squad.squad_id.to_le_bytes()],
        bump = squad.bump,
        has_one = owner,
        has_one = match_state,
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

    /// CHECK: address-constrained to the instructions sysvar.
    #[account(address = ix_sysvar::ID)]
    pub instructions: UncheckedAccount<'info>,
    // remaining_accounts: one writable Market per quoted leg, in quote order.
}

pub fn handler<'info>(
    ctx: Context<'_, '_, 'info, 'info, CashoutSquad<'info>>,
    quote: CashoutQuote,
) -> Result<()> {
    let a = &ctx.accounts;
    verify_previous_ed25519(
        &a.instructions.to_account_info(),
        &a.house_config.quote_signer,
        &quote.to_bytes(),
        PossessionError::WrongQuoteSigner,
    )?;
    require_keys_eq!(quote.owner, a.owner.key(), PossessionError::QuoteOwnerMismatch);
    require_keys_eq!(quote.squad, a.squad.key(), PossessionError::QuoteSquadMismatch);
    require!(a.squad.status == SquadStatus::Active, PossessionError::SquadSettled);
    require!(Clock::get()?.unix_timestamp <= quote.expires_at, PossessionError::QuoteExpired);
    require!(quote.match_last_seq == a.match_state.last_seq, PossessionError::StaleQuote);
    require!(a.match_state.status == MatchStatus::Live, PossessionError::MatchNotLive);

    let n = quote.legs.len();
    require!(n > 0, PossessionError::NothingToCashOut);
    require!(n <= MAX_SQUAD_LEGS, PossessionError::InvalidLegCount);
    require!(ctx.remaining_accounts.len() == n, PossessionError::MarketAccountMismatch);

    let mut total: u64 = 0;
    for (i, q) in quote.legs.iter().enumerate() {
        require!(
            !quote.legs[..i].iter().any(|p| p.leg_index == q.leg_index),
            PossessionError::DuplicateCashoutLeg
        );
        total = total.checked_add(q.usdc_amount).ok_or(PossessionError::Overflow)?;
    }
    require!(total == quote.total_usdc, PossessionError::TotalMismatch);

    let match_key = a.match_state.key();
    let squad_key = a.squad.key();
    let owner_key = a.owner.key();
    for (q, info) in quote.legs.iter().zip(ctx.remaining_accounts.iter()) {
        let leg = *ctx
            .accounts
            .squad
            .legs
            .get(q.leg_index as usize)
            .ok_or(PossessionError::InvalidLegIndex)?;
        require!(!leg.sold, PossessionError::LegAlreadySold);
        require_keys_eq!(leg.market, q.market, PossessionError::QuoteMarketMismatch);
        require!(q.shares == leg.shares, PossessionError::LegQuoteMismatch);
        require_keys_eq!(info.key(), q.market, PossessionError::MarketAccountMismatch);
        require!(info.is_writable, PossessionError::MarketAccountMismatch);

        // Loaded and written back one leg at a time, so a market holding both a YES and a NO
        // pick of this slip sees both updates.
        let mut market: Account<'info, Market> = Account::try_from(info)?;
        require_keys_eq!(market.match_state, match_key, PossessionError::WrongMatch);
        require!(market.status == MarketStatus::Open, PossessionError::MarketNotOpen);

        let usdc = i64::try_from(q.usdc_amount).map_err(|_| PossessionError::Overflow)?;
        let outstanding = if leg.side == SIDE_YES {
            &mut market.yes_shares_outstanding
        } else {
            &mut market.no_shares_outstanding
        };
        *outstanding = outstanding.checked_sub(leg.shares).ok_or(PossessionError::Overflow)?;
        market.net_collected = market.net_collected.checked_sub(usdc).ok_or(PossessionError::Overflow)?;
        require!(
            market.liability() <= market.max_liability as i128,
            PossessionError::LiabilityExceeded
        );
        emit!(Filled {
            market: leg.market,
            owner: owner_key,
            side: leg.side,
            action: ACTION_SELL,
            shares: leg.shares,
            usdc: q.usdc_amount,
            nonce: quote.nonce,
            yes_shares_outstanding: market.yes_shares_outstanding,
            no_shares_outstanding: market.no_shares_outstanding,
        });
        market.exit(&crate::ID)?;

        let stored = &mut ctx.accounts.squad.legs[q.leg_index as usize];
        stored.sold = true;
        stored.sold_usdc = q.usdc_amount;
    }

    // One vault -> owner transfer for the whole slip.
    let a = &ctx.accounts;
    if total > 0 {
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
            total,
            a.usdc_mint.decimals,
        )?;
    }

    emit!(SquadCashedOut {
        squad: squad_key,
        owner: owner_key,
        legs_sold: n as u8,
        total_usdc: total,
    });
    Ok(())
}
