//! Verify that the instruction just before this one is an Ed25519Program check of
//! `expected_message` signed by `expected_pubkey`.
use anchor_lang::prelude::*;
use anchor_lang::solana_program::sysvar::instructions::{
    load_current_index_checked, load_instruction_at_checked,
};

use crate::errors::PossessionError;

/// Ed25519 signature-verify precompile.
pub const ED25519_PROGRAM_ID: Pubkey = pubkey!("Ed25519SigVerify111111111111111111111111111");

const HEADER_LEN: usize = 2;
const OFFSETS_LEN: usize = 14;
const PUBKEY_LEN: usize = 32;
const SIGNATURE_LEN: usize = 64;
/// Offsets point inside the Ed25519 instruction's own data.
const THIS_INSTRUCTION: u16 = u16::MAX;

fn read_u16(data: &[u8], at: usize) -> Result<u16> {
    let bytes = data
        .get(at..at + 2)
        .ok_or(PossessionError::MalformedEd25519Instruction)?;
    Ok(u16::from_le_bytes([bytes[0], bytes[1]]))
}

fn slice(data: &[u8], offset: u16, len: usize) -> Result<&[u8]> {
    let start = offset as usize;
    Ok(data
        .get(start..start + len)
        .ok_or(PossessionError::MalformedEd25519Instruction)?)
}

pub fn verify_previous_ed25519(
    instructions_sysvar: &AccountInfo,
    expected_pubkey: &Pubkey,
    expected_message: &[u8],
    wrong_key: PossessionError,
) -> Result<()> {
    let current = load_current_index_checked(instructions_sysvar)?;
    require!(current > 0, PossessionError::MissingEd25519Instruction);
    let ix = load_instruction_at_checked((current - 1) as usize, instructions_sysvar)?;
    require_keys_eq!(ix.program_id, ED25519_PROGRAM_ID, PossessionError::MissingEd25519Instruction);

    let data = &ix.data;
    // Exactly one signature, so nothing else in the instruction can satisfy the check.
    require!(
        data.len() >= HEADER_LEN + OFFSETS_LEN && data[0] == 1,
        PossessionError::MalformedEd25519Instruction
    );
    let o = HEADER_LEN;
    let sig_offset = read_u16(data, o)?;
    let sig_ix = read_u16(data, o + 2)?;
    let pk_offset = read_u16(data, o + 4)?;
    let pk_ix = read_u16(data, o + 6)?;
    let msg_offset = read_u16(data, o + 8)?;
    let msg_size = read_u16(data, o + 10)?;
    let msg_ix = read_u16(data, o + 12)?;
    require!(
        sig_ix == THIS_INSTRUCTION && pk_ix == THIS_INSTRUCTION && msg_ix == THIS_INSTRUCTION,
        PossessionError::MalformedEd25519Instruction
    );
    slice(data, sig_offset, SIGNATURE_LEN)?;

    let pubkey = slice(data, pk_offset, PUBKEY_LEN)?;
    if pubkey != expected_pubkey.as_ref() {
        return Err(wrong_key.into());
    }

    let message = slice(data, msg_offset, msg_size as usize)?;
    require!(message == expected_message, PossessionError::MessageMismatch);
    Ok(())
}
