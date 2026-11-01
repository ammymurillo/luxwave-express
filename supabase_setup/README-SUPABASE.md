# Supabase setup and deployment

This is a **new empty store**. Nothing is imported from Google Sheets. `schema.sql` creates the Postgres tables, row-level security, storage buckets, checkout transaction, cancellation inventory restore, and public request rate limits. The first `site_settings.checkout` row contains only example store settings.

## 1. Create the Supabase project

1. Create a project and save the database password in a password manager.
2. In **SQL Editor → New query**, run the complete `supabase_setup/schema.sql` once in that empty project.
3. In **Authentication → URL Configuration**, set the production Site URL and allow the exact redirect URLs for `/pages/acceso.html` and `/pages/restablecer.html` on both the Netlify preview and production domains.
4. In **Authentication → Providers → Email**, enable email confirmations and recovery, and configure SMTP so confirmation/reset mail reaches users. Set the minimum password length to 12. Enable leaked-password protection if available. Require MFA for admin accounts where possible.
5. In **Table Editor → site_settings**, review ITBMS, delivery fee, payment methods and instructions before accepting orders.

## 2. Deploy the protected Edge Function

Install the Supabase CLI and run these commands from this project folder:

```sh
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase secrets set SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY
npx supabase functions deploy luxwave-api --no-verify-jwt
```

The Edge Function validates user JWTs itself, supports guest checkout and order tracking, and checks admin roles before admin actions. It uses the service key only server-side to perform privileged work. **Never put the service-role/secret key in `js/supabase-config.js`, HTML, Netlify frontend environment variables, or source control.**

Optional order and receipt email notifications use Resend. Verify a sender domain with your email provider, then set `RESEND_API_KEY`, `FROM_EMAIL` (verified sender), and `OWNER_EMAIL` as Supabase Function secrets. Without those secrets, orders still work but automatic emails are skipped.

## 3. Set the public frontend configuration

Edit `js/supabase-config.js` with the Supabase **Project URL** and **publishable key** (older projects call it the `anon` key). These are public client values; row-level security protects data. Do not use a service-role/secret key here.

## 4. Create the first admin

1. Deploy the site to a private/preview URL or run it locally over HTTP.
2. Register the owner's account from `pages/registro.html`, then confirm the email.
3. In **Authentication → Users**, copy that user's UUID.
4. In SQL Editor assign the role:

```sql
insert into public.user_roles(user_id, role)
values ('OWNER-USER-UUID', 'admin');
```

5. Sign out and sign in again. The panel's admin-only operations verify the role server-side. To add staff, create their account and assign `staff`; this starter currently gives `staff` the same panel capabilities as admin, so only assign it to trusted staff.

## 5. Publish to Netlify

This site has no build step. In Netlify use an empty build command and set the publish directory to the website root. `netlify.toml` contains this setting. Before the production upload, use the real public URL:

```sh
python tools/apply-head.py --site-url https://YOUR-SITE.netlify.app/
```

That updates canonical/SEO URLs, sitemap and content-security policy. Add the same production URL and Supabase redirect URLs in Auth settings. Netlify preview URLs must also be in the allow-list if you plan to test login there.

## What the new website stores

- `products`: starts empty; add products from the admin panel. Public users can only read it.
- Supabase Auth and `profiles`: sign-up, email confirmation, password reset, profile details; password hashes are maintained by Supabase Auth.
- `orders` and `order_items`: guest or account checkout; SQL recalculates totals and reserves stock atomically. Cancelled orders restore stock once.
- `receipts` private Storage bucket: only the Edge Function stores files and returns short-lived signed links to admins.
- `product-images` public bucket: public storefront reads; only admins upload/delete.
- `user_roles`: role assignment is manual in the Supabase console/SQL; public sign-up cannot grant itself admin.

## Before deployment

The frontend is switched to Supabase and contains no Google Sheets/Apps Script API calls. Before deployment you must insert the actual project URL/key, run the SQL, deploy the function, create the first admin, set the real Netlify URL and review store settings. Email delivery is optional and requires provider secrets. Payment is still manual Yappy/transfer/cash; card processing needs a separate gateway.

