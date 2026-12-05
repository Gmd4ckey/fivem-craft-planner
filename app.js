'use strict';
const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const C=CraftCore,KEY='fivem-craft-v2';
let state=C.empty(),active='weapon',sewingGroup='crime',weaponGroup='melee',crimeGroup='maze-bank',editing=null,draftImage=null,imageBusy=false,imageGeneration=0;
let persistence=Promise.resolve();
function toast(message){$('#toast').textContent=message;$('#toast').style.display='block';clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>$('#toast').style.display='none',4500);}
function persist(){const snapshot=structuredClone(state);persistence=persistence.then(()=>CraftStorage.write(snapshot)).catch(()=>toast('自動保存できません。データを書き出して保管してください。'));}
function save(){window.CraftShare?.schedule(state);persist();return true;}
const current=()=>C.page(active),planQty=id=>C.isCrimeGuide(active)?C.own(state.crimePlans[crimeGroup]||{},id):C.own(state.plan,id),stockQty=name=>C.own(state.stock[current().group],name);
const activeSubgroup=()=>C.isWeaponCategory(active)?weaponGroup:C.isSewingCategory(active)?sewingGroup:null;
const currentListName=()=>C.isWeaponCategory(active)?C.weaponGroups.find(g=>g.id===weaponGroup).name:C.isSewingCategory(active)?C.sewingGroups.find(g=>g.id===sewingGroup).name:current().name;
function renderNavigation(){
  const guide=C.isCrimeGuide(active);
  $('#pages').innerHTML=C.navigationPages.map(p=>`<a href="${esc(window.CraftShare?.href(p.id)||'#'+p.id)}" ${active===p.id?'aria-current="page"':''}><span class="nav-symbol" aria-hidden="true">${p.symbol}</span><span class="nav-title">${p.name}</span><span class="nav-count">${C.isCrimeGuide(p.id)?C.crimeGroups.length:C.recipesFor(state,p.id).length}</span></a>`).join('');
  $('#page-heading').textContent=current().name;
  $('#page-type').textContent=active==='drug'?'DRUG CRAFT':'CRAFT';
  $('#page-description').textContent=active==='drug'?'薬物名・素材は、わかったものから登録できます。':'完成品とレシピは、このクラフトのページに登録されます。';
  $('#stock-note').textContent=active==='drug'?'所持数を入力すると不足数を計算します。薬物の素材・所持数は別に管理します。':'所持数を入力すると不足数を計算します。素材リストと所持数はクラフトの各ページで共通です。';
  $('#sewing-filter').hidden=!C.isSewingCategory(active);
  $('#sewing-groups').innerHTML=C.isSewingCategory(active)?C.sewingGroups.map(g=>`<button type="button" data-sewing-group="${g.id}" aria-pressed="${sewingGroup===g.id}">${g.name}<span class="badge">${C.recipesFor(state,active,g.id).length}</span></button>`).join(''):'';
  $('#weapon-groups').setAttribute('aria-label',current().name+'の分類');
  $('#sewing-groups').setAttribute('aria-label',current().name+'の分類');
  $('#weapon-filter').hidden=!C.isWeaponCategory(active);
  $('#weapon-groups').innerHTML=C.isWeaponCategory(active)?C.weaponGroups.map(g=>`<button type="button" data-weapon-group="${g.id}" aria-pressed="${weaponGroup===g.id}">${g.name}<span class="badge">${C.recipesFor(state,active,g.id).length}</span></button>`).join(''):'';
  $('#plan-note').textContent=C.isWeaponCategory(active)?'武器の4分類をまとめて計算します。分類を切り替えてもプランは残ります。':C.isSewingCategory(active)?C.sewingGroups.map(g=>g.name).join('・')+'をまとめて計算します。分類を切り替えてもプランは残ります。':'このページの完成品だけを計算します。切り替えてもプランは残ります。';
  $('#search').placeholder=activeSubgroup()?currentListName()+'を検索…':'このページの完成品を検索…';
  $('.app-shell').classList.remove('reference-view');$('.planner').hidden=false;$('.sidebar-actions').hidden=false;$('#new').hidden=false;$('#new').textContent=guide?'＋ レシピを登録':'＋ 完成品を登録';$('#clear').textContent=guide?'この犯罪をクリア':'このページをクリア';
  $('#crime-filter').hidden=!guide;
  $('#crime-groups').innerHTML=guide?C.crimeGroups.map(g=>`<button type="button" data-crime-group="${g.id}" aria-pressed="${crimeGroup===g.id}">${g.name}<span class="badge">${g.tools.length}</span></button>`).join(''):'';
  $('#list-title').textContent=guide?C.crimeGroup(crimeGroup).name+'のレシピ':'完成品・レシピ';$('.list-hint').hidden=false;
  $('#search').setAttribute('aria-label',guide?'犯罪道具を検索':'完成品を検索');
  if(guide){$('#page-type').textContent='CRIME';$('#page-description').textContent='必要道具をプランに追加して、素材と不足数を確認できます。';$('#search').placeholder=C.crimeGroup(crimeGroup).name+'の道具を検索…';$('#plan-note').textContent=C.crimeGroup(crimeGroup).name+'の道具だけを計算します。ほかの犯罪やクラフトのプランは別々に保存されます。';}
}
function planRecipes(){return C.isCrimeGuide(active)?C.crimePlanEntries(state,crimeGroup):C.recipesFor(state,active);}
function currentMaterials(){return C.isCrimeGuide(active)?C.calculateCrime(state,crimeGroup):{materials:C.calculate(state,active),unresolved:[]};}
function setPlanQty(id,qty){
  if(C.isCrimeGuide(active)){const plan={...(state.crimePlans[crimeGroup]||{})};if(qty)plan[id]=qty;else delete plan[id];state.crimePlans={...state.crimePlans,[crimeGroup]:plan};}
  else{state.plan={...state.plan};if(qty)state.plan[id]=qty;else delete state.plan[id];}
}
function recipeCard(recipe,toolName=null){
  const name=toolName||recipe.name,id=toolName||recipe.id;
  const image=C.crimeToolImage(name)||recipe?.image;
  const icon=image?`<img class="recipe-image" src="${esc(window.CraftShare?.imageUrl(image)||image)}" alt="${esc(name)}" loading="lazy">`:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9Zm-8 4.5 8 4.5 8-4.5M12 12v9"/></svg>';
  const caption=recipe?`1回で ${recipe.yield.toLocaleString()}個 <span>·</span> 必要熟練度 ${recipe.minSkill==null?'未設定':recipe.minSkill.toLocaleString()}`:'クラフトレシピ未登録';
  const details=recipe?`<details class="recipe-info"><summary>素材・クラフト情報<span>${recipe.ingredients.length}種類</span></summary><div class="recipe-info-body"><dl class="recipe-meta"><div><dt>必要熟練度</dt><dd>${recipe.minSkill==null?'未設定':recipe.minSkill.toLocaleString()}</dd></div><div><dt>労力（1回）</dt><dd>${recipe.labor==null?'未設定':recipe.labor.toLocaleString()}</dd></div><div><dt>価格（1回）</dt><dd>${recipe.price==null?'未設定':'$'+recipe.price.toLocaleString('en-US',{maximumFractionDigits:2})}</dd></div></dl><div class="recipe-details">${toolName&&toolName!==recipe.name?`登録レシピ：${esc(recipe.name)}<br>`:''}1回で ${recipe.yield.toLocaleString()}個作成<br>${recipe.ingredients.map(i=>`${esc(i.name)} × ${i.qty.toLocaleString()}`).join(' ／ ')}</div><button type="button" class="text recipe-edit" data-edit="${esc(recipe.id)}">編集</button></div></details>`:`<div class="recipe-unregistered"><p>クラフト素材は未登録です。プランへの追加と必要個数の管理はできます。</p><button type="button" data-register="${esc(toolName)}">レシピを登録</button></div>`;
  return `<article class="recipe"><div class="recipe-summary"><div class="recipe-icon">${icon}</div><div class="recipe-main"><h3 class="recipe-name">${esc(name)}</h3><p class="recipe-caption">${caption}</p></div><button type="button" class="recipe-add" data-add="${esc(id)}" aria-label="${esc(name)}をプランに追加" title="プランに追加">＋</button></div>${details}</article>`;
}
function renderCrimeGuide(){
  const entries=C.crimePlanEntries(state,crimeGroup),q=$('#search').value.trim().toLowerCase();$('#recipe-count').textContent=entries.length;
  $('#recipes').innerHTML=entries.filter(r=>r.name.toLowerCase().includes(q)).map(r=>recipeCard(r.recipe,r.name)).join('')||'<div class="empty">一致する道具がありません。</div>';
  window.CraftShare?.controls();
}
function renderRecipes(){
  if(C.isCrimeGuide(active)){renderCrimeGuide();return;}
  const recipes=C.recipesFor(state,active,activeSubgroup()),q=$('#search').value.trim().toLowerCase();$('#recipe-count').textContent=recipes.length;
  $('#recipes').innerHTML=recipes.filter(r=>r.name.toLowerCase().includes(q)).map(r=>recipeCard(r)).join('')||`<div class="empty">${recipes.length?'一致する完成品がありません。':`${esc(currentListName())}の完成品は未登録です。<br>「完成品を登録」から、名前と素材を追加してください。`}</div>`;
  window.CraftShare?.controls();
}

