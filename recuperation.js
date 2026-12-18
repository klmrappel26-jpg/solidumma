'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const root = String(window.SOLID_CONFIG?.url || '').replace(/\/$/, '');
  const key = String(window.SOLID_CONFIG?.key || '');
  let email = '', access = null, nextSend = 0;
  function configOK() {
    if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(root)) return false;
    if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return true;
    try {const p = key.split('.')[1];return JSON.parse(atob(p.replace(/-/g,'+').replace(/_/g,'/'))).role === 'anon';} catch {return false;}
  }
  function message(text, error = false) { $('message').textContent = text; $('message').dataset.error = String(error); }
  async function req(path, body, method = 'POST', token = null) {
    if (!configOK()) throw new Error('Configuration Supabase publique introuvable.');
    const headers = { apikey:key, 'Content-Type':'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    const r = await fetch(root+'/auth/v1/'+path, {method,headers,body:JSON.stringify(body),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
    let v = {}; try { v = await r.json(); } catch {}
    if (!r.ok) {const err = new Error(v.msg || v.message || v.error_description || 'Requête refusée ('+r.status+').');err.status = r.status;throw err;}
    return v;
  }
  function onSubmit(id, btn, task) {
    $(id).addEventListener('submit',async e=>{e.preventDefault();$(btn).disabled=true;try{await task();}catch(err){message(err.message||'Une erreur est survenue.',true);}finally{$(btn).disabled=false;}});
  }
  onSubmit('send','sendBtn',async()=>{
    if (Date.now() < nextSend) throw Error('Patientez au moins 60 secondes entre deux demandes.');
    email = $('email').value.trim().toLowerCase();access=null;$('change').hidden=true;$('verify').hidden=true;$('code').value='';
    await req('recover',{email});nextSend=Date.now()+60000;$('email').readOnly=true;$('verify').hidden=false;
    message('Si le compte est éligible, un code a été envoyé. Vérifiez vos e-mails et les spams.');
  });
  onSubmit('verify','verifyBtn',async()=>{
    const code=$('code').value.trim();if(!/^[0-9]{6,10}$/.test(code)||!email)throw Error('Saisissez le code numérique reçu.');
    const v=await req('verify',{email,token:code,type:'recovery'});if(!v.access_token)throw Error('Session de récupération non reçue.');
    access=v.access_token;$('code').value='';$('send').hidden=true;$('verify').hidden=true;$('change').hidden=false;message('Code accepté. Choisissez votre nouveau mot de passe.');
  });
  onSubmit('change','changeBtn',async()=>{
    if(!access)throw Error('Vérifiez votre code avant de continuer.');
    const password=$('password').value;if(password.length<12)throw Error('12 caractères minimum.');if(password!==$('repeat').value)throw Error('Les mots de passe ne correspondent pas.');
    await req('user',{password},'PUT',access);let revoked=true;try{await req('logout?scope=global',{},'POST',access);}catch{revoked=false;}finally{access=null;try{sessionStorage.removeItem('solidumma-session:'+root);}catch{}}
    $('password').value='';$('repeat').value='';$('change').hidden=true;message('Mot de passe modifié. Retournez à SOLID’UMMA pour vous connecter.'+(revoked?'':' La fermeture des autres sessions n’a pas pu être confirmée.'));
  });
  if(!configOK()){$('sendBtn').disabled=true;message('Configuration Supabase publique introuvable. Vérifiez config.js.',true);}
})();
