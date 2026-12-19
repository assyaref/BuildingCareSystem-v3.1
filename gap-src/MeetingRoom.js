/**
 * Meeting Room Booking Module
 * BCS - Building Care System
 * Dynamic rooms, approval workflow, audit log, email notifications
 */

"use strict";

const MEETING_ROOM_HEADERS = [
  "id","room_code","room_name","building","floor","location","capacity","description","image_url","facilities","is_active","created_at","updated_at","created_by","updated_by"
];
const MEETING_BOOKING_HEADERS = [
  "id","booking_code","room_id","room_name","user_id","employee_name","employee_id","department","company","email","contact_number","meeting_title","agenda","booking_date","start_time","end_time","participant_count","requested_facilities","notes","status","rejection_reason","cancellation_reason","approved_by","approved_at","expires_at","created_at","updated_at","created_by"
];
const MEETING_BOOKING_LOG_HEADERS = ["id","booking_id","actor_id","action","old_status","new_status","description","metadata","created_at"];
const MEETING_ROOM_SETTINGS_HEADERS = ["id","operational_start_time","operational_end_time","pending_expiration_minutes","minimum_booking_duration_minutes","maximum_booking_duration_minutes","advance_booking_days","cancellation_policy","updated_at","updated_by"];
const MEETING_NOTIFICATION_HEADERS = ["id","user_id","booking_id","notification_type","title","message","is_read","created_at","role_target"];

const BOOKING_STATUS = { PENDING:"PENDING", APPROVED:"APPROVED", REJECTED:"REJECTED", CANCELLED:"CANCELLED", COMPLETED:"COMPLETED", EXPIRED:"EXPIRED" };

function _mrNow(){ return now(); }
function _mrSs(){ return getSpreadsheet(); }
function _mrSheet(name, headers){
  var ss=_mrSs(); var sh=ss.getSheetByName(name);
  if(!sh){ sh=ss.insertSheet(name); sh.appendRow(headers); sh.setFrozenRows(1); return sh; }
  // ensure headers exist (upgrade old sheet)
  var lastCol = sh.getLastColumn();
  if(lastCol === 0){ sh.appendRow(headers); sh.setFrozenRows(1); return sh; }
  var existing = sh.getRange(1,1,1,lastCol).getValues()[0].map(function(h){return String(h||"").trim();});
  if(existing.length < headers.length){
    // append missing headers at end
    for(var i=0;i<headers.length;i++){
      if(existing.indexOf(headers[i])===-1){ sh.getRange(1, sh.getLastColumn()+1).setValue(headers[i]); existing.push(headers[i]); }
    }
  }
  return sh;
}
function _mrRows(name, headers){
  var sh=_mrSheet(name, headers);
  var values=sh.getDataRange().getValues();
  if(values.length<2) return [];
  var head=values[0].map(function(h){return String(h||"").trim();});
  return values.slice(1).filter(function(r){return r.some(function(c){return c!==""&&c!==null&&c!==undefined;});}).map(function(r,idx){
    var o={_rowIndex: idx+2}; head.forEach(function(h,i){o[h]=r[i];}); return o;
  });
}
function _mrAppend(name, headers, obj){
  var sh=_mrSheet(name, headers);
  var head=sh.getRange(1,1,1,Math.max(sh.getLastColumn(), headers.length)).getValues()[0].map(function(h){return String(h||"").trim();});
  // ensure any missing header columns
  headers.forEach(function(h){ if(head.indexOf(h)===-1){ sh.getRange(1, head.length+1).setValue(h); head.push(h);} });
  var row=head.map(function(h){ return obj[h]!==undefined ? obj[h] : ""; });
  sh.appendRow(row);
  return obj;
}
function _mrUpdateById(name, headers, id, patch){
  var sh=_mrSheet(name, headers);
  var values=sh.getDataRange().getValues();
  if(values.length<2) return null;
  var head=values[0].map(function(h){return String(h||"").trim();});
  var idIdx=head.indexOf("id");
  for(var i=1;i<values.length;i++){
    if(String(values[i][idIdx])===String(id)){
      Object.keys(patch||{}).forEach(function(k){
        var col=head.indexOf(k);
        if(col===-1){ sh.getRange(1, head.length+1).setValue(k); head.push(k); col=head.length-1; }
        sh.getRange(i+1,col+1).setValue(patch[k]);
      });
      var obj={}; head.forEach(function(h,idx){obj[h]=values[i][idx];});
      Object.keys(patch||{}).forEach(function(k){obj[k]=patch[k];});
      obj._rowIndex=i+1;
      return obj;
    }
  }
  return null;
}
function _mrFindById(name, headers, id){
  var rows=_mrRows(name, headers);
  for(var i=0;i<rows.length;i++){ if(String(rows[i].id)===String(id)) return rows[i]; }
  return null;
}
function _mrCode(prefix){
  return prefix + "-" + Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "yyyyMMdd") + "-" + Math.floor(1000+Math.random()*9000);
}
function _mrBool(v, def){
  if(v===true||v===false) return v;
  var s=String(v===undefined||v===null?"":v).trim().toLowerCase();
  if(["true","1","yes","aktif","active"].indexOf(s)!==-1) return true;
  if(["false","0","no","nonaktif","inactive"].indexOf(s)!==-1) return false;
  return def;
}
function _mrJson(v, fallback){
  if(v===undefined||v===null||v==="") return fallback;
  if(Array.isArray(v)||typeof v==="object") return v;
  try{ return JSON.parse(v); }catch(e){ return fallback; }
}
function _mrStr(v){ return String(v===undefined||v===null?"":v).trim(); }
function _mrNum(v, def){ var n=Number(v); return isNaN(n)?def:n; }
function _mrTimeStr(v){
  if(v===undefined||v===null||v==="") return "";
  if(v instanceof Date && !isNaN(v.getTime())){
    return Utilities.formatDate(v, CONFIG.TIMEZONE, "HH:mm");
  }
  var s=String(v).trim();
  if(!s) return "";
  var m=s.match(/^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/);
  if(m){
    var hh=parseInt(m[1],10), mm=parseInt(m[2],10);
    if(hh>=0 && hh<24 && mm>=0 && mm<60) return _mrMinToTime(hh*60+mm);
    return s;
  }
  var d=new Date(s);
  if(!isNaN(d.getTime())) return Utilities.formatDate(d, CONFIG.TIMEZONE, "HH:mm");
  return s;
}
function _mrDateStr(v){
  if(v===undefined||v===null||v==="") return "";
  if(v instanceof Date && !isNaN(v.getTime())){
    return Utilities.formatDate(v, CONFIG.TIMEZONE, "yyyy-MM-dd");
  }
  var s=String(v).trim();
  if(_mrValidDate(s)) return s;
  var d=new Date(s);
  if(!isNaN(d.getTime())) return Utilities.formatDate(d, CONFIG.TIMEZONE, "yyyy-MM-dd");
  return s;
}
function _mrTimeToMin(t){
  var m=_mrTimeStr(t).match(/^(\d{1,2}):(\d{2})/); if(!m) return -1; return parseInt(m[1],10)*60+parseInt(m[2],10);
}
function _mrMinToTime(min){ var h=Math.floor(min/60); var m=min%60; return ("0"+h).slice(-2)+":"+("0"+m).slice(-2); }
function _mrValidDate(v){ return /^\d{4}-\d{2}-\d{2}$/.test(String(v||"")); }
function _mrValidTime(v){ return /^([01]?\d|2[0-3]):[0-5]\d$/.test(_mrTimeStr(v)); }
function _mrToday(){ return Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "yyyy-MM-dd"); }
function _mrNowDate(){ return new Date(); }
function _mrOverlap(aStart,aEnd,bStart,bEnd){ return aStart < bEnd && aEnd > bStart; }
function _mrAuth(data, opts){
  opts=opts||{};
  var auth=checkAuth(data && data.token);
  if(!auth.success) return {ok:false, err:failed(auth.message)};
  var role=String(auth.user.role||"").toUpperCase();
  var isAdmin=["ADMIN","ADMINISTRATOR","SUPER ADMIN","SUPER_ADMIN","LEAD BRANCH SUPPORT"].indexOf(role)!==-1;
  if(opts.adminOnly && !isAdmin) return {ok:false, err:failed("Akses ditolak. Hanya admin yang dapat melakukan aksi ini.")};
  return {ok:true, auth:auth, isAdmin:isAdmin, role:role};
}
function _mrLog(bookingId, actorId, action, oldStatus, newStatus, description, metadata){
  try{
    _mrAppend(SHEET.MEETING_BOOKING_LOGS || "MEETING_BOOKING_LOGS", MEETING_BOOKING_LOG_HEADERS, {
      id: Utilities.getUuid(), booking_id: bookingId||"", actor_id: actorId||"SYSTEM", action:action||"", old_status:oldStatus||"", new_status:newStatus||"", description:description||"", metadata: metadata?JSON.stringify(metadata):"", created_at:_mrNow()
    });
  }catch(e){ Logger.log("[MR] log fail: "+e); }
}
function _mrSettings(){
  var rows=_mrRows(SHEET.MEETING_ROOM_SETTINGS || "MEETING_ROOM_SETTINGS", MEETING_ROOM_SETTINGS_HEADERS);
  var s=rows[0]||{};
  return {
    id: s.id || "default",
    operational_start_time: _mrTimeStr(s.operational_start_time) || "08:00",
    operational_end_time: _mrTimeStr(s.operational_end_time) || "18:00",
    pending_expiration_minutes: _mrNum(s.pending_expiration_minutes, 30),
    minimum_booking_duration_minutes: _mrNum(s.minimum_booking_duration_minutes, 30),
    maximum_booking_duration_minutes: _mrNum(s.maximum_booking_duration_minutes, 480),
    advance_booking_days: _mrNum(s.advance_booking_days, 30),
    cancellation_policy: s.cancellation_policy || "Pembatalan dapat dilakukan sebelum waktu meeting dimulai."
  };
}
function _mrSaveSettings(data, actor){
  var sheetName=SHEET.MEETING_ROOM_SETTINGS || "MEETING_ROOM_SETTINGS";
  var rows=_mrRows(sheetName, MEETING_ROOM_SETTINGS_HEADERS);
  var patch={
    id: "default",
    operational_start_time: _mrTimeStr(data.operational_start_time || data.operationalStartTime || "08:00") || "08:00",
    operational_end_time: _mrTimeStr(data.operational_end_time || data.operationalEndTime || "18:00") || "18:00",
    pending_expiration_minutes: _mrNum(data.pending_expiration_minutes || data.pendingExpirationMinutes, 30),
    minimum_booking_duration_minutes: _mrNum(data.minimum_booking_duration_minutes || data.minimumBookingDuration, 30),
    maximum_booking_duration_minutes: _mrNum(data.maximum_booking_duration_minutes || data.maximumBookingDuration, 480),
    advance_booking_days: _mrNum(data.advance_booking_days || data.advanceBookingDays, 30),
    cancellation_policy: _mrStr(data.cancellation_policy || data.cancellationPolicy || ""),
    updated_at: _mrNow(),
    updated_by: actor||""
  };
  if(rows.length===0) _mrAppend(sheetName, MEETING_ROOM_SETTINGS_HEADERS, patch);
  else _mrUpdateById(sheetName, MEETING_ROOM_SETTINGS_HEADERS, rows[0].id, patch);
  _mrLog("", actor||"SYSTEM", "UPDATE_SETTINGS", "", "", "Pengaturan booking diperbarui", patch);
  return patch;
}
function _mrRoomPublic(room){
  var facilities=_mrJson(room.facilities, []);
  if(!Array.isArray(facilities)) facilities=[];
  return {
    id: String(room.id||""),
    room_code: _mrStr(room.room_code),
    room_name: _mrStr(room.room_name),
    name: _mrStr(room.room_name),
    building: _mrStr(room.building),
    floor: _mrStr(room.floor),
    location: _mrStr(room.location),
    capacity: _mrNum(room.capacity,0),
    description: _mrStr(room.description),
    image_url: _mrStr(room.image_url),
    facilities: facilities,
    is_active: _mrBool(room.is_active, true)
  };
}
function _mrNormalizeRoomInput(data){
  var facilities=data.facilities;
  if(typeof facilities==="string"){ try{ facilities=JSON.parse(facilities); }catch(e){ facilities=facilities.split(",").map(function(s){return s.trim();}).filter(Boolean);} }
  if(!Array.isArray(facilities)) facilities=[];
  facilities=facilities.map(function(f){
    if(typeof f==="string") return {name:f, available:true};
    return {id:_mrStr(f.id||f.name), name:_mrStr(f.name||f.label), available: _mrBool(f.available, true)};
  }).filter(function(f){return f.name;});
  return {
    room_name:_mrStr(data.room_name||data.name),
    room_code:_mrStr(data.room_code||data.roomCode),
    building:_mrStr(data.building),
    floor:_mrStr(data.floor),
    location:_mrStr(data.location),
    capacity:_mrNum(data.capacity,0),
    description:_mrStr(data.description),
    image_url:_mrStr(data.image_url||data.imageUrl),
    facilities: JSON.stringify(facilities),
    is_active: _mrBool(data.is_active, true)
  };
}
function _mrGetRooms(includeInactive){
  var rows=_mrRows(SHEET.MEETING_ROOMS || "MEETING_ROOMS", MEETING_ROOM_HEADERS);
  var rooms=rows.map(_mrRoomPublic);
  if(!includeInactive) rooms=rooms.filter(function(r){return r.is_active;});
  // sort by name
  rooms.sort(function(a,b){ return String(a.room_name).localeCompare(String(b.room_name)); });
  return rooms;
}
function _mrEnsureDefaultRooms(){
  // No hardcoded room creation. Only ensure sheet exists.
  _mrSheet(SHEET.MEETING_ROOMS || "MEETING_ROOMS", MEETING_ROOM_HEADERS);
}
function getMeetingRooms(data) {
  try {
    data=data||{};
    _mrEnsureDefaultRooms();
    var includeInactive = _mrBool(data.includeInactive, false);
    // admin can request inactive
    var auth=_mrAuth(data,{adminOnly:false});
    if(auth.ok && auth.isAdmin && (data.includeInactive===true || data.includeInactive==="true")) includeInactive=true;
    var rooms=_mrGetRooms(includeInactive);
    return success({ rooms: rooms, total: rooms.length });
  } catch (err) { saveError("getMeetingRooms()", err.toString()); return failed(err.toString()); }
}

