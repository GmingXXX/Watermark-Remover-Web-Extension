# 🧪 API修复验证指南

## 🔧 **修复内容总结**

我已经修复了去水印API调用的关键问题：

### ✅ **API端点修复**
- **旧端点**: `https://techsz.aoscdn.com/api/tasks/visual/watermark`
- **新端点**: `https://techsz.aoscdn.com/api/tasks/visual/external/watermark-remove`

### ✅ **参数名修复**
- **旧参数**: `image_url`
- **新参数**: `url`

### ✅ **响应格式修复**
- **旧格式**: `result.data.result.image_url`
- **新格式**: `result.data.file`

### ✅ **状态检查修复**
- **旧逻辑**: `status === 'completed'`
- **新逻辑**: `state === 1` (成功), `state < 0` (失败)

## 🧪 **测试步骤**

### 1. 重新加载扩展
```
chrome://extensions/ → 找到"水印消失器" → 点击"重新加载"按钮
```

### 2. 测试API Key验证
1. 点击扩展图标
2. 点击右上角⚙️设置按钮
3. 输入您的佐塘API Key
4. 点击"测试 API 连接"按钮
5. **期望结果**: 显示"API Key验证成功！API连接正常"

### 3. 测试完整流程
1. 打开包含图片的网页（如百度图片搜索）
2. 点击扩展图标
3. 点击"选择图片"按钮
4. 在页面上选择一张图片
5. 点击"确认选择"按钮
6. 点击扩展图标（应该显示绿色✓badge）
7. 点击"去除水印"按钮
8. **期望看到**: 
   - 进度条显示处理过程
   - 控制台显示详细的API调用日志
   - 最终显示"处理完成！成功处理 1 张图片"

## 📋 **预期控制台日志**

成功的API调用应该在控制台显示：

```
开始去水印处理，当前选择的图片: Set(1) {"https://example.com/image.jpg"}
准备处理的图片URLs: ["https://example.com/image.jpg"]
开始处理图片 1: https://example.com/image.jpg
开始创建去水印任务，图片URL: https://example.com/image.jpg
API响应状态: 200
创建任务响应: {status: 200, data: {task_id: "xxxxx"}}
任务ID: xxxxx
开始轮询任务结果，任务ID: xxxxx
轮询第1次，响应状态: 200
轮询第1次结果: {status: 200, data: {state: 0, ...}}
任务仍在处理中，继续等待...
轮询第2次，响应状态: 200
轮询第2次结果: {status: 200, data: {state: 1, file: "https://result.jpg"}}
任务处理成功，结果: https://result.jpg
图片 1 处理结果: {success: true, processedUrl: "https://result.jpg"}
图片 1 处理成功
```

## ❌ **错误排查**

### 如果API Key验证失败
- 检查API Key是否正确
- 确认API Key有效期和余额

### 如果创建任务失败
- 检查控制台错误信息
- 确认图片URL是否可访问
- 验证图片格式是否支持

### 如果轮询超时
- 可能是图片太大或网络较慢
- 检查佐塘服务状态

## 📞 **获取支持**

如果仍有问题，请提供：
1. 控制台完整日志截图
2. 使用的图片URL
3. API Key状态（不要提供实际密钥）
4. 错误截图

## 🎯 **关键改进**

1. **使用正确的API端点**
2. **遵循官方API文档规范**
3. **添加详细调试日志**
4. **改进错误处理和用户反馈**
5. **确保与佐塘API完全兼容** 