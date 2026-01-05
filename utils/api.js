/**
 * 水印消失器 - API工具类
 * 封装对佐塘图片去水印API的调用
 */

class WatermarkAPI {
    constructor(apiKey) {
        this.apiKey = apiKey;
        this.baseUrl = 'https://techsz.aoscdn.com/api/tasks/visual/external/watermark-remove';
        this.maxRetries = 30; // 最大轮询次数
        this.retryInterval = 1000; // 轮询间隔（毫秒）
    }

    /**
     * 设置API Key
     */
    setApiKey(apiKey) {
        this.apiKey = apiKey;
    }

    /**
     * 验证API Key是否有效
     */
    async validateApiKey() {
        if (!this.apiKey) {
            throw new Error('API Key未设置');
        }

        try {
            // 发送不完整请求来验证API Key
            const response = await fetch(this.baseUrl, {
                method: 'POST',
                headers: {
                    'X-API-KEY': this.apiKey
                },
                body: (() => {
                    const formData = new FormData();
                    formData.append('sync', '0');
                    // 故意不添加url参数来测试API Key
                    return formData;
                })()
            });

            // 根据响应状态判断API Key是否有效
            if (response.status === 401 || response.status === 403) {
                return false; // API Key无效
            } else if (response.status === 400) {
                // API Key有效，但参数不完整（预期结果）
                return true;
            } else if (response.ok) {
                return true;
            } else {
                return false;
            }
        } catch (error) {
            console.error('API Key验证失败:', error);
            return false;
        }
    }

    /**
     * 创建去水印任务
     */
    async createTask(imageUrl, maskUrl = null) {
        if (!this.apiKey) {
            throw new Error('API Key未设置');
        }

        if (!imageUrl) {
            throw new Error('图片URL不能为空');
        }

        try {
            const formData = new FormData();
            formData.append('sync', '0');
            formData.append('url', imageUrl); // 使用正确的参数名
            
            // 注意：根据API模板，自动去水印不需要mask_url参数

            const response = await fetch(this.baseUrl, {
                method: 'POST',
                headers: {
                    'X-API-KEY': this.apiKey
                },
                body: formData
            });

            const responseText = await response.text();
            
            if (!response.ok) {
                throw new Error(`API请求失败 (${response.status}): ${responseText}`);
            }

            let result;
            try {
                result = JSON.parse(responseText);
            } catch (parseError) {
                throw new Error(`API响应解析失败: ${responseText}`);
            }

            if (!result.data || !result.data.task_id) {
                throw new Error(`API响应格式错误: ${JSON.stringify(result)}`);
            }

            return {
                success: true,
                taskId: result.data.task_id,
                data: result.data
            };
        } catch (error) {
            console.error('创建任务失败:', error);
            throw error;
        }
    }

    /**
     * 获取任务状态
     */
    async getTaskStatus(taskId) {
        if (!this.apiKey) {
            throw new Error('API Key未设置');
        }

        if (!taskId) {
            throw new Error('任务ID不能为空');
        }

        try {
            const response = await fetch(`${this.baseUrl}/${taskId}`, {
                method: 'GET',
                headers: {
                    'X-API-KEY': this.apiKey
                }
            });

            const responseText = await response.text();

            if (!response.ok) {
                throw new Error(`获取任务状态失败 (${response.status}): ${responseText}`);
            }

            let result;
            try {
                result = JSON.parse(responseText);
            } catch (parseError) {
                throw new Error(`响应解析失败: ${responseText}`);
            }

            return {
                success: true,
                status: result.data.status,
                data: result.data
            };
        } catch (error) {
            console.error('获取任务状态失败:', error);
            throw error;
        }
    }

