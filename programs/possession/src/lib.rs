use anchor_lang::prelude::*;

pub mod ed25519;
pub mod errors;
pub mod instructions;
pub mod state;

use instructions::*;
use state::{CashoutQuote, MatchEventArgs, MatchStatus, Quote, Scope, SquadQuote, Stat, ACTION_BUY, ACTION_SELL};

declare_id!("6Ji6N6pzAPfRTRKTFhzFLZpjkz2f7JHwtDnJPTEz95zS");

#[program]
pub mod possession {
    use super::*;

    /// Create the ["house"] config PDA and ["vault"] token account. Upgrade authority only.
    pub fn initialize_house(
        ctx: Context<InitializeHouse>,
        house_authority: Pubkey,
        oracle_pubkey: Pubkey,
        quote_signer: Pubkey,
    ) -> Result<()> {
        instructions::initialize_house::handler(ctx, house_authority, oracle_pubkey, quote_signer)
    }

    /// v1 -> v2: realloc HouseConfig in place and set `quote_signer`. House authority only.
    pub fn migrate_house_config(ctx: Context<MigrateHouseConfig>, quote_signer: Pubkey) -> Result<()> {
        instructions::migrate_house_config::handler(ctx, quote_signer)
    }

    /// Rotate the key that signs LMSR quotes. House authority only.
    pub fn set_quote_signer(ctx: Context<SetQuoteSigner>, quote_signer: Pubkey) -> Result<()> {
        instructions::set_quote_signer::handler(ctx, quote_signer)
    }

    /// Transfer `amount` settlement tokens from the funder into the vault.
    pub fn fund_vault(ctx: Context<FundVault>, amount: u64) -> Result<()> {
        instructions::fund_vault::handler(ctx, amount)
    }

    /// Create the ["match", match_id] state account. House authority only.
    pub fn init_match(ctx: Context<InitMatch>, match_id: [u8; 32]) -> Result<()> {
        instructions::init_match::handler(ctx, match_id)
    }

    /// Apply one oracle-signed event (verified via the Ed25519 precompile).
    pub fn ingest_event(ctx: Context<IngestEvent>, event: MatchEventArgs) -> Result<()> {
        instructions::ingest_event::handler(ctx, event)
    }

    /// Kickoff (Scheduled -> Live) or full time (Live -> FullTime). Oracle-signed.
    pub fn set_status(ctx: Context<SetStatus>, status: MatchStatus) -> Result<()> {
        instructions::set_status::handler(ctx, status)
    }

    /// Create a "<scope> <stat> >= threshold" market. House authority only; match Scheduled or Live.
    pub fn create_market(
        ctx: Context<CreateMarket>,
        market_id: u16,
        stat: Stat,
        scope: Scope,
        threshold: u16,
        max_liability: u64,
    ) -> Result<()> {
        instructions::create_market::handler(ctx, market_id, stat, scope, threshold, max_liability)
    }

    /// Buy shares at a quote signed by the house quote signer.
    pub fn buy(ctx: Context<Trade>, quote: Quote) -> Result<()> {
        instructions::trade::handler(ctx, quote, ACTION_BUY)
    }

    /// Sell shares at a quote signed by the house quote signer.
    pub fn sell(ctx: Context<Trade>, quote: Quote) -> Result<()> {
        instructions::trade::handler(ctx, quote, ACTION_SELL)
    }

    /// Permissionless resolution from on-chain match counts.
    pub fn resolve_market(ctx: Context<ResolveMarket>) -> Result<()> {
        instructions::resolve_market::handler(ctx)
    }

    /// Pay out winning shares after resolution.
    pub fn claim(ctx: Context<Claim>) -> Result<()> {
        instructions::claim::handler(ctx)
    }

    /// Buy up to 5 legs in one transaction against a single SquadQuote.
    /// remaining_accounts: one writable Market per leg, in leg order.
    pub fn buy_squad<'info>(
        ctx: Context<'_, '_, 'info, 'info, BuySquad<'info>>,
        quote: SquadQuote,
    ) -> Result<()> {
        instructions::buy_squad::handler(ctx, quote)
    }

    /// Sell one squad leg in full at a single-market sell Quote.
    pub fn sell_leg(ctx: Context<SellLeg>, quote: Quote, leg_index: u8) -> Result<()> {
        instructions::sell_leg::handler(ctx, quote, leg_index)
    }

    /// Settle a squad once all unsold legs are resolved. remaining_accounts: every leg's Market.
    /// Sell every open pick of a slip in one transaction against a single CashoutQuote.
    /// remaining_accounts: one writable Market per quoted leg, in quote order.
    pub fn cashout_squad<'info>(
        ctx: Context<'_, '_, 'info, 'info, CashoutSquad<'info>>,
        quote: CashoutQuote,
    ) -> Result<()> {
        instructions::cashout_squad::handler(ctx, quote)
    }

    pub fn claim_squad<'info>(ctx: Context<'_, '_, 'info, 'info, ClaimSquad<'info>>) -> Result<()> {
        instructions::claim_squad::handler(ctx)
    }
}
