// Main Application Controller
class IceObservationApp {
    constructor() {
        this.currentCalculations = null;
        this.currentImages = [];
        this.batch = null;
        this.init();
    }

    init() {
        document.addEventListener('DOMContentLoaded', () => {
            this.initializeDateTime();
            this.bindEvents();
            observation.init();
            storage.loadHistory();
            this.updateBatchStatus();
            draft.init();
        });
    }

    initializeDateTime() {
        const now = new Date();
        now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
        document.getElementById('recordTime').value = now.toISOString().slice(0, 16);
    }

    bindEvents() {
        // Tab navigation
        document.getElementById('tab-record').addEventListener('click', () => this.switchTab('record'));
        document.getElementById('tab-history').addEventListener('click', () => this.switchTab('history'));

        // Form actions
        document.getElementById('fetch-weather-btn').addEventListener('click', () => weather.fetchWeather());
        document.getElementById('calculate-btn').addEventListener('click', () => calculations.calculateIce());
        document.getElementById('location-btn').addEventListener('click', () => images.getCurrentLocation());
        document.getElementById('save-btn').addEventListener('click', () => this.saveRecord());
        document.getElementById('continue-btn').addEventListener('click', () => this.saveRecord(true));
        document.getElementById('reset-btn').addEventListener('click', () => {if(confirm("清空当前未保存记录并开始新点位？"))this.resetForm();});

        // Export actions
        document.getElementById('export-excel-btn').addEventListener('click', () => archive.open('excel'));
        // document.getElementById('export-pdf-btn').addEventListener('click', () => exports.exportPDF());
        document.getElementById('export-kml-btn').addEventListener('click', () => archive.open('kml'));
        document.getElementById('clear-history-btn').addEventListener('click', () => storage.clearHistory());

        // Image upload
        document.getElementById('cameraInput').addEventListener('change',e=>images.handleImageUpload(e.target));
        document.getElementById('photo-close').onclick=()=>document.getElementById('photo-view').hidden=true;
        document.getElementById('archive-btn').onclick=()=>archive.open('zip');
        document.getElementById('archive-ready').onclick=()=>archive.send();
        document.getElementById('select-all').onchange=e=>{document.querySelectorAll('.archive-select').forEach(x=>x.checked=e.target.checked);archive.summary();};
        document.getElementById('historyTableBody').addEventListener('change',()=>archive.summary());
        document.getElementById('kmz-btn').onclick=()=>archive.open('kmz');
        document.getElementById('photo-export-btn').onclick=()=>archive.open('photo');
        document.getElementById('export-generate').onclick=()=>archive.prepare();
        document.getElementById('export-close').onclick=()=>{document.getElementById('export-dialog').hidden=true;archive.blob=null;};
        document.getElementById('backup-file').onchange=async e=>{try{const f=e.target.files[0];if(f){await transfer.restore(await f.text());storage.loadHistory();utils.showToast('恢复完成');}}catch(err){alert(err.message);}finally{e.target.value='';}};
        document.getElementById('photoInput').addEventListener('change', (e) => images.handleImageUpload(e.target));
    }

    switchTab(tabName) {
        document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
        document.getElementById(`tab-${tabName}`).classList.add('active');

        if (tabName === 'record') {
            document.getElementById('view-record').classList.remove('hidden');
            document.getElementById('view-history').classList.add('hidden');
        } else {
            document.getElementById('view-record').classList.add('hidden');
            document.getElementById('view-history').classList.remove('hidden');
            storage.loadHistory(); 
        }
    }

