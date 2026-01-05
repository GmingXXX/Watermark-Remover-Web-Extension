/**
 * 水印消失器 - 设置页面逻辑
 * 负责设置的保存、加载、验证和API测试
 */

class SettingsManager {
    constructor() {
        // 默认设置
        this.defaultSettings = {
            apiKey: '',
            maxImageSize: 10,
            downloadQuality: 'original',
            autoCleanResults: true,
            resultRetentionDays: 7,
            theme: 'auto',
            language: 'zh-CN'
        };

        // 当前设置
        this.currentSettings = { ...this.defaultSettings };

        // 绑定DOM元素
        this.bindElements();

        // 绑定事件监听器
        this.bindEvents();

        // 初始化界面
        this.initializeUI();
    }

    /**
     * 绑定DOM元素引用
     */
    bindElements() {
        // 表单元素
        this.apiKeyInput = document.getElementById('apiKey');
        this.maxImageSizeInput = document.getElementById('maxImageSize');
        this.downloadQualitySelect = document.getElementById('downloadQuality');
        this.autoCleanResultsCheckbox = document.getElementById('autoCleanResults');
        this.resultRetentionDaysInput = document.getElementById('resultRetentionDays');
        this.themeSelect = document.getElementById('theme');
        this.languageSelect = document.getElementById('language');

        // 按钮元素
        this.saveBtn = document.getElementById('saveBtn');
        this.toggleApiKeyBtn = document.getElementById('toggleApiKey');
        this.testApiBtn = document.getElementById('testApiBtn');
        this.clearDataBtn = document.getElementById('clearDataBtn');

        // 显示元素
        this.welcomeMessage = document.getElementById('welcomeMessage');
        this.apiTestResult = document.getElementById('apiTestResult');
        this.processedCount = document.getElementById('processedCount');
        this.storageUsage = document.getElementById('storageUsage');
        this.updateDate = document.getElementById('updateDate');

        // 弹窗元素
        this.statusToast = document.getElementById('statusToast');
        this.confirmDialog = document.getElementById('confirmDialog');
        this.confirmTitle = document.getElementById('confirmTitle');
        this.confirmMessage = document.getElementById('confirmMessage');
        this.confirmOk = document.getElementById('confirmOk');
        this.confirmCancel = document.getElementById('confirmCancel');
    }