function getMeetingRoomDetail(data){
  try{
    data=data||{};
    var id=_mrStr(data.id||data.room_id);
    if(!id) return failed("ID ruang wajib diisi.");
    var room=_mrFindById(SHEET.MEETING_ROOMS || "MEETING_ROOMS", MEETING_ROOM_HEADERS, id);
    if(!room) return failed("Ruang meeting tidak ditemukan.");
    return success({room:_mrRoomPublic(room)});
  }catch(err){ saveError("getMeetingRoomDetail()", err.toString()); return failed(err.toString()); }
}

function createMeetingRoom(data){
  try{
    data=data||{};
    var a=_mrAuth(data,{adminOnly:true}); if(!a.ok) return a.err;
    var input=_mrNormalizeRoomInput(data);
    if(!input.room_name) return failed("Nama ruang wajib diisi.");
    if(input.capacity<=0) return failed("Kapasitas ruang harus lebih dari 0.");
    var nowStr=_mrNow();
    var room={
      id: Utilities.getUuid(),
      room_code: input.room_code || _mrCode("RM"),
      room_name: input.room_name,
      building: input.building,
      floor: input.floor,
      location: input.location,
      capacity: input.capacity,
      description: input.description,
      image_url: input.image_url,
      facilities: input.facilities,
      is_active: input.is_active,
      created_at: nowStr,
      updated_at: nowStr,
      created_by: a.auth.user.email || a.auth.user.nik || "",
      updated_by: a.auth.user.email || a.auth.user.nik || ""
    };
    _mrAppend(SHEET.MEETING_ROOMS || "MEETING_ROOMS", MEETING_ROOM_HEADERS, room);
    _mrLog("", room.created_by, "CREATE_ROOM", "", "", "Ruang dibuat: "+room.room_name, {room_id:room.id, capacity:room.capacity});
    saveActivity(room.created_by, "CREATE_MEETING_ROOM", "Meeting Room", "Membuat ruang "+room.room_name);
    return success({room:_mrRoomPublic(room)}, "Ruang meeting berhasil dibuat.");
  }catch(err){ saveError("createMeetingRoom()", err.toString()); return failed(err.toString()); }
}

