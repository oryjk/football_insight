use std::sync::Arc;

use crate::insight::{
    domain::rankings::PlayerValue, ports::insight_query_repository::PlayerValueRepository,
};

pub struct GetPlayerValues(pub Arc<dyn PlayerValueRepository>);

impl GetPlayerValues {
    pub async fn execute(&self, preview: bool) -> anyhow::Result<Vec<PlayerValue>> {
        self.0.list_player_values(preview.then_some(3)).await
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use async_trait::async_trait;

    struct ExpectLimit(Option<i64>);

    #[async_trait]
    impl PlayerValueRepository for ExpectLimit {
        async fn list_player_values(&self, limit: Option<i64>) -> anyhow::Result<Vec<PlayerValue>> {
            assert_eq!(limit, self.0);
            Ok(vec![])
        }
    }

    #[tokio::test]
    async fn only_home_preview_limits_players() {
        for (preview, limit) in [(true, Some(3)), (false, None)] {
            let query = GetPlayerValues(Arc::new(ExpectLimit(limit)));
            assert!(query.execute(preview).await.unwrap().is_empty());
        }
    }
}
