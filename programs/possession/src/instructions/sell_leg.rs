//! sell_leg: sell one squad leg in full at a single-market Quote (action = sell).
use anchor_lang::prelude::*;
use anchor_lang::solana_program::sysvar::instructions as ix_sysvar;
use anchor_spl::token_interface::{self, Mint, TokenAccount, TokenInterface, TransferChecked};

use super::trade::Filled;
use crate::ed25519::verify_previous_ed25519;
use crate::errors::PossessionError;
use crate::state::*;

#[event]
pub struct LegSold {
    pub squad: Pubkey,
    pub owner: Pubkey,
    pub leg_index: u8,
    pub market: Pubkey,
    pub shares: u64,
    pub usdc: u64,
}

#[derive(Accounts)]
pub struct SellLeg<'info> {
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

    #[account(
        mut,
        seeds = [MARKET_SEED, match_state.key().as_ref(), &market.market_id.to_le_bytes()],
        bump = market.bump,
        has_one = match_state,
    )]
    pub market: Box<Account<'info, Market>>,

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
}

pub fn handler(ctx: Context<SellLeg>, quote: Quote, leg_index: u8) -> Result<()> {
    let a = &ctx.accounts;
    verify_previous_ed25519(
        &a.instructions.to_account_info(),
        &a.house_config.quote_signer,
        &quote.to_bytes(),
        PossessionError::WrongQuoteSigner,
    )?;
    require!(a.squad.status == SquadStatus::Active, PossessionError::SquadSettled);
    let leg = *a
        .squad
        .legs
        .get(leg_index as usize)
        .ok_or(PossessionError::InvalidLegIndex)?;
    require!(!leg.sold, PossessionError::LegAlreadySold);
    require_keys_eq!(leg.market, a.market.key(), PossessionError::QuoteMarketMismatch);
    require_keys_eq!(quote.market, a.market.key(), PossessionError::QuoteMarketMismatch);
    require_keys_eq!(quote.owner, a.owner.key(), PossessionError::QuoteOwnerMismatch);
    require!(quote.action == ACTION_SELL, PossessionError::QuoteActionMismatch);
    require!(
        quote.side == leg.side && quote.shares == leg.shares,
        PossessionError::LegQuoteMismatch
    );
    require!(Clock::get()?.unix_timestamp <= quote.expires_at, PossessionError::QuoteExpired);
    require!(quote.match_last_seq == a.match_state.last_seq, PossessionError::StaleQuote);
    require!(a.market.status == MarketStatus::Open, PossessionError::MarketNotOpen);
    require!(a.match_state.status == MatchStatus::Live, PossessionError::MatchNotLive);

    if quote.usdc_amount > 0 {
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
            quote.usdc_amount,
            a.usdc_mint.decimals,
        )?;
    }

    let squad_key = ctx.accounts.squad.key();
    let owner_key = ctx.accounts.owner.key();
    let usdc = i64::try_from(quote.usdc_amount).map_err(|_| PossessionError::Overflow)?;
    let market = &mut ctx.accounts.market;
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

    let stored = &mut ctx.accounts.squad.legs[leg_index as usize];
    stored.sold = true;
    stored.sold_usdc = quote.usdc_amount;

    emit!(Filled {
        market: leg.market,
        owner: owner_key,
        side: leg.side,
        action: ACTION_SELL,
        shares: leg.shares,
        usdc: quote.usdc_amount,
        nonce: quote.nonce,
        yes_shares_outstanding: market.yes_shares_outstanding,
        no_shares_outstanding: market.no_shares_outstanding,
    });
    emit!(LegSold {
        squad: squad_key,
        owner: owner_key,
        leg_index,
        market: leg.market,
        shares: leg.shares,
        usdc: quote.usdc_amount,
    });
    Ok(())
}
