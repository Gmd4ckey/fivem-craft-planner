'use strict';
const CraftTransport=(()=>{
  const cfg=window.CRAFT_CONFIG;
  function imageUrl(value){
    if(!value?.startsWith('storage:'))return value;
    const name=value.slice(8);if(!/^[a-f0-9]{64}\.(png|jpg|webp)$/.test(name))return '';
    return cfg.url+'/storage/v1/object/public/'+cfg.bucket+'/'+name;
  }
  async function rpc(name,value={}){
    const response=await fetch(cfg.url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:cfg.publishableKey,'content-type':'application/json'},body:JSON.stringify(value),cache:'no-store',signal:AbortSignal.timeout(20000)});
    const data=await response.json();if(!response.ok){const error=Error(data.message||'共有データに接続できませんでした');error.status=data.message==='edit_conflict'?409:response.status;throw error;}return data;
  }
  async function upload(dataUrl){
    if(!/^data:image\/(png|jpeg|webp);base64,/.test(dataUrl))throw Error('画像の形式を確認してください');
    const mime=dataUrl.slice(5,dataUrl.indexOf(';')),binary=atob(dataUrl.split(',')[1]),bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));
    if(bytes.length>98304)throw Error('画像のサイズを小さくしてください');
    const digest=await crypto.subtle.digest('SHA-256',bytes),hash=[...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('');
    const extension={ 'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[mime],name=hash+'.'+extension;
    const response=await fetch(cfg.url+'/storage/v1/object/'+cfg.bucket+'/'+name,{method:'POST',headers:{apikey:cfg.publishableKey,'content-type':mime,'x-upsert':'false'},body:bytes,signal:AbortSignal.timeout(20000)});
    if(!response.ok){const data=await response.json().catch(()=>({}));if(response.status!==409&&data.error!=='Duplicate')throw Error('画像を共有に保存できませんでした');}
    return 'storage:'+name;
  }
  return {imageUrl,upload,read:()=>rpc('fivem_craft_get_catalog'),write:(revision,catalog)=>rpc('fivem_craft_save_catalog',{p_revision:revision,p_catalog:catalog})};
})();
