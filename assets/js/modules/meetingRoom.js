"use strict";

(function() {
    if (typeof BCS === 'undefined') {
        console.error('❌ BCS framework not loaded');
        return;
    }

    const DOM = {
        roomList: document.getElementById('roomList'),
        bookingList: document.getElementById('bookingList'),
        calendarDays: document.getElementById('calendarDays'),
        currentMonth: document.getElementById('currentMonth'),
        prevMonth: document.getElementById('prevMonth'),
        nextMonth: document.getElementById('nextMonth'),
        timeSlots: document.getElementById('timeSlots'),
        newBookingBtn: document.getElementById('newBookingBtn'),
        refreshBookingsBtn: document.getElementById('refreshBookingsBtn'),
        bookingModal: document.getElementById('bookingModal'),
        bookingForm: document.getElementById('bookingForm'),
        formRoom: document.getElementById('formRoom'),
        formDate: document.getElementById('formDate'),
        formParticipants: document.getElementById('formParticipants'),
        formStartTime: document.getElementById('formStartTime'),
        formEndTime: document.getElementById('formEndTime'),
        formPurpose: document.getElementById('formPurpose')
    };

    let rooms = [];
    let bookings = [];
    let selectedDate = new Date();
    let currentMonthDate = new Date();

    function init() {
        console.log('📅 Meeting Room Booking Initializing...');
        bindEvents();
        loadRooms();
        loadBookings();
        renderCalendar();
    }

    function bindEvents() {
        if (DOM.newBookingBtn) {
            DOM.newBookingBtn.addEventListener('click', openBookingModal);
        }
        if (DOM.refreshBookingsBtn) {
            DOM.refreshBookingsBtn.addEventListener('click', loadBookings);
        }
        if (DOM.prevMonth) {
            DOM.prevMonth.addEventListener('click', () => {
                currentMonthDate.setMonth(currentMonthDate.getMonth() - 1);
                renderCalendar();
            });
        }
        if (DOM.nextMonth) {
            DOM.nextMonth.addEventListener('click', () => {
                currentMonthDate.setMonth(currentMonthDate.getMonth() + 1);
                renderCalendar();
            });
        }
        if (DOM.bookingForm) {
            DOM.bookingForm.addEventListener('submit', handleBookingSubmit);
        }
    }

    async function loadRooms() {
        try {
            const response = await BCS.API.call('getMeetingRooms');
            if (response.success && response.data) {
                rooms = response.data.rooms || [];
                renderRoomList();
                populateRoomSelect();
            } else {
                throw new Error(response.message || 'Gagal memuat data ruang meeting');
            }
        } catch (e) {
            console.error('❌ Error load rooms:', e);
            if (typeof Swal !== 'undefined') {
                Swal.fire({ icon: 'error', title: 'Error!', text: 'Gagal memuat daftar ruang meeting: ' + e.message, timer: 3000 });
            }
        }
    }

    function getRoomAvailability(roomId, dateStr) {
        const todayBookings = bookings.filter(b => 
            b.room === roomId && 
            b.date === dateStr && 
            b.status === 'CONFIRMED'
        );
        return todayBookings.length === 0;
    }

    function renderRoomList() {
        if (!DOM.roomList) return;
        const selectedDateStr = selectedDate.toISOString().split('T')[0];
        
        DOM.roomList.innerHTML = rooms.map(room => {
            const isAvailable = getRoomAvailability(room.id, selectedDateStr);
            const todayBookings = bookings.filter(b => 
                b.room === room.id && 
                b.date === selectedDateStr && 
                b.status === 'CONFIRMED'
            );
            
            return `
            <div class="col-md-4">
                <div class="room-card" data-room-id="${room.id}">
                    <div class="d-flex align-items-center gap-3 mb-3">
                        <div class="room-icon">
                            <i class="bi bi-door-open"></i>
                        </div>
                        <div>
                            <h6 class="fw-semibold mb-0">${escapeHtml(room.name)}</h6>
                            <small class="text-muted">Kapasitas ${room.capacity} orang</small>
                        </div>
                    </div>
                    <div class="d-flex align-items-center gap-2">
                        <span class="badge ${isAvailable ? 'bg-success' : 'bg-warning'}">${isAvailable ? 'Tersedia' : `${todayBookings.length} Booking`}</span>
                    </div>
                </div>
            </div>
            `;
        }).join('');
    }

    function populateRoomSelect() {
        if (!DOM.formRoom) return;
        DOM.formRoom.innerHTML = rooms.map(room => 
            `<option value="${room.id}">${escapeHtml(room.name)} (Kapasitas ${room.capacity})</option>`
        ).join('');
    }

    async function loadBookings() {
        try {
            const response = await BCS.API.call('getMeetingBookings');
            if (response.success && response.data) {
                bookings = response.data.bookings || [];
                renderBookingList();
            } else {
                throw new Error(response.message || 'Gagal memuat data booking');
            }
        } catch (e) {
            console.error('❌ Error load bookings:', e);
            if (typeof Swal !== 'undefined') {
                Swal.fire({ icon: 'error', title: 'Error!', text: 'Gagal memuat daftar booking: ' + e.message, timer: 3000 });
            }
        }
    }

    function renderBookingList() {
        if (!DOM.bookingList) return;
        if (bookings.length === 0) {
            DOM.bookingList.innerHTML = `
                <div class="text-center py-5 text-muted">
                    <i class="bi bi-calendar-x fs-1"></i>
                    <p class="mb-0 mt-3">Belum ada booking ruang meeting</p>
                </div>
            `;
            return;
        }
        const session = BCS.Storage.getSession();
        const userEmail = session?.user?.email || '';
        
        DOM.bookingList.innerHTML = bookings.slice(0, 10).map(booking => {
            const isOwner = booking.organizer === userEmail || booking.created_by === userEmail;
            const canCancel = booking.status === 'CONFIRMED' && isOwner;
            
            return `
            <div class="booking-card booking-${booking.status.toLowerCase()}">
                <div class="d-flex justify-content-between align-items-start">
                    <div>
                        <h6 class="fw-semibold mb-1">${escapeHtml(booking.room_name)}</h6>
                        <p class="text-muted small mb-2">${escapeHtml(booking.purpose)}</p>
                        <div class="d-flex align-items-center gap-2 flex-wrap">
                            <span class="time-badge">
                                <i class="bi bi-calendar3"></i> ${formatDate(booking.date)}
                            </span>
                            <span class="time-badge">
                                <i class="bi bi-clock"></i> ${booking.start_time} - ${booking.end_time}
                            </span>
                        </div>
                        <small class="text-muted mt-1 d-block">Oleh: ${escapeHtml(booking.organizer || booking.created_by || '-')}</small>
                    </div>
                    <div class="text-end">
                        <span class="badge status-${booking.status.toLowerCase()} mb-2 d-inline-block">${booking.status}</span>
                        ${canCancel ? `
                            <button class="btn btn-sm btn-outline-danger cancel-booking-btn" data-booking-id="${booking.id}">
                                <i class="bi bi-x-circle"></i> Batal
                            </button>
                        ` : ''}
                    </div>
                </div>
            </div>
            `;
        }).join('');

        document.querySelectorAll('.cancel-booking-btn').forEach(btn => {
            btn.addEventListener('click', async function() {
                const bookingId = this.dataset.bookingId;
                if (typeof Swal !== 'undefined') {
                    const result = await Swal.fire({
                        title: 'Batalkan Booking?',
                        text: 'Booking ruang meeting akan dibatalkan.',
                        icon: 'warning',
                        showCancelButton: true,
                        confirmButtonText: 'Ya, Batalkan',
                        cancelButtonText: 'Tidak',
                        confirmButtonColor: '#dc3545'
                    });
                    if (result.isConfirmed) {
                        cancelBooking(bookingId);
                    }
                }
            });
        });
    }

    function renderCalendar() {
        if (!DOM.calendarDays || !DOM.currentMonth) return;
        const year = currentMonthDate.getFullYear();
        const month = currentMonthDate.getMonth();
        DOM.currentMonth.textContent = new Date(year, month).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });

        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const today = new Date();

        let html = '';
        for (let i = 0; i < firstDay; i++) {
            html += '<div></div>';
        }
        for (let day = 1; day <= daysInMonth; day++) {
            const date = new Date(year, month, day);
            const isToday = date.toDateString() === today.toDateString();
            const isSelected = date.toDateString() === selectedDate.toDateString();
            const classes = ['calendar-day'];
            if (isToday) classes.push('today');
            if (isSelected) classes.push('selected');
            html += `<div class="${classes.join(' ')}" data-date="${date.toISOString().split('T')[0]}">${day}</div>`;
        }
        DOM.calendarDays.innerHTML = html;

        document.querySelectorAll('.calendar-day').forEach(el => {
            el.addEventListener('click', function() {
                selectedDate = new Date(this.dataset.date);
                renderCalendar();
                renderRoomList();
                renderTimeSlots();
            });
        });

        renderTimeSlots();
    }

    function getBookedSlotsForDate(dateStr) {
        return bookings.filter(b => b.date === dateStr && b.status === 'CONFIRMED');
    }

    function renderTimeSlots() {
        if (!DOM.timeSlots) return;
        const selectedDateStr = selectedDate.toISOString().split('T')[0];
        const bookedSlots = getBookedSlotsForDate(selectedDateStr);
        
        const slots = [];
        for (let hour = 8; hour <= 18; hour++) {
            slots.push(`${hour.toString().padStart(2, '0')}:00`);
        }
        
        DOM.timeSlots.innerHTML = slots.map(time => {
            const isBooked = bookedSlots.some(b => {
                const startMin = parseInt(b.start_time.split(':')[0]) * 60;
                const endMin = parseInt(b.end_time.split(':')[0]) * 60;
                const slotMin = parseInt(time.split(':')[0]) * 60;
                return slotMin >= startMin && slotMin < endMin;
            });
            
            const bookingInfo = bookedSlots.find(b => {
                const startMin = parseInt(b.start_time.split(':')[0]) * 60;
                const endMin = parseInt(b.end_time.split(':')[0]) * 60;
                const slotMin = parseInt(time.split(':')[0]) * 60;
                return slotMin >= startMin && slotMin < endMin;
            });
            
            return `
                <div class="time-slot ${isBooked ? 'booked' : ''}" data-time="${time}">
                    <i class="bi bi-clock-history me-2"></i> ${time}
                    ${isBooked && bookingInfo ? `<br><small class="text-danger">${escapeHtml(bookingInfo.room_name)}</small>` : ''}
                </div>
            `;
        }).join('');
    }

    async function cancelBooking(bookingId) {
        try {
            const response = await BCS.API.call('cancelMeetingBooking', { id: bookingId });
            if (response.success) {
                if (typeof Swal !== 'undefined') {
                    Swal.fire({ icon: 'success', title: 'Berhasil!', text: 'Booking berhasil dibatalkan.', timer: 2000 });
                }
                loadBookings();
            } else {
                throw new Error(response.message || 'Gagal membatalkan booking');
            }
        } catch (err) {
            console.error('❌ Error cancel booking:', err);
            if (typeof Swal !== 'undefined') {
                Swal.fire({ icon: 'error', title: 'Gagal!', text: err.message, timer: 3000 });
            }
        }
    }

    function openBookingModal() {
        if (DOM.bookingModal) {
            const modal = new bootstrap.Modal(DOM.bookingModal);
            modal.show();
            if (DOM.formDate) {
                DOM.formDate.value = new Date().toISOString().split('T')[0];
            }
        }
    }

    async function handleBookingSubmit(e) {
        e.preventDefault();
        const formData = {
            room: DOM.formRoom.value,
            date: DOM.formDate.value,
            participants: parseInt(DOM.formParticipants.value),
            start_time: DOM.formStartTime.value,
            end_time: DOM.formEndTime.value,
            purpose: DOM.formPurpose.value
        };

        try {
            const response = await BCS.API.call('createMeetingBooking', formData);
            if (response.success) {
                if (typeof Swal !== 'undefined') {
                    Swal.fire({ icon: 'success', title: 'Berhasil!', text: 'Booking ruang meeting berhasil dibuat! Notifikasi telah dikirim ke management.', timer: 2500 });
                }
                const modal = bootstrap.Modal.getInstance(DOM.bookingModal);
                modal.hide();
                DOM.bookingForm.reset();
                loadBookings();
            } else {
                throw new Error(response.message || 'Gagal membuat booking');
            }
        } catch (err) {
            console.error('❌ Error submit booking:', err);
            if (typeof Swal !== 'undefined') {
                Swal.fire({ icon: 'error', title: 'Gagal!', text: err.message, timer: 3000 });
            }
        }
    }

    function formatDate(dateStr) {
        if (!dateStr) return '';
        return new Date(dateStr).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
    }

    function escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    window.MeetingRoomController = { init };

})();