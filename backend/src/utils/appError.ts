export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly errors?: Record<string, string[]>;

  constructor(
    statusCode: number,
    message: string,
    code = 'BAD_REQUEST',
    errors?: Record<string, string[]>
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.errors = errors;
    Object.setPrototypeOf(this, AppError.prototype);
  }

  static badRequest(message: string, errors?: Record<string, string[]>) {
    return new AppError(400, message, 'BAD_REQUEST', errors);
  }

  static unauthorized(message = 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn') {
    return new AppError(401, message, 'UNAUTHORIZED');
  }

  static forbidden(message = 'Bạn không có quyền thực hiện thao tác này') {
    return new AppError(403, message, 'FORBIDDEN');
  }

  static notFound(message = 'Không tìm thấy tài nguyên yêu cầu') {
    return new AppError(404, message, 'NOT_FOUND');
  }

  static conflict(message: string, errors?: Record<string, string[]>) {
    return new AppError(409, message, 'CONFLICT', errors);
  }
}
