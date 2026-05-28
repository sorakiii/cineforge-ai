import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import fs from 'fs/promises';
import { fileURLToPath } from 'url';
import { ensureDir, readJson, writeJson, fileExists } from '../utils/fileHelper.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * 获取 temp 目录路径
 */
function getTempDir() {
  return path.join(__dirname, '..', 'temp');
}

/**
 * 获取任务目录路径
 */
function getTaskDir(taskId) {
  return path.join(getTempDir(), taskId);
}

/**
 * 获取任务文件路径
 */
function getTaskFilePath(taskId) {
  return path.join(getTaskDir(taskId), 'task.json');
}

/**
 * 视频生成任务队列管理
 * 负责任务状态管理、并发控制和文件持久化
 */
class VideoTaskQueue {
  constructor() {
    this.tasks = new Map();           // taskId -> taskData
    this.queue = [];                  // 待处理队列
    this.processing = new Set();      // 正在处理的任务
    this.maxConcurrent = 2;           // 最大并发数
    this.processor = null;            // 任务处理器函数
  }

  /**
   * 设置任务处理器
   * @param {Function} processor - 处理任务的异步函数 (taskData) => Promise<result>
   */
  setProcessor(processor) {
    this.processor = processor;
  }

  /**
   * 添加任务到队列
   * @param {Object} taskData - 任务数据
   * @returns {Promise<string>} 返回 taskId
   */
  async addTask(taskData) {
    const taskId = `vid_${uuidv4().replace(/-/g, '')}`;
    const now = new Date().toISOString();

    const task = {
      taskId,
      status: 'pending',
      provider: taskData.provider,
      mode: taskData.mode || 'image-to-video',
      prompt: taskData.prompt,
      sourceImage: taskData.sourceImage,
      options: taskData.options || {},
      context: taskData.context || {},
      createdAt: now,
      updatedAt: now,
      result: null,
      error: null,
      // 可灵 API 返回的外部任务 ID
      externalTaskId: null
    };

    // 保存到内存
    this.tasks.set(taskId, task);
    this.queue.push(taskId);

    // 持久化到文件
    await this.saveTask(task);

    console.log(`[VIDEO-TASK-QUEUE] 任务已添加: ${taskId}, provider=${taskData.provider}, mode=${task.mode}`);

    // 触发队列处理
    this.processQueue();

    return taskId;
  }

  /**
   * 获取任务信息
   * @param {string} taskId - 任务ID
   * @returns {Object|null} 任务数据
   */
  async getTask(taskId) {
    // 先从内存获取
    if (this.tasks.has(taskId)) {
      return this.tasks.get(taskId);
    }

    // 如果内存中没有，尝试从文件恢复
    const taskFilePath = getTaskFilePath(taskId);
    if (await fileExists(taskFilePath)) {
      const task = await readJson(taskFilePath);
      if (task) {
        this.tasks.set(taskId, task);
        return task;
      }
    }

    return null;
  }

  /**
   * 更新任务状态
   * @param {string} taskId - 任务ID
   * @param {string} status - 新状态 (pending/processing/polling/completed/failed/cancelled)
   * @param {Object} updates - 其他更新字段
   */
  async updateTaskStatus(taskId, status, updates = {}) {
    const task = await this.getTask(taskId);
    if (!task) {
      throw new Error(`任务不存在: ${taskId}`);
    }

    task.status = status;
    task.updatedAt = new Date().toISOString();

    // 更新其他字段
    Object.assign(task, updates);

    // 如果完成或失败，记录完成时间
    if (status === 'completed' || status === 'failed' || status === 'cancelled') {
      task.completedAt = new Date().toISOString();
      this.processing.delete(taskId);
    }

    // 更新内存
    this.tasks.set(taskId, task);

    // 持久化到文件
    await this.saveTask(task);

    console.log(`[VIDEO-TASK-QUEUE] 任务状态更新: ${taskId}, status=${status}`);
  }

  /**
   * 保存任务到文件
   * @param {Object} task - 任务数据
   */
  async saveTask(task) {
    const taskDir = getTaskDir(task.taskId);
    await ensureDir(taskDir);
    const taskFilePath = getTaskFilePath(task.taskId);
    await writeJson(taskFilePath, task);
  }

  /**
   * 处理队列
   */
  async processQueue() {
    // 如果已达到最大并发数，等待
    if (this.processing.size >= this.maxConcurrent) {
      return;
    }

    // 如果没有处理器，返回
    if (!this.processor) {
      return;
    }

    // 从队列中取出任务
    while (this.queue.length > 0 && this.processing.size < this.maxConcurrent) {
      const taskId = this.queue.shift();
      
      // 检查任务是否已存在
      const task = await this.getTask(taskId);
      if (!task) {
        continue;
      }

      // 如果任务不是 pending 状态，跳过
      if (task.status !== 'pending') {
        continue;
      }

      // 开始处理任务
      this.processing.add(taskId);
      this.processTask(taskId).catch(error => {
        console.error(`[VIDEO-TASK-QUEUE] 任务处理异常: ${taskId}`, error);
      });
    }
  }

