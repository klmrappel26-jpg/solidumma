'use strict';
// Minimal client for Supabase Auth + PostgREST RPC. No third-party JS or offline financial cache.
const Cloud=(()=>{
  const cfg=window.SOLID_CONFIG||{}, root=String(cfg.url||'').replace(/\/$/,'');
  const key=String(cfg.key||''), slot='solidumma-session:'+root;
  let session=null, inflight=null, recovery=false;
  const home=()=>new URL('./',location.href).href;
  function configured(){if(!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(root)||!/^(sb_publishable_|eyJ)/.test(key))throw Error('Configuration requise : renseignez config.js avec l’URL Supabase et la clé publique.');
    if(key.startsWith('eyJ')){try{const p=key.split('.')[1];const obj=JSON.parse(atob(p.replace(/-/g,'+').replace(/_/g,'/')));if(obj.role!=='anon')throw Error();}catch{throw Error('Utilisez uniquement la clé anon publique.');}}
  }
  function save(v){session=v?.access_token?{access_token:v.access_token,refresh_token:v.refresh_token,recovery:recovery,expires_at:v.expires_at||Math.floor(Date.now()/1000)+(Number(v.expires_in)||3600)}:null;try{if(session)sessionStorage.setItem(slot,JSON.stringify(session));else sessionStorage.removeItem(slot);}catch{} }
  function restore(){try{session=JSON.parse(sessionStorage.getItem(slot)||'null');}catch{session=null;}recovery=!!session?.recovery;}
  async function req(path,body,token,method='POST'){
    configured(); const headers={apikey:key,'Content-Type':'application/json'};if(token)headers.Authorization='Bearer '+token;
    const r=await fetch(root+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
    let v; try{v=await r.json();}catch{v={};}
    if(!r.ok){const err=Error(v.code==='P0001'?v.message:(r.status===401?'Identifiants ou session invalides.':v.error_description||v.msg||v.message||'Connexion impossible.'));err.status=r.status;throw err;}return v;
  }
  async function token(){if(!session)throw Error('Veuillez vous connecter.');if(session.expires_at>Math.floor(Date.now()/1000)+60)return session.access_token;
    if(!inflight)inflight=req('/auth/v1/token?grant_type=refresh_token',{refresh_token:session.refresh_token}).then(v=>{save(v);return session.access_token;}).catch(e=>{if([400,401,403].includes(e.status))save(null);throw e;}).finally(()=>inflight=null);return inflight;
  }
  async function rpc(name,body={}){return req('/rest/v1/rpc/'+name,body,await token());}
  async function login(d){recovery=false;const v=await req('/auth/v1/token?grant_type=password',{email:d.email.trim().toLowerCase(),password:d.password});save(v);return {ok:true};}
  async function register(d){if(d.password.length<12)throw Error('Mot de passe : 12 caractères minimum.');const v=await req('/auth/v1/signup?redirect_to='+encodeURIComponent(home()),{email:d.email.trim().toLowerCase(),password:d.password,data:{name:d.name.trim(),invite_code:d.code.trim()}});if(v.access_token){save(v);return {ok:true};}return {confirmation:true};}
  async function status(){configured();restore();const h=new URLSearchParams(location.hash.slice(1));if(h.has('access_token')){recovery=h.get('type')==='recovery';save({access_token:h.get('access_token'),refresh_token:h.get('refresh_token'),expires_in:h.get('expires_in')});history.replaceState(null,'',home());}else if(h.has('error')||h.has('error_code')){recovery=false;save(null);history.replaceState(null,'',home());throw Error('Lien de confirmation invalide ou expiré.');}if(session){try{await token();}catch(e){if(session)throw e;}}return {signed_in:!!session,demo:false,recovery:!!session&&recovery};}
  async function logout(){try{if(session)await req('/auth/v1/logout?scope=local',{},await token());}catch(e){console.warn('Session locale fermée ; révocation distante non confirmée.');}finally{recovery=false;save(null);}}
  async function profile(d,email){if(d.new_password){if(d.new_password.length<12)throw Error('Mot de passe : 12 caractères minimum.');await login({email,password:d.old_password});await req('/auth/v1/user',{password:d.new_password},await token(),'PUT');await req('/auth/v1/logout?scope=others',{},await token());}return rpc('solid_action',{action:'profile',d:{name:d.name}});}
  async function recover(email){return req('/auth/v1/recover?redirect_to='+encodeURIComponent(home()),{email:email.trim().toLowerCase()});}
  async function resend(email){return req('/auth/v1/resend?redirect_to='+encodeURIComponent(home()),{type:'signup',email:email.trim().toLowerCase()});}
  async function resetPassword(password){if(!recovery||!session)throw Error('Ouvrez le lien de récupération reçu par e-mail.');if(password.length<12)throw Error('Mot de passe : 12 caractères minimum.');const t=await token();await req('/auth/v1/user',{password},t,'PUT');let revoked=true;try{await req('/auth/v1/logout?scope=global',{},t);}catch{revoked=false;}finally{recovery=false;save(null);}return {revoked};}
  async function download(id){const v=await rpc('solid_attachment',{entry_id:id});const data=Uint8Array.from(atob(v.data),c=>c.charCodeAt(0));const url=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}));const a=document.createElement('a');a.href=url;a.download=v.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
  return {status,login,register,logout,profile,rpc,download,recover,resend,resetPassword};
})();