    /**
     * 绑定事件监听器
     */
    bindEvents() {
        // 保存按钮
        this.saveBtn.addEventListener('click', () => this.saveSettings());

        // API Key 显示/隐藏切换
        this.toggleApiKeyBtn.addEventListener('click', () => this.toggleApiKeyVisibility());

        // API 测试
        this.testApiBtn.addEventListener('click', () => this.testApiConnection());

        // 清空数据
        this.clearDataBtn.addEventListener('click', () => this.showClearDataConfirm());

        // 确认对话框
        this.confirmOk.addEventListener('click', () => this.handleConfirmOk());
        this.confirmCancel.addEventListener('click', () => this.hideConfirmDialog());

        // 模态框背景点击关闭
        this.confirmDialog.addEventListener('click', (e) => {
            if (e.target === this.confirmDialog || e.target.classList.contains('modal-backdrop')) {
                this.hideConfirmDialog();
            }
        });

        // 表单输入变化监听
        this.setupFormChangeListeners();

        // 键盘快捷键
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey && e.key === 's') {
                e.preventDefault();
                this.saveSettings();
            }
        });
    }

    /**
     * 设置表单变化监听器
     */
    setupFormChangeListeners() {
        const formElements = [
            this.apiKeyInput,
            this.maxImageSizeInput,
            this.downloadQualitySelect,
            this.autoCleanResultsCheckbox,
            this.resultRetentionDaysInput,
            this.themeSelect,
            this.languageSelect
        ];

        formElements.forEach(element => {
            if (element) {
                element.addEventListener('input', () => this.markAsChanged());
                element.addEventListener('change', () => this.markAsChanged());
            }
        });
    }

    /**
     * 初始化界面
     */
    async initializeUI() {
        try {
            // 显示加载状态
            this.showLoading();

            // 检查是否是首次安装
            await this.checkWelcomeMessage();

            // 加载设置
            await this.loadSettings();

            // 更新统计信息
            await this.updateStatistics();

            // 设置更新日期
            this.setUpdateDate();

            // 隐藏加载状态
            this.hideLoading();

            console.log('设置页面初始化完成');
        } catch (error) {
            console.error('初始化界面失败:', error);
            this.showToast('初始化失败，请刷新页面重试', 'error');
        }
    }

    /**
     * 检查是否显示欢迎消息
     */
    async checkWelcomeMessage() {
        const urlParams = new URLSearchParams(window.location.search);
        const isWelcome = urlParams.get('welcome') === 'true';

        if (isWelcome) {
            this.welcomeMessage.classList.remove('hidden');
        }
    }

    /**
     * 加载设置
     */
    async loadSettings() {
        try {
            const result = await chrome.storage.local.get(['settings']);
            const savedSettings = result.settings || {};

            // 合并默认设置和保存的设置
            this.currentSettings = { ...this.defaultSettings, ...savedSettings };

            // 更新表单
            this.updateFormFromSettings();

            console.log('设置已加载:', this.currentSettings);
        } catch (error) {
            console.error('加载设置失败:', error);
            this.showToast('加载设置失败', 'error');
        }
    }

    /**
     * 从设置更新表单
     */
    updateFormFromSettings() {
        this.apiKeyInput.value = this.currentSettings.apiKey || '';
        this.maxImageSizeInput.value = this.currentSettings.maxImageSize || 10;
        this.downloadQualitySelect.value = this.currentSettings.downloadQuality || 'original';
        this.autoCleanResultsCheckbox.checked = this.currentSettings.autoCleanResults !== false;
        this.resultRetentionDaysInput.value = this.currentSettings.resultRetentionDays || 7;
        this.themeSelect.value = this.currentSettings.theme || 'auto';
        this.languageSelect.value = this.currentSettings.language || 'zh-CN';
    }

    /**
     * 从表单获取设置
     */
    getSettingsFromForm() {
        return {
            apiKey: this.apiKeyInput.value.trim(),
            maxImageSize: parseInt(this.maxImageSizeInput.value) || 10,
            downloadQuality: this.downloadQualitySelect.value,
            autoCleanResults: this.autoCleanResultsCheckbox.checked,
            resultRetentionDays: parseInt(this.resultRetentionDaysInput.value) || 7,
            theme: this.themeSelect.value,
            language: this.languageSelect.value
        };
    }

    /**
     * 保存设置
     */
    async saveSettings() {
        try {
            // 显示保存状态
            this.saveBtn.disabled = true;
            this.saveBtn.innerHTML = '<span class="btn-icon">⏳</span>保存中...';

            // 验证设置
            const formSettings = this.getSettingsFromForm();
            const validationResult = this.validateSettings(formSettings);

            if (!validationResult.valid) {
                this.showToast(validationResult.message, 'error');
                return;
            }

            // 保存到存储
            await chrome.storage.local.set({ settings: formSettings });
            this.currentSettings = { ...formSettings };

            // 应用主题
            this.applyTheme(formSettings.theme);

            // 显示成功消息
            this.showToast('设置保存成功', 'success');
            this.markAsSaved();

            console.log('设置已保存:', formSettings);
        } catch (error) {
            console.error('保存设置失败:', error);
            this.showToast('保存设置失败，请重试', 'error');
        } finally {
            // 恢复按钮状态
            this.saveBtn.disabled = false;
            this.saveBtn.innerHTML = '<span class="btn-icon">💾</span>保存设置';
        }
    }

    /**
     * 验证设置
     */
    validateSettings(settings) {
        // API Key验证
        if (!settings.apiKey) {
            return {
                valid: false,
                message: '请输入API Key'
            };
        }

        // 最大图片大小验证
        if (settings.maxImageSize < 1 || settings.maxImageSize > 50) {
            return {
                valid: false,
                message: '最大图片大小必须在1-50MB之间'
            };
        }

        // 保留天数验证
        if (settings.resultRetentionDays < 1 || settings.resultRetentionDays > 365) {
            return {
                valid: false,
                message: '结果保留天数必须在1-365天之间'
            };
        }

        return { valid: true };
    }

    /**
     * 切换API Key显示/隐藏
     */
    toggleApiKeyVisibility() {
        const isPassword = this.apiKeyInput.type === 'password';
        this.apiKeyInput.type = isPassword ? 'text' : 'password';
        this.toggleApiKeyBtn.textContent = isPassword ? '🙈' : '👁️';
        this.toggleApiKeyBtn.title = isPassword ? '隐藏API Key' : '显示API Key';
    }

    /**
     * 测试API连接
     */
    async testApiConnection() {
        try {
            const apiKey = this.apiKeyInput.value.trim();

            if (!apiKey) {
                this.showApiTestResult('请先输入API Key', 'error');
                return;
            }

            // 显示测试状态
            this.testApiBtn.disabled = true;
            this.testApiBtn.innerHTML = '<span class="btn-icon">⏳</span>测试中...';
            this.showApiTestResult('正在测试API连接...', 'loading');

                    // 验证API Key的有效性
        const response = await fetch('https://techsz.aoscdn.com/api/tasks/visual/external/watermark-remove', {
                method: 'POST',
                headers: {
                    'X-API-KEY': apiKey
                },
                body: (() => {
                    const formData = new FormData();
                    formData.append('sync', '0');
                    // 故意发送不完整的请求来检查API Key认证
                    return formData;
                })()
            });

            const responseText = await response.text();
            
            if (response.status === 401 || response.status === 403) {
                // API Key无效
                this.showApiTestResult('API Key无效，请检查您的密钥', 'error');
            } else if (response.status === 400) {
                // API Key有效，但请求参数不完整（这是预期的）
                try {
                    const errorData = JSON.parse(responseText);
                    if (errorData.message && (errorData.message.includes('url') || errorData.message.includes('image') || errorData.message.includes('does not exist'))) {
                        this.showApiTestResult('API Key验证成功！API连接正常', 'success');
                    } else {
                        this.showApiTestResult('API Key验证成功！', 'success');
                    }
                } catch (parseError) {
                    // JSON解析失败，但400状态码通常表示API Key有效
                    this.showApiTestResult('API Key验证成功！', 'success');
                }
            } else if (response.ok) {
                this.showApiTestResult('API连接测试成功！', 'success');
            } else {
                this.showApiTestResult(`API连接失败 (${response.status}): ${responseText}`, 'error');
            }
        } catch (error) {
            console.error('API测试失败:', error);
            this.showApiTestResult(`连接错误: ${error.message}`, 'error');
        } finally {
            // 恢复按钮状态
            this.testApiBtn.disabled = false;
            this.testApiBtn.innerHTML = '<span class="btn-icon">🧪</span>测试 API 连接';
        }
    }

    /**
     * 显示API测试结果
     */
    showApiTestResult(message, type) {
        this.apiTestResult.textContent = message;
        this.apiTestResult.className = `test-result ${type}`;
        this.apiTestResult.classList.remove('hidden');

        // 自动隐藏成功/错误/警告消息
        if (type === 'success' || type === 'error' || type === 'warning') {
            setTimeout(() => {
                this.apiTestResult.classList.add('hidden');
            }, 5000);
        }
    }

    /**
     * 显示清空数据确认对话框
     */
    showClearDataConfirm() {
        this.confirmTitle.textContent = '清空所有数据';
        this.confirmMessage.textContent = '此操作将删除所有处理结果和设置，且无法恢复。您确定要继续吗？';
        this.confirmOk.textContent = '确认清空';
        this.confirmOk.className = 'btn btn-danger';
        this.confirmOk.onclick = () => this.clearAllData();
        this.showConfirmDialog();
    }

    /**
     * 清空所有数据
     */
    async clearAllData() {
        try {
            // 清空存储的所有数据
            await chrome.storage.local.clear();

            // 重置为默认设置
            this.currentSettings = { ...this.defaultSettings };
            this.updateFormFromSettings();

            // 更新统计信息
            await this.updateStatistics();

            this.showToast('所有数据已清空', 'success');
            this.hideConfirmDialog();
        } catch (error) {
            console.error('清空数据失败:', error);
            this.showToast('清空数据失败，请重试', 'error');
        }
    }

    /**
     * 更新统计信息
     */
    async updateStatistics() {
        try {
            // 获取处理结果数量
            const result = await chrome.storage.local.get(['processedResults']);
            const processedResults = result.processedResults || [];
            this.processedCount.textContent = processedResults.length;

            // 计算存储使用量
            const storageSize = await this.calculateStorageSize();
            this.storageUsage.textContent = this.formatStorageSize(storageSize);
        } catch (error) {
            console.error('更新统计信息失败:', error);
            this.processedCount.textContent = '获取失败';
            this.storageUsage.textContent = '获取失败';
        }
    }

    /**
     * 计算存储使用量
     */
    async calculateStorageSize() {
        try {
            const allData = await chrome.storage.local.get(null);
            const dataString = JSON.stringify(allData);
            return new Blob([dataString]).size;
        } catch (error) {
            console.error('计算存储大小失败:', error);
            return 0;
        }
    }

    /**
     * 格式化存储大小
     */
    formatStorageSize(bytes) {
        if (bytes === 0) return '0 B';
        
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    /**
     * 设置更新日期
     */
    setUpdateDate() {
        const now = new Date();
        const dateString = now.toLocaleDateString('zh-CN', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        });
        this.updateDate.textContent = dateString;
    }

    /**
     * 应用主题
     */
    applyTheme(theme) {
        const body = document.body;
        body.classList.remove('theme-light', 'theme-dark');

        if (theme === 'light') {
            body.classList.add('theme-light');
        } else if (theme === 'dark') {
            body.classList.add('theme-dark');
        }
        // 'auto' 主题不添加类，使用CSS媒体查询
    }

    /**
     * 标记为已更改
     */
    markAsChanged() {
        this.saveBtn.classList.add('btn-warning');
        this.saveBtn.innerHTML = '<span class="btn-icon">⚠️</span>有未保存的更改';
    }

    /**
     * 标记为已保存
     */
    markAsSaved() {
        this.saveBtn.classList.remove('btn-warning');
        this.saveBtn.innerHTML = '<span class="btn-icon">💾</span>保存设置';
    }

    /**
     * 显示Toast提示
     */
    showToast(message, type = 'success') {
        const iconMap = {
            success: '✅',
            error: '❌',
            warning: '⚠️',
            info: 'ℹ️'
        };

        this.statusToast.className = `toast ${type}`;
        this.statusToast.querySelector('.toast-icon').textContent = iconMap[type] || iconMap.info;
        this.statusToast.querySelector('.toast-message').textContent = message;

        // 显示Toast
        this.statusToast.classList.remove('hidden');
        setTimeout(() => {
            this.statusToast.classList.add('show');
        }, 100);

        // 自动隐藏
        setTimeout(() => {
            this.hideToast();
        }, 3000);
    }

    /**
     * 隐藏Toast提示
     */
    hideToast() {
        this.statusToast.classList.remove('show');
        setTimeout(() => {
            this.statusToast.classList.add('hidden');
        }, 300);
    }

    /**
     * 显示确认对话框
     */
    showConfirmDialog() {
        this.confirmDialog.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
    }

    /**
     * 隐藏确认对话框
     */
    hideConfirmDialog() {
        this.confirmDialog.classList.add('hidden');
        document.body.style.overflow = '';
    }

    /**
     * 处理确认对话框确认按钮
     */
    handleConfirmOk() {
        // 由具体的确认操作设置onclick处理
    }

    /**
     * 显示加载状态
     */
    showLoading() {
        document.body.classList.add('loading');
    }

    /**
     * 隐藏加载状态
     */
    hideLoading() {
        document.body.classList.remove('loading');
    }
}

// 页面加载完成后初始化设置管理器
document.addEventListener('DOMContentLoaded', () => {
    new SettingsManager();
}); 