//! One-off v1 -> v2 HouseConfig migration: realloc in place and append `quote_signer`.
//! v1 bytes are a prefix of v2, so existing fields keep their offsets.
use anchor_lang::prelude::*;
use anchor_lang::system_program::{transfer, Transfer};
use anchor_lang::Discriminator;

use crate::errors::PossessionError;
use crate::state::{HouseConfig, HOUSE_CONFIG_V1_LEN, HOUSE_SEED};

#[derive(Accounts)]
pub struct MigrateHouseConfig<'info> {
    /// Must equal the authority stored in the v1 HouseConfig.
    #[account(mut)]
    pub authority: Signer<'info>,

    /// CHECK: v1 layout cannot deserialize as v2; owner, seeds, discriminator and authority are checked in the handler.
    #[account(mut, seeds = [HOUSE_SEED], bump)]
    pub house_config: UncheckedAccount<'info>,

    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<MigrateHouseConfig>, quote_signer: Pubkey) -> Result<()> {
    let info = ctx.accounts.house_config.to_account_info();
    require_keys_eq!(*info.owner, crate::ID, PossessionError::InvalidHouseConfig);
    require!(info.data_len() == HOUSE_CONFIG_V1_LEN, PossessionError::AlreadyMigrated);
    {
        let data = info.try_borrow_data()?;
        require!(data[..8] == *HouseConfig::DISCRIMINATOR, PossessionError::InvalidHouseConfig);
        require!(
            data[8..40] == ctx.accounts.authority.key().to_bytes(),
            PossessionError::Unauthorized
        );
    }

    let new_len = 8 + HouseConfig::INIT_SPACE;
    let rent_due = Rent::get()?.minimum_balance(new_len).saturating_sub(info.lamports());
    if rent_due > 0 {
        transfer(
            CpiContext::new(
                ctx.accounts.system_program.to_account_info(),
                Transfer { from: ctx.accounts.authority.to_account_info(), to: info.clone() },
            ),
            rent_due,
        )?;
    }
    info.resize(new_len)?;
    info.try_borrow_mut_data()?[HOUSE_CONFIG_V1_LEN..new_len].copy_from_slice(quote_signer.as_ref());
    Ok(())
}
