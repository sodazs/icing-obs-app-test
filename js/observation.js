const observation = {
 by(id){return document.getElementById(id);},
 init(){this.by('object-options').addEventListener('click',e=>{const b=e.target.closest('[data-object]');if(b){if(this.object!==b.dataset.object)app.objectChanged=true;this.choose(b.dataset.object);draft.save();}});this.by('height-options').addEventListener('click',e=>{const b=e.target.closest('[data-height]');if(b){this.setHeight(b.dataset.height,'快捷估算');draft.save();}});this.by('obs-height').addEventListener('input',()=>{this.heightSource='手动输入';this.paint();});this.by('height-unknown').onclick=()=>{this.setHeight('','');draft.save();};this.by('altitude').addEventListener('input',()=>{this.altitudeSource=this.by('altitude').value===''?'':'手动输入';this.by('altitude-source').textContent=this.altitudeSource;});this.reset();},
 choose(v){this.object=v;this.by('object-note-wrap').hidden=v!=='其他';let h=({'观测架':'1.5','树枝':'2','拉线':'2'})[v]||'';if(v==='观测架'){try{const saved=localStorage.getItem(STORAGE_KEY+'_rackHeight');if(saved!==null)h=saved;}catch(e){}}this.setHeight(h,h===''?'':'默认参考');},
 setHeight(v,source){this.by('obs-height').value=v;this.heightSource=source;this.paint();},
 paint(){document.querySelectorAll('[data-object]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.object===this.object)));document.querySelectorAll('[data-height]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.height===this.by('obs-height').value)));},
 altitude(v){if(this.altitudeSource==='手动输入')return;const ok=typeof v==='number'&&Number.isFinite(v);this.by('altitude').value=ok?String(Math.round(v*10)/10):'';this.altitudeSource=ok?'手机定位（高程基准未核实）':'';this.by('altitude-source').textContent=this.altitudeSource;},
 number(id,nonnegative=false){const s=this.by(id).value.trim(),n=Number(s);return s!==''&&Number.isFinite(n)&&(!nonnegative||n>=0)?n:null;},
 data(){const height=this.number('obs-height',true);return {object:this.object, note:this.object==='其他'?this.by('object-note').value.trim():'',height,heightSource:height===null?'':this.heightSource};},
 remember(data){if(data.object==='观测架'&&data.height!==null){try{localStorage.setItem(STORAGE_KEY+'_rackHeight',String(data.height));}catch(e){}}},
 reset(){this.by('object-note').value='';this.by('altitude').value='';this.altitudeSource='';this.by('altitude-source').textContent='';this.choose('观测架');}
};
