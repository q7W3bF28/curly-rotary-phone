// 4shared API 配置
const API_CONFIG = {
    consumerKey: '79ff09348983a146117fabb24a2efd5f',
    consumerSecret: '083863c769edeee9b618863f82466be79c45b06a',
    baseUrl: 'https://api.4shared.com/v1'
};

// 全局变量
let currentBookshelfId = null;
let isAuthenticated = false;
let currentFiles = [];
let currentFileIndex = 0;
let readerSettings = {
    zoomLevel: 100,
    readingMode: 'vertical',
    backgroundColor: 'white'
};

// 工具函数
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function getFileTypeIcon(fileType) {
    switch (fileType) {
        case 'epub': return 'fa-book';
        case 'zip': return 'fa-file-archive';
        case 'pdf': return 'fa-file-pdf';
        default: return 'fa-file';
    }
}

function showElement(elementId) {
    document.getElementById(elementId).classList.remove('hidden');
}

function hideElement(elementId) {
    document.getElementById(elementId).classList.add('hidden');
}

function showMessage(elementId, message, type) {
    const element = document.getElementById(elementId);
    element.textContent = message;
    element.className = `message ${type}`;
    showElement(elementId);
    
    setTimeout(() => {
        hideElement(elementId);
    }, 5000);
}

