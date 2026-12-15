use super::{
    application::Snapshots,
    domain::{Challenge, Error},
};
use async_trait::async_trait;
use redis::AsyncCommands;
use std::time::Duration;

pub struct Store(pub Option<redis::Client>);
const TTL: u64 = 30 * 86400;
impl Store {
    async fn connection(&self) -> Result<redis::aio::MultiplexedConnection, Error> {
        let client = self.0.as_ref().ok_or(Error::Unavailable)?;
        let config = redis::AsyncConnectionConfig::new()
            .set_connection_timeout(Duration::from_secs(2))
            .set_response_timeout(Duration::from_secs(2));
        client
            .get_multiplexed_async_connection_with_config(&config)
            .await
            .map_err(|_| Error::Unavailable)
    }
}

#[async_trait]
impl Snapshots for Store {
    async fn load(&self, code: &str) -> Result<Challenge, Error> {
        let mut conn = self.connection().await?;
        let payload: Option<String> = conn
            .get(format!("fi:quiz:v1:{code}"))
            .await
            .map_err(|_| Error::Unavailable)?;
        serde_json::from_str(&payload.ok_or(Error::Expired)?).map_err(|_| Error::Unavailable)
    }

    async fn save(&self, challenge: Challenge) -> Result<String, Error> {
        let payload = serde_json::to_string(&challenge).map_err(|_| Error::Unavailable)?;
        let mut conn = self.connection().await?;
        let code = format!("{:016x}", rand::random::<u64>());
        let saved: Option<String> = redis::cmd("SET")
            .arg(format!("fi:quiz:v1:{code}"))
            .arg(payload)
            .arg("NX")
            .arg("EX")
            .arg(TTL)
            .query_async(&mut conn)
            .await
            .map_err(|_| Error::Unavailable)?;
        saved.map(|_| code).ok_or(Error::Unavailable)
    }

    // Global ceilings for anonymous shares. Expire the counter in the same transaction.
    async fn throttle(&self, action: &'static str) -> Result<(), Error> {
        let mut conn = self.connection().await?;
        let key = format!(
            "fi:quiz:limit:{action}:{}",
            chrono::Utc::now().timestamp() / 60
        );
        let (n,): (u64,) = redis::pipe()
            .atomic()
            .incr(&key, 1)
            .expire(&key, 120)
            .ignore()
            .query_async(&mut conn)
            .await
            .map_err(|_| Error::Unavailable)?;
        if n > 120 {
            return Err(Error::Limited);
        }
        Ok(())
    }
}