    /**
     * 轮询等待任务完成
     */
    async waitForTaskCompletion(taskId, onProgress = null) {
        let attempts = 0;
        
        while (attempts < this.maxRetries) {
            try {
                const statusResult = await this.getTaskStatus(taskId);
                
                if (onProgress) {
                    onProgress({
                        attempts: attempts + 1,
                        maxAttempts: this.maxRetries,
                        status: statusResult.status
                    });
                }

                switch (statusResult.status) {
                    case 'completed':
                        return {
                            success: true,
                            status: 'completed',
                            result: statusResult.data.result
                        };
                    
                    case 'failed':
                        return {
                            success: false,
                            status: 'failed',
                            error: statusResult.data.error || '任务处理失败'
                        };
                    
                    case 'processing':
                    case 'pending':
                        // 继续轮询
                        break;
                    
                    default:
                        console.warn('未知任务状态:', statusResult.status);
                }

                await this.delay(this.retryInterval);
                attempts++;
                
            } catch (error) {
                console.error(`轮询任务状态失败 (第${attempts + 1}次):`, error);
                
                // 如果是网络错误，继续重试
                if (attempts < this.maxRetries - 1) {
                    await this.delay(this.retryInterval);
                    attempts++;
                } else {
                    throw error;
                }
            }
        }

        return {
            success: false,
            status: 'timeout',
            error: '任务处理超时'
        };
    }

    /**
     * 完整的去水印处理流程
     */
    async removeWatermark(imageUrl, maskUrl = null, onProgress = null) {
        try {
            // 1. 创建任务
            if (onProgress) {
                onProgress({ stage: 'creating', message: '正在创建去水印任务...' });
            }

            const createResult = await this.createTask(imageUrl, maskUrl);
            
            if (!createResult.success) {
                throw new Error('创建任务失败');
            }

            // 2. 等待任务完成
            if (onProgress) {
                onProgress({ stage: 'processing', message: '正在处理图片...' });
            }

            const result = await this.waitForTaskCompletion(
                createResult.taskId,
                (progressInfo) => {
                    if (onProgress) {
                        onProgress({
                            stage: 'processing',
                            message: `正在处理图片... (${progressInfo.attempts}/${progressInfo.maxAttempts})`,
                            progress: (progressInfo.attempts / progressInfo.maxAttempts) * 100
                        });
                    }
                }
            );

            if (!result.success) {
                throw new Error(result.error || '处理失败');
            }

            // 3. 返回结果
            if (onProgress) {
                onProgress({ stage: 'completed', message: '处理完成！' });
            }

            return {
                success: true,
                originalUrl: imageUrl,
                processedUrl: result.result.image_url,
                taskId: createResult.taskId
            };

        } catch (error) {
            console.error('去水印处理失败:', error);
            
            if (onProgress) {
                onProgress({ 
                    stage: 'error', 
                    message: `处理失败: ${error.message}` 
                });
            }

            return {
                success: false,
                error: error.message,
                originalUrl: imageUrl
            };
        }
    }

    /**
     * 批量处理图片
     */
    async batchRemoveWatermark(imageUrls, onProgress = null) {
        const results = [];
        const total = imageUrls.length;

        for (let i = 0; i < total; i++) {
            const imageUrl = imageUrls[i];
            
            try {
                if (onProgress) {
                    onProgress({
                        current: i + 1,
                        total: total,
                        imageUrl: imageUrl,
                        stage: 'processing'
                    });
                }

                const result = await this.removeWatermark(
                    imageUrl,
                    null,
                    (progressInfo) => {
                        if (onProgress) {
                            onProgress({
                                current: i + 1,
                                total: total,
                                imageUrl: imageUrl,
                                stage: progressInfo.stage,
                                message: progressInfo.message,
                                progress: progressInfo.progress
                            });
                        }
                    }
                );

                results.push(result);

            } catch (error) {
                console.error(`处理第${i + 1}张图片失败:`, error);
                results.push({
                    success: false,
                    error: error.message,
                    originalUrl: imageUrl
                });
            }
        }

        return results;
    }

    /**
     * 延迟函数
     */
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * 检查图片URL是否有效
     */
    async validateImageUrl(imageUrl) {
        try {
            const response = await fetch(imageUrl, { method: 'HEAD' });
            
            if (!response.ok) {
                return false;
            }

            const contentType = response.headers.get('content-type');
            return contentType && contentType.startsWith('image/');
            
        } catch (error) {
            console.error('验证图片URL失败:', error);
            return false;
        }
    }

    /**
     * 获取API使用统计信息
     */
    async getUsageStats() {
        // 这个功能需要API支持，目前返回空数据
        return {
            success: false,
            message: 'API暂不支持使用统计查询'
        };
    }
}

// 导出API类
if (typeof module !== 'undefined' && module.exports) {
    module.exports = WatermarkAPI;
} else if (typeof window !== 'undefined') {
    window.WatermarkAPI = WatermarkAPI;
} 