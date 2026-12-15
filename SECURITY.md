# Security

Please report a security problem privately, using **Report a vulnerability** under this repository's Security tab. Do not open a public issue, and do not test against a school's live portal.

## If you run a portal

- Keep `data/`, `codes.csv` and `supabase/seed.sql` private.
- If a code leaks, give that person a new one. `seed.py` replaces everyone's codes at once.
- Keep the Supabase service key and all function secrets in Supabase. Only the publishable key belongs in `config.json`.