function updateMeetingRoom(data){
  try{
    data=data||{};
    var a=_mrAuth(data,{adminOnly:true}); if(!a.ok) return a.err;
    var id=_mrStr(data.id||data.room_id);
    if(!id) return failed("ID ruang wajib diisi.");
    var existing=_mrFindById(SHEET.MEETING_ROOMS || "MEETING_ROOMS", MEETING_ROOM_HEADERS, id);
    if(!existing) return failed("Ruang meeting tidak ditemukan.");
    var input=_mrNormalizeRoomInput(Object.assign({}, existing, data));
    if(!input.room_name) return failed("Nama ruang wajib diisi.");
    if(input.capacity<=0) return failed("Kapasitas ruang harus lebih dari 0.");
    // detect capacity/name changes for audit
    var oldCap=_mrNum(existing.capacity,0); var newCap=input.capacity;
    var oldName=_mrStr(existing.room_name); var newName=input.room_name;
    var patch={
      room_code: input.room_code || existing.room_code,
      room_name: input.room_name,
      building: input.building,
      floor: input.floor,
      location: input.location,
      capacity: input.capacity,
      description: input.description,
      image_url: input.image_url,
      facilities: input.facilities,
      is_active: input.is_active,
      updated_at: _mrNow(),
      updated_by: a.auth.user.email || a.auth.user.nik || ""
    };
    _mrUpdateById(SHEET.MEETING_ROOMS || "MEETING_ROOMS", MEETING_ROOM_HEADERS, id, patch);
    if(oldCap!==newCap) _mrLog("", patch.updated_by, "CHANGE_ROOM_CAPACITY", String(oldCap), String(newCap), "Kapasitas ruang diubah: "+newName, {room_id:id, old:oldCap, new:newCap});
    if(oldName!==newName) _mrLog("", patch.updated_by, "CHANGE_ROOM_NAME", oldName, newName, "Nama ruang diubah", {room_id:id});
    _mrLog("", patch.updated_by, "UPDATE_ROOM", "", "", "Ruang diperbarui: "+newName, {room_id:id});
    saveActivity(patch.updated_by, "UPDATE_MEETING_ROOM", "Meeting Room", "Memperbarui ruang "+newName);
    var updated=_mrFindById(SHEET.MEETING_ROOMS || "MEETING_ROOMS", MEETING_ROOM_HEADERS, id);
    return success({room:_mrRoomPublic(updated||Object.assign({},existing,patch))}, "Ruang meeting berhasil diperbarui.");
  }catch(err){ saveError("updateMeetingRoom()", err.toString()); return failed(err.toString()); }
}

function deactivateMeetingRoom(data){
  try{
    data=data||{};
    var a=_mrAuth(data,{adminOnly:true}); if(!a.ok) return a.err;
    var id=_mrStr(data.id||data.room_id);
    if(!id) return failed("ID ruang wajib diisi.");
    var existing=_mrFindById(SHEET.MEETING_ROOMS || "MEETING_ROOMS", MEETING_ROOM_HEADERS, id);
    if(!existing) return failed("Ruang meeting tidak ditemukan.");
    var active=_mrBool(data.is_active, false);
    _mrUpdateById(SHEET.MEETING_ROOMS || "MEETING_ROOMS", MEETING_ROOM_HEADERS, id, {is_active:active, updated_at:_mrNow(), updated_by:a.auth.user.email||""});
    _mrLog("", a.auth.user.email||"", active?"ACTIVATE_ROOM":"DEACTIVATE_ROOM", String(existing.is_active), String(active), (active?"Aktivasi":"Nonaktifkan")+" ruang "+existing.room_name, {room_id:id});
    return success({id:id, is_active:active}, active?"Ruang diaktifkan.":"Ruang dinonaktifkan.");
  }catch(err){ saveError("deactivateMeetingRoom()", err.toString()); return failed(err.toString()); }
}
function _mrNormalizeBookingInput(data, authUser){
  var roomId=_mrStr(data.room_id||data.roomId||data.room);
  var rawBookingDate=data.booking_date||data.date;
  var bookingDate=_mrDateStr(rawBookingDate);
  var start=_mrTimeStr(data.start_time||data.startTime||data.time);
  var end=_mrTimeStr(data.end_time||data.endTime);
  // support single time + duration? If only start given, default 1 hour
  if(start && !end){
    var sm=_mrTimeToMin(start); if(sm>=0) end=_mrMinToTime(sm+60);
  }
  var facilities=data.requested_facilities||data.facilities;
  if(typeof facilities==="string"){ try{ facilities=JSON.parse(facilities); }catch(e){ facilities=facilities.split(",").map(function(s){return s.trim();}).filter(Boolean);} }
  if(!Array.isArray(facilities)) facilities=[];
  facilities=facilities.map(function(f){ return typeof f==="string"? _mrStr(f):_mrStr(f.name||f.label); }).filter(Boolean);
  return {
    room_id: roomId,
    booking_date: bookingDate,
    start_time: start,
    end_time: end,
    participant_count: _mrNum(data.participant_count||data.participants,0),
    meeting_title: _mrStr(data.meeting_title||data.title||data.purpose||"Meeting"),
    agenda: _mrStr(data.agenda||data.purpose||data.meeting_title||""),
    requested_facilities: JSON.stringify(facilities),
    notes: _mrStr(data.notes||data.note||""),
    contact_number: _mrStr(data.contact_number||data.contact||data.phone||authUser.phone||"")
  };
}

function _mrBookingPublic(b, opts){
  opts=opts||{};
  var facilities=_mrJson(b.requested_facilities, []);
  if(!Array.isArray(facilities)) facilities=[];
  var out={
    id:String(b.id||""),
    booking_code:_mrStr(b.booking_code),
    room_id:_mrStr(b.room_id),
    room_name:_mrStr(b.room_name),
    room:_mrStr(b.room_id),
    user_id:_mrStr(b.user_id),
    employee_name:_mrStr(b.employee_name),
    employee_id:_mrStr(b.employee_id),
    department:_mrStr(b.department),
    company:_mrStr(b.company),
    meeting_title:_mrStr(b.meeting_title),
    agenda:_mrStr(b.agenda),
    booking_date:_mrDateStr(b.booking_date),
    date:_mrDateStr(b.booking_date),
    start_time:_mrTimeStr(b.start_time),
    end_time:_mrTimeStr(b.end_time),
    time:_mrTimeStr(b.start_time),
    participant_count:_mrNum(b.participant_count,0),
    participants:_mrNum(b.participant_count,0),
    requested_facilities:facilities,
    notes:_mrStr(b.notes),
    status:_mrStr(b.status||BOOKING_STATUS.PENDING).toUpperCase(),
    rejection_reason:_mrStr(b.rejection_reason),
    cancellation_reason:_mrStr(b.cancellation_reason),
    approved_by:_mrStr(b.approved_by),
    approved_at:_mrStr(b.approved_at),
    expires_at:_mrStr(b.expires_at),
    created_at:_mrStr(b.created_at),
    updated_at:_mrStr(b.updated_at),
    organizer:_mrStr(b.email || b.user_id)
  };
  if(opts.includeContact){
    out.email=_mrStr(b.email);
    out.contact_number=_mrStr(b.contact_number);
  }
  return out;
}

function _mrCanViewBooking(authCtx, booking){
  if(authCtx.isAdmin) return true;
  var uid=_mrStr(authCtx.auth.user.email||authCtx.auth.user.nik||"");
  return uid && (uid===_mrStr(booking.user_id) || uid===_mrStr(booking.email));
}
function _mrExpirePendingBookings(){
  var sheetName=SHEET.MEETING_BOOKINGS || "MEETING_BOOKINGS";
  var rows=_mrRows(sheetName, MEETING_BOOKING_HEADERS);
  var nowMs=_mrNowDate().getTime();
  var changed=[];
  rows.forEach(function(b){
    if(String(b.status).toUpperCase()!==BOOKING_STATUS.PENDING) return;
    var exp=b.expires_at ? new Date(b.expires_at).getTime() : 0;
    if(exp && exp < nowMs){
      _mrUpdateById(sheetName, MEETING_BOOKING_HEADERS, b.id, {status:BOOKING_STATUS.EXPIRED, updated_at:_mrNow()});
      _mrLog(b.id, "SYSTEM", "EXPIRE_BOOKING", BOOKING_STATUS.PENDING, BOOKING_STATUS.EXPIRED, "Booking pending kedaluwarsa", {expires_at:b.expires_at});
      changed.push(b.id);
      try{ _mrNotifyBookingStatus(Object.assign({}, b, {status:BOOKING_STATUS.EXPIRED}), "EXPIRED"); }catch(e){ Logger.log("[MR] expire notify fail "+e); }
    }
  });
  return changed;
}

function _mrFindConflicts(roomId, date, startMin, endMin, excludeId){
  var rows=_mrRows(SHEET.MEETING_BOOKINGS || "MEETING_BOOKINGS", MEETING_BOOKING_HEADERS);
  return rows.filter(function(b){
    if(excludeId && String(b.id)===String(excludeId)) return false;
    var st=String(b.status||"").toUpperCase();
    if([BOOKING_STATUS.PENDING, BOOKING_STATUS.APPROVED].indexOf(st)===-1) return false;
    if(String(b.room_id)!==String(roomId)) return false;
    if(_mrDateStr(b.booking_date)!==String(date)) return false;
    var bs=_mrTimeToMin(b.start_time); var be=_mrTimeToMin(b.end_time);
    if(bs<0||be<0) return false;
    return _mrOverlap(startMin,endMin,bs,be);
  });
}

