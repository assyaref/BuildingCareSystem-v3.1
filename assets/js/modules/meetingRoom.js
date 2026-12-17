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
            if (typeof BCS !== 'undefined' && BCS.API && typeof BCS.API.call === 'function') {
                const response = await BCS.API.call('getMeetingRooms');
                if (response.success && response.data) {
                    rooms = response.data.rooms || [];
                    renderRoomList();
                    populateRoomSelect();
                    return;
                }
            }
        } catch (e) {
            console.warn('⚠️ Gagal load rooms dari API, pakai default:', e);
        }
        rooms = [
            { id: 'MR-001', name: 'Ruang Meeting 1', capacity: 10 },
            { id: 'MR-002', name: 'Ruang Meeting 2', capacity: 8 },
            { id: 'MR-003', name: 'Ruang Meeting 3', capacity: 4 }
        ];
        renderRoomList();
        populateRoomSelect();
    }

    function renderRoomList() {
        if (!DOM.roomList) return;
        DOM.roomList.innerHTML = rooms.map(room => `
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
                        <span class="badge bg-success">Tersedia</span>
                    </div>
                </div>
            </div>
        `).join('');
    }

    function populateRoomSelect() {
        if (!DOM.formRoom) return;
        DOM.formRoom.innerHTML = rooms.map(room => 
            `<option value="${room.id}">${escapeHtml(room.name)} (Kapasitas ${room.capacity})</option>`
        ).join('');
    }

    async function loadBookings() {
        try {
            if (typeof BCS !== 'undefined' && BCS.API && typeof BCS.API.call === 'function') {
                const response = await BCS.API.call('getMeetingBookings');
                if (response.success && response.data) {
                    bookings = response.data.bookings || [];
                    renderBookingList();
                    return;
                }
            }
        } catch (e) {
            console.warn('⚠️ Gagal load bookings dari API:', e);
        }
        bookings = [];
        renderBookingList();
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
        DOM.bookingList.innerHTML = bookings.slice(0, 10).map(booking => `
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
                    </div>
                    <span class="badge status-${booking.status.toLowerCase()}">${booking.status}</span>
                </div>
            </div>
        `).join('');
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
                renderTimeSlots();
            });
        });

        renderTimeSlots();
    }

    function renderTimeSlots() {
        if (!DOM.timeSlots) return;
        const slots = [];
        for (let hour = 8; hour <= 18; hour++) {
            slots.push(`${hour.toString().padStart(2, '0')}:00`);
        }
        DOM.timeSlots.innerHTML = slots.map(time => `
            <div class="time-slot" data-time="${time}">
                <i class="bi bi-clock-history me-2"></i> ${time}
            </div>
        `).join('');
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
            if (typeof BCS !== 'undefined' && BCS.API && typeof BCS.API.call === 'function') {
                const response = await BCS.API.call('createMeetingBooking', formData);
                if (response.success) {
                    if (typeof Swal !== 'undefined') {
                        Swal.fire({ icon: 'success', title: 'Berhasil!', text: 'Booking ruang meeting berhasil dibuat!', timer: 2000 });
                    }
                    const modal = bootstrap.Modal.getInstance(DOM.bookingModal);
                    modal.hide();
                    loadBookings();
                    return;
                } else {
                    if (typeof Swal !== 'undefined') {
                        Swal.fire({ icon: 'error', title: 'Gagal!', text: response.message || 'Gagal membuat booking', timer: 2000 });
                    }
                    return;
                }
            }
            if (typeof Swal !== 'undefined') {
                Swal.fire({ icon: 'info', title: 'Demo Mode', text: 'Fitur booking dalam mode demo. Data tidak akan disimpan ke server.', timer: 3000 });
            }
            const modal = bootstrap.Modal.getInstance(DOM.bookingModal);
            modal.hide();
        } catch (err) {
            console.warn('⚠️ Error submit booking:', err);
            if (typeof Swal !== 'undefined') {
                Swal.fire({ icon: 'error', title: 'Error!', text: err.message, timer: 2000 });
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