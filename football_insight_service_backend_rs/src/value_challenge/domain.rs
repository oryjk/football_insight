use crate::insight::domain::rankings::PlayerValue;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Clone, Copy, Debug, Deserialize, Serialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum Mode {
    League,
    Club,
    Domestic,
    Foreign,
}

#[derive(Deserialize)]
pub struct Submission {
    pub mode: Mode,
    pub parent: Option<String>,
    pub pairs: Vec<[(i64, i32); 2]>,
    pub answers: Vec<u8>,
}

#[derive(Deserialize, Serialize, Debug)]
pub struct Challenge {
    pub mode: Mode,
    pub pairs: Vec<[PlayerValue; 2]>,
    pub score: u8,
}

#[derive(Debug, thiserror::Error, PartialEq)]
pub enum Error {
    #[error("挑战信息无效，请重新开局")]
    Invalid,
    #[error("这局挑战已过期，请重新开局")]
    Expired,
    #[error("球员身价已更新，请重新开局")]
    Changed,
    #[error("分享服务暂时不可用，请稍后重试")]
    Unavailable,
    #[error("生成过于频繁，请稍后重试")]
    Limited,
}

pub fn valid_code(code: &str) -> bool {
    code.len() == 16
        && code
            .bytes()
            .all(|b| b.is_ascii_hexdigit() && !b.is_ascii_uppercase())
}

fn belongs(p: &PlayerValue, mode: Mode, team: i64) -> bool {
    let country = p.country.as_deref().unwrap_or_default().trim();
    let domestic = matches!(
        country,
        "中国"
            | "中国香港"
            | "香港"
            | "中国澳门"
            | "澳门"
            | "中国台湾"
            | "中国台北"
            | "中华台北"
            | "台湾"
    );
    match mode {
        Mode::League => true,
        Mode::Club => p.team_id == team,
        Mode::Domestic => domestic,
        Mode::Foreign => !country.is_empty() && !domestic,
    }
}

impl Submission {
    pub fn validate(&self) -> Result<(), Error> {
        if !(1..=10).contains(&self.pairs.len())
            || self.answers.len() != self.pairs.len()
            || self.answers.iter().any(|&a| a > 1)
            || self.parent.as_deref().is_some_and(|s| !valid_code(s))
            || self
                .pairs
                .iter()
                .any(|[a, b]| a.1 == b.1 || a.1 <= 0 || b.1 <= 0)
        {
            return Err(Error::Invalid);
        }
        Ok(())
    }

    pub fn freeze(self, players: Vec<PlayerValue>) -> Result<Challenge, Error> {
        self.validate()?;
        let mut players: HashMap<_, _> = players.into_iter().map(|p| (p.player_id, p)).collect();
        let team = players
            .get(&self.pairs[0][0].0)
            .ok_or(Error::Changed)?
            .team_id;
        let mut pairs = Vec::new();
        let mut take = |(id, value)| {
            let p = players.remove(&id).ok_or(Error::Changed)?;
            if p.market_value_eur != value {
                return Err(Error::Changed);
            }
            if !belongs(&p, self.mode, team) {
                return Err(Error::Invalid);
            }
            Ok(p)
        };
        for [left, right] in &self.pairs {
            pairs.push([take(*left)?, take(*right)?]);
        }
        let score = pairs
            .iter()
            .zip(&self.answers)
            .filter(|([a, b], choice)| {
                **choice == u8::from(a.market_value_eur < b.market_value_eur)
            })
            .count() as u8;
        Ok(Challenge {
            mode: self.mode,
            pairs,
            score,
        })
    }
}
