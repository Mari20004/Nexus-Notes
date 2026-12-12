import {validate,syncTags} from './model.js'
const request=indexedDB.open('nexus-notes-public',2)
request.onupgradeneeded=event=>{
 if(event.oldVersion===0){request.result.createObjectStore('workspace');return}
 if(event.oldVersion<2){
  const tx=request.transaction,store=tx.objectStore('workspace'),get=store.get('data')
  get.onsuccess=()=>{if(!get.result)return;try{const record=get.result;validate(record.data);record.data.spaces.forEach(syncTags);store.put(record,'data')}catch{tx.abort()}}
 }
}
const database=new Promise((resolve,reject)=>{request.onsuccess=()=>{request.result.onversionchange=()=>request.result.close();resolve(request.result)};request.onerror=()=>reject(request.error);request.onblocked=()=>reject(Error('Закройте другие окна приложения'))})
let revision=0
export async function read(){const db=await database;return new Promise((resolve,reject)=>{const r=db.transaction('workspace').objectStore('workspace').get('data');r.onsuccess=()=>{try{if(r.result){validate(r.result.data);revision=r.result.revision}resolve(r.result?.data)}catch(e){reject(e)}};r.onerror=()=>reject(r.error)})}
let pending=Promise.resolve()
export function write(data){
 const snapshot=structuredClone(data)
 const run=async()=>{const db=await database;return new Promise((resolve,reject)=>{
  const tx=db.transaction('workspace','readwrite'), store=tx.objectStore('workspace'),r=store.get('data')
  let conflict=false
  r.onsuccess=()=>{if((r.result?.revision||0)!==revision){conflict=true;tx.abort();return}store.put({revision:revision+1,data:snapshot},'data')}
  tx.oncomplete=()=>{revision++;resolve()};tx.onabort=()=>reject(Error(conflict?'Данные изменились в другом окне. Скачайте копию и обновите страницу.':'Запись прервана. Скачайте резервную копию.'));tx.onerror=()=>reject(tx.error)
 })}
 pending=pending.catch(()=>{}).then(run);return pending
}
