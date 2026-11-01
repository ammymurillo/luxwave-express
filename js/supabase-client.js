// Supabase client shared by the static site.
window.LuxSupabase = (() => {
  const cfg = window.LUXWAVE_SUPABASE || {};
  const configured = /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(cfg.url || '') &&
    !!cfg.publishableKey && !String(cfg.publishableKey).includes('TU_');
  let clientPromise;
  function client() {
    if (!configured) return Promise.reject(new Error('Falta configurar la URL y publishable key de Supabase en js/supabase-config.js.'));
    if (!clientPromise) clientPromise = import('https://esm.sh/@supabase/supabase-js@2').then(({ createClient }) => createClient(cfg.url, cfg.publishableKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    }));
    return clientPromise;
  }
  return { configured, client };
})();

