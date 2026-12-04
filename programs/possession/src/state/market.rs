use anchor_lang::prelude::*;

use super::{MatchState, TeamCounts};

pub const MARKET_SEED: &[u8] = b"market";

/// 1 share pays 1 pUSDC (6 decimals) on a win, so share units and USDC units are interchangeable.
pub const SHARE_PAYOUT: u64 = 1;

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum Stat {
    Goals,
    Cards,
    Corners,
    ShotsOnTarget,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum Scope {
    Total,
    Home,
    Away,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum MarketStatus {
    Open,
    ResolvedYes,
    ResolvedNo,
}

/// "<scope> <stat> >= threshold" for one match. PDA seeds: ["market", match_state, market_id (u16 LE)].
#[account]
#[derive(InitSpace)]
pub struct Market {
    pub match_state: Pubkey,
    pub market_id: u16,
    pub stat: Stat,
    pub scope: Scope,
    pub threshold: u16,
    pub status: MarketStatus,
    /// Outstanding shares, 6 decimals.
    pub yes_shares_outstanding: u64,
    pub no_shares_outstanding: u64,
    /// Net pUSDC taken in by this market (buys minus sells). Can go negative.
    pub net_collected: i64,
    /// Cap on worst-case house loss: max(yes, no) outstanding - net_collected.
    pub max_liability: u64,
    /// Match minute when the market resolved (0 while open).
    pub resolved_minute: u8,
    pub bump: u8,
}

impl Market {
    /// Worst-case house loss if the market resolved now.
    pub fn liability(&self) -> i128 {
        let worst = self.yes_shares_outstanding.max(self.no_shares_outstanding) as i128;
        worst * SHARE_PAYOUT as i128 - self.net_collected as i128
    }
}

fn pick(c: &TeamCounts, stat: Stat) -> u32 {
    (match stat {
        Stat::Goals => c.goals,
        Stat::Cards => c.cards,
        Stat::Corners => c.corners,
        Stat::ShotsOnTarget => c.shots_on_target,
    }) as u32
}

impl MatchState {
    /// Current tally for a stat/scope.
    pub fn count(&self, stat: Stat, scope: Scope) -> u32 {
        match scope {
            Scope::Total => pick(&self.home, stat) + pick(&self.away, stat),
            Scope::Home => pick(&self.home, stat),
            Scope::Away => pick(&self.away, stat),
        }
    }
}
