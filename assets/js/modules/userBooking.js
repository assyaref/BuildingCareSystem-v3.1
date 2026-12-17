"use strict";
const UserBookingModule=(()=>{
const TAG="UserBooking";
const state={user:{},rooms:[],bookings:[],selected:{roomId:"",date:"",time:""},ui:{booking:false},currentMonth:new Date(),selectedDateObj:new Date()};
let DOM={};
function initDOM(){
DOM={userName:document.getElementById('userName'),userDept:document.getElementById('userDept'),userAvatar:document.getElementById('userAvatar'),roomGrid:document.getElementById('roomGrid'),selectedRoom:document.getElementById('selectedRoom'),calendarGrid:document.getElementById('calendarGrid'),currentMonthDisplay:document.getElementById('currentMonthDisplay'),prevMonth:document.getElementById('prevMonth'),nextMonth:document.getElementById('nextMonth'),selectedDate:document.getElementById('selectedDate'),timeSlotGrid:document.getElementById('timeSlotGrid'),selectedTime:document.getElementById('selectedTime'),bookingPurpose:document.getElementById('bookingPurpose'),btnBook:document.getElementById('btnBook'),myBookingsList:document.getElementById('myBookingsList')}
}
function init(){console.log(`[${TAG}] Initializing...`);initDOM();loadUserData();bindEvents();loadRooms();renderCalendar();renderTimeSlots();loadBookings();console.log(`[${TAG}] Ready`);}
function loadUserData(){
try{if(window.Session&&Session.isLoggedIn()){state.user=Session.getUser();const nama=Session.getNama()||state.user?.nama||state.user?.name||"User";const dept=Session.getDept()||state.user?.departemen||state.user?.department||"";if(DOM.userName)DOM.userName.textContent=`Halo ${nama} 👋`;if(DOM.userDept)DOM.userDept.textContent=dept||Session.getNik()||"Building Care";if(DOM.userAvatar){const initial=nama.charAt(0).toUpperCase();DOM.userAvatar.textContent=/[A-Z]/.test(initial)?initial:"👤";}}else{window.location.href='login.html';}}catch(e){console.error(`[${TAG}] Failed to load user:`,e);}}
function bindEvents(){
if(DOM.prevMonth)DOM.prevMonth.addEventListener('click',()=>{state.currentMonth.setMonth(state.currentMonth.getMonth()-1);renderCalendar();renderTimeSlots();});
if(DOM.nextMonth)DOM.nextMonth.addEventListener('click',()=>{state.currentMonth.setMonth(state.currentMonth.getMonth()+1);renderCalendar();renderTimeSlots();});
if(DOM.btnBook)DOM.btnBook.addEventListener('click',handleBook);
}
async function loadRooms(){
try{if(typeof BCS!=='undefined'&&BCS.Api&&typeof BCS.Api.post==='function'){const response=await BCS.Api.post('getMeetingRooms',{});if(response.success&&response.data){state.rooms=response.data.rooms||[];renderRooms();return;}}}catch(e){console.warn(`[${TAG}] Gagal load rooms:`,e);}
state.rooms=[{id:'MR-001',name:'Ruang Meeting 1',capacity:10},{id:'MR-002',name:'Ruang Meeting 2',capacity:8},{id:'MR-003',name:'Ruang Meeting 3',capacity:4}];renderRooms();
}
function renderRooms(){
if(!DOM.roomGrid)return;
DOM.roomGrid.innerHTML=state.rooms.map(room=>`<div class="room-card ${state.selected.roomId===room.id?'selected':''}" data-room-id="${room.id}"><div class="room-icon"><i class="fa-solid fa-door-open"></i></div><div class="font-semibold text-sm">${escapeHtml(room.name)}</div><div class="text-xs text-gray-500">Kapasitas ${room.capacity} orang</div></div>`).join('');
DOM.roomGrid.querySelectorAll('.room-card').forEach(card=>{card.addEventListener('click',function(){const roomId=this.dataset.roomId;state.selected.roomId=roomId;if(DOM.selectedRoom)DOM.selectedRoom.value=roomId;renderRooms();})});
}
function renderCalendar(){
if(!DOM.calendarGrid||!DOM.currentMonthDisplay||!DOM.selectedDate)return;
const year=state.currentMonth.getFullYear();const month=state.currentMonth.getMonth();
DOM.currentMonthDisplay.textContent=new Date(year,month).toLocaleDateString('id-ID',{month:'long',year:'numeric'});
const firstDay=new Date(year,month,1).getDay();const daysInMonth=new Date(year,month+1,0).getDate();const today=new Date();
let html='';
for(let i=0;i<firstDay;i++)html+='<div class="calendar-day disabled"></div>';
for(let day=1;day<=daysInMonth;day++){
const date=new Date(year,month,day);const dateStr=date.toISOString().split('T')[0];const isToday=date.toDateString()===today.toDateString();const isSelected=dateStr===state.selected.date;const isPast=date<new Date(today.getFullYear(),today.getMonth(),today.getDate());
const classes=['calendar-day'];if(isPast)classes.push('disabled');if(isToday)classes.push('today');if(isSelected)classes.push('selected');
html+=`<div class="${classes.join(' ')}" data-date="${dateStr}">${day}</div>`;
}
DOM.calendarGrid.innerHTML=html;
DOM.calendarGrid.querySelectorAll('.calendar-day:not(.disabled)').forEach(el=>{el.addEventListener('click',function(){const dateStr=this.dataset.date;state.selected.date=dateStr;state.selectedDateObj=new Date(dateStr);if(DOM.selectedDate)DOM.selectedDate.value=dateStr;renderCalendar();renderTimeSlots();});});
if(!state.selected.date){const todayStr=today.toISOString().split('T')[0];state.selected.date=todayStr;if(DOM.selectedDate)DOM.selectedDate.value=todayStr;renderCalendar();}
}
function renderTimeSlots(){
if(!DOM.timeSlotGrid||!DOM.selectedTime)return;
const slots=[];for(let hour=8;hour<=17;hour++)slots.push(`${hour.toString().padStart(2,'0')}:00`);
const bookedTimes=getBookedTimesForSelected();
DOM.timeSlotGrid.innerHTML=slots.map(time=>{const isBooked=bookedTimes.includes(time);const isSelected=time===state.selected.time;let cls='time-slot';if(isBooked)cls+=' booked';if(isSelected)cls+=' selected';return `<div class="${cls}" data-time="${time}" ${isBooked?'title="Sudah terbooking"':''}>${time}</div>`}).join('');
DOM.timeSlotGrid.querySelectorAll('.time-slot:not(.booked)').forEach(el=>{el.addEventListener('click',function(){const time=this.dataset.time;state.selected.time=time;if(DOM.selectedTime)DOM.selectedTime.value=time;renderTimeSlots();});});
}
function getBookedTimesForSelected(){
const booked=[];const roomId=state.selected.roomId;const date=state.selected.date;
state.bookings.forEach(b=>{if(b.room===roomId&&b.date===date)booked.push(b.time);});return booked;
}
async function loadBookings(){
try{if(typeof BCS!=='undefined'&&BCS.Api&&typeof BCS.Api.post==='function'){const response=await BCS.Api.post('getMeetingBookings',{});if(response.success&&response.data){state.bookings=response.data.bookings||[];renderMyBookings();return;}}}catch(e){console.warn(`[${TAG}] Gagal load bookings:`,e);}
state.bookings=[];renderMyBookings();
}
function renderMyBookings(){
if(!DOM.myBookingsList)return;
if(!state.bookings||state.bookings.length===0){DOM.myBookingsList.innerHTML=`<div class="text-center text-gray-400 py-6"><i class="fa-regular fa-calendar-x text-2xl block mb-2 opacity-50"></i><div class="text-sm">Belum ada booking ruang meeting</div></div>`;return;}
DOM.myBookingsList.innerHTML=state.bookings.map(b=>`<div class="border border-gray-100 rounded-xl p-3 mb-3 bg-white"><div class="flex justify-between items-start mb-1"><span class="text-xs font-bold text-[#1e5eff]">${escapeHtml(b.room_name||b.room)}</span><span class="text-xs font-semibold bg-[#dcfce7] text-[#16a34a] px-2 py-1 rounded">Confirmed</span></div><div class="text-xs text-gray-600 mb-1">${escapeHtml(b.purpose||'-')}</div><div class="flex gap-2 text-xs text-gray-500"><span><i class="fa-regular fa-calendar text-xs mr-1"></i> ${formatDate(b.date)}</span><span><i class="fa-regular fa-clock text-xs mr-1"></i> ${b.time}</span></div></div>`).join('');
}
async function handleBook(){
if(state.ui.booking)return;
if(!state.selected.roomId){Swal.fire({icon:'warning',title:'Pilih Ruang',text:'Silakan pilih ruang meeting terlebih dahulu.',confirmButtonColor:'#1e5eff'});return;}
if(!state.selected.date){Swal.fire({icon:'warning',title:'Pilih Tanggal',text:'Silakan pilih tanggal.',confirmButtonColor:'#1e5eff'});return;}
if(!state.selected.time){Swal.fire({icon:'warning',title:'Pilih Waktu',text:'Silakan pilih slot waktu.',confirmButtonColor:'#1e5eff'});return;}
if(!DOM.bookingPurpose||!DOM.bookingPurpose.value.trim()){Swal.fire({icon:'warning',title:'Isi Keperluan',text:'Silakan isi tujuan / keperluan booking.',confirmButtonColor:'#1e5eff'});DOM.bookingPurpose?.focus();return;}
state.ui.booking=true;if(DOM.btnBook){DOM.btnBook.disabled=true;DOM.btnBook.innerHTML='<i class="fa-solid fa-circle-notch fa-spin"></i> Memproses...';}
try{
const payload={room:state.selected.roomId,date:state.selected.date,time:state.selected.time,purpose:DOM.bookingPurpose.value.trim(),nama:state.user?.nama||state.user?.name||"User",nik:Session?.getNik()||state.user?.nik||"",departemen:state.user?.departemen||state.user?.department||"-",timestamp:new Date().toISOString()};
if(typeof BCS!=='undefined'&&BCS.Api&&typeof BCS.Api.post==='function'){const response=await BCS.Api.post('createMeetingBooking',payload);if(response&&response.success){Swal.fire({icon:'success',title:'Berhasil!',text:'Booking ruang meeting berhasil dibuat.',timer:2000,showConfirmButton:false,confirmButtonColor:'#1e5eff'});clearForm();loadBookings();return;}else{Swal.fire({icon:'error',title:'Gagal',text:response?.message||'Gagal membuat booking',confirmButtonColor:'#ef4444'});return;}}
Swal.fire({icon:'info',title:'Demo Mode',text:'Fitur booking dalam mode demo. Data tidak akan disimpan ke server.',timer:3000,showConfirmButton:false});clearForm();
}catch(err){console.error(`[${TAG}] Booking error:`,err);Swal.fire({icon:'error',title:'Error',text:err.message||'Terjadi kesalahan',confirmButtonColor:'#ef4444'});}
finally{state.ui.booking=false;if(DOM.btnBook){DOM.btnBook.disabled=false;DOM.btnBook.innerHTML='<i class="fa-solid fa-calendar-check"></i> Buat Booking';}}
}
function clearForm(){state.selected.time="";if(DOM.selectedTime)DOM.selectedTime.value="";if(DOM.bookingPurpose)DOM.bookingPurpose.value="";renderTimeSlots();}
function formatDate(dateStr){if(!dateStr)return'-';return new Date(dateStr).toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'});}
function escapeHtml(text){if(!text)return'';const div=document.createElement('div');div.textContent=text;return div.innerHTML;}
function destroy(){console.log(`[${TAG}] Destroying...`);}
return{init,destroy};
})();
document.addEventListener('DOMContentLoaded',function(){setTimeout(()=>{UserBookingModule.init();},300);});
window.UserBooking=UserBookingModule;