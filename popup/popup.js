/**
 * 水印消失器 - 弹窗主要逻辑
 * 负责处理用户界面交互和核心功能调用
 */

class WatermarkRemoverPopup {
    constructor() {
        // 初始化状态
        this.selectedImages = new Set();
        this.processedResults = [];
        this.isSelecting = false;
        this.currentPreviewImage = null;
        
        // 绑定DOM元素
        this.bindElements();
        
        // 绑定事件监听器
        this.bindEvents();
        
        // 初始化界面状态
        this.initializeUI();
        
        // 加载保存的结果
        this.loadSavedResults();
    }

    /**
     * 绑定DOM元素引用
     */
    bindElements() {
        // 状态栏元素
        this.statusText = document.getElementById('statusText');
        this.apiKeyStatus = document.getElementById('apiKeyStatus');
        this.selectedCount = document.getElementById('selectedCount');
        this.selectionStatus = document.getElementById('selectionStatus');
        this.statusBar = document.getElementById('statusBar');
        
        // 按钮元素
        this.settingsBtn = document.getElementById('settingsBtn');
        this.selectImagesBtn = document.getElementById('selectImagesBtn');
        this.removeWatermarkBtn = document.getElementById('removeWatermarkBtn');
        this.downloadAllBtn = document.getElementById('downloadAllBtn');
        this.clearResultsBtn = document.getElementById('clearResultsBtn');
        this.clearSelectionBtn = document.getElementById('clearSelectionBtn');
        
        // 区域元素
        this.progressSection = document.getElementById('progressSection');
        this.progressFill = document.getElementById('progressFill');
        this.progressText = document.getElementById('progressText');
        this.resultsSection = document.getElementById('resultsSection');
        this.resultsGrid = document.getElementById('resultsGrid');
        this.emptyState = document.getElementById('emptyState');
        
        // 模态框元素
        this.previewModal = document.getElementById('previewModal');
        this.previewImage = document.getElementById('previewImage');
        this.closePreviewBtn = document.getElementById('closePreviewBtn');
        this.downloadPreviewBtn = document.getElementById('downloadPreviewBtn');
    }