// 4shared API 函数
async function makeApiRequest(endpoint, method = 'GET', data = null) {
    const url = `${API_CONFIG.baseUrl}${endpoint}`;
    const options = {
        method,
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${API_CONFIG.consumerKey}`
        }
    };
    
    if (data) {
        options.body = JSON.stringify(data);
    }
    
    try {
        const response = await fetch(url, options);
        if (!response.ok) {
            throw new Error(`API request failed: ${response.status} ${response.statusText}`);
        }
        return await response.json();
    } catch (error) {
        console.error('API request error:', error);
        throw error;
    }
}

async function getFilesInFolder(folderId) {
    try {
        const response = await makeApiRequest(`/folders/${folderId}/files`);
        return response;
    } catch (error) {
        console.error('Error fetching files:', error);
        return [];
    }
}

async function uploadFile(file, folderId) {
    // 模拟文件上传过程
    return new Promise((resolve) => {
        const fileSize = file.size;
        let uploadedBytes = 0;
        const chunkSize = 1024 * 1024; // 1MB chunks
        const totalChunks = Math.ceil(fileSize / chunkSize);
        let currentChunk = 0;
        
        const interval = setInterval(() => {
            currentChunk++;
            uploadedBytes = Math.min(currentChunk * chunkSize, fileSize);
            const progress = Math.round((uploadedBytes / fileSize) * 100);
            
            // 更新进度条
            const progressFill = document.querySelector('.progress-fill');
            const progressText = document.querySelector('.progress-text');
            if (progressFill && progressText) {
                progressFill.style.width = `${progress}%`;
                progressText.textContent = `${progress}%`;
            }
            
            if (currentChunk >= totalChunks) {
                clearInterval(interval);
                
                // 模拟上传完成
                setTimeout(() => {
                    resolve({
                        id: `file_${Date.now()}`,
                        name: file.name,
                        size: file.size,
                        type: file.name.split('.').pop().toLowerCase(),
                        uploadDate: new Date().toISOString()
                    });
                }, 500);
            }
        }, 100);
    });
}

async function deleteFile(fileId) {
    try {
        await makeApiRequest(`/files/${fileId}`, 'DELETE');
        return true;
    } catch (error) {
        console.error('Error deleting file:', error);
        return false;
    }
}

// 页面初始化函数
function initHomePage() {
    const bookshelvesContainer = document.getElementById('bookshelves-container');
    bookshelvesContainer.innerHTML = '';
    
    // 创建10个书柜
    for (let i = 1; i <= 10; i++) {
        const bookshelfCard = document.createElement('div');
        bookshelfCard.className = 'bookshelf-card';
        bookshelfCard.innerHTML = `
            <h3>书柜 ${i}</h3>
            <div class="bookshelf-actions">
                <button class="share-button" onclick="goToSharePage(${i})">
                    <i class="fas fa-share-alt"></i> 分享
                </button>
                <button class="enter-button" onclick="goToBookshelfPage(${i})">
                    <i class="fas fa-door-open"></i> 进入
                </button>
            </div>
        `;
        bookshelvesContainer.appendChild(bookshelfCard);
    }
}

function initSharePage() {
    const urlParams = new URLSearchParams(window.location.search);
    const bookshelfId = urlParams.get('id');
    
    if (!bookshelfId) {
        window.location.href = 'index.html';
        return;
    }
    
    currentBookshelfId = bookshelfId;
    document.getElementById('bookshelf-name').textContent = `书柜 ${bookshelfId}`;
    
    // 检查是否已认证
    if (!isAuthenticated) {
        showElement('auth-container');
        hideElement('upload-container');
    } else {
        showElement('upload-container');
        hideElement('auth-container');
        loadUploadedFiles();
    }
    
    // 设置事件监听器
    document.getElementById('auth-button').addEventListener('click', authenticate);
    document.getElementById('file-input').addEventListener('change', handleFileSelect);
    document.getElementById('upload-button').addEventListener('click', uploadSelectedFile);
}

function initBookshelfPage() {
    const urlParams = new URLSearchParams(window.location.search);
    const bookshelfId = urlParams.get('id');
    
    if (!bookshelfId) {
        window.location.href = 'index.html';
        return;
    }
    
    currentBookshelfId = bookshelfId;
    document.getElementById('bookshelf-title').textContent = `书柜 ${bookshelfId}`;
    
    // 设置返回按钮
    document.getElementById('back-button').addEventListener('click', () => {
        window.location.href = 'index.html';
    });
    
    // 加载书柜中的文件
    loadBookshelfFiles();
}

function initReadPage() {
    const urlParams = new URLSearchParams(window.location.search);
    const fileId = urlParams.get('id');
    const bookshelfId = urlParams.get('bookshelf');
    
    if (!fileId || !bookshelfId) {
        window.location.href = 'index.html';
        return;
    }
    
    currentBookshelfId = bookshelfId;
    
    // 设置返回按钮
    document.getElementById('back-to-bookshelf').addEventListener('click', () => {
        window.location.href = `bookshelf.html?id=${bookshelfId}`;
    });
    
    // 设置全屏按钮
    document.getElementById('fullscreen-button').addEventListener('click', toggleFullscreen);
    
    // 设置设置按钮
    document.getElementById('settings-button').addEventListener('click', () => {
        showElement('reader-settings');
    });
    
    // 关闭设置面板
    document.getElementById('close-settings').addEventListener('click', () => {
        hideElement('reader-settings');
    });
    
    // 设置阅读模式
    document.getElementById('reading-mode').addEventListener('change', (e) => {
        readerSettings.readingMode = e.target.value;
        applyReaderSettings();
    });
    
    // 设置缩放级别
    document.getElementById('zoom-level').addEventListener('input', (e) => {
        readerSettings.zoomLevel = e.target.value;
        document.getElementById('zoom-value').textContent = `${e.target.value}%`;
        applyReaderSettings();
    });
    
    // 设置背景颜色
    document.getElementById('background-color').addEventListener('change', (e) => {
        readerSettings.backgroundColor = e.target.value;
        applyReaderSettings();
    });
    
    // 设置翻页按钮
    document.getElementById('prev-page').addEventListener('click', () => {
        if (currentFileIndex > 0) {
            currentFileIndex--;
            displayCurrentPage();
        }
    });
    
    document.getElementById('next-page').addEventListener('click', () => {
        if (currentFileIndex < currentFiles.length - 1) {
            currentFileIndex++;
            displayCurrentPage();
        }
    });
    
    // 加载漫画文件
    loadComicFile(fileId);
}

// 页面导航函数
function goToSharePage(bookshelfId) {
    window.location.href = `share.html?id=${bookshelfId}`;
}

function goToBookshelfPage(bookshelfId) {
    window.location.href = `bookshelf.html?id=${bookshelfId}`;
}

function goToReadPage(fileId, bookshelfId) {
    window.location.href = `read.html?id=${fileId}&bookshelf=${bookshelfId}`;
}

// 认证函数
function authenticate() {
    const password = document.getElementById('password-input').value;
    const errorElement = document.getElementById('auth-error');
    
    if (password === '1234') {
        isAuthenticated = true;
        showElement('upload-container');
        hideElement('auth-container');
        loadUploadedFiles();
    } else {
        errorElement.textContent = '密码错误，请重试';
        showElement('auth-error');
    }
}

// 文件处理函数
function handleFileSelect(event) {
    const fileInput = event.target;
    const fileName = document.getElementById('file-name');
    const uploadButton = document.getElementById('upload-button');
    
    if (fileInput.files.length > 0) {
        const file = fileInput.files[0];
        fileName.textContent = file.name;
        
        // 检查文件类型
        const allowedTypes = ['epub', 'zip', 'pdf'];
        const fileExtension = file.name.split('.').pop().toLowerCase();
        
        if (!allowedTypes.includes(fileExtension)) {
            showMessage('upload-message', '不支持的文件类型，请上传EPUB、ZIP或PDF文件', 'error');
            uploadButton.disabled = true;
            return;
        }
        
        // 检查文件大小
        if (file.size > 500 * 1024 * 1024) { // 500MB
            showMessage('upload-message', '文件大小超过500MB限制', 'error');
            uploadButton.disabled = true;
            return;
        }
        
        uploadButton.disabled = false;
    } else {
        fileName.textContent = '未选择文件';
        uploadButton.disabled = true;
    }
}

async function uploadSelectedFile() {
    const fileInput = document.getElementById('file-input');
    
    if (fileInput.files.length === 0) {
        showMessage('upload-message', '请先选择文件', 'error');
        return;
    }
    
    const file = fileInput.files[0];
    const progressContainer = document.querySelector('.progress-container');
    const uploadButton = document.getElementById('upload-button');
    
    // 显示进度条
    showElement('progress-container');
    uploadButton.disabled = true;
    
    try {
        // 模拟上传文件
        const result = await uploadFile(file, currentBookshelfId);
        
        // 添加到文件列表
        currentFiles.push(result);
        renderUploadedFiles();
        
        // 重置表单
        fileInput.value = '';
        document.getElementById('file-name').textContent = '未选择文件';
        hideElement('progress-container');
        uploadButton.disabled = false;
        
        showMessage('upload-message', '文件上传成功！', 'success');
    } catch (error) {
        console.error('Upload error:', error);
        showMessage('upload-message', '文件上传失败，请重试', 'error');
        hideElement('progress-container');
        uploadButton.disabled = false;
    }
}

async function loadUploadedFiles() {
    try {
        // 模拟从4shared获取文件列表
        currentFiles = await getFilesInFolder(currentBookshelfId);
        renderUploadedFiles();
    } catch (error) {
        console.error('Error loading files:', error);
        showMessage('upload-message', '加载文件列表失败', 'error');
    }
}

function renderUploadedFiles() {
    const container = document.getElementById('uploaded-files');
    container.innerHTML = '';
    
    if (currentFiles.length === 0) {
        container.innerHTML = '<p>还没有上传任何文件</p>';
        return;
    }
    
    currentFiles.forEach(file => {
        const fileItem = document.createElement('div');
        fileItem.className = 'file-item';
        fileItem.innerHTML = `
            <div class="file-info">
                <div class="file-name">${file.name}</div>
                <div class="file-meta">${formatFileSize(file.size)} • ${file.type.toUpperCase()}</div>
            </div>
            <div class="file-actions">
                <button class="delete-button" onclick="deleteFileFromList('${file.id}')">
                    <i class="fas fa-trash"></i> 删除
                </button>
            </div>
        `;
        container.appendChild(fileItem);
    });
}

async function deleteFileFromList(fileId) {
    if (!confirm('确定要删除这个文件吗？')) {
        return;
    }
    
    try {
        // 模拟删除文件
        await deleteFile(fileId);
        
        // 从列表中移除
        currentFiles = currentFiles.filter(file => file.id !== fileId);
        renderUploadedFiles();
        
        showMessage('upload-message', '文件已删除', 'success');
    } catch (error) {
        console.error('Error deleting file:', error);
        showMessage('upload-message', '删除文件失败', 'error');
    }
}

async function loadBookshelfFiles() {
    const filesContainer = document.getElementById('files-container');
    const emptyState = document.getElementById('empty-state');
    
    try {
        // 模拟从4shared获取文件列表
        currentFiles = await getFilesInFolder(currentBookshelfId);
        
        if (currentFiles.length === 0) {
            showElement('empty-state');
            hideElement('files-container');
            return;
        }
        
        hideElement('empty-state');
        showElement('files-container');
        
        filesContainer.innerHTML = '';
        
        currentFiles.forEach(file => {
            const fileCard = document.createElement('div');
            fileCard.className = 'file-card';
            fileCard.onclick = () => goToReadPage(file.id, currentBookshelfId);
            
            const iconClass = getFileTypeIcon(file.type);
            
            fileCard.innerHTML = `
                <div class="file-thumbnail">
                    <i class="fas ${iconClass}"></i>
                </div>
                <div class="file-details">
                    <div class="file-title">${file.name}</div>
                    <div class="file-type">${file.type.toUpperCase()}</div>
                    <div class="file-size">${formatFileSize(file.size)}</div>
                </div>
            `;
            
            filesContainer.appendChild(fileCard);
        });
    } catch (error) {
        console.error('Error loading files:', error);
        filesContainer.innerHTML = '<p>加载文件列表失败</p>';
    }
}

// 漫画阅读器函数
async function loadComicFile(fileId) {
    const loadingIndicator = document.getElementById('loading-indicator');
    const viewer = document.getElementById('reader-viewer');
    const navigation = document.getElementById('reader-navigation');
    
    showElement('loading-indicator');
    hideElement('viewer');
    hideElement('navigation');
    
    try {
        // 模拟获取文件信息
        const file = currentFiles.find(f => f.id === fileId);
        if (!file) {
            throw new Error('File not found');
        }
        
        document.getElementById('comic-title').textContent = file.name;
        
        // 根据文件类型加载漫画
        switch (file.type) {
            case 'epub':
                await loadEpubFile(file);
                break;
            case 'zip':
                await loadZipFile(file);
                break;
            case 'pdf':
                await loadPdfFile(file);
                break;
            default:
                throw new Error('Unsupported file type');
        }
        
        hideElement('loading-indicator');
        showElement('viewer');
        showElement('navigation');
        
        // 应用阅读设置
        applyReaderSettings();
        
        // 显示第一页
        currentFileIndex = 0;
        displayCurrentPage();
    } catch (error) {
        console.error('Error loading comic:', error);
        loadingIndicator.innerHTML = `
            <i class="fas fa-exclamation-triangle"></i>
            <p>加载漫画失败: ${error.message}</p>
        `;
    }
}

async function loadEpubFile(file) {
    // 模拟加载EPUB文件
    // 在实际应用中，这里会使用EPUB.js库来解析和显示EPUB内容
    currentFiles = Array.from({ length: 10 }, (_, i) => ({
        id: `page_${i}`,
        url: `https://picsum.photos/seed/epub${i}/800/1200.jpg`,
        type: 'image'
    }));
}

