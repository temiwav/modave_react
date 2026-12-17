create table if not exists public.outbound_webhook_dispatcher_auth (
  id              boolean primary key default true check (id),
  dispatch_secret text not null,
  updated_at      timestamptz not null default now()
);

alter table public.outbound_webhook_dispatcher_auth enable row level security;

revoke all on table public.outbound_webhook_dispatcher_auth
  from public, anon, authenticated;
grant select on table public.outbound_webhook_dispatcher_auth to service_role;

insert into public.outbound_webhook_dispatcher_auth (id, dispatch_secret)
values (true, md5(gen_random_uuid()::text || gen_random_uuid()::text || clock_timestamp()::text))
on conflict (id) do nothing;

select cron.unschedule('dispatch-outbound-webhooks');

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
            from public.outbound_webhook_dispatcher_auth
           where id
           limit 1
        )
      ),
      body := '{"limit": 10}'::jsonb,
      timeout_milliseconds := 10000
    ) as request_id
    where exists (
      select 1
        from public.outbound_webhook_dispatcher_auth
       where id
         and btrim(dispatch_secret) <> ''
    );
  $job$
);
