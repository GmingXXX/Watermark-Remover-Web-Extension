/**
 * 水印消失器 - Content Script
 * 负责在网页中处理图片选择交互
 */

class ImageSelector {
    constructor() {
        // 选择状态
        this.isSelecting = false;
        this.selectedImages = new Set();
        this.hoveredImage = null;
        
        // UI元素
        this.statusBar = null;
        this.overlay = null;
        
        // 绑定事件处理器
        this.handleImageClick = this.handleImageClick.bind(this);
        this.handleImageHover = this.handleImageHover.bind(this);
        this.handleImageLeave = this.handleImageLeave.bind(this);
        this.handleKeyPress = this.handleKeyPress.bind(this);
        
        // 监听来自popup的消息
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            this.handleMessage(message, sendResponse);
        });
        
        console.log('水印消失器 Content Script 已加载，URL:', window.location.href);
        
        // 向背景脚本注册当前页面
        this.registerPage();
    }

    /**
     * 处理来自popup的消息
     */
    handleMessage(message, sendResponse) {
        switch (message.type) {
            case 'START_SELECTION':
                this.startSelection();
                sendResponse({ success: true });
                break;
                
            case 'CANCEL_SELECTION':
                this.cancelSelection();
                sendResponse({ success: true });
                break;
                
            case 'GET_SELECTED_IMAGES':
                sendResponse({ 
                    success: true, 
                    selectedImages: Array.from(this.selectedImages) 
                });
                break;
                
            case 'GET_CURRENT_SELECTION':
                sendResponse({
                    success: true,
                    selectedImages: Array.from(this.selectedImages),
                    isSelecting: this.isSelecting
                });
                break;
                
            case 'CLEAR_SELECTION':
                this.clearSelection();
                sendResponse({ success: true });
                break;
                
            default:
                sendResponse({ success: false, error: 'Unknown message type' });
        }
        return true; // 保持消息通道打开
    }

    /**
     * 开始图片选择模式
     */
    startSelection() {
        if (this.isSelecting) return;
        
        this.isSelecting = true;
        this.selectedImages.clear();
        
        // 创建状态栏
        this.createStatusBar();
        
        // 绑定事件监听器
        this.addEventListeners();
        
        // 高亮所有可选择的图片
        this.highlightSelectableImages();
        
        // 更新状态
        this.updateStatus();
        
        console.log('开始图片选择模式');
    }

    /**
     * 取消图片选择模式
     */
    cancelSelection() {
        if (!this.isSelecting) return;
        
        this.isSelecting = false;
        
        // 移除事件监听器
        this.removeEventListeners();
        
        // 清除所有高亮
        this.clearAllHighlights();
        
        // 移除UI元素
        this.removeStatusBar();
        this.removeOverlay();
        
        // 清空选择
        this.selectedImages.clear();
        
        // 通知popup选择已取消
        this.sendMessageToPopup({
            type: 'SELECTION_CANCELLED'
        });
        
        console.log('取消图片选择模式');
    }

    /**
     * 完成图片选择
     */
    completeSelection() {
        if (!this.isSelecting) return;
        
        this.isSelecting = false;
        
        // 移除事件监听器
        this.removeEventListeners();
        
        // 移除UI元素
        this.removeStatusBar();
        this.removeOverlay();
        
        // 保持图片高亮但修改样式为"已确认"状态
        this.markImagesAsConfirmed();
        
        // 通知popup选择完成
        this.sendMessageToPopup({
            type: 'SELECTION_COMPLETED',
            selectedImages: Array.from(this.selectedImages)
        });
        
        // 设置badge提示用户
        if (this.selectedImages.size > 0) {
            chrome.runtime.sendMessage({
                type: 'OPEN_POPUP'
            });
        }
        
        console.log('完成图片选择，共选择:', this.selectedImages.size, '张图片');
    }
    
    /**
     * 标记图片为已确认状态
     */
    markImagesAsConfirmed() {
        const images = document.querySelectorAll('.wmr-image-selected');
        images.forEach(img => {
            img.classList.remove('wmr-image-selected');
            img.classList.add('wmr-image-confirmed');
        });
    }
    
    /**
     * 清除选择状态
     */
    clearSelection() {
        this.selectedImages.clear();
        this.isSelecting = false;
        
        // 清除所有高亮
        this.clearAllHighlights();
        
        // 清除确认状态
        const confirmedImages = document.querySelectorAll('.wmr-image-confirmed');
        confirmedImages.forEach(img => {
            img.classList.remove('wmr-image-confirmed');
        });
        
        console.log('已清除所有选择状态');
    }

    /**
     * 创建状态栏
     */
    createStatusBar() {
        if (this.statusBar) return;
        
        this.statusBar = document.createElement('div');
        this.statusBar.id = 'watermark-remover-status-bar';
        
        // 强制设置样式确保显示
        this.statusBar.style.cssText = `
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            right: 0 !important;
            z-index: 999999 !important;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%) !important;
            color: white !important;
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
            font-size: 14px !important;
            box-shadow: 0 2px 10px rgba(0, 0, 0, 0.2) !important;
            display: block !important;
            height: auto !important;
            width: 100% !important;
        `;
        
        this.statusBar.innerHTML = `
            <div class="wmr-status-content" style="display: flex; justify-content: space-between; align-items: center; padding: 12px 20px; max-width: 1200px; margin: 0 auto;">
                <div class="wmr-status-left" style="display: flex; align-items: center; gap: 12px;">
                    <span class="wmr-icon">🎯</span>
                    <span class="wmr-title" style="font-weight: 600;">水印消失器</span>
                    <span class="wmr-count" style="background: rgba(255,255,255,0.2); padding: 4px 8px; border-radius: 12px; font-size: 12px;">已选择: <span id="wmr-count-number">0</span> 张图片</span>
                </div>
                <div class="wmr-status-right" style="display: flex; gap: 8px;">
                    <button id="wmr-confirm-btn" class="wmr-btn wmr-btn-primary" style="background: #4caf50; color: white; border: none; padding: 8px 16px; border-radius: 6px; cursor: pointer; font-size: 12px;">
                        ✓ 确认选择
                    </button>
                    <button id="wmr-cancel-btn" class="wmr-btn wmr-btn-secondary" style="background: rgba(255,255,255,0.2); color: white; border: none; padding: 8px 16px; border-radius: 6px; cursor: pointer; font-size: 12px;">
                        ✕ 取消
                    </button>
                </div>
            </div>
        `;
        
        // 绑定按钮事件
        this.statusBar.querySelector('#wmr-confirm-btn').addEventListener('click', () => {
            this.completeSelection();
        });
        
        this.statusBar.querySelector('#wmr-cancel-btn').addEventListener('click', () => {
            this.cancelSelection();
        });
        
        document.body.appendChild(this.statusBar);
    }

    /**
     * 移除状态栏
     */
    removeStatusBar() {
        if (this.statusBar) {
            this.statusBar.remove();
            this.statusBar = null;
        }
    }

    /**
     * 创建遮罩层
     */
    createOverlay() {
        if (this.overlay) return;
        
        this.overlay = document.createElement('div');
        this.overlay.id = 'watermark-remover-overlay';
        this.overlay.innerHTML = `
            <div class="wmr-overlay-content">
                <div class="wmr-help-text">
                    <div class="wmr-help-title">🖼️ 选择需要去水印的图片</div>
                    <div class="wmr-help-desc">
                        • 点击图片进行选择/取消选择<br>
                        • 选中的图片会显示绿色边框<br>
                        • 按 ESC 键可取消选择模式
                    </div>
                </div>
            </div>
        `;
        
        document.body.appendChild(this.overlay);
        
        // 3秒后自动隐藏帮助文本
        setTimeout(() => {
            if (this.overlay) {
                const helpText = this.overlay.querySelector('.wmr-help-text');
                if (helpText) {
                    helpText.style.opacity = '0';
                    setTimeout(() => {
                        if (helpText.parentNode) {
                            helpText.remove();
                        }
                    }, 500);
                }
            }
        }, 3000);
    }

    /**
     * 移除遮罩层
     */
    removeOverlay() {
        if (this.overlay) {
            this.overlay.remove();
            this.overlay = null;
        }
    }

    /**
     * 添加事件监听器
     */
    addEventListeners() {
        document.addEventListener('click', this.handleImageClick, true);
        document.addEventListener('mouseover', this.handleImageHover, true);
        document.addEventListener('mouseout', this.handleImageLeave, true);
        document.addEventListener('keydown', this.handleKeyPress, true);
    }

    /**
     * 移除事件监听器
     */
    removeEventListeners() {
        document.removeEventListener('click', this.handleImageClick, true);
        document.removeEventListener('mouseover', this.handleImageHover, true);
        document.removeEventListener('mouseout', this.handleImageLeave, true);
        document.removeEventListener('keydown', this.handleKeyPress, true);
    }

    /**
     * 处理图片点击事件
     */
    handleImageClick(event) {
        if (!this.isSelecting) return;
        
        const img = this.findImageElement(event.target);
        if (!img) return;
        
        event.preventDefault();
        event.stopPropagation();
        
        const imageUrl = this.getImageUrl(img);
        if (!imageUrl || !this.isValidImageUrl(imageUrl)) return;
        
        // 切换选择状态
        if (this.selectedImages.has(imageUrl)) {
            this.selectedImages.delete(imageUrl);
            this.removeImageHighlight(img, 'selected');
        } else {
            this.selectedImages.add(imageUrl);
            this.addImageHighlight(img, 'selected');
        }
        
        // 更新状态显示
        this.updateStatus();
        
        // 通知popup更新选择状态
        this.sendMessageToPopup({
            type: 'SELECTION_UPDATED',
            selectedImages: Array.from(this.selectedImages)
        });
    }

    /**
     * 处理鼠标悬停事件
     */
    handleImageHover(event) {
        if (!this.isSelecting) return;
        
        const img = this.findImageElement(event.target);
        if (!img) return;
        
        const imageUrl = this.getImageUrl(img);
        if (!imageUrl || !this.isValidImageUrl(imageUrl)) return;
        
        if (this.hoveredImage !== img) {
            // 移除之前的悬停高亮
            if (this.hoveredImage) {
                this.removeImageHighlight(this.hoveredImage, 'hover');
            }
            
            // 添加新的悬停高亮
            if (!this.selectedImages.has(imageUrl)) {
                this.addImageHighlight(img, 'hover');
            }
            
            this.hoveredImage = img;
        }
    }

    /**
     * 处理鼠标离开事件
     */
    handleImageLeave(event) {
        if (!this.isSelecting) return;
        
        const img = this.findImageElement(event.target);
        if (!img || img !== this.hoveredImage) return;
        
        const imageUrl = this.getImageUrl(img);
        if (!imageUrl || this.selectedImages.has(imageUrl)) return;
        
        this.removeImageHighlight(img, 'hover');
        this.hoveredImage = null;
    }

    /**
     * 处理键盘事件
     */
    handleKeyPress(event) {
        if (!this.isSelecting) return;
        
        if (event.key === 'Escape') {
            event.preventDefault();
            this.cancelSelection();
        } else if (event.key === 'Enter') {
            event.preventDefault();
            this.completeSelection();
        }
    }

    /**
     * 查找图片元素
     */
    findImageElement(element) {
        // 直接是图片元素
        if (element.tagName === 'IMG') {
            return element;
        }
        
        // 查找父级中的图片元素
        let parent = element.parentElement;
        while (parent && parent !== document.body) {
            if (parent.tagName === 'IMG') {
                return parent;
            }
            
            // 检查是否包含背景图片
            const bgImage = window.getComputedStyle(parent).backgroundImage;
            if (bgImage && bgImage !== 'none' && bgImage.includes('url(')) {
                return parent;
            }
            
            parent = parent.parentElement;
        }
        
        return null;
    }

    /**
     * 获取图片URL
     */
    getImageUrl(element) {
        if (element.tagName === 'IMG') {
            return element.src || element.dataset.src || element.dataset.original;
        }
        
        // 处理背景图片
        const bgImage = window.getComputedStyle(element).backgroundImage;
        if (bgImage && bgImage !== 'none') {
            const urlMatch = bgImage.match(/url\(['"]?(.*?)['"]?\)/);
            if (urlMatch) {
                return urlMatch[1];
            }
        }
        
        return null;
    }

    /**
     * 验证图片URL是否有效
     */
    isValidImageUrl(url) {
        try {
            const parsedUrl = new URL(url, window.location.href);
            
            // 检查协议
            if (!['http:', 'https:', 'data:'].includes(parsedUrl.protocol)) {
                return false;
            }
            
            // 检查是否是图片文件
            const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.svg'];
            const pathname = parsedUrl.pathname.toLowerCase();
            const hasImageExtension = imageExtensions.some(ext => pathname.includes(ext));
            
            // 允许没有明确扩展名的URL（很多网站使用动态URL）
            return hasImageExtension || url.includes('data:image/') || pathname.includes('image') || url.includes('img');
            
        } catch (error) {
            return false;
        }
    }

    /**
     * 高亮所有可选择的图片
     */
    highlightSelectableImages() {
        const images = this.getAllSelectableImages();
        images.forEach(img => {
            this.addImageHighlight(img, 'selectable');
        });
    }

    /**
     * 获取所有可选择的图片
     */
    getAllSelectableImages() {
        const images = [];
        
        // 获取所有IMG元素
        const imgElements = document.querySelectorAll('img');
        imgElements.forEach(img => {
            const url = this.getImageUrl(img);
            if (url && this.isValidImageUrl(url)) {
                images.push(img);
            }
        });
        
        // 获取具有背景图片的元素
        const allElements = document.querySelectorAll('*');
        allElements.forEach(element => {
            if (element.tagName !== 'IMG') {
                const bgImage = window.getComputedStyle(element).backgroundImage;
                if (bgImage && bgImage !== 'none' && bgImage.includes('url(')) {
                    const url = this.getImageUrl(element);
                    if (url && this.isValidImageUrl(url)) {
                        images.push(element);
                    }
                }
            }
        });
        
        return images;
    }

    /**
     * 添加图片高亮
     */
    addImageHighlight(element, type = 'hover') {
        element.classList.add(`wmr-image-${type}`);
        element.setAttribute(`data-wmr-${type}`, 'true');
    }

    /**
     * 移除图片高亮
     */
    removeImageHighlight(element, type = 'hover') {
        element.classList.remove(`wmr-image-${type}`);
        element.removeAttribute(`data-wmr-${type}`);
    }

    /**
     * 清除所有高亮
     */
    clearAllHighlights() {
        const highlightedElements = document.querySelectorAll('[data-wmr-hover], [data-wmr-selected], [data-wmr-selectable]');
        highlightedElements.forEach(element => {
            element.classList.remove('wmr-image-hover', 'wmr-image-selected', 'wmr-image-selectable');
            element.removeAttribute('data-wmr-hover');
            element.removeAttribute('data-wmr-selected');
            element.removeAttribute('data-wmr-selectable');
        });
    }

    /**
     * 更新状态显示
     */
    updateStatus() {
        if (this.statusBar) {
            const countElement = this.statusBar.querySelector('#wmr-count-number');
            if (countElement) {
                countElement.textContent = this.selectedImages.size;
            }
        }
    }

    /**
     * 注册当前页面
     */
    async registerPage() {
        try {
            await chrome.runtime.sendMessage({
                type: 'PAGE_REGISTERED',
                url: window.location.href,
                title: document.title
            });
        } catch (error) {
            console.log('注册页面失败:', error);
        }
    }

    /**
     * 发送消息给popup
     */
    async sendMessageToPopup(message) {
        try {
            await chrome.runtime.sendMessage(message);
        } catch (error) {
            console.error('发送消息给popup失败:', error);
        }
    }
}

// 初始化图片选择器
const imageSelector = new ImageSelector();

// 将实例暴露到全局作用域以便调试
window.imageSelector = imageSelector; 