function _mrValidateBooking(input, room, settings, excludeId){
  if(!input.room_id) return "Ruang meeting wajib dipilih.";
  if(!room) return "Ruang meeting tidak ditemukan.";
  if(!_mrBool(room.is_active,true)) return "Ruang meeting tidak aktif.";
  if(!input.booking_date || !_mrValidDate(input.booking_date)) return "Tanggal meeting tidak valid.";
  if(!_mrValidTime(input.start_time) || !_mrValidTime(input.end_time)) return "Waktu meeting tidak valid.";
  var startMin=_mrTimeToMin(input.start_time); var endMin=_mrTimeToMin(input.end_time);
  if(endMin<=startMin) return "Waktu selesai harus lebih besar dari waktu mulai.";
  var dur=endMin-startMin;
  if(dur < _mrNum(settings.minimum_booking_duration_minutes,30)) return "Durasi booking minimal "+settings.minimum_booking_duration_minutes+" menit.";
  if(dur > _mrNum(settings.maximum_booking_duration_minutes,480)) return "Durasi booking melebihi batas maksimum.";
  var opStart=_mrTimeToMin(settings.operational_start_time||"08:00");
  var opEnd=_mrTimeToMin(settings.operational_end_time||"18:00");
  if(startMin < opStart || endMin > opEnd) return "Booking harus dalam jam operasional "+(_mrTimeStr(settings.operational_start_time)||"08:00")+" - "+(_mrTimeStr(settings.operational_end_time)||"18:00")+".";
  if(input.booking_date < _mrToday()) return "Tanggal meeting tidak boleh di masa lalu.";
  // advance booking limit
  var maxDate=new Date(); maxDate.setDate(maxDate.getDate()+_mrNum(settings.advance_booking_days,30));
  var maxStr=Utilities.formatDate(maxDate, CONFIG.TIMEZONE, "yyyy-MM-dd");
  if(input.booking_date > maxStr) return "Booking hanya dapat dilakukan maksimal "+settings.advance_booking_days+" hari ke depan.";
  if(input.participant_count<=0) return "Jumlah peserta harus lebih dari 0.";
  if(input.participant_count > _mrNum(room.capacity,0)) return "Jumlah peserta melebihi kapasitas maksimum ruangan.";
  // facilities must exist in room
  var roomFacilities=_mrJson(room.facilities, []); if(!Array.isArray(roomFacilities)) roomFacilities=[];
  var allowed=roomFacilities.filter(function(f){return f && (f.available===true||f.available==="true"||f.available===undefined);}).map(function(f){return String(f.name||f).toLowerCase();});
  var requested=_mrJson(input.requested_facilities, []); if(!Array.isArray(requested)) requested=[];
  for(var i=0;i<requested.length;i++){
    var r=String(requested[i]||"").toLowerCase();
    if(r && allowed.indexOf(r)===-1) return "Fasilitas '"+requested[i]+"' tidak tersedia di ruang ini.";
  }
  var conflicts=_mrFindConflicts(input.room_id, input.booking_date, startMin, endMin, excludeId);
  if(conflicts.length>0) return "Waktu booking bentrok dengan jadwal lain di ruang ini.";
  return "";
}
function createMeetingBooking(data){
  try{
    data=data||{};
    var a=_mrAuth(data,{adminOnly:false}); if(!a.ok) return a.err;
    _mrExpirePendingBookings();
    _mrEnsureDefaultRooms();
    var settings=_mrSettings();
    var input=_mrNormalizeBookingInput(data, a.auth.user);
    var room=_mrFindById(SHEET.MEETING_ROOMS || "MEETING_ROOMS", MEETING_ROOM_HEADERS, input.room_id);
    // allow room by name fallback
    if(!room){
      var rooms=_mrRows(SHEET.MEETING_ROOMS || "MEETING_ROOMS", MEETING_ROOM_HEADERS);
      for(var i=0;i<rooms.length;i++){ if(String(rooms[i].room_name)===String(input.room_id) || String(rooms[i].room_code)===String(input.room_id)){ room=rooms[i]; input.room_id=String(room.id); break; } }
    }
    var err=_mrValidateBooking(input, room, settings, null);
    if(err) return failed(err);

    var nowStr=_mrNow();
    var expMs=new Date().getTime() + (_mrNum(settings.pending_expiration_minutes,30)*60*1000);
    var expStr=Utilities.formatDate(new Date(expMs), CONFIG.TIMEZONE, CONFIG.DATE_FORMAT.DATETIME);
    var user=a.auth.user;
    var booking={
      id: Utilities.getUuid(),
      booking_code: _mrCode("BK"),
      room_id: String(room.id),
      room_name: _mrStr(room.room_name),
      user_id: _mrStr(user.email || user.nik || ""),
      employee_name: _mrStr(user.name || user.nama || ""),
      employee_id: _mrStr(user.nik || ""),
      department: _mrStr(data.department || data.departemen || ""),
      company: _mrStr(data.company || "Radiant Group Duri"),
      email: _mrStr(user.email || data.email || ""),
      contact_number: _mrStr(input.contact_number || data.phone || ""),
      meeting_title: input.meeting_title,
      agenda: input.agenda,
      booking_date: input.booking_date,
      start_time: input.start_time,
      end_time: input.end_time,
      participant_count: input.participant_count,
      requested_facilities: input.requested_facilities,
      notes: input.notes,
      status: BOOKING_STATUS.PENDING,
      rejection_reason: "",
      cancellation_reason: "",
      approved_by: "",
      approved_at: "",
      expires_at: expStr,
      created_at: nowStr,
      updated_at: nowStr,
      created_by: _mrStr(user.email || user.nik || "")
    };

    // lock to reduce race risk
    var lock=LockService.getScriptLock();
    try{ lock.waitLock(10000); }catch(e){}
    try{
      // revalidate conflicts inside lock
      var err2=_mrValidateBooking(input, room, settings, null);
      if(err2) return failed(err2);
      _mrAppend(SHEET.MEETING_BOOKINGS || "MEETING_BOOKINGS", MEETING_BOOKING_HEADERS, booking);
    } finally {
      try{ lock.releaseLock(); }catch(e){}
    }

    _mrLog(booking.id, booking.user_id, "CREATE_BOOKING", "", BOOKING_STATUS.PENDING, "Booking dibuat", {room:booking.room_name, date:_mrDateStr(booking.booking_date), start:_mrTimeStr(booking.start_time), end:_mrTimeStr(booking.end_time)});
    saveActivity(booking.user_id, "CREATE_MEETING_BOOKING", "Meeting Booking", "Booking "+booking.booking_code+" ("+booking.room_name+")");

    // notify management (email + in-app)
    try{ _mrNotifyBookingCreated(booking, room); }catch(e){ Logger.log("[MR] notify create fail: "+e); }

    return success({booking:_mrBookingPublic(booking,{includeContact:true})}, "Pengajuan booking berhasil dikirim dan menunggu persetujuan admin.");
  }catch(err){ saveError("createMeetingBooking()", err.toString()); return failed(err.toString()); }
}

function getMeetingBookings(data){
  try{
    data=data||{};
    var a=_mrAuth(data,{adminOnly:false}); if(!a.ok) return a.err;
    _mrExpirePendingBookings();
    var rows=_mrRows(SHEET.MEETING_BOOKINGS || "MEETING_BOOKINGS", MEETING_BOOKING_HEADERS);
    var mineOnly = _mrBool(data.mine, false) || _mrStr(data.scope).toLowerCase()==="mine";
    var statusFilter=_mrStr(data.status).toUpperCase();
    var roomFilter=_mrStr(data.room_id||data.room);
    var dateFrom=_mrStr(data.date_from||data.dateFrom);
    var dateTo=_mrStr(data.date_to||data.dateTo);
    var q=_mrStr(data.q||data.keyword).toLowerCase();
    var list=rows.filter(function(b){
      if(mineOnly && !_mrCanViewBooking({isAdmin:false, auth:a.auth}, b)) return false;
      if(!mineOnly && !a.isAdmin){
        // non-admin without mine flag still only see own
        if(!_mrCanViewBooking(a,b)) return false;
      }
      var st=String(b.status||"").toUpperCase();
      if(statusFilter && st!==statusFilter) return false;
      if(roomFilter && String(b.room_id)!==roomFilter && String(b.room_name)!==roomFilter) return false;
      var bd=_mrDateStr(b.booking_date);
      if(dateFrom && bd < dateFrom) return false;
      if(dateTo && bd > dateTo) return false;
      if(q){
        var hay=[b.booking_code,b.employee_name,b.department,b.meeting_title,b.room_name,b.status].join(" ").toLowerCase();
        if(hay.indexOf(q)===-1) return false;
      }
      return true;
    }).map(function(b){
      // hide contact details from other users in general list
      var includeContact = a.isAdmin || _mrCanViewBooking({isAdmin:false,auth:a.auth}, b);
      var pub=_mrBookingPublic(b,{includeContact:includeContact});
      if(!a.isAdmin && !_mrCanViewBooking({isAdmin:false,auth:a.auth}, b)){
        pub.employee_name = "Pegawai"; pub.employee_id=""; pub.department=pub.department||""; pub.email=""; pub.contact_number="";
      }
      return pub;
    });
    // sort desc
    list.sort(function(x,y){ return String(y.created_at).localeCompare(String(x.created_at)); });
    return success({bookings:list, total:list.length});
  }catch(err){ saveError("getMeetingBookings()", err.toString()); return failed(err.toString()); }
}

