alter table public.outbound_webhook_events
  alter column next_attempt_at drop not null;
