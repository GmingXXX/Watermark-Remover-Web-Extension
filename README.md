# 水印消失器 Chrome 扩展

## 项目简介

水印消失器是一款基于Chrome浏览器的扩展插件，旨在帮助用户自动识别并去除网页上的图片水印，提供简洁、高效的无水印图片下载体验。

## 核心功能

### 1. 智能图片选择
- 点击插件图标后，可进入图片选择模式
- 鼠标左键单击图片即可选中，选中的图片会显示绿色高亮边框
- 再次单击可取消选择
- 页面顶部显示已选图片数量状态栏

### 2. 一键去除水印
- 基于佐塘图片去水印API进行处理
- 支持批量处理多张图片
- 实时显示处理进度和状态

### 3. 结果预览与下载
- 弹窗内以缩略图形式展示处理结果
- 支持单张图片预览和下载
- 提供批量下载功能

### 4. 设置管理
- 支持自定义API Key配置
- 用户友好的设置界面

## 技术特性

- 基于Chrome Extension Manifest V3
- 使用Service Workers替代Background Pages
- 遵循最小权限原则
- 响应式设计，支持不同分辨率
- 完整的错误处理和日志记录

## 使用方法

1. 安装扩展后，点击浏览器工具栏中的插件图标
2. 首次使用需要在设置中配置API Key
3. 点击"选择图片"按钮进入选择模式
4. 在网页上点击需要去水印的图片（显示绿色边框）
5. 选择完成后点击"确认"返回插件弹窗
6. 点击"去除水印"开始处理
7. 处理完成后可预览和下载结果

## 目录结构

```
/
├── manifest.json          # 扩展清单文件
├── popup/                 # 弹窗界面
│   ├── popup.html
│   ├── popup.js
│   └── popup.css
├── content/               # 内容脚本
│   ├── content.js
│   └── content.css
├── background/            # Service Worker
│   └── background.js
├── settings/              # 设置页面
│   ├── settings.html
│   ├── settings.js
│   └── settings.css
├── assets/                # 静态资源
│   └── icons/
└── utils/                 # 工具函数
    └── api.js
```

## API 集成

项目使用佐塘图片去水印API，需要：
1. 获取API Key
2. 调用创建任务接口上传图片
3. 轮询获取处理结果

## 开发说明

- 本项目严格遵循Chrome Extension Manifest V3规范
- 所有用户交互均提供中文界面
- 代码包含详细的中文注释
- 实现了完整的错误处理机制

## 安装和使用

详细的安装和使用说明请参考：[安装使用指南.md](./安装使用指南.md)

### 快速开始

1. **准备图标文件**：在 `assets/icons/` 目录中添加必需的图标文件
2. **加载扩展**：在Chrome中启用开发者模式并加载扩展
3. **配置API Key**：在设置页面中配置佐塘API Key
4. **开始使用**：选择图片 → 去除水印 → 下载结果

## 技术架构

### 核心组件

- **Popup Interface** (`popup/`): 主用户界面，提供核心交互功能
- **Content Scripts** (`content/`): 页面注入脚本，处理图片选择交互
- **Service Worker** (`background/`): 后台服务，管理扩展生命周期
- **Settings Page** (`settings/`): 设置管理界面
- **API Utilities** (`utils/`): API调用封装和工具函数

### 技术特性

- ✅ Chrome Extension Manifest V3
- ✅ ES6+ 现代JavaScript
- ✅ CSS Grid/Flexbox 布局
- ✅ 响应式设计
- ✅ 完整的错误处理
- ✅ 中文本地化
- ✅ 详细的代码注释

## 开发要求

- Chrome/Edge 88+
- 佐塘API Key (付费服务)
- 开发者模式启用

## 许可证

本项目采用 MIT 许可证 - 详情请参阅 [LICENSE](LICENSE) 文件

## 版权声明

本项目由 Developed by Ming 规划设计，遵循开源协议。 