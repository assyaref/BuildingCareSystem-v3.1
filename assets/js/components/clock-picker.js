const ClockPicker=(function(){
  "use strict";
  const TZ='Asia/Jakarta';
  function pad2(n){return String(n).padStart(2,'0');}
  function normalizeTime24(raw){
    if(raw===undefined||raw===null||raw==='')return'';
    let s=String(raw).trim().replace(/\./g,':').replace(/\s+/g,' ');
    const m=s.match(/^(\d{1,2}):(\d{2})/);
    if(!m)return'';
    const h=parseInt(m[1],10),mi=parseInt(m[2],10);
    if(!(h>=0&&h<=23&&mi>=0&&mi<=59))return'';
    return pad2(h)+':'+pad2(mi);
  }
  function createPanel(opts){
    const o=Object.assign({value:'',onSelect:null,onCancel:null,placeholder:'HH:mm'},opts||{});
    let current=normalizeTime24(o.value)||'09:00';
    const [curH,curM]=current.split(':').map(Number);
    let mode='hour';
    let selH=curH,selM=curM;
    const overlay=document.createElement('div');
    overlay.className='cp-overlay';
    overlay.innerHTML=`
      <div class="cp-panel" role="dialog" aria-modal="true" aria-label="Pilih waktu">
        <div class="cp-header">
          <div class="cp-head-info">
            <div class="cp-eyebrow">Pilih Waktu</div>
            <div class="cp-title">Pilih Waktu</div>
            <div class="cp-sub">Format 24 jam (WIB)</div>
          </div>
          <button type="button" class="cp-close" aria-label="Tutup">&times;</button>
        </div>
        <div class="cp-body">
          <div class="cp-modes" role="radiogroup" aria-label="Mode pilihan">
            <button type="button" class="cp-mode-btn active" data-mode="hour" role="radio" aria-checked="true">Jam</button>
            <button type="button" class="cp-mode-btn" data-mode="minute" role="radio" aria-checked="false">Menit</button>
          </div>
          <div class="cp-preview">
            <div class="cp-preview-big" id="cpTime">${pad2(curH)}:${pad2(curM)}</div>
            <div class="cp-preview-label" id=cpLabel>Waktu dipilih</div>
          </div>
          <div class="cp-grid" id="cpGrid"></div>
          <div class="cp-note" id="cpNote">Pilih jam, kemudian pilih menit</div>
        </div>
        <div class="cp-footer">
          <button type="button" class="cp-btn cp-btn-cancel" id="cpCancel">Batal</button>
          <button type="button" class="cp-btn cp-btn-close" id="cpClose">Close</button>
          <button type="button" class="cp-btn cp-btn-save" id="cpSave">Simpan</button>
        </div>
      </div>
    `;
    const gridEl=overlay.querySelector('#cpGrid');
    const timeEl=overlay.querySelector('#cpTime');
    const labelEl=overlay.querySelector('#cpLabel');
    const noteEl=overlay.querySelector('#cpNote');
    const hourBtn=overlay.querySelector('[data-mode="hour"]');
    const minBtn=overlay.querySelector('[data-mode="minute"]');
    const okBtn=overlay.querySelector('#cpSave');
    const cancelBtn=overlay.querySelector('#cpCancel');
    const closeBtn=overlay.querySelector('#cpClose');
    function renderGrid(){
      gridEl.innerHTML='';
      const vals = mode==='hour'? (()=>{const a=[];for(let h=0;h<24;h++)a.push(pad2(h));return a;})() : (()=>{const a=[];for(let m=0;m<60;m+=5)a.push(pad2(m));return a;})();
      const selected = mode==='hour'? selH : selM;
      vals.forEach(v=>{
        const btn=document.createElement('button');
        btn.type='button';
        btn.className='cp-digit'+(Number(v)===selected?' active':'');
        btn.textContent=v;
        btn.setAttribute('aria-label',(mode==='hour'?'Jam':'Menit')+' '+v);
        btn.addEventListener('click',()=>{
          if(mode==='hour'){selH=Number(v);}else{selM=Number(v);}
          timeEl.textContent=pad2(selH)+':'+pad2(selM);
          renderGrid();
        });
        gridEl.appendChild(btn);
      });
      noteEl.textContent=mode==='hour'?'Pilih jam, kemudian pilih menit':'Pilih menit, kemudian klik Simpan';
      labelEl.textContent=mode==='hour'?'Jam':'Menit';
    }
    function open(){
      document.body.appendChild(overlay);
      document.body.style.overflow='hidden';
      requestAnimationFrame(()=>overlay.classList.add('show'));
      renderGrid();
    }
    function close(){
      overlay.classList.remove('show');
      document.body.style.overflow='';
      setTimeout(()=>{overlay.remove();},300);
    }
    hourBtn.addEventListener('click',()=>{if(mode!=='hour'){mode='hour';hourBtn.classList.add('active');hourBtn.setAttribute('aria-checked','true');minBtn.classList.remove('active');minBtn.setAttribute('aria-checked','false');renderGrid();}});
    minBtn.addEventListener('click',()=>{if(mode!=='minute'){mode='minute';hourBtn.classList.remove('active');hourBtn.setAttribute('aria-checked','false');minBtn.classList.add('active');minBtn.setAttribute('aria-checked','true');renderGrid();}});
    okBtn.addEventListener('click',()=>{if(o.onSelect)o.onSelect(current);close();});
    cancelBtn.addEventListener('click',()=>{if(o.onCancel)o.onCancel();close();});
    closeBtn.addEventListener('click',()=>{if(o.onCancel)o.onCancel();close();});
    overlay.addEventListener('click',e=>{if(e.target===overlay){if(o.onCancel)o.onCancel();close();}});
    return{open:open,close:close,setValue:(v)=>{current=normalizeTime24(v)||current;const [h,m]=current.split(':').map(Number);selH=h||0;selM=m||0;renderGrid();}};
  }
  function attach(inputEl,opts){
    if(!inputEl)return null;
    inputEl.setAttribute('readonly','readonly');
    const trigger=document.createElement('button');
    trigger.type='button';
    trigger.className='cp-trigger';
    trigger.innerHTML='<svg class="cp-icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M12 6v6l4 2" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>';
    trigger.setAttribute('aria-label','Pilih waktu');
    inputEl.parentNode.insertBefore(trigger,inputEl.nextSibling);
    let picker=null;
    function openPicker(){
      if(picker)picker.close();
      picker=createPanel(Object.assign({},oDefaults(opts),{value:inputEl.value,onSelect:(val)=>{inputEl.value=val;inputEl.dispatchEvent(new Event('change',{bubbles:true}));},onCancel:()=>{picker=null;}}));
      picker.open();
    }
    trigger.addEventListener('click',openPicker);
    inputEl.addEventListener('click',openPicker);
    inputEl.addEventListener('focus',openPicker);
    return{destroy:()=>{trigger.remove();picker&&picker.close();}};
  }
  function oDefaults(opts){return Object.assign({value:'',onSelect:null,onCancel:null,placeholder:'HH:mm'},opts||{});}
  return{attach:attach,create:createPanel,normalizeTime24:normalizeTime24};
})();
window.ClockPicker=ClockPicker;