function renderPlan(){
  const recipes=planRecipes().filter(r=>planQty(r.id)>0);$('#plan-count').textContent=recipes.length;$('#plan-total').textContent=recipes.reduce((sum,r)=>sum+planQty(r.id),0).toLocaleString()+'個';$('#clear').disabled=!recipes.length;
  $('#plan').innerHTML=recipes.map(r=>{const q=planQty(r.id),b=Math.ceil(q/r.yield),detail=r.unknown?'クラフト素材未登録':`${b.toLocaleString()}回クラフト · ${(b*r.yield).toLocaleString()}個完成${b*r.yield>q?'（余り '+(b*r.yield-q).toLocaleString()+'個）':''}`;return `<div class="plan-row"><div class="plan-item"><div class="plan-item-heading"><button type="button" class="plan-remove" data-remove="${esc(r.id)}" aria-label="${esc(r.name)}をプランから削除">×</button><span class="plan-item-name">${esc(r.name)}</span></div><span class="sub">${detail}</span></div><label class="quantity-label">作成希望数<input type="number" aria-label="${esc(r.name)}の作成希望数" data-qty="${esc(r.id)}" value="${q}" min="1" max="1000000" step="1"></label></div>`;}).join('')||'<div class="empty">作成プランは空です。<br>完成品をプランに追加しましょう。</div>';
  renderMaterials();
}
function renderMaterials(){
  const {materials:rows,unresolved}=currentMaterials();$('#copy').disabled=!rows.length&&!unresolved.length;
  $('#material-warning').hidden=!unresolved.length;$('#material-warning').textContent=unresolved.length?'素材未登録の道具（'+unresolved.map(r=>r.name+' × '+r.qty.toLocaleString()).join('、')+'）は、素材合計に含めていません。':'';
  $('#materials').innerHTML=rows.length?'<div class="material-head"><span>素材名</span><span>必要数</span><span>所持数</span><span>不足数</span></div>'+rows.map(([name,qty])=>{const stock=stockQty(name),missing=Math.max(0,qty-stock);return `<div class="material"><span>${esc(name)}</span><span>${qty.toLocaleString()}</span><input type="number" min="0" max="1000000000" step="1" aria-label="${esc(name)}の所持数" data-stock="${esc(name)}" value="${stock}"><span class="${missing?'short':'good'}">${missing.toLocaleString()}</span></div>`;}).join(''):`<div class="empty">${unresolved.length?'未登録の道具の素材は、レシピ登録後に計算できます。':'プランを追加すると<br>必要素材が表示されます。'}</div>`;
  $('.total>span').textContent=unresolved.length?'判明分の不足素材の種類':'不足素材の種類';$('#missing-count').textContent=rows.filter(([n,q])=>q>stockQty(n)).length;
}
function render(){renderNavigation();renderRecipes();renderPlan();window.CraftShare?.controls();}
function navigate(){const requested=C.route(location.hash);active=requested.category;sewingGroup=requested.sewingGroup;weaponGroup=requested.weaponGroup;crimeGroup=requested.crimeGroup||'maze-bank';$('#search').value='';render();}
window.addEventListener('hashchange',navigate);
$('#sewing-groups').onclick=e=>{const button=e.target.closest('button[data-sewing-group]');if(button)location.hash=window.CraftShare?.href(active,button.dataset.sewingGroup)||(active+'/'+button.dataset.sewingGroup);};
$('#weapon-groups').onclick=e=>{const button=e.target.closest('button[data-weapon-group]');if(button)location.hash=window.CraftShare?.href(active,button.dataset.weaponGroup)||(active+'/'+button.dataset.weaponGroup);};
$('#crime-groups').onclick=e=>{const button=e.target.closest('button[data-crime-group]');if(button)location.hash=window.CraftShare?.href(active,button.dataset.crimeGroup)||('crimes/'+button.dataset.crimeGroup);};
$('#search').oninput=renderRecipes;
$('#recipes').onclick=e=>{const button=e.target.closest('button');if(!button)return;const id=button.dataset.add;if(id){const step=C.isCrimeGuide(active)?C.crimeToolQuantity(id):1;setPlanQty(id,Math.min(1000000,planQty(id)+step));save();renderPlan();}if(button.dataset.edit)openEditor(button.dataset.edit);if(button.dataset.register){openEditor();$('#name').value=C.crimeToolName(button.dataset.register);}};
$('#plan').onclick=e=>{const id=e.target.closest('button[data-remove]')?.dataset.remove;if(id){setPlanQty(id,0);save();renderPlan();}};
function intInput(el,max){const n=Number(el.value);if(!el.value||!Number.isSafeInteger(n)||n<Number(el.min)||n>max){toast('範囲内の整数を入力してください');return null;}return n;}
$('#plan').onchange=e=>{if(e.target.dataset.qty){const n=intInput(e.target,1000000);if(n!==null){setPlanQty(e.target.dataset.qty,n);save();}renderPlan();}};
$('#materials').onchange=e=>{if(e.target.dataset.stock){const n=intInput(e.target,1000000000);if(n!==null){const g=current().group;state.stock[g]={...state.stock[g],[e.target.dataset.stock]:n};save();}renderMaterials();}};
$('#clear').onclick=()=>{if(C.isCrimeGuide(active))state.crimePlans={...state.crimePlans,[crimeGroup]:{}};else for(const r of C.recipesFor(state,active))delete state.plan[r.id];save();renderPlan();};

