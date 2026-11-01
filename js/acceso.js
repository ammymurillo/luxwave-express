// ═══════════════════════════════════════════════════════════
// LUXWAVE EXPRESS · Inicio de sesión y registro (conectado al backend)
// Las contraseñas nunca se guardan en el navegador; el servidor
// las guarda cifradas y devuelve un token de sesión firmado.
// ═══════════════════════════════════════════════════════════
const C = LuxCommerce;

// Solo se permite volver a páginas internas (evita redirecciones a otros sitios)
function nextUrl() {
  const n = new URLSearchParams(location.search).get('next') || 'perfil.html';
  return /^[a-z0-9_-]+\.html(\?[^#\s]*)?$/i.test(n) ? n : 'perfil.html';
}

function showError(msg) {
  const el = document.getElementById('formError');
  if (!el) return;
  el.textContent = msg || '';
  el.hidden = !msg;
}

function setBusy(form, busy, label) {
  const btn = form.querySelector('button');
  if (!btn.dataset.label) btn.dataset.label = btn.textContent;
  btn.disabled = busy;
  btn.textContent = busy ? label : btn.dataset.label;
}

function startSession(res) {
  C.setSession({
    role: res.role,
    token: res.token,
    profile: res.profile,
    email: res.profile.email,
    isAdmin: res.role === 'admin'
  });
  location.href = res.role === 'admin' ? 'admin.html' : nextUrl();
}

const loginForm = document.getElementById('loginForm');
if (loginForm) {
  loginForm.addEventListener('submit', async e => {
    e.preventDefault();
    showError('');
    setBusy(loginForm, true, 'Ingresando…');
    const res = await LuxApi.call('login', {
      identifier: document.getElementById('loginUser').value.trim(),
      password: document.getElementById('loginPass').value
    }, { anonymous: true });
    if (res.ok) return startSession(res);
    setBusy(loginForm, false);
    showError(res.message || 'No se pudo iniciar sesión.');
  });
}

const registerForm = document.getElementById('registerForm');
if (registerForm) {
  registerForm.addEventListener('submit', async e => {
    e.preventDefault();
    showError('');
    const val = id => document.getElementById(id).value.trim();
    setBusy(registerForm, true, 'Creando cuenta…');
    const res = await LuxApi.call('register', {
      name: val('name'),
      lastName: val('lastName'),
      username: val('username'),
      email: val('email'),
      phone: val('phone'),
      password: document.getElementById('password').value
    }, { anonymous: true });
    if (res.ok) return startSession(res);
    setBusy(registerForm, false);
    showError(res.message || 'No se pudo crear la cuenta.');
    if (res.field) { const f = document.getElementById(res.field); if (f) f.focus(); }
  });
}


const forgotPassword = document.getElementById('forgotPassword');
if (forgotPassword) forgotPassword.addEventListener('click', async e => {
  e.preventDefault(); showError('');
  const email=document.getElementById('loginUser').value.trim();
  if(!email||!email.includes('@')){showError('Escribe primero tu correo en el campo de acceso.');return;}
  try{
    const client=await LuxSupabase.client();
    const redirectTo=new URL('restablecer.html',location.href).href;
    const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo});
    if(error)throw error;
    showError('Si existe una cuenta para ese correo, recibirás instrucciones para cambiar la contraseña.');
    document.getElementById('formError').hidden=false;
  }catch(error){showError(error.message||'No se pudo solicitar el cambio de contraseña.');}
});
