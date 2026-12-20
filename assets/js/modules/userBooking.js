"use strict";
const UserBookingModule=(()=>{
  const TAG="UserBooking";
  const state={user:{},rooms:[],bookings:[],availability:[],summary:{},selectedRoomId:"",filterStatus:"",settings:null,submitting:false,cancellingId:""};
  const $=id=>document.getElementById(id);
  function esc(s){return String(s??"").replace(/[&<>"']/g,m=>({ "&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;" }[m]));}
  const TZ='Asia/Jakarta';
  function fmtDate(d){ if(!d) return "-"; const dt=new Date(d); if(isNaN(dt)) return d; return dt.toLocaleDateString('id-ID',{day:'2-digit',month:'short',year:'numeric',timeZone:TZ}); }
  function normalizeTime24(raw){
    if(raw===undefined||raw===null||raw==='') return '';
    if(raw instanceof Date && !isNaN(raw)){
      const parts=new Intl.DateTimeFormat('en-GB',{timeZone:TZ,hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(raw);
      const hh=parts.find(p=>p.type==='hour')?.value||'00'; const mm=parts.find(p=>p.type==='minute')?.value||'00';
      return String(hh).padStart(2,'0')+':'+String(mm).padStart(2,'0');
    }
    let s=String(raw).trim().replace(/\./g,':').replace(/\s+/g,' ');
    const ampm=s.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AaPp][Mm])$/);
    let h,m;
    if(ampm){ h=parseInt(ampm[1],10); m=parseInt(ampm[2],10); const ap=ampm[4].toUpperCase(); if(ap==='PM'&&h<12) h+=12; if(ap==='AM'&&h===12) h=0; }
    else { const mm=s.match(/^(\d{1,2}):(\d{2})/); if(!mm) return ''; h=parseInt(mm[1],10); m=parseInt(mm[2],10); }
    if(!(h>=0&&h<=23&&m>=0&&m<=59)) return '';
    return String(h).padStart(2,'0')+':'+String(m).padStart(2,'0');
  }
  function fmtDT(d){
    if(!d) return "-"; const dt=new Date(d); if(isNaN(dt)) return d;
    const date=dt.toLocaleDateString('id-ID',{day:'2-digit',month:'short',year:'numeric',timeZone:TZ});
    const time=new Intl.DateTimeFormat('en-GB',{timeZone:TZ,hour:'2-digit',minute:'2-digit',hour12:false}).format(dt);
    return date+' '+time+' WIB';
  }
  function fmtTime(t){ const n=normalizeTime24(t); if(n) return n; const dt=new Date(t); if(!isNaN(dt)) return normalizeTime24(dt)||'-'; return t||'-'; }
  function fmtRange(start,end){
    const s=fmtTime(start);
    const e=fmtTime(end);
    if(!start && !end) return '-';
    return `${s||'-'} - ${e||'-'} WIB`;
  }
  function statusLabel(s){ const m={PENDING:'Menunggu Persetujuan',APPROVED:'Disetujui',REJECTED:'Ditolak',CANCELLED:'Dibatalkan',COMPLETED:'Selesai'}; return m[String(s||'').toUpperCase()]||s||'-'; }
  function badgeLabel(s){ const m={PENDING:'Menunggu',APPROVED:'Disetujui',REJECTED:'Ditolak',CANCELLED:'Dibatalkan',COMPLETED:'Selesai'}; return m[String(s||'').toUpperCase()]||s||'-'; }
  function badgeClass(s){ const k=String(s||'').toUpperCase(); return 'badge-status st-'+k; }
  function fmtDay(d){ if(!d) return ''; const dt=new Date(d); if(isNaN(dt)) return ''; return dt.toLocaleDateString('id-ID',{weekday:'long',timeZone:TZ}); }
  function fmtTime12(t){ return fmtTime(t); }
  function initTime24Inputs(root=document){
    root.querySelectorAll('input[data-time24], input.js-time24').forEach(inp=>{
      if(inp.dataset.time24Bound==='1') return;
      inp.dataset.time24Bound='1';
      inp.setAttribute('placeholder','HH:mm'); inp.setAttribute('inputmode','numeric'); inp.setAttribute('maxlength','5'); inp.autocomplete='off';
      inp.addEventListener('input',()=>{ let v=inp.value.replace(/[^0-9]/g,'').slice(0,4); inp.value = v.length>=3 ? v.slice(0,2)+':'+v.slice(2) : v; });
      const normalize=()=>{ const n=normalizeTime24(inp.value); if(inp.value.trim()==='') return; if(n) inp.value=n; };
      inp.addEventListener('blur',normalize); inp.addEventListener('change',normalize);
      if(inp.value){ const n=normalizeTime24(inp.value); if(n) inp.value=n; }
    });
  }
  function readTime24Input(id){ const el=$(id); if(!el) return ''; const n=normalizeTime24(el.value); if(!n){ el.classList.add('invalid'); return ''; } el.classList.remove('invalid'); el.value=n; return n; }
  function parseFacilities(v){ if(Array.isArray(v)) return v.map(f=>typeof f==='string'?f:(f.name||'')).filter(Boolean); if(typeof v==='string') return v.split(',').map(f=>f.trim()).filter(Boolean); return []; }
  function facilityIcon(name){ const n=String(name||'').toLowerCase(); if(n.includes('tv')||n.includes('led')) return 'fa-solid fa-tv'; if(n.includes('proyektor')||n.includes('projector')) return 'fa-solid fa-video'; if(n.includes('whiteboard')) return 'fa-solid fa-chalkboard'; if(n.includes('sound')||n.includes('audio')||n.includes('speaker')) return 'fa-solid fa-volume-high'; if(n.includes('ac')||n.includes('pendingin')) return 'fa-solid fa-snowflake'; if(n.includes('wifi')) return 'fa-solid fa-wifi'; return 'fa-solid fa-check'; }
  function roomPhoto(seed){ const photos=['https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=420&q=80','https://images.unsplash.com/photo-1517502884422-41eaead166d4?auto=format&fit=crop&w=420&q=80','https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=420&q=80','https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=420&q=80']; const s=String(seed||'room'); let h=0; for(let i=0;i<s.length;i++) h=(h*31+s.charCodeAt(i))>>>0; return photos[h%photos.length]; }
  function normalizeImageUrl(value){
    const raw=String(value||'').trim();
    if(!raw || !/^https?:\/\//i.test(raw)) return '';
    try{
      const u=new URL(raw);
      const host=u.hostname.toLowerCase();
      const isDrive=host==='drive.google.com'||host.endsWith('.drive.google.com')||host==='drive.usercontent.google.com'||host==='lh3.googleusercontent.com'||host.endsWith('.googleusercontent.com');
      if(isDrive){
        let id='';
        const pm=u.pathname.match(/\/d\/([a-zA-Z0-9_-]{10,})/);
        if(pm) id=pm[1];
        if(!id){ const q=u.searchParams.get('id'); if(q && /^[a-zA-Z0-9_-]{10,}$/.test(q)) id=q; }
        if(id) return 'https://drive.google.com/thumbnail?id='+encodeURIComponent(id)+'&sz=w1200';
      }
      return u.href;
    }catch(e){ return ''; }
  }
  function roomImgMarkup(className, raw, seed, alt){
    const fallback=roomPhoto(seed);
    const src=normalizeImageUrl(raw)||fallback;
    return `<img class="${className}" src="${esc(src)}" data-fallback="${esc(fallback)}" onerror="this.onerror=null;this.src=this.dataset.fallback" alt="${esc(alt)}" loading="lazy">`;
  }
  function todayStr(){ const n=new Date(); return n.getFullYear()+"-"+String(n.getMonth()+1).padStart(2,'0')+"-"+String(n.getDate()).padStart(2,'0'); }
  function timeNow(){ const n=new Date(); return String(n.getHours()).padStart(2,'0')+":"+String(n.getMinutes()).padStart(2,'0'); }
  function toMin(t){ const m=String(t||'').match(/(\d{1,2}):(\d{2})/); return m? (+m[1])*60+(+m[2]) : -1; }
  function calcDuration(start,end){
    const s=toMin(start),e=toMin(end);
    if(s<0||e<0||e<=s) return '-';
    const mins=e-s;
    const h=Math.floor(mins/60),m=mins%60;
    return h>0 ? `${h} jam ${m>0 ? m+' menit' : ''}`.trim() : `${m} menit`;
  }

  async function api(action, data){
    const options = (action === 'createMeetingBooking' || action === 'uploadPhoto') ? { timeoutMs: 60000 } : undefined;
    if(window.BCS?.Api?.post) return await BCS.Api.post(action, data||{}, options);
    if(window.Api?.post) return await Api.post(action, data||{}, options);
    throw new Error('API client tidak tersedia');
  }

  function getSessionUser(){
    try{
      if(window.Session?.getUser) return Session.getUser()||{};
      const s=window.BCS?.Storage?.getSession?.(); return s?.user||s||{};
    }catch(e){ return {}; }
  }
  function getUserDept(){
    const d = state.user.departemen || state.user.department || Session?.getDept?.() || '';
    return String(d || '').trim();
  }
  function loadUser(){
    state.user=getSessionUser();
    const nama=state.user.nama||state.user.name||Session?.getNama?.()||'User';
    const dept=state.user.departemen||state.user.department||Session?.getDept?.()||'-';
    const nik=state.user.nik||Session?.getNik?.()||'-';
    const email=state.user.email||Session?.getEmail?.()||'-';
    const setText=(id,val)=>{ const el=$(id); if(el) el.textContent=val; };
    setText('userName',`Halo, ${nama}`);
    setText('userDept',dept);
    setText('userAvatar',(nama||'U').trim().charAt(0).toUpperCase()||'U');
    setText('empName',nama);
    setText('empNik',nik);
    setText('empDept',dept);
    setText('empEmail',email);
    setText('empAvatar',(nama||'U').trim().charAt(0).toUpperCase()||'U');
    $('formDate').value = todayStr();
    $('formDate').min = todayStr();
    $('formStart').value = '09:00';
    $('formEnd').value = '10:00';
    if ($('formDepartment')) $('formDepartment').value = getUserDept();
    initTime24Inputs();
    CircularTimePicker.attach($('formStart'));
    CircularTimePicker.attach($('formEnd'));
    const filterDate = $('filterDate');
    if (filterDate) filterDate.value = todayStr();
  }

  function showLogoutSuccess() {
    return Swal.fire({
      html: `
        <div class="logout-success-card">
          <div class="logout-success-spark l1">✦</div>
          <div class="logout-success-spark l2">✧</div>
          <div class="logout-success-spark l3">●</div>
          <div class="logout-success-icon"><i class="fa-solid fa-right-from-bracket"></i></div>
          <h3 class="logout-success-title">Anda Telah Keluar</h3>
          <p class="logout-success-message">Sesi Anda sudah berakhir dengan aman. Sampai jumpa lagi!</p>
          <div class="logout-success-status"><i class="fa-solid fa-shield-halved"></i> Logout berhasil</div>
          <div class="logout-success-progress"></div>
        </div>
      `,
      timer: 1700,
      timerProgressBar: false,
      showConfirmButton: false,
      backdrop: 'rgba(15,23,42,0.45)',
      padding: 0,
      width: 'auto',
      customClass: { popup: 'swal-logout-success' },
      showClass: { popup: 'animate__animated animate__zoomIn animate__faster' },
      hideClass: { popup: 'animate__animated animate__fadeOutUp animate__faster' }
    });
  }

  function bindEvents(){
    const on=(id,ev,fn)=>{ const el=$(id); if(el) el.addEventListener(ev,fn); };
    on('navReport','click',e=>{e.preventDefault(); location.href='/user-report';});
    on('navHistory','click',e=>{e.preventDefault(); location.href='/user-history';});
    on('navBooking','click',e=>{e.preventDefault(); location.href='/user-booking';});

    const logoutOverlay = $('logoutOverlay');
    const openLogoutToast = ()=> logoutOverlay && logoutOverlay.classList.add('show');
    const closeLogoutToast = ()=> logoutOverlay && logoutOverlay.classList.remove('show');
    on('logoutBtn','click',e=>{ e.preventDefault(); openLogoutToast(); });
    on('cancelLogoutBtn','click', closeLogoutToast);
    if (logoutOverlay) logoutOverlay.addEventListener('click', e=>{ if(e.target===logoutOverlay) closeLogoutToast(); });
    on('confirmLogoutBtn','click', async function(){
      this.innerHTML = '<i class="fa-solid fa-circle-notch animate-spin"></i> <span>Memproses...</span>';
      this.disabled = true;
      await new Promise(r=>setTimeout(r,500));
      closeLogoutToast();
      try { if (window.BCS && BCS.Storage && typeof BCS.Storage.removeSession === 'function') BCS.Storage.removeSession(); } catch(e) {}
      ['BCS_SESSION','token','user','nik','role','session_timestamp','BCS_REMEMBER'].forEach(k=>{ localStorage.removeItem(k); sessionStorage.removeItem(k); });
      await showLogoutSuccess();
      window.location.href = '/login';
    });

    $('refreshBtn').addEventListener('click',()=>refreshAll());
    $('openBookingBtn').addEventListener('click',()=>openBookingModal());
    on('bottomBookingBtn','click',()=>openBookingModal());
    $('closeBookingModal').addEventListener('click',closeBookingModal);
    $('cancelFormBtn').addEventListener('click',closeBookingModal);
    $('bookingModal').addEventListener('click',e=>{ if(e.target.id==='bookingModal') closeBookingModal(); });
    $('detailModal').addEventListener('click',e=>{ if(e.target.id==='detailModal') closeDetailModal(); });
    $('closeDetailModal').addEventListener('click',closeDetailModal);
    $('submitBookingBtn').addEventListener('click',submitBooking);
    $('formRoom').addEventListener('change',onRoomChange);
    ['formTitle','formAgenda','formDepartment','formDate','formStart','formEnd','formParticipants','formNotes','formRoom'].forEach(id=>$(id).addEventListener('input',function(){
      this.classList.remove('invalid');
      updateSummary();
    }));
    $('formStart').addEventListener('change',function(){
      const startVal = readTime24Input('formStart') || this.value;
      const endVal = readTime24Input('formEnd') || $('formEnd').value;
      const s=toMin(startVal); const e=toMin(endVal);
      if(s>=0 && (e<0 || e<=s)) { $('formEnd').value=String(Math.floor((s+60)/60)).padStart(2,'0')+':'+String((s+60)%60).padStart(2,'0'); }
      checkRoomConflict(); updateSummary();
    });
    ['formDate','formStart','formEnd'].forEach(id=>$(id).addEventListener('change',checkRoomConflict));
    initTime24Inputs();
    document.querySelectorAll('.chip[data-status]').forEach(ch=>ch.addEventListener('click',function(){
      document.querySelectorAll('.chip[data-status]').forEach(x=>x.classList.remove('active'));
      this.classList.add('active'); state.filterStatus=this.dataset.status||''; renderMyBookings();
    }));
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'){
        if($('bookingModal').classList.contains('show')) closeBookingModal();
        else if($('detailModal').classList.contains('show')) closeDetailModal();
      }
    });
  }

  function openBookingModal(roomId){
    $('bookingModal').classList.add('show');
    $('bookingModal').setAttribute('aria-hidden','false');
    document.body.style.overflow='hidden';
    if ($('formDepartment') && !String($('formDepartment').value||'').trim()) $('formDepartment').value = getUserDept();
    if(roomId){ $('formRoom').value=roomId; onRoomChange(); }
    checkRoomConflict();
    updateSummary();
    setTimeout(()=> $('formRoom').focus(), 100);
  }
  function closeBookingModal(){
    $('bookingModal').classList.remove('show');
    $('bookingModal').setAttribute('aria-hidden','true');
    document.body.style.overflow='';
  }
  function openDetailModalLoading(){
    $('detailBody').innerHTML=`
      <div class="space-y-3 p-2">
        <div class="loading-skeleton h-6 w-3/4"></div>
        <div class="loading-skeleton h-4 w-full"></div>
        <div class="loading-skeleton h-4 w-5/6"></div>
        <div class="loading-skeleton h-4 w-4/5"></div>
      </div>`;
    $('detailFooter').classList.add('hidden');
    $('detailStatusBadge').classList.add('hidden');
    $('detailModal').classList.add('show');
    $('detailModal').setAttribute('aria-hidden','false');
    document.body.style.overflow='hidden';
  }
  function closeDetailModal(){
    $('detailModal').classList.remove('show');
    $('detailModal').setAttribute('aria-hidden','true');
    document.body.style.overflow='';
  }

  async function refreshAll(){
    await loadRooms();
    await loadSettings();
    await Promise.all([loadSummary(), loadMyBookings(), loadAvailability()]);
  }

  async function loadRooms(){
    try{
      const res = await api('getMeetingRooms', {includeInactive:false});
      state.rooms = (res?.data?.rooms) || res?.rooms || [];
      state.rooms = state.rooms.map(r=>({ ...r, id:String(r.id||''), room_name:r.room_name||r.name||'', capacity:Number(r.capacity||0), facilities:Array.isArray(r.facilities)?r.facilities:[] }));
      renderRooms();
      populateRoomSelect();
    }catch(e){ console.error(e); $('roomList').innerHTML=`<div class="empty">Gagal memuat ruang meeting.<br><span class="text-xs">${esc(e.message||e)}</span></div>`; }
  }

  async function loadAvailability(){
    try{
      // Ambil jadwal bulan berjalan (Asia/Jakarta) — tanpa filter tanggal/jam.
      const now = new Date(new Date().toLocaleString('en-US',{timeZone:'Asia/Jakarta'}));
      const month = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
      const res = await api('getMeetingRoomAvailability', {period:'month', month});
      const list = res?.data?.availability || res?.availability || [];
      state.availabilityMeta = {
        month: (res?.data?.month || month),
        month_start: res?.data?.month_start || '',
        month_end: res?.data?.month_end || '',
        today: res?.data?.today || todayStr(),
        period: res?.data?.period || 'month'
      };
      if(list.length){
        state.availability = list;
      } else {
        state.availability = [];
      }
      renderRooms();
    }catch(e){ console.warn('availability fail', e); state.availability=[]; renderRooms(); }
  }

  async function loadSettings(){
    try{
      const res = await api('getMeetingBookingSettings',{});
      state.settings = res?.data?.settings || {};
      const opStart = state.settings.operational_start_time || '08:00';
      const opEnd = state.settings.operational_end_time || '18:00';
      const hint = $('operationalHoursHint');
      if(hint) hint.textContent = 'Jam operasional: ' + opStart + ' - ' + opEnd + ' WIB';
      const startLabel = $('formStartLabel');
      const endLabel = $('formEndLabel');
      if(startLabel){ startLabel.textContent = 'Mulai (' + esc(opStart) + ' buka) '; const rs=document.createElement('span'); rs.className='req'; rs.textContent='*'; startLabel.appendChild(rs); }
      if(endLabel){ endLabel.textContent = 'Selesai (' + esc(opEnd) + ' tutup) '; const re=document.createElement('span'); re.className='req'; re.textContent='*'; endLabel.appendChild(re); }
    }catch(e){ console.warn('load settings fail', e); state.settings = {}; }
  }

  function currentMonthMeta(){
    const now = new Date(new Date().toLocaleString('en-US',{timeZone:'Asia/Jakarta'}));
    const month = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
    const start = `${month}-01`;
    const endDate = new Date(now.getFullYear(), now.getMonth()+1, 0);
    const end = `${month}-${String(endDate.getDate()).padStart(2,'0')}`;
    return {month,start,end,today:todayStr()};
  }
  function monthLabel(monthStr){
    const m = String(monthStr||'').match(/^(\d{4})-(\d{2})$/);
    if(!m) return monthStr||'-';
    const d = new Date(Number(m[1]), Number(m[2])-1, 1);
    return d.toLocaleDateString('id-ID',{month:'long',year:'numeric', timeZone:'Asia/Jakarta'});
  }
  function roomAvailStatus(roomId){
    const a=state.availability.find(x=>String(x.room_id)===String(roomId));
    if(!a) return {label:'Tersedia', class:'st-AVAILABLE', raw:'AVAILABLE', icon:'fa-solid fa-circle-check'};
    if(a.status==='FULL') return {label:'Penuh', class:'st-FULL', raw:'FULL', icon:'fa-solid fa-circle-xmark'};
    if(a.status==='PARTIAL') return {label:'Terpakai', class:'st-PARTIAL', raw:'PARTIAL', icon:'fa-solid fa-clock'};
    return {label:'Tersedia', class:'st-AVAILABLE', raw:'AVAILABLE', icon:'fa-solid fa-circle-check'};
  }

  function renderRooms(){
    const searchEl = $('filterSearch');
    const capEl = $('filterCapacity');
    const q=((searchEl && searchEl.value) || '').toLowerCase().trim();
    const minCap=Number((capEl && capEl.value) || 0);
    const meta = state.availabilityMeta || currentMonthMeta();
    let rooms=state.rooms.filter(r=>{
      if(!r.is_active && r.is_active!==undefined) return false;
      const hay=[r.room_name,r.location,r.building,r.floor].join(' ').toLowerCase();
      if(q && !hay.includes(q)) return false;
      if(minCap && Number(r.capacity||0) < minCap) return false;
      return true;
    });

    if(!rooms.length){ $('roomList').innerHTML='<div class="empty">Belum ada ruang meeting yang tersedia.</div>'; return; }
    $('roomList').innerHTML = rooms.map(r=>{
      const av=roomAvailStatus(r.id);
      const a=state.availability.find(x=>String(x.room_id)===String(r.id));
      const fac=parseFacilities(r.facilities).slice(0,4).map(f=>`<span class="facility-pill"><i class="${facilityIcon(f)}"></i>${esc(f)}</span>`).join('');
      const bookingsRaw = Array.isArray(a?.bookings) ? a.bookings : [];
      // HANYA PENDING & APPROVED, hanya bulan berjalan (sudah difilter backend; double-guard di frontend)
      const month = meta.month || currentMonthMeta().month;
      const mStart = `${month}-01`;
      const mEnd = meta.month_end || currentMonthMeta().end;
      const bookings = bookingsRaw.filter(b=>{
        const st = String(b.status||'').toUpperCase();
        if(!(st==='PENDING' || st==='APPROVED')) return false;
        const bd = String(b.booking_date||'').slice(0,10);
        return bd >= mStart && bd <= mEnd;
      }).sort((x,y)=>{
        const dx = `${String(x.booking_date||'').slice(0,10)}T${fmtTime(x.start_time)}`;
        const dy = `${String(y.booking_date||'').slice(0,10)}T${fmtTime(y.start_time)}`;
        return dx<dy?-1:dx>dy?1:0;
      });

      const badgeFor = (stRaw)=>{
        const st = String(stRaw||'').toUpperCase();
        if(st==='APPROVED') return `<span style="display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:999px;font-size:9px;font-weight:800;letter-spacing:.2px;background:#dcfce7;color:#15803d;border:1px solid #86efac;white-space:nowrap;"><span style="width:5px;height:5px;border-radius:999px;background:#22c55e;display:inline-block"></span>Disetujui</span>`;
        return `<span style="display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:999px;font-size:9px;font-weight:800;letter-spacing:.2px;background:#fef3c7;color:#b45309;border:1px solid #fcd34d;white-space:nowrap;"><span style="width:5px;height:5px;border-radius:999px;background:#f59e0b;display:inline-block"></span>Menunggu</span>`;
      };

      const scheduleItems = (limit)=> bookings.slice(0,limit).map(b=>{
        const tgl = b.booking_date ? fmtDate(b.booking_date) : '-';
        const judul = esc(b.meeting_title||'Meeting');
        const pemohon = esc(b.employee_name||'-');
        const st = String(b.status||'').toUpperCase();
        const accent = st==='APPROVED' ? '#22c55e' : '#f59e0b';
        const bg = st==='APPROVED' ? 'linear-gradient(180deg,#ffffff 0%,#f7fcf9 100%)' : 'linear-gradient(180deg,#ffffff 0%,#fffdf5 100%)';
        const border = st==='APPROVED' ? '#d9eadf' : '#efe6bf';
        return `<div style="position:relative;background:${bg};border:1px solid ${border};border-radius:12px;padding:10px 10px 10px 14px;box-shadow:0 2px 6px rgba(15,23,42,.03);">
          <span style="position:absolute;left:0;top:10px;bottom:10px;width:4px;border-radius:999px;background:${accent};"></span>
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
            <div style="font-size:12px;font-weight:800;color:#0f2a4a;line-height:1.35;flex:1;min-width:0;">${judul}</div>
            ${badgeFor(st)}
          </div>
          <div style="margin-top:8px;display:flex;flex-direction:column;gap:5px;">
            <div style="display:flex;align-items:center;gap:7px;font-size:10.5px;color:#64748b;"><i class="fa-regular fa-calendar" style="width:12px;color:#3b82f6"></i><span>${esc(tgl)}</span></div>
            <div style="display:flex;align-items:center;gap:7px;font-size:10.5px;color:#64748b;"><i class="fa-regular fa-clock" style="width:12px;color:#3b82f6"></i><span>${fmtTime(b.start_time)} - ${fmtTime(b.end_time)} WIB</span></div>
            <div style="display:flex;align-items:center;gap:7px;font-size:10.5px;color:#64748b;"><i class="fa-regular fa-user" style="width:12px;color:#3b82f6"></i><span>${pemohon}</span></div>
          </div>
        </div>`;
      }).join('');

      const moreCount = Math.max(0, bookings.length - 3);
      const monthName = monthLabel(month);
      const scheduleHtml = `
        <div class="mt-3" style="border-top:1px solid #e8eff8;padding-top:12px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;">
            <div style="display:flex;align-items:center;gap:8px;">
              <span style="width:22px;height:22px;border-radius:7px;background:#eff6ff;color:#2563eb;display:inline-flex;align-items:center;justify-content:center;font-size:10px;border:1px solid #dbeafe;"><i class="fa-regular fa-calendar-days"></i></span>
              <div>
                <div style="font-size:11px;font-weight:800;color:#0f2a4a;line-height:1.2;">Jadwal Booking <span style="color:#64748b;font-weight:700;">(${bookings.length} Pengajuan)</span></div>
                <div style="font-size:9px;color:#94a3b8;margin-top:2px;">Periode: ${esc(monthName)}</div>
              </div>
            </div>
          </div>
          ${bookings.length
            ? `<div id="room-sched-${esc(r.id)}" data-expanded="0" style="display:flex;flex-direction:column;gap:8px;">
                 <div class="sched-preview" style="display:flex;flex-direction:column;gap:8px;">${scheduleItems(3)}</div>
                 <div class="sched-full" style="display:none;flex-direction:column;gap:8px;">${scheduleItems(bookings.length)}</div>
                 ${moreCount>0 ? `<button type="button" onclick="event.stopPropagation();UserBooking.toggleRoomSchedule('${esc(r.id)}')" data-toggle-sched="${esc(r.id)}" style="align-self:flex-start;margin-top:2px;border:0;background:#eff6ff;color:#2563eb;font-size:10px;font-weight:800;padding:7px 12px;border-radius:999px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;">Lihat Semua (${bookings.length}) <i class="fa-solid fa-chevron-down" style="font-size:8px"></i></button>` : ''}
               </div>`
            : `<div style="padding:14px 12px;background:linear-gradient(180deg,#f8fbff 0%,#f2f7ff 100%);border:1px dashed #cfe0f5;border-radius:12px;text-align:center;">
                 <div style="width:34px;height:34px;border-radius:10px;background:#eef5ff;color:#60a5fa;display:flex;align-items:center;justify-content:center;margin:0 auto 8px auto;font-size:14px;"><i class="fa-regular fa-calendar"></i></div>
                 <div style="font-size:11px;font-weight:700;color:#475569;">Belum ada pengajuan booking pada bulan ini.</div>
                 <div style="font-size:9.5px;color:#94a3b8;margin-top:4px;line-height:1.5;">Jadwal ruangan tersedia untuk pengajuan reservasi.</div>
               </div>`
          }
        </div>`;

      return `<div class="room-card ${String(state.selectedRoomId)===String(r.id)?'selected':''}" data-room-id="${esc(r.id)}" onclick="UserBooking.selectRoom('${esc(r.id)}')">
        ${roomImgMarkup('room-photo', r.image_url||r.room_image_url||r.imageUrl, r.id||r.room_name, r.room_name)}
        <div class="room-body">
          <div class="flex items-start justify-between gap-2">
            <div class="room-name">${esc(r.room_name)}</div>
            <span class="room-status ${av.class}" aria-label="Status ruang: ${esc(av.label)}"><i class="${av.icon}"></i>${esc(av.label)}</span>
          </div>
          <div class="room-capacity"><i class="fa-solid fa-users"></i>Kapasitas ${esc(r.capacity)} orang</div>
          <div class="room-facilities">${fac || '<span class="text-[9px] text-slate-400">Fasilitas belum diatur</span>'}</div>
          ${scheduleHtml}
        </div>
        <button class="room-arrow" onclick="event.stopPropagation();UserBooking.openSchedule('${esc(r.id)}')" aria-label="Lihat jadwal lengkap"><i class="fa-regular fa-calendar"></i></button>
      </div>`;
    }).join('');
  }

  function selectRoom(roomId){ state.selectedRoomId=String(roomId); renderRooms(); openBookingModal(roomId); }
  async function openSchedule(roomId){
    const room=state.rooms.find(r=>String(r.id)===String(roomId));
    const meta = state.availabilityMeta || currentMonthMeta();
    const month = meta.month || currentMonthMeta().month;
    openDetailModalLoading();
    try{
      const res=await api('getMeetingRoomSchedule',{room_id:roomId, period:'month', month});
      const bookings=((res?.data?.bookings)||[]).filter(b=>{
        const st=String(b.status||'').toUpperCase();
        const bd=String(b.booking_date||'').slice(0,10);
        return (st==='PENDING'||st==='APPROVED') && bd >= `${month}-01` && bd <= (meta.month_end||currentMonthMeta().end);
      }).sort((x,y)=>{
        const dx=`${String(x.booking_date||'').slice(0,10)}T${fmtTime(x.start_time)}`;
        const dy=`${String(y.booking_date||'').slice(0,10)}T${fmtTime(y.start_time)}`;
        return dx<dy?-1:dx>dy?1:0;
      });
      const rows=bookings.length? bookings.map(b=>`<div class="booking-item" style="border-left:4px solid ${String(b.status).toUpperCase()==='APPROVED'?'#22c55e':'#f59e0b'};">
          <div class="flex justify-between gap-2 items-start"><div class="font-bold text-sm text-slate-900" style="line-height:1.35">${esc(b.meeting_title||'Meeting')}</div><span class="${badgeClass(b.status)}">${esc(statusLabel(b.status))}</span></div>
          <div class="text-xs text-slate-500 mt-2" style="display:flex;flex-direction:column;gap:4px;">
            <div><i class="fa-regular fa-calendar" style="width:14px;color:#3b82f6"></i> ${fmtDate(b.booking_date)}</div>
            <div><i class="fa-regular fa-clock" style="width:14px;color:#3b82f6"></i> ${fmtTime(b.start_time)} - ${fmtTime(b.end_time)} WIB</div>
            <div><i class="fa-regular fa-user" style="width:14px;color:#3b82f6"></i> ${esc(b.employee_name||'-')}</div>
          </div>
        </div>`).join('') : `<div class="empty"><div style="font-weight:700;color:#475569;">Belum ada pengajuan booking pada bulan ini.</div><div style="font-size:10px;color:#94a3b8;margin-top:4px;">Jadwal ruangan tersedia untuk pengajuan reservasi.</div></div>`;
      $('detailBody').innerHTML=`<div class="mb-3"><div class="text-sm font-extrabold text-slate-900">${esc(room?.room_name||'Ruang Meeting')}</div><div class="muted">Periode: ${esc(monthLabel(month))} • ${bookings.length} pengajuan (Menunggu/Disetujui)</div></div>${rows}`;
      $('detailFooter').classList.add('hidden');
    }catch(e){ $('detailBody').innerHTML=`<div class="empty">Gagal memuat jadwal: ${esc(e.message||e)}</div>`; }
  }

  function populateRoomSelect(){
    const sel=$('formRoom');
    const current=sel.value;
    sel.innerHTML='<option value="">-- Pilih ruang meeting --</option>' + state.rooms.map(r=>`<option value="${esc(r.id)}">${esc(r.room_name)} (Kapasitas ${esc(r.capacity)})</option>`).join('');
    if(current) sel.value=current;
  }
  function onRoomChange(){
    const roomId=$('formRoom').value;
    state.selectedRoomId=roomId;
    const room=state.rooms.find(r=>String(r.id)===String(roomId));
    const capEl=$('roomCapacityInfo');
    if(room){
      capEl.classList.remove('hidden');
      capEl.innerHTML=`<i class="fa-solid fa-users"></i>Kapasitas ${esc(room.capacity)} orang${(room.location||room.building)?` · ${esc(room.location||room.building)}`:''}`;
      $('formParticipants').max=String(room.capacity||'');
    }else{
      capEl.classList.add('hidden'); capEl.innerHTML='';
      $('formParticipants').removeAttribute('max');
    }
    const fac=(room?.facilities||[]).filter(f=>f && (f.available===true||f.available==='true'||f.available===undefined));
    if(!fac.length){ $('facilityOptions').innerHTML=''; $('facilityHint').textContent = room ? 'Belum ada fasilitas terdaftar untuk ruang ini.' : 'Pilih ruang untuk melihat fasilitas.'; }
    else {
      $('facilityHint').textContent='Pilih fasilitas yang dibutuhkan:';
      $('facilityOptions').innerHTML = fac.map(f=>{ const name=typeof f==='string'?f:(f.name||''); return `<label class="facility-chip"><input type="checkbox" name="fac" value="${esc(name)}"><span class="tick"><i class="fa-solid fa-check"></i></span><span>${esc(name)}</span></label>`; }).join('');
      $('facilityOptions').querySelectorAll('input').forEach(i=>i.addEventListener('change',function(){ this.closest('.facility-chip').classList.toggle('active',this.checked); updateSummary(); }));
    }
    renderRooms();
    checkRoomConflict();
    updateSummary();
  }
  function checkRoomConflict(){
    const el=$('roomConflict');
    if(!el) return;
    const formRoom=$('formRoom'), formDate=$('formDate'), formStart=$('formStart'), formEnd=$('formEnd');
    if(!formRoom||!formDate||!formStart||!formEnd){ el.classList.add('hidden'); return; }
    const roomId=formRoom.value;
    const date=formDate.value;
    const startN=normalizeTime24(formStart.value);
    const endN=normalizeTime24(formEnd.value);
    const sMin=toMin(startN), eMin=toMin(endN);
    const show=(cls,msg)=>{ el.className='conflict-note '+cls; el.innerHTML=`<i class="fa-solid ${cls==='ok'?'fa-circle-check':'fa-triangle-exclamation'}"></i>${msg}`; el.classList.remove('hidden'); };
    if(!roomId || !date || !$('formStart').value || !$('formEnd').value){ el.classList.add('hidden'); return; }
    if(!startN || !endN){ show('','Format waktu harus HH:mm (24 jam), contoh 08:00 atau 13:30.'); return; }
    if(eMin<=sMin){ show('','Jam selesai harus lebih besar dari jam mulai.'); return; }
    const filterDateEl = $('filterDate');
    if (filterDateEl && date !== filterDateEl.value){ el.classList.add('hidden'); return; }
    const a=state.availability.find(x=>String(x.room_id)===String(roomId));
    if(!a || !Array.isArray(a.bookings)){ el.classList.add('hidden'); return; }
    const conflict=a.bookings.some(b=>{ const bs=toMin(b.start_time), be=toMin(b.end_time); return bs>=0&&be>=0 && sMin<be && eMin>bs; });
    if(conflict) show('','Ruang sudah terpakai pada jam ini. Pilih waktu lain.');
    else show('ok','Slot waktu tersedia. Siap diajukan.');
  }
  function getSelectedFacilities(){ return Array.from(document.querySelectorAll('input[name="fac"]:checked')).map(i=>i.value); }

  function updateSummary(){
    const room=state.rooms.find(r=>String(r.id)===String($('formRoom').value));
    const facilities=getSelectedFacilities();
    const start=normalizeTime24($('formStart').value) || $('formStart').value;
    const end=normalizeTime24($('formEnd').value) || $('formEnd').value;
    const items=[
      ['Judul', $('formTitle').value || '-', true],
      ['Departemen', $('formDepartment')?.value || '-', false],
      ['Ruang', room?room.room_name:'-', false],
      ['Tanggal', fmtDate($('formDate').value), false],
      ['Waktu', (fmtTime(start)||'-')+' - '+(fmtTime(end)||'-')+' WIB', false],
      ['Durasi', calcDuration(start,end), false],
      ['Peserta', ($('formParticipants').value||'-') + (room? ' / '+room.capacity+' maks':'') , false],
      ['Fasilitas', facilities.length? facilities.join(', ') : '-', true]
    ];
    $('bookingSummary').innerHTML = items.map(([k,v,wide])=>`<div class="summary-item ${wide?'wide':''}"><div class="summary-key">${esc(k)}</div><div class="summary-val">${esc(v)}</div></div>`).join('');
  }

  async function submitBooking(){
    if(state.submitting) return;
    const room=state.rooms.find(r=>String(r.id)===String($('formRoom').value));
    const startRaw=$('formStart').value;
    const endRaw=$('formEnd').value;
    const dept=String($('formDepartment')?.value || '').trim();
    const startN=normalizeTime24(startRaw);
    const endN=normalizeTime24(endRaw);
    const payload={
      room_id: $('formRoom').value,
      meeting_title: $('formTitle').value.trim(),
      agenda: $('formAgenda').value.trim(),
      booking_date: $('formDate').value,
      start_time: startN,
      end_time: endN,
      participant_count: Number($('formParticipants').value||0),
      requested_facilities: getSelectedFacilities(),
      notes: $('formNotes').value.trim(),
      department: dept,
      company: 'Radiant Group Duri'
    };
    const errors=[]; const invalid=[];
    const fail=(field,msg)=>{ errors.push(msg); invalid.push(field); };
    if(!payload.meeting_title) fail('formTitle','Judul meeting wajib diisi.');
    if(!dept) fail('formDepartment','Departemen wajib diisi.');
    if(!payload.agenda) fail('formAgenda','Agenda meeting wajib diisi.');
    if(!payload.room_id) fail('formRoom','Ruang meeting wajib dipilih.');
    if(!payload.booking_date) fail('formDate','Tanggal meeting wajib diisi.');
    if(!startRaw || !endRaw){ fail('formStart','Waktu mulai dan selesai wajib diisi.'); fail('formEnd','Waktu mulai dan selesai wajib diisi.'); }
    else if(!startN || !endN){ fail('formStart','Format waktu harus HH:mm (24 jam), contoh 08:00 atau 13:30.'); fail('formEnd','Format waktu harus HH:mm (24 jam), contoh 08:00 atau 13:30.'); }
    else if(toMin(endN) <= toMin(startN)){ fail('formEnd','Waktu selesai harus lebih besar dari waktu mulai.'); }
    if(!payload.participant_count || payload.participant_count < 1) fail('formParticipants','Jumlah peserta wajib diisi.');
    if(room && payload.participant_count > Number(room.capacity||0)) fail('formParticipants','Jumlah peserta melebihi kapasitas maksimum ruangan.');
    if(payload.booking_date && payload.booking_date < todayStr()) fail('formDate','Tanggal meeting tidak boleh di masa lalu.');
    if(startN && endN && state.settings && state.settings.operational_start_time && state.settings.operational_end_time){
      const opStart=toMin(state.settings.operational_start_time);
      const opEnd=toMin(state.settings.operational_end_time);
      const sMin=toMin(startN);
      const eMin=toMin(endN);
      if(sMin>=0 && eMin>=0 && (sMin<opStart || eMin>opEnd)){
        const msg='Booking harus dalam jam operasional '+state.settings.operational_start_time+' - '+state.settings.operational_end_time+' WIB.';
        fail('formStart',msg); fail('formEnd',msg);
      }
    }
    if(errors.length){
      document.querySelectorAll('.field.invalid').forEach(el=>el.classList.remove('invalid'));
      invalid.forEach(id=>$(id)&&$(id).classList.add('invalid'));
      if(invalid[0] && $(invalid[0])) $(invalid[0]).scrollIntoView({behavior:'smooth',block:'center'});
      BCS.Joy.fire({icon:'warning',title:'Periksa Kembali Data',html:'<ul style="text-align:left;margin:0;padding-left:18px">'+[...new Set(errors)].map(e=>'<li>'+esc(e)+'</li>').join('')+'</ul>',confirmButtonColor:'#1e5eff'}); return;
    }
    $('formStart').value=startN; $('formEnd').value=endN;

    const btn=$('submitBookingBtn'); state.submitting=true; btn.disabled=true; btn.innerHTML='<i class="fa-solid fa-spinner fa-spin"></i> Mengirim...';
    try {
      let res=null;
      try {
        res=await api('createMeetingBooking', payload);
      }catch(e){
        console.error('createMeetingBooking error:', e);
        res={success:false,message:e?.message||String(e),code:'REQUEST_ERROR'};
      }

    if(!res?.success){
      const pending = res?.code==='REQUEST_TIMEOUT' || res?.code==='REQUEST_ERROR' ||
        /waktu habis|timeout|failed to fetch|networkerror|load failed/i.test(res?.message||'');
      if(pending){
        let match=null;
        try{
          for(let attempt=0; attempt<3 && !match; attempt++){
            await loadMyBookings();
            match=state.bookings.find(b=>
              String(b.room_id)===String(payload.room_id) &&
              String(b.booking_date)===String(payload.booking_date) &&
              String(b.start_time)===String(payload.start_time) &&
              String(b.end_time)===String(payload.end_time) &&
              String(b.meeting_title||'')===String(payload.meeting_title||'')
            );
            if(!match) await new Promise(r=>setTimeout(r,2000));
          }
          if(match){
            closeBookingModal();
            resetForm();
            try{ await refreshAll(); }catch(e){ console.warn('Refresh setelah verifikasi gagal:', e); }
            BCS.Joy.success({
              kicker:'Pengajuan Terkirim',
              title:'Booking Ruang Terkirim',
              subtitle:'Pengajuan booking Anda sudah masuk dan menunggu persetujuan Admin.',
              code:match.booking_code,
              meta:[
                {icon:'room',label:'Ruang',value:match.room_name||room?.room_name||payload.room_id},
                {icon:'calendar',label:'Tanggal',value:match.booking_date||payload.booking_date},
                {icon:'clock',label:'Waktu',value:fmtRange(match.start_time||payload.start_time,match.end_time||payload.end_time)},
                {icon:'user',label:'Peserta',value:(match.participant_count||payload.participant_count)+' orang'}
              ],
              note:'Konfirmasi server terlambat, tetapi data booking sudah ditemukan di sistem.',
              closeButton:true,
              closeButtonText:'Tutup'
            });
            return;
          }
        }catch(e){ console.warn('Gagal verifikasi booking setelah request gagal:', e); }
      }
      BCS.Joy.fire({icon:'error',title:'Gagal',text:res?.message||'Gagal mengirim booking.',confirmButtonColor:'#1e5eff'});
      return;
    }

    closeBookingModal();
    resetForm();
    try{ await refreshAll(); }catch(e){ console.warn('Refresh setelah booking gagal:', e); }
    const b=res.data?.booking || {};
    BCS.Joy.success({
      kicker:'Pengajuan Terkirim',
      title:'Booking Ruang Terkirim',
      subtitle:'Pengajuan booking Anda berhasil dikirim dan menunggu persetujuan Admin.',
      code:b.booking_code,
      meta:[
        {icon:'room',label:'Ruang',value:b.room_name||room?.room_name||payload.room_id},
        {icon:'calendar',label:'Tanggal',value:b.booking_date||payload.booking_date},
        {icon:'clock',label:'Waktu',value:fmtRange(b.start_time||payload.start_time,b.end_time||payload.end_time)},
        {icon:'user',label:'Peserta',value:(b.participant_count||payload.participant_count)+' orang'}
      ],
      note:'Anda akan menerima notifikasi setelah Admin menyetujui atau menolak booking ini.',
      closeButton:true,
      closeButtonText:'Tutup'
    });
    } finally {
      state.submitting=false;
      btn.disabled=false;
      btn.innerHTML='<i class="fa-solid fa-paper-plane"></i> Ajukan Booking';
    }
  }

  function resetForm(){
    $('formTitle').value=''; $('formAgenda').value=''; $('formNotes').value=''; $('formParticipants').value='';
    if ($('formDepartment')) $('formDepartment').value = getUserDept();
    $('formDate').value=todayStr(); $('formStart').value='09:00'; $('formEnd').value='10:00';
    document.querySelectorAll('input[name="fac"]').forEach(i=>{ i.checked=false; i.closest('.facility-chip')?.classList.remove('active'); });
    document.querySelectorAll('.field.invalid').forEach(el=>el.classList.remove('invalid'));
    $('roomConflict')?.classList.add('hidden');
    updateSummary();
  }

  async function loadMyBookings(){
    try{
      const res=await api('getMyMeetingBookings',{mine:true});
      state.bookings = (res?.data?.bookings)||res?.bookings||[];
      renderMyBookings();
    }catch(e){ console.error(e); $('myBookingList').innerHTML='<div class="empty">Gagal memuat booking saya.</div>'; }
  }

  function renderMyBookings(){
    const list=state.bookings.filter(b=> !state.filterStatus || String(b.status).toUpperCase()===state.filterStatus);
    if(!list.length){ $('myBookingList').innerHTML='<div class="empty">Belum ada booking.</div>'; return; }
    $('myBookingList').innerHTML=list.map(b=>{
      const room=state.rooms.find(r=>String(r.id)===String(b.room_id))||{};
      const status=String(b.status||'PENDING').toUpperCase();
      const facilities=parseFacilities(b.requested_facilities);
      const shownFacilities=facilities.length?facilities:parseFacilities(room.facilities);
      const roomName=b.room_name||room.room_name||'-';
      const capacity=room.capacity||b.room_capacity||b.participant_count||'-';
      return `<div class="booking-item">
        <div class="flex items-start gap-3">
          ${roomImgMarkup('booking-photo', room.image_url||b.room_image_url||b.image_url, b.room_id||roomName, roomName)}
          <div class="min-w-0 flex-1">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <div class="font-extrabold text-[13px] text-slate-900 leading-tight break-words">${esc(b.meeting_title||roomName)}</div>
                <div class="text-[10px] text-slate-500 mt-0.5 truncate">${esc(roomName)}</div>
              </div>
              <span class="${badgeClass(status)}">${esc(badgeLabel(status))}</span>
            </div>
            <div class="text-[9.5px] text-slate-500 font-semibold mt-1"><i class="fa-solid fa-users mr-1 text-slate-400"></i>Kapasitas ${esc(capacity)} orang</div>
            <div class="mt-1">${shownFacilities.slice(0,3).map(f=>`<span class="facility-pill"><i class="${facilityIcon(f)}"></i>${esc(f)}</span>`).join('')}</div>
          </div>
        </div>
        <div class="booking-meta-row">
          <div class="meta-item">
            <i class="fa-regular fa-calendar"></i>
            <span class="meta-copy"><strong>${fmtDate(b.booking_date)}</strong><span>${fmtDay(b.booking_date)}</span></span>
          </div>
          <div class="meta-item">
            <i class="fa-regular fa-clock"></i>
            <span class="meta-copy"><strong>${fmtRange(b.start_time,b.end_time)}</strong><span>${calcDuration(b.start_time,b.end_time)}</span></span>
          </div>
          <button class="detail-pill" onclick="UserBooking.detail('${esc(b.id)}')">Detail<i class="fa-solid fa-arrow-right"></i></button>
        </div>
      </div>`;
    }).join('');
  }

  async function showBookingDetail(id){
    openDetailModalLoading();
    try{
      const res=await api('getMeetingBookingDetail',{id});
      const b=res?.data?.booking || res?.booking; const logs=res?.data?.logs||res?.logs||[];
      if(!b){ $('detailBody').innerHTML='<div class="empty">Booking tidak ditemukan.</div>'; $('detailFooter').classList.add('hidden'); return; }
      
      const status=String(b.status||'PENDING').toUpperCase();
      const statusBadgeEl=$('detailStatusBadge');
      statusBadgeEl.className=`badge-status st-${status}`;
      statusBadgeEl.textContent=badgeLabel(status);
      statusBadgeEl.classList.remove('hidden');

      const fac=Array.isArray(b.requested_facilities) ? b.requested_facilities : (typeof b.requested_facilities==='string' ? b.requested_facilities.split(',').map(f=>f.trim()).filter(Boolean) : []);
      const room=state.rooms.find(r=>String(r.id)===String(b.room_id))||{};
      const duration=calcDuration(b.start_time,b.end_time);

      let html='';
      
      html+=`<div class="detail-section">
        <div class="text-xs font-bold text-blue-600 mb-1">${esc(b.booking_code||'-')}</div>
        <div class="text-lg font-extrabold text-slate-900">${esc(b.meeting_title||'-')}</div>
        <div class="text-xs text-slate-500 mt-1">${esc(b.agenda||'-')}</div>
      </div>`;

      html+=`<div class="detail-section">
        <div class="section-title mb-2">Informasi Ruangan</div>
        <div class="detail-row"><span class="detail-label">Nama Ruang</span><span class="detail-value">${esc(b.room_name||room.room_name||'-')}</span></div>
        <div class="detail-row"><span class="detail-label">Kapasitas</span><span class="detail-value">${esc(room.capacity||b.room_capacity||'-')} orang</span></div>
        <div class="detail-row"><span class="detail-label">Lokasi</span><span class="detail-value">${esc(b.location||room.location||room.building||'-')}</span></div>
      </div>`;

      html+=`<div class="detail-section">
        <div class="section-title mb-2">Informasi Pemesan</div>
        <div class="detail-row"><span class="detail-label">Nama Pemesan</span><span class="detail-value">${esc(b.created_by_name||state.user.nama||'-')}</span></div>
        <div class="detail-row"><span class="detail-label">Departemen</span><span class="detail-value">${esc(b.department||state.user.departemen||'-')}</span></div>
      </div>`;

      html+=`<div class="detail-section">
        <div class="section-title mb-2">Jadwal Meeting</div>
        <div class="detail-row"><span class="detail-label">Tanggal</span><span class="detail-value">${fmtDate(b.booking_date)}</span></div>
        <div class="detail-row"><span class="detail-label">Jam Mulai</span><span class="detail-value">${fmtTime(b.start_time)} WIB</span></div>
        <div class="detail-row"><span class="detail-label">Jam Selesai</span><span class="detail-value">${fmtTime(b.end_time)} WIB</span></div>
        <div class="detail-row"><span class="detail-label">Durasi</span><span class="detail-value">${esc(duration)}</span></div>
      </div>`;


      html+=`<div class="detail-section">
        <div class="section-title mb-2">Peserta</div>
        <div class="detail-row"><span class="detail-label">Jumlah Peserta</span><span class="detail-value">${esc(b.participant_count||0)} orang</span></div>
      </div>`;

      if(fac.length>0){
        html+=`<div class="detail-section">
          <div class="section-title mb-2">Fasilitas</div>
          <div class="flex flex-wrap gap-2">${fac.map(f=>`<span class="facility-pill">${esc(f)}</span>`).join('')}</div>
        </div>`;
      }

      if(b.notes){
        html+=`<div class="detail-section">
          <div class="section-title mb-2">Catatan Tambahan</div>
          <p class="text-sm text-slate-700">${esc(b.notes)}</p>
        </div>`;
      }

      if(status==='APPROVED' || status==='REJECTED'){
        html+=`<div class="detail-section">
          <div class="section-title mb-2">Informasi Persetujuan</div>
          ${b.approved_by ? `<div class="detail-row"><span class="detail-label">Diproses Oleh</span><span class="detail-value">${esc(b.approved_by)}</span></div>` : ''}
          ${b.approved_at ? `<div class="detail-row"><span class="detail-label">Waktu Proses</span><span class="detail-value">${fmtDT(b.approved_at)}</span></div>` : ''}
          ${b.rejection_reason ? `<div class="detail-row"><span class="detail-label">Alasan Penolakan</span><span class="detail-value text-red-600">${esc(b.rejection_reason)}</span></div>` : ''}
          ${b.admin_notes ? `<div class="detail-row"><span class="detail-label">Catatan Admin</span><span class="detail-value">${esc(b.admin_notes)}</span></div>` : ''}
        </div>`;
      }

      if(b.cancellation_reason){
        html+=`<div class="detail-section">
          <div class="section-title mb-2">Pembatalan</div>
          <div class="detail-row"><span class="detail-label">Alasan</span><span class="detail-value text-red-600">${esc(b.cancellation_reason)}</span></div>
        </div>`;
      }

      if(logs.length>0){
        html+=`<div class="detail-section">
          <div class="section-title mb-2">Riwayat Status</div>
          ${logs.map(l=>`<div class="text-xs py-2 border-b border-slate-100 last:border-b-0"><div class="font-semibold text-slate-700">${esc(l.action||'-')}</div><div class="text-slate-500">${esc(l.description||'')}</div><div class="text-slate-400">${fmtDT(l.created_at)}</div></div>`).join('')}
        </div>`;
      }

      $('detailBody').innerHTML=html;

      const footerButtons=[];
      if(['PENDING','APPROVED'].includes(status)){
        footerButtons.push(`<button class="w-full py-3.5 rounded-xl bg-red-50 text-red-600 font-bold border-0 min-h-[48px]" onclick="UserBooking.cancel('${esc(b.id)}')">Batalkan Booking</button>`);
      }
      
      if(footerButtons.length>0){
        $('detailActionButtons').innerHTML=footerButtons.join('');
        $('detailFooter').classList.remove('hidden');
      }else{
        $('detailFooter').classList.add('hidden');
      }

    }catch(e){ 
      console.error('Detail error',e);
      $('detailBody').innerHTML=`<div class="empty">Gagal memuat detail booking.<br><span class="text-xs">${esc(e.message||e)}</span></div>`; 
      $('detailFooter').classList.add('hidden');
    }
  }

  async function cancelBooking(id){
    if(state.cancellingId) return;
    state.cancellingId=String(id||'');
    try{
      const ok = await BCS.Joy.fire({icon:'warning',title:'Batalkan Booking?',text:'Booking yang dibatalkan tidak dapat dikembalikan.',showCancelButton:true,confirmButtonText:'Ya, Batalkan',cancelButtonText:'Batal',confirmButtonColor:'#dc2626'});
      if(!ok.isConfirmed) return;
      const existing=state.bookings.find(b=>String(b.id)===String(id))||{};
      const res=await api('cancelMeetingBooking',{id});
      if(res && res.success){ 
        const b=res?.data?.booking||existing;
        closeDetailModal();
        BCS.Joy.success({
          kicker:'Booking Dibatalkan',
          title:'Booking Dibatalkan',
          subtitle:res.message||'Booking berhasil dibatalkan.',
          code:b.booking_code,
          meta:[
            {icon:'room',label:'Ruang',value:b.room_name||'-'},
            {icon:'calendar',label:'Tanggal',value:b.booking_date||'-'},
            {icon:'clock',label:'Waktu',value:(b.start_time||'-')+' - '+(b.end_time||'-')+' WIB'}
          ],
          note:'Slot ruang meeting sudah tersedia kembali untuk pemohon lain.',
          timer:3000,
          closeButton:true,
          closeButtonText:'Tutup'
        });
        await refreshAll();
      }
      else BCS.Joy.fire({icon:'error',title:'Gagal',text:res?.message||'Gagal membatalkan booking.'});
    }catch(e){ BCS.Joy.fire({icon:'error',title:'Error',text:e.message||String(e)}); }
    finally{ state.cancellingId=''; }
  }

  async function loadSummary(){
    try{ const res=await api('getMeetingBookingSummary',{}); state.summary=res?.data||{}; 
      $('statRooms').textContent = state.summary.totalRooms ?? state.rooms.length ?? 0;
      $('statAvailable').textContent = state.summary.availableRooms ?? 0;
      $('statMine').textContent = state.summary.myBookings ?? state.bookings.length ?? 0;
      $('statPending').textContent = state.summary.myPending ?? 0;
    }catch(e){ /* non-fatal */ }
  }

  function toggleRoomSchedule(roomId){
    const wrap = document.getElementById('room-sched-'+roomId);
    const btn = document.querySelector(`[data-toggle-sched="${roomId}"]`);
    if(!wrap) return;
    const expanded = wrap.getAttribute('data-expanded') === '1';
    const preview = wrap.querySelector('.sched-preview');
    const full = wrap.querySelector('.sched-full');
    if(expanded){
      wrap.setAttribute('data-expanded','0');
      if(preview) preview.style.display='flex';
      if(full) full.style.display='none';
      if(btn) btn.innerHTML = `Lihat Semua (${full ? full.children.length : ''}) <i class="fa-solid fa-chevron-down" style="font-size:8px"></i>`;
    } else {
      wrap.setAttribute('data-expanded','1');
      if(preview) preview.style.display='none';
      if(full) full.style.display='flex';
      if(btn) btn.innerHTML = `Sembunyikan <i class="fa-solid fa-chevron-up" style="font-size:8px"></i>`;
    }
  }

  async function init(){
    console.log('[UserBooking] init');
    try{
      if(window.BCS?.Storage?.getSession){
        const session=BCS.Storage.getSession();
        if(!session||!session.token){ location.href='login.html'; return; }
      }
    }catch(e){}
    loadUser();
    await loadSettings();
    bindEvents();
    await refreshAll();
  }

  return {init, refreshAll, selectRoom, openSchedule, detail:showBookingDetail, cancel:cancelBooking, toggleRoomSchedule};
})();
window.UserBooking=UserBookingModule;
document.addEventListener('DOMContentLoaded',()=>{ try{ UserBookingModule.init(); }catch(e){ console.error('UserBooking init error',e); } });