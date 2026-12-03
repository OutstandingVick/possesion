use anchor_lang::prelude::*;

#[error_code]
pub enum PossessionError {
    #[msg("Amount must be greater than zero")]
    ZeroAmount,
}
