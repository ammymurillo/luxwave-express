import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cors = { 'Access-Control-Allow-Origin':'*', 'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods':'POST, OPTIONS', 'Content-Type':'application/json' };
const json = (body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:cors});
const env=(name:string)=>Deno.env.get(name)||'';
const service=createClient(env('SUPABASE_URL'),env('SUPABASE_SERVICE_ROLE_KEY'),{auth:{persistSession:false,autoRefreshToken:false}});
const statuses=['Pendiente de pago','Comprobante recibido','Pagado','Enviado','Entregado','Cancelado'];

async function identify(req:Request){
  const token=(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,'');
  if(!token) return {user:null,profile:null,role:'guest'};
  const {data,error}=await service.auth.getUser(token);
  if(error||!data.user) return {user:null,profile:null,role:'guest'};
  const user=data.user;
  const [{data:profile},{data:roleRow}]=await Promise.all([
    service.from('profiles').select('*').eq('id',user.id).maybeSingle(),
    service.from('user_roles').select('role').eq('user_id',user.id).maybeSingle()
  ]);
  return {user,profile,role:roleRow?.role||'customer',token};
}
function admin(ctx:any){return !!ctx.user&&['admin','staff'].includes(ctx.role);}
function publicProfile(ctx:any){return {id:ctx.user.id,username:ctx.profile?.username||'',email:ctx.user.email||'',name:ctx.profile?.name||'',lastName:ctx.profile?.last_name||'',phone:ctx.profile?.phone||''};}
function mapOrder(o:any,items:any[],config:any,adminView=false){
  const pay=(config?.payment||[]).find((x:any)=>x.id===o.payment_method)||{id:o.payment_method,label:o.payment_method,requiresReceipt:true,instructions:''};
  return {id:o.id,number:o.number,status:o.status,createdAt:o.created_at,updatedAt:o.updated_at,customer:{name:o.customer_name,lastName:o.customer_last_name,phone:o.customer_phone,email:o.customer_email},userEmail:o.customer_email,delivery:{method:o.delivery_method,province:o.province,district:o.district,address:o.address,reference:o.reference},payment:{...pay,method:o.payment_method},items:items.map((i:any)=>({id:i.product_id,name:i.product_name,price:Number(i.unit_price),qty:i.quantity,total:Number(i.line_total)})),subtotal:Number(o.subtotal),tax:Number(o.tax),shipping:Number(o.shipping),shippingTbd:o.shipping_tbd,total:Number(o.total),hasReceipt:!!o.receipt_path,receiptUrl:adminView&&o.receipt_path?o.receipt_path:'',adminNote:adminView?o.admin_note:'',notes:o.notes||'',taxMode:config?.taxMode||'added',taxRate:Number(config?.taxRate)||0};
}
async function getConfig(){const {data,error}=await service.from('site_settings').select('value').eq('key','checkout').single();if(error)throw error;return data.value;}
async function orderWithItems(number:string,adminView=false){
  const {data:o,error}=await service.from('orders').select('*').eq('number',number).single();if(error)throw error;
  const {data:items,error:itemErr}=await service.from('order_items').select('*').eq('order_id',o.id).order('id');if(itemErr)throw itemErr;
  const cfg=await getConfig();
  if(adminView&&o.receipt_path){const {data:signed}=await service.storage.from('receipts').createSignedUrl(o.receipt_path,600);o.receipt_path=signed?.signedUrl||'';}
  return mapOrder(o,items||[],cfg,adminView);
}
function contactMatches(o:any,contact:string){const c=String(contact||'').trim().toLowerCase();if(!c)return false;if(c.includes('@'))return String(o.customer_email||'').toLowerCase()===c;const a=c.replace(/\D/g,''),b=String(o.customer_phone||'').replace(/\D/g,'');return a.length>=7&&(a===b||b.slice(-8)===a.slice(-8));}
function readB64File(receipt:any){
  const raw=String(receipt?.data||'');if(!raw||raw.length*0.75>3145728)throw new Error('VALIDATION:El comprobante supera el límite de 3 MB.');
  const bin=atob(raw);const bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
  const b=(i:number)=>bytes[i]??-1;let mime='';
  if(b(0)===0x25&&b(1)===0x50&&b(2)===0x44&&b(3)===0x46)mime='application/pdf';
  else if(b(0)===0xff&&b(1)===0xd8&&b(2)===0xff)mime='image/jpeg';
  else if(b(0)===0x89&&b(1)===0x50&&b(2)===0x4e&&b(3)===0x47)mime='image/png';
  else if(b(0)===0x52&&b(1)===0x49&&b(2)===0x46&&b(8)===0x57&&b(9)===0x45&&b(10)===0x42&&b(11)===0x50)mime='image/webp';
  if(!mime)throw new Error('VALIDATION:El archivo no parece una imagen o PDF válido.');
  return {bytes,mime};
}
async function attachReceipt(number:string,contact:string,receipt:any,ctx:any){
  const {data:o,error}=await service.from('orders').select('*').eq('number',number).single();if(error||!o)throw new Error('NOT_FOUND:Pedido no encontrado.');
  if(!(admin(ctx)||(ctx.user&&(ctx.user.id===o.user_id||ctx.user.email?.toLowerCase()===o.customer_email?.toLowerCase()))||contactMatches(o,contact)))throw new Error('NOT_FOUND:No encontramos ese pedido con esos datos.');
  if(!['Pendiente de pago','Comprobante recibido'].includes(o.status))throw new Error('STATE:Este pedido ya no admite comprobantes.');
  const {bytes,mime}=readB64File(receipt);const ext=mime==='application/pdf'?'pdf':mime.split('/')[1];const path=`${o.id}/${crypto.randomUUID()}.${ext}`;
  const {error:uploadError}=await service.storage.from('receipts').upload(path,bytes,{contentType:mime,upsert:false});if(uploadError)throw uploadError;
  const {error:updateError}=await service.from('orders').update({receipt_path:path,status:'Comprobante recibido',updated_at:new Date().toISOString()}).eq('id',o.id);if(updateError)throw updateError;
  return {order:await orderWithItems(number,admin(ctx))};
}
async function notifyEmail(to:string,subject:string,text:string){
  const key=env('RESEND_API_KEY'),from=env('FROM_EMAIL');
  if(!key||!from||!to)return;
  const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify({from,to,subject,text})});
  if(!response.ok)console.error('Email provider error',await response.text());
}
async function enforceRate(req:Request,scope:string,limit:number,windowSeconds:number){
  const address=(req.headers.get('cf-connecting-ip')||req.headers.get('x-real-ip')||req.headers.get('x-forwarded-for')||'unknown').split(',')[0].trim();
  const raw=`${scope}:${address}`;const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));
  const bucket=Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,'0')).join('');
  const {data,error}=await service.rpc('consume_api_rate_limit',{p_bucket:bucket,p_limit:limit,p_window_seconds:windowSeconds});
  if(error)throw error;if(data!==true)throw new Error('RATE:Demasiadas solicitudes. Espera un momento e inténtalo de nuevo.');
}
async function dispatch(req:Request){
  const ctx=await identify(req);const body=await req.json().catch(()=>({}));const action=String(body.action||'');const p=body.payload||{};
  if(action==='config')return {ok:true,config:await getConfig()};
  if(action==='whoami'){if(!ctx.user)throw new Error('AUTH:Inicia sesión para continuar.');return {ok:true,role:admin(ctx)?'admin':'customer',profile:publicProfile(ctx)};}
  if(action==='updateProfile'){
    if(!ctx.user)throw new Error('AUTH:Inicia sesión para continuar.');
    const values={name:String(p.name||'').trim().slice(0,60),last_name:String(p.lastName||'').trim().slice(0,60),phone:String(p.phone||'').trim().slice(0,30)};
    if(values.name.length<2||values.last_name.length<2||values.phone.replace(/\D/g,'').length<7)throw new Error('VALIDATION:Revisa nombre, apellido y teléfono.');
    const {error}=await service.from('profiles').update(values).eq('id',ctx.user.id);if(error)throw error;
    const {data:profile}=await service.from('profiles').select('*').eq('id',ctx.user.id).single();return {ok:true,profile:{...publicProfile({...ctx,profile}),...{name:profile.name,lastName:profile.last_name,phone:profile.phone}}};
  }
  if(action==='createOrder'){
    await enforceRate(req,'create-order',8,3600);
    if(p.hp)throw new Error('SPAM:Solicitud rechazada.');
    const {data,error}=await service.rpc('checkout_create_order',{p_customer:p.customer||{},p_delivery:p.delivery||{},p_payment_method:p.payment?.method||'',p_items:p.items||[],p_notes:p.notes||'',p_expected_total:p.expectedTotal??null,p_user_id:ctx.user?.id||null});
    if(error){const m=error.message||'No se pudo crear el pedido';const code=['STOCK','PRICE_CHANGED','VALIDATION','CONFIG'].find(x=>m.includes(x))||'SERVER';throw new Error(`${code}:${m.replace(/^\w+:/,'')}`);}
    let order=data;
    if(p.receipt){try{const r=await attachReceipt(order.number,order.customer.phone,p.receipt,ctx);order=r.order;}catch(e){console.error('No se pudo adjuntar comprobante al nuevo pedido',e);}}
    const owner=env('OWNER_EMAIL');
    if(owner)await notifyEmail(owner,`Nuevo pedido ${order.number}`,`Pedido ${order.number} por ${order.total}. Revisa el panel.`).catch(console.error);
    if(order.customer.email)await notifyEmail(order.customer.email,`Recibimos tu pedido ${order.number}`,`Gracias por comprar en Luxwave Express. Total: ${order.total}.`).catch(console.error);
    return {ok:true,order};
  }
    if(action==='attachReceipt'){
    await enforceRate(req,'receipt-upload',8,3600);
    const result=await attachReceipt(String(p.number||''),String(p.contact||''),p.receipt,ctx);
    const owner=env('OWNER_EMAIL');if(owner)await notifyEmail(owner,`Comprobante recibido ${p.number}`,`Se recibió un comprobante para el pedido ${p.number}.`).catch(console.error);
    return {ok:true,...result};
  }
  if(action==='trackOrder'){
    await enforceRate(req,'track-order',60,600);
    const {data:o,error}=await service.from('orders').select('number,user_id,customer_email,customer_phone').eq('number',String(p.number||'').toUpperCase()).maybeSingle();
    if(error||!o||!(admin(ctx)||(ctx.user&&(o.user_id===ctx.user.id||ctx.user.email?.toLowerCase()===o.customer_email?.toLowerCase()))||contactMatches(o,p.contact)))throw new Error('NOT_FOUND:No encontramos ese pedido con esos datos.');
    return {ok:true,order:await orderWithItems(o.number,admin(ctx))};
  }
  if(action==='myOrders'){
    if(!ctx.user)throw new Error('AUTH:Inicia sesión.');
    const {data:orders,error}=await service.from('orders').select('number').or(`user_id.eq.${ctx.user.id},customer_email.eq.${ctx.user.email}`).order('created_at',{ascending:false}).limit(100);if(error)throw error;
    return {ok:true,orders:await Promise.all((orders||[]).map((o:any)=>orderWithItems(o.number,false)))};
  }
  if(action==='listOrders'){
    if(!admin(ctx))throw new Error('AUTH:Se requiere acceso de administrador.');
    let query=service.from('orders').select('number').order('created_at',{ascending:false}).limit(Math.min(Number(p.limit)||300,1000));if(p.status)query=query.eq('status',p.status);
    const {data,error}=await query;if(error)throw error;return {ok:true,orders:await Promise.all((data||[]).map((o:any)=>orderWithItems(o.number,true)))};
  }
  if(action==='updateOrder'){
    if(!admin(ctx))throw new Error('AUTH:Se requiere acceso de administrador.');if(!statuses.includes(p.status))throw new Error('VALIDATION:Estado no válido.');
    const {error}=await service.rpc('admin_update_order',{p_number:p.number,p_status:p.status,p_admin_note:p.adminNote||''});if(error)throw error;
    return {ok:true,order:await orderWithItems(p.number,true)};
  }
  if(action==='listUsers'){
    if(!admin(ctx))throw new Error('AUTH:Se requiere acceso de administrador.');
    const {data:profiles,error}=await service.from('profiles').select('*').order('created_at',{ascending:false}).limit(1000);if(error)throw error;
    return {ok:true,users:(profiles||[]).map((u:any)=>({username:u.username||'',email:u.email||'',name:u.name,lastName:u.last_name,phone:u.phone,createdAt:u.created_at}))};
  }
  if(action==='revokeSessions'){
    if(!admin(ctx))throw new Error('AUTH:Se requiere acceso de administrador.');
    const {error}=await service.auth.admin.signOut(ctx.token,'global');if(error)throw error;return {ok:true};
  }
  throw new Error('UNKNOWN:Acción desconocida.');
}
Deno.serve(async (req:Request)=>{
  if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
  try{return json(await dispatch(req));}
  catch(e){const raw=String(e?.message||e);const ix=raw.indexOf(':');const code=ix>0?raw.slice(0,ix):'SERVER';const message=ix>0?raw.slice(ix+1):raw;const status=code==='AUTH'?401:code==='NOT_FOUND'?404:code==='RATE'?429:400;return json({ok:false,code,message},status);}
});







