(async function(){
  const form=document.getElementById('resetForm'), error=document.getElementById('formError');
  form.addEventListener('submit',async e=>{
    e.preventDefault();error.hidden=true;
    const password=document.getElementById('newPassword').value,confirm=document.getElementById('confirmPassword').value;
    if(password.length<12){error.textContent='La contraseña debe tener al menos 12 caracteres.';error.hidden=false;return;}
    if(password!==confirm){error.textContent='Las contraseñas no coinciden.';error.hidden=false;return;}
    const button=form.querySelector('button');button.disabled=true;button.textContent='Guardando…';
    try{
      const client=await LuxSupabase.client();const {data}=await client.auth.getSession();
      if(!data.session)throw new Error('El enlace venció o ya se usó. Solicita otro desde el acceso.');
      const {error:updateError}=await client.auth.updateUser({password});if(updateError)throw updateError;
      await client.auth.signOut({scope:'local'});error.textContent='Contraseña actualizada. Ya puedes iniciar sesión.';error.hidden=false;button.textContent='Listo';
      setTimeout(()=>location.href='acceso.html',1800);
    }catch(ex){error.textContent=ex.message||'No se pudo cambiar la contraseña.';error.hidden=false;button.disabled=false;button.textContent='Guardar contraseña';}
  });
})();

