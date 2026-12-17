"use strict";

(function() {
    if (typeof BCS === 'undefined') {
        console.error('❌ BCS framework not loaded');
        return;
    }

    const DOM = {
        userTableBody: document.getElementById('userTableBody'),
        searchInput: document.getElementById('searchInput'),
        roleFilter: document.getElementById('roleFilter'),
        statusFilter: document.getElementById('statusFilter'),
        refreshBtn: document.getElementById('refreshBtn'),
        addUserBtn: document.getElementById('addUserBtn'),
        totalUsers: document.getElementById('totalUsers'),
        activeUsers: document.getElementById('activeUsers'),
        inactiveUsers: document.getElementById('inactiveUsers'),
        onlineUsers: document.getElementById('onlineUsers'),
        lastUpdate: document.getElementById('lastUpdate'),
        userModal: document.getElementById('userModal'),
        userModalTitle: document.getElementById('userModalTitle'),
        userForm: document.getElementById('userForm'),
        modalSubmitBtn: document.getElementById('modalSubmitBtn'),
        onlineUserList: document.getElementById('onlineUserList'),
        recentActivity: document.getElementById('recentActivity')
    };

    let allUsers = [];
    let filteredUsers = [];
    let isEditMode = false;
    let editingUserId = null;

    function init() {
        console.log('📊 Admin Panel Initializing...');
        bindEvents();
        loadUsers();
        loadStats();
        loadOnlineUsers();
        loadRecentActivity();
        updateLastUpdate();
        setInterval(loadStats, 30000);
        setInterval(loadOnlineUsers, 30000);
    }

    function bindEvents() {
        if (DOM.searchInput) {
            DOM.searchInput.addEventListener('input', debounce(filterUsers, 300));
        }
        if (DOM.roleFilter) {
            DOM.roleFilter.addEventListener('change', filterUsers);
        }
        if (DOM.statusFilter) {
            DOM.statusFilter.addEventListener('change', filterUsers);
        }
        if (DOM.refreshBtn) {
            DOM.refreshBtn.addEventListener('click', loadUsers);
        }
        if (DOM.addUserBtn) {
            DOM.addUserBtn.addEventListener('click', openAddUserModal);
        }
        if (DOM.userForm) {
            DOM.userForm.addEventListener('submit', handleFormSubmit);
        }
    }

    async function loadUsers() {
        try {
            setLoading(true);
            const response = await BCS.API.call('getUsers');
            if (response.success && response.data) {
                allUsers = response.data;
                filterUsers();
                renderUserTable();
            }
        } catch (e) {
            console.warn('Load users error:', e);
            renderMockUsers();
        } finally {
            setLoading(false);
            updateLastUpdate();
        }
    }

    function renderMockUsers() {
        allUsers = [
            { id: '1', nik: '1000001', nama: 'Administrator', email: 'admin@radiantgroup.com', role: 'super_admin', status: 'active', lastLogin: new Date().toISOString() },
            { id: '2', nik: '1000002', nama: 'John Technician', email: 'john@radiantgroup.com', role: 'technician', status: 'active', lastLogin: new Date(Date.now() - 3600000).toISOString() },
            { id: '3', nik: '1000003', nama: 'Jane Staff', email: 'jane@radiantgroup.com', role: 'user', status: 'active', lastLogin: new Date(Date.now() - 7200000).toISOString() },
            { id: '4', nik: '1000004', nama: 'Bob Lead', email: 'bob@radiantgroup.com', role: 'lead_branch', status: 'active', lastLogin: new Date(Date.now() - 1800000).toISOString() },
            { id: '5', nik: '1000005', nama: 'Charlie Admin', email: 'charlie@radiantgroup.com', role: 'administrator', status: 'inactive', lastLogin: new Date(Date.now() - 86400000).toISOString() }
        ];
        filterUsers();
        renderUserTable();
    }

    function filterUsers() {
        const search = DOM.searchInput ? DOM.searchInput.value.toLowerCase() : '';
        const role = DOM.roleFilter ? DOM.roleFilter.value : '';
        const status = DOM.statusFilter ? DOM.statusFilter.value : '';

        filteredUsers = allUsers.filter(user => {
            const matchSearch = !search || 
                user.nama.toLowerCase().includes(search) || 
                user.nik.includes(search) || 
                (user.email && user.email.toLowerCase().includes(search));
            const matchRole = !role || user.role === role;
            const matchStatus = !status || user.status === status;
            return matchSearch && matchRole && matchStatus;
        });

        renderUserTable();
        updateStats();
    }

    function renderUserTable() {
        if (!DOM.userTableBody) return;
        
        DOM.userTableBody.innerHTML = filteredUsers.map(user => `
            <tr class="align-middle">
                <td>
                    <div class="d-flex align-items-center gap-2">
                        <div class="avatar-circle">${getInitials(user.nama)}</div>
                        <div>
                            <div class="fw-semibold">${escapeHtml(user.nama)}</div>
                            <small class="text-muted nik-cell">${user.nik || '-'}</small>
                        </div>
                    </div>
                </td>
                <td class="text-secondary small">${escapeHtml(user.email || '-')}</td>
                <td><span class="badge-role ${user.role}">${formatRole(user.role)}</span></td>
                <td><span class="status-badge ${user.status}">${formatStatus(user.status)}</span></td>
                <td class="text-muted small">${formatLastLogin(user.lastLogin)}</td>
                <td>
                    <div class="d-flex gap-1">
                        <button class="btn-action edit" onclick="window.editUser('${user.id}')" title="Edit">
                            <i class="bi bi-pencil"></i>
                        </button>
                        <button class="btn-action delete" onclick="window.deleteUser('${user.id}')" title="Hapus">
                            <i class="bi bi-trash"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `).join('');
    }

    async function loadStats() {
        try {
            const response = await BCS.API.call('getDashboardStats');
            if (response.success && response.data) {
                updateStatsDisplay(response.data);
            }
        } catch (e) {
            updateStats();
        }
    }

    function updateStats() {
        const total = allUsers.length;
        const active = allUsers.filter(u => u.status === 'active').length;
        const inactive = allUsers.filter(u => u.status === 'inactive').length;
        const online = Math.min(allUsers.filter(u => u.status === 'active').length, 5);
        
        updateStatsDisplay({ total, active, inactive, online });
    }

    function updateStatsDisplay(data) {
        if (DOM.totalUsers) DOM.totalUsers.textContent = data.total || '0';
        if (DOM.activeUsers) DOM.activeUsers.textContent = data.active || '0';
        if (DOM.inactiveUsers) DOM.inactiveUsers.textContent = data.inactive || '0';
        if (DOM.onlineUsers) DOM.onlineUsers.textContent = data.online || '0';
    }

    async function loadOnlineUsers() {
        if (!DOM.onlineUserList) return;
        try {
            const response = await BCS.API.call('getOnlineUsers');
            const onlineList = response.success && response.data ? response.data : allUsers.slice(0, 4);
            renderOnlineUsers(onlineList);
        } catch (e) {
            const onlineList = allUsers.filter(u => u.status === 'active').slice(0, 4);
            renderOnlineUsers(onlineList);
        }
    }

    function renderOnlineUsers(users) {
        if (!DOM.onlineUserList) return;
        if (users.length === 0) {
            DOM.onlineUserList.innerHTML = `<div class="online-empty"><i class="bi bi-people fs-3 text-muted"></i><p class="mb-0 mt-2">Tidak ada pengguna online</p></div>`;
            return;
        }
        DOM.onlineUserList.innerHTML = users.map(user => `
            <div class="online-user-card">
                <div class="d-flex align-items-center gap-3">
                    <div class="online-user-avatar">${getInitials(user.nama || user.name || 'U')}</div>
                    <div class="flex-grow-1 min-w-0">
                        <div class="online-user-name text-truncate">${escapeHtml(user.nama || user.name || 'User')}</div>
                        <div class="online-user-meta">${formatRole(user.role)}</div>
                    </div>
                    <span class="online-user-badge">
                        <i class="bi bi-circle-fill"></i> Online
                    </span>
                </div>
            </div>
        `).join('');
    }

    async function loadRecentActivity() {
        if (!DOM.recentActivity) return;
        DOM.recentActivity.innerHTML = `
            <div class="text-center py-4 text-muted">
                <div class="spinner-border spinner-border-sm" role="status"></div>
                <p class="mb-0 mt-2 small">Memuat aktivitas...</p>
            </div>
        `;
    }

    function openAddUserModal() {
        isEditMode = false;
        editingUserId = null;
        if (DOM.userModalTitle) DOM.userModalTitle.textContent = 'Tambah Pengguna Baru';
        if (DOM.userForm) DOM.userForm.reset();
        showModal();
    }

    window.editUser = async function(userId) {
        const user = allUsers.find(u => u.id === userId);
        if (!user) return;
        isEditMode = true;
        editingUserId = userId;
        if (DOM.userModalTitle) DOM.userModalTitle.textContent = 'Edit Pengguna';
        document.getElementById('inputNik').value = user.nik || '';
        document.getElementById('inputNama').value = user.nama || '';
        document.getElementById('inputEmail').value = user.email || '';
        document.getElementById('inputRole').value = user.role || 'user';
        document.getElementById('inputStatus').value = user.status || 'active';
        showModal();
    };

    window.deleteUser = async function(userId) {
        if (!confirm('Apakah Anda yakin ingin menghapus pengguna ini?')) return;
        try {
            const response = await BCS.API.call('deleteUser', { id: userId });
            if (response.success) {
                BCS.UI.showToast('Pengguna berhasil dihapus', 'success');
                loadUsers();
            } else {
                BCS.UI.showToast(response.message || 'Gagal menghapus pengguna', 'danger');
            }
        } catch (e) {
            BCS.UI.showToast('Error: ' + e.message, 'danger');
        }
    };

    async function handleFormSubmit(e) {
        e.preventDefault();
        const formData = {
            nik: document.getElementById('inputNik').value.trim(),
            nama: document.getElementById('inputNama').value.trim(),
            email: document.getElementById('inputEmail').value.trim(),
            role: document.getElementById('inputRole').value,
            status: document.getElementById('inputStatus').value
        };

        try {
            let response;
            if (isEditMode && editingUserId) {
                formData.id = editingUserId;
                response = await BCS.API.call('updateUser', formData);
            } else {
                formData.password = document.getElementById('inputPassword').value;
                response = await BCS.API.call('createUser', formData);
            }

            if (response.success) {
                BCS.UI.showToast(isEditMode ? 'Pengguna berhasil diperbarui' : 'Pengguna berhasil ditambahkan', 'success');
                hideModal();
                loadUsers();
            } else {
                BCS.UI.showToast(response.message || 'Operasi gagal', 'danger');
            }
        } catch (err) {
            BCS.UI.showToast('Error: ' + err.message, 'danger');
        }
    }

    function showModal() {
        if (DOM.userModal) {
            const modal = new bootstrap.Modal(DOM.userModal);
            modal.show();
        }
    }

    function hideModal() {
        if (DOM.userModal) {
            const modal = bootstrap.Modal.getInstance(DOM.userModal);
            if (modal) modal.hide();
        }
    }

    function setLoading(loading) {
        if (DOM.refreshBtn) {
            DOM.refreshBtn.disabled = loading;
            DOM.refreshBtn.innerHTML = loading ? '<span class="spinner-border spinner-border-sm"></span>' : '<i class="bi bi-arrow-clockwise"></i>';
        }
    }

    function updateLastUpdate() {
        if (DOM.lastUpdate) {
            DOM.lastUpdate.textContent = 'Terakhir diperbarui: ' + new Date().toLocaleTimeString('id-ID');
        }
    }

    function getInitials(name) {
        if (!name) return 'U';
        return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    }

    function formatRole(role) {
        const roles = {
            super_admin: 'Super Admin',
            administrator: 'Administrator',
            lead_branch: 'Lead Branch',
            technician: 'Teknisi',
            user: 'Pengguna'
        };
        return roles[role] || role;
    }

    function formatStatus(status) {
        return status === 'active' ? 'Aktif' : 'Tidak Aktif';
    }

    function formatLastLogin(dateStr) {
        if (!dateStr) return 'Belum pernah';
        const date = new Date(dateStr);
        const diff = Date.now() - date.getTime();
        if (diff < 60000) return 'Baru saja';
        if (diff < 3600000) return Math.floor(diff / 60000) + ' menit lalu';
        if (diff < 86400000) return Math.floor(diff / 3600000) + ' jam lalu';
        return date.toLocaleDateString('id-ID');
    }

    function escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function debounce(func, wait) {
        let timeout;
        return function(...args) {
            clearTimeout(timeout);
            timeout = setTimeout(() => func.apply(this, args), wait);
        };
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    window.editUser = window.editUser || editUser;
    window.deleteUser = window.deleteUser || deleteUser;

})();