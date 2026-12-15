mod application;
mod domain;
mod redis_store;
#[cfg(test)]
mod tests;

use crate::{
    config::AppConfig,
    insight::adapters::persistence::postgres_insight_query_repository::PostgresInsightQueryRepository,
    share_code::adapters::{web::CodeResponse, wechat_code::ChallengeCodes},
};
use application::Service;
use axum::{
    Json, Router,
    extract::{DefaultBodyLimit, Path, Query, State},
    http::StatusCode,
    response::{IntoResponse, Response},
    routing::{get, post},
};
use domain::{Challenge, Error, Submission};
use serde::Deserialize;
use std::sync::Arc;

struct Context {
    service: Service,
    codes: ChallengeCodes,
}

pub fn routes(pool: sqlx::PgPool, config: &AppConfig) -> Router {
    let state = Arc::new(Context {
        service: Service {
            snapshots: Arc::new(redis_store::Store(
                redis::Client::open(config.redis_url.as_str()).ok(),
            )),
            players: Arc::new(PostgresInsightQueryRepository::new(pool)),
        },
        codes: ChallengeCodes::new(
            config.wechat_mini_app_id.clone(),
            config.wechat_mini_app_secret.clone(),
        ),
    });
    Router::new()
        .route("/api/v1/value-challenges", post(create))
        .route("/api/v1/value-challenges/{code}", get(read))
        .route("/api/v1/value-challenges/{code}/wxacode", post(image))
        .layer(DefaultBodyLimit::max(4096))
        .with_state(state)
}

async fn read(
    State(ctx): State<Arc<Context>>,
    Path(code): Path<String>,
) -> Result<Json<Challenge>, Error> {
    Ok(Json(ctx.service.read(&code).await?))
}
async fn create(
    State(ctx): State<Arc<Context>>,
    Json(input): Json<Submission>,
) -> Result<Json<serde_json::Value>, Error> {
    Ok(Json(
        serde_json::json!({"code":ctx.service.create(input).await?}),
    ))
}

#[derive(Deserialize)]
struct Target {
    env: String,
}

async fn image(
    State(ctx): State<Arc<Context>>,
    Path(code): Path<String>,
    Query(query): Query<Target>,
) -> Result<Json<CodeResponse>, Error> {
    let env = match query.env.as_str() {
        "develop" => "develop",
        "trial" => "trial",
        "release" => "release",
        _ => return Err(Error::Invalid),
    };
    ctx.service.read(&code).await?;
    ctx.service.snapshots.throttle("image").await?;
    ctx.codes
        .image(&code, env)
        .await
        .map(|img| Json(img.into()))
        .map_err(|_| Error::Unavailable)
}

impl IntoResponse for Error {
    fn into_response(self) -> Response {
        let status = match self {
            Error::Invalid => StatusCode::BAD_REQUEST,
            Error::Expired => StatusCode::NOT_FOUND,
            Error::Changed => StatusCode::CONFLICT,
            Error::Unavailable => StatusCode::SERVICE_UNAVAILABLE,
            Error::Limited => StatusCode::TOO_MANY_REQUESTS,
        };
        (status, self.to_string()).into_response()
    }
}