    async saveRecord(keepGoing = false) {
        if(this.saving||images.busy||document.getElementById("save-btn").disabled)return;
        {
            if(["wireDiameter","bucketWeight"].some(id=>document.getElementById(id).value.trim()==="")){utils.showToast("请填写线径及皮重，无皮重可填0");return;}
            const success = calculations.calculateIce();
            if (!success) return;
            const warnings=calculations.warnings();
            if(!images.validCoords())warnings.push('尚无有效定位，地图导出将跳过本条');
            if(this.envInherited && ['temperature','windSpeed','windDirection'].some(id=>document.getElementById(id).value!==''))warnings.push('环境信息沿用上一点，请确认仍适用');
            if(this.objectChanged)warnings.push('观测对象已变化，请确认线径、取样长度及皮重');
            if(warnings.length&&!confirm(warnings.join('\n')+'\n确认保存？'))return;
            this.confirmedWarnings=warnings;
        }

        this.saving=true;
        const buttons=["save-btn","continue-btn","reset-btn"].map(id=>document.getElementById(id));
        buttons.forEach(b=>b.disabled=true);
        try {
            const pointKey=JSON.stringify(["latitude","longitude","locationDesc"].map(id=>document.getElementById(id).value.trim()));
            const active=this.batch?.pointKey===pointKey?this.batch:null;
            const record = {
                id: Math.max(Date.now(), ...transfer.records().map(r=>r.id+1)),
                timestamp: document.getElementById('recordTime').value,
                iceType: document.getElementById('iceType').value,
                env: {
                    temp: document.getElementById('temperature').value,
                    windSpeed: document.getElementById('windSpeed').value,
                    windDir: document.getElementById('windDirection').value
                },
                measurements: {
                    longD: document.getElementById('longDiameter').value,
                    shortD: document.getElementById('shortDiameter').value,
                    wireD: document.getElementById('wireDiameter').value,
                    length: document.getElementById('iceLength').value,
                    totalW: document.getElementById('totalWeight').value,
                    bucketW: document.getElementById('bucketWeight').value
                },
                results: this.currentCalculations,
                observation: observation.data(),
                location: {
                    lat: document.getElementById('latitude').value,
                    lng: document.getElementById('longitude').value,
                    desc: document.getElementById('locationDesc').value,
                    altitude: observation.number('altitude'),
                    altitudeSource: observation.number('altitude')===null?'':observation.altitudeSource
                },
                qualityWarnings: this.confirmedWarnings,
                photoCount: this.currentImages.length
            };

            record.batchId=active?.id || "B"+record.id;
            record.groupNo=active?active.count+1:1;
            if(record.photoCount)await photos.put(record.id,this.currentImages.slice());
            try{storage.saveRecord(record);}catch(e){if(record.photoCount)await photos.remove(record.id).catch(()=>{});throw e;}
            observation.remember(record.observation);
            this.batch={id:record.batchId,count:record.groupNo,pointKey};
            if(keepGoing){
                this.clearMeasurements();
                this.envInherited=false;this.objectChanged=false;
                this.initializeDateTime();
                this.updateBatchStatus();
                utils.showToast(`第${record.groupNo}组已保存，可继续测量`);
            }else{
                this.saving=false;
                this.resetForm();
                this.switchTab("history");
                utils.showToast("已保存到本机（未上传）");
            }

        } catch (e) {
            if (e.name === 'QuotaExceededError') {
                alert('本地存储空间已满！请先备份并确认备份有效，再清理历史记录，或减少图片数量/大小。');
            } else {
                alert('保存失败: ' + e.message);
            }
        } finally { this.saving=false; buttons.forEach(b=>b.disabled=false); draft.save(); }
    }

    updateBatchStatus() {
        const count=this.batch?.count||0;
        document.getElementById("point-status").textContent=(this.batch?`同点观测 · 第${count+1}组`:"新点位")+ (images.validCoords()?" · 坐标已填写":" · 待定位")+(this.envInherited?" · 环境待确认":"");
        document.getElementById('batch-status').textContent=`本点已保存 ${count} 组 · 当前第 ${count+1} 组。继续测量保留基本信息，保留固定参数，清空实测数据及照片。`;
    }

    clearMeasurements() {
        ['longDiameter','shortDiameter','totalWeight'].forEach(id=>document.getElementById(id).value='');
        ['res-netWeight','res-netWeight-per-m','res-density','res-thickness'].forEach(id=>document.getElementById(id).innerText='');
        document.getElementById('resultArea').classList.add('hidden');
        this.currentCalculations=null;
        this.currentImages=[];
        images.renderGallery();
        ['photoInput','cameraInput'].forEach(id=>document.getElementById(id).value='');
        document.getElementById('photo-status').textContent='照片自动压缩，原图请另行保留。';
    }

    resetForm() {
        if(images.busy||this.saving)return;
        this.batch=null;
        this.objectChanged=false;
        this.envInherited=['temperature','windSpeed','windDirection'].some(id=>document.getElementById(id).value!=='');
        images.generation=(images.generation||0)+1;
        ['latitude','longitude','locationDesc'].forEach(id=>document.getElementById(id).value='');
        document.getElementById('locationDesc').placeholder='手动输入塔号或地名';
        images.status('新点位，请获取位置或手动输入坐标。');
        this.initializeDateTime();
        this.updateBatchStatus();
        document.getElementById('measureForm').reset();
        observation.reset();
        document.getElementById('resultArea').classList.add('hidden');
        this.currentImages = [];
        images.renderGallery();
        document.getElementById('photoInput').value = '';
        this.currentCalculations = null;
        draft.save();
    }
}

// Utility functions
const utils = {
    showToast(message) {
        const toast = document.getElementById('toast');
        toast.innerText = message;
        toast.classList.add('show');
        setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    },

    getWindDirection(degrees) {
        const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
        const index = Math.round(degrees / 45) % 8;
        return directions[index];
    },

    convertDMSToDD(degrees, minutes, seconds, direction) {
        let dd = degrees + minutes / 60 + seconds / (60 * 60);
        if (direction == "S" || direction == "W") {
            dd = dd * -1;
        }
        return dd;
    }
}

// Initialize the application
const app = new IceObservationApp();