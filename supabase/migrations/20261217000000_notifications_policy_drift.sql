-- Remove production policy drift that predates the repository's tightened
-- staff-notification policy. Leaving this policy in place would preserve
-- content_manager access after 20261212000000_admin_completion applies.
drop policy if exists notifications_recipient_manage on public.notifications;
