use chrono::{DateTime, Utc};
use uuid::Uuid;

pub struct StoredWebviewCode {
    pub user_id: Uuid,
    pub expires_at: DateTime<Utc>,
}