  /**
   * 处理单个任务
   * @param {string} taskId - 任务ID
   */
  async processTask(taskId) {
    const task = await this.getTask(taskId);
    if (!task) {
      return;
    }

    try {
      // 更新状态为 processing
      await this.updateTaskStatus(taskId, 'processing');

      console.log(`[VIDEO-TASK-QUEUE] 开始处理任务: ${taskId}`);

      // 调用处理器
      const result = await this.processor(task);

      // 更新状态为 completed
      await this.updateTaskStatus(taskId, 'completed', {
        result
      });

      console.log(`[VIDEO-TASK-QUEUE] 任务完成: ${taskId}`);

    } catch (error) {
      // 更新状态为 failed
      await this.updateTaskStatus(taskId, 'failed', {
        error: {
          message: error.message,
          stack: error.stack
        }
      });

      console.error(`[VIDEO-TASK-QUEUE] 任务失败: ${taskId}`, error);
    } finally {
      // 继续处理队列中的下一个任务
      this.processQueue();
    }
  }

  /**
   * 取消任务
   * @param {string} taskId - 任务ID
   */
  async cancelTask(taskId) {
    const task = await this.getTask(taskId);
    if (!task) {
      throw new Error(`任务不存在: ${taskId}`);
    }

    if (task.status === 'completed' || task.status === 'failed' || task.status === 'cancelled') {
      throw new Error(`任务已结束，无法取消: ${taskId}`);
    }

    // 从队列中移除
    const index = this.queue.indexOf(taskId);
    if (index > -1) {
      this.queue.splice(index, 1);
    }

    // 从处理中移除
    this.processing.delete(taskId);

    // 更新状态
    await this.updateTaskStatus(taskId, 'cancelled');

    console.log(`[VIDEO-TASK-QUEUE] 任务已取消: ${taskId}`);
  }

  /**
   * 根据 context 查询任务
   * @param {string} projectId - 项目ID（可选）
   * @param {string} storyboardId - 分镜ID（可选）
   * @param {string} frameId - 定帧ID（可选）
   * @returns {Promise<Array>} 匹配的任务列表
   */
  async getTasksByContext(projectId, storyboardId, frameId) {
    const tasks = [];
    const tempDir = getTempDir();
    
    try {
      // 先检查内存中的任务
      for (const [taskId, task] of this.tasks) {
        if (this.matchesContext(task, projectId, storyboardId, frameId)) {
          tasks.push(task);
        }
      }
      
      // 扫描 temp 目录，查找可能不在内存中的任务
      const entries = await fs.readdir(tempDir, { withFileTypes: true });
      
      for (const entry of entries) {
        if (entry.isDirectory() && entry.name.startsWith('vid_')) {
          const taskId = entry.name;
          
          // 如果已经在内存中，跳过（避免重复）
          if (this.tasks.has(taskId)) {
            continue;
          }
          
          const taskFilePath = getTaskFilePath(taskId);
          if (await fileExists(taskFilePath)) {
            try {
              const task = await readJson(taskFilePath);
              if (task && this.matchesContext(task, projectId, storyboardId, frameId)) {
                // 加载到内存
                this.tasks.set(taskId, task);
                tasks.push(task);
              }
            } catch (error) {
              console.error(`[VIDEO-TASK-QUEUE] 读取任务文件失败: ${taskId}`, error);
            }
          }
        }
      }
    } catch (error) {
      // temp 目录不存在时忽略错误
      if (error.code !== 'ENOENT') {
        console.error('[VIDEO-TASK-QUEUE] 查询任务失败:', error);
      }
    }
    
    return tasks;
  }

  /**
   * 检查任务是否匹配 context
   * @param {Object} task - 任务数据
   * @param {string} projectId - 项目ID（可选）
   * @param {string} storyboardId - 分镜ID（可选）
   * @param {string} frameId - 定帧ID（可选）
   * @returns {boolean} 是否匹配
   */
  matchesContext(task, projectId, storyboardId, frameId) {
    const context = task.context || {};
    
    if (projectId && context.projectId !== projectId) {
      return false;
    }
    if (storyboardId && context.storyboardId !== storyboardId) {
      return false;
    }
    if (frameId && context.frameId !== frameId) {
      return false;
    }
    
    return true;
  }

  /**
   * 恢复未完成的任务
   * 服务启动时调用，恢复 temp 目录中的任务
   */
  async recoverTasks() {
    const tempDir = getTempDir();
    
    try {
      const entries = await fs.readdir(tempDir, { withFileTypes: true });
      
      for (const entry of entries) {
        if (entry.isDirectory() && entry.name.startsWith('vid_')) {
          const taskId = entry.name;
          const taskFilePath = getTaskFilePath(taskId);
          
          if (await fileExists(taskFilePath)) {
            const task = await readJson(taskFilePath);
            
            if (task && (task.status === 'pending' || task.status === 'processing' || task.status === 'polling')) {
              // 恢复任务到内存
              this.tasks.set(taskId, task);
              
              // 如果是 pending 状态，重新加入队列
              if (task.status === 'pending') {
                this.queue.push(taskId);
                console.log(`[VIDEO-TASK-QUEUE] 恢复待处理任务: ${taskId}`);
              } else {
                // 如果是 processing 或 polling 状态，标记为失败（因为服务重启了）
                await this.updateTaskStatus(taskId, 'failed', {
                  error: {
                    message: '服务重启导致任务中断'
                  }
                });
                console.log(`[VIDEO-TASK-QUEUE] 恢复处理中任务（标记为失败）: ${taskId}`);
              }
            }
          }
        }
      }

      // 触发队列处理
      this.processQueue();

    } catch (error) {
      // temp 目录不存在时忽略错误
      if (error.code !== 'ENOENT') {
        console.error('[VIDEO-TASK-QUEUE] 恢复任务失败:', error);
      }
    }
  }
}

// 创建单例
const videoTaskQueue = new VideoTaskQueue();

export default videoTaskQueue;

