create extension if not exists pg_cron;
create extension if not exists pg_net;

create schema if not exists private;

create table if not exists private.outbound_webhook_scheduler_auth (
  id              boolean primary key default true check (id),
  dispatch_secret text not null,
  updated_at      timestamptz not null default now()
);

revoke all on private.outbound_webhook_scheduler_auth from public, anon, authenticated;

select cron.schedule(
  'dispatch-outbound-webhooks',
  '* * * * *',
  $job$
    select net.http_post(
      url := 'https://pjdxynnznnvszaeqhiiw.supabase.co/functions/v1/dispatch-outbound-webhooks',
      headers := jsonb_build_object(
        'content-type', 'application/json',
        'x-dispatch-secret', (
          select dispatch_secret
            from private.outbound_webhook_scheduler_auth
           where id
           limit 1
        )
      ),
      body := '{"limit": 10}'::jsonb,
      timeout_milliseconds := 10000
    ) as request_id
    where exists (
      select 1
        from private.outbound_webhook_scheduler_auth
       where id
         and btrim(dispatch_secret) <> ''
    );
  $job$
);
