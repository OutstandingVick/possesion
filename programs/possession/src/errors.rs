use anchor_lang::prelude::*;

#[error_code]
pub enum PossessionError {
    #[msg("Amount must be greater than zero")]
    ZeroAmount,
    #[msg("Signer is not the program's upgrade authority")]
    NotUpgradeAuthority,
    #[msg("ProgramData account does not belong to this program")]
    InvalidProgramData,
    #[msg("Match is not live")]
    MatchNotLive,
    #[msg("Invalid match status transition")]
    InvalidStatusTransition,
    #[msg("Event seq must be last_seq + 1")]
    InvalidSeq,
    #[msg("Event minute is earlier than the current match minute")]
    MinuteWentBackwards,
    #[msg("Event minute is out of range")]
    MinuteOutOfRange,
    #[msg("Unknown event type")]
    InvalidEventType,
    #[msg("Unknown team")]
    InvalidTeam,
    #[msg("Missing Ed25519 verify instruction before ingest_event")]
    MissingEd25519Instruction,
    #[msg("Malformed Ed25519 verify instruction")]
    MalformedEd25519Instruction,
    #[msg("Event was not signed by the match oracle")]
    WrongOracleKey,
    #[msg("Signed message does not match the event")]
    MessageMismatch,
    #[msg("Arithmetic overflow")]
    Overflow,
}
