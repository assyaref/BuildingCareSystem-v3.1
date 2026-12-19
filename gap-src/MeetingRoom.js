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
const MEETING_ROOM_SETTINGS_HEADERS = ["id","operational_start_time","operational_end_time","pending_expiration_minutes","minimum_booking_duration_minutes","maximum_booking_duration_minutes","advance_booking_days","cancellation_policy","email_sender","email_cc","updated_at","updated_by"];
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
function _mrEsc(v){ return _mrStr(v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;"); }
function _mrNl2br(v){ return _mrEsc(v).replace(/\r?\n/g,"<br>"); }
function _mrValidEmail_(v){ return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(_mrStr(v)); }
function _mrParseEmailList_(v){
  if(Array.isArray(v)) return v.map(function(x){return _mrStr(x);}).filter(Boolean);
  return _mrStr(v).split(/[\s,;]+/).map(function(x){return x.trim();}).filter(Boolean);
}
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
  var hasSender=Object.prototype.hasOwnProperty.call(s,"email_sender");
  var hasCc=Object.prototype.hasOwnProperty.call(s,"email_cc");
  var cfgEmail=(typeof CONFIG!=="undefined" && CONFIG.EMAIL) ? CONFIG.EMAIL : {};
  var defaultSender=hasSender ? _mrStr(s.email_sender) : _mrStr(cfgEmail.FROM_EMAIL||"");
  var defaultCc=hasCc ? _mrStr(s.email_cc) : _mrParseEmailList_(cfgEmail.CC_LIST||[]).join(", ");
  return {
    id: s.id || "default",
    operational_start_time: _mrTimeStr(s.operational_start_time) || "08:00",
    operational_end_time: _mrTimeStr(s.operational_end_time) || "18:00",
    pending_expiration_minutes: _mrNum(s.pending_expiration_minutes, 30),
    minimum_booking_duration_minutes: _mrNum(s.minimum_booking_duration_minutes, 30),
    maximum_booking_duration_minutes: _mrNum(s.maximum_booking_duration_minutes, 480),
    advance_booking_days: _mrNum(s.advance_booking_days, 30),
    cancellation_policy: s.cancellation_policy || "Pembatalan dapat dilakukan sebelum waktu meeting dimulai.",
    email_sender: defaultSender,
    email_cc: defaultCc
  };
}
function _mrSaveSettings(data, actor){
  var sheetName=SHEET.MEETING_ROOM_SETTINGS || "MEETING_ROOM_SETTINGS";
  var rows=_mrRows(sheetName, MEETING_ROOM_SETTINGS_HEADERS);
  var current=_mrSettings();
  var senderInput = data.email_sender!==undefined ? data.email_sender : (data.emailSender!==undefined ? data.emailSender : (data.sender_email!==undefined ? data.sender_email : current.email_sender));
  var sender=_mrStr(senderInput);
  if(sender && !_mrValidEmail_(sender)) throw new Error("Format alamat email pengirim tidak valid: "+sender);
  var ccInput = data.email_cc!==undefined ? data.email_cc : (data.emailCc!==undefined ? data.emailCc : (data.cc_emails!==undefined ? data.cc_emails : (data.ccEmail!==undefined ? data.ccEmail : current.email_cc)));
  var ccList=_mrParseEmailList_(ccInput);
  for(var ci=0; ci<ccList.length; ci++){
    if(!_mrValidEmail_(ccList[ci])) throw new Error("Format email CC tidak valid: "+ccList[ci]);
  }
  var patch={
    id: "default",
    operational_start_time: _mrTimeStr(data.operational_start_time || data.operationalStartTime || "08:00") || "08:00",
    operational_end_time: _mrTimeStr(data.operational_end_time || data.operationalEndTime || "18:00") || "18:00",
    pending_expiration_minutes: _mrNum(data.pending_expiration_minutes || data.pendingExpirationMinutes, 30),
    minimum_booking_duration_minutes: _mrNum(data.minimum_booking_duration_minutes || data.minimumBookingDuration, 30),
    maximum_booking_duration_minutes: _mrNum(data.maximum_booking_duration_minutes || data.maximumBookingDuration, 480),
    advance_booking_days: _mrNum(data.advance_booking_days || data.advanceBookingDays, 30),
    cancellation_policy: _mrStr(data.cancellation_policy || data.cancellationPolicy || ""),
    email_sender: sender,
    email_cc: ccList.join(", "),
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
function _mrRoomImageMap(includeInactive){
  var map={};
  try{
    _mrGetRooms(includeInactive!==false).forEach(function(r){ map[String(r.id)] = _mrStr(r.image_url); });
  }catch(e){ Logger.log("[MR] room image map fail: "+e); }
  return map;
}
function _mrLockAcquire(timeoutMs){
  var lock=LockService.getScriptLock();
  try{ lock.waitLock(_mrNum(timeoutMs,10000) || 10000); }catch(e){ return null; }
  return lock;
}
function _mrLockRelease(lock){ if(lock){ try{ lock.releaseLock(); }catch(e){} } }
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
    room_image_url:_mrStr(opts.room_image_url),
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
    var lock=_mrLockAcquire(10000);
    if(!lock) return failed("Sistem sedang sibuk memproses booking lain. Silakan coba lagi.");
    try{
      // revalidate conflicts inside lock
      var err2=_mrValidateBooking(input, room, settings, null);
      if(err2) return failed(err2);
      _mrAppend(SHEET.MEETING_BOOKINGS || "MEETING_BOOKINGS", MEETING_BOOKING_HEADERS, booking);
    } finally {
      _mrLockRelease(lock);
    }

    _mrLog(booking.id, booking.user_id, "CREATE_BOOKING", "", BOOKING_STATUS.PENDING, "Booking dibuat", {room:booking.room_name, date:_mrDateStr(booking.booking_date), start:_mrTimeStr(booking.start_time), end:_mrTimeStr(booking.end_time)});
    saveActivity(booking.user_id, "CREATE_MEETING_BOOKING", "Meeting Booking", "Booking "+booking.booking_code+" ("+booking.room_name+")");

    // notify management (email + in-app)
    try{ _mrNotifyBookingCreated(booking, room); }catch(e){ Logger.log("[MR] notify create fail: "+e); }

    return success({booking:_mrBookingPublic(booking,{includeContact:true, room_image_url:_mrStr(room.image_url)})}, "Pengajuan booking berhasil dikirim dan menunggu persetujuan admin.");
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
    var roomImages=_mrRoomImageMap(true);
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
      var pub=_mrBookingPublic(b,{includeContact:includeContact, room_image_url:roomImages[String(b.room_id)]||""});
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
    var room=_mrFindById(SHEET.MEETING_ROOMS || "MEETING_ROOMS", MEETING_ROOM_HEADERS, b.room_id);
    return success({booking:_mrBookingPublic(b,{includeContact:a.isAdmin || _mrCanViewBooking({isAdmin:false,auth:a.auth},b), room_image_url:room?_mrStr(room.image_url):""}), logs:logs});
  }catch(err){ saveError("getMeetingBookingDetail()", err.toString()); return failed(err.toString()); }
}
function approveMeetingBooking(data){
  try{
    data=data||{}; var a=_mrAuth(data,{adminOnly:true}); if(!a.ok) return a.err;
    _mrExpirePendingBookings();
    var id=_mrStr(data.id||data.booking_id); if(!id) return failed("ID booking wajib diisi.");
    var lock=_mrLockAcquire(10000);
    if(!lock) return failed("Sistem sedang sibuk memproses booking lain. Silakan coba lagi.");
    var booking=null, updated=null, room=null;
    try{
      booking=_mrFindById(SHEET.MEETING_BOOKINGS || "MEETING_BOOKINGS", MEETING_BOOKING_HEADERS, id);
      if(!booking) return failed("Booking tidak ditemukan.");
      var st=String(booking.status||"").toUpperCase();
      if(st!==BOOKING_STATUS.PENDING) return failed("Hanya booking berstatus PENDING yang dapat disetujui.");

      room=_mrFindById(SHEET.MEETING_ROOMS || "MEETING_ROOMS", MEETING_ROOM_HEADERS, booking.room_id);
      if(!room) return failed("Ruang meeting tidak ditemukan.");
      if(!_mrBool(room.is_active,true)) return failed("Ruang meeting tidak aktif.");

      var settings=_mrSettings();
      var input=_mrNormalizeBookingInput(booking, {});
      var err=_mrValidateBooking(input, room, settings, id); // revalidate conflicts excluding this booking
      if(err) return failed("Tidak dapat menyetujui booking. "+err);
      var patch={status:BOOKING_STATUS.APPROVED, approved_by:_mrStr(a.auth.user.email||a.auth.user.name||""), approved_at:_mrNow(), updated_at:_mrNow(), rejection_reason:""};
      _mrUpdateById(SHEET.MEETING_BOOKINGS || "MEETING_BOOKINGS", MEETING_BOOKING_HEADERS, id, patch);
      _mrLog(id, patch.approved_by, "APPROVE_BOOKING", BOOKING_STATUS.PENDING, BOOKING_STATUS.APPROVED, "Booking disetujui", {});
      saveActivity(patch.approved_by, "APPROVE_MEETING_BOOKING", "Meeting Booking", "Menyetujui booking "+booking.booking_code);
      updated=Object.assign({}, booking, patch);
    } finally { _mrLockRelease(lock); }
    try{ _mrNotifyBookingStatus(updated, "APPROVED"); }catch(e){ Logger.log("[MR] approve notify fail: "+e); }
    return success({booking:_mrBookingPublic(updated,{includeContact:true, room_image_url:_mrStr(room&&room.image_url)})}, "Booking berhasil disetujui.");
  }catch(err){ saveError("approveMeetingBooking()", err.toString()); return failed(err.toString()); }
}

function rejectMeetingBooking(data){
  try{
    data=data||{}; var a=_mrAuth(data,{adminOnly:true}); if(!a.ok) return a.err;
    var id=_mrStr(data.id||data.booking_id); if(!id) return failed("ID booking wajib diisi.");
    var reason=_mrStr(data.reason||data.rejection_reason);
    if(!reason) return failed("Alasan penolakan wajib diisi.");
    var lock=_mrLockAcquire(10000);
    if(!lock) return failed("Sistem sedang sibuk memproses booking lain. Silakan coba lagi.");
    var booking=null, updated=null;
    try{
      booking=_mrFindById(SHEET.MEETING_BOOKINGS || "MEETING_BOOKINGS", MEETING_BOOKING_HEADERS, id);
      if(!booking) return failed("Booking tidak ditemukan.");
      var st=String(booking.status||"").toUpperCase();
      if(st!==BOOKING_STATUS.PENDING) return failed("Hanya booking berstatus PENDING yang dapat ditolak.");
      var patch={status:BOOKING_STATUS.REJECTED, rejection_reason:reason, approved_by:_mrStr(a.auth.user.email||a.auth.user.name||""), approved_at:_mrNow(), updated_at:_mrNow()};
      _mrUpdateById(SHEET.MEETING_BOOKINGS || "MEETING_BOOKINGS", MEETING_BOOKING_HEADERS, id, patch);
      _mrLog(id, patch.approved_by, "REJECT_BOOKING", BOOKING_STATUS.PENDING, BOOKING_STATUS.REJECTED, "Booking ditolak: "+reason, {reason:reason});
      saveActivity(patch.approved_by, "REJECT_MEETING_BOOKING", "Meeting Booking", "Menolak booking "+booking.booking_code);
      updated=Object.assign({}, booking, patch);
    } finally { _mrLockRelease(lock); }
    var room=_mrFindById(SHEET.MEETING_ROOMS || "MEETING_ROOMS", MEETING_ROOM_HEADERS, updated.room_id);
    try{ _mrNotifyBookingStatus(updated, "REJECTED"); }catch(e){ Logger.log("[MR] reject notify fail: "+e); }
    return success({booking:_mrBookingPublic(updated,{includeContact:true, room_image_url:room?_mrStr(room.image_url):""})}, "Booking berhasil ditolak.");
  }catch(err){ saveError("rejectMeetingBooking()", err.toString()); return failed(err.toString()); }
}

function cancelMeetingBooking(data){
  try{
    data=data||{}; var a=_mrAuth(data,{adminOnly:false}); if(!a.ok) return a.err;
    var id=_mrStr(data.id||data.booking_id); if(!id) return failed("ID booking wajib diisi.");
    var reason=_mrStr(data.reason||data.cancellation_reason);
    var lock=_mrLockAcquire(10000);
    if(!lock) return failed("Sistem sedang sibuk memproses booking lain. Silakan coba lagi.");
    var booking=null, updated=null;
    try{
      booking=_mrFindById(SHEET.MEETING_BOOKINGS || "MEETING_BOOKINGS", MEETING_BOOKING_HEADERS, id);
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
      updated=Object.assign({}, booking, patch);
    } finally { _mrLockRelease(lock); }
    var room=_mrFindById(SHEET.MEETING_ROOMS || "MEETING_ROOMS", MEETING_ROOM_HEADERS, updated.room_id);
    try{ _mrNotifyBookingStatus(updated, "CANCELLED"); }catch(e){ Logger.log("[MR] cancel notify fail: "+e); }
    return success({booking:_mrBookingPublic(updated,{includeContact:true, room_image_url:room?_mrStr(room.image_url):""})}, "Booking berhasil dibatalkan.");
  }catch(err){ saveError("cancelMeetingBooking()", err.toString()); return failed(err.toString()); }
}

function getMeetingRoomSchedule(data){
  try{
    data=data||{}; var a=_mrAuth(data,{adminOnly:false}); if(!a.ok) return a.err;
    _mrExpirePendingBookings();
    var date=_mrDateStr(data.date||data.booking_date) || _mrToday();
    var roomId=_mrStr(data.room_id||data.room);
    var rows=_mrRows(SHEET.MEETING_BOOKINGS || "MEETING_BOOKINGS", MEETING_BOOKING_HEADERS);
    var roomImages=_mrRoomImageMap(true);
    var bookings=rows.filter(function(b){
      if(_mrDateStr(b.booking_date)!==String(date)) return false;
      if(roomId && String(b.room_id)!==String(roomId)) return false;
      var st=String(b.status||"").toUpperCase();
      return [BOOKING_STATUS.PENDING, BOOKING_STATUS.APPROVED].indexOf(st)!==-1;
    }).map(function(b){
      var pub=_mrBookingPublic(b,{includeContact:a.isAdmin, room_image_url:roomImages[String(b.room_id)]||""});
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
  try{ var a=_mrAuth(data||{},{adminOnly:true}); if(!a.ok) return a.err; var s=_mrSaveSettings(data||{}, a.auth.user.email||""); return success({settings:s}, "Pengaturan booking berhasil disimpan."); }catch(err){ saveError("updateMeetingBookingSettings()", err.toString()); return failed(err.message||err.toString()); }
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
  // Use meeting-room custom recipients if configured, fallback to CONFIG
  var settings={};
  try{ settings=_mrSettings(); }catch(e){ Logger.log("[MR] settings read fail: "+e); }
  var cfgEmail=(typeof CONFIG!=="undefined" && CONFIG.EMAIL) ? CONFIG.EMAIL : {};
  var to=cfgEmail.NOTIFICATION_TO || "building.management-duri@radiant-utama.com";
  var ccList=_mrParseEmailList_(settings.email_cc);
  if(!ccList.length && !Object.prototype.hasOwnProperty.call(settings,"email_cc")) ccList=_mrParseEmailList_(cfgEmail.CC_LIST||[]);
  return {to:to, cc:ccList, senderEmail:_mrStr(settings.email_sender), senderName:cfgEmail.FROM_NAME||"Building Care System"};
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
    var p=Object.assign({}, payload||{});
    try{
      var settings=_mrSettings();
      var cfgEmail=(typeof CONFIG!=="undefined" && CONFIG.EMAIL) ? CONFIG.EMAIL : {};
      if(!p.from && settings.email_sender) p.from=settings.email_sender;
      if(!p.name) p.name=cfgEmail.FROM_NAME || "Building Care System";
    }catch(e){ Logger.log("[MR] sender read fail: "+e); }
    bcsSendEmail_(p);
    // log via saveEmailLog if exists
    try{ if(typeof saveEmailLog === "function") saveEmailLog({id:p.booking_code||p.bookingId||"-", reportId:p.booking_code||p.bookingId||"-"}, p.to, p.subject, p.cc?String(p.cc).split(",").map(function(s){return s.trim();}).filter(Boolean):[]); }catch(e){}
    return true;
  }catch(e){ Logger.log("[MR] email fail: "+e); return false; }
}

function _mrFormatFacilities(fac){ var arr=_mrJson(fac,[]); if(!Array.isArray(arr)) return ""; return arr.map(function(x){return typeof x==='string'?x:(x.name||x.label||"");}).filter(Boolean).join(", "); }
function _mrStatusLabel(s){ s=String(s||"").toUpperCase(); return ({PENDING:"MENUNGGU PERSETUJUAN",APPROVED:"DISETUJUI",REJECTED:"DITOLAK",CANCELLED:"DIBATALKAN",COMPLETED:"SELESAI",EXPIRED:"KEDALUWARSA"})[s]||s; }
function _mrStatusColor(s){ s=String(s||"").toUpperCase(); return ({PENDING:"#d97706",APPROVED:"#16a34a",REJECTED:"#dc2626",CANCELLED:"#6b7280",COMPLETED:"#2563eb",EXPIRED:"#9333ea"})[s]||"#334155"; }

function _mrEmailSvg_(name, size, color){
  var s=size||18, c=color||"#ffffff";
  var paths={
    "barcode":'<path d="M4 5v14M8 5v14M11 5v14M14 5v14M17 5v14M20 5v14"/>',
    "check":'<path d="M20 6L9 17l-5-5"/>',
    "check-circle":'<circle cx="12" cy="12" r="9"/><path d="M8.3 12.4l2.4 2.4 5-5.4"/>',
    "users":'<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 5.4a3 3 0 010 5.8"/><path d="M17 14.4c2.4.6 4 2.8 4 5.6"/>',
    "org":'<rect x="9" y="3" width="6" height="5" rx="1"/><rect x="3" y="16" width="6" height="5" rx="1"/><rect x="15" y="16" width="6" height="5" rx="1"/><path d="M12 8v4M6 16v-4h12v4"/>',
    "room":'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9 20V4M14.5 12h.01"/>',
    "meeting":'<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.4"/><path d="M3 19c0-3 2.7-5.5 6-5.5s6 2.5 6 5.5"/><path d="M15 14.2c2.8.2 5 2.3 5 5.3"/>',
    "calendar":'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M16 3v4M8 3v4M3 10h18"/>',
    "calendar-check":'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M16 3v4M8 3v4M3 10h18"/><path d="M8.5 14.6l2.4 2.4 4.8-5.2"/>',
    "clock":'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.4 2"/>',
    "doc":'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
    "bulb":'<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 00-4 10.5c.7.6 1 1.5 1 2.5h6c0-1 .3-1.9 1-2.5A6 6 0 0012 3z"/>',
    "info":'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    "alert":'<path d="M12 3l9 16H3z"/><path d="M12 9v4M12 16h.01"/>',
    "chevron":'<path d="M9 6l6 6-6 6"/>'
  };
  return '<svg xmlns="http://www.w3.org/2000/svg" width="'+s+'" height="'+s+'" viewBox="0 0 24 24" fill="none" stroke="'+c+'" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="display:block">'+(paths[name]||paths.info)+'</svg>';
}

function _mrEmailLogo_(){
  return '<svg xmlns="http://www.w3.org/2000/svg" width="54" height="54" viewBox="0 0 64 64" fill="none" style="display:block">'+
    '<rect x="9" y="7" width="14" height="49" rx="2" fill="#eaf2ff"/>'+
    '<rect x="25" y="16" width="17" height="40" rx="2" fill="#bcd8ff"/>'+
    '<rect x="44" y="25" width="11" height="31" rx="2" fill="#78b0ff"/>'+
    '<rect x="6" y="55" width="52" height="2.5" rx="1.2" fill="#eaf2ff"/>'+
    '<rect x="13" y="13" width="3" height="5" fill="#8fb8ee"/><rect x="13" y="22" width="3" height="5" fill="#8fb8ee"/><rect x="13" y="31" width="3" height="5" fill="#8fb8ee"/><rect x="13" y="40" width="3" height="5" fill="#8fb8ee"/>'+
    '<rect x="30" y="22" width="3" height="5" fill="#ffffff"/><rect x="30" y="31" width="3" height="5" fill="#ffffff"/><rect x="30" y="40" width="3" height="5" fill="#ffffff"/><rect x="35" y="22" width="3" height="5" fill="#ffffff"/><rect x="35" y="31" width="3" height="5" fill="#ffffff"/><rect x="35" y="40" width="3" height="5" fill="#ffffff"/>'+
    '<rect x="47" y="31" width="2.6" height="5" fill="#eaf2ff"/><rect x="47" y="40" width="2.6" height="5" fill="#eaf2ff"/><rect x="51" y="31" width="2.6" height="5" fill="#eaf2ff"/><rect x="51" y="40" width="2.6" height="5" fill="#eaf2ff"/>'+
  '</svg>';
}

function _mrEmailIconBadge_(icon, bg, size){
  var s=size||40;
  return '<table role="presentation" cellpadding="0" cellspacing="0" border="0" bgcolor="'+bg+'" style="width:'+s+'px;height:'+s+'px;background-color:'+bg+';border-radius:'+(s/2)+'px"><tr>'+
    '<td width="'+s+'" height="'+s+'" align="center" valign="middle" style="width:'+s+'px;height:'+s+'px;text-align:center;vertical-align:middle">'+_mrEmailSvg_(icon, Math.round(s*0.48), '#ffffff')+'</td>'+
  '</tr></table>';
}

function _mrEmailFieldCell_(icon, label, valueHtml){
  return '<td class="mr-col" width="50%" valign="top" style="padding:6px">'+
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f2f6fc" style="background-color:#f2f6fc;border:1px solid #e8eff9;border-radius:14px">'+
      '<tr>'+
        '<td width="54" valign="middle" style="padding:11px 0 11px 11px">'+_mrEmailIconBadge_(icon, '#2457bd', 40)+'</td>'+
        '<td valign="middle" style="padding:9px 12px 9px 9px">'+
          '<div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.3;color:#6b7c93;margin-bottom:2px">'+_mrEsc(label)+'</div>'+
          '<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.35;font-weight:800;color:#0b2a5b;letter-spacing:-.1px">'+valueHtml+'</div>'+
        '</td>'+
      '</tr>'+
    '</table>'+
  '</td>';
}

function _mrEmailInfoBox_(icon, label, valueHtml, theme){
  var t=theme||{};
  var bg=t.bg||'#eef4fc', border=t.border||'#e4eefb', iconColor=t.iconColor||'#2457bd', labelColor=t.labelColor||'#0b2a5b';
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="'+bg+'" style="background-color:'+bg+';border:1px solid '+border+';border-radius:14px;margin-top:10px">'+
    '<tr>'+
      '<td width="50" valign="middle" style="padding:12px 0 12px 14px">'+_mrEmailSvg_(icon, 24, iconColor)+'</td>'+
      '<td valign="middle" style="padding:11px 16px 11px 4px">'+
        '<div style="font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.35;font-weight:800;color:'+labelColor+';margin-bottom:2px">'+_mrEsc(label)+'</div>'+
        '<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#43556d">'+valueHtml+'</div>'+
      '</td>'+
    '</tr>'+
  '</table>';
}

function _mrEmailSectionTitle_(title){
  return '<div style="margin:0 0 8px 6px;font-family:Arial,Helvetica,sans-serif;font-size:19px;line-height:1.3;font-weight:800;color:#0b2a5b;letter-spacing:-.1px">'+
    '<span style="display:inline-block;width:4px;height:20px;background-color:#2457bd;border-radius:3px;margin-right:10px;vertical-align:-4px"></span>'+_mrEsc(title)+
  '</div>';
}

function _mrEmailAgendaBlock_(agenda){
  var lines=_mrStr(agenda).split(/\r?\n/).map(function(x){ return _mrStr(x).replace(/^\s*(?:\d+[\.\)]|[-?*])\s*/, ''); }).filter(Boolean);
  if(!lines.length) return '';
  var rows=lines.map(function(line, i){
    return '<tr>'+
      '<td width="30" valign="top" style="padding:3px 0;font-family:Arial,Helvetica,sans-serif;font-size:15.5px;line-height:1.55;color:#445970">'+(i+1)+'.</td>'+
      '<td valign="top" style="padding:3px 0;font-family:Arial,Helvetica,sans-serif;font-size:15.5px;line-height:1.55;color:#445970">'+_mrEsc(line)+'</td>'+
    '</tr>';
  }).join('');
  return '<div style="padding:0 6px">'+
    '<div style="margin:0 0 8px;font-family:Arial,Helvetica,sans-serif;font-size:19px;line-height:1.3;font-weight:800;color:#0b2a5b;letter-spacing:-.1px"><span style="display:inline-block;width:4px;height:20px;background-color:#2457bd;border-radius:3px;margin-right:10px;vertical-align:-4px"></span>Agenda</div>'+
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#eef4fc" style="background-color:#eef4fc;border:1px solid #e4eefb;border-radius:14px">'+
      '<tr><td style="padding:14px 20px 14px 18px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">'+rows+'</table></td></tr>'+
    '</table>'+
  '</div>';
}

function _mrEmailNotice_(label, text, tone){
  var themes={
    amber:{bg:"#eef4fc",border:"#e4eefb",icon:"info",iconColor:"#2457bd",labelColor:"#0b2a5b"},
    blue:{bg:"#eef4fc",border:"#e4eefb",icon:"info",iconColor:"#2457bd",labelColor:"#0b2a5b"},
    red:{bg:"#fef2f2",border:"#fecaca",icon:"alert",iconColor:"#dc2626",labelColor:"#991b1b"},
    slate:{bg:"#f1f5f9",border:"#e2e8f0",icon:"info",iconColor:"#475569",labelColor:"#334155"},
    green:{bg:"#ecfdf5",border:"#a7f3d0",icon:"check-circle",iconColor:"#15803d",labelColor:"#166534"}
  };
  var t=themes[tone]||themes.blue;
  var body=(text===undefined||text===null)?"":_mrNl2br(text);
  return '<div style="padding:0 6px">'+_mrEmailInfoBox_(t.icon, label, body, t)+'</div>';
}

function _mrBookingEmailHtml(title, intro, booking, extraHtml, ctaUrl, ctaLabel){
  var status=_mrStr(booking.status).toUpperCase();
  var statusLabel=_mrStatusLabel(status);
  var statusTheme={
    PENDING:{accent:"#0b2a5b",bg:"#dbeafe",border:"#bfdbfe"},
    APPROVED:{accent:"#15803d",bg:"#dcfce7",border:"#86efac"},
    REJECTED:{accent:"#b91c1c",bg:"#fee2e2",border:"#fca5a5"},
    CANCELLED:{accent:"#475569",bg:"#f1f5f9",border:"#cbd5e1"},
    COMPLETED:{accent:"#1d4ed8",bg:"#dbeafe",border:"#bfdbfe"},
    EXPIRED:{accent:"#7e22ce",bg:"#f3e8ff",border:"#d8b4fe"}
  }[status]||{accent:"#0b2a5b",bg:"#dbeafe",border:"#bfdbfe"};

  var statusPill='<span style="display:inline-block;padding:4px 14px;border-radius:999px;background-color:'+statusTheme.bg+';border:1px solid '+statusTheme.border+';color:'+statusTheme.accent+';font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.3;font-weight:800;letter-spacing:.2px">'+_mrEsc(statusLabel)+'</span>';
  var pairs=[
    {icon:"barcode",label:"Kode Booking",value:_mrStr(booking.booking_code)||"-"},
    {icon:"check-circle",label:"Status",raw:statusPill},
    {icon:"users",label:"Nama Pemohon",value:_mrStr(booking.employee_name)||"-"},
    {icon:"org",label:"Departemen",value:_mrStr(booking.department)||"-"},
    {icon:"room",label:"Ruang Meeting",value:_mrStr(booking.room_name)||"-"},
    {icon:"meeting",label:"Judul Meeting",value:_mrStr(booking.meeting_title||booking.title)||"-"},
    {icon:"calendar",label:"Tanggal Booking",value:_mrDateStr(booking.booking_date)||"-"},
    {icon:"clock",label:"Waktu",value:(_mrTimeStr(booking.start_time)||"-")+" - "+(_mrTimeStr(booking.end_time)||"-")+" WIB"},
    {icon:"users",label:"Jumlah Peserta",value:String(_mrNum(booking.participant_count,0))+" orang"}
  ];
  var fieldsHtml="";
  for(var i=0;i<pairs.length;i+=2){
    var a=pairs[i], b=pairs[i+1];
    fieldsHtml+='<tr>'+
      _mrEmailFieldCell_(a.icon,a.label,a.raw!==undefined?a.raw:_mrEsc(a.value))+
      (b?_mrEmailFieldCell_(b.icon,b.label,b.raw!==undefined?b.raw:_mrEsc(b.value)):'<td class="mr-col" width="50%" style="padding:6px">&nbsp;</td>')+
    '</tr>';
  }

  var agendaHtml=_mrEmailAgendaBlock_(booking.agenda);
  var boxesHtml="";
  var notes=_mrStr(booking.notes);
  if(notes) boxesHtml+=_mrEmailInfoBox_("doc","Catatan",_mrNl2br(notes));
  var facilities=_mrFormatFacilities(booking.requested_facilities);
  if(facilities) boxesHtml+=_mrEmailInfoBox_("bulb","Fasilitas",_mrEsc(facilities));
  if(boxesHtml) boxesHtml='<div style="padding:0 6px">'+boxesHtml+'</div>';

  var ctaBtn='';
  if(ctaUrl){
    ctaBtn='<tr><td align="center" style="padding:26px 36px 8px">'+
      '<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center"><tr>'+
        '<td bgcolor="#0b2a5b" style="background-color:#0b2a5b;border-radius:999px">'+
          '<a href="'+_mrEsc(ctaUrl)+'" target="_blank" style="display:inline-block;padding:12px 28px 12px 22px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;font-weight:800;color:#ffffff;text-decoration:none;border-radius:999px;white-space:nowrap">'+
            '<span style="display:inline-block;width:24px;height:24px;line-height:24px;border-radius:50%;background-color:#ffffff;color:#0b2a5b;text-align:center;font-size:15px;font-weight:900;vertical-align:middle;margin-right:9px">&#10003;</span>'+
            '<span style="vertical-align:middle">'+_mrEsc(ctaLabel||'Buka Dashboard')+'</span>'+
            '<span style="display:inline-block;vertical-align:middle;margin-left:8px">'+_mrEmailSvg_("chevron",16,"#ffffff")+'</span>'+
          '</a>'+
        '</td>'+
      '</tr></table>'+
    '</td></tr>';
  }

  return '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>'+_mrEsc(title)+'</title>'+
    '<style>@media only screen and (max-width:600px){.mr-col{display:block!important;width:100%!important;padding:5px 0!important}.mr-pad{padding-left:22px!important;padding-right:22px!important}.mr-title{font-size:25px!important}.mr-page{padding:12px 6px!important}}</style>'+
    '</head>'+
    '<body style="margin:0;padding:0;background-color:#edf3fa;font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%">'+
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#edf3fa" style="background-color:#edf3fa;padding:24px 12px">'+
      '<tr><td align="center" class="mr-page">'+
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:720px;width:100%">'+
          '<tr><td bgcolor="#0a254f" class="mr-pad" style="background-color:#0a254f;background-image:linear-gradient(112deg,#082247 0%,#0b2a5b 54%,#1f5cbd 54%,#1f5cbd 77%,#3b8ef2 77%,#3b8ef2 100%);border-radius:28px 28px 0 0;padding:22px 34px 68px">'+
            '<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>'+
              '<td width="66" valign="middle" style="padding-right:16px">'+_mrEmailLogo_()+'</td>'+
              '<td valign="middle" style="padding-right:16px"><div style="width:1px;height:40px;background-color:rgba(255,255,255,.38);font-size:0;line-height:0">&nbsp;</div></td>'+
              '<td valign="middle">'+
                '<div style="font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.25;font-weight:800;color:#ffffff;letter-spacing:.3px">BUILDING CARE SYSTEM</div>'+
                '<div style="margin-top:4px;font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.2;font-weight:700;color:#9ec5ff;letter-spacing:3.6px">RADIANT GROUP</div>'+
              '</td>'+
            '</tr></table>'+
          '</td></tr>'+
          '<tr><td bgcolor="#edf3fa" style="background-color:#edf3fa;padding:0">'+
            '<div style="margin-top:-48px;position:relative">'+
            '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="background-color:#ffffff;border-radius:28px 28px 0 0">'+
              '<tr><td class="mr-pad" style="padding:34px 38px 0">'+
                '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>'+
                  '<td width="96" valign="top" style="padding:0 18px 0 0">'+
                    '<table role="presentation" cellpadding="0" cellspacing="0" border="0" bgcolor="#e8f1fd" style="width:84px;height:84px;background-color:#e8f1fd;border-radius:42px"><tr>'+
                      '<td width="84" height="84" align="center" valign="middle" style="width:84px;height:84px;text-align:center;vertical-align:middle">'+_mrEmailSvg_("calendar-check",42,"#2457bd")+'</td>'+
                    '</tr></table>'+
                  '</td>'+
                  '<td valign="top">'+
                    '<div class="mr-title" style="font-family:Arial,Helvetica,sans-serif;font-size:30px;line-height:1.24;font-weight:800;color:#0b2a5b;letter-spacing:-.5px;max-width:360px">'+_mrEsc(title)+'</div>'+
                    '<div style="margin-top:12px;font-family:Arial,Helvetica,sans-serif;font-size:16.5px;line-height:1.6;color:#4f627a">'+_mrEsc(intro)+'</div>'+
                  '</td>'+
                '</tr></table>'+
              '</td></tr>'+
              '<tr><td class="mr-pad" style="padding:22px 38px 0"><div style="height:1px;background-color:#e5edf7;font-size:0;line-height:0">&nbsp;</div></td></tr>'+
              '<tr><td class="mr-pad" style="padding:20px 32px 0">'+
                _mrEmailSectionTitle_("Detail Booking")+
                '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:0 6px">'+
                  '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">'+fieldsHtml+'</table>'+
                '</td></tr></table>'+
                (agendaHtml?'<div style="margin-top:18px">'+agendaHtml+'</div>':'')+
                (boxesHtml?'<div style="margin-top:4px">'+boxesHtml+'</div>':'')+
                (extraHtml?'<div style="margin-top:10px">'+extraHtml+'</div>':'')+
              '</td></tr>'+
              ctaBtn+
              '<tr><td class="mr-pad" style="padding:14px 36px 24px">'+
                '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>'+
                  '<td width="34%" style="height:1px;background-color:#dbe5f1;font-size:0;line-height:0">&nbsp;</td>'+
                  '<td align="center" style="padding:0 14px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.4;font-weight:700;color:#71839b;white-space:nowrap">Building Care System&nbsp; &bull; &nbsp;Radiant Group</td>'+
                  '<td width="34%" style="height:1px;background-color:#dbe5f1;font-size:0;line-height:0">&nbsp;</td>'+
                '</tr></table>'+
                '<div align="center" style="margin-top:9px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.4;color:#7b8ca3">Powered by <a href="https://assyaref.dev" target="_blank" style="color:#1f5bbf;font-weight:800;text-decoration:none">assyaref.dev</a></div>'+
              '</td></tr>'+
            '</table>'+
            '</div>'+
          '</td></tr>'+
          '<tr><td bgcolor="#0a254f" style="height:58px;background-color:#0a254f;background-image:linear-gradient(118deg,#082247 0%,#0a254f 55%,#1c5cc0 55%,#1c5cc0 78%,#3b8ef2 78%);border-radius:0 0 28px 28px;font-size:0;line-height:0">&nbsp;</td></tr>'+
        '</table>'+
      '</td></tr>'+
    '</table>'+
    '</body></html>';
}

function _mrNotifyBookingCreated(booking, room){
  var recipients=_mrGetAdminRecipients();
  var subject='[BCS] Pengajuan Booking Ruang Meeting Baru - '+_mrStr(booking.booking_code);
  var intro='Ada pengajuan booking ruang meeting baru yang membutuhkan persetujuan Admin Building Management.';
  var html=_mrBookingEmailHtml('Pengajuan Booking Ruang Meeting Baru', intro, booking, _mrEmailNotice_("Perlu tindakan", "Silakan buka dashboard BCS untuk menyetujui atau menolak pengajuan ini.", "amber"), _mrDashboardUrl(), 'Buka Dashboard Admin');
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
  if(status===BOOKING_STATUS.REJECTED && _mrStr(booking.rejection_reason)) extra=_mrEmailNotice_("Alasan penolakan", _mrStr(booking.rejection_reason), "red");
  if(status===BOOKING_STATUS.CANCELLED && _mrStr(booking.cancellation_reason)) extra=_mrEmailNotice_("Alasan pembatalan", _mrStr(booking.cancellation_reason), "slate");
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
      return {room_id:r.id, room_name:r.room_name, capacity:r.capacity, image_url:_mrStr(r.image_url), status:status, bookings:rb.map(function(b){ return {start_time:_mrTimeStr(b.start_time),end_time:_mrTimeStr(b.end_time),status:b.status}; })};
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
