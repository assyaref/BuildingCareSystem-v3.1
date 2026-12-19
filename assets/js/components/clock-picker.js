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
    const optsNorm=Object.assign({value:'',onSelect:null,onCancel:null,placeholder:'HH:mm'},opts||{});
    let current=normalizeTime24(optsNorm.value)||'09:00';
    const [curH,curM]=current.split(':').map(Number);
    let mode='hour';
    let selH=curH,selM=curM;
    const overlay=document.createElement('div');
    overlay.className='clock-picker-overlay';
    overlay.innerHTML=`
      <div class="clock-picker-panel">
        <div class="clock-picker-header">
          <div><div class="clock-picker-title">Pilih Waktu</div><div class="clock-picker-sub">Format 24 jam (WIB)</div></div>
          <button class="clock-picker-close" aria-label="Tutup"><i class="fa-solid fa-xmark"></i></button>
        </div>
        <div class="clock-picker-body">
          <div class="clock-picker-mode">
            <button type="button" class="clock-picker-mode-btn active" data-mode="hour">Jam</button>
            <button type="button" class="clock-picker-mode-btn" data-mode="minute">Menit</button>
          </div>
          <div class="clock-picker-selected">
            <div class="clock-picker-selected-big" id="cpSelectedTime">${pad2(curH)}:${pad2(curM)}</div>
            <div class="clock-picker-selected-label" id="cpSelectedLabel">Waktu dipilih</div>
          </div>
          <div class="clock-picker-face">
            <div class="clock-picker-center" id="cpCenter"></div>
            <div class="clock-picker-hand" id="cpHand"></div>
            <div class="clock-picker-dot"></div>
            <div id="cpDigits"></div>
          </div>
          <div class="clock-picker-note" id="cpNote">Pilih jam, kemudian pilih menit</div>
        </div>
        <div class="clock-picker-footer">
          <button type="button" class="clock-picker-trigger" id="cpCancel">Batal</button>
          <button type="button" class="clock-picker-trigger" id="cpOk" style="background:#2563eb;color:#fff;border-color:#2563eb">Simpan</button>
        </div>
      </div>
    `;
    const digitsEl=overlay.querySelector('#cpDigits');
    const handEl=overlay.querySelector('#cpHand');
    const centerEl=overlay.querySelector('#cpCenter');
    const timeEl=overlay.querySelector('#cpSelectedTime');
    const labelEl=overlay.querySelector('#cpSelectedLabel');
    const noteEl=overlay.querySelector('#cpNote');
    const hourBtn=overlay.querySelector('[data-mode="hour"]');
    const minBtn=overlay.querySelector('[data-mode="minute"]');
    const okBtn=overlay.querySelector('#cpOk');
    const cancelBtn=overlay.querySelector('#cpCancel');
    const closeBtn=overlay.querySelector('.clock-picker-close');
    function renderDigits(){
      digitsEl.innerHTML='';
      const radius=112;
      if(mode==='hour'){
        for(let h=0;h<24;h++){
          const ang=angleForHour(h);
          const p=positionForAngle(ang,radius);
          const btn=document.createElement('button');
          btn.type='button';
          btn.className='clock-picker-digit'+(h===selH?' active':'');
          btn.textContent=pad2(h);
          btn.style.left=(p.x-14)+'px';
          btn.style.top=(p.y-14)+'px';
          btn.setAttribute('aria-label','Jam '+pad2(h));
          btn.addEventListener('click',()=>{selH=h;selectHour();});
          digitsEl.appendChild(btn);
        }
        handEl.style.transform='translate(-50%,-100%) rotate('+angleForHour(selH)+'deg)';
        noteEl.textContent='Pilih jam, kemudian pilih menit';
        labelEl.textContent='Jam';
      }else{
        for(let m=0;m<60;m+=5){
          const ang=angleForMinute(m);
          const p=positionForAngle(ang,radius*0.72);
          const btn=document.createElement('button');
          btn.type='button';
          btn.className='clock-picker-digit'+(m===selM?' active':'')+(m===selM?'':'');
          btn.textContent=pad2(m);
          btn.style.left=(p.x-14)+'px';
          btn.style.top=(p.y-14)+'px';
          btn.setAttribute('aria-label','Menit '+pad2(m));
          btn.addEventListener('click',()=>{selM=m;selectMinute();});
          digitsEl.appendChild(btn);
        }
        handEl.style.transform='translate(-50%,-100%) rotate('+angleForMinute(selM)+'deg)';
        noteEl.textContent='Pilih menit, kemudian klik Simpan';
        labelEl.textContent='Menit';
      }
      timeEl.textContent=pad2(selH)+':'+pad2(selM);
    }
    function selectHour(){
      mode='minute';
      hourBtn.classList.remove('active');minBtn.classList.add('active');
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
      setTimeout(()=>{overlay.remove();},300);
    }
    hourBtn.addEventListener('click',()=>{if(mode!=='hour'){mode='hour';hourBtn.classList.add('active');minBtn.classList.remove('active');renderDigits();}});
    minBtn.addEventListener('click',()=>{if(mode!=='minute'){mode='minute';hourBtn.classList.remove('active');minBtn.classList.add('active');renderDigits();}});
    okBtn.addEventListener('click',()=>{if(optsNorm.onSelect)optsNorm.onSelect(current);close();});
    cancelBtn.addEventListener('click',()=>{if(optsNorm.onCancel)optsNorm.onCancel();close();});
    closeBtn.addEventListener('click',()=>{if(optsNorm.onCancel)optsNorm.onCancel();close();});
    overlay.addEventListener('click',e=>{if(e.target===overlay){if(optsNorm.onCancel)optsNorm.onCancel();close();}});
    return{open:open,close:close,setValue:(v)=>{current=normalizeTime24(v)||current;const [h,m]=current.split(':').map(Number);selH=h||0;selM=m||0;renderDigits();}};
  }
  function attach(inputEl,opts){
    if(!inputEl)return null;
    inputEl.setAttribute('readonly','readonly');
    const trigger=document.createElement('button');
    trigger.type='button';
    trigger.className='clock-picker-trigger';
    trigger.innerHTML='<i class="fa-regular fa-clock"></i>';
    trigger.setAttribute('aria-label','Pilih waktu');
    inputEl.parentNode.insertBefore(trigger,inputEl.nextSibling);
    let picker=null;
    function openPicker(){
      if(picker)picker.close();
      picker=createPanel(Object.assign({},opts,{value:inputEl.value,onSelect:(val)=>{inputEl.value=val;inputEl.dispatchEvent(new Event('change',{bubbles:true}));},onCancel:()=>{picker=null;}}));
      picker.open();
    }
    trigger.addEventListener('click',openPicker);
    inputEl.addEventListener('click',openPicker);
    inputEl.addEventListener('focus',openPicker);
    return{destroy:()=>{trigger.remove();picker&&picker.close();}};
  }
  return{attach:attach,create:createPanel,normalizeTime24:normalizeTime24};
})();
window.ClockPicker=ClockPicker;
