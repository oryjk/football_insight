use super::domain::{Challenge, Error, Submission, valid_code};
use crate::insight::ports::insight_query_repository::PlayerValueRepository;
use async_trait::async_trait;
use std::sync::Arc;

#[async_trait]
pub trait Snapshots: Send + Sync {
    async fn load(&self, code: &str) -> Result<Challenge, Error>;
    async fn save(&self, challenge: Challenge) -> Result<String, Error>;
    async fn throttle(&self, action: &'static str) -> Result<(), Error>;
}

pub struct Service {
    pub snapshots: Arc<dyn Snapshots>,
    pub players: Arc<dyn PlayerValueRepository>,
}
impl Service {
    pub async fn read(&self, code: &str) -> Result<Challenge, Error> {
        if !valid_code(code) {
            return Err(Error::Invalid);
        }
        self.snapshots.load(code).await
    }

    pub async fn create(&self, input: Submission) -> Result<String, Error> {
        input.validate()?;
        self.snapshots.throttle("create").await?;
        // A challenger can only change their answers. Keep the original order and
        // valuations even when the roster has since changed.
        let roster =
            if let Some(parent) = &input.parent {
                let saved = self.read(parent).await?;
                if saved.mode != input.mode
                    || saved.pairs.len() != input.pairs.len()
                    || saved.pairs.iter().zip(&input.pairs).any(|(old, new)| {
                        old.iter().zip(new).any(|(p, (id, _))| p.player_id != *id)
                    })
                {
                    return Err(Error::Invalid);
                }
                saved.pairs.into_iter().flatten().collect()
            } else {
                self.players
                    .list_player_values(None)
                    .await
                    .map_err(|_| Error::Unavailable)?
            };
        self.snapshots.save(input.freeze(roster)?).await
    }
}
