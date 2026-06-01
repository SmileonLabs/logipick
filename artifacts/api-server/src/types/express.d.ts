export {};

declare global {
  namespace Express {
    interface Request {
      sessionUserId?: number;
      sessionCompanyId?: number;
    }
  }
}
