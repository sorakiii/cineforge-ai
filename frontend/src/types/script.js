/**
 * 剧本模块类型定义
 */

// 段落状态枚举
export const SegmentStatus = {
  PENDING: 'PENDING',                     // 待处理
  GENERATING_SHOTS: 'GENERATING_SHOTS',   // 正在生成分镜
  DRAFTING_SHOTS: 'DRAFTING_SHOTS',       // 分镜草稿（可编辑）
  GENERATING_PROMPTS: 'GENERATING_PROMPTS', // 正在生成提示词
  COMPLETED: 'COMPLETED',                 // 已完成
  ERROR: 'ERROR'                          // 错误
};

// 段落类型枚举
export const SegmentType = {
  SCENE: 'SCENE',           // 场次
  METADATA: 'METADATA',     // 元数据
  GLOBAL_MAP: 'GLOBAL_MAP'  // 全局地图
};

// 镜头类型枚举
export const ShotType = {
  KEY_FRAME: 'KEY_FRAME',   // 原始剧本的关键情节
  BRIDGE: 'BRIDGE'          // AI 补充的过场/衔接镜头
};

// 9宫格位置枚举
export const GridPosition = {
  BACK_LEFT: 'BACK_LEFT',
  BACK_CENTER: 'BACK_CENTER',
  BACK_RIGHT: 'BACK_RIGHT',
  MID_LEFT: 'MID_LEFT',
  MID_CENTER: 'MID_CENTER',
  MID_RIGHT: 'MID_RIGHT',
  FRONT_LEFT: 'FRONT_LEFT',
  FRONT_CENTER: 'FRONT_CENTER',
  FRONT_RIGHT: 'FRONT_RIGHT'
};

// 9宫格位置中文标签
export const GRID_LABELS = {
  'BACK_LEFT': '后左',
  'BACK_CENTER': '后中',
  'BACK_RIGHT': '后右',
  'MID_LEFT': '中左',
  'MID_CENTER': '中中',
  'MID_RIGHT': '中右',
  'FRONT_LEFT': '前左',
  'FRONT_CENTER': '前中',
  'FRONT_RIGHT': '前右'
};

// 9宫格区域配置
export const GRID_ZONES = [
  { id: 'BACK_LEFT', label: '后左 (远景)' },
  { id: 'BACK_CENTER', label: '后中 (深处)' },
  { id: 'BACK_RIGHT', label: '后右 (远景)' },
  { id: 'MID_LEFT', label: '中左 (侧位)' },
  { id: 'MID_CENTER', label: '中中 (核心)' },
  { id: 'MID_RIGHT', label: '中右 (侧位)' },
  { id: 'FRONT_LEFT', label: '前左 (遮挡)' },
  { id: 'FRONT_CENTER', label: '前中 (特写)' },
  { id: 'FRONT_RIGHT', label: '前右 (遮挡)' }
];

/**
 * 创建一个空的分镜对象
 */
export function createEmptyShot(shotId) {
  return {
    shotId: shotId || String(Date.now()),
    type: ShotType.BRIDGE,
    scriptContent: '',
    characters: [],
    location: '',
    shotSpec: '中景',
    visualContent: '',
    audio: '',
    duration: '2s',
    notes: '',
    renderPrompt: {
      style: '',
      perspective: '',
      fullPrompt: ''
    }
  };
}

/**
 * 创建一个空的场景节点
 */
export function createEmptyNode(name, type = 'CHARACTER') {
  return {
    id: `node-${Date.now()}`,
    name,
    type,
    gridPosition: 'MID_CENTER',
    description: '新增元素'
  };
}

/**
 * 创建一个空的段落对象
 */
export function createEmptySegment(batchId, idx) {
  return {
    id: `batch-${batchId}-seg-${idx}-${Date.now()}`,
    title: '',
    rawContent: '',
    status: SegmentStatus.PENDING,
    type: SegmentType.SCENE,
    batchId,
    sceneMap: null,
    shots: null
  };
}

