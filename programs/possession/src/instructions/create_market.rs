use anchor_lang::prelude::*;

use crate::errors::PossessionError;
use crate::state::*;

#[event]
pub struct MarketCreated {
    pub market: Pubkey,
    pub match_state: Pubkey,
    pub market_id: u16,
    pub stat: Stat,
    pub scope: Scope,
    pub threshold: u16,
    pub max_liability: u64,
}

#[derive(Accounts)]
#[instruction(market_id: u16)]
pub struct CreateMarket<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    #[account(seeds = [HOUSE_SEED], bump = house_config.bump, has_one = authority)]
    pub house_config: Account<'info, HouseConfig>,

    #[account(seeds = [MATCH_SEED, match_state.match_id.as_ref()], bump = match_state.bump)]
    pub match_state: Account<'info, MatchState>,

    #[account(
        init,
        payer = authority,
        space = 8 + Market::INIT_SPACE,
        seeds = [MARKET_SEED, match_state.key().as_ref(), &market_id.to_le_bytes()],
        bump,
    )]
    pub market: Account<'info, Market>,

    pub system_program: Program<'info, System>,
}

pub fn handler(
    ctx: Context<CreateMarket>,
    market_id: u16,
    stat: Stat,
    scope: Scope,
    threshold: u16,
    max_liability: u64,
) -> Result<()> {
    require!(
        matches!(ctx.accounts.match_state.status, MatchStatus::Scheduled | MatchStatus::Live),
        PossessionError::MatchClosedForMarkets
    );
    require!(threshold >= 1, PossessionError::InvalidThreshold);

    let match_state = ctx.accounts.match_state.key();
    ctx.accounts.market.set_inner(Market {
        match_state,
        market_id,
        stat,
        scope,
        threshold,
        status: MarketStatus::Open,
        yes_shares_outstanding: 0,
        no_shares_outstanding: 0,
        net_collected: 0,
        max_liability,
        resolved_minute: 0,
        bump: ctx.bumps.market,
    });
    emit!(MarketCreated {
        market: ctx.accounts.market.key(),
        match_state,
        market_id,
        stat,
        scope,
        threshold,
        max_liability,
    });
    Ok(())
}
