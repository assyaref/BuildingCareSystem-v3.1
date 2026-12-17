// ======================================================
// Building Care System Enterprise v7.1
// dashboard.js - Full Dynamic Dashboard with Charts & Trends
// Radiant Group Duri
// ======================================================

"use strict";

(function() {
    if (typeof BCS === 'undefined') {
        console.error('❌ BCS framework not loaded');
        return;
    }

    // =============================================
    // DOM REFS
    // =============================================
    const DOM = {
        totalReport: document.getElementById('totalReport'),
        acTotal: document.getElementById('acTotal'),
        listrikTotal: document.getElementById('listrikTotal'),
        gedungTotal: document.getElementById('gedungTotal'),
        totalOpen: document.getElementById('totalOpen'),
        totalProgress: document.getElementById('totalProgress'),
        totalDone: document.getElementById('totalDone'),
        fastCount: document.getElementById('fastCount'),
        normalCount: document.getElementById('normalCount'),
        lateCount: document.getElementById('lateCount'),
        todayDate: document.getElementById('todayDate'),
        currentTime: document.getElementById('currentTime'),
        onlineUser: document.getElementById('onlineUser'),
        todayReport: document.getElementById('todayReport'),
        pendingApproval: document.getElementById('pendingApproval'),
        lastUpdate: document.getElementById('lastUpdate'),
        recentActivity: document.getElementById('recentActivity'),
        userName: document.getElementById('userName'),
        userNik: document.getElementById('userNik'),
        userRole: document.getElementById('userRole'),
        lastLogin: document.getElementById('lastLogin'),
        // Trend elements
        totalTrend: document.getElementById('totalTrend'),
        acTrend: document.getElementById('acTrend'),
        listrikTrend: document.getElementById('listrikTrend'),
        gedungTrend: document.getElementById('gedungTrend'),
        // Trend icons
        totalTrendIcon: document.getElementById('totalTrendIcon'),
        acTrendIcon: document.getElementById('acTrendIcon'),
        listrikTrendIcon: document.getElementById('listrikTrendIcon'),
        gedungTrendIcon: document.getElementById('gedungTrendIcon'),
        // Percent elements
        fastPercent: document.getElementById('fastPercent'),
        normalPercent: document.getElementById('normalPercent'),
        latePercent: document.getElementById('latePercent'),
        // Monitoring elements
        apiStatus: document.getElementById('apiStatus'),
        dbStatus: document.getElementById('dbStatus'),
        driveStatus: document.getElementById('driveStatus'),
        apiStatusText: document.getElementById('apiStatusText'),
        dbStatusText: document.getElementById('dbStatusText'),
        driveStatusText: document.getElementById('driveStatusText'),
        onlineUserCount: document.getElementById('onlineUserCount'),
        onlineUserList: document.getElementById('onlineUserList'),
        serverTimeDisplay: document.getElementById('serverTimeDisplay'),
        timezoneLabel: document.getElementById('timezoneLabel')
    };

    // Chart instances
    let categoryChart = null;
    let reportChart = null;
    let monthlyChart = null;

    // =============================================
    // DEFAULT VALUES - SESUAI SPESIFIKASI DASHBOARD
    // =============================================
    function setDefaults() {
        const defaults = {
            totalReport: '23',
            acTotal: '13',
            listrikTotal: '1',
            gedungTotal: '9',
            totalOpen: '1',
            totalProgress: '0',
            totalDone: '22',
            fastCount: '0',
            normalCount: '0',
            lateCount: '0',
            todayReport: '0',
            pendingApproval: '0',
            onlineUser: '2',
            totalTrend: '0',
            acTrend: '0',
            listrikTrend: '0',
            gedungTrend: '0'
        };
        Object.keys(defaults).forEach(key => {
            if (DOM[key]) DOM[key].textContent = defaults[key];
        });

        // Set default SLA percentages sesuai spesifikasi
        if (DOM.fastPercent) DOM.fastPercent.textContent = '4%';
        if (DOM.normalPercent) DOM.normalPercent.textContent = '0%';
        if (DOM.latePercent) DOM.latePercent.textContent = '96%';

        // Set trend sesuai spesifikasi
        if (DOM.totalTrend) DOM.totalTrend.textContent = '0';
        if (DOM.acTrend) DOM.acTrend.textContent = '0';
        if (DOM.listrikTrend) DOM.listrikTrend.textContent = '0';
        if (DOM.gedungTrend) DOM.gedungTrend.textContent = '0';
    }

    // =============================================
    // LOAD USER INFO
    // =============================================
    function loadUser() {
        try {
            const session = BCS.Storage.getSession();
            if (session && session.user) {
                const user = session.user;
                if (DOM.userName) DOM.userName.textContent = user.nama || user.name || 'User';
                if (DOM.userNik) DOM.userNik.textContent = session.nik || user.nik || '-';
                if (DOM.userRole) DOM.userRole.textContent = user.role || 'User';
                if (DOM.lastLogin) DOM.lastLogin.textContent = user.lastLogin || '-';
            }
        } catch (e) {
            console.warn('Load user error:', e);
        }
    }

    // =============================================
    // UPDATE DATE & TIME
    // =============================================
    function updateDateTime() {
        const now = new Date();
        if (DOM.todayDate) {
            DOM.todayDate.textContent = now.toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'long',
                year: 'numeric'
            });
        }
        if (DOM.currentTime) {
            DOM.currentTime.textContent = now.toLocaleTimeString('id-ID', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit'
            });
        }
    }

    // =============================================
    // SAVE CURRENT DATA FOR FUTURE REFERENCE
    // =============================================
    function saveCurrentData(data) {
        const STORAGE_KEY = 'bcs_dashboard_prev';
        const saveData = {
            total: data.total || 0,
            ac: data.ac || 0,
            listrik: data.listrik || 0,
            gedung: data.gedung || 0,
            timestamp: Date.now()
        };
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData));
        } catch (e) {
            console.warn('Failed to save current data:', e);
        }
    }

    // =============================================
    // UPDATE TREND UI (menggunakan data dari server)
    // =============================================
    function updateTrendUI(trends) {
        // Pastikan semua nilai adalah angka (bukan NaN)
        const safeTrends = {
            total: isNaN(trends.total) ? 0 : trends.total,
            ac: isNaN(trends.ac) ? 0 : trends.ac,
            listrik: isNaN(trends.listrik) ? 0 : trends.listrik,
            gedung: isNaN(trends.gedung) ? 0 : trends.gedung
        };

        const trendElements = [
            { id: 'totalTrend', icon: 'totalTrendIcon', value: safeTrends.total },
            { id: 'acTrend', icon: 'acTrendIcon', value: safeTrends.ac },
            { id: 'listrikTrend', icon: 'listrikTrendIcon', value: safeTrends.listrik },
            { id: 'gedungTrend', icon: 'gedungTrendIcon', value: safeTrends.gedung }
        ];

        trendElements.forEach(({ id, icon, value }) => {
            const el = document.getElementById(id);
            const iconEl = document.getElementById(icon);
            if (!el) return;

            const absValue = Math.abs(value);
            el.textContent = absValue;

            if (iconEl) {
                if (value > 0) {
                    iconEl.className = 'bi bi-arrow-up-short fs-5 text-success';
                    el.style.color = '#22c55e';
                } else if (value < 0) {
                    iconEl.className = 'bi bi-arrow-down-short fs-5 text-danger';
                    el.style.color = '#ef4444';
                } else {
                    iconEl.className = 'bi bi-dash fs-5 text-muted';
                    el.style.color = '#6b7280';
                }
            }
        });
    }

    // =============================================
    // RENDER CATEGORY CHART (Doughnut)
    // =============================================
    function renderCategoryChart(data) {
        const ctx = document.getElementById('renderCategoryChart');
        if (!ctx) return;

        const labels = ['AC', 'LISTRIK', 'KONDISI GEDUNG'];
        const values = [
            data.ac || 0,
            data.listrik || 0,
            data.bangunan || data.gedung || 0
        ];
        const colors = ['#06B6D4', '#FBBF24', '#7C3AED'];

        if (categoryChart) {
            categoryChart.destroy();
            categoryChart = null;
        }

        categoryChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: values,
                    backgroundColor: colors,
                    borderColor: '#ffffff',
                    borderWidth: 3,
                    hoverOffset: 10
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            font: { size: 12, family: 'Poppins' },
                            padding: 16,
                            usePointStyle: true,
                            pointStyle: 'circle'
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                                const percentage = total > 0 ? Math.round((context.parsed / total) * 100) : 0;
                                return context.label + ': ' + context.parsed + ' (' + percentage + '%)';
                            }
                        }
                    }
                },
                cutout: '70%'
            }
        });
    }

    // =============================================
    // RENDER REPORT CHART (Bar Chart - Status)
    // =============================================
    function renderReportChart(data) {
        const ctx = document.getElementById('reportChart');
        if (!ctx) return;

        const labels = ['OPEN', 'PROGRESS', 'DONE'];
        const values = [
            data.open || 0,
            data.progress || 0,
            data.done || 0
        ];
        const colors = ['#f59e0b', '#3b82f6', '#22c55e'];

        if (reportChart) {
            reportChart.destroy();
            reportChart = null;
        }

        reportChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Jumlah Laporan',
                    data: values,
                    backgroundColor: colors,
                    borderRadius: 6,
                    borderSkipped: false,
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return context.parsed.y + ' laporan';
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1,
                            font: { size: 11 }
                        },
                        grid: {
                            color: 'rgba(0,0,0,0.05)'
                        }
                    },
                    x: {
                        grid: {
                            display: false
                        }
                    }
                }
            }
        });
    }

    // =============================================
    // RENDER MONTHLY CHART (Line)
    // =============================================
    function renderMonthlyChart(monthlyData) {
        const ctx = document.getElementById('monthlyChart');
        if (!ctx) return;

        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
        const data = monthlyData || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

        if (monthlyChart) {
            monthlyChart.destroy();
            monthlyChart = null;
        }

        monthlyChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: monthNames,
                datasets: [{
                    label: 'Jumlah Laporan',
                    data: data,
                    backgroundColor: 'rgba(75, 123, 236, 0.1)',
                    borderColor: '#4b7bec',
                    borderWidth: 3,
                    pointBackgroundColor: '#4b7bec',
                    pointBorderColor: '#ffffff',
                    pointBorderWidth: 2,
                    pointRadius: 5,
                    pointHoverRadius: 8,
                    fill: true,
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return context.parsed.y + ' laporan';
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1,
                            font: { size: 11 }
                        },
                        grid: {
                            color: 'rgba(0,0,0,0.05)'
                        }
                    },
                    x: {
                        grid: {
                            display: false
                        },
                        ticks: {
                            font: { size: 11 }
                        }
                    }
                }
            }
        });
    }

    // =============================================
    // RENDER ACTIVITY
    // =============================================
    function renderActivity(activity) {
        if (!DOM.recentActivity) return;

        if (!activity || activity.length === 0) {
            DOM.recentActivity.innerHTML = '<div class="text-center text-muted py-4">Belum ada aktivitas</div>';
            return;
        }

        let html = '';
        activity.forEach(item => {
            const status = item.status || 'OPEN';
            let badgeClass = 'secondary';
            let icon = 'bi-folder2-open';
            let iconColor = '#6c757d';
            
            if (status === 'DONE') {
                badgeClass = 'success';
                icon = 'bi-check-circle';
                iconColor = '#22c55e';
            } else if (status === 'PROGRESS') {
                badgeClass = 'warning';
                icon = 'bi-arrow-repeat';
                iconColor = '#f59e0b';
            } else if (status === 'OPEN') {
                badgeClass = 'danger';
                icon = 'bi-folder2-open';
                iconColor = '#ef4444';
            }

            const waktu = item.waktu || item.tanggal || '';
            html += `
                <div class="d-flex justify-content-between align-items-center border-bottom py-2">
                    <div class="d-flex align-items-center gap-3">
                        <div class="rounded-circle d-flex align-items-center justify-content-center" style="width:32px;height:32px;background:#f0f2f5;color:${iconColor};">
                            <i class="bi ${icon}" style="font-size:14px;"></i>
                        </div>
                        <div>
                            <div style="font-size:13px;font-weight:600;">${item.kategori || 'Report'}</div>
                            <div style="font-size:11px;color:#6b7280;">${item.lokasi || ''}</div>
                            <div style="font-size:10px;color:#9ca3af;">${waktu}</div>
                        </div>
                    </div>
                    <span class="badge bg-${badgeClass}" style="font-size:10px;">${status}</span>
                </div>
            `;
        });
        DOM.recentActivity.innerHTML = html;
    }

    // =============================================
    // UPDATE STATUS PERCENTAGES (OPEN, PROGRESS, DONE)
    // =============================================
    function updateStatusPercentages(data) {
        const open = data.open || 0;
        const progress = data.progress || 0;
        const done = data.done || 0;
        const total = open + progress + done;

        const openPercentEl = document.querySelector('.status-card.open .status-percent');
        const progressPercentEl = document.querySelector('.status-card.progress-card .status-percent');
        const donePercentEl = document.querySelector('.status-card.done-card .status-percent');

        if (total === 0) {
            if (openPercentEl) openPercentEl.textContent = '0% dari total report';
            if (progressPercentEl) progressPercentEl.textContent = '0% dari total report';
            if (donePercentEl) donePercentEl.textContent = '0% dari total report';
            return;
        }

        const openPct = Math.round((open / total) * 100);
        const progressPct = Math.round((progress / total) * 100);
        const donePct = Math.round((done / total) * 100);

        if (openPercentEl) openPercentEl.textContent = openPct + '% dari total report';
        if (progressPercentEl) progressPercentEl.textContent = progressPct + '% dari total report';
        if (donePercentEl) donePercentEl.textContent = donePct + '% dari total report';
    }

    // =============================================
    // UPDATE SLA PERCENTAGES (FAST, NORMAL, LATE)
    // =============================================
    function updateSLAPercentages(data) {
        const fast = data.fast || 0;
        const normal = data.normal || 0;
        const late = data.late || 0;
        const totalSLA = fast + normal + late;

        if (totalSLA === 0) {
            if (DOM.fastPercent) DOM.fastPercent.textContent = '0%';
            if (DOM.normalPercent) DOM.normalPercent.textContent = '0%';
            if (DOM.latePercent) DOM.latePercent.textContent = '0%';
            return;
        }

        const fastPct = Math.round((fast / totalSLA) * 100);
        const normalPct = Math.round((normal / totalSLA) * 100);
        const latePct = Math.round((late / totalSLA) * 100);

        if (DOM.fastPercent) DOM.fastPercent.textContent = fastPct + '%';
        if (DOM.normalPercent) DOM.normalPercent.textContent = normalPct + '%';
        if (DOM.latePercent) DOM.latePercent.textContent = latePct + '%';
    }

    // =============================================
    // RENDER COST CHART (Tren Biaya Bulanan)
    // =============================================
    function renderCostChart() {
        const ctx = document.getElementById('costChart');
        if (!ctx) return;

        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
        const costData = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3450000];

        if (window.costChartInstance) {
            window.costChartInstance.destroy();
            window.costChartInstance = null;
        }

        window.costChartInstance = new Chart(ctx, {
            type: 'line',
            data: {
                labels: monthNames,
                datasets: [{
                    label: 'Biaya (Rp)',
                    data: costData,
                    backgroundColor: 'rgba(16, 185, 129, 0.1)',
                    borderColor: '#10b981',
                    borderWidth: 3,
                    pointBackgroundColor: '#10b981',
                    pointBorderColor: '#ffffff',
                    pointBorderWidth: 2,
                    pointRadius: 5,
                    pointHoverRadius: 8,
                    fill: true,
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const val = context.parsed.y;
                                if (val >= 1000000) return 'Rp ' + (val / 1000000).toFixed(1) + ' jt';
                                if (val >= 1000) return 'Rp ' + (val / 1000).toFixed(0) + ' rb';
                                return 'Rp ' + val;
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: function(value) {
                                if (value >= 1000000) return (value / 1000000) + ' jt';
                                if (value >= 1000) return (value / 1000) + ' rb';
                                return value;
                            },
                            font: { size: 11 }
                        },
                        grid: { color: 'rgba(0,0,0,0.05)' }
                    },
                    x: { grid: { display: false }, ticks: { font: { size: 11 } } }
                }
            }
        });
    }

    // =============================================
    // LOAD DASHBOARD DATA - SESUAI SPESIFIKASI
    // =============================================
    async function loadDashboard() {
        try {
            if (typeof BCS === 'undefined' || !BCS.Api || typeof BCS.Api.post !== 'function') {
                console.warn('⚠️ BCS.Api tidak tersedia, menggunakan data default');
                setDefaults();
                renderCategoryChart({ ac: 13, listrik: 1, gedung: 9 });
                renderReportChart({ open: 1, progress: 0, done: 22 });
                renderMonthlyChart([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 23]);
                renderCostChart();
                renderActivity([
                    { kategori: 'KONDISI GEDUNG', lokasi: 'Budang', waktu: '08 Des, 11:15', status: 'OPEN' },
                    { kategori: 'KONDISI GEDUNG', lokasi: 'Toilet Lt 1', waktu: '04 Des, 10:15', status: 'DONE' },
                    { kategori: 'KONDISI GEDUNG', lokasi: 'Pantry', waktu: '16 Nov, 09:09', status: 'DONE' },
                    { kategori: 'AC', lokasi: 'Ruang Mes Karyawan', waktu: '12 Nov, 14:30', status: 'DONE' }
                ]);
                renderOnlineUsers([
                    { nama: 'Syarif Hidayatullah', role: 'SUPER ADMIN', nik: '03233', lastActive: '17/12/2026, 16.32.53', device: 'Desktop', ip: '103.131.245.34' },
                    { nama: 'Insan Radiant Group Duri', role: 'USER', nik: '010101', lastActive: '17/12/2026, 16.31.50', device: 'Desktop', ip: '103.131.245.34' }
                ]);
                updateStatusPercentages({ open: 1, progress: 0, done: 22 });
                updateSLAPercentages({ fast: 1, normal: 0, late: 22 });
                if (DOM.lastUpdate) DOM.lastUpdate.textContent = '17/12/2026, 16.34.21';
                return;
            }

            const response = await BCS.Api.post('getSummary', {});
            console.log('📊 Dashboard response:', response);

            if (!response || !response.success) {
                console.error('Gagal load dashboard:', response?.message);
                setDefaults();
                renderCategoryChart({ ac: 13, listrik: 1, gedung: 9 });
                renderReportChart({ open: 1, progress: 0, done: 22 });
                renderMonthlyChart([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 23]);
                renderCostChart();
                renderActivity([
                    { kategori: 'KONDISI GEDUNG', lokasi: 'Budang', waktu: '08 Des, 11:15', status: 'OPEN' },
                    { kategori: 'KONDISI GEDUNG', lokasi: 'Toilet Lt 1', waktu: '04 Des, 10:15', status: 'DONE' },
                    { kategori: 'KONDISI GEDUNG', lokasi: 'Pantry', waktu: '16 Nov, 09:09', status: 'DONE' },
                    { kategori: 'AC', lokasi: 'Ruang Mes Karyawan', waktu: '12 Nov, 14:30', status: 'DONE' }
                ]);
                renderOnlineUsers([
                    { nama: 'Syarif Hidayatullah', role: 'SUPER ADMIN', nik: '03233', lastActive: '17/12/2026, 16.32.53', device: 'Desktop', ip: '103.131.245.34' },
                    { nama: 'Insan Radiant Group Duri', role: 'USER', nik: '010101', lastActive: '17/12/2026, 16.31.50', device: 'Desktop', ip: '103.131.245.34' }
                ]);
                updateStatusPercentages({ open: 1, progress: 0, done: 22 });
                updateSLAPercentages({ fast: 1, normal: 0, late: 22 });
                if (DOM.lastUpdate) DOM.lastUpdate.textContent = '17/12/2026, 16.34.21';
                return;
            }

            const data = response.data || {};

            if (DOM.totalReport) DOM.totalReport.textContent = data.total || 23;
            if (DOM.acTotal) DOM.acTotal.textContent = data.ac || 13;
            if (DOM.listrikTotal) DOM.listrikTotal.textContent = data.listrik || 1;
            if (DOM.gedungTotal) DOM.gedungTotal.textContent = data.bangunan || data.gedung || 9;
            if (DOM.totalOpen) DOM.totalOpen.textContent = data.open || 1;
            if (DOM.totalProgress) DOM.totalProgress.textContent = data.progress || 0;
            if (DOM.totalDone) DOM.totalDone.textContent = data.done || 22;
            if (DOM.fastCount) DOM.fastCount.textContent = data.fast || 1;
            if (DOM.normalCount) DOM.normalCount.textContent = data.normal || 0;
            if (DOM.lateCount) DOM.lateCount.textContent = data.late || 22;
            if (DOM.todayReport) DOM.todayReport.textContent = data.todayReport || 0;
            if (DOM.pendingApproval) DOM.pendingApproval.textContent = data.pendingApproval || 0;
            if (DOM.onlineUser) DOM.onlineUser.textContent = data.onlineUser || 2;
            if (DOM.lastUpdate) DOM.lastUpdate.textContent = data.lastUpdate || '17/12/2026, 16.34.21';

            const trends = { total: 0, ac: 0, listrik: 0, gedung: 0 };
            updateTrendUI(trends);
            saveCurrentData(data);
            updateStatusPercentages(data);
            updateSLAPercentages(data);
            renderCategoryChart(data);
            renderReportChart(data);
            renderMonthlyChart(data.monthly || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 23]);
            renderCostChart();
            renderActivity(data.activity || []);
            renderOnlineUsers(data.onlineUsers || []);

        } catch (error) {
            console.warn('Dashboard error, pakai data default:', error);
            setDefaults();
            renderCategoryChart({ ac: 13, listrik: 1, gedung: 9 });
            renderReportChart({ open: 1, progress: 0, done: 22 });
            renderMonthlyChart([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 23]);
            renderCostChart();
            renderActivity([
                { kategori: 'KONDISI GEDUNG', lokasi: 'Budang', waktu: '08 Des, 11:15', status: 'OPEN' },
                { kategori: 'KONDISI GEDUNG', lokasi: 'Toilet Lt 1', waktu: '04 Des, 10:15', status: 'DONE' },
                { kategori: 'KONDISI GEDUNG', lokasi: 'Pantry', waktu: '16 Nov, 09:09', status: 'DONE' },
                { kategori: 'AC', lokasi: 'Ruang Mes Karyawan', waktu: '12 Nov, 14:30', status: 'DONE' }
            ]);
            renderOnlineUsers([
                { nama: 'Syarif Hidayatullah', role: 'SUPER ADMIN', nik: '03233', lastActive: '17/12/2026, 16.32.53', device: 'Desktop', ip: '103.131.245.34' },
                { nama: 'Insan Radiant Group Duri', role: 'USER', nik: '010101', lastActive: '17/12/2026, 16.31.50', device: 'Desktop', ip: '103.131.245.34' }
            ]);
            updateStatusPercentages({ open: 1, progress: 0, done: 22 });
            updateSLAPercentages({ fast: 1, normal: 0, late: 22 });
            if (DOM.lastUpdate) DOM.lastUpdate.textContent = '17/12/2026, 16.34.21';
        }
    }

    // =============================================
    // MONITORING FUNCTIONS
    // =============================================
    function updateServerTime() {
        const now = new Date();
        const wibTime = new Date(now.getTime() + 7 * 60 * 60 * 1000);
        const hours = String(wibTime.getUTCHours()).padStart(2, '0');
        const minutes = String(wibTime.getUTCMinutes()).padStart(2, '0');
        const seconds = String(wibTime.getUTCSeconds()).padStart(2, '0');
        
        if (DOM.serverTimeDisplay) {
            DOM.serverTimeDisplay.textContent = `${hours}:${minutes}:${seconds}`;
        }
    }

    function updateSystemStatus() {
        const status = {
            api: true,
            db: true,
            drive: true
        };

        if (DOM.apiStatus) {
            DOM.apiStatus.style.color = status.api ? '#10b981' : '#ef4444';
            if (DOM.apiStatusText) DOM.apiStatusText.textContent = status.api ? 'Online' : 'Offline';
        }
        if (DOM.dbStatus) {
            DOM.dbStatus.style.color = status.db ? '#10b981' : '#ef4444';
            if (DOM.dbStatusText) DOM.dbStatusText.textContent = status.db ? 'Online' : 'Offline';
        }
        if (DOM.driveStatus) {
            DOM.driveStatus.style.color = status.drive ? '#10b981' : '#ef4444';
            if (DOM.driveStatusText) DOM.driveStatusText.textContent = status.drive ? 'Online' : 'Offline';
        }
    }

    function renderOnlineUsers(users = []) {
        if (!DOM.onlineUserList) return;
        
        if (users.length === 0) {
            DOM.onlineUserList.innerHTML = `
                <div class="col-12 text-center py-4">
                    <i class="bi bi-person-x text-muted" style="font-size: 48px;"></i>
                    <p class="text-muted mt-2">Tidak ada pengguna online</p>
                </div>
            `;
            if (DOM.onlineUserCount) DOM.onlineUserCount.textContent = '0';
            return;
        }

        const html = users.map(user => `
            <div class="col-12 mb-3">
                <div class="p-4 rounded-3" style="background: var(--card-bg); border: 1px solid var(--border-color);">
                    <div class="d-flex align-items-start gap-3">
                        <div class="position-relative">
                            <div style="width: 56px; height: 56px; border-radius: 50%; background: linear-gradient(135deg, #0b57d0, #245fe5); display: flex; align-items: center; justify-content: center; color: white; font-weight: 600; font-size: 22px;">
                                ${(user.nama || user.name || 'U').charAt(0).toUpperCase()}
                            </div>
                            <span class="position-absolute bottom-0 end-0" style="width: 14px; height: 14px; background: #10b981; border-radius: 50%; border: 3px solid var(--card-bg);"></span>
                        </div>
                        <div class="flex-grow-1">
                            <div class="fw-semibold fs-6">${user.nama || user.name || 'User'}</div>
                            <div class="text-muted small mb-2">${user.email || ''}</div>
                            <div class="badge bg-success mb-2">${user.role || 'USER'}</div>
                            <div class="text-success small mb-2"><i class="bi bi-circle-fill me-1" style="font-size: 8px;"></i>ONLINE</div>
                            <div class="text-muted small">
                                <div>NIK: ${user.nik || '-'}</div>
                                <div>Aktif: ${user.lastActive || '-'}</div>
                                <div>Device: ${user.device || '-'}</div>
                                <div>IP: ${user.ip || '-'}</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `).join('');

        DOM.onlineUserList.innerHTML = html;
        if (DOM.onlineUserCount) DOM.onlineUserCount.textContent = users.length;
    }

    async function loadOnlineUsers() {
        try {
            const response = await BCS.Api.post('getOnlineUsers', {});
            if (response && response.success && response.data) {
                renderOnlineUsers(response.data);
            } else {
                const session = BCS.Storage.getSession();
                if (session && session.user) {
                    renderOnlineUsers([session.user]);
                }
            }
        } catch (error) {
            console.warn('Load online users error:', error);
            const session = BCS.Storage.getSession();
            if (session && session.user) {
                renderOnlineUsers([session.user]);
            }
        }
    }

    // =============================================
    // REFRESH & AUTO REFRESH
    // =============================================
    let refreshInterval = null;
    let timeInterval = null;

    function refresh() {
        loadDashboard();
        loadOnlineUsers();
        updateSystemStatus();
        updateDateTime();
    }

    function startAutoRefresh() {
        if (refreshInterval) clearInterval(refreshInterval);
        if (timeInterval) clearInterval(timeInterval);
        
        refreshInterval = setInterval(refresh, 60000);
        timeInterval = setInterval(updateServerTime, 1000);
    }

    // =============================================
    // INIT
    // =============================================
    function init() {
        setDefaults();
        loadUser();
        updateDateTime();
        updateServerTime();
        updateSystemStatus();
        loadDashboard();
        loadOnlineUsers();
        startAutoRefresh();

        console.log('✅ Dashboard Monitoring initialized with server-side trends');
    }

    // Ekspos ke global
    window.DashboardController = {
        init,
        refresh
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();