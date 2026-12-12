-- 微信公众号由「何止编程」更名为「最灵活的胖纸」，同步更新系统配置中的公众号回复模板
UPDATE f_i_system_configs
SET
    config_value = REPLACE(config_value, '何止编程', '最灵活的胖纸'),
    updated_at = NOW()
WHERE config_key IN ('wechat_invite_reply_template', 'wechat_ai_reply_template')
  AND config_value LIKE '%何止编程%';
