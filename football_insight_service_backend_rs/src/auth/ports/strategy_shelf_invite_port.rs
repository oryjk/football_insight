use async_trait::async_trait;

#[async_trait]
pub trait StrategyShelfInvitePort: Send + Sync {
    async fn issue_invite_reply(&self, official_open_id: &str) -> anyhow::Result<String>;
}
