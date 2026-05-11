class DownloadManager {
    constructor() {
        this.downloads = [];
        this.filteredDownloads = [];
        this.currentPage = 1;
        this.itemsPerPage = 20;
        this.currentView = 'list';
        this.currentFilter = 'all';
        this.currentTimeFilter = 'all';
        this.sortBy = 'startTime';
        this.selectedDownload = null;

        this.init();
    }

    async init() {
        await this.loadDownloads();
        this.setupEventListeners();
        this.render();
    }

    async loadDownloads() {
        try {
            // Show loading state
            const container = document.getElementById('downloadsList');
            container.innerHTML = `
                <div class="loading">
                    <div class="loading-spinner"></div>
                    <p>Loading downloads...</p>
                </div>
            `;

            this.downloads = await chrome.downloads.search({});
            this.applyFiltersAndSort();
            this.updateStats();
            this.render();
        } catch (error) {
            console.error('Error loading downloads:', error);
            this.showError('Failed to load downloads. Please try again.');
        }
    }

    getFileType(filename) {
        if (!filename) return 'other';
        
        const ext = filename.split('.').pop().toLowerCase();
        const imageExts = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg', 'ico', 'tiff'];
        const docExts = ['pdf', 'doc', 'docx', 'txt', 'rtf', 'odt', 'xls', 'xlsx', 'ppt', 'pptx', 'csv', 'md'];
        const videoExts = ['mp4', 'avi', 'mov', 'wmv', 'flv', 'mkv', 'webm', 'm4v', 'mpg', 'mpeg'];
        const audioExts = ['mp3', 'wav', 'ogg', 'flac', 'aac', 'm4a', 'wma'];
        const archiveExts = ['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz', 'dmg', 'iso'];
        const codeExts = ['js', 'html', 'css', 'json', 'xml', 'py', 'java', 'cpp', 'c', 'php', 'rb'];

        if (imageExts.includes(ext)) return 'image';
        if (docExts.includes(ext)) return 'document';
        if (videoExts.includes(ext)) return 'video';
        if (audioExts.includes(ext)) return 'audio';
        if (archiveExts.includes(ext)) return 'archive';
        if (codeExts.includes(ext)) return 'document'; // Treat code files as documents
        return 'other';
    }

    getFileIcon(filename) {
        const type = this.getFileType(filename);
        const icons = {
            'image': 'fas fa-image',
            'document': 'fas fa-file-alt',
            'video': 'fas fa-file-video',
            'audio': 'fas fa-file-audio',
            'archive': 'fas fa-file-archive',
            'other': 'fas fa-file'
        };
        return icons[type] || 'fas fa-file';
    }

    getFilterIcon(filterType) {
        const icons = {
            'all': 'fas fa-layer-group',
            'images': 'fas fa-image',
            'documents': 'fas fa-file-alt',
            'videos': 'fas fa-video',
            'audio': 'fas fa-music',
            'archives': 'fas fa-file-archive',
            'other': 'fas fa-file'
        };
        return icons[filterType] || 'fas fa-filter';
    }

    formatFileSize(bytes) {
        if (!bytes || bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    formatDate(dateString) {
        if (!dateString) return 'Unknown';
        
        try {
            const date = new Date(dateString);
            if (isNaN(date.getTime())) return 'Invalid date';
            
            const now = new Date();
            const diff = now - date;
            const dayDiff = Math.floor(diff / (1000 * 60 * 60 * 24));
            const hourDiff = Math.floor(diff / (1000 * 60 * 60));

            if (hourDiff < 1) {
                const minDiff = Math.floor(diff / (1000 * 60));
                return minDiff <= 1 ? 'Just now' : `${minDiff} minutes ago`;
            } else if (hourDiff < 24) {
                return hourDiff === 1 ? '1 hour ago' : `${hourDiff} hours ago`;
            } else if (dayDiff === 1) {
                return 'Yesterday';
            } else if (dayDiff < 7) {
                return date.toLocaleDateString([], { weekday: 'short' });
            } else if (dayDiff < 30) {
                return `${Math.floor(dayDiff / 7)} weeks ago`;
            } else if (dayDiff < 365) {
                return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
            } else {
                return date.toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' });
            }
        } catch (error) {
            return 'Invalid date';
        }
    }

    applyFiltersAndSort() {
        let filtered = [...this.downloads];

        // Apply type filter
        if (this.currentFilter !== 'all') {
            filtered = filtered.filter(download => {
                const fileType = this.getFileType(download.filename);
                return fileType === this.currentFilter;
            });
        }

        // Apply time filter
        if (this.currentTimeFilter !== 'all') {
            const now = new Date();
            filtered = filtered.filter(download => {
                if (!download.startTime) return false;
                
                try {
                    const downloadDate = new Date(download.startTime);
                    if (isNaN(downloadDate.getTime())) return false;
                    
                    const diff = now - downloadDate;
                    const dayDiff = Math.floor(diff / (1000 * 60 * 60 * 24));

                    switch (this.currentTimeFilter) {
                        case 'today':
                            return dayDiff === 0;
                        case 'yesterday':
                            return dayDiff === 1;
                        case 'week':
                            return dayDiff < 7;
                        case 'month':
                            return dayDiff < 30;
                        case 'older':
                            return dayDiff >= 30;
                        default:
                            return true;
                    }
                } catch (error) {
                    return false;
                }
            });
        }

        // Apply search filter
        const searchTerm = document.getElementById('search').value.toLowerCase();
        if (searchTerm) {
            filtered = filtered.filter(download => {
                const filename = (download.filename || '').toLowerCase();
                const url = (download.url || '').toLowerCase();
                return filename.includes(searchTerm) || url.includes(searchTerm);
            });
        }

        // Apply sorting
        filtered.sort((a, b) => {
            switch (this.sortBy) {
                case 'filename':
                    return (a.filename || '').localeCompare(b.filename || '');
                case 'startTime':
                    return new Date(b.startTime || 0) - new Date(a.startTime || 0);
                case 'startTimeAsc':
                    return new Date(a.startTime || 0) - new Date(b.startTime || 0);
                case 'filesize':
                    return (b.totalBytes || 0) - (a.totalBytes || 0);
                case 'filesizeAsc':
                    return (a.totalBytes || 0) - (b.totalBytes || 0);
                default:
                    return new Date(b.startTime || 0) - new Date(a.startTime || 0);
            }
        });

        this.filteredDownloads = filtered;
        this.currentPage = 1;
    }

    updateStats() {
        const totalCount = this.filteredDownloads.length;
        const totalSize = this.filteredDownloads.reduce((sum, d) => sum + (d.totalBytes || 0), 0);
        const fileTypes = {};

        this.filteredDownloads.forEach(download => {
            const type = this.getFileType(download.filename);
            fileTypes[type] = (fileTypes[type] || 0) + 1;
        });

        // Update main stats
        document.getElementById('totalCount').textContent = totalCount.toLocaleString();
        document.getElementById('totalSize').textContent = this.formatFileSize(totalSize);

        // Update filter badges
        document.querySelectorAll('.filters li').forEach(li => {
            const filterType = li.dataset.filter;
            if (filterType !== 'all') {
                const count = fileTypes[filterType] || 0;
                const badge = li.querySelector('.filter-badge') || document.createElement('span');
                badge.className = 'filter-badge';
                badge.textContent = count;
                badge.style.cssText = `
                    margin-left: auto;
                    background: ${count > 0 ? '#667eea' : '#adb5bd'};
                    color: white;
                    padding: 2px 6px;
                    border-radius: 10px;
                    font-size: 11px;
                    min-width: 20px;
                    text-align: center;
                `;
                if (!li.querySelector('.filter-badge')) {
                    li.appendChild(badge);
                } else {
                    li.querySelector('.filter-badge').textContent = count;
                }
            }
        });
    }

    render() {
        this.renderDownloads();
        this.renderPagination();
        this.updateStats();
    }

    renderDownloads() {
        const container = document.getElementById('downloadsList');
        const noResults = document.getElementById('noResults');
        
        if (this.filteredDownloads.length === 0) {
            container.innerHTML = '';
            noResults.style.display = 'block';
            
            // Update no results message based on filters
            const searchTerm = document.getElementById('search').value;
            if (searchTerm) {
                noResults.innerHTML = `
                    <i class="fas fa-search"></i>
                    <p>No downloads found for "${searchTerm}"</p>
                    <small>Try a different search term or clear filters</small>
                `;
            } else if (this.currentFilter !== 'all') {
                noResults.innerHTML = `
                    <i class="fas fa-filter"></i>
                    <p>No ${this.currentFilter} downloads found</p>
                    <small>Try changing your filters</small>
                `;
            }
            return;
        }

        noResults.style.display = 'none';
        container.className = this.currentView === 'list' ? 'list-view' : 'grid-view';
        
        const startIndex = (this.currentPage - 1) * this.itemsPerPage;
        const endIndex = startIndex + this.itemsPerPage;
        const pageDownloads = this.filteredDownloads.slice(startIndex, endIndex);

        container.innerHTML = '';

        pageDownloads.forEach((download, index) => {
            const item = this.createDownloadItem(download);
            container.appendChild(item);
            
            // Add delay for animation effect
            setTimeout(() => {
                item.style.opacity = '1';
                item.style.transform = 'translateY(0)';
            }, index * 30);
        });
    }

    createDownloadItem(download) {
        if (this.currentView === 'list') {
            return this.createListItem(download);
        } else {
            return this.createGridItem(download);
        }
    }

    createListItem(download) {
        const item = document.createElement('div');
        item.className = 'download-item';
        item.dataset.id = download.id;
        item.style.opacity = '0';
        item.style.transform = 'translateY(10px)';
        item.style.transition = 'opacity 0.3s, transform 0.3s';

        const fileType = this.getFileType(download.filename);
        const iconClass = this.getFileIcon(download.filename);
        const fileName = download.filename || 'Unknown file';
        const fileUrl = download.url || 'No URL';
        const fileDate = this.formatDate(download.startTime);
        const fileSize = this.formatFileSize(download.totalBytes);

        item.innerHTML = `
            <div class="col-name">
                <div class="file-icon ${fileType}">
                    <i class="${iconClass}"></i>
                </div>
                <div class="file-info">
                    <div class="file-name" title="${fileName}">${fileName}</div>
                    <div class="file-url" title="${fileUrl}">${fileUrl}</div>
                </div>
            </div>
            <div class="col-date" title="${new Date(download.startTime).toLocaleString()}">${fileDate}</div>
            <div class="col-size">${fileSize}</div>
            <div class="col-type">${fileType}</div>
            <div class="col-actions">
                <button class="action-btn open-btn" title="Open file">
                    <i class="fas fa-folder-open"></i>
                </button>
                <button class="action-btn show-btn" title="Show in folder">
                    <i class="fas fa-eye"></i>
                </button>
                <button class="action-btn delete-btn" title="Remove from history">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        `;

        // Add event listeners
        const openBtn = item.querySelector('.open-btn');
        const showBtn = item.querySelector('.show-btn');
        const deleteBtn = item.querySelector('.delete-btn');

        openBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.openDownload(download.id);
        });

        showBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.showDownload(download.id);
        });

        deleteBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.removeDownload(download.id);
        });

        item.addEventListener('click', (e) => {
            if (!e.target.closest('.col-actions')) {
                document.querySelectorAll('.download-item').forEach(el => el.classList.remove('selected'));
                item.classList.add('selected');
                this.selectedDownload = download;
            }
        });

        item.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            this.showContextMenu(e, download);
        });

        return item;
    }

    createGridItem(download) {
        const item = document.createElement('div');
        item.className = 'grid-item';
        item.dataset.id = download.id;
        item.style.opacity = '0';
        item.style.transform = 'scale(0.9)';
        item.style.transition = 'opacity 0.3s, transform 0.3s';

        const fileType = this.getFileType(download.filename);
        const iconClass = this.getFileIcon(download.filename);
        const fileName = download.filename || 'Unknown file';
        const fileDate = this.formatDate(download.startTime);
        const fileSize = this.formatFileSize(download.totalBytes);

        item.innerHTML = `
            <div class="grid-icon ${fileType}">
                <i class="${iconClass}"></i>
            </div>
            <div class="grid-name" title="${fileName}">${fileName}</div>
            <div class="grid-meta">
                <div title="${new Date(download.startTime).toLocaleString()}">${fileDate}</div>
                <div>${fileSize}</div>
            </div>
        `;

        item.addEventListener('click', () => this.openDownload(download.id));
        item.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            this.showContextMenu(e, download);
        });

        // Add double-click to show in folder
        item.addEventListener('dblclick', () => this.showDownload(download.id));

        return item;
    }

    renderPagination() {
        const totalPages = Math.ceil(this.filteredDownloads.length / this.itemsPerPage);
        const prevBtn = document.getElementById('prevPage');
        const nextBtn = document.getElementById('nextPage');
        const pageInfo = document.getElementById('pageInfo');

        prevBtn.disabled = this.currentPage === 1 || totalPages === 0;
        nextBtn.disabled = this.currentPage === totalPages || totalPages === 0;
        pageInfo.textContent = `Page ${this.currentPage} of ${totalPages}`;
        pageInfo.title = `${this.filteredDownloads.length} total items`;

        prevBtn.onclick = () => {
            if (this.currentPage > 1) {
                this.currentPage--;
                this.renderDownloads();
                this.scrollToTop();
            }
        };

        nextBtn.onclick = () => {
            if (this.currentPage < totalPages) {
                this.currentPage++;
                this.renderDownloads();
                this.scrollToTop();
            }
        };
    }

    scrollToTop() {
        const mainContent = document.querySelector('.main-content');
        mainContent.scrollTop = 0;
    }

    setupEventListeners() {
        // Refresh button
        document.getElementById('refresh').addEventListener('click', () => {
            document.getElementById('refresh').classList.add('fa-spin');
            setTimeout(() => {
                document.getElementById('refresh').classList.remove('fa-spin');
            }, 1000);
            this.loadDownloads();
        });

        // View toggle buttons
        document.querySelectorAll('.view-option').forEach(option => {
            option.addEventListener('click', (e) => {
                const view = e.target.closest('.view-option').dataset.view;
                document.querySelectorAll('.view-option').forEach(o => o.classList.remove('active'));
                e.target.closest('.view-option').classList.add('active');
                this.currentView = view;
                this.render();
            });
        });

        // Filter buttons with icons
        const filtersHTML = `
            <li class="active" data-filter="all">
                <i class="fas fa-layer-group"></i> All Files
            </li>
            <li data-filter="image">
                <i class="fas fa-image"></i> Images
            </li>
            <li data-filter="document">
                <i class="fas fa-file-alt"></i> Documents
            </li>
            <li data-filter="video">
                <i class="fas fa-video"></i> Videos
            </li>
            <li data-filter="audio">
                <i class="fas fa-music"></i> Audio
            </li>
            <li data-filter="archive">
                <i class="fas fa-file-archive"></i> Archives
            </li>
            <li data-filter="other">
                <i class="fas fa-file"></i> Other
            </li>
        `;
        
        document.querySelector('.filters').innerHTML = filtersHTML;

        // Filter event listeners
        document.querySelectorAll('.filters li').forEach(filter => {
            filter.addEventListener('click', (e) => {
                document.querySelectorAll('.filters li').forEach(f => f.classList.remove('active'));
                e.target.closest('li').classList.add('active');
                this.currentFilter = e.target.closest('li').dataset.filter;
                this.applyFiltersAndSort();
                this.render();
            });
        });

        // Timeline filters
        document.querySelectorAll('.timeline li').forEach(timeFilter => {
            timeFilter.addEventListener('click', (e) => {
                document.querySelectorAll('.timeline li').forEach(f => f.classList.remove('active'));
                e.target.closest('li').classList.add('active');
                this.currentTimeFilter = e.target.closest('li').dataset.time;
                this.applyFiltersAndSort();
                this.render();
            });
        });

        // Sort dropdown
        document.getElementById('sortBy').addEventListener('change', (e) => {
            this.sortBy = e.target.value;
            this.applyFiltersAndSort();
            this.render();
        });

        // Search input with debounce
        let searchTimeout;
        document.getElementById('search').addEventListener('input', (e) => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                this.applyFiltersAndSort();
                this.render();
            }, 300);
        });

        // Clear search button
        document.getElementById('search').addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                e.target.value = '';
                this.applyFiltersAndSort();
                this.render();
            }
        });

        // Global click to hide context menu
        document.addEventListener('click', (e) => {
            if (!e.target.closest('#contextMenu')) {
                const contextMenu = document.getElementById('contextMenu');
                contextMenu.style.display = 'none';
            }
        });

        // Context menu actions
        document.querySelectorAll('#contextMenu li').forEach(item => {
            item.addEventListener('click', (e) => {
                if (!this.selectedDownload) return;
                
                const action = e.target.closest('li').dataset.action;
                this.handleContextAction(action);
            });
        });

        // Listen for download events
        chrome.downloads.onCreated.addListener(() => {
            this.loadDownloads();
        });

        chrome.downloads.onChanged.addListener((downloadDelta) => {
            if (downloadDelta.state && downloadDelta.state.current === 'complete') {
                this.loadDownloads();
            }
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                document.querySelectorAll('.download-item').forEach(el => el.classList.remove('selected'));
                this.selectedDownload = null;
            }
            if (e.key === 'Delete' && this.selectedDownload) {
                this.removeDownload(this.selectedDownload.id);
            }
            if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
                e.preventDefault();
                document.getElementById('search').focus();
            }
        });
    }

    handleContextAction(action) {
        if (!this.selectedDownload) return;

        switch (action) {
            case 'open':
                this.openDownload(this.selectedDownload.id);
                break;
            case 'show':
                this.showDownload(this.selectedDownload.id);
                break;
            case 'copy':
                this.copyToClipboard(this.selectedDownload.filename || this.selectedDownload.url);
                break;
            case 'delete':
                this.deleteFile(this.selectedDownload.id);
                break;
            case 'remove':
                this.removeDownload(this.selectedDownload.id);
                break;
        }
    }

    showContextMenu(e, download) {
        this.selectedDownload = download;

        const contextMenu = document.getElementById('contextMenu');
        contextMenu.style.display = 'block';
        
        // Position the context menu
        const rect = contextMenu.getBoundingClientRect();
        const x = e.clientX;
        const y = e.clientY;
        
        // Ensure it stays within viewport
        let posX = x;
        let posY = y;
        
        if (x + rect.width > window.innerWidth) {
            posX = window.innerWidth - rect.width - 10;
        }
        if (y + rect.height > window.innerHeight) {
            posY = window.innerHeight - rect.height - 10;
        }
        
        contextMenu.style.left = posX + 'px';
        contextMenu.style.top = posY + 'px';
    }

    async openDownload(id) {
        try {
            await chrome.downloads.open(id);
        } catch (error) {
            console.error('Error opening download:', error);
            this.showError('Failed to open file. It may have been moved or deleted.');
        }
    }

    async showDownload(id) {
        try {
            await chrome.downloads.show(id);
        } catch (error) {
            console.error('Error showing download:', error);
            this.showError('Failed to show file in folder.');
        }
    }

    async removeDownload(id) {
        if (confirm('Are you sure you want to remove this download from history?')) {
            try {
                await chrome.downloads.erase({ id });
                this.showNotification('Download removed from history');
                await this.loadDownloads();
            } catch (error) {
                console.error('Error removing download:', error);
                this.showError('Failed to remove download from history.');
            }
        }
    }

    async deleteFile(id) {
        if (confirm('Warning: This will delete the file from your computer. Are you sure?')) {
            try {
                await chrome.downloads.removeFile(id);
                await chrome.downloads.erase({ id });
                this.showNotification('File deleted successfully');
                await this.loadDownloads();
            } catch (error) {
                console.error('Error deleting file:', error);
                this.showError('Failed to delete file. It may be in use or already deleted.');
            }
        }
    }

    async copyToClipboard(text) {
        try {
            await navigator.clipboard.writeText(text);
            this.showNotification('Copied to clipboard');
        } catch (error) {
            console.error('Error copying to clipboard:', error);
            this.showError('Failed to copy to clipboard.');
        }
    }

    showNotification(message) {
        // Create notification element
        const notification = document.createElement('div');
        notification.className = 'notification';
        notification.textContent = message;
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: #667eea;
            color: white;
            padding: 12px 20px;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            z-index: 1001;
            animation: slideIn 0.3s ease;
        `;

        document.body.appendChild(notification);

        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => {
                document.body.removeChild(notification);
            }, 300);
        }, 3000);
    }

    showError(message) {
        const notification = document.createElement('div');
        notification.className = 'error-notification';
        notification.innerHTML = `
            <i class="fas fa-exclamation-circle"></i>
            <span>${message}</span>
        `;
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: #dc3545;
            color: white;
            padding: 12px 20px;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            z-index: 1001;
            animation: slideIn 0.3s ease;
            display: flex;
            align-items: center;
            gap: 10px;
        `;

        document.body.appendChild(notification);

        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => {
                document.body.removeChild(notification);
            }, 300);
        }, 4000);
    }
}

// Add CSS animations
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(100%);
            opacity: 0;
        }
    }
    
    .fa-spin {
        animation: fa-spin 1s linear infinite;
    }
    
    @keyframes fa-spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
    }
`;
document.head.appendChild(style);

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.downloadManager = new DownloadManager();
});