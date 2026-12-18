use crate::auth::{
    domain::webview_code::StoredWebviewCode, ports::webview_code_store::WebviewCodeStore,
};
use chrono::{DateTime, Utc};
use std::{
    collections::HashMap,
    sync::{Arc, RwLock},
};
use uuid::Uuid;

const MAX_CODES: usize = 10_000;
#[derive(Default)]
pub struct MemoryWebviewCodeStore {
    entries: Arc<RwLock<HashMap<String, StoredWebviewCode>>>,
}
impl WebviewCodeStore for MemoryWebviewCodeStore {
    fn insert(
        &self,
        hash: String,
        value: StoredWebviewCode,
        now: DateTime<Utc>,
    ) -> anyhow::Result<()> {
        let mut entries = self
            .entries
            .write()
            .map_err(|_| anyhow::anyhow!("code store unavailable"))?;
        entries.retain(|_, v| v.expires_at > now);
        anyhow::ensure!(entries.len() < MAX_CODES, "code store full");
        entries.insert(hash, value);
        Ok(())
    }
    fn consume(&self, hash: &str, now: DateTime<Utc>) -> anyhow::Result<Option<Uuid>> {
        let mut entries = self
            .entries
            .write()
            .map_err(|_| anyhow::anyhow!("code store unavailable"))?;
        entries.retain(|_, v| v.expires_at > now);
        Ok(entries.remove(hash).map(|v| v.user_id))
    }
}

#[cfg(test)]
mod webview_code_tests {
    use super::*;
    use crate::auth::application::webview_code::WebviewCodeUseCase;
    #[test]
    fn webview_code_hash_only_single_use() {
        let store = Arc::new(MemoryWebviewCodeStore::default());
        let codes = WebviewCodeUseCase::new(store.clone());
        let id = Uuid::new_v4();
        let (code, expires) = codes.create(id).unwrap();
        assert_eq!(code.len(), 64);
        assert!((expires - Utc::now()).num_seconds() <= 60);
        let entries = store.entries.read().unwrap();
        assert_eq!(entries.len(), 1);
        assert!(!entries.contains_key(&code));
        use sha2::{Digest, Sha256};
        assert!(entries.contains_key(&format!("{:x}", Sha256::digest(code.as_bytes()))));
        drop(entries);
        assert_eq!(codes.exchange(&code).unwrap(), Some(id));
        assert_eq!(codes.exchange(&code).unwrap(), None);
    }
    #[test]
    fn webview_code_expiry_and_capacity() {
        let store = MemoryWebviewCodeStore::default();
        let now = Utc::now();
        for i in 0..MAX_CODES {
            store
                .insert(
                    i.to_string(),
                    StoredWebviewCode {
                        user_id: Uuid::nil(),
                        expires_at: now + chrono::Duration::seconds(60),
                    },
                    now,
                )
                .unwrap();
        }
        assert!(
            store
                .insert(
                    "overflow".into(),
                    StoredWebviewCode {
                        user_id: Uuid::nil(),
                        expires_at: now
                    },
                    now
                )
                .is_err()
        );
        assert_eq!(
            store
                .consume("0", now + chrono::Duration::seconds(60))
                .unwrap(),
            None
        );
        assert!(store.entries.read().unwrap().is_empty());
    }
    #[test]
    fn webview_code_concurrent_consumption() {
        let codes = Arc::new(WebviewCodeUseCase::new(Arc::new(
            MemoryWebviewCodeStore::default(),
        )));
        let (code, _) = codes.create(Uuid::new_v4()).unwrap();
        let threads: Vec<_> = (0..8)
            .map(|_| {
                let codes = codes.clone();
                let code = code.clone();
                std::thread::spawn(move || codes.exchange(&code).unwrap().is_some())
            })
            .collect();
        assert_eq!(
            threads
                .into_iter()
                .filter_map(|t| t.join().unwrap().then_some(()))
                .count(),
            1
        );
    }
}
