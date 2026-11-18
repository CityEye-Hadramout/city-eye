-- ===== reports: safe, additive changes =====
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;

ALTER TABLE public.reports
  ADD CONSTRAINT reports_category_check CHECK (category IN ('road_damage','water_leak','garbage','streetlight','flooding','traffic_sign')),
  ADD CONSTRAINT reports_status_check CHECK (status IN ('submitted','under_review','verified','in_progress','resolved','rejected')),
  ADD CONSTRAINT reports_priority_check CHECK (priority IN ('unset','low','medium','high','critical')),
  ADD CONSTRAINT reports_lat_check CHECK (lat BETWEEN -90 AND 90),
  ADD CONSTRAINT reports_lng_check CHECK (lng BETWEEN -180 AND 180),
  ADD CONSTRAINT reports_description_len CHECK (char_length(description) BETWEEN 10 AND 1000);

CREATE INDEX IF NOT EXISTS reports_created_at_idx ON public.reports (created_at DESC);
CREATE INDEX IF NOT EXISTS reports_status_idx ON public.reports (status);
CREATE INDEX IF NOT EXISTS report_events_report_idx ON public.report_events (report_id, at);

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

DROP TRIGGER IF EXISTS reports_set_updated_at ON public.reports;
CREATE TRIGGER reports_set_updated_at BEFORE UPDATE ON public.reports
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ===== role check =====
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, text) TO authenticated, service_role;

-- ===== agent_runs =====
CREATE TABLE public.agent_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid REFERENCES public.reports(id) ON DELETE CASCADE,
  pipeline_id uuid,
  agent text NOT NULL CHECK (agent IN ('vision','verification','decision','monitoring')),
  state text NOT NULL CHECK (state IN ('running','completed','failed','skipped')),
  trigger text NOT NULL DEFAULT 'auto' CHECK (trigger IN ('auto','admin','schedule')),
  model text,
  input jsonb,
  output jsonb,
  error text,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.agent_runs TO authenticated;
GRANT ALL ON public.agent_runs TO service_role;
ALTER TABLE public.agent_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read agent runs" ON public.agent_runs FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE INDEX agent_runs_report_idx ON public.agent_runs (report_id, started_at DESC);
CREATE INDEX agent_runs_agent_idx ON public.agent_runs (agent, started_at DESC);

-- ===== grants + policies on existing tables =====
GRANT SELECT, DELETE ON public.reports TO authenticated;
GRANT ALL ON public.reports TO service_role;
GRANT SELECT ON public.report_events TO authenticated;
GRANT ALL ON public.report_events TO service_role;
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins read reports" ON public.reports FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete reports" ON public.reports FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins read report events" ON public.report_events FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Users read own role" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- ===== admin-only RPCs (status + priority); never touch AI results =====
CREATE OR REPLACE FUNCTION public.admin_update_status(_report_id uuid, _status text, _note text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  IF _status NOT IN ('submitted','under_review','verified','in_progress','resolved','rejected') THEN
    RAISE EXCEPTION 'invalid status';
  END IF;
  UPDATE public.reports SET status = _status WHERE id = _report_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'report not found'; END IF;
  INSERT INTO public.report_events (report_id, status, note) VALUES (_report_id, _status, left(_note, 300));
END; $$;
REVOKE EXECUTE ON FUNCTION public.admin_update_status(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_status(uuid, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_set_priority(_report_id uuid, _priority text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  IF _priority NOT IN ('unset','low','medium','high','critical') THEN RAISE EXCEPTION 'invalid priority'; END IF;
  UPDATE public.reports SET priority = _priority WHERE id = _report_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'report not found'; END IF;
END; $$;
REVOKE EXECUTE ON FUNCTION public.admin_set_priority(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_priority(uuid, text) TO authenticated;

-- ===== storage: report photos readable by admins only; uploads go through the server =====
CREATE POLICY "Admins read report images" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'report-images' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete report images" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'report-images' AND public.has_role(auth.uid(), 'admin'));

-- ===== clearly-flagged demo rows (no AI results) =====
INSERT INTO public.reports (code, category, description, lat, lng, address, status, priority, is_demo, ai, created_at) VALUES
 ('CE-DEMA2K','road_damage','حفرة كبيرة في منتصف الطريق تسبب خطرًا على السيارات.',14.5392,49.1268,'المكلا القديمة - الشارع العام','in_progress','high',true,'{"state":"skipped","reason":"demo"}', now() - interval '6 days'),
 ('CE-DEMB3L','water_leak','تسرب مستمر للمياه من أنبوب بجانب الرصيف منذ يومين.',14.5352,49.1352,'الشرج - قرب الكورنيش','verified','medium',true,'{"state":"skipped","reason":"demo"}', now() - interval '3 days'),
 ('CE-DEMC4M','garbage','تراكم النفايات حول الحاوية وانتشار الروائح.',14.5478,49.1430,'الديس','under_review','medium',true,'{"state":"skipped","reason":"demo"}', now() - interval '2 days'),
 ('CE-DEMD5N','streetlight','ثلاثة أعمدة إنارة مطفأة على امتداد الشارع.',14.5226,49.0978,'فوّه - الكورنيش','submitted','unset',true,'{"state":"skipped","reason":"demo"}', now() - interval '1 day'),
 ('CE-DEME6P','flooding','تجمع مياه الأمطار وانسداد فتحة التصريف.',14.5502,49.1560,'خلف','resolved','critical',true,'{"state":"skipped","reason":"demo"}', now() - interval '12 days'),
 ('CE-DEMF7Q','traffic_sign','لوحة أولوية المرور مكسورة وملقاة على الأرض.',14.5300,49.1150,'شارع الستين - التقاطع','submitted','low',true,'{"state":"skipped","reason":"demo"}', now())
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.report_events (report_id, status, note, at)
SELECT id, 'submitted', 'بلاغ تجريبي', created_at FROM public.reports WHERE is_demo
  AND NOT EXISTS (SELECT 1 FROM public.report_events e WHERE e.report_id = reports.id);