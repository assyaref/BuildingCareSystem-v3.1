const WheelTimePicker=(function(){
  "use strict";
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
  function hoursList(){ const a=[]; for(let h=0;h<24;h++)a.push(pad2(h)); return a; }
  function minutesList(step){ const a=[]; for(let m=0;m<60;m+=Math.max(1,step||1))a.push(pad2(m)); return a; }
  const ITEM_H=44;
  function createPanel(opts){
    const o=Object.assign({value:'',onSelect:null,onCancel:null,minuteStep:1},opts||{});
    const step=Math.max(1,Math.min(60,parseInt(o.minuteStep,10)||1));
    let current=normalizeTime24(o.value)||'09:00';
    let selH=Number(current.split(':')[0]||9), selM=Number(current.split(':')[1]||0);
    const hours=hoursList();
    const minutes=minutesList(step);
    const overlay=document.createElement('div');
    overlay.className='wtp-overlay';
    overlay.setAttribute('aria-hidden','true');
    overlay.innerHTML=`
      <div class="wtp-panel" role="dialog" aria-modal="true" aria-label="Pilih waktu">
        <div class="wtp-header">
          <div class="wtp-head-info">
            <div class="wtp-eyebrow">Pilih Waktu</div>
            <div class="wtp-title">Pilih Waktu</div>
            <div class="wtp-sub">Format 24 jam (WIB)</div>
          </div>
          <button type="button" class="wtp-close" aria-label="Tutup">&times;</button>
        </div>
        <div class="wtp-body">
          <div class="wtp-preview">
            <div class="wtp-preview-big" id="wtpTime">${pad2(selH)}:${pad2(selM)}</div>
            <div class="wtp-preview-label">Waktu dipilih</div>
          </div>
          <div class="wtp-wheel-wrap" role="listbox" aria-label="Pilih jam dan menit">
            <div class="wtp-column"><div class="wtp-label">Jam</div><div class="wtp-wheel" id="wtpWheelHour"></div></div>
            <div class="wtp-divider">:</div>
            <div class="wtp-column"><div class="wtp-label">Menit</div><div class="wtp-wheel" id="wtpWheelMinute"></div></div>
          </div>
        </div>
        <div class="wtp-footer">
          <button type="button" class="wtp-btn wtp-btn-cancel">Batal</button>
          <button type="button" class="wtp-btn wtp-btn-save">Simpan</button>
        </div>
      </div>
    `;
    const hourEl=overlay.querySelector('#wtpWheelHour');
    const minEl=overlay.querySelector('#wtpWheelMinute');
    const timeEl=overlay.querySelector('#wtpTime');
    const okBtn=overlay.querySelector('.wtp-btn-save');
    const cancelBtn=overlay.querySelector('.wtp-btn-cancel');
    const closeBtn=overlay.querySelector('.wtp-close');
    let rf=null, lock=false;
    let hourItems=[], minItems=[];
    function build(wheelEl, values, selected){
      wheelEl.innerHTML='';
      const frag=document.createDocumentFragment();
      values.forEach(v=>{
        const btn=document.createElement('button');
        btn.type='button';
        btn.className='wtp-item'+(v===selected?' selected':'');
        btn.textContent=v;
        btn.setAttribute('role','option');
        btn.setAttribute('aria-selected', v===selected?'true':'false');
        btn.dataset.value=v;
        btn.addEventListener('click',()=>{ setKindValue(wheelEl, values, v, true); });
        frag.appendChild(btn);
      });
      wheelEl.appendChild(frag);
      return Array.from(wheelEl.querySelectorAll('.wtp-item'));
    }
    function centerScrollTop(wheelEl, item){
      return Math.max(0, item.offsetTop - wheelEl.clientHeight/2 + item.offsetHeight/2);
    }
    function render(){
      hourItems.forEach(it=>{ const s=it.dataset.value===pad2(selH); it.classList.toggle('selected',s); it.setAttribute('aria-selected',s?'true':'false'); });
      minItems.forEach(it=>{ const s=it.dataset.value===pad2(selM); it.classList.toggle('selected',s); it.setAttribute('aria-selected',s?'true':'false'); });
      timeEl.textContent=pad2(selH)+':'+pad2(selM);
      lock=true;
      const hItem=hourItems.find(it=>it.dataset.value===pad2(selH));
      const mItem=minItems.find(it=>it.dataset.value===pad2(selM));
      if(hItem) hourEl.scrollTop=centerScrollTop(hourEl,hItem);
      if(mItem) minEl.scrollTop=centerScrollTop(minEl,mItem);
      requestAnimationFrame(()=>{ lock=false; });
    }
    function nearestIndex(wheelEl, values){
      const center=wheelEl.scrollTop+wheelEl.clientHeight/2;
      let index=Math.round((center-ITEM_H/2)/ITEM_H);
      if(index<0)index=0; if(index>values.length-1)index=values.length-1;
      return index;
    }
    function setKindValue(wheelEl, values, value, snap){
      if(wheelEl===hourEl){ selH=Number(value); }
      else { selM=Number(value); }
      render();
    }
    function onScroll(wheelEl, items, values, kind){
      if(lock) return;
      if(rf) cancelAnimationFrame(rf);
      rf=requestAnimationFrame(()=>{
        lock=true;
        const idx=nearestIndex(wheelEl, values);
        const v=values[idx];
        if(kind==='hour'){ if(selH!==Number(v)) selH=Number(v); }
        else { if(selM!==Number(v)) selM=Number(v); }
        render();
        lock=false;
      });
    }
    function onHourScroll(){ onScroll(hourEl,hourItems,hours,'hour'); }
    function onMinScroll(){ onScroll(minEl,minItems,minutes,'minute'); }
    function open(){
      document.body.appendChild(overlay);
      document.body.style.overflow='hidden';
      overlay.setAttribute('aria-hidden','false');
      requestAnimationFrame(()=>overlay.classList.add('show'));
      hourItems=build(hourEl,hours,pad2(selH));
      minItems=build(minEl,minutes,pad2(selM));
      render();
      hourEl.addEventListener('scroll',onHourScroll,{passive:true});
      minEl.addEventListener('scroll',onMinScroll,{passive:true});
      let kindFocus='hour';
      function onKey(e){
        if(e.key==='Escape'){ cancel(); return; }
        if(kindFocus==='hour'){
          if(e.key==='ArrowUp'){ e.preventDefault(); selH=(selH+23)%24; render(); }
          if(e.key==='ArrowDown'){ e.preventDefault(); selH=(selH+1)%24; render(); }
        }else{
          if(e.key==='ArrowUp'){ e.preventDefault(); selM=(selM+minutes.length-1)%minutes.length; render(); }
          if(e.key==='ArrowDown'){ e.preventDefault(); selM=(selM+1)%minutes.length; render(); }
        }
      }
      hourEl.addEventListener('focus',()=>{kindFocus='hour';});
      minEl.addEventListener('focus',()=>{kindFocus='minute';});
      overlay.addEventListener('keydown',onKey);
      overlay._keyHandler=onKey;
    }
    function close(){
      overlay.classList.remove('show');
      overlay.setAttribute('aria-hidden','true');
      document.body.style.overflow='';
      hourEl.removeEventListener('scroll',onHourScroll);
      minEl.removeEventListener('scroll',onMinScroll);
      overlay.removeEventListener('keydown',overlay._keyHandler);
      setTimeout(()=>{overlay.remove();},300);
    }
    function cancel(){ if(o.onCancel)o.onCancel(); close(); }
    function save(){ if(o.onSelect)o.onSelect(pad2(selH)+':'+pad2(selM)); close(); }
    okBtn.addEventListener('click',save);
    cancelBtn.addEventListener('click',cancel);
    closeBtn.addEventListener('click',cancel);
    overlay.addEventListener('click',e=>{ if(e.target===overlay) cancel(); });
    return{open:open,close:close,cancel:cancel,save:save,setValue:(v)=>{current=normalizeTime24(v)||current; const p=current.split(':'); selH=Number(p[0]||9); selM=Number(p[1]||0);}};
  }
  function attach(inputEl,opts){
    if(!inputEl)return null;
    inputEl.setAttribute('readonly','readonly');
    inputEl.setAttribute('placeholder','HH:mm');
    inputEl.setAttribute('inputmode','numeric');
    inputEl.setAttribute('maxlength','5');
    inputEl.autocomplete='off';
    const trigger=document.createElement('button');
    trigger.type='button';
    trigger.className='wtp-trigger';
    trigger.innerHTML='<svg class="wtp-icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M12 6v6l4 2" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>';
    trigger.setAttribute('aria-label','Pilih waktu');
    inputEl.parentNode.insertBefore(trigger,inputEl.nextSibling);
    let picker=null;
    function openPicker(){
      if(picker)picker.close();
      picker=createPanel(Object.assign({},opts||{},{value:inputEl.value,onSelect:(val)=>{inputEl.value=val;inputEl.dispatchEvent(new Event('change',{bubbles:true}));},onCancel:()=>{picker=null;}}));
      picker.open();
    }
    trigger.addEventListener('click',openPicker);
    inputEl.addEventListener('click',openPicker);
    inputEl.addEventListener('focus',openPicker);
    return{destroy:()=>{trigger.remove();picker&&picker.close();}};
  }
  return{attach:attach,create:createPanel,normalizeTime24:normalizeTime24};
})();
window.WheelTimePicker=WheelTimePicker;
