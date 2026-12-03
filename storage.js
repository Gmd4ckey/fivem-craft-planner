'use strict';
const CraftStorage=(()=>{
  let opening;
  function database(){
    if(!opening)opening=new Promise((resolve,reject)=>{if(!globalThis.indexedDB){reject(Error('IndexedDB unavailable'));return;}const request=indexedDB.open('fivem-craft-data',1);request.onupgradeneeded=()=>request.result.createObjectStore('data');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);request.onblocked=()=>reject(Error('保存先を開けません。他のタブを閉じてください。'));});
    return opening;
  }
  async function read(){try{const db=await database();const value=await new Promise((resolve,reject)=>{const request=db.transaction('data').objectStore('data').get('state-v2');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});if(value)return value;}catch(e){}const old=localStorage.getItem('fivem-craft-v2')||localStorage.getItem('fivem-craft-v1');return old?JSON.parse(old):null;}
  async function write(value){try{const db=await database();await new Promise((resolve,reject)=>{const transaction=db.transaction('data','readwrite');transaction.objectStore('data').put(value,'state-v2');transaction.oncomplete=()=>resolve();transaction.onabort=()=>reject(transaction.error||Error('保存できません'));transaction.onerror=()=>reject(transaction.error);});}catch(e){localStorage.setItem('fivem-craft-v2',JSON.stringify(value));}}
  return {read,write};
})();
