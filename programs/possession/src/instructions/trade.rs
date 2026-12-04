//! buy / sell against a quote signed by HouseConfig.quote_signer (LMSR priced off-chain).
use anchor_lang::prelude::*;
use anchor_lang::solana_program::sysvar::instructions as ix_sysvar;
use anchor_spl::token_interface::{self, Mint, TokenAccount, TokenInterface, TransferChecked};

use crate::ed25519::verify_previous_ed25519;
use crate::errors::PossessionError;
use crate::state::*;

#[event]
pub struct Filled {
    pub market: Pubkey,
    pub owner: Pubkey,
    pub side: u8,
    pub action: u8,
    pub shares: u64,
    pub usdc: u64,
    pub nonce: u64,
    pub yes_shares_outstanding: u64,
    pub no_shares_outstanding: u64,
}

#[derive(Accounts)]
pub struct Trade<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,

    #[account(seeds = [HOUSE_SEED], bump = house_config.bump, has_one = usdc_mint)]
    pub house_config: Box<Account<'info, HouseConfig>>,

    #[account(seeds = [MATCH_SEED, match_state.match_id.as_ref()], bump = match_state.bump)]
    pub match_state: Box<Account<'info, MatchState>>,

    #[account(
        mut,
        seeds = [MARKET_SEED, match_state.key().as_ref(), &market.market_id.to_le_bytes()],
        bump = market.bump,
        has_one = match_state,
    )]
    pub market: Box<Account<'info, Market>>,

    #[account(
        init_if_needed,
        payer = owner,
        space = 8 + Position::INIT_SPACE,
        seeds = [POSITION_SEED, market.key().as_ref(), owner.key().as_ref()],
        bump,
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
    pub system_program: Program<'info, System>,

    /// CHECK: address-constrained to the instructions sysvar.
    #[account(address = ix_sysvar::ID)]
    pub instructions: UncheckedAccount<'info>,
}

pub fn handler(ctx: Context<Trade>, quote: Quote, action: u8) -> Result<()> {
    let a = &ctx.accounts;
    verify_previous_ed25519(
        &a.instructions.to_account_info(),
        &a.house_config.quote_signer,
        &quote.to_bytes(),
        PossessionError::WrongQuoteSigner,
    )?;
    require_keys_eq!(quote.market, a.market.key(), PossessionError::QuoteMarketMismatch);
    require_keys_eq!(quote.owner, a.owner.key(), PossessionError::QuoteOwnerMismatch);
    require!(quote.action == action, PossessionError::QuoteActionMismatch);
    require!(quote.side == SIDE_YES || quote.side == SIDE_NO, PossessionError::InvalidSide);
    require!(Clock::get()?.unix_timestamp <= quote.expires_at, PossessionError::QuoteExpired);
    require!(quote.match_last_seq == a.match_state.last_seq, PossessionError::StaleQuote);
    require!(a.market.status == MarketStatus::Open, PossessionError::MarketNotOpen);
    require!(a.match_state.status == MatchStatus::Live, PossessionError::MatchNotLive);
    require!(quote.shares > 0, PossessionError::ZeroShares);

    let market_key = a.market.key();
    let owner_key = a.owner.key();
    let position = &mut ctx.accounts.position;
    if position.market == Pubkey::default() {
        position.market = market_key;
        position.owner = owner_key;
        position.bump = ctx.bumps.position;
    }
    require!(
        quote.nonce == position.nonce.checked_add(1).ok_or(PossessionError::Overflow)?,
        PossessionError::InvalidNonce
    );
    position.nonce = quote.nonce;

    let is_yes = quote.side == SIDE_YES;
    let held = if is_yes { position.yes_shares } else { position.no_shares };
    if action == ACTION_SELL {
        require!(held >= quote.shares, PossessionError::InsufficientShares);
    }

    // Move pUSDC first (immutable borrows), then update shares.
    if quote.usdc_amount > 0 {
        let a = &ctx.accounts;
        if action == ACTION_BUY {
            token_interface::transfer_checked(
                CpiContext::new(
                    a.token_program.to_account_info(),
                    TransferChecked {
                        from: a.owner_token_account.to_account_info(),
                        mint: a.usdc_mint.to_account_info(),
                        to: a.vault.to_account_info(),
                        authority: a.owner.to_account_info(),
                    },
                ),
                quote.usdc_amount,
                a.usdc_mint.decimals,
            )?;
        } else {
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
    }

    let usdc = i64::try_from(quote.usdc_amount).map_err(|_| PossessionError::Overflow)?;
    let position = &mut ctx.accounts.position;
    let market = &mut ctx.accounts.market;
    let (held, outstanding) = if is_yes {
        (&mut position.yes_shares, &mut market.yes_shares_outstanding)
    } else {
        (&mut position.no_shares, &mut market.no_shares_outstanding)
    };
    if action == ACTION_BUY {
        *held = held.checked_add(quote.shares).ok_or(PossessionError::Overflow)?;
        *outstanding = outstanding.checked_add(quote.shares).ok_or(PossessionError::Overflow)?;
        market.net_collected = market.net_collected.checked_add(usdc).ok_or(PossessionError::Overflow)?;
        position.cost_basis = position.cost_basis.saturating_add(quote.usdc_amount);
    } else {
        *held -= quote.shares;
        *outstanding = outstanding.checked_sub(quote.shares).ok_or(PossessionError::Overflow)?;
        market.net_collected = market.net_collected.checked_sub(usdc).ok_or(PossessionError::Overflow)?;
        position.cost_basis = position.cost_basis.saturating_sub(quote.usdc_amount);
    }

    require!(
        market.liability() <= market.max_liability as i128,
        PossessionError::LiabilityExceeded
    );

    emit!(Filled {
        market: market_key,
        owner: owner_key,
        side: quote.side,
        action,
        shares: quote.shares,
        usdc: quote.usdc_amount,
        nonce: quote.nonce,
        yes_shares_outstanding: market.yes_shares_outstanding,
        no_shares_outstanding: market.no_shares_outstanding,
    });
    Ok(())
}
