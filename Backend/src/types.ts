import type { Request } from "express";
import type { Logger } from "./logger.js";

export interface AuthContext {
  sessionId: string;
  tokenHash: string;
  userId: string;
  workspaceId: string;
  role: "owner" | "admin" | "member";
  name: string;
  email: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      id: string;
      log: Logger;
      auth?: AuthContext | undefined;
      rawBody?: Buffer;
    }
  }
}

export type RequestWithAuth = Request & { auth: AuthContext };
