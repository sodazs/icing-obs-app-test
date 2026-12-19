// Separate photo database; never reads the production database in test mode.
const photos = {
 db(){return new Promise((resolve,reject)=>{const r=indexedDB.open(STORAGE_KEY+'_photos',1);r.onupgradeneeded=()=>r.result.createObjectStore('records');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});},
 async op(mode,fn){const db=await this.db();try{return await new Promise((resolve,reject)=>{const tx=db.transaction('records',mode);const r=fn(tx.objectStore('records'));tx.oncomplete=()=>resolve(r.result);tx.onabort=tx.onerror=()=>reject(tx.error||Error('照片数据库操作失败'));});}finally{db.close();}},
 put(id,list){return this.op('readwrite',s=>s.put(list,id));},
 remove(id){return this.op('readwrite',s=>s.delete(id));},
 clear(){return this.op('readwrite',s=>s.clear());},
 async get(r){if(r.photoCount){const list=await this.op('readonly',s=>s.get(r.id));if(!list||list.length!==r.photoCount)throw Error('记录 '+r.id+' 的照片缺失');return list;}return r.images|| (r.image?[r.image]:[]);},
 async compress(file){const url=URL.createObjectURL(file);try{const im=new Image();im.src=url;await new Promise((ok,no)=>{im.onload=ok;im.onerror=()=>no(Error('无法读取图片，请选择 JPEG/PNG'));});const scale=Math.min(1,1920/Math.max(im.width,im.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.width*scale));c.height=Math.max(1,Math.round(im.height*scale));const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(im,0,0,c.width,c.height);let data;for(const q of [.85,.75,.65,.55]){data=c.toDataURL('image/jpeg',q);if(data.length<680000)break;}return data;}finally{URL.revokeObjectURL(url);}},
 async view(r){try{const list=await this.get(r);const panel=document.getElementById('photo-view');const body=document.getElementById('photo-view-body');body.replaceChildren();for(const src of list){if(!/^data:image\/(jpeg|png|webp|gif);base64,/i.test(src))continue;const im=document.createElement('img');im.src=src;im.style.cssText='max-width:100%;margin:8px auto;display:block';body.append(im);}panel.hidden=false;}catch(e){alert(e.message);}},
 async portable(records){return Promise.all(records.map(async r=>{const copy={...r,images:await this.get(r)};delete copy.photoCount;return copy;}));}
};