function getMeetingBookingDetail(data){
  try{
    data=data||{}; var a=_mrAuth(data,{adminOnly:false}); if(!a.ok) return a.err;
    _mrExpirePendingBookings();
    var id=_mrStr(data.id||data.booking_id);
    if(!id) return failed("ID booking wajib diisi.");
    var b=_mrFindById(SHEET.MEETING_BOOKINGS || "MEETING_BOOKINGS", MEETING_BOOKING_HEADERS, id);
    if(!b) return failed("Booking tidak ditemukan.");
    if(!_mrCanViewBooking(a,b)) return failed("Akses ditolak.");
    var logs=_mrRows(SHEET.MEETING_BOOKING_LOGS || "MEETING_BOOKING_LOGS", MEETING_BOOKING_LOG_HEADERS)
      .filter(function(l){return String(l.booking_id)===String(id);})
      .sort(function(x,y){ return String(y.created_at).localeCompare(String(x.created_at)); })
      .map(function(l){ return {id:l.id, action:l.action, old_status:l.old_status, new_status:l.new_status, description:l.description, actor_id:l.actor_id, created_at:l.created_at}; });
    return success({booking:_mrBookingPublic(b,{includeContact:a.isAdmin || _mrCanViewBooking({isAdmin:false,auth:a.auth},b)}), logs:logs});
  }catch(err){ saveError("getMeetingBookingDetail()", err.toString()); return failed(err.toString()); }
}
function approveMeetingBooking(data){
  try{
    data=data||{}; var a=_mrAuth(data,{adminOnly:true}); if(!a.ok) return a.err;
    _mrExpirePendingBookings();
    var id=_mrStr(data.id||data.booking_id); if(!id) return failed("ID booking wajib diisi.");
    var booking=_mrFindById(SHEET.MEETING_BOOKINGS || "MEETING_BOOKINGS", MEETING_BOOKING_HEADERS, id);
    if(!booking) return failed("Booking tidak ditemukan.");
    var st=String(booking.status||"").toUpperCase();
    if(st!==BOOKING_STATUS.PENDING) return failed("Hanya booking berstatus PENDING yang dapat disetujui.");

    var room=_mrFindById(SHEET.MEETING_ROOMS || "MEETING_ROOMS", MEETING_ROOM_HEADERS, booking.room_id);
    if(!room) return failed("Ruang meeting tidak ditemukan.");
    if(!_mrBool(room.is_active,true)) return failed("Ruang meeting tidak aktif.");

    var settings=_mrSettings();
    var input=_mrNormalizeBookingInput(booking, {});
    var err=_mrValidateBooking(input, room, settings, id); // revalidate conflicts excluding this booking
    if(err) return failed("Tidak dapat menyetujui booking. "+err);

    var lock=LockService.getScriptLock();
    try{ lock.waitLock(10000); }catch(e){}
    try{
      var err2=_mrValidateBooking(input, room, settings, id);
      if(err2) return failed("Tidak dapat menyetujui booking. "+err2);
      var patch={status:BOOKING_STATUS.APPROVED, approved_by:_mrStr(a.auth.user.email||a.auth.user.name||""), approved_at:_mrNow(), updated_at:_mrNow(), rejection_reason:""};
      _mrUpdateById(SHEET.MEETING_BOOKINGS || "MEETING_BOOKINGS", MEETING_BOOKING_HEADERS, id, patch);
      _mrLog(id, patch.approved_by, "APPROVE_BOOKING", BOOKING_STATUS.PENDING, BOOKING_STATUS.APPROVED, "Booking disetujui", {});
      saveActivity(patch.approved_by, "APPROVE_MEETING_BOOKING", "Meeting Booking", "Menyetujui booking "+booking.booking_code);
      var updated=Object.assign({}, booking, patch);
      try{ _mrNotifyBookingStatus(updated, "APPROVED"); }catch(e){ Logger.log("[MR] approve notify fail: "+e); }
      return success({booking:_mrBookingPublic(updated,{includeContact:true})}, "Booking berhasil disetujui.");
    } finally { try{ lock.releaseLock(); }catch(e){} }
  }catch(err){ saveError("approveMeetingBooking()", err.toString()); return failed(err.toString()); }
}

function rejectMeetingBooking(data){
  try{
    data=data||{}; var a=_mrAuth(data,{adminOnly:true}); if(!a.ok) return a.err;
    var id=_mrStr(data.id||data.booking_id); if(!id) return failed("ID booking wajib diisi.");
    var reason=_mrStr(data.reason||data.rejection_reason);
    if(!reason) return failed("Alasan penolakan wajib diisi.");
    var booking=_mrFindById(SHEET.MEETING_BOOKINGS || "MEETING_BOOKINGS", MEETING_BOOKING_HEADERS, id);
    if(!booking) return failed("Booking tidak ditemukan.");
    var st=String(booking.status||"").toUpperCase();
    if(st!==BOOKING_STATUS.PENDING) return failed("Hanya booking berstatus PENDING yang dapat ditolak.");
    var patch={status:BOOKING_STATUS.REJECTED, rejection_reason:reason, approved_by:_mrStr(a.auth.user.email||a.auth.user.name||""), approved_at:_mrNow(), updated_at:_mrNow()};
    _mrUpdateById(SHEET.MEETING_BOOKINGS || "MEETING_BOOKINGS", MEETING_BOOKING_HEADERS, id, patch);
    _mrLog(id, patch.approved_by, "REJECT_BOOKING", BOOKING_STATUS.PENDING, BOOKING_STATUS.REJECTED, "Booking ditolak: "+reason, {reason:reason});
    saveActivity(patch.approved_by, "REJECT_MEETING_BOOKING", "Meeting Booking", "Menolak booking "+booking.booking_code);
    var updated=Object.assign({}, booking, patch);
    try{ _mrNotifyBookingStatus(updated, "REJECTED"); }catch(e){ Logger.log("[MR] reject notify fail: "+e); }
    return success({booking:_mrBookingPublic(updated,{includeContact:true})}, "Booking berhasil ditolak.");
  }catch(err){ saveError("rejectMeetingBooking()", err.toString()); return failed(err.toString()); }
}

function cancelMeetingBooking(data){
  try{
    data=data||{}; var a=_mrAuth(data,{adminOnly:false}); if(!a.ok) return a.err;
    var id=_mrStr(data.id||data.booking_id); if(!id) return failed("ID booking wajib diisi.");
    var reason=_mrStr(data.reason||data.cancellation_reason);
    var booking=_mrFindById(SHEET.MEETING_BOOKINGS || "MEETING_BOOKINGS", MEETING_BOOKING_HEADERS, id);
    if(!booking) return failed("Booking tidak ditemukan.");
    if(!_mrCanViewBooking(a, booking)) return failed("Akses ditolak.");
    var st=String(booking.status||"").toUpperCase();
    if([BOOKING_STATUS.CANCELLED, BOOKING_STATUS.REJECTED, BOOKING_STATUS.COMPLETED, BOOKING_STATUS.EXPIRED].indexOf(st)!==-1) return failed("Booking tidak dapat dibatalkan.");
    // employee can cancel own only when PENDING/APPROVED; admin can cancel any with reason
    if(!a.isAdmin){
      var uid=_mrStr(a.auth.user.email||a.auth.user.nik||"");
      if(uid !== _mrStr(booking.user_id) && uid !== _mrStr(booking.email)) return failed("Anda tidak dapat membatalkan booking ini.");
      // optional rule: cannot cancel past start
      if(_mrDateStr(booking.booking_date) < _mrToday()) return failed("Booking yang sudah lewat tidak dapat dibatalkan.");
    } else {
      if(!reason) return failed("Alasan pembatalan wajib diisi oleh admin.");
    }
    var patch={status:BOOKING_STATUS.CANCELLED, cancellation_reason:reason, updated_at:_mrNow()};
    _mrUpdateById(SHEET.MEETING_BOOKINGS || "MEETING_BOOKINGS", MEETING_BOOKING_HEADERS, id, patch);
    _mrLog(id, _mrStr(a.auth.user.email||a.auth.user.nik||""), "CANCEL_BOOKING", st, BOOKING_STATUS.CANCELLED, "Booking dibatalkan"+(reason?": "+reason:""), {reason:reason});
    var updated=Object.assign({}, booking, patch);
    try{ _mrNotifyBookingStatus(updated, "CANCELLED"); }catch(e){ Logger.log("[MR] cancel notify fail: "+e); }
    return success({booking:_mrBookingPublic(updated,{includeContact:true})}, "Booking berhasil dibatalkan.");
  }catch(err){ saveError("cancelMeetingBooking()", err.toString()); return failed(err.toString()); }
}

