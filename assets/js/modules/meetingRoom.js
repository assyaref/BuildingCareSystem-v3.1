"use strict";
(function(){
  if(typeof BCS==='undefined'){ console.error('BCS missing'); return; }
  const $=id=>document.getElementById(id);
  const state={rooms:[],bookings:[],selectedDate:new Date(),currentMonth:new Date(),settings:null};
  function esc(s){return String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));}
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
  function updateRoomImagePreview(){
    const wrap=$('roomImagePreview'), img=$('roomImagePreviewImg'), err=$('roomImagePreviewError'), input=$('roomImage');
    if(!wrap||!img||!input) return;
    const url=normalizeImageUrl(input.value);
    if(!url){ wrap.classList.add('d-none'); img.classList.add('d-none'); img.removeAttribute('src'); err?.classList.add('d-none'); return; }
    wrap.classList.remove('d-none'); err?.classList.add('d-none'); img.classList.remove('d-none');
    img.onload=()=>{ img.classList.remove('d-none'); err?.classList.add('d-none'); };
    img.onerror=()=>{ img.classList.add('d-none'); err?.classList.remove('d-none'); };
    img.src=url;
  }
  const TZ='Asia/Jakarta';
  function fmtDate(d){ if(!d) return '-'; const dt=new Date(d); if(isNaN(dt)) return d; return dt.toLocaleDateString('id-ID',{day:'2-digit',month:'short',year:'numeric',timeZone:TZ}); }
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
    if(!d) return '-'; const dt=new Date(d); if(isNaN(dt)) return d;
    const date=dt.toLocaleDateString('id-ID',{day:'2-digit',month:'short',year:'numeric',timeZone:TZ});
    const time=new Intl.DateTimeFormat('en-GB',{timeZone:TZ,hour:'2-digit',minute:'2-digit',hour12:false}).format(dt);
    return date+' '+time+' WIB';
  }
  function fmtTime(t){
    if(t===undefined||t===null||t==='') return '-';
    const norm=normalizeTime24(t); if(norm) return norm;
    const dt=new Date(t); if(!isNaN(dt)) return normalizeTime24(dt)||'-';
    return String(t);
  }
  function fmtRange(start,end){ return fmtTime(start)+' - '+fmtTime(end)+' WIB'; }
  function initTime24Inputs(root=document){
    root.querySelectorAll('input[data-time24], input.js-time24').forEach(inp=>{
      if(inp.dataset.time24Bound==='1') return;
      inp.dataset.time24Bound='1';
      inp.setAttribute('placeholder','HH:mm');
      inp.setAttribute('inputmode','numeric');
      inp.setAttribute('maxlength','5');
      inp.autocomplete='off';
      inp.addEventListener('input',()=>{
        let v=inp.value.replace(/[^0-9]/g,'').slice(0,4);
        if(v.length>=3) inp.value=v.slice(0,2)+':'+v.slice(2);
        else inp.value=v;
      });
      const normalize=()=>{ const n=normalizeTime24(inp.value); if(inp.value.trim()==='') return; if(n) inp.value=n; };
      inp.addEventListener('blur',normalize);
      inp.addEventListener('change',normalize);
      if(inp.value) { const n=normalizeTime24(inp.value); if(n) inp.value=n; }
    });
  }
  function readTime24Input(id){
    const el=$(id); if(!el) return '';
    const n=normalizeTime24(el.value);
    if(!n){ el.classList.add('is-invalid'); return ''; }
    el.classList.remove('is-invalid'); el.value=n; return n;
  }
  function statusBadge(s){ const up=String(s||'').toUpperCase(); const label={PENDING:'Menunggu',APPROVED:'Disetujui',REJECTED:'Ditolak',CANCELLED:'Dibatalkan',COMPLETED:'Selesai'}[up]||up; return '<span class="status-badge s-'+up+'">'+label+'</span>'; }
  function todayStr(){ return isoOf(new Date()); }
  function isoOf(d){ const n=d instanceof Date ? d : new Date(d); return n.getFullYear()+"-"+String(n.getMonth()+1).padStart(2,'0')+"-"+String(n.getDate()).padStart(2,'0'); }
  async function api(action,data){ if(window.BCS?.Api?.post) return await BCS.Api.post(action,data||{}); throw new Error('BCS.Api unavailable'); }

  function bind(){
    $('addRoomBtn').addEventListener('click',()=>openRoomModal());
    $('saveRoomBtn').addEventListener('click',saveRoom);
    $('refreshBookingsBtn').addEventListener('click',loadAll);
    $('filterBookingSearch').addEventListener('input',renderBookings);
    $('filterBookingStatus').addEventListener('change',renderBookings);
    $('filterBookingDate').addEventListener('change',renderBookings);
    $('clearBookingFilter').addEventListener('click',()=>{ $('filterBookingSearch').value=''; $('filterBookingStatus').value=''; $('filterBookingDate').value=''; renderBookings(); });
    $('prevMonth').addEventListener('click',()=>{ state.currentMonth.setMonth(state.currentMonth.getMonth()-1); renderCalendar(); });
    $('nextMonth').addEventListener('click',()=>{ state.currentMonth.setMonth(state.currentMonth.getMonth()+1); renderCalendar(); });
    $('saveSettingsBtn').addEventListener('click',saveSettings);
    const roomImageInput=$('roomImage');
    if(roomImageInput) roomImageInput.addEventListener('input',updateRoomImagePreview);
    initTime24Inputs();
  }

  function loadUser(){
    try{ const s=BCS.Storage.getSession(); if(!s||!s.token){ location.href='login.html'; return false; }
      const role=String(s.role||(s.user&&s.user.role)||'').toUpperCase();
      const admin=['ADMIN','ADMINISTRATOR','SUPER ADMIN','SUPER_ADMIN','LEAD BRANCH SUPPORT'].includes(role);
      if(!admin){ location.href='dashboard'; return false; }
      $('userName').textContent=s.user?.nama||s.user?.name||'Admin';
      $('userRole').textContent=role;
      return true;
    }catch(e){ location.href='login.html'; return false; }
  }

  async function loadAll(){ await Promise.all([loadRooms(), loadBookings(), loadSettings()]); renderCalendar(); }
  async function loadSettings(){
    try{ const res=await api('getMeetingBookingSettings',{}); state.settings=res?.data?.settings||{};
      $('setStart').value=normalizeTime24(state.settings.operational_start_time)||'08:00';
      $('setEnd').value=normalizeTime24(state.settings.operational_end_time)||'18:00';
        $('setAdvance').value=state.settings.advance_booking_days||30;
      $('setPolicy').value=state.settings.cancellation_policy||'';
      if($('setEmailSender')) $('setEmailSender').value=state.settings.email_sender||'';
      if($('setEmailCc')) $('setEmailCc').value=state.settings.email_cc||'';
      initTime24Inputs();
      ClockPicker.attach($('setStart'));
      ClockPicker.attach($('setEnd'));
    }catch(e){ console.warn(e); }
  }
  async function saveSettings(){
    const start=readTime24Input('setStart');
    const end=readTime24Input('setEnd');
    if(!start||!end){
      return BCS.Joy.fire({icon:'warning',title:'Format waktu tidak valid',text:'Gunakan format 24 jam HH:mm, contoh 08:00 atau 17:30.'});
    }
    if(start>=end){
      return BCS.Joy.fire({icon:'warning',title:'Jam operasional tidak valid',text:'Jam selesai harus lebih besar dari jam mulai.'});
    }
    const payload={operational_start_time:start, operational_end_time:end, advance_booking_days:Number($('setAdvance').value||30), cancellation_policy:$('setPolicy').value.trim(), email_sender:$('setEmailSender')?$('setEmailSender').value.trim():'', email_cc:$('setEmailCc')?$('setEmailCc').value.trim():'', minimum_booking_duration_minutes:30, maximum_booking_duration_minutes:480};
    const res=await api('updateMeetingBookingSettings',payload);
    if(res?.success) BCS.Joy.success({
      kicker:'Pengaturan Meeting Room',
      title:'Pengaturan Tersimpan',
      subtitle:res.message||'Pengaturan booking berhasil disimpan.',
      meta:[
        {icon:'clock',label:'Jam Operasional',value:payload.operational_start_time+' - '+payload.operational_end_time+' WIB'},
        {icon:'calendar',label:'Maks. Booking',value:payload.advance_booking_days+' hari ke depan'},
        {icon:'user',label:'Email Pengirim',value:payload.email_sender||'Default akun pengirim'},
        {icon:'check',label:'CC Notifikasi',value:payload.email_cc||'Tanpa CC'}
      ],
      note:'Semua perubahan langsung berlaku untuk booking berikutnya.',
      timer:2600,
      closeButton:true,
      closeButtonText:'Tutup'
    });
    else BCS.Joy.fire({icon:'error',title:'Gagal',text:res?.message||'Gagal menyimpan pengaturan.'});
  }
  async function loadRooms(){
    try{ const res=await api('getMeetingRooms',{includeInactive:true}); state.rooms=res?.data?.rooms||[]; renderRooms(); updateSummary(); }
    catch(e){ $('roomAdminList').innerHTML='<div class="col-12 text-danger">Gagal memuat ruang.</div>'; }
  }
  function renderRooms(){
    if(!state.rooms.length){ $('roomAdminList').innerHTML='<div class="col-12"><div class="empty text-muted">Belum ada ruang. Klik "Tambah Ruang".</div></div>'; return; }
    $('roomAdminList').innerHTML=state.rooms.map(r=>{
      const fac=(Array.isArray(r.facilities)?r.facilities:[]).map(f=>esc(typeof f==='string'?f:(f.name||''))).filter(Boolean);
      return '<div class="col-md-6"><div class="room-admin-card">'+
        '<div class="d-flex justify-content-between gap-2">'+
          '<div><div class="fw-semibold">'+esc(r.room_name)+'</div><div class="mini">'+esc(r.location||r.building||'-')+(r.floor?' · Lantai '+esc(r.floor):'')+'</div></div>'+
          '<span class="status-badge '+(r.is_active?'s-APPROVED':'s-CANCELLED')+'">'+(r.is_active?'Aktif':'Nonaktif')+'</span>'+
        '</div>'+
        '<div class="mt-2 mini"><i class="bi bi-people"></i> Kapasitas: <b>'+esc(r.capacity)+'</b> orang</div>'+
        '<div class="mt-2">'+(fac.length? fac.slice(0,4).map(x=>'<span class="facility-chip">'+x+'</span>').join('') : '<span class="mini">Belum ada fasilitas</span>')+'</div>'+
        '<div class="mt-3 d-flex gap-2">'+
          '<button class="btn btn-sm btn-outline-primary" onclick="MeetingRoomAdmin.editRoom(\''+esc(r.id)+'\')"><i class="bi bi-pencil"></i> Edit</button>'+
          '<button class="btn btn-sm btn-outline-'+(r.is_active?'warning':'success')+'" onclick="MeetingRoomAdmin.toggleRoom(\''+esc(r.id)+'\', '+(r.is_active?'false':'true')+')">'+(r.is_active?'Nonaktifkan':'Aktifkan')+'</button>'+
        '</div>'+
      '</div></div>';
    }).join('');
  }
  const DEFAULT_FACILITIES=['TV / LED Display','Proyektor','Video Conference','Whiteboard','Sound System','AC','Air Mineral / Refreshment','Meja & Kursi'];
  function openRoomModal(room){
    $('roomModalTitle').textContent = room ? 'Edit Ruang Meeting' : 'Tambah Ruang Meeting';
    $('roomId').value = room?.id||'';
    $('roomName').value = room?.room_name||'';
    $('roomCode').value = room?.room_code||'';
    $('roomBuilding').value = room?.building||'';
    $('roomFloor').value = room?.floor||'';
    $('roomLocation').value = room?.location||'';
    $('roomCapacity').value = room?.capacity||'';
    $('roomImage').value = room?.image_url||'';
    $('roomDesc').value = room?.description||'';
    updateRoomImagePreview();
    $('roomActive').checked = room ? !!room.is_active : true;
    const selected = new Set((Array.isArray(room?.facilities)?room.facilities:[]).map(f=>String(typeof f==='string'?f:(f.name||'')).toLowerCase()));
    const all = [...DEFAULT_FACILITIES];
    (Array.isArray(room?.facilities)?room.facilities:[]).forEach(f=>{ const n=typeof f==='string'?f:(f.name||''); if(n && !all.map(x=>x.toLowerCase()).includes(n.toLowerCase())) all.push(n); });
    $('roomFacilitiesWrap').innerHTML = all.map(name=>'<label class="facility-chip"><input type="checkbox" value="'+esc(name)+'" '+(selected.has(name.toLowerCase())?'checked':'')+'> <span>'+esc(name)+'</span></label>').join('') + '<label class="facility-chip"><input type="checkbox" id="facilityOtherToggle"> <span>Lainnya...</span></label><input id="facilityOtherText" class="form-control form-control-sm mt-2" placeholder="Fasilitas lain (pisahkan koma)" style="max-width:320px;display:none">';
    const other=$('facilityOtherToggle'), otherText=$('facilityOtherText');
    other.addEventListener('change',()=>{ otherText.style.display=other.checked?'block':'none'; });
    new bootstrap.Modal($('roomModal')).show();
  }
  function editRoom(id){ const room=state.rooms.find(r=>String(r.id)===String(id)); if(room) openRoomModal(room); }
  async function saveRoom(){
    const facilities=Array.from($('roomFacilitiesWrap').querySelectorAll('input[type="checkbox"]:checked')).map(i=>i.value).filter(v=>v && v!=='on');
    const other=$('facilityOtherText'); if(other && other.style.display!=='none' && other.value.trim()){ other.value.split(',').map(s=>s.trim()).filter(Boolean).forEach(v=>facilities.push(v)); }
    const imageRaw=$('roomImage').value.trim();
    const payload={ id:$('roomId').value||undefined, room_name:$('roomName').value.trim(), room_code:$('roomCode').value.trim(), building:$('roomBuilding').value.trim(), floor:$('roomFloor').value.trim(), location:$('roomLocation').value.trim(), capacity:Number($('roomCapacity').value||0), image_url:normalizeImageUrl(imageRaw)||imageRaw, description:$('roomDesc').value.trim(), facilities, is_active:$('roomActive').checked };
    if(!payload.room_name) return BCS.Joy.fire({icon:'warning',title:'Validasi',text:'Nama ruang wajib diisi.'});
    if(!payload.capacity || payload.capacity<1) return BCS.Joy.fire({icon:'warning',title:'Validasi',text:'Kapasitas harus lebih dari 0.'});
    const btn=$('saveRoomBtn'); btn.disabled=true; btn.textContent='Menyimpan...';
    try{
      const res = await api(payload.id?'updateMeetingRoom':'createMeetingRoom', payload);
      if(res?.success){
        bootstrap.Modal.getInstance($('roomModal')).hide();
        BCS.Joy.success({
          kicker:payload.id?'Ruang Diperbarui':'Ruang Baru',
          title:payload.id?'Ruang Meeting Diperbarui':'Ruang Meeting Ditambahkan',
          subtitle:res.message||'Ruang meeting berhasil disimpan.',
          meta:[
            {icon:'room',label:'Nama Ruang',value:payload.room_name},
            {icon:'user',label:'Kapasitas',value:payload.capacity+' orang'},
            {icon:'sparkles',label:'Fasilitas',value:facilities.length?facilities.slice(0,3).join(', ')+(facilities.length>3?' +'+(facilities.length-3)+' lainnya':''):'Standar'}
          ],
          note:payload.is_active?'Ruang siap digunakan untuk booking.':'Ruang ditambahkan dalam kondisi nonaktif.',
          timer:2600,
          closeButton:true,
          closeButtonText:'Tutup'
        });
        await loadRooms();
      }
      else BCS.Joy.fire({icon:'error',title:'Gagal',text:res?.message||'Gagal menyimpan ruang.'});
    }catch(e){ BCS.Joy.fire({icon:'error',title:'Error',text:e.message||String(e)}); }
    finally{ btn.disabled=false; btn.textContent='Simpan Ruang'; }
  }
  async function toggleRoom(id, isActive){
    const ok=await BCS.Joy.fire({icon:'question',title:isActive==='true'?'Aktifkan ruang?':'Nonaktifkan ruang?',text:isActive==='true'?'Ruang akan tersedia untuk booking.':'Ruang tidak dapat dibooking, riwayat tetap aman.',showCancelButton:true,confirmButtonText:'Ya',cancelButtonText:'Batal'});
    if(!ok.isConfirmed) return;
    const res=await api('deactivateMeetingRoom',{id,is_active:isActive==='true'});
    if(res?.success){
      const room=state.rooms.find(r=>String(r.id)===String(id));
      await loadRooms();
      BCS.Joy.success({
        kicker:isActive==='true'?'Ruang Aktif':'Ruang Nonaktif',
        title:isActive==='true'?'Ruang Meeting Diaktifkan':'Ruang Meeting Dinonaktifkan',
        subtitle:res.message||'Status ruang berhasil diperbarui.',
        meta:[
          {icon:'room',label:'Ruang',value:room?.room_name||'Ruang Meeting'},
          {icon:'sparkles',label:'Status',value:isActive==='true'?'Aktif & bisa dibooking':'Nonaktif sementara'}
        ],
        note:isActive==='true'?'Ruang kini muncul di pilihan booking.':'Riwayat booking lama tetap tersimpan.',
        timer:2400,
        closeButton:true,
        closeButtonText:'Tutup'
      });
    }
    else BCS.Joy.fire({icon:'error',title:'Gagal',text:res?.message||'Gagal memperbarui status ruang.'});
  }
  async function loadBookings(){
    try{ const res=await api('getMeetingBookings',{}); state.bookings=res?.data?.bookings||[]; renderBookings(); updateSummary(); renderCalendar(); }
    catch(e){ $('bookingTableBody').innerHTML='<tr><td colspan="7" class="text-center text-danger py-4">Gagal memuat booking.</td></tr>'; }
  }
  function renderBookings(){
    const q=($('filterBookingSearch').value||'').toLowerCase().trim();
    const st=($('filterBookingStatus').value||'').toUpperCase();
    const date=$('filterBookingDate').value||'';
    const rows=state.bookings.filter(b=>{
      if(st && String(b.status).toUpperCase()!==st) return false;
      if(date && String(b.booking_date)!==date) return false;
      const hay=[b.booking_code,b.employee_name,b.department,b.meeting_title,b.room_name].join(' ').toLowerCase();
      if(q && !hay.includes(q)) return false;
      return true;
    });
    if(!rows.length){ $('bookingTableBody').innerHTML='<tr><td colspan="7" class="text-center text-muted py-4">Tidak ada data booking.</td></tr>'; return; }
    $('bookingTableBody').innerHTML=rows.map(b=>{
      return '<tr>'+
        '<td><span class="mr-code">'+esc(b.booking_code||'-')+'</span><div class="mini">'+fmtDate(b.created_at)+'</div></td>'+
        '<td><div>'+esc(b.employee_name||'-')+'</div><div class="mini">'+esc(b.department||'-')+'</div></td>'+
        '<td><div class="fw-semibold">'+esc(b.meeting_title||'-')+'</div><div class="mini">'+esc((b.agenda||'').slice(0,40))+'</div></td>'+
        '<td>'+esc(b.room_name||'-')+'</td>'+
        '<td><div>'+fmtDate(b.booking_date)+'</div><div class="mini">'+esc(fmtRange(b.start_time,b.end_time))+'</div></td>'+
        '<td>'+statusBadge(b.status)+'</td>'+
        '<td><div class="d-flex gap-1 flex-wrap">'+
          '<button class="btn btn-sm btn-outline-secondary" onclick="MeetingRoomAdmin.detail(\''+esc(b.id)+'\')">Detail</button>'+
          (String(b.status).toUpperCase()==='PENDING' ? '<button class="btn btn-sm btn-success" onclick="MeetingRoomAdmin.approve(\''+esc(b.id)+'\')">Approve</button><button class="btn btn-sm btn-danger" onclick="MeetingRoomAdmin.reject(\''+esc(b.id)+'\')">Reject</button>' : '')+
        '</div></td>'+
      '</tr>';
    }).join('');
  }
  async function detail(id){
    const res=await api('getMeetingBookingDetail',{id});
    const b=res?.data?.booking; const logs=res?.data?.logs||[];
    if(!b) return BCS.Joy.fire({icon:'error',title:'Tidak ditemukan',text:'Booking tidak ditemukan.'});
    const fac=Array.isArray(b.requested_facilities)?b.requested_facilities.join(', '):'-';
    $('bookingDetailBody').innerHTML='<div class="row g-3">'+
      '<div class="col-md-6"><div class="mini">Kode Booking</div><div class="fw-semibold">'+esc(b.booking_code)+'</div></div>'+
      '<div class="col-md-6"><div class="mini">Status</div>'+statusBadge(b.status)+'</div>'+
      '<div class="col-md-6"><div class="mini">Pemohon</div><div class="fw-semibold">'+esc(b.employee_name||'-')+' ('+esc(b.employee_id||'-')+')</div><div class="mini">'+esc(b.department||'-')+' · '+esc(b.company||'-')+'</div></div>'+
      '<div class="col-md-6"><div class="mini">Kontak</div><div>'+esc(b.email||'-')+'</div><div class="mini">'+esc(b.contact_number||'-')+'</div></div>'+
      '<div class="col-md-6"><div class="mini">Ruang</div><div class="fw-semibold">'+esc(b.room_name||'-')+'</div></div>'+
      '<div class="col-md-6"><div class="mini">Waktu</div><div class="fw-semibold">'+fmtDate(b.booking_date)+' · '+esc(fmtRange(b.start_time,b.end_time))+'</div></div>'+
      '<div class="col-md-6"><div class="mini">Judul Meeting</div><div>'+esc(b.meeting_title||'-')+'</div></div>'+
      '<div class="col-md-6"><div class="mini">Jumlah Peserta</div><div>'+esc(b.participant_count||0)+' orang</div></div>'+
      '<div class="col-12"><div class="mini">Agenda</div><div>'+esc(b.agenda||'-')+'</div></div>'+
      '<div class="col-12"><div class="mini">Fasilitas</div><div>'+esc(fac||'-')+'</div></div>'+
      '<div class="col-12"><div class="mini">Catatan</div><div>'+esc(b.notes||'-')+'</div></div>'+
      (b.rejection_reason?'<div class="col-12"><div class="mini">Alasan Penolakan</div><div class="text-danger">'+esc(b.rejection_reason)+'</div></div>':'')+
      (b.cancellation_reason?'<div class="col-12"><div class="mini">Alasan Pembatalan</div><div>'+esc(b.cancellation_reason)+'</div></div>':'')+
      '<div class="col-12"><hr><div class="mini mb-2">Audit Log</div>'+(logs.length?logs.map(l=>'<div class="border rounded p-2 mb-2"><div class="fw-semibold small">'+esc(l.action)+'</div><div class="mini">'+esc(l.description||'')+'</div><div class="mini">'+esc(l.actor_id||'')+' · '+fmtDT(l.created_at)+'</div></div>').join(''):'<div class="mini">Belum ada log.</div>')+'</div>'+
    '</div>';
    const footer=$('bookingDetailFooter');
    footer.innerHTML = String(b.status).toUpperCase()==='PENDING' ? '<button class="btn btn-danger" id="detailRejectBtn">Reject</button><button class="btn btn-success" id="detailApproveBtn">Approve</button>' : '<button class="btn btn-secondary" data-bs-dismiss="modal">Tutup</button>';
    new bootstrap.Modal($('bookingDetailModal')).show();
    if(String(b.status).toUpperCase()==='PENDING'){
      $('detailApproveBtn').onclick=()=>approve(b.id,true);
      $('detailRejectBtn').onclick=()=>reject(b.id,true);
    }
  }
  async function approve(id, fromModal){
    const ok=await BCS.Joy.fire({icon:'question',title:'Setujui booking ini?',text:'Sistem akan memvalidasi bentrok jadwal sebelum menyetujui.',showCancelButton:true,confirmButtonText:'Approve',cancelButtonText:'Batal',confirmButtonColor:'#16a34a'});
    if(!ok.isConfirmed) return;
    const res=await api('approveMeetingBooking',{id});
    if(res?.success){
      const b=res?.data?.booking || state.bookings.find(x=>String(x.id)===String(id)) || {};
      if(fromModal) bootstrap.Modal.getInstance($('bookingDetailModal'))?.hide();
      BCS.Joy.success({
        kicker:'Booking Disetujui',
        title:'Meeting Disetujui',
        subtitle:res.message||'Booking berhasil disetujui.',
        code:b.booking_code,
        meta:[
          {icon:'room',label:'Ruang',value:b.room_name||'-'},
          {icon:'calendar',label:'Tanggal',value:fmtDate(b.booking_date)},
          {icon:'clock',label:'Waktu',value:fmtRange(b.start_time,b.end_time)},
          {icon:'user',label:'Pemohon',value:b.employee_name||'-'}
        ],
        note:'Notifikasi persetujuan telah dikirim ke pemohon.',
        closeButton:true,
        closeButtonText:'Tutup'
      });
      await loadAll();
    }
    else BCS.Joy.fire({icon:'error',title:'Gagal approve',text:res?.message||'Gagal menyetujui booking.'});
  }
  async function reject(id, fromModal){
    const r=await BCS.Joy.fire({icon:'warning',title:'Tolak booking',text:'Berikan alasan penolakan agar pemohon memahami keputusan ini.',input:'textarea',inputLabel:'Alasan penolakan (wajib)',inputPlaceholder:'Contoh: Ruang sedang digunakan untuk agenda prioritas',showCancelButton:true,confirmButtonText:'Reject',cancelButtonText:'Batal',confirmButtonColor:'#dc2626',inputValidator:(v)=>!v?.trim()?'Alasan penolakan wajib diisi.':undefined});
    if(!r.isConfirmed) return;
    const reason=r.value.trim();
    const res=await api('rejectMeetingBooking',{id, reason});
    if(res?.success){
      const b=res?.data?.booking || state.bookings.find(x=>String(x.id)===String(id)) || {};
      if(fromModal) bootstrap.Modal.getInstance($('bookingDetailModal'))?.hide();
      BCS.Joy.success({
        kicker:'Booking Ditolak',
        title:'Keputusan Terkirim',
        subtitle:res.message||'Booking berhasil ditolak.',
        code:b.booking_code,
        meta:[
          {icon:'room',label:'Ruang',value:b.room_name||'-'},
          {icon:'calendar',label:'Tanggal',value:fmtDate(b.booking_date)},
          {icon:'user',label:'Pemohon',value:b.employee_name||'-'}
        ],
        note:'Alasan penolakan: '+reason,
        timer:3200,
        closeButton:true,
        closeButtonText:'Tutup'
      });
      await loadAll();
    }
    else BCS.Joy.fire({icon:'error',title:'Gagal reject',text:res?.message||'Gagal menolak booking.'});
  }
  function updateSummary(){
    $('sumRooms').textContent=state.rooms.length;
    $('sumBookings').textContent=state.bookings.length;
    $('sumToday').textContent=state.bookings.filter(b=>String(b.booking_date)===todayStr() && ['PENDING','APPROVED'].includes(String(b.status).toUpperCase())).length;
    $('sumPending').textContent=state.bookings.filter(b=>String(b.status).toUpperCase()==='PENDING').length;
    $('sumApproved').textContent=state.bookings.filter(b=>String(b.status).toUpperCase()==='APPROVED').length;
    $('sumRejected').textContent=state.bookings.filter(b=>String(b.status).toUpperCase()==='REJECTED').length;
  }
  function renderCalendar(){
    const y=state.currentMonth.getFullYear(), m=state.currentMonth.getMonth();
    $('currentMonth').textContent = new Date(y,m,1).toLocaleDateString('id-ID',{month:'long',year:'numeric'});
    const first=new Date(y,m,1).getDay(); const days=new Date(y,m+1,0).getDate();
    const todayIso = isoOf(new Date());
    let html=''; for(let i=0;i<first;i++) html+='<div></div>';
    for(let d=1; d<=days; d++){
      const date=new Date(y,m,d); const iso=isoOf(date);
      const isSelected = iso===isoOf(state.selectedDate);
      const isToday = iso===todayIso;
      const count = state.bookings.filter(b=>String(b.booking_date)===iso && ['PENDING','APPROVED'].includes(String(b.status).toUpperCase())).length;
      const booked = count > 0;
      const cls = ['calendar-day', isSelected?'selected':'', isToday?'today':'', booked?'booked':''].filter(Boolean).join(' ');
      const wm = booked ? '<span class="day-watermark">BOOKED</span>' : '';
      const badge = booked ? '<span class="day-booked-count">'+count+'</span>' : '';
      html += '<div class="'+cls+'" data-date="'+iso+'" title="'+(booked?count+' booking (terisi)':'Tersedia')+'">'
        + wm
        + '<span class="day-num">'+d+'</span>'
        + badge
        + '</div>';
    }
    $('calendarDays').innerHTML=html;
    $('calendarDays').querySelectorAll('[data-date]').forEach(el=>el.addEventListener('click',()=>{ state.selectedDate=new Date(el.dataset.date+'T00:00:00'); renderCalendar(); renderDaySchedule(); }));
    renderDaySchedule();
  }
  function renderDaySchedule(){
    const iso=isoOf(state.selectedDate);
    $('selectedDateLabel').textContent = fmtDate(iso);
    const items=state.bookings.filter(b=>String(b.booking_date)===iso && ['PENDING','APPROVED'].includes(String(b.status).toUpperCase())).sort((a,b)=>String(a.start_time).localeCompare(String(b.start_time)));
    $('daySchedule').innerHTML = items.length? items.map(b=>'<div class="p-2 border rounded"><div class="fw-semibold small">'+esc(b.room_name)+'</div><div class="mini">'+esc(fmtRange(b.start_time,b.end_time))+' · '+esc(b.meeting_title||'-')+'</div><div class="mt-1">'+statusBadge(b.status)+'</div></div>').join('') : '<div class="mini text-muted">Tidak ada booking.</div>';
  }
  async function init(){ if(!loadUser()) return; bind(); await loadAll(); }
  window.MeetingRoomAdmin={init, editRoom, toggleRoom, detail, approve, reject};
  document.addEventListener('DOMContentLoaded', init);
})();
