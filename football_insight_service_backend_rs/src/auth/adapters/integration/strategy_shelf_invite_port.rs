use std::time::Duration;

use anyhow::Context;
use async_trait::async_trait;
use reqwest::Client;
use serde::{Deserialize, Serialize};

use crate::auth::ports::strategy_shelf_invite_port::StrategyShelfInvitePort;

const REQUEST_TIMEOUT: Duration = Duration::from_millis(3500);
const WECHAT_ISSUER_CHANNEL: &str = "wechat_hezhicoding";

// No Debug: issuer_token must never appear in logs or panic messages.
pub struct HttpStrategyShelfInviteAdapter {
    client: Client,
    api_url: String,
    issuer_token: String,
}

impl HttpStrategyShelfInviteAdapter {
    pub fn new(api_url: String, issuer_token: String) -> Self {
        Self::with_timeout(api_url, issuer_token, REQUEST_TIMEOUT)
    }

    fn with_timeout(api_url: String, issuer_token: String, timeout: Duration) -> Self {
        Self {
            client: Client::builder()
                .timeout(timeout)
                .build()
                .expect("failed to build strategy-shelf invite http client"),
            api_url: api_url.trim().to_string(),
            issuer_token: issuer_token.trim().to_string(),
        }
    }
}

#[async_trait]
impl StrategyShelfInvitePort for HttpStrategyShelfInviteAdapter {
    async fn issue_invite_reply(&self, official_open_id: &str) -> anyhow::Result<String> {
        let response = self
            .client
            .post(&self.api_url)
            .bearer_auth(&self.issuer_token)
            .json(&IssueInviteRequest {
                open_id: official_open_id,
                channel: WECHAT_ISSUER_CHANNEL,
            })
            .send()
            .await
            .context("failed to call strategy-shelf invite issuer endpoint")?;

        let status = response.status();
        if !status.is_success() {
            anyhow::bail!("strategy-shelf invite issuer returned HTTP status {status}");
        }

        let payload: IssueInviteResponse = response
            .json()
            .await
            .context("failed to parse strategy-shelf invite issuer response")?;

        if !payload.success {
            anyhow::bail!("strategy-shelf invite issuer returned success=false");
        }

        let reply_text = payload
            .data
            .and_then(|data| data.reply_text)
            .filter(|text| !text.trim().is_empty())
            .ok_or_else(|| {
                anyhow::anyhow!("strategy-shelf invite issuer returned empty reply_text")
            })?;

        Ok(reply_text)
    }
}

pub struct DisabledStrategyShelfInviteAdapter;

#[async_trait]
impl StrategyShelfInvitePort for DisabledStrategyShelfInviteAdapter {
    async fn issue_invite_reply(&self, _official_open_id: &str) -> anyhow::Result<String> {
        anyhow::bail!("strategy-shelf invite issuer is not configured")
    }
}

#[derive(Debug, Serialize)]
struct IssueInviteRequest<'a> {
    open_id: &'a str,
    channel: &'a str,
}

#[derive(Debug, Deserialize)]
struct IssueInviteResponse {
    #[serde(default)]
    success: bool,
    #[serde(default)]
    data: Option<IssueInviteData>,
}

#[derive(Debug, Deserialize)]
struct IssueInviteData {
    #[serde(default)]
    reply_text: Option<String>,
}

#[cfg(test)]
mod tests {
    use std::time::Duration;

    use axum::{
        Json, Router,
        extract::State,
        http::{HeaderMap, StatusCode},
        routing::post,
    };
    use serde_json::{Value, json};
    use tokio::net::TcpListener;

    use super::{DisabledStrategyShelfInviteAdapter, HttpStrategyShelfInviteAdapter};
    use crate::auth::ports::strategy_shelf_invite_port::StrategyShelfInvitePort;

    #[derive(Clone)]
    struct MockState {
        expected_token: String,
        delay: Duration,
        status: StatusCode,
        body: Value,
    }