async function loadZipFile(file) {
    // 模拟加载ZIP文件
    // 在实际应用中，这里会使用JSZip库来解压ZIP文件并提取图片
    currentFiles = Array.from({ length: 15 }, (_, i) => ({
        id: `page_${i}`,
        url: `https://picsum.photos/seed/zip${i}/800/1200.jpg`,
        type: 'image'
    }));
}

async function loadPdfFile(file) {
    // 模拟加载PDF文件
    // 在实际应用中，这里会使用PDF.js库来渲染PDF页面
    currentFiles = Array.from({ length: 20 }, (_, i) => ({
        id: `page_${i}`,
        url: `https://picsum.photos/seed/pdf${i}/800/1200.jpg`,
        type: 'image'
    }));
}

function displayCurrentPage() {
    const viewer = document.getElementById('reader-viewer');
    const pageInfo = document.getElementById('page-info');
    
    if (currentFiles.length === 0) return;
    
    const currentPage = currentFiles[currentFileIndex];
    
    // 清空查看器
    viewer.innerHTML = '';
    
    // 显示当前页
    const img = document.createElement('img');
    img.src = currentPage.url;
    img.alt = `Page ${currentFileIndex + 1}`;
    img.style.maxWidth = `${readerSettings.zoomLevel}%`;
    img.style.maxHeight = `${readerSettings.zoomLevel}%`;
    viewer.appendChild(img);
    
    // 更新页码信息
    pageInfo.textContent = `${currentFileIndex + 1} / ${currentFiles.length}`;
    
    // 更新按钮状态
    document.getElementById('prev-page').disabled = currentFileIndex === 0;
    document.getElementById('next-page').disabled = currentFileIndex === currentFiles.length - 1;
}

