use anchor_lang::prelude::*;

pub const EVENT_CARD: u8 = 0;
pub const EVENT_CORNER: u8 = 1;
pub const EVENT_GOAL: u8 = 2;
pub const EVENT_SHOT_ON_TARGET: u8 = 3;

pub const TEAM_HOME: u8 = 0;
pub const TEAM_AWAY: u8 = 1;

/// Event fields supplied to ingest_event (match id comes from the MatchState account).
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug)]
pub struct MatchEventArgs {
    pub seq: u32,
    pub minute: u8,
    pub event_type: u8,
    pub team: u8,
}

/// Canonical bytes the oracle signs: Borsh of {match_id, seq, minute, type, team} (39 bytes).
/// Must match `encodeEventMessage` in packages/shared.
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug)]
pub struct EventMessage {
    pub match_id: [u8; 32],
    pub seq: u32,
    pub minute: u8,
    pub event_type: u8,
    pub team: u8,
}

impl EventMessage {
    pub fn to_bytes(&self) -> Vec<u8> {
        // Borsh serialisation into a Vec cannot fail.
        self.try_to_vec().unwrap_or_default()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Shared fixture: keep in sync with packages/shared/src/encoding.test.ts.
    #[test]
    fn event_message_bytes_match_fixture() {
        let mut match_id = [0u8; 32];
        for (i, b) in match_id.iter_mut().enumerate() {
            *b = i as u8;
        }
        let msg = EventMessage { match_id, seq: 258, minute: 66, event_type: EVENT_GOAL, team: TEAM_AWAY };
        let hex: String = msg.to_bytes().iter().map(|b| format!("{b:02x}")).collect();
        assert_eq!(
            hex,
            "000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f02010000420201"
        );
    }
}
