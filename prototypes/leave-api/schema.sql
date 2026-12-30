CREATE TABLE IF NOT EXISTS leave_day (
  employee text NOT NULL,
  day date NOT NULL,
  kind text NOT NULL CHECK (kind IN ('연차','오전 반차','오후 반차','오프')),
  memo text NOT NULL,
  PRIMARY KEY (employee, day)
);
CREATE TABLE IF NOT EXISTS mutation_receipt (
  actor text NOT NULL,
  request_id uuid NOT NULL,
  payload_digest text NOT NULL,
  result jsonb,
  PRIMARY KEY (actor, request_id)
);
CREATE TABLE IF NOT EXISTS leave_event (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor text NOT NULL,
  request_id uuid NOT NULL,
  operation text NOT NULL,
  employee text NOT NULL,
  day date NOT NULL,
  kind text NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  exported_at timestamptz,
  UNIQUE (actor, request_id)
);
CREATE INDEX IF NOT EXISTS leave_event_pending ON leave_event (id) WHERE exported_at IS NULL;
CREATE OR REPLACE FUNCTION commit_leave(
 a text, k uuid, digest text, op text, emp text, dt date, typ text, note text
) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE receipt mutation_receipt%ROWTYPE; row leave_day%ROWTYPE; response_json jsonb;
BEGIN
  INSERT INTO mutation_receipt(actor, request_id, payload_digest) VALUES (a, k, digest) ON CONFLICT DO NOTHING;
  SELECT * INTO receipt FROM mutation_receipt WHERE actor=a AND request_id=k FOR UPDATE;
  IF receipt.payload_digest <> digest THEN RETURN jsonb_build_object('status','key_conflict'); END IF;
  IF receipt.result IS NOT NULL THEN RETURN receipt.result; END IF;
  IF op = 'add' THEN
    INSERT INTO leave_day VALUES (emp, dt, typ, note) ON CONFLICT DO NOTHING RETURNING * INTO row;
    IF NOT FOUND THEN response_json := jsonb_build_object('status','occupied'); END IF;
  ELSE
    DELETE FROM leave_day WHERE employee=emp AND day=dt AND kind=typ RETURNING * INTO row;
    IF NOT FOUND THEN response_json := jsonb_build_object('status','not_found'); END IF;
  END IF;
  IF response_json IS NULL THEN
    INSERT INTO leave_event(actor,request_id,operation,employee,day,kind) VALUES(a,k,op,row.employee,row.day,row.kind);
    response_json := jsonb_build_object('status','saved','operation',op,'employee',row.employee,'day',row.day,'kind',row.kind);
  END IF;
  UPDATE mutation_receipt SET result=response_json WHERE actor=a AND request_id=k;
  RETURN response_json;
END $$;