function getMeetingRoomSchedule(data){
  try{
    data=data||{}; var a=_mrAuth(data,{adminOnly:false}); if(!a.ok) return a.err;
    _mrExpirePendingBookings();
    var date=_mrDateStr(data.date||data.booking_date) || _mrToday();
    var roomId=_mrStr(data.room_id||data.room);
    var rows=_mrRows(SHEET.MEETING_BOOKINGS || "MEETING_BOOKINGS", MEETING_BOOKING_HEADERS);
    var bookings=rows.filter(function(b){
      if(_mrDateStr(b.booking_date)!==String(date)) return false;
      if(roomId && String(b.room_id)!==String(roomId)) return false;
      var st=String(b.status||"").toUpperCase();
      return [BOOKING_STATUS.PENDING, BOOKING_STATUS.APPROVED].indexOf(st)!==-1;
    }).map(function(b){
      var pub=_mrBookingPublic(b,{includeContact:a.isAdmin});
      // for employee calendar, hide private details of others
      if(!a.isAdmin && !_mrCanViewBooking({isAdmin:false,auth:a.auth}, b)){
        pub.meeting_title = (stLabel(pub.status)==="Disetujui"?"Terbooking":"Menunggu Persetujuan");
        pub.agenda=""; pub.employee_name=""; pub.employee_id=""; pub.email=""; pub.contact_number=""; pub.notes="";
      }
      return pub;
    });
    return success({date:date, bookings:bookings});
  }catch(err){ saveError("getMeetingRoomSchedule()", err.toString()); return failed(err.toString()); }
}

function stLabel(s){ s=String(s||"").toUpperCase(); return ({PENDING:"Menunggu",APPROVED:"Disetujui",REJECTED:"Ditolak",CANCELLED:"Dibatalkan",COMPLETED:"Selesai",EXPIRED:"Kedaluwarsa"})[s]||s; }
function getMeetingBookingSettings(data){
  try{ var a=_mrAuth(data||{},{adminOnly:false}); if(!a.ok) return a.err; return success({settings:_mrSettings()}); }catch(err){ return failed(err.toString()); }
}
function updateMeetingBookingSettings(data){
  try{ var a=_mrAuth(data||{},{adminOnly:true}); if(!a.ok) return a.err; var s=_mrSaveSettings(data||{}, a.auth.user.email||""); return success({settings:s}, "Pengaturan booking berhasil disimpan."); }catch(err){ saveError("updateMeetingBookingSettings()", err.toString()); return failed(err.toString()); }
}

function getMeetingBookingSummary(data){
  try{
    var a=_mrAuth(data||{},{adminOnly:false}); if(!a.ok) return a.err;
    _mrExpirePendingBookings();
    var rows=_mrRows(SHEET.MEETING_BOOKINGS || "MEETING_BOOKINGS", MEETING_BOOKING_HEADERS);
    var rooms=_mrGetRooms(true);
    var today=_mrToday();
    var mine=rows.filter(function(b){ return _mrCanViewBooking({isAdmin:false,auth:a.auth}, b); });
    var pending=rows.filter(function(b){return String(b.status).toUpperCase()===BOOKING_STATUS.PENDING;});
    var todayBookings=rows.filter(function(b){return _mrDateStr(b.booking_date)===today && ["PENDING","APPROVED"].indexOf(String(b.status).toUpperCase())!==-1;});
    // room availability for today (simple): available if no approved/pending covers now? We'll mark by bookings count
    var activeRooms=rooms.filter(function(r){return r.is_active;});
    var roomStats=activeRooms.map(function(r){
      var rBookings=todayBookings.filter(function(b){return String(b.room_id)===String(r.id);});
      var approved=rBookings.filter(function(b){return String(b.status).toUpperCase()==="APPROVED";}).length;
      var pendingC=rBookings.filter(function(b){return String(b.status).toUpperCase()==="PENDING";}).length;
      var status="Tersedia";
      if(rBookings.length>0 && approved>=3) status="Penuh"; // heuristic
      else if(rBookings.length>0) status="Terpakai Sebagian";
      return {room_id:r.id, status:status, bookings:rBookings.length};
    });
    return success({
      totalRooms: activeRooms.length,
      availableRooms: roomStats.filter(function(r){return r.status!=="Penuh";}).length,
      myBookings: mine.length,
      myPending: mine.filter(function(b){return String(b.status).toUpperCase()===BOOKING_STATUS.PENDING;}).length,
      pendingApproval: pending.length,
      approved: rows.filter(function(b){return String(b.status).toUpperCase()===BOOKING_STATUS.APPROVED;}).length,
      rejected: rows.filter(function(b){return String(b.status).toUpperCase()===BOOKING_STATUS.REJECTED;}).length,
      cancelled: rows.filter(function(b){return String(b.status).toUpperCase()===BOOKING_STATUS.CANCELLED;}).length,
      todayBookings: todayBookings.length,
      roomStats: roomStats
    });
  }catch(err){ saveError("getMeetingBookingSummary()", err.toString()); return failed(err.toString()); }
}

function getMeetingBookingLogs(data){
  try{
    var a=_mrAuth(data||{},{adminOnly:true}); if(!a.ok) return a.err;
    var bookingId=_mrStr((data||{}).booking_id|| (data||{}).id);
    var rows=_mrRows(SHEET.MEETING_BOOKING_LOGS || "MEETING_BOOKING_LOGS", MEETING_BOOKING_LOG_HEADERS);
    if(bookingId) rows=rows.filter(function(l){return String(l.booking_id)===String(bookingId);});
    rows.sort(function(x,y){ return String(y.created_at).localeCompare(String(x.created_at)); });
    return success({logs: rows.slice(0,500).map(function(l){ return {id:l.id, booking_id:l.booking_id, actor_id:l.actor_id, action:l.action, old_status:l.old_status, new_status:l.new_status, description:l.description, metadata:l.metadata, created_at:l.created_at}; })});
  }catch(err){ saveError("getMeetingBookingLogs()", err.toString()); return failed(err.toString()); }
}
function _mrNotifCreate(userId, bookingId, type, title, message, roleTarget){
  try{
    _mrAppend(SHEET.MEETING_BOOKING_NOTIFICATIONS || "MEETING_BOOKING_NOTIFICATIONS", MEETING_NOTIFICATION_HEADERS, {
      id:Utilities.getUuid(), user_id:_mrStr(userId), booking_id:_mrStr(bookingId), notification_type:_mrStr(type), title:_mrStr(title), message:_mrStr(message), is_read:false, created_at:_mrNow(), role_target:_mrStr(roleTarget||"")
    });
  }catch(e){ Logger.log("[MR] notif create fail: "+e); }
}

function _mrGetAdminRecipients(){
  // Use existing configured email recipients from CONFIG
  var to=CONFIG && CONFIG.EMAIL && CONFIG.EMAIL.NOTIFICATION_TO ? CONFIG.EMAIL.NOTIFICATION_TO : "building.management-duri@radiant-utama.com";
  var cc=(CONFIG && CONFIG.EMAIL && CONFIG.EMAIL.CC_LIST) ? CONFIG.EMAIL.CC_LIST.slice() : [];
  return {to:to, cc:cc};
}

function _mrDashboardUrl(){
  return "https://bcs-radiant.vercel.app/meeting-room-admin.html";
}
function _mrUserBookingUrl(){
  return "https://bcs-radiant.vercel.app/user-booking.html";
}

function _mrSendEmailSafe(payload){
  try{
    if(typeof bcsSendEmail_ !== "function") { Logger.log("[MR] bcsSendEmail_ not available"); return false; }
    bcsSendEmail_(payload);
    // log via saveEmailLog if exists
    try{ if(typeof saveEmailLog === "function") saveEmailLog({id:payload.booking_code||payload.bookingId||"-", reportId:payload.booking_code||payload.bookingId||"-"}, payload.to, payload.subject, payload.cc?String(payload.cc).split(",").map(function(s){return s.trim();}).filter(Boolean):[]); }catch(e){}
    return true;
  }catch(e){ Logger.log("[MR] email fail: "+e); return false; }
}

function _mrFormatFacilities(fac){ var arr=_mrJson(fac,[]); if(!Array.isArray(arr)) return ""; return arr.map(function(x){return typeof x==='string'?x:(x.name||x.label||"");}).filter(Boolean).join(", "); }
function _mrStatusLabel(s){ s=String(s||"").toUpperCase(); return ({PENDING:"MENUNGGU PERSETUJUAN",APPROVED:"DISETUJUI",REJECTED:"DITOLAK",CANCELLED:"DIBATALKAN",COMPLETED:"SELESAI",EXPIRED:"KEDALUWARSA"})[s]||s; }
function _mrStatusColor(s){ s=String(s||"").toUpperCase(); return ({PENDING:"#d97706",APPROVED:"#16a34a",REJECTED:"#dc2626",CANCELLED:"#6b7280",COMPLETED:"#2563eb",EXPIRED:"#9333ea"})[s]||"#334155"; }

