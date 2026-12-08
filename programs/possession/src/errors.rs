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
    #[msg("HouseConfig is already migrated")]
    AlreadyMigrated,
    #[msg("Account is not a v1 HouseConfig")]
    InvalidHouseConfig,
    #[msg("Matches must be Scheduled or Live to add markets")]
    MatchClosedForMarkets,
    #[msg("Threshold must be at least 1")]
    InvalidThreshold,
    #[msg("Quote was not signed by the house quote signer")]
    WrongQuoteSigner,
    #[msg("Quote is for a different market")]
    QuoteMarketMismatch,
    #[msg("Quote owner does not match the transaction signer")]
    QuoteOwnerMismatch,
    #[msg("Quote action does not match the instruction")]
    QuoteActionMismatch,
    #[msg("Unknown side")]
    InvalidSide,
    #[msg("Quote has expired")]
    QuoteExpired,
    #[msg("Quote was priced before the latest match event")]
    StaleQuote,
    #[msg("Quote nonce must be the position's last nonce + 1")]
    InvalidNonce,
    #[msg("Shares must be greater than zero")]
    ZeroShares,
    #[msg("Market is not open")]
    MarketNotOpen,
    #[msg("Not enough shares to sell")]
    InsufficientShares,
    #[msg("Trade would exceed the market's max liability")]
    LiabilityExceeded,
    #[msg("Market cannot be resolved yet")]
    NotResolvable,
    #[msg("Market is not resolved")]
    MarketNotResolved,
    #[msg("Signer is not the house authority")]
    Unauthorized,
    #[msg("Nothing to claim")]
    NothingToClaim,
    #[msg("A squad needs 1 to 5 legs")]
    InvalidLegCount,
    #[msg("Squad quote is for a different match")]
    QuoteMatchMismatch,
    #[msg("Squad total does not equal the sum of its legs")]
    TotalMismatch,
    #[msg("Duplicate market and side in squad")]
    DuplicateLeg,
    #[msg("Market accounts must be passed in leg order")]
    MarketAccountMismatch,
    #[msg("Market does not belong to this match")]
    WrongMatch,
    #[msg("Leg index out of range")]
    InvalidLegIndex,
    #[msg("Leg is already sold")]
    LegAlreadySold,
    #[msg("Quote must sell the leg's full share count on its side")]
    LegQuoteMismatch,
    #[msg("Squad is already settled")]
    SquadSettled,
    #[msg("Nothing to cash out: every remaining pick is sold or resolved")]
    NothingToCashOut,
    #[msg("Cash-out quote is for a different slip")]
    QuoteSquadMismatch,
    #[msg("Cash-out quote lists the same pick twice")]
    DuplicateCashoutLeg,
}
