use std::sync::Arc;

use axum::Router;
use chrono::Duration;
use sqlx::PgPool;

use crate::{
    auth::ports::official_account_match_id_access_port::OfficialAccountMatchIdAccessPort,
    auth::{
        adapters::{
            integration::{
                current_standard_match_port::HttpCurrentStandardMatchPort,
                minio_avatar_storage_port::MinioOrInlineAvatarStoragePort,
                strategy_shelf_invite_port::{
                    DisabledStrategyShelfInviteAdapter, HttpStrategyShelfInviteAdapter,
                },
                wechat_crypto_port::OfficialWechatCryptoPort,
                wechat_oauth_port::OfficialWechatOauthPort,
            },
            persistence::{
                postgres_auth_repository::PostgresAuthRepository,
                postgres_official_bind_repository::PostgresOfficialBindRepository,
            },
            security::{
                argon2_password_port::Argon2PasswordPort, jwt_token_port::JwtTokenPort,
                official_bind_code_generator::SecureOfficialBindCodeGenerator,
            },
            web::{
                handlers::AuthWebConfig, official_bind_handlers::official_bind_code_routes,
                routes::auth_routes,
            },
        },
        application::{
            bind_wechat_account::BindWechatAccountUseCase,
            bind_wechat_mini_program_account::BindWechatMiniProgramAccountUseCase,
            get_current_user::GetCurrentUserUseCase,
            handle_wechat_webhook::HandleWechatWebhookUseCase,
            login_as_h5_test_user::LoginAsH5TestUserUseCase,
            login_with_mini_wechat::CompleteMiniWechatLoginUseCase,
            login_with_password::LoginWithPasswordUseCase,
            login_with_wechat::CompleteWechatLoginUseCase,
            logout::LogoutUseCase,
            official_bind::{CompleteOfficialBindUseCase, CreateOfficialBindCodeUseCase},
            register_with_invite::RegisterWithInviteUseCase,
            reset_password_with_invite::ResetPasswordWithInviteUseCase,
            update_user_profile::UpdateUserProfileUseCase,
        },
        ports::strategy_shelf_invite_port::StrategyShelfInvitePort,
    },
    config::AppConfig,
    content_security::ContentSecurityPort,
    system_config::ports::system_config_port::SystemConfigPort,
};

pub struct AuthBootstrap {
    pub routes: Router,
    pub auth_repository: Arc<PostgresAuthRepository>,
    pub token_port: Arc<JwtTokenPort>,
    pub get_current_user_use_case: Arc<GetCurrentUserUseCase>,
}

