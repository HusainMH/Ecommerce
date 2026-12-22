-- Abandoned checkouts: every hour, call the expire-payments edge function.
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

SELECT cron.schedule(
  'expire-abandoned-payments',
  '0 * * * *',
  $$
  SELECT net.http_post(
    url := 'https://eyuswmohvunxwznfrttv.supabase.co/functions/v1/expire-payments',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb
  );
  $$
);
