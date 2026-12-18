// An error whose message is safe to show to the app (the app checks codes such as
// ATTEMPT_LIMIT or BAD_CODE in error.message, the same as with the old database functions).
export class ApiError extends Error {
  constructor(message, status = 400, code) {
    super(message);
    this.status = status;
    this.code = code || message;
  }
}
export const notAllowed = (msg = 'NOT_ALLOWED') => new ApiError(msg, 403, 'NOT_ALLOWED');
