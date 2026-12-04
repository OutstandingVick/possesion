use anchor_lang::prelude::*;

pub const MATCH_SEED: &[u8] = b"match";

/// Highest minute the oracle may report (90 + stoppage/extra time).
pub const MAX_MINUTE: u8 = 130;

/// Minute recorded when the match reaches full time.
pub const FULL_TIME_MINUTE: u8 = 90;

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum MatchStatus {
    Scheduled,
    Live,
    FullTime,
}

/// Per-team tallies of the micro-moments markets trade on.
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Default, PartialEq, Eq, Debug, InitSpace)]
pub struct TeamCounts {
    pub goals: u16,
    pub cards: u16,
    pub corners: u16,
    pub shots_on_target: u16,
}

/// Live state of one match. PDA seeds: ["match", match_id].
#[account]
#[derive(InitSpace)]
pub struct MatchState {
    /// sha256 of the off-chain match id string.
    pub match_id: [u8; 32],
    pub status: MatchStatus,
    pub minute: u8,
    pub last_seq: u32,
    pub home: TeamCounts,
    pub away: TeamCounts,
    /// Oracle key copied from HouseConfig at init_match.
    pub oracle: Pubkey,
    pub bump: u8,
}
