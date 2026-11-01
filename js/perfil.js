// ═══════════════════════════════════════════════════════════
// LUXWAVE EXPRESS · Mi perfil (guardado en el servidor)
// ═══════════════════════════════════════════════════════════
const C = LuxCommerce;

(function initProfile() {
  if (!C.session()) { location.href = 'acceso.html?next=perfil.html'; return; }
  if (C.isAdmin()) { location.href = 'admin.html'; return; }   // el admin no tiene ficha de cliente

  const user = C.currentUser();
  if (!user) { C.logout(); location.href = 'acceso.html?next=perfil.html'; return; }
  ['name', 'lastName', 'email', 'phone'].forEach(k => { document.getElementById(k).value = user[k] || ''; });

  const err = document.getElementById('formError');
  document.getElementById('profileForm').addEventListener('submit', async e => {
    e.preventDefault();
    err.hidden = true;
    const btn = e.target.querySelector('button.btn-primary');
    btn.disabled = true;
    const res = await LuxApi.call('updateProfile', {
      name: document.getElementById('name').value.trim(),
      lastName: document.getElementById('lastName').value.trim(),
      phone: document.getElementById('phone').value.trim()
    });
    btn.disabled = false;
    if (res.ok) {
      const s = C.session();
      s.profile = res.profile;
      C.setSession(s);
      showToast('Perfil actualizado');
    } else if (res.sessionExpired) {
      location.href = 'acceso.html?next=perfil.html';
    } else {
      err.textContent = res.message || 'No se pudo guardar.';
      err.hidden = false;
    }
  });

  document.getElementById('logout').onclick = () => {
    C.logout();
    location.href = 'acceso.html';
  };
})();

