use anchor_lang::prelude::*;

use crate::errors::PossessionError;
use crate::state::*;

#[event]
pub struct MarketResolved {
    pub market: Pubkey,
    pub status: MarketStatus,
    pub count: u32,
    pub minute: u8,
}

/// Permissionless: YES as soon as the count reaches the threshold (counts never go down),
/// NO only once the match is at full time.
#[derive(Accounts)]
pub struct ResolveMarket<'info> {
    #[account(seeds = [MATCH_SEED, match_state.match_id.as_ref()], bump = match_state.bump)]
    pub match_state: Account<'info, MatchState>,

    #[account(
        mut,
        seeds = [MARKET_SEED, match_state.key().as_ref(), &market.market_id.to_le_bytes()],
        bump = market.bump,
        has_one = match_state,
    )]
    pub market: Account<'info, Market>,
}

pub fn handler(ctx: Context<ResolveMarket>) -> Result<()> {
    let state = &ctx.accounts.match_state;
    let market = &mut ctx.accounts.market;
    require!(market.status == MarketStatus::Open, PossessionError::MarketNotOpen);

    let count = state.count(market.stat, market.scope);
    market.status = if count >= market.threshold as u32 {
        MarketStatus::ResolvedYes
    } else if state.status == MatchStatus::FullTime {
        MarketStatus::ResolvedNo
    } else {
        return err!(PossessionError::NotResolvable);
    };
    market.resolved_minute = state.minute;
    emit!(MarketResolved {
        market: market.key(),
        status: market.status,
        count,
        minute: state.minute,
    });
    Ok(())
}
