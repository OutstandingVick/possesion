//! buy_squad: up to 5 legs bought in one transaction against one SquadQuote.
use anchor_lang::prelude::*;
use anchor_lang::solana_program::sysvar::instructions as ix_sysvar;
use anchor_spl::token_interface::{self, Mint, TokenAccount, TokenInterface, TransferChecked};

use super::trade::Filled;
use crate::ed25519::verify_previous_ed25519;
use crate::errors::PossessionError;
use crate::state::*;

#[event]
pub struct SquadCreated {
    pub squad: Pubkey,
    pub owner: Pubkey,
    pub match_state: Pubkey,
    pub squad_id: u32,
    pub legs: Vec<SquadLeg>,
    pub total_stake: u64,
}

#[derive(Accounts)]
#[instruction(quote: SquadQuote)]
pub struct BuySquad<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,

    #[account(seeds = [HOUSE_SEED], bump = house_config.bump, has_one = usdc_mint)]
    pub house_config: Box<Account<'info, HouseConfig>>,

    #[account(seeds = [MATCH_SEED, match_state.match_id.as_ref()], bump = match_state.bump)]
    pub match_state: Box<Account<'info, MatchState>>,

    /// `init` (not init_if_needed): a replayed quote fails because the squad already exists.
    #[account(
        init,
        payer = owner,
        space = 8 + Squad::INIT_SPACE,
        seeds = [SQUAD_SEED, match_state.key().as_ref(), owner.key().as_ref(), &quote.squad_id.to_le_bytes()],
        bump,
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
    pub system_program: Program<'info, System>,

    /// CHECK: address-constrained to the instructions sysvar.
    #[account(address = ix_sysvar::ID)]
    pub instructions: UncheckedAccount<'info>,
    // remaining_accounts: one writable Market per leg, in leg order.
}

pub fn handler<'info>(
    ctx: Context<'_, '_, 'info, 'info, BuySquad<'info>>,
    quote: SquadQuote,
) -> Result<()> {
    let a = &ctx.accounts;
    verify_previous_ed25519(
        &a.instructions.to_account_info(),
        &a.house_config.quote_signer,
        &quote.to_bytes(),
        PossessionError::WrongQuoteSigner,
    )?;
    require_keys_eq!(quote.owner, a.owner.key(), PossessionError::QuoteOwnerMismatch);
    require_keys_eq!(quote.match_state, a.match_state.key(), PossessionError::QuoteMatchMismatch);
    require!(Clock::get()?.unix_timestamp <= quote.expires_at, PossessionError::QuoteExpired);
    require!(quote.match_last_seq == a.match_state.last_seq, PossessionError::StaleQuote);
    require!(a.match_state.status == MatchStatus::Live, PossessionError::MatchNotLive);

    let n = quote.legs.len();
    require!((1..=MAX_SQUAD_LEGS).contains(&n), PossessionError::InvalidLegCount);
    require!(ctx.remaining_accounts.len() == n, PossessionError::MarketAccountMismatch);

    let mut total: u64 = 0;
    for (i, leg) in quote.legs.iter().enumerate() {
        require!(leg.side == SIDE_YES || leg.side == SIDE_NO, PossessionError::InvalidSide);
        require!(leg.shares > 0, PossessionError::ZeroShares);
        require!(
            !quote.legs[..i].iter().any(|p| p.market == leg.market && p.side == leg.side),
            PossessionError::DuplicateLeg
        );
        total = total.checked_add(leg.usdc_amount).ok_or(PossessionError::Overflow)?;
    }
    require!(total == quote.total_usdc, PossessionError::TotalMismatch);
    require!(total > 0, PossessionError::ZeroAmount);

    // One transfer for the whole squad.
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
        total,
        a.usdc_mint.decimals,
    )?;

    let match_key = a.match_state.key();
    let squad_key = a.squad.key();
    let owner_key = a.owner.key();
    let mut legs = Vec::with_capacity(n);
    for (leg, info) in quote.legs.iter().zip(ctx.remaining_accounts.iter()) {
        require_keys_eq!(info.key(), leg.market, PossessionError::MarketAccountMismatch);
        require!(info.is_writable, PossessionError::MarketAccountMismatch);
        // Owner + discriminator checked by Account::try_from. Loaded and written back one
        // leg at a time, so a market used for both YES and NO sees both updates.
        let mut market: Account<'info, Market> = Account::try_from(info)?;
        require_keys_eq!(market.match_state, match_key, PossessionError::WrongMatch);
        require!(market.status == MarketStatus::Open, PossessionError::MarketNotOpen);

        let usdc = i64::try_from(leg.usdc_amount).map_err(|_| PossessionError::Overflow)?;
        let outstanding = if leg.side == SIDE_YES {
            &mut market.yes_shares_outstanding
        } else {
            &mut market.no_shares_outstanding
        };
        *outstanding = outstanding.checked_add(leg.shares).ok_or(PossessionError::Overflow)?;
        market.net_collected = market.net_collected.checked_add(usdc).ok_or(PossessionError::Overflow)?;
        require!(
            market.liability() <= market.max_liability as i128,
            PossessionError::LiabilityExceeded
        );
        emit!(Filled {
            market: leg.market,
            owner: owner_key,
            side: leg.side,
            action: ACTION_BUY,
            shares: leg.shares,
            usdc: leg.usdc_amount,
            nonce: 0,
            yes_shares_outstanding: market.yes_shares_outstanding,
            no_shares_outstanding: market.no_shares_outstanding,
        });
        market.exit(&crate::ID)?;

        legs.push(SquadLeg {
            market: leg.market,
            side: leg.side,
            shares: leg.shares,
            cost_usdc: leg.usdc_amount,
            sold: false,
            sold_usdc: 0,
        });
    }

    let squad = &mut ctx.accounts.squad;
    squad.owner = owner_key;
    squad.match_state = match_key;
    squad.squad_id = quote.squad_id;
    squad.legs = legs.clone();
    squad.total_stake = total;
    squad.status = SquadStatus::Active;
    squad.created_at = Clock::get()?.unix_timestamp;
    squad.bump = ctx.bumps.squad;

    emit!(SquadCreated {
        squad: squad_key,
        owner: owner_key,
        match_state: match_key,
        squad_id: quote.squad_id,
        legs,
        total_stake: total,
    });
    Ok(())
}
