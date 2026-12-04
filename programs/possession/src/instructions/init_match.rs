use anchor_lang::prelude::*;

use crate::state::{HouseConfig, MatchState, MatchStatus, TeamCounts, HOUSE_SEED, MATCH_SEED};

#[derive(Accounts)]
#[instruction(match_id: [u8; 32])]
pub struct InitMatch<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    #[account(seeds = [HOUSE_SEED], bump = house_config.bump, has_one = authority)]
    pub house_config: Account<'info, HouseConfig>,

    #[account(
        init,
        payer = authority,
        space = 8 + MatchState::INIT_SPACE,
        seeds = [MATCH_SEED, match_id.as_ref()],
        bump,
    )]
    pub match_state: Account<'info, MatchState>,

    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<InitMatch>, match_id: [u8; 32]) -> Result<()> {
    ctx.accounts.match_state.set_inner(MatchState {
        match_id,
        status: MatchStatus::Scheduled,
        minute: 0,
        last_seq: 0,
        home: TeamCounts::default(),
        away: TeamCounts::default(),
        oracle: ctx.accounts.house_config.oracle_pubkey,
        bump: ctx.bumps.match_state,
    });
    Ok(())
}
