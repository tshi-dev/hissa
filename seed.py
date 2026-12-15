"""Writes supabase/seed.sql (data + hashed logins) and codes.csv (the codes to hand out). Both are git-ignored: keep them private."""
import csv, json, os, secrets

os.chdir(os.path.dirname(os.path.abspath(__file__)))


def load(n):
    with open(f"data/{n}.json", encoding="utf-8") as f:
        return json.load(f)


def q(v):
    return "'" + (v if isinstance(v, str) else json.dumps(v, ensure_ascii=False)).replace("'", "''") + "'"


private = {"schedule": load("schedule"), "wait": load("wait"), "activity": load("activity"), "plan": load("plan10")}
people = [("raid", "رائد النشاط"), ("principal", "مدير المدرسة")] + [("teacher", n) for n in sorted({r[2] for r in private["schedule"]})]
codes = set()
while len(codes) < len(people):
    codes.add(f"{secrets.randbelow(900000) + 100000}")
rows = [(role, name, code) for (role, name), code in zip(people, codes)]

with open("supabase/seed.sql", "w", encoding="utf-8", newline="\n") as f:
    f.write(f"""begin;
insert into portal_state(id,data) values (1,'{{}}') on conflict (id) do nothing;
insert into portal_private(id,data) values (1,{q(private)}) on conflict (id) do update set data = excluded.data;
insert into portal_private(id,data) values (2,{q(load("state"))}) on conflict (id) do nothing;
update portal_state s set data = portal_view(p.data, false) from portal_private p where s.id = 1 and p.id = 2;
delete from portal_codes;
insert into portal_codes(hash,role,name) values
""" + ",\n".join(f"(extensions.crypt({q(c)}, extensions.gen_salt('bf',6)),{q(r)},{q(n)})" for r, n, c in rows) + ";\ncommit;\n")
with open("codes.csv", "w", encoding="utf-8-sig", newline="") as f:
    csv.writer(f).writerows([("role", "name", "code"), *rows])
print("wrote supabase/seed.sql and codes.csv for", len(rows), "people")
