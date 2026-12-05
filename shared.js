'use strict';
window.CraftShare=(()=>{
  const $=s=>document.querySelector(s),href=(page,subgroup)=>'#'+page+(CraftCore.isCrimeGuide(page)&&CraftCore.crimeGroups.some(g=>g.id===subgroup)?'/'+subgroup:CraftCore.isSewingCategory(page)&&subgroup!=='crime'&&CraftCore.sewingGroups.some(g=>g.id===subgroup)?'/'+subgroup:CraftCore.isWeaponCategory(page)&&subgroup!=='melee'&&CraftCore.weaponGroups.some(g=>g.id===subgroup)?'/'+subgroup:''),page=()=>CraftCore.route(location.hash).category;
  let ready=false,busy=false,failure=false,conflict=false,revision=0,baseline='',pending=null;
  const catalog=state=>({recipes:state.recipes,materials:state.materials});
  function fingerprint(value){return JSON.stringify(CraftCore.normalize({version:2,recipes:value.recipes,materials:value.materials,plan:{},stock:{craft:{},drug:{}}}));}
  function status(text){$('#sync-status').textContent=text;controls();}
  function controls(){
    const locked=!ready||busy||failure;
    for(const el of document.querySelectorAll('#new,#manage-materials,#import,#recipes button,#recipe-form button[type=submit],#delete,#material-form button[type=submit],#catalog-list button,#item-image,#remove-image')){
      if(el.dataset.shareOriginallyDisabled===undefined)el.dataset.shareOriginallyDisabled=String(el.disabled);
      el.disabled=locked||el.dataset.shareOriginallyDisabled==='true';
    }
    $('#sync-retry').hidden=!failure||conflict;$('#sync-reload').hidden=!failure;
  }
  async function load(discard=false){
    if(busy)return;
    if(discard&&pending&&!confirm('未反映の変更を破棄して最新データを読み込みますか？必要なら先に「データを書き出す」で保存してください。'))return;
    busy=true;status('共有データを読み込み中…');
    try{const data=await CraftTransport.read();if(!data?.catalog)throw Error('共有データの準備が完了していません');window.CraftApp.applyCatalog(data.catalog);revision=data.revision;baseline=fingerprint(data.catalog);pending=null;ready=true;failure=false;conflict=false;status('共有中 · URLを知っている全員が登録・編集できます');}
    catch(error){failure=true;status('共有データに接続できませんでした。「再試行」を押してください。');}
    finally{busy=false;controls();}
  }
  async function flush(){
    if(!ready||busy||!pending||conflict)return;
    busy=true;failure=false;status('共有データを保存中…');
    const snapshot=structuredClone(pending);
    try{
      for(const recipe of snapshot.recipes){if(!recipe.image?.startsWith('data:'))continue;status('スクショを共有に保存中…');recipe.image=await CraftTransport.upload(recipe.image);}
      const data=await CraftTransport.write(revision,snapshot);revision=data.revision;baseline=fingerprint(snapshot);pending=null;window.CraftApp.applyCatalog(snapshot);conflict=false;status('共有データを保存しました');
    }catch(error){failure=true;conflict=error.status===409;status(conflict?'他の人が更新しました。変更は未反映です。必要なら書き出してから最新データを読み込んでください。':'共有への保存に失敗しました。変更はこの端末に残っています。「再試行」で保存できます。');}
    finally{busy=false;controls();}
  }
  function schedule(state){
    if(!ready)return;
    const next=catalog(state);if(fingerprint(next)===baseline)return;
    pending=structuredClone(next);queueMicrotask(flush);
  }
  function toDataUrl(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob);});}
  window.addEventListener('DOMContentLoaded',async()=>{
    await window.CraftApp.ready;
    $('#share-link').onclick=()=>{const selected=CraftCore.route(location.hash);$('#share-url').value=new URL('./',location.href).href+href(page(),CraftCore.isCrimeGuide(page())?selected.crimeGroup:CraftCore.isWeaponCategory(page())?selected.weaponGroup:selected.sewingGroup);$('#link-dialog').showModal();};
    $('#close-link').onclick=()=>$('#link-dialog').close();
    $('#copy-link').onclick=async()=>{try{await navigator.clipboard.writeText($('#share-url').value);$('#link-copy-status').textContent='URLをコピーしました';}catch(e){$('#share-url').focus();$('#share-url').select();$('#link-copy-status').textContent='URLを選択しました。Ctrl+Cでコピーできます。';}};
    $('#sync-retry').onclick=()=>pending?flush():load();$('#sync-reload').onclick=()=>load(true);
    $('#import').onchange=async event=>{
      const file=event.target.files[0];if(!file)return;
      try{if(file.size>25000000)throw Error('ファイルは25MB以下にしてください');const incoming=CraftCore.normalize(JSON.parse(await file.text()));
        if(confirm(incoming.recipes.length+'件のレシピを共有データに追加します。同じIDのレシピは更新されます。作成プランと所持数は各自のままです。よろしいですか？'))window.CraftApp.mergeCatalog(catalog(incoming));
      }catch(error){alert('読み込めません：'+error.message);}event.target.value='';
    };
    $('#export').onclick=async()=>{
      const button=$('#export');button.disabled=true;const snapshot=structuredClone(window.CraftApp.read());
      try{for(const recipe of snapshot.recipes){if(!recipe.image?.startsWith('storage:'))continue;const response=await fetch(CraftTransport.imageUrl(recipe.image));if(!response.ok)throw Error('画像を取得できませんでした');recipe.image=await toDataUrl(await response.blob());}
        const url=URL.createObjectURL(new Blob([JSON.stringify(snapshot,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='fivem-craft-data.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
      }catch(error){alert('書き出せません：'+error.message);}finally{button.disabled=false;}
    };
    controls();await load();
    setInterval(async()=>{
      if(!ready||busy||failure||document.querySelector('dialog[open]')||document.visibilityState==='hidden')return;
      const startedRevision=revision;
      try{const data=await CraftTransport.read();if(busy||failure||pending||revision!==startedRevision)return;if(data.revision!==revision){window.CraftApp.applyCatalog(data.catalog);revision=data.revision;baseline=fingerprint(data.catalog);status('他の人の変更を反映しました');}}catch(e){if(!busy&&!pending)status('接続を確認中です。次の更新で再接続します。');}
    },15000);
  });
  window.addEventListener('beforeunload',event=>{if(pending){event.preventDefault();event.returnValue='';}});
  return {href,page,controls,schedule,imageUrl:CraftTransport.imageUrl};
})();
