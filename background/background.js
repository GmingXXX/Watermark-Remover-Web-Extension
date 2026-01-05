/**
 * 水印消失器 - Service Worker
 * 负责扩展的生命周期管理和消息传递
 */

class WatermarkRemoverBackground {
    constructor() {
        this.setupEventListeners();
        console.log('水印消失器 Service Worker 已启动');
    }

    /**
     * 设置事件监听器
     */
    setupEventListeners() {
        // 扩展安装事件
        chrome.runtime.onInstalled.addListener((details) => {
            this.handleInstall(details);
        });

        // 扩展启动事件
        chrome.runtime.onStartup.addListener(() => {
            this.handleStartup();
        });

        // 消息传递处理
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            this.handleMessage(message, sender, sendResponse);
            return true; // 保持消息通道开放以支持异步响应
        });

        // 标签页更新事件
        chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
            this.handleTabUpdate(tabId, changeInfo, tab);
        });

        // 标签页激活事件
        chrome.tabs.onActivated.addListener((activeInfo) => {
            this.handleTabActivated(activeInfo);
        });

        // 扩展图标点击事件
        chrome.action.onClicked.addListener((tab) => {
            this.handleActionClick(tab);
        });
    }

    /**
     * 处理扩展安装事件
     */
    async handleInstall(details) {
        try {
            if (details.reason === 'install') {
                console.log('水印消失器首次安装');
                
                // 设置默认配置
                await this.initializeDefaultSettings();
                
                // 打开欢迎页面
                await this.openWelcomePage();
                
            } else if (details.reason === 'update') {
                console.log('水印消失器已更新到新版本');
                
                // 处理更新逻辑
                await this.handleUpdate(details);
            }
        } catch (error) {
            console.error('处理安装事件失败:', error);
        }
    }

    /**
     * 处理扩展启动事件
     */
    handleStartup() {
        console.log('水印消失器服务已启动');
        
        // 检查并清理过期数据
        this.cleanupExpiredData();
    }

    /**
     * 处理消息传递
     */
    async handleMessage(message, sender, sendResponse) {
        try {
            switch (message.type) {
                case 'GET_TAB_INFO':
                    const tabInfo = await this.getTabInfo(sender.tab.id);
                    sendResponse({ success: true, data: tabInfo });
                    break;

                case 'UPDATE_BADGE':
                    await this.updateBadge(message.count, sender.tab.id);
                    sendResponse({ success: true });
                    break;

                case 'DOWNLOAD_IMAGE':
                    const downloadResult = await this.downloadImage(message.imageUrl, message.filename);
                    sendResponse(downloadResult);
                    break;

                case 'PROCESS_IMAGES':
                    const processResult = await this.processImages(message.images, message.apiKey);
                    sendResponse(processResult);
                    break;

                case 'GET_SETTINGS':
                    const settings = await this.getSettings();
                    sendResponse({ success: true, data: settings });
                    break;

                case 'SAVE_SETTINGS':
                    const saveResult = await this.saveSettings(message.settings);
                    sendResponse(saveResult);
                    break;

                case 'OPEN_POPUP':
                    // 设置扩展图标badge提示用户
                    await chrome.action.setBadgeText({
                        text: '✓',
                        tabId: sender.tab.id
                    });
                    await chrome.action.setBadgeBackgroundColor({
                        color: '#4CAF50',
                        tabId: sender.tab.id
                    });
                    sendResponse({ success: true });
                    break;

                case 'CLEAR_BADGE':
                    await chrome.action.setBadgeText({
                        text: '',
                        tabId: sender.tab.id
                    });
                    sendResponse({ success: true });
                    break;

                default:
                    sendResponse({ success: false, error: 'Unknown message type' });
            }
        } catch (error) {
            console.error('处理消息失败:', error);
            sendResponse({ success: false, error: error.message });
        }
    }

    /**
     * 处理标签页更新事件
     */
    async handleTabUpdate(tabId, changeInfo, tab) {
        if (changeInfo.status === 'complete' && tab.url) {
            try {
                // 检查是否支持当前页面
                const isSupported = await this.isPageSupported(tab.url);
                
                if (isSupported) {
                    // 注入必要的脚本（如果需要）
                    await this.injectScriptsIfNeeded(tabId);
                } else {
                    // 禁用扩展图标
                    await this.disableActionForTab(tabId);
                }
            } catch (error) {
                console.error('处理标签页更新失败:', error);
            }
        }
    }

    /**
     * 处理标签页激活事件
     */
    async handleTabActivated(activeInfo) {
        try {
            const tab = await chrome.tabs.get(activeInfo.tabId);
            const isSupported = await this.isPageSupported(tab.url);
            
            if (isSupported) {
                await this.enableActionForTab(activeInfo.tabId);
            } else {
                await this.disableActionForTab(activeInfo.tabId);
            }
        } catch (error) {
            console.error('处理标签页激活失败:', error);
        }
    }

    /**
     * 处理扩展图标点击事件
     */
    async handleActionClick(tab) {
        try {
            // 检查是否已经打开了popup
            // 如果没有popup配置，这里可以实现其他行为
            console.log('扩展图标被点击:', tab.url);
        } catch (error) {
            console.error('处理图标点击失败:', error);
        }
    }

    /**
     * 初始化默认设置
     */
    async initializeDefaultSettings() {
        try {
            const defaultSettings = {
                apiKey: '',
                maxImageSize: 10, // MB
                downloadQuality: 'original',
                autoCleanResults: true,
                resultRetentionDays: 7,
                theme: 'auto',
                language: 'zh-CN'
            };

            await chrome.storage.local.set({
                settings: defaultSettings,
                processedResults: [],
                installDate: new Date().toISOString(),
                version: chrome.runtime.getManifest().version
            });

            console.log('默认设置已初始化');
        } catch (error) {
            console.error('初始化默认设置失败:', error);
        }
    }

    /**
     * 打开欢迎页面
     */
    async openWelcomePage() {
        try {
            await chrome.tabs.create({
                url: chrome.runtime.getURL('settings/settings.html?welcome=true')
            });
        } catch (error) {
            console.error('打开欢迎页面失败:', error);
        }
    }

    /**
     * 处理更新逻辑
     */
    async handleUpdate(details) {
        try {
            const currentVersion = chrome.runtime.getManifest().version;
            const previousVersion = details.previousVersion;

            console.log(`从版本 ${previousVersion} 更新到 ${currentVersion}`);

            // 更新版本信息
            await chrome.storage.local.set({
                version: currentVersion,
                updateDate: new Date().toISOString()
            });

            // 执行版本特定的迁移逻辑
            await this.performMigration(previousVersion, currentVersion);

        } catch (error) {
            console.error('处理更新失败:', error);
        }
    }

    /**
     * 执行数据迁移
     */
    async performMigration(fromVersion, toVersion) {
        try {
            // 这里可以添加版本间的数据迁移逻辑
            console.log(`执行从 ${fromVersion} 到 ${toVersion} 的数据迁移`);
            
            // 示例：清理旧版本的数据格式
            if (this.compareVersions(fromVersion, '1.0.0') < 0) {
                await this.migrateFromV1();
            }
        } catch (error) {
            console.error('数据迁移失败:', error);
        }
    }

    /**
     * 清理过期数据
     */
    async cleanupExpiredData() {
        try {
            const result = await chrome.storage.local.get(['processedResults', 'settings']);
            const settings = result.settings || {};
            const retentionDays = settings.resultRetentionDays || 7;
            
            if (result.processedResults && Array.isArray(result.processedResults)) {
                const cutoffDate = new Date();
                cutoffDate.setDate(cutoffDate.getDate() - retentionDays);
                
                const filteredResults = result.processedResults.filter(item => {
                    const itemDate = new Date(item.timestamp);
                    return itemDate > cutoffDate;
                });
                
                if (filteredResults.length !== result.processedResults.length) {
                    await chrome.storage.local.set({
                        processedResults: filteredResults
                    });
                    
                    console.log(`清理了 ${result.processedResults.length - filteredResults.length} 条过期记录`);
                }
            }
        } catch (error) {
            console.error('清理过期数据失败:', error);
        }
    }

    /**
     * 获取标签页信息
     */
    async getTabInfo(tabId) {
        try {
            const tab = await chrome.tabs.get(tabId);
            return {
                id: tab.id,
                url: tab.url,
                title: tab.title,
                favIconUrl: tab.favIconUrl
            };
        } catch (error) {
            console.error('获取标签页信息失败:', error);
            return null;
        }
    }

    /**
     * 更新扩展图标徽章
     */
    async updateBadge(count, tabId) {
        try {
            await chrome.action.setBadgeText({
                text: count > 0 ? count.toString() : '',
                tabId: tabId
            });
            
            await chrome.action.setBadgeBackgroundColor({
                color: count > 0 ? '#28a745' : '#6c757d'
            });
        } catch (error) {
            console.error('更新徽章失败:', error);
        }
    }

    /**
     * 检查页面是否支持
     */
    async isPageSupported(url) {
        if (!url) return false;
        
        // 支持的协议
        const supportedProtocols = ['http:', 'https:'];
        
        // 不支持的页面
        const unsupportedPages = [
            'chrome://',
            'chrome-extension://',
            'moz-extension://',
            'edge://',
            'about:',
            'file://'
        ];
        
        try {
            const parsedUrl = new URL(url);
            
            // 检查协议
            if (!supportedProtocols.includes(parsedUrl.protocol)) {
                return false;
            }
            
            // 检查是否是不支持的页面
            if (unsupportedPages.some(prefix => url.startsWith(prefix))) {
                return false;
            }
            
            return true;
        } catch (error) {
            return false;
        }
    }

    /**
     * 注入脚本（如果需要）
     */
    async injectScriptsIfNeeded(tabId) {
        try {
            // 检查content script是否已经注入
            const results = await chrome.tabs.sendMessage(tabId, { type: 'PING' }).catch(() => null);
            
            if (!results) {
                // 手动注入content script（作为备用方案）
                await chrome.scripting.executeScript({
                    target: { tabId: tabId },
                    files: ['content/content.js']
                });
                
                await chrome.scripting.insertCSS({
                    target: { tabId: tabId },
                    files: ['content/content.css']
                });
            }
        } catch (error) {
            console.error('注入脚本失败:', error);
        }
    }

    /**
     * 启用标签页的扩展功能
     */
    async enableActionForTab(tabId) {
        try {
            await chrome.action.enable(tabId);
            await chrome.action.setIcon({
                tabId: tabId,
                path: {
                    16: 'assets/icons/icon16.png',
                    32: 'assets/icons/icon32.png',
                    48: 'assets/icons/icon48.png',
                    128: 'assets/icons/icon128.png'
                }
            });
        } catch (error) {
            console.error('启用标签页扩展功能失败:', error);
        }
    }

    /**
     * 禁用标签页的扩展功能
     */
    async disableActionForTab(tabId) {
        try {
            await chrome.action.disable(tabId);
            // 可以设置灰色图标表示不可用
        } catch (error) {
            console.error('禁用标签页扩展功能失败:', error);
        }
    }

    /**
     * 获取设置
     */
    async getSettings() {
        try {
            const result = await chrome.storage.local.get(['settings']);
            return result.settings || {};
        } catch (error) {
            console.error('获取设置失败:', error);
            return {};
        }
    }

    /**
     * 保存设置
     */
    async saveSettings(settings) {
        try {
            await chrome.storage.local.set({ settings: settings });
            return { success: true };
        } catch (error) {
            console.error('保存设置失败:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * 比较版本号
     */
    compareVersions(version1, version2) {
        const v1Parts = version1.split('.').map(Number);
        const v2Parts = version2.split('.').map(Number);
        
        for (let i = 0; i < Math.max(v1Parts.length, v2Parts.length); i++) {
            const v1Part = v1Parts[i] || 0;
            const v2Part = v2Parts[i] || 0;
            
            if (v1Part < v2Part) return -1;
            if (v1Part > v2Part) return 1;
        }
        
        return 0;
    }

    /**
     * V1版本迁移示例
     */
    async migrateFromV1() {
        try {
            console.log('执行V1版本数据迁移');
            // 具体的迁移逻辑
        } catch (error) {
            console.error('V1迁移失败:', error);
        }
    }
}

// 初始化Service Worker
new WatermarkRemoverBackground(); 