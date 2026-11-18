GRANT UPDATE (status, priority) ON public.reports TO authenticated;
GRANT INSERT ON public.report_events TO authenticated;

CREATE POLICY "Admins update reports" ON public.reports FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins add report events" ON public.report_events FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.admin_update_status(_report_id uuid, _status text, _note text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  IF _status NOT IN ('submitted','under_review','verified','in_progress','resolved','rejected') THEN
    RAISE EXCEPTION 'invalid status';
  END IF;
  UPDATE public.reports SET status = _status WHERE id = _report_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'report not found'; END IF;
  INSERT INTO public.report_events (report_id, status, note) VALUES (_report_id, _status, left(_note, 300));
END; $$;

CREATE OR REPLACE FUNCTION public.admin_set_priority(_report_id uuid, _priority text)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  IF _priority NOT IN ('unset','low','medium','high','critical') THEN RAISE EXCEPTION 'invalid priority'; END IF;
  UPDATE public.reports SET priority = _priority WHERE id = _report_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'report not found'; END IF;
END; $$;