function _mrBookingEmailHtml(title, intro, booking, extraHtml, ctaUrl, ctaLabel){
  var status=_mrStr(booking.status).toUpperCase();
  var statusLabel=_mrStatusLabel(status);
  var statusColor="#1e5eff";
  if(status==="APPROVED")statusColor="#16a34a";
  if(status==="REJECTED")statusColor="#dc2626";
  if(status==="CANCELLED")statusColor="#64748b";
  var rows=[
    ["Kode Booking", _mrStr(booking.booking_code)],
    ["Nama Pemohon", _mrStr(booking.employee_name)],
    ["Departemen", _mrStr(booking.department||"-")],
    ["Ruang Meeting", _mrStr(booking.room_name)],
    ["Judul Meeting", _mrStr(booking.title||"-")],
    ["Tanggal Booking", _mrDateStr(booking.booking_date)],
    ["Waktu", _mrTimeStr(booking.start_time)+" - "+_mrTimeStr(booking.end_time)+" WIB"],
    ["Jumlah Peserta", String(_mrNum(booking.participant_count,0))+" orang"],
    ["Status", '<span style="display:inline-block;padding:4px 12px;border-radius:8px;background:'+statusColor+'15;color:'+statusColor+';font-weight:700;font-size:12px">'+statusLabel+'</span>']
  ];
  var rowsHtml=rows.map(function(r){ return '<tr><td style="padding:10px 0;color:#64748b;font-size:14px;width:140px;vertical-align:top;font-weight:500">'+r[0]+'</td><td style="padding:10px 0;color:#0f172a;font-size:14px;font-weight:600">'+String(r[1]||"-")+'</td></tr>'; }).join("");
  var agendaHtml=booking.agenda?'<tr><td style="padding:10px 0;color:#64748b;font-size:14px;width:140px;vertical-align:top;font-weight:500">Agenda</td><td style="padding:10px 0;color:#0f172a;font-size:14px">'+_mrStr(booking.agenda)+'</td></tr>':'';
  var notesHtml=booking.notes?'<tr><td style="padding:10px 0;color:#64748b;font-size:14px;width:140px;vertical-align:top;font-weight:500">Catatan</td><td style="padding:10px 0;color:#0f172a;font-size:14px">'+_mrStr(booking.notes)+'</td></tr>':'';
  return '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head><body style="margin:0;padding:0;background:#f8fafc;font-family:Arial,sans-serif">'+
    '<table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f8fafc;padding:20px 0">'+
      '<tr><td align="center">'+
        '<table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;background:#fff;border-radius:20px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.06)">'+
          '<tr><td style="background:linear-gradient(135deg,#1e5eff,#0d4ed8);padding:28px 28px 24px">'+
            '<div style="color:rgba(255,255,255,0.85);font-size:12px;letter-spacing:1px;font-weight:600;margin-bottom:8px">BUILDING CARE SYSTEM</div>'+
            '<h1 style="margin:0;font-size:20px;color:#fff;font-weight:800;line-height:1.3">'+title+'</h1>'+
          '</td></tr>'+
          '<tr><td style="padding:28px">'+
            '<p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#334155">'+intro+'</p>'+
            '<div style="background:#f8fafc;border-radius:14px;padding:20px;margin-bottom:24px">'+
              '<table width="100%" cellpadding="0" cellspacing="0" border="0">'+rowsHtml+agendaHtml+notesHtml+'</table>'+
            '</div>'+
            (extraHtml||'')+
            '<div style="text-align:center;margin-top:28px">'+
              '<a href="'+ctaUrl+'" style="display:inline-block;background:#1e5eff;color:#fff;padding:14px 36px;border-radius:14px;font-weight:700;font-size:15px;text-decoration:none;box-shadow:0 8px 20px rgba(30,94,255,0.25)">'+ctaLabel+'</a>'+
            '</div>'+
          '</td></tr>'+
          '<tr><td style="background:#f8fafc;padding:20px;text-align:center;border-top:1px solid #e2e8f0">'+
            '<p style="margin:0;font-size:12px;color:#94a3b8;line-height:1.5">Email ini dikirim otomatis oleh Building Care System.<br>Mohon tidak membalas email ini.<br><a href="https://api.whatsapp.com/send?phone=6282167472765" style="color:#1e5eff;text-decoration:none;font-weight:600">assyaref.dev</a></p>'+
          '</td></tr>'+
        '</table>'+
      '</td></tr>'+
    '</table></body></html>';
 }


function _mrNotifyBookingCreated(booking, room){
  var recipients=_mrGetAdminRecipients();
  var subject='[BCS] Pengajuan Booking Ruang Meeting Baru - '+_mrStr(booking.booking_code);
  var intro='Ada pengajuan booking ruang meeting baru yang membutuhkan persetujuan Admin Building Management.';
  var html=_mrBookingEmailHtml('Pengajuan Booking Ruang Meeting Baru', intro, booking, '<p style="margin-top:18px;padding:12px 14px;background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;color:#9a3412"><b>Perlu tindakan:</b> Silakan buka dashboard BCS untuk menyetujui atau menolak pengajuan ini.</p>', _mrDashboardUrl(), 'Buka Dashboard Admin');
  var plain='Pengajuan booking ruang meeting baru\nKode: '+booking.booking_code+'\nPemohon: '+booking.employee_name+'\nRuang: '+booking.room_name+'\nTanggal: '+_mrDateStr(booking.booking_date)+'\nWaktu: '+_mrTimeStr(booking.start_time)+'-'+_mrTimeStr(booking.end_time)+' WIB\nStatus: MENUNGGU PERSETUJUAN\nBuka: '+_mrDashboardUrl();
  _mrNotifCreate("", booking.id, "NEW_BOOKING", "Booking Baru Menunggu Persetujuan", booking.employee_name+" mengajukan "+booking.room_name+" ("+_mrDateStr(booking.booking_date)+" "+_mrTimeStr(booking.start_time)+"-"+_mrTimeStr(booking.end_time)+")", "ADMIN");
  var sent=_mrSendEmailSafe({to:recipients.to, cc:recipients.cc.join(","), subject:subject, body:plain, htmlBody:html, booking_code:booking.booking_code, replyTo:CONFIG.EMAIL.NOTIFICATION_TO||recipients.to});
  // Also send notification to requester/user
  var userEmail = _mrStr(booking.email || booking.user_id);
  if(userEmail && userEmail.indexOf("@") > -1){
    var userSubject = '[BCS] Booking Ruang Meeting Berhasil Diajukan - ' + _mrStr(booking.booking_code);
    var userIntro = 'Booking ruang meeting Anda telah berhasil diajukan dan sedang menunggu persetujuan Admin Building Management.';
    var userHtml = _mrBookingEmailHtml('Booking Ruang Meeting Berhasil Diajukan', userIntro, booking, '', _mrUserBookingUrl(), 'Lihat Booking Saya');
    var userPlain = 'Booking ruang meeting berhasil diajukan' + '\nKode: ' + booking.booking_code + '\nRuang: ' + booking.room_name + '\nTanggal: ' + _mrDateStr(booking.booking_date) + '\nWaktu: ' + _mrTimeStr(booking.start_time) + '-' + _mrTimeStr(booking.end_time) + ' WIB\nStatus: MENUNGGU PERSETUJUAN\nBuka: ' + _mrUserBookingUrl();
    var sentUser = _mrSendEmailSafe({to:userEmail, subject:userSubject, body:userPlain, htmlBody:userHtml, booking_code:booking.booking_code, replyTo:CONFIG.EMAIL.NOTIFICATION_TO||recipients.to});
    _mrLog(booking.id, "SYSTEM", sentUser?"EMAIL_NEW_BOOKING_USER_SENT":"EMAIL_NEW_BOOKING_USER_FAILED", "", "", sentUser?"Email notifikasi booking baru dikirim ke user":"Email notifikasi booking baru ke user gagal", {to:userEmail});
  }
  _mrLog(booking.id, "SYSTEM", sent?"EMAIL_NEW_BOOKING_SENT":"EMAIL_NEW_BOOKING_FAILED", "", "", sent?"Email notifikasi booking baru dikirim ke management":"Email notifikasi booking baru gagal dikirim", {to:recipients.to, cc:recipients.cc});
}

