/**
 * 剧本分析路由
 * 仅保留剧本解析接口，场次相关接口已移至 segments.js
 */

import express from 'express';
import { parseScriptStructure, parseScriptFull } from '../services/scriptAnalysisService.js';
import { success, error, asyncHandler } from '../utils/response.js';

const router = express.Router();

/**
 * POST /api/script/parse
 * 解析剧本结构，拆分为多个场次
 */
router.post('/parse', asyncHandler(async (req, res) => {
  const { rawScript } = req.body;
  
  if (!rawScript || !rawScript.trim()) {
    throw error('剧本内容不能为空', 400);
  }
  
  const result = await parseScriptStructure(rawScript);
  res.json(success(result, '剧本解析成功'));
}));

/**
 * POST /api/script/parse-full
 * 完整解析剧本：解析结构 + 提取并保存角色和场景
 */
router.post('/parse-full', asyncHandler(async (req, res) => {
  const { rawScript, projectId, options } = req.body;
  
  if (!rawScript || !rawScript.trim()) {
    throw error('剧本内容不能为空', 400);
  }
  
  if (!projectId) {
    throw error('项目ID不能为空', 400);
  }
  
  const result = await parseScriptFull(projectId, rawScript, options || {});
  res.json(success(result, '剧本完整解析成功'));
}));

export default router;
