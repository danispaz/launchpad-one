insert into public.app_settings (key, value)
values ('ai_policy', '{"authorized":false,"provider":"none","levels":{"0":true,"1":false,"2":false},"testWithDemo":true,"products":{},"dailyLimit":50,"monthlyCostLimitUsd":20}'::jsonb)
on conflict (key) do nothing;