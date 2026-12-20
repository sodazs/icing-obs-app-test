const transfer = {
    records() { return JSON.parse(localStorage.getItem(STORAGE_KEY)||'[]'); },
    init() {
        const by=id=>document.getElementById(id);
        by('version-label').textContent=TEST_MODE?' · V2.1.3 测试':' · V2.1.3';
        by('export-hint').textContent=(TEST_MODE?'测试数据与正式数据隔离。':'数据仅保存在本机。')+(/MicroMessenger/i.test(navigator.userAgent)?' 微信无法下载时，请备份后在系统浏览器恢复。':' 建议定期备份。');
        by('copy-table-btn').onclick=()=>this.table();
        by('backup-btn').onclick=()=>archive.open('backup');
        by('backup-copy-btn').onclick=()=>this.backup();
        by('restore-btn').onclick=()=>this.open('恢复数据','粘贴完整备份。合并时保留本机同 ID 记录，不覆盖。','',true);
        by('transfer-close').onclick=()=>{by('transfer-panel').hidden=true;by('transfer-text').value='';};
        by('transfer-copy').onclick=async()=>{
            const field=by('transfer-text');
            try { await navigator.clipboard.writeText(field.value); utils.showToast('已复制，请妥善保管'); }
            catch(e) { field.focus();field.select();try {if(document.execCommand('copy')){utils.showToast('已复制');return;}}catch(_){} utils.showToast('请长按文本手动复制'); }
        };
        by('transfer-import').onclick=async()=>{try {const result=await this.restore(by('transfer-text').value);storage.loadHistory();utils.showToast(`恢复 ${result.added} 条，跳过 ${result.skipped} 条`);by('transfer-panel').hidden=true;by('transfer-text').value='';}catch(e){alert('恢复失败：'+e.message);}};
    },
    open(title,help,value,importing=false) {
        const by=id=>document.getElementById(id);
        by('transfer-title').textContent=title;by('transfer-help').textContent=help;
        by('transfer-text').value=value;by('transfer-text').readOnly=!importing;
        by('transfer-import').hidden=!importing;by('transfer-copy').hidden=importing;
        by('transfer-panel').hidden=false;by('transfer-text').focus();
    },
    async backup(help='复制完整备份（含照片）。仅在受信任设备间传递，不要公开分享。') {
        try{this.open('备份数据',help,JSON.stringify({app:'icing-obs-app',version:1,records:await photos.portable(this.records())}));}catch(e){alert(e.message);}
    },
    table() {
        const rows=exportRows(archive.selected());if(!rows.length){utils.showToast('无数据可复制');return;}
        const cell=v=>{let s=String(v??'').replace(/[\t\r\n]/g,' ');return /^[=+@-]/.test(s)&&!/^[-+]?\d+(\.\d+)?$/.test(s)?"'"+s:s;};
        this.open('复制表格','复制后粘贴到 WPS 或 Excel。若 Excel 库未加载，也可使用此方式。',[Object.keys(rows[0]),...rows.map(Object.values)].map(r=>r.map(cell).join('\t')).join('\n'));
    },
    async restore(text) {
        const data=JSON.parse(text);
        if(data?.app!=='icing-obs-app'||data.version!==1||!Array.isArray(data.records))throw Error('不是支持的备份格式');
        const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
        for(const r of data.records){
            if(!obj(r)||!Number.isSafeInteger(r.id)||typeof r.timestamp!=='string'||!Number.isFinite(Date.parse(r.timestamp))||typeof r.iceType!=='string'||!['location','env','measurements','results'].every(k=>obj(r[k]))||!['density','standardThickness','netWeight'].every(k=>Number.isFinite(r.results[k]))|| (r.images!==undefined&&(!Array.isArray(r.images)||!r.images.every(x=>typeof x==='string'&&/^data:image\/(jpeg|png|webp|gif);base64,/i.test(x)))))throw Error('存在无效记录，未写入任何数据');
        }
        const current=this.records(), ids=new Set(current.map(r=>r.id));let added=0;
        for(const r of data.records){if(!ids.has(r.id)){if(r.photoCount && (!r.images || r.images.length!==r.photoCount))throw Error('备份缺少照片');const copy={...r};const list=r.images||(r.image?[r.image]:[]);delete copy.images;delete copy.image;delete copy.photoCount;if(list.length){await photos.put(r.id,list);copy.photoCount=list.length;}current.push(copy);ids.add(r.id);added++;}}
        current.sort((a,b)=>Date.parse(b.timestamp)-Date.parse(a.timestamp));
        localStorage.setItem(STORAGE_KEY,JSON.stringify(current));return {added,skipped:data.records.length-added};
    }
};

// Independent initialization, even if the main application fails.
function initTransferTools() {
    try { transfer.init(); } catch (error) {
        console.error('Transfer initialization failed', error);
        const hint = document.getElementById('export-hint');
        if (hint) hint.textContent = '数据工具初始化失败：' + error.message;
    }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initTransferTools);
else initTransferTools();