function applyReaderSettings() {
    const viewer = document.getElementById('reader-viewer');
    
    // 应用背景颜色
    switch (readerSettings.backgroundColor) {
        case 'white':
            viewer.style.backgroundColor = '#ffffff';
            break;
        case 'sepia':
            viewer.style.backgroundColor = '#f4ecd8';
            break;
        case 'dark':
            viewer.style.backgroundColor = '#1a1a1a';
            break;
    }
    
    // 应用阅读模式
    switch (readerSettings.readingMode) {
        case 'vertical':
            viewer.style.overflowY = 'auto';
            viewer.style.overflowX = 'hidden';
            break;
        case 'horizontal':
            viewer.style.overflowX = 'auto';
            viewer.style.overflowY = 'hidden';
            break;
        case 'single':
            viewer.style.overflow = 'hidden';
            break;
    }
    
    // 如果有当前显示的图片，应用缩放
    const img = viewer.querySelector('img');
    if (img) {
        img.style.maxWidth = `${readerSettings.zoomLevel}%`;
        img.style.maxHeight = `${readerSettings.zoomLevel}%`;
    }
}

function toggleFullscreen() {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(err => {
            console.error(`Error attempting to enable fullscreen: ${err.message}`);
        });
    } else {
        document.exitFullscreen();
    }
}

// 页面加载时初始化
document.addEventListener('DOMContentLoaded', () => {
    const currentPath = window.location.pathname;
    
    if (currentPath.includes('share.html')) {
        initSharePage();
    } else if (currentPath.includes('bookshelf.html')) {
        initBookshelfPage();
    } else if (currentPath.includes('read.html')) {
        initReadPage();
    } else {
        initHomePage();
    }
});
