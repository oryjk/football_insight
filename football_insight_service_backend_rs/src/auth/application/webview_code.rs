use crate::auth::{
    domain::webview_code::StoredWebviewCode, ports::webview_code_store::WebviewCodeStore,
};
use chrono::{DateTime, Duration, Utc};
use rand::TryRngCore;
use sha2::{Digest, Sha256};
use std::sync::Arc;
use uuid::Uuid;

pub struct WebviewCodeUseCase {
    store: Arc<dyn WebviewCodeStore>,
}
impl WebviewCodeUseCase {
    pub fn new(store: Arc<dyn WebviewCodeStore>) -> Self {
        Self { store }
    }
    pub fn create(&self, user_id: Uuid) -> anyhow::Result<(String, DateTime<Utc>)> {
        let mut bytes = [0u8; 32];
        rand::rngs::OsRng
            .try_fill_bytes(&mut bytes)
            .map_err(|_| anyhow::anyhow!("secure random unavailable"))?;
        let code = bytes.iter().map(|b| format!("{b:02x}")).collect::<String>();
        let now = Utc::now();
        let expires_at = now + Duration::seconds(60);
        self.store.insert(
            hash_code(&code),
            StoredWebviewCode {
                user_id,
                expires_at,
            },
            now,
        )?;
        Ok((code, expires_at))
    }
    pub fn exchange(&self, code: &str) -> anyhow::Result<Option<Uuid>> {
        if code.len() != 64
            || !code
                .bytes()
                .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
        {
            return Ok(None);
        }
        self.store.consume(&hash_code(code), Utc::now())
    }
}
fn hash_code(code: &str) -> String {
    format!("{:x}", Sha256::digest(code.as_bytes()))
}