    /**
     * 绑定事件监听器
     */
    bindEvents() {
        // 设置按钮
        this.settingsBtn.addEventListener('click', () => this.openSettings());
        
        // 选择图片按钮
        this.selectImagesBtn.addEventListener('click', () => this.toggleImageSelection());
        
        // 去除水印按钮
        this.removeWatermarkBtn.addEventListener('click', () => this.startWatermarkRemoval());
        
        // 下载和清空按钮
        this.downloadAllBtn.addEventListener('click', () => this.downloadAllResults());
        this.clearResultsBtn.addEventListener('click', () => this.clearAllResults());
        this.clearSelectionBtn.addEventListener('click', () => this.clearSelection());
        
        // 模态框关闭事件
        this.closePreviewBtn.addEventListener('click', () => this.closePreview());
        this.downloadPreviewBtn.addEventListener('click', () => this.downloadCurrentPreview());
        this.previewModal.addEventListener('click', (e) => {
            if (e.target === this.previewModal || e.target.classList.contains('modal-backdrop')) {
                this.closePreview();
            }
        });
        
        // 监听来自content script的消息
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            this.handleMessage(message, sendResponse);
            return true; // 保持消息通道打开
        });
        
        // 页面加载时检查当前选择状态
        this.checkCurrentSelection();
        
        // 清除badge提示
        this.clearBadge();
    }

    /**
     * 初始化UI状态
     */
    async initializeUI() {
        this.updateStatus('就绪');
        this.updateSelectedCount(0);
        this.updateButtonStates();
        
        // 检查API Key是否已配置
        await this.checkApiKeyStatus();
    }
    
    /**
     * 检查API Key状态
     */
    async checkApiKeyStatus() {
        try {
            const apiKey = await this.getStoredApiKey();
            if (!apiKey) {
                this.updateApiKeyStatus('未配置', 'warning');
                this.updateStatus('请先配置API Key', 'warning');
            } else {
                this.updateApiKeyStatus('已配置', 'ready');
                this.updateStatus('就绪');
            }
        } catch (error) {
            console.error('检查API Key状态失败:', error);
            this.updateApiKeyStatus('检查失败', 'error');
        }
    }
    
    /**
     * 更新API Key状态显示
     */
    updateApiKeyStatus(status, type = '') {
        if (this.apiKeyStatus) {
            this.apiKeyStatus.textContent = status;
            this.apiKeyStatus.className = 'status-indicator';
            if (type) {
                this.apiKeyStatus.classList.add(type);
            }
        }
    }

    /**
     * 清除扩展图标badge
     */
    async clearBadge() {
        try {
            await chrome.runtime.sendMessage({
                type: 'CLEAR_BADGE'
            });
        } catch (error) {
            console.log('清除badge失败:', error);
        }
    }

    /**
     * 检查当前页面的选择状态
     */
    async checkCurrentSelection() {
        try {
            const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tabs[0]) {
                await chrome.tabs.sendMessage(tabs[0].id, {
                    type: 'GET_CURRENT_SELECTION'
                }, (response) => {
                    if (response && response.selectedImages) {
                        this.selectedImages = new Set(response.selectedImages);
                        this.updateSelectedCount(this.selectedImages.size);
                        this.updateButtonStates();
                        
                        if (response.isSelecting) {
                            this.isSelecting = true;
                            this.selectImagesBtn.textContent = '✓ 确认选择';
                        }
                    }
                });
            }
        } catch (error) {
            console.log('当前页面没有内容脚本运行');
        }
    }

    /**
     * 处理消息
     */
    handleMessage(message, sendResponse) {
        switch (message.type) {
            case 'SELECTION_UPDATED':
                this.selectedImages = new Set(message.selectedImages);
                this.updateSelectedCount(this.selectedImages.size);
                this.updateButtonStates();
                
                // 更新按钮文本
                if (this.isSelecting) {
                    if (this.selectedImages.size > 0) {
                        this.selectImagesBtn.textContent = `✓ 确认选择 (${this.selectedImages.size})`;
                    } else {
                        this.selectImagesBtn.textContent = '✓ 确认选择';
                    }
                }
                
                sendResponse({ success: true });
                break;
                
            case 'SELECTION_COMPLETED':
                this.isSelecting = false;
                this.selectImagesBtn.textContent = '🖼️ 选择图片';
                
                // 重要：更新选择的图片列表
                if (message.selectedImages) {
                    this.selectedImages = new Set(message.selectedImages);
                    this.updateSelectedCount(this.selectedImages.size);
                    this.updateButtonStates();
                }
                
                this.updateStatus(`选择完成，已选择 ${this.selectedImages.size} 张图片`);
                sendResponse({ success: true });
                break;
                
            case 'SELECTION_CANCELLED':
                this.isSelecting = false;
                this.selectImagesBtn.textContent = '🖼️ 选择图片';
                this.selectedImages.clear();
                this.updateSelectedCount(0);
                this.updateButtonStates();
                this.updateStatus('已取消选择');
                sendResponse({ success: true });
                break;
                
            default:
                sendResponse({ success: false, error: 'Unknown message type' });
        }
    }

    /**
     * 打开设置页面
     */
    openSettings() {
        chrome.tabs.create({
            url: chrome.runtime.getURL('settings/settings.html')
        });
    }

    /**
     * 切换图片选择模式
     */
    async toggleImageSelection() {
        if (this.isSelecting) {
            // 如果正在选择且有选中的图片，则确认选择
            if (this.selectedImages.size > 0) {
                await this.confirmSelection();
            } else {
                // 如果没有选中图片，则取消选择
                await this.cancelSelection();
            }
        } else {
            // 进入选择模式
            await this.startSelection();
        }
    }
    
    /**
     * 开始选择模式
     */
    async startSelection() {
        this.isSelecting = true;
        this.selectImagesBtn.textContent = '✓ 确认选择';
        this.updateStatus('请在页面上点击需要去水印的图片');
        
        try {
            await this.sendMessageToActiveTab({
                type: 'START_SELECTION'
            });
        } catch (error) {
            console.error('启动选择模式失败:', error);
            this.updateStatus('启动选择模式失败，请刷新页面重试', 'error');
        }
    }
    
    /**
     * 确认选择
     */
    async confirmSelection() {
        this.isSelecting = false;
        this.selectImagesBtn.textContent = '🖼️ 选择图片';
        this.updateStatus(`已选择 ${this.selectedImages.size} 张图片`);
        
        await this.sendMessageToActiveTab({
            type: 'CANCEL_SELECTION'
        });
    }
    
    /**
     * 取消选择
     */
    async cancelSelection() {
        this.isSelecting = false;
        this.selectImagesBtn.textContent = '🖼️ 选择图片';
        this.selectedImages.clear();
        this.updateSelectedCount(0);
        this.updateButtonStates();
        this.updateStatus('已取消选择');
        
        await this.sendMessageToActiveTab({
            type: 'CANCEL_SELECTION'
        });
    }
    
    /**
     * 清除选择状态
     */
    async clearSelection() {
        this.selectedImages.clear();
        this.updateSelectedCount(0);
        this.updateButtonStates();
        this.updateStatus('已清除选择');
        
        try {
            await this.sendMessageToActiveTab({
                type: 'CLEAR_SELECTION'
            });
        } catch (error) {
            console.error('清除选择失败:', error);
        }
    }

    /**
     * 开始去水印处理
     */
    async startWatermarkRemoval() {
        console.log('开始去水印处理，当前选择的图片:', this.selectedImages);
        
        if (this.selectedImages.size === 0) {
            this.updateStatus('请先选择图片', 'warning');
            return;
        }

        const apiKey = await this.getStoredApiKey();
        if (!apiKey) {
            this.updateStatus('请先配置API Key', 'error');
            this.openSettings();
            return;
        }

        // 显示进度条
        this.showProgress();
        this.updateStatus('正在处理图片...');
        
        const imageUrls = Array.from(this.selectedImages);
        console.log('准备处理的图片URLs:', imageUrls);
        let processed = 0;
        let successful = 0;
        
        try {
            for (const imageUrl of imageUrls) {
                try {
                    this.updateProgress((processed / imageUrls.length) * 100, 
                        `正在处理第 ${processed + 1} 张图片，共 ${imageUrls.length} 张`);
                    
                    console.log(`开始处理图片 ${processed + 1}:`, imageUrl);
                    const result = await this.processImage(imageUrl, apiKey);
                    console.log(`图片 ${processed + 1} 处理结果:`, result);
                    
                    if (result.success) {
                        this.processedResults.push({
                            id: Date.now() + Math.random(),
                            originalUrl: imageUrl,
                            processedUrl: result.processedUrl,
                            timestamp: new Date().toISOString()
                        });
                        successful++;
                        console.log(`图片 ${processed + 1} 处理成功`);
                    } else {
                        console.warn(`图片 ${processed + 1} 处理失败:`, result.error);
                    }
                } catch (error) {
                    console.error('处理图片失败:', error);
                }
                
                processed++;
                this.updateProgress((processed / imageUrls.length) * 100, 
                    `已处理 ${processed} 张，成功 ${successful} 张`);
            }
            
            // 保存结果到本地存储
            await this.saveResults();
            
            // 更新界面
            this.hideProgress();
            this.displayResults();
            this.updateStatus(`处理完成！成功处理 ${successful} 张图片`, 'success');
            
            // 清空选择
            this.selectedImages.clear();
            this.updateSelectedCount(0);
            this.updateButtonStates();
            
            // 清除content script中的选择状态
            try {
                await this.sendMessageToActiveTab({
                    type: 'CLEAR_SELECTION'
                });
            } catch (error) {
                console.log('清除content script选择状态失败:', error);
            }
            
        } catch (error) {
            console.error('批量处理失败:', error);
            this.hideProgress();
            this.updateStatus('处理失败，请重试', 'error');
        }
    }

    /**
     * 处理单张图片
     */
    async processImage(imageUrl, apiKey) {
        try {
            console.log('开始创建去水印任务，图片URL:', imageUrl);
            
            // 创建去水印任务 - 使用正确的API端点
            const taskResponse = await fetch('https://techsz.aoscdn.com/api/tasks/visual/external/watermark-remove', {
                method: 'POST',
                headers: {
                    'X-API-KEY': apiKey
                },
                body: (() => {
                    const formData = new FormData();
                    formData.append('sync', '0');
                    formData.append('url', imageUrl); // 使用正确的参数名
                    return formData;
                })()
            });

            console.log('API响应状态:', taskResponse.status);
            
            if (!taskResponse.ok) {
                const errorText = await taskResponse.text();
                console.error('API响应错误:', errorText);
                throw new Error(`创建任务失败: ${taskResponse.status} - ${errorText}`);
            }

            const taskData = await taskResponse.json();
            console.log('创建任务响应:', taskData);
            
            if (!taskData.data || !taskData.data.task_id) {
                throw new Error('API响应中没有找到task_id');
            }
            
            const taskId = taskData.data.task_id;
            console.log('任务ID:', taskId);

            // 轮询获取结果
            return await this.pollTaskResult(taskId, apiKey);
            
        } catch (error) {
            console.error('处理图片API调用失败:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * 轮询任务结果
     */
    async pollTaskResult(taskId, apiKey, maxAttempts = 30) {
        console.log('开始轮询任务结果，任务ID:', taskId);
        
        for (let attempt = 0; attempt < maxAttempts; attempt++) {
            try {
                // 使用正确的API端点
                const response = await fetch(`https://techsz.aoscdn.com/api/tasks/visual/external/watermark-remove/${taskId}`, {
                    headers: {
                        'X-API-KEY': apiKey
                    }
                });

                console.log(`轮询第${attempt + 1}次，响应状态:`, response.status);

                if (!response.ok) {
                    const errorText = await response.text();
                    console.error('轮询API响应错误:', errorText);
                    throw new Error(`获取结果失败: ${response.status} - ${errorText}`);
                }

                const result = await response.json();
                console.log(`轮询第${attempt + 1}次结果:`, result);
                
                // 检查任务状态 - 根据模板，state=1表示成功，state<0表示失败
                if (result.status === 200 && result.data) {
                    const taskState = result.data.state;
                    
                    if (taskState === 1) {
                        // 任务成功完成
                        console.log('任务处理成功，结果:', result.data.file);
                        return {
                            success: true,
                            processedUrl: result.data.file
                        };
                    } else if (taskState < 0) {
                        // 任务失败
                        console.error('任务处理失败:', result);
                        return {
                            success: false,
                            error: '任务处理失败'
                        };
                    } else {
                        // 任务仍在处理中
                        console.log('任务仍在处理中，继续等待...');
                    }
                } else {
                    console.error('API响应格式异常:', result);
                }
                
                // 等待1秒后重试
                if (attempt < maxAttempts - 1) {
                    await new Promise(resolve => setTimeout(resolve, 1000));
                }
                
            } catch (error) {
                console.error('轮询任务状态失败:', error);
                if (attempt === maxAttempts - 1) {
                    return { success: false, error: error.message };
                }
            }
        }
        
        console.error('任务处理超时');
        return { success: false, error: '处理超时，请重试或联系客服' };
    }

    /**
     * 显示处理结果
     */
    displayResults() {
        if (this.processedResults.length === 0) {
            this.resultsSection.classList.add('hidden');
            this.emptyState.classList.remove('hidden');
            return;
        }

        this.emptyState.classList.add('hidden');
        this.resultsSection.classList.remove('hidden');
        
        this.resultsGrid.innerHTML = '';
        
        this.processedResults.forEach(result => {
            const resultItem = this.createResultItem(result);
            this.resultsGrid.appendChild(resultItem);
        });
    }

    /**
     * 创建结果项元素
     */
    createResultItem(result) {
        const item = document.createElement('div');
        item.className = 'result-item';
        
        item.innerHTML = `
            <img src="${result.processedUrl}" alt="处理结果" loading="lazy">
            <div class="result-item-actions">
                <button class="download-btn" data-url="${result.processedUrl}">
                    下载
                </button>
            </div>
        `;
        
        // 绑定点击预览事件
        const img = item.querySelector('img');
        img.addEventListener('click', () => {
            this.showPreview(result.processedUrl);
        });
        
        // 绑定下载事件
        const downloadBtn = item.querySelector('.download-btn');
        downloadBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.downloadImage(result.processedUrl);
        });
        
        return item;
    }

    /**
     * 显示图片预览
     */
    showPreview(imageUrl) {
        this.currentPreviewImage = imageUrl;
        this.previewImage.src = imageUrl;
        this.previewModal.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
    }

    /**
     * 关闭预览
     */
    closePreview() {
        this.previewModal.classList.add('hidden');
        document.body.style.overflow = '';
        this.currentPreviewImage = null;
    }

    /**
     * 下载当前预览的图片
     */
    downloadCurrentPreview() {
        if (this.currentPreviewImage) {
            this.downloadImage(this.currentPreviewImage);
            this.closePreview();
        }
    }

    /**
     * 下载图片
     */
    async downloadImage(imageUrl) {
        try {
            const filename = `watermark_removed_${Date.now()}.jpg`;
            await chrome.downloads.download({
                url: imageUrl,
                filename: filename
            });
        } catch (error) {
            console.error('下载失败:', error);
            this.updateStatus('下载失败，请重试', 'error');
        }
    }

    /**
     * 下载所有结果
     */
    async downloadAllResults() {
        if (this.processedResults.length === 0) return;
        
        this.updateStatus('正在下载所有图片...');
        
        try {
            for (const result of this.processedResults) {
                await this.downloadImage(result.processedUrl);
                // 添加小延迟避免并发下载问题
                await new Promise(resolve => setTimeout(resolve, 100));
            }
            this.updateStatus('所有图片下载完成', 'success');
        } catch (error) {
            console.error('批量下载失败:', error);
            this.updateStatus('批量下载失败，请重试', 'error');
        }
    }

    /**
     * 清空所有结果
     */
    async clearAllResults() {
        if (confirm('确定要清空所有处理结果吗？')) {
            this.processedResults = [];
            await this.saveResults();
            this.displayResults();
            this.updateStatus('已清空所有结果');
        }
    }

    /**
     * 显示进度条
     */
    showProgress() {
        this.progressSection.classList.remove('hidden');
        this.updateProgress(0, '准备处理...');
    }

    /**
     * 隐藏进度条
     */
    hideProgress() {
        this.progressSection.classList.add('hidden');
    }

    /**
     * 更新进度
     */
    updateProgress(percentage, text) {
        this.progressFill.style.width = `${percentage}%`;
        this.progressText.textContent = text;
    }

    /**
     * 更新状态显示
     */
    updateStatus(text, type = 'normal') {
        this.statusText.textContent = text;
        
        // 移除所有状态类
        this.statusBar.classList.remove('status-success', 'status-error', 'status-warning');
        
        // 添加对应状态类
        if (type !== 'normal') {
            this.statusBar.classList.add(`status-${type}`);
        }
    }

    /**
     * 更新选中数量显示
     */
    updateSelectedCount(count) {
        this.selectedCount.textContent = count;
        
        // 显示或隐藏选择状态
        if (this.selectionStatus) {
            if (count > 0) {
                this.selectionStatus.style.display = 'flex';
            } else {
                this.selectionStatus.style.display = 'none';
            }
        }
    }

    /**
     * 更新按钮状态
     */
    updateButtonStates() {
        this.removeWatermarkBtn.disabled = this.selectedImages.size === 0;
    }

    /**
     * 发送消息到当前活动标签页
     */
    async sendMessageToActiveTab(message) {
        try {
            const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (activeTab) {
                const response = await chrome.tabs.sendMessage(activeTab.id, message);
                return response;
            } else {
                throw new Error('没有找到活动标签页');
            }
        } catch (error) {
            console.error('发送消息失败:', error);
            throw error;
        }
    }

    /**
     * 获取存储的API Key
     */
    async getStoredApiKey() {
        try {
            // 首先尝试从新的settings对象中获取
            const settingsResult = await chrome.storage.local.get(['settings']);
            if (settingsResult.settings && settingsResult.settings.apiKey) {
                return settingsResult.settings.apiKey;
            }
            
            // 如果没有，尝试从旧的apiKey字段获取（向后兼容）
            const apiKeyResult = await chrome.storage.local.get(['apiKey']);
            return apiKeyResult.apiKey || '';
        } catch (error) {
            console.error('获取API Key失败:', error);
            return '';
        }
    }

    /**
     * 保存处理结果
     */
    async saveResults() {
        try {
            await chrome.storage.local.set({
                processedResults: this.processedResults
            });
        } catch (error) {
            console.error('保存结果失败:', error);
        }
    }

    /**
     * 加载保存的结果
     */
    async loadSavedResults() {
        try {
            const result = await chrome.storage.local.get(['processedResults']);
            this.processedResults = result.processedResults || [];
            this.displayResults();
        } catch (error) {
            console.error('加载保存的结果失败:', error);
        }
    }
}

// 初始化弹窗
document.addEventListener('DOMContentLoaded', () => {
    new WatermarkRemoverPopup();
}); 