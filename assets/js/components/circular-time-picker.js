const CircularTimePicker=(function(){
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
  function createPanel(opts){
    const o=Object.assign({value:'',onSelect:null,onCancel:null,input:null},opts||{});
    let current=normalizeTime24(o.value)||'09:30';
    let hour=Number(current.split(':')[0]||9);
    let minute=Number(current.split(':')[1]||30);
    let mode='hour';
    let isOpen=false;
    let closeTimer=null;

    const overlay=document.createElement('div');
    overlay.className='ctp-overlay';
    overlay.setAttribute('aria-hidden','true');
    overlay.innerHTML=`
      <div class="ctp" role="dialog" aria-modal="true" aria-label="Pilih waktu">
        <div class="header">
          <h2>Pilih Waktu</h2>
          <div class="ctp-head-meta">
            <span class="ctp-eyebrow">BCS / SCHEDULER</span>
            <button type="button" class="ctp-close" aria-label="Tutup">&times;</button>
          </div>
        </div>
        <div class="digital">
          <div class="time">
            <button type="button" id="ctpHourDisplay" class="active">${pad2(hour)}</button>
            <small>:</small>
            <button type="button" id="ctpMinuteDisplay">${pad2(minute)}</button>
          </div>
          <div class="timezone">WIB · UTC+07:00</div>
        </div>
        <div class="mode">
          <button type="button" id="ctpHourMode" class="active">JAM</button>
          <button type="button" id="ctpMinuteMode">MENIT</button>
        </div>
        <div class="clock" id="ctpClock">
          <div class="clock-center" id="ctpClockLabel">HOUR</div>
        </div>
        <div class="footer">
          <label for="ctpManualTime" class="ctp-label">INPUT MANUAL</label>
          <input id="ctpManualTime" type="time" value="${pad2(hour)}:${pad2(minute)}" step="60">
          <button type="button" class="confirm" id="ctpConfirm">Konfirmasi Waktu</button>
        </div>
        <div class="hint">Pilih angka pada lingkaran atau masukkan waktu manual.</div>
      </div>
    `;
    const clockEl=overlay.querySelector('#ctpClock');
    const hourDisplay=overlay.querySelector('#ctpHourDisplay');
    const minuteDisplay=overlay.querySelector('#ctpMinuteDisplay');
    const hourModeBtn=overlay.querySelector('#ctpHourMode');
    const minuteModeBtn=overlay.querySelector('#ctpMinuteMode');
    const clockLabel=overlay.querySelector('#ctpClockLabel');
    const manualTime=overlay.querySelector('#ctpManualTime');
    const confirmBtn=overlay.querySelector('#ctpConfirm');
    const closeBtn=overlay.querySelector('.ctp-close');

    function position(index,total,radius){
      const angle=index*360/total-90;
      const rad=angle*Math.PI/180;
      return { x:50+radius*Math.cos(rad), y:50+radius*Math.sin(rad) };
    }

    function render(){
      clockEl.querySelectorAll('.clock-number').forEach(el=>el.remove());

      hourDisplay.textContent=pad2(hour);
      minuteDisplay.textContent=pad2(minute);
      hourDisplay.classList.toggle('active',mode==='hour');
      minuteDisplay.classList.toggle('active',mode==='minute');
      hourModeBtn.classList.toggle('active',mode==='hour');
      minuteModeBtn.classList.toggle('active',mode==='minute');
      clockLabel.textContent=mode==='hour'?'HOUR':'MINUTE';

      const numbers=mode==='hour'
        ? Array.from({length:24},(_,i)=>i)
        : Array.from({length:12},(_,i)=>i*5);

      numbers.forEach(value=>{
        const isInner=mode==='hour'&&value>=12;
        const index=mode==='hour'
          ? (isInner?value-12:value)
          : value/5;
        const p=position(index,12,isInner?29:42);

        const btn=document.createElement('button');
        btn.type='button';
        btn.className='clock-number';
        if(isInner) btn.classList.add('inner');
        btn.textContent=pad2(value);
        btn.style.left=p.x+'%';
        btn.style.top=p.y+'%';
        btn.setAttribute('aria-label',(mode==='hour'?'Jam ':'Menit ')+pad2(value));
        btn.addEventListener('click',()=>{
          if(mode==='hour'){
            hour=value;
            mode='minute';
          } else {
            minute=value;
          }
          update();
        });
        clockEl.appendChild(btn);
      });

      const selected=mode==='hour'?hour:Math.round(minute/5);
      clockEl.style.setProperty('--angle',(selected*30)+'deg');
    }

    function update(){
      render();
      manualTime.value=pad2(hour)+':'+pad2(minute);
    }

    function syncFromManual(){
      if(!manualTime.value) return;
      const parts=manualTime.value.split(':').map(Number);
      if(parts.length<2) return;
      const h=parts[0], m=parts[1];
      if(!(h>=0&&h<=23&&m>=0&&m<=59)) return;
      hour=h; minute=m; mode='hour';
      update();
    }

    function save(){
      const result=pad2(hour)+':'+pad2(minute);
      if(o.input){ o.input.value=result; o.input.dispatchEvent(new Event('change',{bubbles:true})); }
      if(o.onSelect)o.onSelect(result);
      close();
    }
    function cancel(){ if(o.onCancel)o.onCancel(); close(); }
    function close(){
      isOpen=false;
      overlay.classList.remove('show');
      overlay.setAttribute('aria-hidden','true');
      document.body.style.overflow='';
      clearTimeout(closeTimer);
      closeTimer=setTimeout(()=>{overlay.remove();},250);
    }
    function open(){
      clearTimeout(closeTimer);
      closeTimer=null;
      if(overlay.isConnected) overlay.remove();
      document.body.appendChild(overlay);
      document.body.style.overflow='hidden';
      overlay.setAttribute('aria-hidden','false');
      isOpen=true;
      update();
      requestAnimationFrame(()=>overlay.classList.add('show'));
      requestAnimationFrame(()=>{ hourDisplay.focus(); });
    }
    function setValue(v){
      current=normalizeTime24(v)||current;
      const p=current.split(':');
      hour=Number(p[0]||9); minute=Number(p[1]||0); mode='hour';
      if(isOpen) update();
    }
    function onKey(e){
      if(!isOpen) return;
      if(e.key==='Escape'){ e.preventDefault(); cancel(); }
      if(e.key==='Tab'){
        const f=overlay.querySelectorAll('button,input');
        if(f.length){
          const first=f[0], last=f[f.length-1];
          if(e.shiftKey&&document.activeElement===first){ e.preventDefault(); last.focus(); }
          else if(!e.shiftKey&&document.activeElement===last){ e.preventDefault(); first.focus(); }
        }
      }
    }

    // Register handlers ONCE (overlay is reused across open/close cycles)
    hourDisplay.addEventListener('click',()=>{ mode='hour'; update(); });
    minuteDisplay.addEventListener('click',()=>{ mode='minute'; update(); });
    hourModeBtn.addEventListener('click',()=>{ mode='hour'; update(); });
    minuteModeBtn.addEventListener('click',()=>{ mode='minute'; update(); });
    manualTime.addEventListener('change',syncFromManual);
    confirmBtn.addEventListener('click',save);
    closeBtn.addEventListener('click',cancel);
    overlay.addEventListener('click',e=>{ if(isOpen&&e.target===overlay) cancel(); });
    overlay.addEventListener('keydown',onKey);

    return{open:open,close:close,cancel:cancel,save:save,setValue:setValue};
  }
  function attach(inputEl,opts){
    if(!inputEl)return null;
    if(inputEl.dataset.ctpBound==='1') return null;
    inputEl.dataset.ctpBound='1';
    inputEl.setAttribute('readonly','readonly');
    inputEl.setAttribute('placeholder','HH:mm');
    inputEl.setAttribute('inputmode','numeric');
    inputEl.setAttribute('maxlength','5');
    inputEl.autocomplete='off';
    const trigger=document.createElement('button');
    trigger.type='button';
    trigger.className='ctp-trigger';
    trigger.innerHTML='<svg viewBox="0 0 24 24" width="16" height="16"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M12 6v6l4 2" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>';
    trigger.setAttribute('aria-label','Pilih waktu');
    inputEl.parentNode.insertBefore(trigger,inputEl.nextSibling);
    let picker=null;
    function openPicker(){
      if(!picker){
        picker=createPanel(Object.assign({},opts||{},{
          input:inputEl,
          value:inputEl.value,
          onSelect:(val)=>{},
          onCancel:()=>{picker=null;}
        }));
      } else {
        picker.setValue(inputEl.value);
      }
      picker.open();
    }
    trigger.addEventListener('click',openPicker);
    inputEl.addEventListener('click',openPicker);
    inputEl.addEventListener('focus',openPicker);
    return{destroy:()=>{delete inputEl.dataset.ctpBound;trigger.remove();picker&&picker.close();}};
  }
  return{attach:attach,create:createPanel,normalizeTime24:normalizeTime24};
})();
window.CircularTimePicker=CircularTimePicker;
