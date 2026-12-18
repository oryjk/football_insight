pub mod bind_wechat_account;
pub mod bind_wechat_mini_program_account;
pub mod get_current_user;
pub mod handle_wechat_webhook;
pub mod login_as_h5_test_user;
pub mod login_with_mini_wechat;
pub mod login_with_password;
pub mod login_with_wechat;
pub mod logout;
pub mod official_bind;
pub mod register_with_invite;
pub mod reset_password_with_invite;
pub mod update_user_profile;

#[cfg(test)]
mod acquisition_test_support;

pub mod record_acquisition;

pub mod webview_code;
