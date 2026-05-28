/**
 * 成功响应
 */
export function success(data = null, message = '操作成功') {
  return {
    success: true,
    message,
    data
  };
}

/**
 * 错误响应
 */
export function error(message = '操作失败', code = 400) {
  const err = new Error(message);
  err.status = code;
  return err;
}

/**
 * 异步错误处理包装器
 */
export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

