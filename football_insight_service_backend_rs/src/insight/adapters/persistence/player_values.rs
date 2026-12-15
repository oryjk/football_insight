use async_trait::async_trait;
use sqlx::Row;

use super::postgres_insight_query_repository::PostgresInsightQueryRepository;
use crate::insight::{
    domain::rankings::PlayerValue, ports::insight_query_repository::PlayerValueRepository,
};

#[async_trait]
impl PlayerValueRepository for PostgresInsightQueryRepository {
    async fn list_player_values(&self, limit: Option<i64>) -> anyhow::Result<Vec<PlayerValue>> {
        // Use the same season and live clubs as the standings. During a transfer the most
        // recently refreshed active roster wins, even if its valuation is still missing.
        sqlx::query(
            r#"
            WITH season AS (
                SELECT season FROM f_i_scrape_runs WHERE status = 'completed'
                 ORDER BY finished_at DESC NULLS LAST, started_at DESC LIMIT 1
            ), clubs AS (
                SELECT team_id, team_name, season, snapshot_at,
                       max(snapshot_at) OVER () AS latest
                  FROM f_i_standings JOIN season USING (season)
                 WHERE snapshot_kind = 'live'
            ), roster AS (
                SELECT DISTINCT ON (p.player_id)
                       p.player_id, p.player_name, p.team_id, c.team_name, p.position,
                       p.country, p.shirt_number, p.market_value_eur,
                       coalesce(nullif(p.avatar_storage_url, ''), p.avatar_source_url) AS avatar_url,
                       extract(year from age((now() AT TIME ZONE 'Asia/Shanghai')::date, p.birth_date))::int AS age,
                       (p.transfermarkt_synced_at AT TIME ZONE 'Asia/Shanghai')::date::text AS synced_on
                  FROM f_i_squad_players p JOIN clubs c ON c.team_id = p.team_id
                 WHERE p.active AND p.last_season = c.season AND c.snapshot_at = c.latest
                 ORDER BY p.player_id, p.synced_at DESC, p.team_id
            )
            SELECT * FROM roster WHERE market_value_eur > 0
             ORDER BY market_value_eur DESC, player_id LIMIT $1
            "#,
        )
        .bind(limit)
        .try_map(|row: sqlx::postgres::PgRow| {
            Ok(PlayerValue {
                player_id: row.try_get("player_id")?,
                player_name: row.try_get("player_name")?,
                team_id: row.try_get("team_id")?,
                team_name: row.try_get("team_name")?,
                position: row.try_get("position")?,
                country: row.try_get("country")?,
                shirt_number: row.try_get("shirt_number")?,
                market_value_eur: row.try_get("market_value_eur")?,
                avatar_url: row.try_get("avatar_url")?,
                age: row.try_get("age")?,
                synced_on: row.try_get("synced_on")?,
            })
        })
        .fetch_all(&self.pool)
        .await
        .map_err(Into::into)
    }
}