pub fn build_auth(
    pool: PgPool,
    config: &AppConfig,
    system_config_port: Arc<dyn SystemConfigPort>,
    official_account_access_port: Arc<dyn OfficialAccountMatchIdAccessPort>,
    content_security: Arc<dyn ContentSecurityPort>,
) -> AuthBootstrap {
    // Acquisition failures must not consume authentication's business connections.
    let acquisition_pool = sqlx::postgres::PgPoolOptions::new()
        .max_connections(2)
        .acquire_timeout(std::time::Duration::from_millis(100))
        .connect_lazy_with((*pool.connect_options()).clone());
    let acquisition_recorder = crate::auth::application::record_acquisition::RecordAcquisition::new(Arc::new(
        crate::auth::adapters::persistence::postgres_acquisition_repository::PostgresAcquisitionRepository::new(acquisition_pool)
    ));
    let official_bind_repository = Arc::new(PostgresOfficialBindRepository::new(pool.clone()));
    let auth_repository = Arc::new(PostgresAuthRepository::new(pool));
    let password_port = Arc::new(Argon2PasswordPort);
    let token_port = Arc::new(JwtTokenPort::new(config.jwt_secret.clone()));
    let wechat_oauth_port = Arc::new(OfficialWechatOauthPort::new(
        config.wechat_app_id.clone(),
        config.wechat_app_secret.clone(),
    ));
    let mini_wechat_oauth_port = Arc::new(OfficialWechatOauthPort::new(
        config.wechat_mini_app_id.clone(),
        config.wechat_mini_app_secret.clone(),
    ));
    let wechat_crypto_port = Arc::new(
        OfficialWechatCryptoPort::new(
            config.wechat_webhook_token.clone(),
            config.wechat_encoding_aes_key.clone(),
        )
        .expect("invalid wechat webhook config"),
    );
    let current_standard_match_port = Arc::new(HttpCurrentStandardMatchPort::new(
        config.ticket_monitor_base_url.clone(),
    ));
    let register_with_invite_use_case = Arc::new(
        RegisterWithInviteUseCase::new(
            auth_repository.clone(),
            password_port.clone(),
            token_port.clone(),
            Duration::days(30),
        )
        .with_acquisition_recorder(acquisition_recorder.clone()),
    );

    let login_with_password_use_case = Arc::new(LoginWithPasswordUseCase::new(
        auth_repository.clone(),
        password_port,
        token_port.clone(),
        Duration::days(30),
    ));
    let reset_password_with_invite_use_case = Arc::new(ResetPasswordWithInviteUseCase::new(
        auth_repository.clone(),
        Arc::new(Argon2PasswordPort),
    ));
    let complete_wechat_login_use_case = Arc::new(CompleteWechatLoginUseCase::new(
        auth_repository.clone(),
        wechat_oauth_port,
        token_port.clone(),
        Duration::days(30),
        Duration::minutes(10),
    ));
    let complete_mini_wechat_login_use_case = Arc::new(CompleteMiniWechatLoginUseCase::new(
        auth_repository.clone(),
        mini_wechat_oauth_port,
        token_port.clone(),
        Duration::days(30),
        Duration::minutes(10),
    ));
    let bind_wechat_account_use_case = Arc::new(
        BindWechatAccountUseCase::new(
            auth_repository.clone(),
            Arc::new(Argon2PasswordPort),
            token_port.clone(),
            Duration::days(30),
        )
        .with_acquisition_recorder(acquisition_recorder.clone()),
    );

    let bind_mini_wechat_account_use_case = Arc::new(
        BindWechatMiniProgramAccountUseCase::new(
            auth_repository.clone(),
            token_port.clone(),
            Duration::days(30),
        )
        .with_acquisition_recorder(acquisition_recorder.clone()),
    );

    let get_current_user_use_case = Arc::new(GetCurrentUserUseCase::new(
        auth_repository.clone(),
        token_port.clone(),
    ));
    let avatar_storage = Arc::new(MinioOrInlineAvatarStoragePort::new(config.minio.clone()));
    let update_user_profile_use_case = Arc::new(UpdateUserProfileUseCase::new(
        auth_repository.clone(),
        token_port.clone(),
        avatar_storage,
        content_security,
    ));
    let login_as_h5_test_user_use_case = Arc::new(LoginAsH5TestUserUseCase::new(
        auth_repository.clone(),
        token_port.clone(),
        config.h5_test_login_user_ids.clone(),
        Duration::days(30),
    ));
    let logout_use_case = Arc::new(LogoutUseCase::new());
    let create_official_bind_code_use_case = Arc::new(CreateOfficialBindCodeUseCase::new(
        official_bind_repository.clone(),
        token_port.clone(),
        Arc::new(SecureOfficialBindCodeGenerator),
    ));
    let strategy_shelf_invite_port: Arc<dyn StrategyShelfInvitePort> = match (
        config.strategy_shelf_invite_api_url.clone(),
        config.strategy_shelf_invite_issuer_token.clone(),
    ) {
        (Some(api_url), Some(issuer_token)) => Arc::new(HttpStrategyShelfInviteAdapter::new(
            api_url,
            issuer_token,
        )),
        _ => Arc::new(DisabledStrategyShelfInviteAdapter),
    };
    let wechat_webhook_use_case = Arc::new(
        HandleWechatWebhookUseCase::new(
            auth_repository.clone(),
            wechat_crypto_port,
            current_standard_match_port,
            system_config_port,
            official_account_access_port,
        )
        .with_official_bind(Arc::new(CompleteOfficialBindUseCase::new(
            official_bind_repository,
        )))
        .with_strategy_shelf_invite(strategy_shelf_invite_port),
    );
    let auth_web_config = Arc::new(AuthWebConfig {
        wechat_app_id: config.wechat_app_id.clone(),
    });

    AuthBootstrap {
        routes: auth_routes(
            register_with_invite_use_case,
            login_with_password_use_case,
            reset_password_with_invite_use_case,
            complete_wechat_login_use_case,
            bind_wechat_account_use_case,
            complete_mini_wechat_login_use_case,
            bind_mini_wechat_account_use_case,
            get_current_user_use_case.clone(),
            update_user_profile_use_case,
            login_as_h5_test_user_use_case,
            logout_use_case,
            wechat_webhook_use_case,
            auth_web_config,
        )
        .merge(crate::auth::adapters::web::routes::webview_code_routes(
            get_current_user_use_case.clone(),
            Arc::new(crate::auth::application::webview_code::WebviewCodeUseCase::new(
                Arc::new(crate::auth::adapters::persistence::memory_webview_code_store::MemoryWebviewCodeStore::default()),
            )),
        ))
        .merge(official_bind_code_routes(
            create_official_bind_code_use_case,
        )),
        auth_repository,
        token_port,
        get_current_user_use_case,
    }
}