function updateOptions(){const g=C.group($('#category').value);$('#material-options').innerHTML=state.materials[g].map(n=>`<option value="${esc(n)}"></option>`).join('');$('#sewing-group-field').hidden=!C.isSewingCategory($('#category').value);$('#sewing-group').disabled=!C.isSewingCategory($('#category').value);$('#weapon-group-field').hidden=!C.isWeaponCategory($('#category').value);$('#weapon-group').disabled=!C.isWeaponCategory($('#category').value);}
function addIngredient(name='',qty=1){const div=document.createElement('div');div.className='ingredient-row';div.innerHTML=`<input class="ingredient-name" list="material-options" placeholder="素材を選択・入力" aria-label="素材名" required maxlength="100" value="${esc(name)}"><input class="ingredient-qty" type="number" min="1" max="1000000" step="1" required aria-label="素材の必要数" value="${qty}"><button type="button" aria-label="素材行を削除">×</button>`;div.querySelector('button').onclick=()=>div.remove();$('#ingredient-rows').append(div);}
$('#category').innerHTML=C.pages.map(p=>`<option value="${p.id}">${p.name}</option>`).join('');
$('#sewing-group').innerHTML=C.sewingGroups.map(g=>`<option value="${g.id}">${g.name}</option>`).join('');
$('#weapon-group').innerHTML=C.weaponGroups.map(g=>`<option value="${g.id}">${g.name}</option>`).join('');
$('#category').onchange=updateOptions;
function openEditor(id=null){editing=id;const r=state.recipes.find(r=>r.id===id);$('#editor-title').textContent=r?'完成品・レシピを編集':'完成品を登録';$('#category').value=r?.category||(C.isCrimeGuide(active)?'sewing':active);$('#sewing-group').value=C.isSewingCategory(r?.category)?C.sewingGroupOf(r):(C.isCrimeGuide(active)?'crime':sewingGroup);$('#weapon-group').value=C.isWeaponCategory(r?.category)?C.weaponGroupOf(r):weaponGroup;$('#name').value=r?.name||'';$('#yield').value=r?.yield||1;$('#min-skill').value=r?.minSkill??'';$('#labor').value=r?.labor??'';$('#price').value=r?.price??'';imageGeneration++;imageBusy=false;draftImage=r?.image||null;$('#item-image').value='';$('#image-status').textContent='Win＋Shift＋Sでアイテム部分を撮影し、この登録画面でCtrl＋V。画像は保存しやすいサイズに自動調整します。';renderImagePreview();$('#ingredient-rows').innerHTML='';(r?.ingredients||[{name:'',qty:1}]).forEach(i=>addIngredient(i.name,i.qty));$('#delete').hidden=!r;$('#form-error').textContent='';updateOptions();$('#editor').showModal();}
$('#new').onclick=()=>openEditor();$('#close').onclick=()=>$('#editor').close();$('#add-ingredient').onclick=()=>addIngredient();
$('#recipe-form').onsubmit=e=>{
  e.preventDefault();
  if(imageBusy){$('#form-error').textContent='画像の読み込みが終わってから保存してください';return;}
  const ingredients=[...document.querySelectorAll('.ingredient-row')].map(row=>({name:row.querySelector('.ingredient-name').value.trim(),qty:Number(row.querySelector('.ingredient-qty').value)}));
  const optionalInput=id=>$(id).value===''?null:Number($(id).value);
  const r={id:editing||('recipe-'+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2))),category:$('#category').value,...(C.isSewingCategory($('#category').value)?{sewingGroup:$('#sewing-group').value}:C.isWeaponCategory($('#category').value)?{weaponGroup:$('#weapon-group').value}:{}),name:$('#name').value.trim(),yield:Number($('#yield').value),ingredients,minSkill:optionalInput('#min-skill'),labor:optionalInput('#labor'),price:optionalInput('#price'),image:draftImage};
  try{const candidate=JSON.parse(JSON.stringify(state)),idx=candidate.recipes.findIndex(x=>x.id===editing);if(idx>=0)candidate.recipes[idx]=r;else candidate.recipes.push(r);state=C.normalize(candidate);save();$('#editor').close();if(!C.isCrimeGuide(active)&&(active!==r.category||activeSubgroup()!==(r.weaponGroup||r.sewingGroup||null)))location.hash=window.CraftShare?.href(r.category,r.weaponGroup||r.sewingGroup)||(r.category+((r.weaponGroup||r.sewingGroup)?'/'+(r.weaponGroup||r.sewingGroup):''));else render();toast(window.CraftShare?'共有データに反映中です':'完成品とレシピを保存しました');}catch(err){$('#form-error').textContent=err.message;}
};
$('#delete').onclick=()=>{if(!confirm('この完成品とレシピを削除しますか？'))return;state.recipes=state.recipes.filter(r=>r.id!==editing);delete state.plan[editing];save();render();$('#editor').close();};
function renderCatalog(){
  const g=current().group;$('#material-editor-title').textContent=g==='craft'?'クラフト素材の管理':'薬物素材の管理';$('#material-editor-note').textContent=g==='craft'?'クラフトの各ページで共通の素材リストです。レシピで使用中の素材は削除できません。':'薬物素材はまだ未登録です。わかった素材をここから追加できます。レシピで使用中の素材は削除できません。';
  if(g==='drug'&&state.materials.drug.length)$('#material-editor-note').textContent='薬物用の素材リストです。レシピで使用中の素材は削除できません。';
  $('#catalog-count').textContent=state.materials[g].length+'種類を登録済み';
  $('#catalog-list').innerHTML=state.materials[g].map(n=>{const uses=state.recipes.filter(r=>C.group(r.category)===g&&r.ingredients.some(i=>i.name===n)).length;return `<div class="catalog-row"><span>${esc(n)}${uses?`<small>${uses}件のレシピで使用中</small>`:''}</span><button class="text" data-delete-material="${esc(n)}" ${uses?'disabled':''} aria-label="${esc(n)}を素材リストから削除">削除</button></div>`;}).join('')||'<p class="empty">素材は未登録です。<br>上の入力欄から追加できます。</p>';
}
$('#manage-materials').onclick=()=>{$('#new-materials').value='';$('#material-error').textContent='';renderCatalog();$('#material-editor').showModal();};
$('#close-materials').onclick=()=>$('#material-editor').close();
$('#material-form').onsubmit=e=>{e.preventDefault();try{const g=current().group,added=$('#new-materials').value.split(/\r?\n/).map(n=>n.trim()).filter(Boolean);if(!added.length)throw Error('素材名を入力してください');const candidate=JSON.parse(JSON.stringify(state));candidate.materials[g]=[...new Set([...candidate.materials[g],...added])];const before=state.materials[g].length;state=C.normalize(candidate);save();$('#new-materials').value='';$('#material-error').textContent='';renderCatalog();toast((state.materials[g].length-before)+'種類の素材を登録しました');}catch(err){$('#material-error').textContent=err.message;}};
$('#catalog-list').onclick=e=>{const n=e.target.dataset.deleteMaterial;if(!n)return;const g=current().group;if(state.recipes.some(r=>C.group(r.category)===g&&r.ingredients.some(i=>i.name===n)))return;state.materials[g]=state.materials[g].filter(x=>x!==n);save();renderCatalog();};
$('#export').onclick=()=>{const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='fivem-craft-data.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('#import').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>25000000)throw Error('ファイルは25MB以下にしてください');const data=C.normalize(JSON.parse(await file.text()));if(confirm('すべてのページのレシピ・素材・プラン・所持数を、読み込みデータで置き換えますか？')){state=data;save();render();toast('すべてのページのデータを読み込みました');}}catch(err){toast('読み込めません：'+err.message);}e.target.value='';};
$('#copy').onclick=async()=>{const {materials:rows,unresolved}=currentMaterials();if(!rows.length&&!unresolved.length)return;const title=C.isCrimeGuide(active)?'各犯罪・'+C.crimeGroup(crimeGroup).name:current().name;const text=['【'+title+'・作成プラン】',...planRecipes().filter(r=>planQty(r.id)>0).map(r=>`${r.name}：希望${planQty(r.id)}個（${r.unknown?'素材未登録':Math.ceil(planQty(r.id)/r.yield)+'回'}）`),'','【必要素材】',...rows.map(([n,q])=>`${n}：必要${q} / 所持${stockQty(n)} / 不足${Math.max(0,q-stockQty(n))}`),...(unresolved.length?['','【素材未登録・合計に未計上】',...unresolved.map(r=>r.name+' × '+r.qty.toLocaleString())]:[])].join('\n');try{await navigator.clipboard.writeText(text);toast('計算結果をコピーしました');}catch(e){const box=document.createElement('textarea');box.value=text;box.style.position='fixed';box.style.opacity='0';document.body.append(box);box.select();const ok=document.execCommand('copy');box.remove();toast(ok?'計算結果をコピーしました':'コピーできません。ブラウザの権限を確認してください。');}};

function renderImagePreview(){$('#image-preview').hidden=!draftImage;if(draftImage)$('#image-preview').src=draftImage;else $('#image-preview').removeAttribute('src');$('#image-placeholder').hidden=!!draftImage;$('#remove-image').hidden=!draftImage;}
async function registerImage(file){
  if(!file)return;const generation=++imageGeneration;imageBusy=true;$('#image-status').textContent='スクショを読み込み中…';let objectUrl;
  try{if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('PNG・JPG・WebPの画像を選んでください');if(file.size>20*1024*1024)throw Error('元の画像は20MB以下にしてください');
    const image=new Image();objectUrl=URL.createObjectURL(file);image.src=objectUrl;await image.decode();if(image.naturalWidth*image.naturalHeight>50000000)throw Error('画像が大きすぎます。アイテム部分を切り取ってください');
    const canvas=document.createElement('canvas'),scale=Math.min(1,640/image.naturalWidth,480/image.naturalHeight);canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
    let data;for(const quality of [.85,.65,.45,.25]){data=canvas.toDataURL('image/webp',quality);if(data.length<=131100)break;}
    if(data.length>131100){const small=document.createElement('canvas');small.width=Math.max(1,Math.round(canvas.width/2));small.height=Math.max(1,Math.round(canvas.height/2));small.getContext('2d').drawImage(canvas,0,0,small.width,small.height);data=small.toDataURL('image/webp',.65);}
    if(data.length>131100)throw Error('画像が大きすぎます。アイテム部分を切り取ってください');
    if(generation!==imageGeneration)return;draftImage=data;renderImagePreview();$('#image-status').textContent='画像を登録できます。「保存する」で完成品と一緒に保存します。';
  }catch(error){if(generation===imageGeneration)$('#image-status').textContent=error.message;}
  finally{if(objectUrl)URL.revokeObjectURL(objectUrl);if(generation===imageGeneration)imageBusy=false;}
}
$('#item-image').onchange=event=>registerImage(event.target.files[0]);
$('#remove-image').onclick=()=>{imageGeneration++;imageBusy=false;draftImage=null;$('#item-image').value='';renderImagePreview();$('#image-status').textContent='画像を削除しました。「保存する」で反映します。';};
document.addEventListener('paste',event=>{if(!$('#editor').open)return;const item=[...(event.clipboardData?.items||[])].find(i=>i.kind==='file'&&i.type.startsWith('image/'));if(item){event.preventDefault();registerImage(item.getAsFile());}});
$('#image-drop').ondragover=event=>{event.preventDefault();$('#image-drop').classList.add('dragging');};
$('#image-drop').ondragleave=()=>$('#image-drop').classList.remove('dragging');
$('#image-drop').ondrop=event=>{event.preventDefault();$('#image-drop').classList.remove('dragging');registerImage(event.dataTransfer.files[0]);};
const appReady=(async()=>{for(const el of [$('#new'),$('#manage-materials'),$('#import')])el.disabled=true;try{const saved=await CraftStorage.read();if(saved)state=C.normalize(saved);}catch(e){toast('保存データを読み込めませんでした。書き出したデータがあれば読み込んでください。');}finally{for(const el of [$('#new'),$('#manage-materials'),$('#import')]){el.disabled=false;delete el.dataset.shareOriginallyDisabled;}navigate();}})();
window.CraftApp={ready:appReady,read:()=>state,applyCatalog:catalog=>{state=C.normalize({...state,recipes:catalog.recipes,materials:catalog.materials});persist();render();},mergeCatalog:catalog=>{const merged=new Map(state.recipes.map(r=>[r.id,r]));for(const r of catalog.recipes)merged.set(r.id,r);state=C.normalize({...state,recipes:[...merged.values()],materials:{craft:[...new Set([...state.materials.craft,...catalog.materials.craft])],drug:[...new Set([...state.materials.drug,...catalog.materials.drug])]}});save();render();}};
navigate();
