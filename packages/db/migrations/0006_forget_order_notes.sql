-- Also clears what orders say about the guest, and tells the restaurant's screens about tables that
-- become free. A bill that is still open keeps its notes for the kitchen until the hourly cleanup.
CREATE OR REPLACE FUNCTION forget_guest() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
  AS $$
  BEGIN
    INSERT INTO public.outbox (restaurant_id, type)
    SELECT DISTINCT restaurant_id, 'tables.changed'
    FROM public.reservations
    WHERE user_id = OLD.id AND status = 'confirmed' AND ends_at > now();

    UPDATE public.ticket_items
    SET note = '', has_allergy = false, updated_at = now()
    FROM public.tickets, public.tabs, public.reservations
    WHERE tickets.id = ticket_items.ticket_id
      AND tabs.id = tickets.tab_id
      AND tabs.status = 'closed'
      AND reservations.id = tabs.reservation_id
      AND reservations.user_id = OLD.id
      AND (ticket_items.note <> '' OR ticket_items.has_allergy);

    UPDATE public.reservations
    SET guest_name = NULL, guest_email = NULL, guest_phone = NULL, note = NULL,
      status = CASE
        WHEN status = 'held' OR (status = 'confirmed' AND starts_at > now()) THEN 'cancelled'
        ELSE status
      END,
      hold_expires_at = NULL,
      updated_at = now()
    WHERE user_id = OLD.id;
    RETURN OLD;
  END
  $$;
