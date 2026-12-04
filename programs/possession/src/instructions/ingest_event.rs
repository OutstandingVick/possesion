use anchor_lang::prelude::*;
use anchor_lang::solana_program::sysvar::instructions as ix_sysvar;

use crate::ed25519::verify_previous_ed25519;
use crate::errors::PossessionError;
use crate::state::*;

#[event]
pub struct EventIngested {
    pub match_id: [u8; 32],
    pub seq: u32,
    pub minute: u8,
    pub event_type: u8,
    pub team: u8,
    pub home: TeamCounts,
    pub away: TeamCounts,
}

#[derive(Accounts)]
pub struct IngestEvent<'info> {
    /// Anyone may relay a signed event; authenticity comes from the Ed25519 check.
    pub relayer: Signer<'info>,

    #[account(
        mut,
        seeds = [MATCH_SEED, match_state.match_id.as_ref()],
        bump = match_state.bump,
    )]
    pub match_state: Account<'info, MatchState>,

    /// CHECK: address-constrained to the instructions sysvar.
    #[account(address = ix_sysvar::ID)]
    pub instructions: UncheckedAccount<'info>,
}

pub fn handler(ctx: Context<IngestEvent>, event: MatchEventArgs) -> Result<()> {
    let state = &mut ctx.accounts.match_state;

    let message = EventMessage {
        match_id: state.match_id,
        seq: event.seq,
        minute: event.minute,
        event_type: event.event_type,
        team: event.team,
    }
    .to_bytes();
    verify_previous_ed25519(
        &ctx.accounts.instructions.to_account_info(),
        &state.oracle,
        &message,
        PossessionError::WrongOracleKey,
    )?;

    require!(state.status == MatchStatus::Live, PossessionError::MatchNotLive);
    let expected_seq = state.last_seq.checked_add(1).ok_or(PossessionError::Overflow)?;
    require!(event.seq == expected_seq, PossessionError::InvalidSeq);
    require!(event.minute <= MAX_MINUTE, PossessionError::MinuteOutOfRange);
    require!(event.minute >= state.minute, PossessionError::MinuteWentBackwards);

    let counts = match event.team {
        TEAM_HOME => &mut state.home,
        TEAM_AWAY => &mut state.away,
        _ => return err!(PossessionError::InvalidTeam),
    };
    let field = match event.event_type {
        EVENT_CARD => &mut counts.cards,
        EVENT_CORNER => &mut counts.corners,
        EVENT_GOAL => &mut counts.goals,
        EVENT_SHOT_ON_TARGET => &mut counts.shots_on_target,
        _ => return err!(PossessionError::InvalidEventType),
    };
    *field = field.checked_add(1).ok_or(PossessionError::Overflow)?;

    state.last_seq = event.seq;
    state.minute = event.minute;

    emit!(EventIngested {
        match_id: state.match_id,
        seq: event.seq,
        minute: event.minute,
        event_type: event.event_type,
        team: event.team,
        home: state.home,
        away: state.away,
    });
    Ok(())
}
