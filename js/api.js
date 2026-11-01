// LUXWAVE EXPRESS · Supabase API adapter
const LuxApi = {
  fallbackConfig: {
    offline:true,currency:'USD',taxRate:.07,taxMode:'added',shipping:{homeFee:null,freeOver:null},
    delivery:[{id:'retiro',label:'Retiro / punto de encuentro (lo coordinamos por WhatsApp)',requiresAddress:false},{id:'domicilio',label:'Envío a domicilio',requiresAddress:true}],
    payment:[{id:'yappy',label:'Yappy',requiresReceipt:true,instructions:''},{id:'transferencia',label:'Transferencia bancaria / ACH',requiresReceipt:true,instructions:''},{id:'efectivo',label:'Efectivo (al retirar o contra entrega)',requiresReceipt:false,instructions:''}]
  },
  async invoke(client,action,payload={},timeout=25000){
    const {data:current}=await client.auth.getSession();
    const publicKey=window.LUXWAVE_SUPABASE.publishableKey;
    const token=current.session?.access_token||publicKey;
    const controller=new AbortController(); const timer=setTimeout(()=>controller.abort(),timeout);
    try {
      const response=await fetch(`${window.LUXWAVE_SUPABASE.url}/functions/v1/luxwave-api`,{method:'POST',headers:{'Content-Type':'application/json',apikey:publicKey,Authorization:`Bearer ${token}`},body:JSON.stringify({action,payload}),signal:controller.signal});
      return await response.json();
    } finally { clearTimeout(timer); }
  },
  async call(action,payload={},opts={}){
    try {
      const client=await LuxSupabase.client();
      if(action==='register'){
        const {data,error}=await client.auth.signUp({email:payload.email,password:payload.password,options:{data:{username:payload.username,name:payload.name,lastName:payload.lastName,phone:payload.phone},emailRedirectTo:new URL('acceso.html',location.href).href}});
        if(error)return {ok:false,code:'AUTH',message:error.message};
        if(!data.session)return {ok:false,code:'EMAIL_CONFIRM',message:'Revisa tu correo para confirmar la cuenta y luego inicia sesión.'};
        return await this._sessionResult(client,data.session);
      }
      if(action==='login'){
        const {data,error}=await client.auth.signInWithPassword({email:payload.identifier,password:payload.password});
        if(error)return {ok:false,code:'INVALID',message:'Correo o contraseña incorrectos.'};
        return await this._sessionResult(client,data.session);
      }
      if(action==='logout'){await client.auth.signOut({scope:'local'});LuxCommerce.logout(false);return {ok:true};}
      return await this.invoke(client,action,payload,opts.timeout||25000);
    } catch(error) {
      const timeout=error?.name==='AbortError';
      return {ok:false,code:timeout?'TIMEOUT':'NETWORK',message:timeout?'Supabase tardó demasiado en responder.':(error.message||'No pudimos conectar con Supabase.')};
    }
  },
  async _sessionResult(client,session){
    const profileData=await this.invoke(client,'whoami',{},25000);
    if(!profileData?.ok)return {ok:false,code:'PROFILE',message:'La cuenta inició sesión, pero no se pudo cargar el perfil. Intenta de nuevo.'};
    const res={ok:true,role:profileData.role,token:session.access_token,profile:profileData.profile};
    LuxCommerce.setSession({role:res.role,token:res.token,profile:res.profile,email:res.profile.email,isAdmin:res.role==='admin'});
    return res;
  },
  async config(){
    try{const cached=JSON.parse(sessionStorage.getItem('lux_cfg')||'null');if(cached&&Date.now()-cached.t<600000)return cached.cfg;}catch(_){}
    const res=await this.call('config',{}, {anonymous:true});const cfg=res.ok?res.config:{...this.fallbackConfig,offline:true};
    try{sessionStorage.setItem('lux_cfg',JSON.stringify({t:Date.now(),cfg}));}catch(_){} return cfg;
  },
  round2(n){return Math.round((Number(n)+Number.EPSILON)*100)/100;},
  totals(cfg,items,deliveryId){
    const subtotal=this.round2(items.reduce((n,i)=>n+i.price*i.qty,0)),rate=Number(cfg.taxRate)||0;
    const tax=cfg.taxMode==='included'?this.round2(subtotal-subtotal/(1+rate)):this.round2(subtotal*rate);
    let shipping=0,shippingTbd=false;
    if(deliveryId==='domicilio'){const fee=cfg.shipping.homeFee,free=cfg.shipping.freeOver!=null&&subtotal>=cfg.shipping.freeOver;if(fee==null)shippingTbd=true;else if(!free)shipping=Number(fee);}
    return {subtotal,tax,shipping:this.round2(shipping),shippingTbd,total:this.round2(subtotal+(cfg.taxMode==='included'?0:tax)+shipping)};
  }
};
LuxApi.fileToReceipt=function(file){return new Promise((resolve,reject)=>{
  if(!file)return resolve(null);const pdf=file.type==='application/pdf',img=/^image\/(jpeg|png|webp)$/.test(file.type);
  if(!pdf&&!img)return reject(new Error('Sube una imagen (JPG, PNG, WebP) o un PDF.'));
  if(pdf){if(file.size>2*1024*1024)return reject(new Error('El PDF pesa más de 2 MB.'));const fr=new FileReader();fr.onload=()=>resolve({name:file.name,mime:'application/pdf',data:String(fr.result).split(',')[1]});fr.onerror=()=>reject(new Error('No se pudo leer el archivo.'));return fr.readAsDataURL(file);}
  const image=new Image(),url=URL.createObjectURL(file);image.onload=()=>{const max=1280,k=Math.min(1,max/Math.max(image.width,image.height)),canvas=document.createElement('canvas');canvas.width=Math.round(image.width*k);canvas.height=Math.round(image.height*k);const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);URL.revokeObjectURL(url);resolve({name:file.name,mime:'image/jpeg',data:canvas.toDataURL('image/jpeg',.82).split(',')[1]});};image.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('No se pudo leer la imagen.'));};image.src=url;
});};


