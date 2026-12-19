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
  function angleForHour(h){return (h/24)*360;}
  function angleForMinute(m){return (m/60)*360;}
  function positionForAngle(angleDeg,radius){
    const rad=(angleDeg-90)*Math.PI/180;
    return {x:Math.round(radius+Math.cos(rad)*radius),y:Math.round(radius+Math.sin(rad)*radius)};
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
        <div class="cp-glow"></div>
        <div class="cp-header">
          <div class="cp-head-info">
            <div class="cp-eyebrow">Intelligence Dashboard</div>
            <div class="cp-title">Pilih Waktu</div>
            <div class="cp-sub">Format 24 jam (WIB)</div>
          </div>
          <button type="button" class="cp-close" aria-label="Tutup">&times;</button>
        </div>
        <div class="cp-body">
          <div class="cp-modes" role="radiogroup" aria-label="Mode pilihan">
            <button type="button" class="cp-mode-btn active" data-mode="hour" role="radio" aria-checked="true"><span class="cp-sr">Jam</span><svg class="cp-icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M12 6v6l4 2" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg><span>Jam</span></button>
            <button type="button" class="cp-mode-btn" data-mode="minute" role="radio" aria-checked="false"><span class="cp-sr">Menit</span><svg class="cp-icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M12 6v6l4 2" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><path d="M12 12h.01" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg><span>Menit</span></button>
          </div>
          <div class="cp-preview">
            <div class="cp-preview-big" id="cpTime">${pad2(curH)}:${pad2(curM)}</div>
            <div class="cp-preview-label" id="cpLabel">Waktu dipilih</div>
          </div>
          <div class="cp-face" id="cpFace">
            <div class="cp-center" id="cpCenter"><div class="cp-center-core"></div></div>
            <div class="cp-hand" id="cpHand"><div class="cp-hand-cap"></div></div>
            <div id="cpDigits"></div>
          </div>
          <div class="cp-note" id="cpNote">Pilih jam, kemudian pilih menit</div>
        </div>
        <div class="cp-footer">
          <button type="button" class="cp-btn cp-btn-cancel" id="cpCancel">Batal</button>
          <button type="button" class="cp-btn cp-btn-save" id="cpSave">Simpan</button>
        </div>
      </div>
    `;
    const digitsEl=overlay.querySelector('#cpDigits');
    const handEl=overlay.querySelector('#cpHand');
    const timeEl=overlay.querySelector('#cpTime');
    const labelEl=overlay.querySelector('#cpLabel');
    const noteEl=overlay.querySelector('#cpNote');
    const hourBtn=overlay.querySelector('[data-mode="hour"]');
    const minBtn=overlay.querySelector('[data-mode="minute"]');
    const okBtn=overlay.querySelector('#cpSave');
    const cancelBtn=overlay.querySelector('#cpCancel');
    const closeBtn=overlay.querySelector('.cp-close');
    function renderDigits(){
      digitsEl.innerHTML='';
      const face=overlay.querySelector('#cpFace');
      const fSize=face.offsetWidth||300;
      const center=fSize/2;
      const handEl=overlay.querySelector('#cpHand');
      if(mode==='hour'){
        const digitRadius=fSize*0.42;
        for(let h=0;h<24;h++){
          const rad=(angleForHour(h)-90)*Math.PI/180;
          const btn=document.createElement('button');
          btn.type='button';
          btn.className='cp-digit'+(h===selH?' active':'');
          btn.textContent=pad2(h);
          btn.style.left=(center+Math.cos(rad)*digitRadius-18)+'px';
          btn.style.top=(center+Math.sin(rad)*digitRadius-18)+'px';
          btn.setAttribute('aria-label','Jam '+pad2(h));
          btn.setAttribute('role','button');
          btn.addEventListener('click',()=>{selH=h;selectHour();});
          digitsEl.appendChild(btn);
        }
        handEl.style.height=Math.round(digitRadius*0.92)+'px';
        handEl.style.transform='translate(-50%,-100%) rotate('+angleForHour(selH)+'deg)';
        noteEl.textContent='Pilih jam, kemudian pilih menit';
        labelEl.textContent='Jam';
      }else{
        const digitRadius=fSize*0.30;
        for(let m=0;m<60;m+=5){
          const rad=(angleForMinute(m)-90)*Math.PI/180;
          const btn=document.createElement('button');
          btn.type='button';
          btn.className='cp-digit'+(m===selM?' active':'');
          btn.textContent=pad2(m);
          btn.style.left=(center+Math.cos(rad)*digitRadius-18)+'px';
          btn.style.top=(center+Math.sin(rad)*digitRadius-18)+'px';
          btn.setAttribute('aria-label','Menit '+pad2(m));
          btn.setAttribute('role','button');
          btn.addEventListener('click',()=>{selM=m;selectMinute();});
          digitsEl.appendChild(btn);
        }
        handEl.style.height=Math.round(digitRadius*0.92)+'px';
        handEl.style.transform='translate(-50%,-100%) rotate('+angleForMinute(selM)+'deg)';
        noteEl.textContent='Pilih menit, kemudian klik Simpan';
        labelEl.textContent='Menit';
      }
      timeEl.textContent=pad2(selH)+':'+pad2(selM);
    }
    function selectHour(){
      mode='minute';
      hourBtn.classList.remove('active');hourBtn.setAttribute('aria-checked','false');
      minBtn.classList.add('active');minBtn.setAttribute('aria-checked','true');
      renderDigits();
    }
    function selectMinute(){
      current=pad2(selH)+':'+pad2(selM);
      timeEl.textContent=current;
    }
    function open(){
      document.body.appendChild(overlay);
      document.body.style.overflow='hidden';
      requestAnimationFrame(()=>overlay.classList.add('show'));
      renderDigits();
    }
    function close(){
      overlay.classList.remove('show');
      document.body.style.overflow='';
      setTimeout(()=>{overlay.remove();},320);
    }
    hourBtn.addEventListener('click',()=>{if(mode!=='hour'){mode='hour';hourBtn.classList.add('active');hourBtn.setAttribute('aria-checked','true');minBtn.classList.remove('active');minBtn.setAttribute('aria-checked','false');renderDigits();}});
    minBtn.addEventListener('click',()=>{if(mode!=='minute'){mode='minute';hourBtn.classList.remove('active');hourBtn.setAttribute('aria-checked','false');minBtn.classList.add('active');minBtn.setAttribute('aria-checked','true');renderDigits();}});
    okBtn.addEventListener('click',()=>{if(o.onSelect)o.onSelect(current);close();});
    cancelBtn.addEventListener('click',()=>{if(o.onCancel)o.onCancel();close();});
    closeBtn.addEventListener('click',()=>{if(o.onCancel)o.onCancel();close();});
    overlay.addEventListener('click',e=>{if(e.target===overlay){if(o.onCancel)o.onCancel();close();}});
    return{open:open,close:close,setValue:(v)=>{current=normalizeTime24(v)||current;const [h,m]=current.split(':').map(Number);selH=h||0;selM=m||0;renderDigits();}};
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
