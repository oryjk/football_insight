use super::domain::*;
use crate::insight::domain::rankings::PlayerValue;
fn player(id: i64, value: i32) -> PlayerValue {
    PlayerValue {
        player_id: id,
        market_value_eur: value,
        team_id: id,
        team_name: "主队".into(),
        player_name: "球员".into(),
        age: None,
        country: Some("中国".into()),
        avatar_url: None,
        shirt_number: None,
        position: None,
        synced_on: None,
    }
}
fn submission() -> Submission {
    Submission {
        mode: Mode::League,
        parent: None,
        pairs: vec![[(1, 10), (2, 20)], [(3, 50), (4, 30)]],
        answers: vec![1, 1],
    }
}
fn roster() -> Vec<PlayerValue> {
    vec![player(1, 10), player(2, 20), player(3, 50), player(4, 30)]
}

#[test]
fn scores_and_retains_both_sides_in_original_order() {
    let q = submission().freeze(roster()).unwrap();
    assert_eq!(q.score, 1);
    assert_eq!(q.pairs[1][0].player_id, 3);
    let payload = serde_json::to_string(&q).unwrap();
    assert_eq!(
        serde_json::from_str::<Challenge>(&payload).unwrap().pairs[0][1].market_value_eur,
        20
    );
}

#[test]
fn rejects_mixed_teams_changed_values_ties_repeats_bad_answers_and_wrong_sources() {
    let mut s = submission();
    s.mode = Mode::Club;
    assert_eq!(s.freeze(roster()).unwrap_err(), Error::Invalid);
    let mut s = submission();
    s.mode = Mode::Foreign;
    assert_eq!(s.freeze(roster()).unwrap_err(), Error::Invalid);
    let mut s = submission();
    s.pairs[1][1].1 = 60;
    assert_eq!(s.freeze(roster()).unwrap_err(), Error::Changed);
    let mut s = submission();
    s.pairs[1][1].1 = 50;
    assert_eq!(s.validate(), Err(Error::Invalid));
    let mut s = submission();
    s.pairs[1][1] = (1, 10);
    assert!(s.freeze(roster()).is_err());
    let mut s = submission();
    s.answers[0] = 2;
    assert!(s.validate().is_err());
    let mut s = submission();
    s.answers.clear();
    assert!(s.validate().is_err());
    let mut s = submission();
    s.parent = Some("bad".into());
    assert!(s.validate().is_err());
}
