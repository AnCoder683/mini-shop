// Lỗi nghiệp vụ mang sẵn mã HTTP + code cho máy đọc; middleware lỗi trong app.ts trả về client
export class HttpError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
