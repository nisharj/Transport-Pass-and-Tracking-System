# Supabase setup
Create a free project at https://supabase.com/dashboard. Choose a nearby available region and save the database password privately.
In SQL Editor run database/migrations/001_profiles.sql once on a fresh project. Do not run it again if successful.
Enable email/password authentication and keep email confirmation enabled. Set the development Site URL to http://localhost:5173 and allow that exact redirect URL.
Record the project URL and publishable key locally. Never commit the database password, secret key or service-role key.
All signups default to PASSENGER. Only a trusted database administrator can assign DRIVER or ADMIN for now. Use the SQL editor after verifying the intended user's UUID in Authentication > Users:
```sql
update public.profiles set role = 'ADMIN' where id = 'REPLACE_WITH_VERIFIED_UUID';
```
Do not use user-editable metadata for authorization. Backend JWT validation and database role lookup are the next step; this migration alone does not implement login.
Verify RLS is enabled and that authenticated users have SELECT only. No production deployment yet.