function _mrNotifyBookingStatus(booking, type){
  var status=_mrStr(booking.status).toUpperCase();
  var userEmail=_mrStr(booking.email || booking.user_id);
  var recipients=_mrGetAdminRecipients();
  var subjectMap={
    APPROVED:'[BCS] Booking Ruang Meeting Disetujui - '+booking.booking_code,
    REJECTED:'[BCS] Booking Ruang Meeting Ditolak - '+booking.booking_code,
    CANCELLED:'[BCS] Booking Ruang Meeting Dibatalkan - '+booking.booking_code,
    EXPIRED:'[BCS] Booking Ruang Meeting Kedaluwarsa - '+booking.booking_code
  };
  var titleMap={APPROVED:'Booking Ruang Meeting Disetujui',REJECTED:'Booking Ruang Meeting Ditolak',CANCELLED:'Booking Ruang Meeting Dibatalkan',EXPIRED:'Booking Ruang Meeting Kedaluwarsa'};
  var introMap={
    APPROVED:'Pengajuan booking ruang meeting Anda telah disetujui oleh Admin Building Management.',
    REJECTED:'Pengajuan booking ruang meeting Anda ditolak oleh Admin Building Management.',
    CANCELLED:'Booking ruang meeting berikut telah dibatalkan.',
    EXPIRED:'Pengajuan booking ruang meeting Anda kedaluwarsa karena belum diproses dalam batas waktu yang ditentukan.'
  };
  var extra='';
  if(status===BOOKING_STATUS.REJECTED && _mrStr(booking.rejection_reason)) extra='<p style="margin-top:18px;padding:12px 14px;background:#fef2f2;border:1px solid #fecaca;border-radius:10px;color:#991b1b"><b>Alasan penolakan:</b> '+_mrStr(booking.rejection_reason)+'</p>';
  if(status===BOOKING_STATUS.CANCELLED && _mrStr(booking.cancellation_reason)) extra='<p style="margin-top:18px;padding:12px 14px;background:#f9fafb;border:1px solid #e5e7eb;border-radius:10px;color:#374151"><b>Alasan pembatalan:</b> '+_mrStr(booking.cancellation_reason)+'</p>';
  var html=_mrBookingEmailHtml(titleMap[type]||'Update Booking Ruang Meeting', introMap[type]||'Status booking Anda diperbarui.', booking, extra, _mrUserBookingUrl(), 'Lihat Booking Saya');
  var plain=(titleMap[type]||'Update Booking')+'\nKode: '+booking.booking_code+'\nRuang: '+booking.room_name+'\nTanggal: '+_mrDateStr(booking.booking_date)+'\nWaktu: '+_mrTimeStr(booking.start_time)+'-'+_mrTimeStr(booking.end_time)+' WIB\nStatus: '+_mrStatusLabel(status)+(extra?'':'')+'\nBuka: '+_mrUserBookingUrl();

  // in-app to requester
  _mrNotifCreate(booking.user_id || booking.email, booking.id, type, titleMap[type]||type, 'Booking '+booking.booking_code+' - '+_mrStatusLabel(status), "USER");

  if(userEmail && userEmail.indexOf('@')>-1){
    var sentUser=_mrSendEmailSafe({to:userEmail, subject:subjectMap[type]||('[BCS] Update Booking - '+booking.booking_code), body:plain, htmlBody:html, booking_code:booking.booking_code, replyTo:CONFIG.EMAIL.NOTIFICATION_TO||recipients.to});
    _mrLog(booking.id, "SYSTEM", sentUser?"EMAIL_STATUS_USER_SENT":"EMAIL_STATUS_USER_FAILED", "", status, "Email status booking ke user "+(sentUser?"terkirim":"gagal"), {to:userEmail, type:type});
  }
  // also notify management for cancelled/expired optionally
  if(type==="CANCELLED" || type==="EXPIRED"){
    var adminSubject='[BCS] Informasi Booking '+_mrStatusLabel(status)+' - '+booking.booking_code;
    var adminHtml=_mrBookingEmailHtml('Informasi Booking '+_mrStatusLabel(status), 'Berikut informasi pembaruan status booking ruang meeting.', booking, extra, _mrDashboardUrl(), 'Buka Dashboard Admin');
    _mrSendEmailSafe({to:recipients.to, cc:recipients.cc.join(","), subject:adminSubject, body:plain, htmlBody:adminHtml, booking_code:booking.booking_code, replyTo:CONFIG.EMAIL.NOTIFICATION_TO||recipients.to});
  }
}
// =====================================================
// WRAPPERS / COMPAT API
// =====================================================
function getMeetingRoomSettings(data){ return getMeetingBookingSettings(data); }
function updateMeetingRoomSettings(data){ return updateMeetingBookingSettings(data); }
function getBookingSummary(data){ return getMeetingBookingSummary(data); }
function getMyMeetingBookings(data){ data=data||{}; data.mine=true; return getMeetingBookings(data); }
function getMeetingRoomAvailability(data){
  try{
    data=data||{};
    var a=_mrAuth(data,{adminOnly:false}); if(!a.ok) return a.err;
    _mrExpirePendingBookings();
    var date=_mrDateStr(data.date||data.booking_date) || _mrToday();
    var rooms=_mrGetRooms(false);
    var rows=_mrRows(SHEET.MEETING_BOOKINGS || "MEETING_BOOKINGS", MEETING_BOOKING_HEADERS);
    var bookings=rows.filter(function(b){ return _mrDateStr(b.booking_date)===String(date) && [BOOKING_STATUS.PENDING,BOOKING_STATUS.APPROVED].indexOf(String(b.status).toUpperCase())!==-1; });
    var availability=rooms.map(function(r){
      var rb=bookings.filter(function(b){ return String(b.room_id)===String(r.id); });
      var status=rb.length===0?"AVAILABLE":(rb.length>=4?"FULL":"PARTIAL");
      return {room_id:r.id, room_name:r.room_name, capacity:r.capacity, status:status, bookings:rb.map(function(b){ return {start_time:_mrTimeStr(b.start_time),end_time:_mrTimeStr(b.end_time),status:b.status}; })};
    });
    return success({date:date, availability:availability});
  }catch(err){ saveError("getMeetingRoomAvailability()", err.toString()); return failed(err.toString()); }
}
function getMeetingBookingNotifications(data){
  try{
    var a=_mrAuth(data||{},{adminOnly:false}); if(!a.ok) return a.err;
    var rows=_mrRows(SHEET.MEETING_BOOKING_NOTIFICATIONS || "MEETING_BOOKING_NOTIFICATIONS", MEETING_NOTIFICATION_HEADERS);
    var email=_mrStr(a.auth.user.email||"");
    var role=String(a.auth.user.role||"").toUpperCase();
    var isAdmin=["ADMIN","ADMINISTRATOR","SUPER ADMIN","SUPER_ADMIN","LEAD BRANCH SUPPORT"].indexOf(role)!==-1;
    var list=rows.filter(function(n){
      if(isAdmin && String(n.role_target||"").toUpperCase()==="ADMIN") return true;
      return String(n.user_id)===email;
    }).sort(function(x,y){return String(y.created_at).localeCompare(String(x.created_at));}).slice(0,50)
    .map(function(n){return {id:n.id, booking_id:n.booking_id, notification_type:n.notification_type, title:n.title, message:n.message, is_read:_mrBool(n.is_read,false), created_at:n.created_at};});
    return success({notifications:list, unread:list.filter(function(n){return !n.is_read;}).length});
  }catch(err){ saveError("getMeetingBookingNotifications()", err.toString()); return failed(err.toString()); }
}
function markMeetingBookingNotificationRead(data){
  try{
    var a=_mrAuth(data||{},{adminOnly:false}); if(!a.ok) return a.err;
    var id=_mrStr((data||{}).id); if(!id) return failed("ID notifikasi wajib diisi.");
    var n=_mrFindById(SHEET.MEETING_BOOKING_NOTIFICATIONS || "MEETING_BOOKING_NOTIFICATIONS", MEETING_NOTIFICATION_HEADERS, id);
    if(!n) return failed("Notifikasi tidak ditemukan.");
    _mrUpdateById(SHEET.MEETING_BOOKING_NOTIFICATIONS || "MEETING_BOOKING_NOTIFICATIONS", MEETING_NOTIFICATION_HEADERS, id, {is_read:true});
    return success({id:id, is_read:true});
  }catch(err){ return failed(err.toString()); }
}
function markAllMeetingBookingNotificationsRead(data){
  try{
    var a=_mrAuth(data||{},{adminOnly:false}); if(!a.ok) return a.err;
    var rows=_mrRows(SHEET.MEETING_BOOKING_NOTIFICATIONS || "MEETING_BOOKING_NOTIFICATIONS", MEETING_NOTIFICATION_HEADERS);
    var email=_mrStr(a.auth.user.email||""); var role=String(a.auth.user.role||"").toUpperCase();
    var isAdmin=["ADMIN","ADMINISTRATOR","SUPER ADMIN","SUPER_ADMIN","LEAD BRANCH SUPPORT"].indexOf(role)!==-1;
    rows.forEach(function(n){
      var mine = (isAdmin && String(n.role_target||"").toUpperCase()==="ADMIN") || String(n.user_id)===email;
      if(mine && !_mrBool(n.is_read,false)) _mrUpdateById(SHEET.MEETING_BOOKING_NOTIFICATIONS || "MEETING_BOOKING_NOTIFICATIONS", MEETING_NOTIFICATION_HEADERS, n.id, {is_read:true});
    });
    return success({updated:true});
  }catch(err){ return failed(err.toString()); }
}
function runMeetingBookingAutoExpire(){
  try{ var changed=_mrExpirePendingBookings(); return success({expired:changed.length, ids:changed}); }catch(err){ return failed(err.toString()); }
}
function setupMeetingBookingAutoExpireTrigger(){
  // Run every 5 minutes
  var triggers=ScriptApp.getProjectTriggers();
  triggers.forEach(function(t){ if(t.getHandlerFunction()==='runMeetingBookingAutoExpire') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('runMeetingBookingAutoExpire').timeBased().everyMinutes(5).create();
  return success({installed:true}, 'Trigger auto-expire booking dipasang.');
}
