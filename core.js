'use strict';
const CraftCore = (() => {
  const pages = [
    {id:'weapon',name:'武器クラフト',group:'craft',symbol:'⚒'},
    {id:'sewing',name:'手芸クラフト',group:'craft',symbol:'✂'},
    {id:'chemical',name:'化学クラフト',group:'craft',symbol:'⚗'},
    {id:'drug',name:'薬物',group:'drug',symbol:'◇'},
    {id:'gang_weapon',name:'ギャング武器クラフト',group:'craft',symbol:'⚒'},
    {id:'gang_sewing',name:'ギャング手芸クラフト',group:'craft',symbol:'✂'}
  ];
  const navigationPages=[...pages,{id:'crimes',name:'各犯罪',group:'craft',symbol:'◇'}];
  const isCrimeGuide=id=>id==='crimes';
  const crimeGroups=[
    {id:'maze-bank',name:'メイズバンク',tools:['バッグ','ケーブルカッター','ハッキングUSB','復号化されたハッキングデバイス','爆薬','タイマー式C4爆弾','金庫用高性能ロックピック','メイズバンク金庫カード×2つ']},
    {id:'casino',name:'カジノ',tools:['バッグ','ケーブルカッター','高度な複合化ツール','サーマルドリル','サーマイト','C4×4つ','飛び出しナイフ','焼き入れドリル','強化された復号化ツール','ガラスカッター','カジノセキュリティカード×2つ']},
    {id:'humane',name:'ヒューメイン',tools:['サーマイト(消費)','ハッキングUSB','ケーブルカッター','セキュリティカード１','セキュリティカード２','セキュリティカード３']}
  ];
  const crimeGroup=id=>crimeGroups.find(g=>g.id===id)||crimeGroups[0];
  const crimeToolName=name=>name==='C4×4つ'?'C4爆薬':name.replace(/×2つ$|\(消費\)$/,'');
  const crimeToolQuantity=name=>name==='C4×4つ'?4:name.endsWith('×2つ')?2:1;
  const crimePlanRenames=new Map([
    ['maze-bank',new Map([
      ['複合化されたハッキングデバイス','復号化されたハッキングデバイス'],
      ['メイズバンク金庫カード','メイズバンク金庫カード×2つ'],
      ['メイズバング金庫カード×2つ','メイズバンク金庫カード×2つ']
    ])],
    ['casino',new Map([['強化された複合化ツール','強化された復号化ツール']])]
  ]);
  const crimeRecipeAliases=new Map([
    ['複合化されたハッキングデバイス','復号化されたハッキングデバイス'],
    ['強化された複合化ツール','強化された復号化ツール'],
    ['高度な複合化ツール','高度な復号化ツール']
  ]);
  const crimeToolImages=new Map([
    ['金庫用高性能ロックピック','crime-images/safe-lockpick.webp'],
    ['ケーブルカッター','crime-images/cable-cutter.webp'],
    ['高度な複合化ツール','crime-images/advanced-decryption-tool.webp'],
    ['ガラスカッター','crime-images/glass-cutter.webp'],
    ['カジノセキュリティカード','crime-images/casino-security-card.webp'],
    ['メイズバンク金庫カード','crime-images/maze-bank-vault-card.webp'],
    ['セキュリティカード１','crime-images/security-card-1.webp'],
    ['セキュリティカード２','crime-images/security-card-2.webp'],
    ['セキュリティカード３','crime-images/security-card-3.webp'],
    ['サーマイト','crime-images/thermite.webp']
  ]);
  const crimeToolImage=name=>crimeToolImages.get(crimeToolName(name))||null;
  function crimeToolRecipe(state,toolName){
    const lookup=crimeToolName(toolName);
    const names=[lookup,crimeRecipeAliases.get(lookup)].filter(Boolean);
    const recipe=names.map(name=>['sewing','weapon','chemical'].map(category=>state.recipes.find(r=>r.category===category&&r.name===name)).find(Boolean)).find(Boolean);
    if(!recipe)return null;
    const batches=Math.ceil(crimeToolQuantity(toolName)/recipe.yield);
    return {recipe,batches,ingredients:recipe.ingredients.map(i=>({name:i.name,qty:i.qty*batches}))};
  }
  function crimePlanEntries(state,id){return crimeGroup(id).tools.map(name=>{const info=crimeToolRecipe(state,name);return {id:name,name,recipe:info?.recipe||null,yield:info?.recipe.yield||1,unknown:!info};});}
  function calculateCrime(state,id){
    const totals=new Map(),unresolved=[];
    for(const entry of crimePlanEntries(state,id)){const qty=own(state.crimePlans?.[crimeGroup(id).id]||{},entry.id);if(!qty)continue;if(entry.unknown){unresolved.push({name:entry.name,qty});continue;}const batches=Math.ceil(qty/entry.yield);for(const ingredient of entry.recipe.ingredients)totals.set(ingredient.name,(totals.get(ingredient.name)||0)+ingredient.qty*batches);}
    return {materials:[...totals].sort((a,b)=>a[0].localeCompare(b[0],'ja')),unresolved};
  }
  const isWeaponCategory = id => id==='weapon'||id==='gang_weapon';
  const isSewingCategory = id => id==='sewing'||id==='gang_sewing';
  const defaultMaterials = ['ピストルボディ','SMGボディ','ライフルボディ','ストックパーツ','トリガーパーツ','スティール','ゴム','鉄くず','鉄','アルミニウム','プラスチック','ガラス','銅','布','ウール','カーボン','エレクトロニックキット','サーマイト','クリプトスティック','ロックピック','シルバーインゴット','Trojan USB','C4爆薬','ガンパウダー','動物の皮','ドリル','高度な復号化ツール','高度なドリル','木炭','硫黄'];
  const sewingGroups = [{id:'crime',name:'犯罪道具'},{id:'attachment',name:'アタッチメント'},{id:'armor',name:'アーマー'}];
  const attachmentNames = new Set(['SMG 拡張マガジン','グリップ','コンペンセイター','サプレッサー','マクロ スコープ','スモール スコープ','ミディアム スコープ','タクティカルサプレッサー','ピストル 拡張マガジン','フラッシュライト','ヘビーバレル','マシンガン 拡張マガジン','ライフル 拡張マガジン']);
  const sewingGroupOf = recipe => recipe.sewingGroup || (attachmentNames.has(recipe.name.trim())?'attachment':'crime');
  const weaponGroups = [{id:'melee',name:'近接武器'},{id:'pistol',name:'ピストル'},{id:'smg',name:'SMG'},{id:'assault',name:'アサルトライフル'}];
  const weaponDefaults = new Map([
    ...['SNS Pistol','Pistol','Revolver','Double Action Revolver','Heavy Pistol'].map(name=>[name,'pistol']),
    ...['SMG','Combat PDW','Micro SMG'].map(name=>[name,'smg']),
    ...['Assault Rifle','Carbine Rifle','Bullpup Rifle','Carbine Rifle MK2','Bullpup Rifle MK2'].map(name=>[name,'assault'])
  ]);
  const weaponGroupOf = recipe => recipe.weaponGroup || weaponDefaults.get(recipe.name.trim()) || 'melee';
  function route(hash) {
    const [id,subgroup]=hash.replace(/^#/,'').split('/');
    if(isCrimeGuide(id))return {category:id,sewingGroup:'crime',weaponGroup:'melee',crimeGroup:crimeGroup(subgroup).id};
    return {category:page(id)?id:'weapon',sewingGroup:isSewingCategory(id)&&sewingGroups.some(g=>g.id===subgroup)?subgroup:'crime',weaponGroup:isWeaponCategory(id)&&weaponGroups.some(g=>g.id===subgroup)?subgroup:'melee'};
  }
  const isRecord = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const count = n => Number.isSafeInteger(n) && n >= 1 && n <= 1000000;
  const name = x => typeof x === 'string' && x.trim().length > 0 && x.trim().length <= 100;
  const own = (obj,key) => Object.hasOwn(obj,key) ? obj[key] : 0;
  const page = id => navigationPages.find(p=>p.id===id);
  const group = id => page(id)?.group || 'craft';
  function empty() {return {version:2,recipes:[],materials:{craft:[...defaultMaterials],drug:[]},plan:{},crimePlans:{},stock:{craft:{},drug:{}}};}
  function normalize(raw) {
    if (!isRecord(raw) || !Array.isArray(raw.recipes) || raw.recipes.length>1000 || !isRecord(raw.plan) || !isRecord(raw.stock)) throw Error('データの形式が正しくありません');
    const legacy = raw.version === undefined || raw.version === 1;
    if (!legacy && raw.version !== 2) throw Error('このデータのバージョンには対応していません');
    const out=empty(), ids=new Set();
    for (const r of raw.recipes) {
      if (legacy && r && ((r.id==='sample-kit' && r.name==='修理キット（サンプル）') || (r.id==='sample-parts' && r.name==='機械部品（サンプル）'))) continue;
      if (!isRecord(r)||typeof r.id!=='string'||!r.id||r.id.length>150||ids.has(r.id)||!name(r.name)||!count(r.yield)||!Array.isArray(r.ingredients)||!r.ingredients.length||r.ingredients.length>200) throw Error('完成品・レシピを確認してください');
      const category=legacy?'weapon':r.category;
      if (!pages.some(p=>p.id===category)) throw Error('レシピの登録先ページが不明です');
      if(r.sewingGroup!==undefined&&(!isSewingCategory(category)||!sewingGroups.some(g=>g.id===r.sewingGroup)))throw Error('手芸クラフトの分類を確認してください');
      if(r.weaponGroup!==undefined&&(!isWeaponCategory(category)||!weaponGroups.some(g=>g.id===r.weaponGroup)))throw Error('武器クラフトの分類を確認してください');
      const ingredients=r.ingredients.map(i=>{if(!isRecord(i)||!name(i.name)||!count(i.qty))throw Error('素材名・必要数を確認してください');return {name:i.name.trim(),qty:i.qty};});
      if(new Set(ingredients.map(i=>i.name)).size!==ingredients.length)throw Error('同じ素材は1行にまとめてください');
      const optional=(key,label,integer=true)=>{const v=r[key];if(v===undefined||v===null||v==='')return null;if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>1000000000||(integer&&!Number.isSafeInteger(v))||(!integer&&Math.abs(v*100-Math.round(v*100))>0.00001))throw Error(label+'を確認してください');return v;};
      const minSkill=optional('minSkill','必要熟練度'),labor=optional('labor','労力'),price=optional('price','価格',false);
      const image=r.image||null;
      if(image!==null&&(typeof image!=='string'||!(/^\/images\/[a-f0-9]{64}$/.test(image)||/^storage:[a-f0-9]{64}\.(png|jpg|webp)$/.test(image)||(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(image)&&image.length<=132000))))throw Error('画像の形式・サイズを確認してください');
      ids.add(r.id);out.recipes.push({id:r.id,category,...(isSewingCategory(category)?{sewingGroup:sewingGroupOf(r)}:isWeaponCategory(category)?{weaponGroup:weaponGroupOf(r)}:{}),name:r.name.trim(),yield:r.yield,ingredients,minSkill,labor,price,image});
    }
    if (!legacy) {
      if (!isRecord(raw.materials)) throw Error('素材リストがありません');
      for (const g of ['craft','drug']) {
        if(!Array.isArray(raw.materials[g])||raw.materials[g].length>2000||raw.materials[g].some(n=>!name(n)))throw Error('素材リストを確認してください');
        out.materials[g]=[...new Set(raw.materials[g].map(n=>n.trim()))];
      }
    }
    for (const r of out.recipes) for (const i of r.ingredients) if(!out.materials[group(r.category)].includes(i.name))out.materials[group(r.category)].push(i.name);
    for (const [id,n] of Object.entries(raw.plan)) {if(!Number.isSafeInteger(n)||n<0||n>1000000)throw Error('作成希望数を確認してください');if(ids.has(id)&&n)out.plan={...out.plan,[id]:n};}
    if(raw.crimePlans!==undefined){
      if(!isRecord(raw.crimePlans)||Object.keys(raw.crimePlans).length>100)throw Error('各犯罪の作成プランを確認してください');
      for(const [id,entries] of Object.entries(raw.crimePlans)){
        if(!isRecord(entries)||Object.keys(entries).length>1000)throw Error('各犯罪の作成プランを確認してください');
        const selected=crimeGroups.find(g=>g.id===id);if(!selected)continue;
        const plan={};for(const [name,qty] of Object.entries(entries)){if(!Number.isSafeInteger(qty)||qty<0||qty>1000000)throw Error('各犯罪の作成希望数を確認してください');const tool=crimePlanRenames.get(id)?.get(name)||name;if(selected.tools.includes(tool)&&qty)plan[tool]=Math.min(1000000,(plan[tool]||0)+qty);}
        out.crimePlans[id]=plan;
      }
    }
    for (const g of ['craft','drug']) {
      const stock=legacy?(g==='craft'?raw.stock:{}):raw.stock[g];
      if(!isRecord(stock))throw Error('所持数の形式が正しくありません');
      const entries=Object.entries(stock);
      if(entries.length>4000)throw Error('所持素材が多すぎます');
      for(const [n,q] of entries){if(!name(n)||!Number.isSafeInteger(q)||q<0||q>1000000000)throw Error('素材の所持数を確認してください');out.stock[g]={...out.stock[g],[n.trim()]:q};}
    }
    return out;
  }
  function recipesFor(state,category,subgroup=null) {return state.recipes.filter(r=>r.category===category&&(!subgroup||(!isSewingCategory(category)&&!isWeaponCategory(category))||(isSewingCategory(category)?sewingGroupOf(r):weaponGroupOf(r))===subgroup));}
  function calculate(state,category) {
    const totals=new Map();
    for(const r of recipesFor(state,category)) {
      const qty=own(state.plan,r.id);if(!qty)continue;
      const batches=Math.ceil(qty/r.yield);
      for(const i of r.ingredients)totals.set(i.name,(totals.get(i.name)||0)+i.qty*batches);
    }
    return [...totals].sort((a,b)=>a[0].localeCompare(b[0],'ja'));
  }
  return {pages,navigationPages,isCrimeGuide,crimeGroups,crimeGroup,crimeToolName,crimeToolQuantity,crimeToolImage,crimeToolRecipe,crimePlanEntries,calculateCrime,isWeaponCategory,isSewingCategory,sewingGroups,sewingGroupOf,weaponGroups,weaponGroupOf,route,defaultMaterials,empty,normalize,recipesFor,calculate,page,group,own};
})();
if (typeof module !== 'undefined' && module.exports) module.exports=CraftCore;
