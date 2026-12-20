// Image and location handling
const images = {
    async handleImageUpload(input) {
        if(this.busy || app.saving)return;
        this.busy=true;const files=Array.from(input.files||[]);input.value='';
        const status=document.getElementById('photo-status');
        try {const batch=files.slice(0,Math.max(0,6-app.currentImages.length));let failed=0;for(let i=0;i<batch.length;i++){status.textContent=`正在处理 ${i+1}/${batch.length} 张照片…`;try{await this.readOriginalGPS(batch[i]);app.currentImages.push(await photos.compress(batch[i]));this.renderGallery();}catch(e){failed++;console.warn(e);}}status.textContent=`已添加 ${app.currentImages.length}/6 张${failed?'，'+failed+' 张读取失败':''}。原图请另行保留。`; }finally{this.busy=false;draft.save();}
    },
    validCoords(){const a=document.getElementById('latitude').value.trim(),b=document.getElementById('longitude').value.trim();return a!==''&&b!==''&&Number.isFinite(Number(a))&&Number.isFinite(Number(b))&&Math.abs(Number(a))<=90&&Math.abs(Number(b))<=180;},
    async readOriginalGPS(file){if(this.validCoords()||typeof EXIF==='undefined')return;try{const tags=EXIF.readFromBinaryFile(await file.arrayBuffer());if(!tags||!tags.GPSLatitude||!tags.GPSLongitude||!['N','S'].includes(tags.GPSLatitudeRef)||!['E','W'].includes(tags.GPSLongitudeRef)||this.validCoords()||this.locating)return;const cv=(v,r)=>utils.convertDMSToDD(Number(v[0]),Number(v[1]),Number(v[2]),r);const lat=cv(tags.GPSLatitude,tags.GPSLatitudeRef),lng=cv(tags.GPSLongitude,tags.GPSLongitudeRef);if(Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180){this.updateLocationInputs(lat,lng,'照片GPS');this.status('照片原始GPS坐标，请核对是否为当前观测点。');}}catch(e){console.debug('无可用照片GPS',e);}},
    status(msg){document.getElementById('location-status').textContent=msg;},
    removeImage(index) {
        app.currentImages.splice(index, 1);
        images.renderGallery();draft.save();
    },

    renderGallery() {
        const gallery = document.getElementById('imageGallery');
        const container = document.getElementById('galleryContainer');
        const countSpan = document.getElementById('imgCount');
        
        gallery.innerHTML = '';
        countSpan.innerText = app.currentImages.length;

        if (app.currentImages.length > 0) {
            container.classList.remove('hidden');
            app.currentImages.forEach((imgSrc, index) => {
                const div = document.createElement('div');
                div.className = 'gallery-item';
                div.innerHTML = `
                    <img src="${imgSrc}" alt="img-${index}">
                    <div class="delete-btn" data-index="${index}">
                        <i class="fa-solid fa-xmark"></i>
                    </div>
                `;
                div.querySelector('.delete-btn').addEventListener('click', () => {
                    images.removeImage(index);
                });
                gallery.appendChild(div);
            });
        } else {
            container.classList.add('hidden');
        }
    },

    async getCurrentLocation(){
        if(this.locating)return;
        if(!navigator.geolocation){this.status('浏览器不支持定位，请手动输入坐标。');return;}
        if(document.visibilityState==='hidden'){this.status('请返回网页后重新定位。');return;}
        const generation=this.generation||0;this.locating=true;const btn=document.getElementById('location-btn');btn.disabled=true;
        const request=options=>new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,options));
        try{this.status('正在获取定位…');let pos;try{pos=await request({enableHighAccuracy:true,timeout:18000,maximumAge:0});}catch(e){if(e.code===1)throw e;this.status('首次定位失败，正在尝试普通精度定位…');pos=await request({enableHighAccuracy:false,timeout:20000,maximumAge:60000});}if(generation!==(this.generation||0))return;const c=pos.coords;this.updateLocationInputs(c.latitude,c.longitude,'浏览器定位');try{observation.altitude(c.altitude);}catch(e){console.debug('海拔不可用',e);}this.status(`定位成功，精度约 ${Math.round(c.accuracy)} 米${c.accuracy>100?'，请核对坐标':''}。`);}catch(e){if(generation!==(this.generation||0))return;this.status(({1:'定位权限被拒绝',2:'位置服务暂不可用',3:'定位超时'})[e.code]||'定位失败');this.status(document.getElementById('location-status').textContent+'；请重试或手动输入。原坐标未覆盖。');}finally{this.locating=false;btn.disabled=false;draft.save();}
    },
    updateLocationInputs(lat, lng, source) {
        if(this.validCoords()&&(Number(document.getElementById('latitude').value).toFixed(6)!==Number(lat).toFixed(6)||Number(document.getElementById('longitude').value).toFixed(6)!==Number(lng).toFixed(6))){observation.altitudeSource='';observation.altitude(null);}
        document.getElementById('latitude').value = parseFloat(lat).toFixed(6);
        document.getElementById('longitude').value = parseFloat(lng).toFixed(6);
        if(!document.getElementById('locationDesc').value) {
            document.getElementById('locationDesc').placeholder = `(${source})`;
            }
        }
}