    async fn mock_issue_handler(
        State(state): State<MockState>,
        headers: HeaderMap,
        Json(payload): Json<Value>,
    ) -> (StatusCode, Json<Value>) {
        if !state.delay.is_zero() {
            tokio::time::sleep(state.delay).await;
        }

        let auth_header = headers
            .get(axum::http::header::AUTHORIZATION)
            .and_then(|v| v.to_str().ok());
        if auth_header != Some(format!("Bearer {}", state.expected_token).as_str()) {
            return (
                StatusCode::UNAUTHORIZED,
                Json(json!({ "success": false, "error": "unauthorized" })),
            );
        }

        assert_eq!(payload.get("channel").and_then(Value::as_str), Some("wechat_hezhicoding"));
        assert_eq!(payload.get("open_id").and_then(Value::as_str), Some("openid_test_8"));

        (state.status, Json(state.body))
    }

    async fn spawn_mock_server(state: MockState) -> String {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        let app = Router::new()
            .route("/api/v1/internal/invite-codes/wechat-issue", post(mock_issue_handler))
            .with_state(state);

        tokio::spawn(async move {
            axum::serve(listener, app).await.unwrap();
        });

        format!("http://{addr}/api/v1/internal/invite-codes/wechat-issue")
    }

    #[tokio::test]
    async fn http_adapter_sends_bearer_token_and_returns_reply_text() {
        let url = spawn_mock_server(MockState {
            expected_token: "secret-issuer-token".into(),
            delay: Duration::ZERO,
            status: StatusCode::OK,
            body: json!({
                "success": true,
                "data": {
                    "code": "CLJ88ABC",
                    "status": "issued",
                    "reply_text": "您的策略家+ 内测邀请码：CLJ88ABC"
                }
            }),
        })
        .await;

        let adapter = HttpStrategyShelfInviteAdapter::new(url, "secret-issuer-token".into());
        let reply = adapter.issue_invite_reply("openid_test_8").await.unwrap();
        assert_eq!(reply, "您的策略家+ 内测邀请码：CLJ88ABC");
    }

    #[tokio::test]
    async fn http_adapter_rejects_unauthorized_and_never_leaks_token_in_error() {
        let url = spawn_mock_server(MockState {
            expected_token: "expected-token".into(),
            delay: Duration::ZERO,
            status: StatusCode::OK,
            body: json!({ "success": true, "data": { "reply_text": "ok" } }),
        })
        .await;

        let adapter = HttpStrategyShelfInviteAdapter::new(url, "wrong-secret-token-xyz".into());
        let err = adapter.issue_invite_reply("openid_test_8").await.unwrap_err();
        let err_msg = format!("{err:#}");
        assert!(err_msg.contains("401"));
        assert!(!err_msg.contains("wrong-secret-token-xyz"));
    }

    #[tokio::test]
    async fn http_adapter_rejects_success_false_and_empty_reply_text() {
        for body in [
            json!({ "success": false, "data": { "reply_text": "ignored" } }),
            json!({ "success": true, "data": { "reply_text": "   " } }),
            json!({ "success": true, "data": {} }),
        ] {
            let url = spawn_mock_server(MockState {
                expected_token: "tok".into(),
                delay: Duration::ZERO,
                status: StatusCode::OK,
                body,
            })
            .await;

            let adapter = HttpStrategyShelfInviteAdapter::new(url, "tok".into());
            assert!(adapter.issue_invite_reply("openid_test_8").await.is_err());
        }
    }

    #[tokio::test]
    async fn http_adapter_enforces_timeout() {
        let url = spawn_mock_server(MockState {
            expected_token: "tok".into(),
            delay: Duration::from_millis(250),
            status: StatusCode::OK,
            body: json!({ "success": true, "data": { "reply_text": "late" } }),
        })
        .await;

        let adapter = HttpStrategyShelfInviteAdapter::with_timeout(
            url,
            "tok".into(),
            Duration::from_millis(50),
        );
        let err = adapter.issue_invite_reply("openid_test_8").await.unwrap_err();
        assert!(!format!("{err:#}").contains("tok"));
    }

    #[tokio::test]
    async fn disabled_adapter_returns_error() {
        let adapter = DisabledStrategyShelfInviteAdapter;
        assert!(adapter.issue_invite_reply("openid_123").await.is_err());
    }
}
