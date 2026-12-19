/**
 * =====================================================
 * Building Care System Enterprise
 * Electricity Module
 * Version 3.8 (FULL EXPORT SUMMARY + DUPLICATE HANDLING)
 * =====================================================
 */

const ElectricityController = {
    chartMonthly: null,
    chartEntity: null,
    chartDetail: null,
    refreshTimer: null,
    clockInterval: null,

    state: {
        dashboard: null,
        records: [],
        benchmark: [],
        alerts: [],
        topConsumer: [],
        trend: [],
        availableYears: [],
        filter: {
            keyword: "",
            status: "ALL",
            year: "ALL",
            month: "ALL",
            chartYear: "ALL",
            page: 1,
            pageSize: 12,
            // Filter per kolom tabel
            colBulan: "",
            colPosisi: "",
            colIdPelanggan: "",
            colEntitas: "",
            colAwal: "",
            colAkhir: "",
            colPemakaian: "",
            colNominal: "",
            colKeterangan: ""
        },
        exportLoading: false
    },

    // ==========================================================
    // INIT
    // ==========================================================

    init() {
        this.registerEvent();
        this.loadDashboard({ showLoading: true, showToast: false });
        this.startAutoRefresh();
        this.startClock();
    },

    // ==========================================================
    // CLOCK REAL-TIME
    // ==========================================================

    startClock() {
        if (this.clockInterval) clearInterval(this.clockInterval);
        this.updateClock();
        this.clockInterval = setInterval(() => {
            this.updateClock();
        }, 1000);
    },

    updateClock() {
        const el = document.getElementById("lblLastUpdate");
        if (!el) return;
        const now = new Date();
        const options = {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false
        };
        el.textContent = now.toLocaleString('id-ID', Object.assign({hour12:false,timeZone:'Asia/Jakarta'}, options||{}));
    },

    // ==========================================================
    // LOADING / ERROR / NOTIFICATION
    // ==========================================================

    showLoading(show) {
        const el = document.getElementById("loadingOverlay");
        if (el) {
            el.classList.toggle("d-none", !show);
        }
    },

    showError(message) {
        this.showToast(message, "error");
    },

    showToast(message, type = "info") {
        const iconMap = {
            success: 'success',
            error: 'error',
            warning: 'warning',
            info: 'info'
        };

        const titleMap = {
            success: 'Berhasil!',
            error: 'Gagal!',
            warning: 'Perhatian!',
            info: 'Informasi'
        };

        if (typeof Swal !== 'undefined') {
            Swal.fire({
                icon: iconMap[type] || 'info',
                title: titleMap[type] || 'Informasi',
                text: message,
                timer: 3000,
                timerProgressBar: true,
                showConfirmButton: false,
                position: 'center',
                backdrop: 'rgba(0,0,0,0.4)',
                width: '420px',
                padding: '1.5rem',
                customClass: {
                    popup: 'rounded-4 shadow-lg',
                    title: 'fw-bold fs-5',
                    htmlContainer: 'text-muted'
                }
            });
            return;
        }
        console.log(`[${type.toUpperCase()}] ${message}`);
    },

    // ==========================================================
    // AUTO REFRESH
    // ==========================================================

    startAutoRefresh() {
        if (this.refreshTimer) clearInterval(this.refreshTimer);
        this.refreshTimer = setInterval(() => {
            this.loadDashboard({ showLoading: false, showToast: true });
        }, 300000);
    },

    // ==========================================================
    // LOAD DASHBOARD
    // ==========================================================

    async loadDashboard(options = {}) {
        const { showLoading = false, showToast = false } = options;

        try {
            if (showLoading) this.showLoading(true);

            const dashboardRes = await BCS.Api.getElectricityDashboard();
            if (!dashboardRes.success) {
                this.showError(dashboardRes.message || "Gagal memuat dashboard.");
                return;
            }

            const listRes = await BCS.Api.getElectricityList();

            const data = dashboardRes.data || {};
            this.state.dashboard = data;
            this.state.records = listRes.success ? listRes.data : [];
            this.state.benchmark = data.benchmark ?? [];
            this.state.alerts = data.alerts ?? [];
            this.state.topConsumer = data.topConsumer ?? [];
            this.state.trend = data.trend ?? [];

            this.render();

            if (!listRes.success) {
                console.warn('[Electricity] List data gagal dimuat:', listRes.message);
            }

            if (showToast) {
                this.showToast('Data berhasil diperbarui.', 'success');
            }

        } catch (err) {
            console.error(err);
            if (showToast) {
                this.showError(err.message || 'Gagal memperbarui data.');
            } else {
                this.showError(err.message || 'Gagal memuat data.');
            }
        } finally {
            if (showLoading) this.showLoading(false);
        }
    },

    // ==========================================================
    // RENDER
    // ==========================================================

    render() {
        this.syncYearOptions();
        this.syncMonthOptions();
        this.syncColumnFilterOptions();

        this.renderSummary();
        this.renderStatusSummary();
        this.renderMonthlyChart();
        this.renderEntityChart();
        this.renderTable();
    },

    // ==========================================================
    // YEAR FILTER HELPERS
    // ==========================================================

    getMonthIndex(name) {
        const months = ['januari','februari','maret','april','mei','juni','juli','agustus','september','oktober','november','desember'];
        return months.indexOf(String(name || '').trim().toLowerCase());
    },

    parsePeriod(raw) {
        const value = String(raw || '').trim();
        if (!value) return null;

        let monthName = '';
        let year = null;

        let m = value.match(/^([A-Za-z]+)\s+(\d{4})$/);
        if (m) {
            monthName = m[1];
            year = parseInt(m[2], 10);
        } else {
            m = value.match(/^([A-Za-z]+)[-\/](\d{4})$/);
            if (m) {
                monthName = m[1];
                year = parseInt(m[2], 10);
            } else {
                m = value.match(/^(\d{4})[-\/]([A-Za-z]+)$/);
                if (m) {
                    year = parseInt(m[1], 10);
                    monthName = m[2];
                } else {
                    // Hanya nama bulan (tanpa tahun), mis. "September"
                    m = value.match(/^([A-Za-z]+)$/);
                    if (m) monthName = m[1];
                }
            }
        }

        if (!monthName) return null;
        const monthIndex = this.getMonthIndex(monthName);
        if (monthIndex < 0) return null;

        // Jika tidak ada tahun (hanya nama bulan, mis. "September"), key null
        const key = year ? `${year}-${String(monthIndex + 1).padStart(2, '0')}` : null;
        return { month: monthName, year, monthIndex, key };
    },

    getRecordYear(record) {
        const candidates = [record?.tahun, record?.year, record?.periode, record?.period, record?.bulan];
        for (const c of candidates) {
            if (c === undefined || c === null) continue;
            const str = String(c).trim();
            const direct = str.match(/\b(20\d{2})\b/);
            if (direct) return parseInt(direct[1], 10);
            const parsed = this.parsePeriod(str);
            if (parsed) return parsed.year;
        }
        return null;
    },

    getPeriodLabel(raw) {
        const parsed = this.parsePeriod(raw);
        if (parsed) return `${parsed.month.charAt(0).toUpperCase() + parsed.month.slice(1).toLowerCase()} ${parsed.year}`;
        return String(raw || '-');
    },

    collectAvailableYears() {
        const years = new Set();
        (this.state.records || []).forEach(r => {
            const y = this.getRecordYear(r);
            if (y) years.add(y);
        });
        (this.state.dashboard?.monthly || []).forEach(item => {
            const p = this.parsePeriod(item.month);
            if (p) years.add(p.year);
        });
        if (!years.size) years.add(new Date().getFullYear());
        return [...years].sort((a, b) => a - b);
    },

    syncYearOptions() {
        this.state.availableYears = this.collectAvailableYears();
        const yearsDesc = [...this.state.availableYears].sort((a, b) => b - a);

        const fillSelect = (id, selected) => {
            const el = document.getElementById(id);
            if (!el) return;
            const prev = selected ?? el.value ?? 'ALL';
            el.innerHTML = '<option value="ALL">Semua Tahun</option>' +
                yearsDesc.map(y => `<option value="${y}">${y}</option>`).join('');
            el.value = yearsDesc.map(String).includes(String(prev)) ? String(prev) : 'ALL';
            return el.value;
        };

        this.state.filter.year = fillSelect('cmbYear', this.state.filter.year) || 'ALL';
        this.state.filter.chartYear = fillSelect('cmbChartYear', this.state.filter.chartYear) || 'ALL';
    },

    // ==========================================================
    // MONTH FILTER - URUTAN KALENDER (Januari .. Desember)
    // ==========================================================

    syncMonthOptions() {
        const monthNames = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

        const el = document.getElementById('cmbMonth');
        if (!el) return;

        const prev = el.value ?? this.state.filter.month ?? 'ALL';
        el.innerHTML = '<option value="ALL">Semua Bulan</option>' +
            monthNames.map((name, index) => '<option value="' + index + '">' + name + '</option>').join('');
        el.value = prev;
        this.state.filter.month = el.value || 'ALL';
    },

    // ==========================================================
    // COLUMN FILTER OPTIONS (dropdown untuk Bulan, Posisi, ID Pelanggan, Entitas)
    // ==========================================================

    syncColumnFilterOptions() {
        const rows = this.state.records || [];

        // Kumpulkan nilai unik dari setiap kolom
        const bulanSet = new Set();
        const posisiSet = new Set();
        const idPelangganSet = new Set();
        const entitasSet = new Set();

        rows.forEach(r => {
            if (r.bulan) bulanSet.add(String(r.bulan).trim());
            if (r.no && r.no !== '-' && r.no !== 'null') posisiSet.add(String(r.no).trim());
            if (r.idPelanggan) idPelangganSet.add(String(r.idPelanggan).trim());
            if (r.entitas) entitasSet.add(String(r.entitas).trim());
        });

        const fillSelect = (id, values, selectedKey) => {
            const el = document.getElementById(id);
            if (!el) return;
            const prev = el.value;
            el.innerHTML = '<option value="">Semua</option>' +
                [...values].sort().map(v => `<option value="${v}">${v}</option>`).join('');
            if (prev && [...values].includes(prev)) {
                el.value = prev;
            } else if (selectedKey !== undefined) {
                el.value = selectedKey;
            } else {
                el.value = '';
            }
            // Sync ke state filter
            const key = id.replace('col', 'col'); // colBulan -> colBulan
            this.state.filter[key] = el.value || '';
        };

        fillSelect('colBulan', bulanSet);
        fillSelect('colPosisi', posisiSet);
        fillSelect('colIdPelanggan', idPelangganSet);
        fillSelect('colEntitas', entitasSet);
    },

    getYearFilteredRecords(yearFilter = this.state.filter.year) {
        let rows = [...(this.state.records || [])];
        if (yearFilter && yearFilter !== 'ALL') {
            const y = parseInt(yearFilter, 10);
            rows = rows.filter(r => this.getRecordYear(r) === y);
        }
        return rows;
    },

    // ==========================================================
    // SUMMARY
    // ==========================================================

    getSummaryData() {
        const base = this.state.dashboard || {};
        const year = this.state.filter.year;
        if (!year || year === 'ALL') return { ...base, _scopeLabel: 'Semua tahun' };

        const rows = this.getYearFilteredRecords(year);
        const totalKwh = rows.reduce((s, r) => s + Number(r.pemakaian || 0), 0);
        const totalNominal = rows.reduce((s, r) => s + Number(r.nominal || 0), 0);
        const meterSet = new Set(rows.map(r => String(r.idPelanggan || '').trim()).filter(Boolean));
        const monthSet = new Set(rows.map(r => this.getPeriodLabel(r.bulan)).filter(v => v && v !== '-'));

        // monthly totals within selected year
        const monthTotals = {};
        rows.forEach(r => {
            const p = this.parsePeriod(r.bulan);
            const key = p ? p.key : String(r.bulan || '');
            const label = p ? this.getPeriodLabel(r.bulan) : String(r.bulan || '-');
            if (!monthTotals[key]) monthTotals[key] = { label, value: 0, monthIndex: p ? p.monthIndex : 99 };
            monthTotals[key].value += Number(r.pemakaian || 0);
        });
        const monthlyArr = Object.values(monthTotals).sort((a, b) => a.monthIndex - b.monthIndex);
        const highest = monthlyArr.length ? monthlyArr.reduce((a,b)=>a.value>=b.value?a:b) : null;
        const lowest = monthlyArr.length ? monthlyArr.reduce((a,b)=>a.value<=b.value?a:b) : null;
        const avgPerDay = totalKwh / 30; // simple estimate; keeps UI stable

        // entity totals within year
        const entityMap = {};
        rows.forEach(r => {
            const name = r.entitas || '-';
            if (!entityMap[name]) entityMap[name] = { entitas: name, totalKwh: 0, totalNominal: 0 };
            entityMap[name].totalKwh += Number(r.pemakaian || 0);
            entityMap[name].totalNominal += Number(r.nominal || 0);
        });
        const entities = Object.values(entityMap).sort((a,b)=>b.totalKwh-a.totalKwh);

        return {
            ...base,
            totalKwh,
            totalNominal,
            totalMeter: meterSet.size,
            averageKwh: avgPerDay,
            averageMonth: monthSet.size ? totalKwh / monthSet.size : 0,
            highestMonth: highest ? highest.label : '-',
            lowestMonth: lowest ? lowest.label : '-',
            highestEntity: entities[0]?.entitas || '-',
            lowestEntity: entities.length ? entities[entities.length - 1].entitas : '-',
            growth: base.growth || 0,
            efficiency: rows.length ? Math.round((rows.filter(r => (r.status || 'NORMAL') === 'NORMAL').length / rows.length) * 100) : 100,
            _scopeLabel: `Tahun ${year}`,
            _yearMonthly: monthlyArr,
            _yearEntities: entities
        };
    },

    renderSummary() {
        const data = this.getSummaryData();

        this.setText("totalKwh", this.formatNumber(data.totalKwh || 0));
        this.setText("totalNominal", this.formatCurrency(data.totalNominal || 0));
        this.setText("totalMeter", this.formatNumber(data.totalMeter || 0));
        this.setText("avgKwh", this.formatNumber(data.averageKwh || 0));

        this.renderQuickInformation(data);
    },

    renderQuickInformation(data) {
        this.setText("highestMonth", data.highestMonth || "-");
        this.setText("lowestMonth", data.lowestMonth || "-");
        this.setText("avgMonth", this.formatNumber(data.averageMonth || 0) + " kWh");
        this.setText("lblEfficiency", (data.efficiency || 0) + "%");
        this.setText("lblGrowth", (data.growth || 0) + "%");
        this.setText("lblHighestEntity", data.highestEntity || "-");
        this.setText("lblLowestEntity", data.lowestEntity || "-");
        this.setText("growthInfo", (data.growth || 0) + "%");

        const growth = data.growth || 0;
        const trendEl = document.getElementById("totalTrend");
        if (trendEl) {
            const icon = growth >= 0 ? 'bi-arrow-up-short' : 'bi-arrow-down-short';
            const cls = growth >= 0 ? 'trend-up' : 'trend-down';
            trendEl.className = `badge-trend ${cls}`;
            trendEl.innerHTML = `<i class="bi ${icon}"></i> ${growth.toFixed(1)}%`;
        }

        const nominalTrend = document.getElementById("nominalTrend");
        if (nominalTrend) {
            const icon = growth >= 0 ? 'bi-arrow-up-short' : 'bi-arrow-down-short';
            const cls = growth >= 0 ? 'trend-up' : 'trend-down';
            nominalTrend.className = `badge-trend ${cls}`;
            nominalTrend.innerHTML = `<i class="bi ${icon}"></i> ${growth.toFixed(1)}%`;
        }

        const avgLabel = document.getElementById("avgMonthLabel");
        if (avgLabel) {
            avgLabel.textContent = data._scopeLabel || (data.highestMonth || '-');
        }
    },

    // ==========================================================
    // STATUS SUMMARY
    // ==========================================================

    renderStatusSummary() {
        const records = this.getYearFilteredRecords();
        const total = records.length;

        const counts = {
            'NORMAL': 0,
            'MAINTENANCE': 0,
            'GANTI_METER': 0,
            'NEGATIVE': 0,
            'NO_READING': 0,
            'ALERT': 0
        };

        records.forEach(r => {
            const status = r.status || 'NORMAL';
            if (counts[status] !== undefined) {
                counts[status]++;
            } else {
                counts['NORMAL']++;
            }
        });

        const normal = counts['NORMAL'] || 0;
        const quality = total > 0 ? Math.round((normal / total) * 100) : 100;

        const qualityEl = document.getElementById('dataQuality');
        const qualityBar = document.getElementById('qualityBar');
        if (qualityEl) qualityEl.textContent = quality + '%';
        if (qualityBar) qualityBar.style.width = quality + '%';

        const qualityBadge = document.querySelector('.summary-card .badge.bg-primary.bg-opacity-10');
        if (qualityBadge) {
            if (quality >= 90) {
                qualityBadge.textContent = 'Excellent';
                qualityBadge.className = 'badge bg-success bg-opacity-10 text-success border border-success-subtle rounded-pill';
            } else if (quality >= 70) {
                qualityBadge.textContent = 'Good';
                qualityBadge.className = 'badge bg-primary bg-opacity-10 text-primary border border-primary-subtle rounded-pill';
            } else if (quality >= 50) {
                qualityBadge.textContent = 'Fair';
                qualityBadge.className = 'badge bg-warning bg-opacity-10 text-warning border border-warning-subtle rounded-pill';
            } else {
                qualityBadge.textContent = 'Poor';
                qualityBadge.className = 'badge bg-danger bg-opacity-10 text-danger border border-danger-subtle rounded-pill';
            }
        }

        const statusItems = {
            'Normal': counts['NORMAL'] || 0,
            'Maintenance': counts['MAINTENANCE'] || 0,
            'Ganti Meter': counts['GANTI_METER'] || 0,
            'Negatif (kWh)': counts['NEGATIVE'] || 0
        };

        const statusList = document.querySelectorAll('.status-list-item .count');
        if (statusList.length >= 4) {
            const keys = ['Normal', 'Maintenance', 'Ganti Meter', 'Negatif (kWh)'];
            statusList.forEach((el, idx) => {
                if (idx < keys.length) {
                    const key = keys[idx];
                    const count = statusItems[key] || 0;
                    el.innerHTML = `${count} <span class="fw-normal text-muted" style="font-size:0.75rem;">Meter â†’</span>`;
                }
            });
        }

        const totalAlert = counts['MAINTENANCE'] + counts['GANTI_METER'] + counts['NEGATIVE'] + counts['ALERT'] + counts['NO_READING'];
        const alertEl = document.getElementById('alertSummary');
        if (alertEl) {
            alertEl.textContent = totalAlert > 0 ? totalAlert + ' Meter' : 'Tidak ada';
        }

        const declineEl = document.getElementById('declineInfo');
        if (declineEl) {
            declineEl.textContent = counts['NEGATIVE'] > 0 ? counts['NEGATIVE'] + ' Meter' : '0';
        }
    },

    // ==========================================================
    // HELPER
    // ==========================================================

    setText(id, value) {
        const el = document.getElementById(id);
        if (!el) return;
        el.textContent = value;
    },

    formatNumber(value, decimals = 0) {
        return Number(value || 0).toLocaleString('id-ID', {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals
        });
    },

    formatCurrency(value) {
        return 'Rp ' + Number(value || 0).toLocaleString('id-ID', {
            minimumFractionDigits: 0,
            maximumFractionDigits: 0
        });
    },

    getStatusBadge(status) {
        const map = {
            'NORMAL': 'badge-normal',
            'MAINTENANCE': 'badge-warning',
            'NEGATIVE': 'badge-danger',
            'GANTI_METER': 'badge-danger',
            'NO_READING': 'badge-info',
            'ALERT': 'badge-dark'
        };
        return map[status] || 'badge-info';
    },

    _safeSetValue(id, value) {
        const el = document.getElementById(id);
        if (el) {
            el.value = value;
        } else {
            console.warn(`[Electricity] Element with id "${id}" not found.`);
        }
    },

    // ==========================================================
    // MONTHLY CHART
    // ==========================================================

    renderMonthlyChart() {
        const canvas = document.getElementById("monthlyChart");
        if (!canvas) return;

        if (this.chartMonthly) {
            this.chartMonthly.destroy();
        }

        let monthly = (this.state.dashboard?.monthly || []).map(item => {
            const p = this.parsePeriod(item.month);
            return {
                label: p ? this.getPeriodLabel(item.month) : String(item.month || '-'),
                value: Number(item.value || 0),
                year: p ? p.year : null,
                monthIndex: p ? p.monthIndex : 99
            };
        });

        const chartYear = this.state.filter.chartYear;
        if (chartYear && chartYear !== 'ALL') {
            const y = parseInt(chartYear, 10);
            monthly = monthly.filter(m => m.year === y);
        }
        monthly.sort((a, b) => (a.year || 0) - (b.year || 0) || a.monthIndex - b.monthIndex);

        // If dashboard monthly lacks year info but we have records, build from records
        if (!monthly.length) {
            const rows = this.getYearFilteredRecords(chartYear || this.state.filter.year);
            const bucket = {};
            rows.forEach(r => {
                const p = this.parsePeriod(r.bulan);
                const key = p ? p.key : String(r.bulan || '');
                const label = p ? this.getPeriodLabel(r.bulan) : String(r.bulan || '-');
                if (!bucket[key]) bucket[key] = { label, value: 0, year: p?.year || 0, monthIndex: p?.monthIndex ?? 99 };
                bucket[key].value += Number(r.pemakaian || 0);
            });
            monthly = Object.values(bucket).sort((a,b)=>(a.year||0)-(b.year||0)||a.monthIndex-b.monthIndex);
        }

        const labels = monthly.map(item => item.label);
        const values = monthly.map(item => item.value);

        this.chartMonthly = new Chart(canvas, {
            type: "bar",
            data: {
                labels,
                datasets: [{
                    label: "Pemakaian (kWh)",
                    data: values,
                    borderRadius: 8,
                    borderWidth: 0,
                    backgroundColor: "#1565C0"
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: { duration: 600 },
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: (value) => this.formatNumber(value, 0)
                        }
                    }
                }
            }
        });
    },

    // ==========================================================
    // ENTITY CHART
    // ==========================================================

    renderEntityChart() {
        const canvas = document.getElementById("entityChart");
        if (!canvas) return;

        if (this.chartEntity) {
            this.chartEntity.destroy();
        }

        let entity = [];
        const year = this.state.filter.year;
        if (year && year !== 'ALL') {
            entity = this.getSummaryData()._yearEntities || [];
        } else {
            entity = this.state.dashboard.entity || [];
        }
        const total = entity.reduce((sum, item) => sum + Number(item.totalKwh || 0), 0);
        const colors = ['#1565C0', '#2E7D32', '#F9A825', '#D32F2F', '#0288D1', '#8E24AA', '#546E7A'];

        this.chartEntity = new Chart(canvas, {
            type: "doughnut",
            data: {
                labels: entity.map(item => item.entitas),
                datasets: [{
                    data: entity.map(item => item.totalKwh),
                    backgroundColor: colors.slice(0, entity.length),
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: "65%",
                animation: { animateRotate: true },
                plugins: {
                    legend: { display: false }
                }
            }
        });

        const legendContainer = document.getElementById('entityLegend');
        if (legendContainer) {
            legendContainer.innerHTML = entity.map((item, idx) => `
                <div class="d-flex align-items-center gap-2 py-1 border-bottom border-light">
                    <span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${colors[idx % colors.length]};"></span>
                    <span class="fw-medium">${item.entitas}</span>
                    <span class="ms-auto fw-bold">${this.formatNumber(item.totalKwh, 0)} kWh</span>
                    <span class="text-muted" style="font-size:0.7rem;">(${total > 0 ? ((item.totalKwh / total) * 100).toFixed(1) : 0}%)</span>
                </div>
            `).join('');
        }
    },

    // ==========================================================
    // TABLE
    // ==========================================================

    renderTable() {
        const tbody = document.querySelector("#tblElectricity tbody");
        if (!tbody) return;

        tbody.innerHTML = "";
        let rows = [...this.state.records];

        const keyword = this.state.filter.keyword.toLowerCase();
        const status = this.state.filter.status;
        const year = this.state.filter.year;
        const month = this.state.filter.month;

        if (year && year !== 'ALL') {
            const y = parseInt(year, 10);
            rows = rows.filter(r => this.getRecordYear(r) === y);
        }

        if (month && month !== 'ALL') {
            rows = rows.filter(r => {
                const parsed = this.parsePeriod(r.bulan);
                return parsed && parsed.monthIndex === parseInt(month, 10);
            });
        }

        if (keyword) {
            rows = rows.filter(r =>
                String(r.entitas).toLowerCase().includes(keyword) ||
                String(r.idPelanggan).toLowerCase().includes(keyword) ||
                String(r.no).toLowerCase().includes(keyword) ||
                String(r.bulan).toLowerCase().includes(keyword)
            );
        }

        if (status !== "ALL") {
            rows = rows.filter(r => r.status === status);
        }

        // Filter per kolom
        if (this.state.filter.colBulan) {
            const v = this.state.filter.colBulan.toLowerCase();
            rows = rows.filter(r => String(r.bulan || '').toLowerCase().includes(v));
        }
        if (this.state.filter.colPosisi) {
            const v = this.state.filter.colPosisi.toLowerCase();
            rows = rows.filter(r => String(r.no || '').toLowerCase().includes(v));
        }
        if (this.state.filter.colIdPelanggan) {
            const v = this.state.filter.colIdPelanggan.toLowerCase();
            rows = rows.filter(r => String(r.idPelanggan || '').toLowerCase().includes(v));
        }
        if (this.state.filter.colEntitas) {
            const v = this.state.filter.colEntitas.toLowerCase();
            rows = rows.filter(r => String(r.entitas || '').toLowerCase().includes(v));
        }
        if (this.state.filter.colAwal) {
            const v = parseFloat(this.state.filter.colAwal);
            if (!isNaN(v)) {
                rows = rows.filter(r => Number(r.awal || 0) === v);
            }
        }
        if (this.state.filter.colAkhir) {
            const v = parseFloat(this.state.filter.colAkhir);
            if (!isNaN(v)) {
                rows = rows.filter(r => Number(r.akhir || 0) === v);
            }
        }
        if (this.state.filter.colPemakaian) {
            const v = parseFloat(this.state.filter.colPemakaian);
            if (!isNaN(v)) {
                rows = rows.filter(r => Number(r.pemakaian || 0) === v);
            }
        }
        if (this.state.filter.colNominal) {
            const v = parseFloat(this.state.filter.colNominal);
            if (!isNaN(v)) {
                rows = rows.filter(r => Number(r.nominal || 0) === v);
            }
        }
        if (this.state.filter.colKeterangan) {
            const v = this.state.filter.colKeterangan.toLowerCase();
            rows = rows.filter(r => String(r.keterangan || '').toLowerCase().includes(v));
        }

        rows.sort((a, b) => {
            const pa = this.parsePeriod(a.bulan);
            const pb = this.parsePeriod(b.bulan);
            const ka = pa ? pa.key : String(a.bulan || '');
            const kb = pb ? pb.key : String(b.bulan || '');
            if (ka !== kb) return ka.localeCompare(kb); // urutan kalender (terlama dulu)
            return String(a.no || '').localeCompare(String(b.no || ''));
        });

        const totalRows = rows.length;
        const totalPage = Math.max(1, Math.ceil(totalRows / this.state.filter.pageSize));
        if (this.state.filter.page > totalPage) {
            this.state.filter.page = totalPage;
        }

        const start = (this.state.filter.page - 1) * this.state.filter.pageSize;
        const end = Math.min(start + this.state.filter.pageSize, totalRows);
        const pageRows = rows.slice(start, end);

        if (!pageRows.length) {
            tbody.innerHTML = `<tr><td colspan="11" class="table-empty">Tidak ada data.</td></tr>`;
            this.setText("tableInfo", "Menampilkan 0 data");
            this.renderPagination(0);
            return;
        }

        pageRows.forEach((item, idx) => {
            const isNegative = item.pemakaian < 0;
            const posisi = (item.no && item.no !== '-' && item.no !== 'null') ? item.no : '-';
            const recordId = item.id || item._id || 
                `${item.idPelanggan}_${item.bulan}_${item.no}`.replace(/\s+/g, '_');
            tbody.insertAdjacentHTML("beforeend", `
                <tr>
                    <td class="text-start ps-4">${start + idx + 1}</td>
                    <td class="text-start">${item.bulan}</td>
                    <td class="text-start"><strong>${posisi}</strong></td>
                    <td class="text-start">${item.idPelanggan}</td>
                    <td class="text-start">${item.entitas}</td>
                    <td class="text-end">${this.formatNumber(item.awal, 2)}</td>
                    <td class="text-end">${this.formatNumber(item.akhir, 2)}</td>
                    <td class="text-end ${isNegative ? 'text-danger' : ''}">${this.formatNumber(item.pemakaian, 2)}</td>
                    <td class="text-end">${this.formatCurrency(item.nominal)}</td>
                    <td>${item.keterangan || '-'}</td>
                    <td>
                        <div class="btn-group btn-group-sm" role="group">
                            <button class="btn btn-outline-primary btn-detail" data-id="${item.idPelanggan}" title="Detail">
                                <i class="bi bi-eye"></i>
                            </button>
                            <button class="btn btn-outline-warning btn-edit" 
                                    data-id="${item.idPelanggan}" 
                                    data-bulan="${item.bulan}" 
                                    data-posisi="${item.no}" 
                                    title="Edit">
                                <i class="bi bi-pencil"></i>
                            </button>
                            <button class="btn btn-outline-danger btn-delete" 
                                    data-record-id="${recordId}"
                                    data-id="${item.idPelanggan}" 
                                    data-bulan="${item.bulan}" 
                                    data-posisi="${item.no}" 
                                    title="Hapus">
                                <i class="bi bi-trash"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            `);
        });

        this.setText("tableInfo", `Menampilkan ${pageRows.length} dari ${totalRows} data`);
        this.renderPagination(totalRows);
        this.bindDetailButton();
        this.bindEditButton();
        this.bindDeleteButton();
    },

    // ==========================================================
    // PAGINATION
    // ==========================================================

    renderPagination(total) {
        const ul = document.getElementById("pagination");
        if (!ul) return;
        ul.innerHTML = "";

        const pageSize = this.state.filter.pageSize;
        const totalPage = Math.ceil(total / pageSize);

        for (let i = 1; i <= totalPage; i++) {
            ul.insertAdjacentHTML("beforeend", `
                <li class="page-item ${i === this.state.filter.page ? "active" : ""}">
                    <a class="page-link" href="#" data-page="${i}">${i}</a>
                </li>
            `);
        }

        ul.querySelectorAll(".page-link").forEach(btn => {
            btn.onclick = (e) => {
                e.preventDefault();
                this.state.filter.page = Number(btn.dataset.page);
                this.renderTable();
            };
        });
    },

    // ==========================================================
    // BIND BUTTONS
    // ==========================================================

    bindDetailButton() {
        document.querySelectorAll(".btn-detail").forEach(btn => {
            btn.onclick = () => this.showDetail(btn.dataset.id);
        });
    },

    bindEditButton() {
        document.querySelectorAll(".btn-edit").forEach(btn => {
            btn.onclick = () => {
                const id = btn.dataset.id;
                const bulan = btn.dataset.bulan;
                const posisi = btn.dataset.posisi;

                const record = this.state.records.find(r =>
                    r.idPelanggan === id &&
                    r.bulan === bulan &&
                    r.no === posisi
                );

                if (record) {
                    this.openForm({
                        id: record.idPelanggan,
                        bulan: record.bulan,
                        posisi: record.no,
                        idPelanggan: record.idPelanggan,
                        entitas: record.entitas,
                        awal: record.awal,
                        akhir: record.akhir,
                        pemakaian: record.pemakaian,
                        nominal: record.nominal,
                        keterangan: record.keterangan
                    });
                } else {
                    this.showToast('Data tidak ditemukan.', 'error');
                }
            };
        });
    },

    bindDeleteButton() {
        document.querySelectorAll(".btn-delete").forEach(btn => {
            btn.onclick = () => {
                const recordId = btn.dataset.recordId;
                const id = btn.dataset.id;
                const bulan = btn.dataset.bulan;
                const posisi = btn.dataset.posisi;
                this.deleteRecord({ recordId, id, bulan, posisi });
            };
        });
    },

    // ==========================================================
    // EXPORT FUNCTIONS - LENGKAP DENGAN ERROR HANDLING
    // ==========================================================

    /**
     * Export seluruh summary dashboard ke PDF - Client Side Only
     */
    async exportSummaryPDF() {
        if (this.state.exportLoading) return;
        try {
            this.state.exportLoading = true;
            this.showToast('Sedang memproses export Summary PDF...', 'info');

            if (typeof window.jspdf === 'undefined') {
                this.showError('Library PDF tidak tersedia. Silakan refresh halaman.');
                return;
            }

            const records = this.getFilteredRecords();
            const totalUsage = records.reduce((s, r) => s + Number(r.pemakaian || 0), 0);
            const totalBill = records.reduce((s, r) => s + Number(r.tagihan || 0), 0);
            const avgUsage = records.length > 0 ? Math.round(totalUsage / records.length) : 0;
            const avgBill = records.length > 0 ? Math.round(totalBill / records.length) : 0;
            const statusCounts = this.getStatusCounts();

            const { jsPDF } = window.jspdf;
            const doc = new jsPDF('p', 'mm', 'a4');
            const pageWidth = doc.internal.pageSize.getWidth();

            doc.setFontSize(18);
            doc.text('Summary Data Listrik', pageWidth / 2, 20, { align: 'center' });
            doc.setFontSize(10);
            doc.text(`Dicetak: ${new Date().toLocaleDateString('id-ID')}`, 14, 30);
            if (this.state.filter.year && this.state.filter.year !== 'ALL') {
                doc.text(`Tahun: ${this.state.filter.year}`, 14, 36);
            }

            let y = 45;
            doc.setFontSize(12);
            doc.text('Ringkasan Umum', 14, y);
            y += 8;

            const summaryData = [
                ['Total Entitas', String(records.length)],
                ['Total Pemakaian', `${totalUsage} kWh`],
                ['Total Tagihan', `Rp ${totalBill.toLocaleString('id-ID')}`],
                ['Rata-rata Pemakaian', `${avgUsage} kWh`],
                ['Rata-rata Tagihan', `Rp ${avgBill.toLocaleString('id-ID')}`]
            ];

            doc.autoTable({
                body: summaryData,
                startY: y,
                theme: 'grid',
                styles: { fontSize: 10 },
                columnStyles: { 0: { cellWidth: 60 }, 1: { cellWidth: 'auto' } },
                margin: { left: 14 }
            });

            y = doc.lastAutoTable.finalY + 10;
            doc.text('Status Data', 14, y);
            y += 8;

            const statusData = Object.entries(statusCounts || {}).map(([k, v]) => [k, String(v)]);
            doc.autoTable({
                body: statusData,
                startY: y,
                theme: 'grid',
                styles: { fontSize: 10 },
                columnStyles: { 0: { cellWidth: 60 }, 1: { cellWidth: 'auto' } },
                margin: { left: 14 }
            });

            const pdfBlob = doc.output('blob');
            const url = URL.createObjectURL(pdfBlob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `Summary_Listrik_${new Date().toISOString().split('T')[0]}.pdf`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            setTimeout(() => URL.revokeObjectURL(url), 5000);

            this.showToast('Export Summary PDF berhasil!', 'success');
        } catch (err) {
            console.error('[Electricity] Export Summary error:', err);
            this.showError(err.message || 'Gagal export Summary PDF.');
        } finally {
            this.state.exportLoading = false;
        }
    },

    /**
     * Get status counts untuk summary
     */
    getStatusCounts() {
        const records = this.getFilteredRecords();
        const counts = {
            'NORMAL': 0,
            'MAINTENANCE': 0,
            'GANTI_METER': 0,
            'NEGATIVE': 0,
            'NO_READING': 0,
            'ALERT': 0
        };

        records.forEach(r => {
            const status = r.status || 'NORMAL';
            if (counts[status] !== undefined) {
                counts[status]++;
            } else {
                counts['NORMAL']++;
            }
        });

        return counts;
    },

    /**
     * Export data tabel ke PDF - Client Side Only
     */
    async exportTablePDF() {
        if (this.state.exportLoading) return;
        try {
            this.state.exportLoading = true;
            this.showToast('Sedang memproses export PDF...', 'info');

            const records = this.getFilteredRecords();
            if (!records || records.length === 0) {
                this.showError('Tidak ada data untuk diexport');
                return;
            }

            if (typeof window.jspdf === 'undefined') {
                this.showError('Library PDF tidak tersedia. Silakan refresh halaman.');
                return;
            }

            const { jsPDF } = window.jspdf;
            const doc = new jsPDF('l', 'mm', 'a4');
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();

            // Ringkasan
            const totalPemakaian = records.reduce((s, r) => s + Number(r.pemakaian || 0), 0);
            const totalNominal = records.reduce((s, r) => s + Number(r.nominal || 0), 0);
            const meterSet = new Set(records.map(r => String(r.idPelanggan || r.no || '-').trim()).filter(v => v && v !== '-'));
            const jumlahMeteran = meterSet.size || records.length;
            const monthDays = { januari:31,februari:28,maret:31,april:30,mei:31,juni:30,juli:31,agustus:31,september:30,oktober:31,november:30,desember:31,
                january:31,february:28,march:31,may:31,june:30,july:31,august:31,october:31,december:31 };
            const daySet = new Set();
            records.forEach(r => {
                const p = this.parsePeriod ? this.parsePeriod(r.bulan) : null;
                if (p && p.monthIndex != null) {
                    const yr = p.year || new Date().getFullYear();
                    const mi = p.monthIndex;
                    const days = new Date(yr, mi + 1, 0).getDate();
                    daySet.add(`${yr}-${mi}-${days}`);
                } else {
                    const m = String(r.bulan || '').toLowerCase().match(/[a-zA-Z]+/);
                    if (m && monthDays[m[0]]) daySet.add(`x-${m[0]}-${monthDays[m[0]]}`);
                }
            });
            let totalHari = 0;
            daySet.forEach(k => { totalHari += Number(String(k).split('-').pop()) || 0; });
            if (!totalHari) totalHari = Math.max(records.length, 1) * 30;
            const rataPerHari = totalPemakaian / totalHari;
            const printedBy = (window.BCS && BCS.Session && typeof BCS.Session.getNama === 'function' && BCS.Session.getNama())
                || (window.Session && typeof Session.getNama === 'function' && Session.getNama())
                || '-';
            const printedAt = new Date().toLocaleString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour:'2-digit', minute:'2-digit', hour12:false, timeZone:'Asia/Jakarta' });

            doc.setFontSize(16);
            doc.text('Data Pemakaian Listrik', pageWidth / 2, 16, { align: 'center' });
            doc.setFontSize(9);
            doc.text(`Dicetak: ${printedAt}`, 14, 24);
            doc.text(`Printed by: ${printedBy}`, 14, 29);

            const summaryRows = [
                ['Total Pemakaian (kWh)', this.formatNumber(totalPemakaian, 2)],
                ['Total Nominal', this.formatCurrency(totalNominal)],
                ['Jumlah Meteran', String(jumlahMeteran)],
                ['Rata-rata per Hari (kWh)', this.formatNumber(rataPerHari, 2)]
            ];
            doc.autoTable({
                body: summaryRows,
                startY: 33,
                theme: 'grid',
                styles: { fontSize: 9, cellPadding: 2 },
                columnStyles: { 0: { cellWidth: 60, fontStyle: 'bold' }, 1: { cellWidth: 60 } },
                margin: { left: 14 }
            });

            const tableStartY = (doc.lastAutoTable ? doc.lastAutoTable.finalY : 33) + 6;

            const tableColumn = ['No', 'Bulan', 'Posisi Meteran', 'ID Pelanggan', 'Entitas', 'Awal (kWh)', 'Akhir (kWh)', 'Pemakaian (kWh)', 'Nominal (Rp)', 'Keterangan'];
            const tableRows = [];

            records.forEach((r, idx) => {
                const posisi = (r.no && r.no !== '-' && r.no !== 'null') ? r.no : '-';
                tableRows.push([
                    String(idx + 1),
                    String(r.bulan || '-'),
                    String(posisi),
                    String(r.idPelanggan || '-'),
                    String(r.entitas || '-'),
                    this.formatNumber(r.awal, 2),
                    this.formatNumber(r.akhir, 2),
                    this.formatNumber(r.pemakaian, 2),
                    this.formatCurrency(r.nominal),
                    String(r.keterangan || '-')
                ]);
            });

            doc.autoTable({
                head: [tableColumn],
                body: tableRows,
                startY: tableStartY,
                theme: 'grid',
                styles: { fontSize: 8 },
                headStyles: { fillColor: [66, 139, 202] },
                margin: { top: 20, left: 14, right: 14, bottom: 20 }
            });

            // footer printed by on each page
            const pageCount = doc.internal.getNumberOfPages();
            for (let i = 1; i <= pageCount; i++) {
                doc.setPage(i);
                doc.setFontSize(8);
                doc.setTextColor(120);
                doc.text(`Printed by: ${printedBy} | ${printedAt}`, 14, pageHeight - 8);
                doc.text(`Halaman ${i} / ${pageCount}`, pageWidth - 14, pageHeight - 8, { align: 'right' });
                doc.setTextColor(0);
            }

            const pdfBlob = doc.output('blob');
            const url = URL.createObjectURL(pdfBlob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `Data_Listrik_${new Date().toISOString().split('T')[0]}.pdf`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            setTimeout(() => URL.revokeObjectURL(url), 5000);

            this.showToast(`Export PDF berhasil! (${records.length} data)`, 'success');
        } catch (err) {
            console.error('[Electricity] Export PDF error:', err);
            this.showError(err.message || 'Gagal export PDF.');
        } finally {
            this.state.exportLoading = false;
        }
    },

    /**
     * Export data tabel ke Excel
     */
    async exportTableExcel() {
        if (this.state.exportLoading) return;
        try {
            this.state.exportLoading = true;
            this.showToast('Sedang memproses export Excel...', 'info');

            if (typeof XLSX === 'undefined') {
                this.showError('Library XLSX tidak ditemukan. Silakan refresh halaman.');
                return;
            }

            const rows = this.getFilteredRecords();
            
            if (rows.length === 0) {
                this.showError('Tidak ada data untuk diexport');
                return;
            }

            const data = rows.map((item, idx) => ({
                'No': idx + 1,
                'Bulan': item.bulan || '',
                'Posisi Meteran': item.no || '-',
                'ID Pelanggan': item.idPelanggan || '',
                'Entitas': item.entitas || '',
                'Awal (kWh)': (item.awal || 0).toLocaleString('id-ID', { minimumFractionDigits: 2 }),
                'Akhir (kWh)': (item.akhir || 0).toLocaleString('id-ID', { minimumFractionDigits: 2 }),
                'Pemakaian (kWh)': (item.pemakaian || 0).toLocaleString('id-ID', { minimumFractionDigits: 2 }),
                'Nominal (Rp)': 'Rp ' + (item.nominal || 0).toLocaleString('id-ID'),
                'Keterangan': item.keterangan || '-',
                'Status': item.status || 'NORMAL'
            }));

            // Gunakan fungsi exportToExcel jika tersedia
            if (typeof BCS.Api.exportToExcel === 'function') {
                BCS.Api.exportToExcel(data, 'Data_Listrik');
            } else {
                // Fallback manual
                const worksheet = XLSX.utils.json_to_sheet(data);
                const workbook = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(workbook, worksheet, 'Data Listrik');

                const colWidths = [
                    { wch: 5 }, { wch: 12 }, { wch: 15 }, { wch: 15 },
                    { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 15 },
                    { wch: 20 }, { wch: 20 }, { wch: 15 }
                ];
                worksheet['!cols'] = colWidths;

                const wbout = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
                const blob = new Blob([wbout], { 
                    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
                });
                
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = `Data_Listrik_${new Date().toISOString().split('T')[0]}.xlsx`;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                setTimeout(() => URL.revokeObjectURL(url), 5000);
            }

            this.showToast('Export Excel berhasil!', 'success');
        } catch (err) {
            console.error('[Electricity] Export Excel error:', err);
            this.showError(err.message || 'Gagal export Excel.');
        } finally {
            this.state.exportLoading = false;
        }
    },

    /**
     * Get filtered records
     */
    getFilteredRecords() {
        let rows = [...this.state.records];
        const keyword = this.state.filter.keyword.toLowerCase();
        const status = this.state.filter.status;
        const year = this.state.filter.year;
        const month = this.state.filter.month;

        if (year && year !== 'ALL') {
            const y = parseInt(year, 10);
            rows = rows.filter(r => this.getRecordYear(r) === y);
        }

        if (month && month !== 'ALL') {
            rows = rows.filter(r => {
                const parsed = this.parsePeriod(r.bulan);
                return parsed && parsed.monthIndex === parseInt(month, 10);
            });
        }

        if (keyword) {
            rows = rows.filter(r =>
                String(r.entitas).toLowerCase().includes(keyword) ||
                String(r.idPelanggan).toLowerCase().includes(keyword) ||
                String(r.no).toLowerCase().includes(keyword) ||
                String(r.bulan).toLowerCase().includes(keyword)
            );
        }

        if (status !== "ALL") {
            rows = rows.filter(r => r.status === status);
        }

        // Filter per kolom
        if (this.state.filter.colBulan) {
            const v = this.state.filter.colBulan.toLowerCase();
            rows = rows.filter(r => String(r.bulan || '').toLowerCase().includes(v));
        }
        if (this.state.filter.colPosisi) {
            const v = this.state.filter.colPosisi.toLowerCase();
            rows = rows.filter(r => String(r.no || '').toLowerCase().includes(v));
        }
        if (this.state.filter.colIdPelanggan) {
            const v = this.state.filter.colIdPelanggan.toLowerCase();
            rows = rows.filter(r => String(r.idPelanggan || '').toLowerCase().includes(v));
        }
        if (this.state.filter.colEntitas) {
            const v = this.state.filter.colEntitas.toLowerCase();
            rows = rows.filter(r => String(r.entitas || '').toLowerCase().includes(v));
        }
        if (this.state.filter.colAwal) {
            const v = parseFloat(this.state.filter.colAwal);
            if (!isNaN(v)) {
                rows = rows.filter(r => Number(r.awal || 0) === v);
            }
        }
        if (this.state.filter.colAkhir) {
            const v = parseFloat(this.state.filter.colAkhir);
            if (!isNaN(v)) {
                rows = rows.filter(r => Number(r.akhir || 0) === v);
            }
        }
        if (this.state.filter.colPemakaian) {
            const v = parseFloat(this.state.filter.colPemakaian);
            if (!isNaN(v)) {
                rows = rows.filter(r => Number(r.pemakaian || 0) === v);
            }
        }
        if (this.state.filter.colNominal) {
            const v = parseFloat(this.state.filter.colNominal);
            if (!isNaN(v)) {
                rows = rows.filter(r => Number(r.nominal || 0) === v);
            }
        }
        if (this.state.filter.colKeterangan) {
            const v = this.state.filter.colKeterangan.toLowerCase();
            rows = rows.filter(r => String(r.keterangan || '').toLowerCase().includes(v));
        }

        rows.sort((a, b) => {
            const pa = this.parsePeriod(a.bulan);
            const pb = this.parsePeriod(b.bulan);
            const ka = pa ? pa.key : String(a.bulan || '');
            const kb = pb ? pb.key : String(b.bulan || '');
            if (ka !== kb) return ka.localeCompare(kb); // urutan kalender
            return String(a.no || '').localeCompare(String(b.no || ''));
        });

        return rows;
    },

    /**
     * Export dashboard ke PDF - Client Side Only
     */
    async exportDashboardPDF() {
        if (this.state.exportLoading) return;
        try {
            this.state.exportLoading = true;
            this.showToast('Sedang memproses export Dashboard PDF...', 'info');

            const records = this.getFilteredRecords();

            if (typeof window.jspdf === 'undefined') {
                this.showError('Library PDF tidak tersedia. Silakan refresh halaman.');
                return;
            }

            const { jsPDF } = window.jspdf;
            const doc = new jsPDF('p', 'mm', 'a4');
            const pageWidth = doc.internal.pageSize.getWidth();

            doc.setFontSize(18);
            doc.text('Dashboard Listrik', pageWidth / 2, 20, { align: 'center' });
            doc.setFontSize(10);
            doc.text(`Dicetak: ${new Date().toLocaleDateString('id-ID')}`, 14, 30);
            if (this.state.filter.year && this.state.filter.year !== 'ALL') {
                doc.text(`Tahun: ${this.state.filter.year}`, 14, 36);
            }
            if (this.state.filter.month && this.state.filter.month !== 'ALL') {
                const months = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
                doc.text(`Bulan: ${months[parseInt(this.state.filter.month)]}`, 14, 42);
            }

            let y = 50;
            doc.setFontSize(12);
            doc.text('Data Tabel Terfilter', 14, y);
            y += 8;

            const tableData = records.map((r, idx) => [
                String(idx + 1),
                String(r.entitas || '-'),
                String(r.bulan || '-'),
                String(r.pemakaian || 0),
                `Rp ${(r.tagihan || 0).toLocaleString('id-ID')}`
            ]);

            if (tableData.length > 0) {
                doc.autoTable({
                    head: [['No', 'Entitas', 'Bulan', 'Pemakaian (kWh)', 'Tagihan (Rp)']],
                    body: tableData,
                    startY: y,
                    theme: 'grid',
                    styles: { fontSize: 8 },
                    headStyles: { fillColor: [66, 139, 202] },
                    margin: { left: 14 }
                });
            }

            const pdfBlob = doc.output('blob');
            const url = URL.createObjectURL(pdfBlob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `Dashboard_Listrik_${new Date().toISOString().split('T')[0]}.pdf`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            setTimeout(() => URL.revokeObjectURL(url), 5000);

            this.showToast('Export Dashboard PDF berhasil!', 'success');
        } catch (err) {
            console.error('[Electricity] Export Dashboard error:', err);
            this.showError(err.message || 'Gagal export Dashboard PDF.');
        } finally {
            this.state.exportLoading = false;
        }
    },

    // ==========================================================
    // CRUD - DIPERBAIKI DENGAN DUPLICATE HANDLING
    // ==========================================================

    openForm(data = null) {
        const modalElement = document.getElementById('formModal');
        if (!modalElement) {
            console.error('Modal #formModal not found.');
            return;
        }
        const modal = new bootstrap.Modal(modalElement);
        const title = document.getElementById('formModalTitle');
        const btnSave = document.getElementById('btnSaveRecord');

        // --- Populasi dropdown posisi meteran ---
        const posisiSelect = document.getElementById('formPosisi');
        if (posisiSelect) {
            const posisiSet = new Set();
            this.state.records.forEach(r => {
                if (r.no && r.no !== '-' && r.no !== 'null' && r.no.trim() !== '') {
                    posisiSet.add(r.no);
                }
            });
            const posisiList = [...posisiSet].sort();
            const currentVal = posisiSelect.value;
            posisiSelect.innerHTML = '<option value="">Pilih Posisi</option>';
            posisiList.forEach(p => {
                posisiSelect.insertAdjacentHTML('beforeend', `<option value="${p}">${p}</option>`);
            });
            if (data && data.posisi) {
                posisiSelect.value = data.posisi;
            } else if (currentVal && posisiList.includes(currentVal)) {
                posisiSelect.value = currentVal;
            }
        }

        // --- Populasi dropdown tahun (mendukung tahun mendatang) ---
        const tahunSelect = document.getElementById('formTahun');
        if (tahunSelect) {
            const years = new Set(this.collectAvailableYears());
            const nowYear = new Date().getFullYear();
            for (let y = nowYear - 2; y <= nowYear + 5; y++) years.add(y);
            if (data?.tahun) years.add(parseInt(data.tahun, 10));
            const yearList = [...years].filter(Boolean).sort((a,b)=>a-b);
            const currentYearVal = tahunSelect.value;
            tahunSelect.innerHTML = '<option value="">Pilih Tahun</option>' + yearList.map(y => `<option value="${y}">${y}</option>`).join('');
            const defaultYear = data?.tahun || currentYearVal || String(nowYear);
            tahunSelect.value = yearList.map(String).includes(String(defaultYear)) ? String(defaultYear) : String(nowYear);
        }

        // --- Populasi datalist ID Pelanggan ---
        const datalist = document.getElementById('idPelangganList');
        if (datalist) {
            const ids = [...new Set(this.state.records.map(r => r.idPelanggan).filter(Boolean))];
            datalist.innerHTML = ids.map(id => `<option value="${id}">`).join('');
        }

        // --- EVENT: Posisi Meteran -> Auto-fill ---
        const posisiSelect2 = document.getElementById('formPosisi');
        if (posisiSelect2) {
            const newPosisi = posisiSelect2.cloneNode(true);
            posisiSelect2.parentNode.replaceChild(newPosisi, posisiSelect2);
            newPosisi.id = 'formPosisi';

            newPosisi.addEventListener('change', function(e) {
                const selectedPosisi = this.value.trim();
                if (!selectedPosisi) return;

                const bulanSelect = document.getElementById('formBulan');
                const selectedBulan = bulanSelect ? bulanSelect.value.trim() : '';

                let record = ElectricityController.state.records.find(r => 
                    r.no === selectedPosisi && r.bulan === selectedBulan
                );

                const idInput = document.getElementById('formIdPelanggan');
                const entitasSelect = document.getElementById('formEntitas');
                const awalInput = document.getElementById('formAwal');
                const akhirInput = document.getElementById('formAkhir');
                const pemakaianInput = document.getElementById('formPemakaian');
                const nominalInput = document.getElementById('formNominal');
                const keteranganInput = document.getElementById('formKeterangan');

                if (record) {
                    if (idInput) idInput.value = record.idPelanggan || '';
                    if (entitasSelect) entitasSelect.value = record.entitas || '';
                    if (awalInput) awalInput.value = record.awal || '';
                    if (akhirInput) akhirInput.value = record.akhir || '';
                    if (pemakaianInput) pemakaianInput.value = record.pemakaian || '';
                    if (nominalInput) nominalInput.value = record.nominal || '';
                    if (keteranganInput) keteranganInput.value = record.keterangan || '';
                } else {
                    const fallbackRecord = ElectricityController.state.records.find(r => r.no === selectedPosisi);
                    if (fallbackRecord) {
                        if (idInput) idInput.value = fallbackRecord.idPelanggan || '';
                        if (entitasSelect) entitasSelect.value = fallbackRecord.entitas || '';
                        if (awalInput) awalInput.value = '';
                        if (akhirInput) akhirInput.value = '';
                        if (pemakaianInput) pemakaianInput.value = '';
                        if (nominalInput) nominalInput.value = '';
                        if (keteranganInput) keteranganInput.value = '';
                    } else {
                        if (idInput) idInput.value = '';
                        if (entitasSelect) entitasSelect.value = '';
                        if (awalInput) awalInput.value = '';
                        if (akhirInput) akhirInput.value = '';
                        if (pemakaianInput) pemakaianInput.value = '';
                        if (nominalInput) nominalInput.value = '';
                        if (keteranganInput) keteranganInput.value = '';
                    }
                }
                ElectricityController.calculateForm();
            });
        }

        // --- EVENT: ID Pelanggan -> Auto-fill ---
        const idInput = document.getElementById('formIdPelanggan');
        if (idInput) {
            const newInput = idInput.cloneNode(true);
            idInput.parentNode.replaceChild(newInput, idInput);
            newInput.id = 'formIdPelanggan';
            newInput.addEventListener('input', function(e) {
                const val = this.value.trim();
                if (!val) return;
                const record = ElectricityController.state.records.find(r => r.idPelanggan === val);
                if (record) {
                    const bulanSelect = document.getElementById('formBulan');
                    const entitasSelect = document.getElementById('formEntitas');
                    const posisiSelect = document.getElementById('formPosisi');
                    const awalInput = document.getElementById('formAwal');
                    const akhirInput = document.getElementById('formAkhir');
                    const pemakaianInput = document.getElementById('formPemakaian');
                    const nominalInput = document.getElementById('formNominal');
                    const keteranganInput = document.getElementById('formKeterangan');

                    if (bulanSelect) bulanSelect.value = record.bulan || '';
                    if (entitasSelect) entitasSelect.value = record.entitas || '';
                    if (posisiSelect) posisiSelect.value = record.no || '';
                    if (awalInput) awalInput.value = record.awal || '';
                    if (akhirInput) akhirInput.value = record.akhir || '';
                    if (pemakaianInput) pemakaianInput.value = record.pemakaian || '';
                    if (nominalInput) nominalInput.value = record.nominal || '';
                    if (keteranganInput) keteranganInput.value = record.keterangan || '';

                    ElectricityController.calculateForm();
                }
            });
        }

        // --- Event listener untuk auto-calc ---
        const awalInput = document.getElementById('formAwal');
        const akhirInput = document.getElementById('formAkhir');
        if (awalInput && akhirInput) {
            const newAwal = awalInput.cloneNode(true);
            awalInput.parentNode.replaceChild(newAwal, awalInput);
            newAwal.id = 'formAwal';
            newAwal.addEventListener('input', () => this.calculateForm());

            const newAkhir = akhirInput.cloneNode(true);
            akhirInput.parentNode.replaceChild(newAkhir, akhirInput);
            newAkhir.id = 'formAkhir';
            newAkhir.addEventListener('input', () => this.calculateForm());
        }

        // --- Isi data jika edit ---
        if (data) {
            const parsed = this.parsePeriod(data.bulan);
            const bulanOnly = parsed ? (parsed.month.charAt(0).toUpperCase() + parsed.month.slice(1).toLowerCase()) : (data.bulan || '');
            const tahunOnly = parsed ? String(parsed.year) : (data.tahun || String(new Date().getFullYear()));
            title.innerHTML = `<i class="bi bi-pencil-square text-warning me-2"></i> Edit Data`;
            btnSave.textContent = 'Update';
            this._safeSetValue('formId', data.id || '');
            this._safeSetValue('formBulan', bulanOnly);
            this._safeSetValue('formTahun', tahunOnly);
            this._safeSetValue('formPosisi', data.posisi || '');
            this._safeSetValue('formIdPelanggan', data.idPelanggan || '');
            this._safeSetValue('formEntitas', data.entitas || '');
            this._safeSetValue('formAwal', data.awal || '');
            this._safeSetValue('formAkhir', data.akhir || '');
            this._safeSetValue('formPemakaian', data.pemakaian || '');
            this._safeSetValue('formNominal', data.nominal || '');
            this._safeSetValue('formKeterangan', data.keterangan || '');
            this.calculateForm();
        } else {
            title.innerHTML = `<i class="bi bi-plus-circle text-success me-2"></i> Tambah Data`;
            btnSave.textContent = 'Simpan';
            const form = document.getElementById('electricityForm');
            if (form) form.reset();
            this._safeSetValue('formId', '');
            this._safeSetValue('formPosisi', '');
            this._safeSetValue('formIdPelanggan', '');
            this._safeSetValue('formTahun', String(new Date().getFullYear()));
            this.calculateForm();
        }

        modal.show();
    },

    // ==========================================================
    // AUTO-CALCULATE
    // ==========================================================

    calculateForm() {
        const awal = parseFloat(document.getElementById('formAwal')?.value) || 0;
        const akhir = parseFloat(document.getElementById('formAkhir')?.value) || 0;
        const pemakaian = akhir - awal;
        const hargaPerKwh = 1480;

        const pemakaianInput = document.getElementById('formPemakaian');
        const nominalInput = document.getElementById('formNominal');
        const notesEl = document.getElementById('calcNotes');

        if (pemakaianInput) {
            pemakaianInput.value = pemakaian.toFixed(2);
        }

        const nominal = pemakaian * hargaPerKwh;
        if (nominalInput) {
            nominalInput.value = nominal.toFixed(0);
        }

        if (notesEl) {
            if (pemakaian !== 0) {
                const formattedKwh = pemakaian.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
                const formattedNominal = nominal.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
                notesEl.innerHTML = `
                    <div class="alert alert-info mt-2 mb-0 py-2">
                        <i class="bi bi-calculator me-1"></i>
                        <strong>Perhitungan:</strong>
                        ${formattedKwh} kWh Ã— Rp ${hargaPerKwh.toLocaleString('id-ID')} = 
                        <strong>Rp ${formattedNominal}</strong>
                    </div>
                `;
            } else {
                notesEl.innerHTML = `
                    <div class="alert alert-secondary mt-2 mb-0 py-2">
                        <i class="bi bi-info-circle me-1"></i>
                        Masukkan Awal dan Akhir untuk menghitung otomatis.
                    </div>
                `;
            }
        }
    },

    // ==========================================================
    // SAVE RECORD - DENGAN DUPLICATE HANDLING
    // ==========================================================

    async saveRecord() {
        const bulanInput = document.getElementById('formBulan').value;
        const tahunInput = document.getElementById('formTahun')?.value || '';
        const bulanNormalized = tahunInput ? `${bulanInput} ${tahunInput}` : bulanInput;

        const formData = {
            id: document.getElementById('formId').value,
            bulan: bulanNormalized,
            tahun: tahunInput ? parseInt(tahunInput, 10) : null,
            posisiMeteran: document.getElementById('formPosisi').value,
            idPelanggan: document.getElementById('formIdPelanggan').value,
            entitas: document.getElementById('formEntitas').value,
            awal: parseFloat(document.getElementById('formAwal').value) || 0,
            akhir: parseFloat(document.getElementById('formAkhir').value) || 0,
            pemakaian: parseFloat(document.getElementById('formPemakaian').value) || 0,
            nominal: parseFloat(document.getElementById('formNominal').value) || 0,
            keterangan: document.getElementById('formKeterangan').value
        };

        // Validasi required fields
        if (!bulanInput || !tahunInput || !formData.posisiMeteran || !formData.idPelanggan || !formData.entitas) {
            this.showToast('Bulan, Tahun, Posisi Meteran, ID Pelanggan, dan Entitas wajib diisi.', 'warning');
            return;
        }

        // CEK DUPLIKAT: Cek apakah data sudah ada (kecuali sedang edit)
        if (!formData.id) {
            const existing = this.state.records.find(r =>
                String(r.idPelanggan) === String(formData.idPelanggan) &&
                this.getPeriodLabel(r.bulan) === this.getPeriodLabel(formData.bulan) &&
                String(r.no) === String(formData.posisiMeteran)
            );

            if (existing) {
                const result = await Swal.fire({
                    title: 'Data Sudah Ada!',
                    html: `
                        <p>Data dengan kombinasi berikut sudah ada:</p>
                        <ul style="text-align:left;">
                            <li><strong>ID Pelanggan:</strong> ${formData.idPelanggan}</li>
                            <li><strong>Bulan:</strong> ${this.getPeriodLabel(formData.bulan)}</li>
                            <li><strong>Posisi:</strong> ${formData.posisiMeteran}</li>
                        </ul>
                        <p>Apakah Anda ingin <strong>mengupdate</strong> data yang sudah ada?</p>
                    `,
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonColor: '#3085d6',
                    cancelButtonColor: '#d33',
                    confirmButtonText: 'Ya, Update!',
                    cancelButtonText: 'Batal'
                });

                if (!result.isConfirmed) {
                    return;
                }

                formData.id = existing.idPelanggan;
                document.getElementById('formId').value = existing.idPelanggan;
            }
        }

        try {
            this.showLoading(true);
            const action = formData.id ? 'updateElectricityRecord' : 'createElectricityRecord';
            const response = await BCS.Api.request('POST', action, formData);
            
            if (response.success) {
                this.showToast('Data berhasil disimpan.', 'success');
                bootstrap.Modal.getInstance(document.getElementById('formModal')).hide();
                this.loadDashboard({ showLoading: false, showToast: false });
            } else {
                if (response.message && (response.message.includes('sudah ada') || response.message.includes('duplicate'))) {
                    this.showError('Data dengan ID Pelanggan dan Bulan tersebut sudah ada. Silakan gunakan data yang berbeda atau update data yang ada.');
                } else {
                    this.showError(response.message || 'Gagal menyimpan data.');
                }
            }
        } catch (err) {
            console.error(err);
            if (err.message && (err.message.includes('duplicate') || err.message.includes('already'))) {
                this.showError('Data sudah ada. Silakan gunakan ID Pelanggan dan Bulan yang berbeda.');
            } else {
                this.showError(err.message || 'Gagal menyimpan data.');
            }
        } finally {
            this.showLoading(false);
        }
    },

    // ==========================================================
    // DELETE RECORD
    // ==========================================================

    async deleteRecord({ recordId, id, bulan, posisi }) {
        console.log('[Electricity] deleteRecord params:', { recordId, id, bulan, posisi });

        if (!id) {
            this.showToast('ID Pelanggan tidak ditemukan.', 'error');
            return;
        }
        if (!bulan) {
            this.showToast('Bulan tidak ditemukan.', 'error');
            return;
        }
        if (!posisi) {
            this.showToast('Posisi meteran tidak ditemukan.', 'error');
            return;
        }

        const record = this.state.records.find(r =>
            r.idPelanggan === id &&
            r.bulan === bulan &&
            r.no === posisi
        );
        if (!record) {
            this.showToast('Data tidak ditemukan.', 'error');
            return;
        }

        const confirmed = await Swal.fire({
            title: 'Hapus Data?',
            html: `
                <p>Anda akan menghapus data:</p>
                <ul style="text-align:left;">
                    <li><strong>ID Pelanggan:</strong> ${record.idPelanggan}</li>
                    <li><strong>Bulan:</strong> ${record.bulan}</li>
                    <li><strong>Posisi:</strong> ${record.no}</li>
                    <li><strong>Entitas:</strong> ${record.entitas}</li>
                    <li><strong>Pemakaian:</strong> ${this.formatNumber(record.pemakaian, 2)} kWh</li>
                </ul>
                <p class="text-danger">Data yang dihapus tidak dapat dikembalikan.</p>
            `,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            confirmButtonText: 'Ya, Hapus!',
            cancelButtonText: 'Batal'
        });
        if (!confirmed.isConfirmed) return;

        try {
            this.showLoading(true);
            const payload = {
                id: id,
                bulan: bulan,
                posisi: posisi
            };
            console.log('[Electricity] Delete payload:', payload);
            const response = await BCS.Api.request('POST', 'deleteElectricityRecord', payload);
            console.log('[Electricity] Delete response:', response);

            if (response.success) {
                this.showToast(`Data ${record.bulan} (${record.no}) berhasil dihapus.`, 'success');
                this.loadDashboard({ showLoading: false, showToast: false });
            } else {
                this.showError(response.message || 'Gagal menghapus data.');
            }
        } catch (err) {
            console.error('[Electricity] Delete error:', err);
            this.showError(err.message);
        } finally {
            this.showLoading(false);
        }
    },

    // ==========================================================
    // DETAIL METER
    // ==========================================================

    async showDetail(id) {
        try {
            this.showLoading(true);
            const response = await BCS.Api.getElectricityDetail(id);

            if (!response.success) {
                this.showToast(response.message || "Data tidak ditemukan.", "error");
                return;
            }

            const data = response.data || {};

            this.setText("detailMeterId", data.id || "-");
            this.setText("detailEntity", data.entity || "-");
            this.setText("detailTotalKwh", this.formatNumber(data.totalKwh || 0));
            this.setText("detailTotalNominal", this.formatCurrency(data.totalNominal || 0));

            this.renderDetailChart(data.history || []);
            this.renderDetailTable(data.history || []);

            const modal = bootstrap.Modal.getOrCreateInstance(
                document.getElementById("meterDetailModal")
            );
            modal.show();

        } catch (err) {
            console.error(err);
            this.showToast(err.message, "error");
        } finally {
            this.showLoading(false);
        }
    },

    renderDetailChart(history) {
        const canvas = document.getElementById("detailChart");
        if (!canvas) return;

        if (this.chartDetail) {
            this.chartDetail.destroy();
        }

        this.chartDetail = new Chart(canvas, {
            type: "line",
            data: {
                labels: history.map(x => x.month),
                datasets: [{
                    label: "kWh",
                    data: history.map(x => x.kwh),
                    borderColor: "#1565C0",
                    backgroundColor: "rgba(21,101,192,.15)",
                    fill: true,
                    tension: .35
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } }
            }
        });
    },

    renderDetailTable(history) {
        const tbody = document.getElementById("detailTable");
        if (!tbody) return;
        tbody.innerHTML = "";

        if (!history || !history.length) {
            tbody.innerHTML = `<tr><td colspan="6" class="text-center">Tidak ada histori.</td></tr>`;
            return;
        }

        history.forEach(item => {
            tbody.insertAdjacentHTML("beforeend", `
                <tr>
                    <td>${item.month}</td>
                    <td>${this.formatNumber(item.awal)}</td>
                    <td>${this.formatNumber(item.akhir)}</td>
                    <td>${this.formatNumber(item.kwh)}</td>
                    <td>${this.formatCurrency(item.nominal)}</td>
                    <td>${item.status}</td>
                </tr>
            `);
        });
    },

    // ==========================================================
    // EVENT
    // ==========================================================

    registerEvent() {
        document.getElementById("btnRefresh")?.addEventListener("click", () => {
            this.loadDashboard({ showLoading: false, showToast: true });
        });

        document.getElementById("btnSearch")?.addEventListener("click", () => {
            this.state.filter.keyword = document.getElementById("txtSearch").value.trim();
            this.state.filter.page = 1;
            this.renderTable();
        });

        document.getElementById("txtSearch")?.addEventListener("keydown", e => {
            if (e.key === "Enter") {
                document.getElementById("btnSearch").click();
            }
        });

        document.getElementById("cmbStatus")?.addEventListener("change", e => {
            this.state.filter.status = e.target.value;
            this.state.filter.page = 1;
            this.renderTable();
        });

        document.getElementById("cmbYear")?.addEventListener("change", e => {
            this.state.filter.year = e.target.value || 'ALL';
            this.state.filter.page = 1;
            this.renderSummary();
            this.renderStatusSummary();
            this.renderEntityChart();
            this.renderTable();
        });

        document.getElementById("cmbMonth")?.addEventListener("change", e => {
            this.state.filter.month = e.target.value || 'ALL';
            this.state.filter.page = 1;
            this.renderSummary();
            this.renderStatusSummary();
            this.renderEntityChart();
            this.renderTable();
        });

        // Column filter inputs - debounced input
        const colFilterInputs = [
            { id: 'colBulan', key: 'colBulan' },
            { id: 'colPosisi', key: 'colPosisi' },
            { id: 'colIdPelanggan', key: 'colIdPelanggan' },
            { id: 'colEntitas', key: 'colEntitas' },
            { id: 'colAwal', key: 'colAwal' },
            { id: 'colAkhir', key: 'colAkhir' },
            { id: 'colPemakaian', key: 'colPemakaian' },
            { id: 'colNominal', key: 'colNominal' },
            { id: 'colKeterangan', key: 'colKeterangan' }
        ];
        colFilterInputs.forEach(({ id, key }) => {
            const el = document.getElementById(id);
            if (el) {
                el.addEventListener('change', () => {
                    this.state.filter[key] = el.value;
                    this.state.filter.page = 1;
                    this.renderTable();
                });
            }
        });

        document.getElementById("cmbChartYear")?.addEventListener("change", e => {
            this.state.filter.chartYear = e.target.value || 'ALL';
            this.renderMonthlyChart();
        });

        document.getElementById("btnReset")?.addEventListener("click", () => {
            document.getElementById("txtSearch").value = "";
            document.getElementById("cmbStatus").value = "ALL";
            document.getElementById("cmbYear").value = "ALL";
            document.getElementById("cmbMonth").value = "ALL";
            // Clear column filter inputs
            ['colBulan','colPosisi','colIdPelanggan','colEntitas','colAwal','colAkhir','colPemakaian','colNominal','colKeterangan'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.value = "";
            });
            const cy = document.getElementById("cmbChartYear"); if (cy) cy.value = "ALL";
            this.state.filter = { keyword: "", status: "ALL", year: "ALL", month: "ALL", chartYear: "ALL", page: 1, pageSize: 12, colBulan: "", colPosisi: "", colIdPelanggan: "", colEntitas: "", colAwal: "", colAkhir: "", colPemakaian: "", colNominal: "", colKeterangan: "" };
            this.renderSummary();
            this.renderStatusSummary();
            this.renderMonthlyChart();
            this.renderEntityChart();
            this.renderTable();
        });

        document.getElementById("cmbPageSize")?.addEventListener("change", (e) => {
            this.state.filter.pageSize = parseInt(e.target.value, 10);
            this.state.filter.page = 1;
            this.renderTable();
        });

        document.getElementById("btnAddData")?.addEventListener("click", () => {
            this.openForm(null);
        });

        document.getElementById("btnSaveRecord")?.addEventListener("click", () => {
            this.saveRecord();
        });

        // Export Table PDF
        document.getElementById("btnExportTablePDF")?.addEventListener("click", () => {
            this.exportTablePDF();
        });

        // Export Table Excel
        document.getElementById("btnExportTableExcel")?.addEventListener("click", () => {
            this.exportTableExcel();
        });

        // Export Dashboard PDF (legacy)
        document.getElementById("btnExportDashboardPDF")?.addEventListener("click", () => {
            this.exportDashboardPDF();
        });

        // EXPORT SUMMARY PDF
        document.getElementById("btnExportSummaryPDF")?.addEventListener("click", () => {
            this.exportSummaryPDF();
        });
    },

    // ==========================================================
    // DESTROY
    // ==========================================================

    destroyCharts() {
        if (this.chartMonthly) {
            this.chartMonthly.destroy();
            this.chartMonthly = null;
        }
        if (this.chartEntity) {
            this.chartEntity.destroy();
            this.chartEntity = null;
        }
        if (this.chartDetail) {
            this.chartDetail.destroy();
            this.chartDetail = null;
        }
        if (this.refreshTimer) {
            clearInterval(this.refreshTimer);
            this.refreshTimer = null;
        }
        if (this.clockInterval) {
            clearInterval(this.clockInterval);
            this.clockInterval = null;
        }
    }
};

window.addEventListener("beforeunload", () => {
    ElectricityController.destroyCharts();
});

document.addEventListener("DOMContentLoaded", () => {
    if (window.Session && typeof Session.isLoggedIn === 'function' && !Session.isLoggedIn()) {
        window.location.href = 'login.html';
        return;
    }
    ElectricityController.init();
});








