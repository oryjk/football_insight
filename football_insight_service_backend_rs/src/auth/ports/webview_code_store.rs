use crate::auth::domain::webview_code::StoredWebviewCode;
use chrono::{DateTime, Utc};
use uuid::Uuid;

pub trait WebviewCodeStore: Send + Sync {
    fn insert(
        &self,
        hash: String,
        value: StoredWebviewCode,
        now: DateTime<Utc>,
    ) -> anyhow::Result<()>;
    fn consume(&self, hash: &str, now: DateTime<Utc>) -> anyhow::Result<Option<Uuid>>;
}
