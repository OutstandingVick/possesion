use anchor_lang::prelude::*;

use crate::errors::PossessionError;
use crate::state::{MatchState, MatchStatus, FULL_TIME_MINUTE, MATCH_SEED};

#[event]
pub struct MatchStatusChanged {
    pub match_id: [u8; 32],
    pub status: MatchStatus,
    pub minute: u8,
}

#[derive(Accounts)]
pub struct SetStatus<'info> {
    /// The match's oracle must sign the transaction.
    pub oracle: Signer<'info>,

    #[account(
        mut,
        seeds = [MATCH_SEED, match_state.match_id.as_ref()],
        bump = match_state.bump,
        has_one = oracle,
    )]
    pub match_state: Account<'info, MatchState>,
}

pub fn handler(ctx: Context<SetStatus>, status: MatchStatus) -> Result<()> {
    let state = &mut ctx.accounts.match_state;
    let allowed = matches!(
        (state.status, status),
        (MatchStatus::Scheduled, MatchStatus::Live) | (MatchStatus::Live, MatchStatus::FullTime)
    );
    require!(allowed, PossessionError::InvalidStatusTransition);
    state.status = status;
    if status == MatchStatus::FullTime {
        state.minute = state.minute.max(FULL_TIME_MINUTE);
    }
    emit!(MatchStatusChanged { match_id: state.match_id, status, minute: state.minute });
    Ok(())
}
