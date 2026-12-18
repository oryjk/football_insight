use super::handlers::extract_bearer_token;
use crate::auth::application::{
    get_current_user::GetCurrentUserUseCase, webview_code::WebviewCodeUseCase,
};
use axum::{
    Json,
    extract::rejection::JsonRejection,
    http::{HeaderMap, StatusCode, header::CACHE_CONTROL},
    response::{IntoResponse, Response},
};
use serde::{Deserialize, Serialize};
use std::sync::Arc;

#[derive(Serialize)]
struct CreatedCode {
    code: String,
    expires_at: String,
}
#[derive(Deserialize)]
pub struct ExchangeCode {
    code: String,
}
#[derive(Serialize)]
struct ExchangedCode {
    user_id: uuid::Uuid,
}
fn no_store(mut response: Response) -> Response {
    response
        .headers_mut()
        .insert(CACHE_CONTROL, "no-store".parse().unwrap());
    response
}
pub async fn create(
    headers: HeaderMap,
    current: Arc<GetCurrentUserUseCase>,
    codes: Arc<WebviewCodeUseCase>,
) -> Response {
    let user = match extract_bearer_token(&headers) {
        Some(token) => current.execute(token).await.ok().flatten(),
        None => None,
    };
    no_store(match user {
        None => StatusCode::UNAUTHORIZED.into_response(),
        Some(user) => match codes.create(user.id) {
            Ok((code, expires_at)) => Json(CreatedCode {
                code,
                expires_at: expires_at.to_rfc3339(),
            })
            .into_response(),
            Err(_) => StatusCode::SERVICE_UNAVAILABLE.into_response(),
        },
    })
}
pub async fn exchange(
    payload: Result<Json<ExchangeCode>, JsonRejection>,
    codes: Arc<WebviewCodeUseCase>,
) -> Response {
    no_store(
        match payload
            .ok()
            .and_then(|Json(p)| codes.exchange(&p.code).ok().flatten())
        {
            Some(user_id) => Json(ExchangedCode { user_id }).into_response(),
            None => StatusCode::UNAUTHORIZED.into_response(),
        },
    )
}

#[cfg(test)]
mod webview_code_tests {
    use super::*;
    use crate::auth::{
        adapters::web::routes::webview_code_routes,
        adapters::{
            persistence::{
                memory_webview_code_store::MemoryWebviewCodeStore,
                postgres_auth_repository::PostgresAuthRepository,
            },
            security::jwt_token_port::JwtTokenPort,
        },
    };
    use axum::{
        body::{Body, to_bytes},
        http::Request,
    };
    use tower::ServiceExt;
    fn setup() -> (axum::Router, Arc<WebviewCodeUseCase>) {
        let pool = sqlx::postgres::PgPoolOptions::new()
            .connect_lazy("postgres://localhost/unused")
            .unwrap();
        let current = Arc::new(GetCurrentUserUseCase::new(
            Arc::new(PostgresAuthRepository::new(pool)),
            Arc::new(JwtTokenPort::new("test-secret".into())),
        ));
        let codes = Arc::new(WebviewCodeUseCase::new(Arc::new(
            MemoryWebviewCodeStore::default(),
        )));
        (webview_code_routes(current, codes.clone()), codes)
    }
    #[tokio::test]
    async fn webview_code_issue_requires_login() {
        let (app, _) = setup();
        for token in [None, Some("Bearer invalid")] {
            let mut req = Request::post("/api/v1/auth/webview-codes");
            if let Some(token) = token {
                req = req.header("authorization", token);
            }
            assert_eq!(
                app.clone()
                    .oneshot(req.body(Body::empty()).unwrap())
                    .await
                    .unwrap()
                    .status(),
                StatusCode::UNAUTHORIZED
            );
        }
    }
    #[tokio::test]
    async fn webview_code_expired_route() {
        use crate::auth::{
            domain::webview_code::StoredWebviewCode, ports::webview_code_store::WebviewCodeStore,
        };
        use sha2::{Digest, Sha256};
        let store = Arc::new(MemoryWebviewCodeStore::default());
        let code = "b".repeat(64);
        let now = chrono::Utc::now();
        store
            .insert(
                format!("{:x}", Sha256::digest(code.as_bytes())),
                StoredWebviewCode {
                    user_id: uuid::Uuid::new_v4(),
                    expires_at: now,
                },
                now,
            )
            .unwrap();
        let codes = Arc::new(WebviewCodeUseCase::new(store));
        let app = axum::Router::new().route(
            "/exchange",
            axum::routing::post(move |payload| exchange(payload, codes.clone())),
        );
        let response = app
            .oneshot(
                Request::post("/exchange")
                    .header("content-type", "application/json")
                    .body(Body::from(serde_json::json!({"code":code}).to_string()))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(response.status(), StatusCode::UNAUTHORIZED);
    }
    #[tokio::test]
    async fn webview_code_exchange_routes() {
        let (app, codes) = setup();
        let id = uuid::Uuid::new_v4();
        let (code, _) = codes.create(id).unwrap();
        let valid = serde_json::json!({"code": code}).to_string();
        for (body, status) in [
            (valid.clone(), StatusCode::OK),
            (valid, StatusCode::UNAUTHORIZED),
            ("{}".into(), StatusCode::UNAUTHORIZED),
            ("{broken".into(), StatusCode::UNAUTHORIZED),
            (r#"{"code":"BAD"}"#.into(), StatusCode::UNAUTHORIZED),
            (
                serde_json::json!({"code":"a".repeat(64)}).to_string(),
                StatusCode::UNAUTHORIZED,
            ),
        ] {
            let response = app
                .clone()
                .oneshot(
                    Request::post("/api/v1/auth/webview-codes/exchange")
                        .header("content-type", "application/json")
                        .body(Body::from(body))
                        .unwrap(),
                )
                .await
                .unwrap();
            assert_eq!(response.status(), status);
            assert_eq!(response.headers()[CACHE_CONTROL], "no-store");
            if status == StatusCode::OK {
                let bytes = to_bytes(response.into_body(), 1024).await.unwrap();
                assert_eq!(
                    serde_json::from_slice::<serde_json::Value>(&bytes).unwrap(),
                    serde_json::json!({"user_id":id})
                );
            }
        }
    }
}
