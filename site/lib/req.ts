import { NextRequest } from "next/server";
export const ip = (req: NextRequest) => (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "local";
export const bad = (error: string, status = 400) => Response.json({ error }, { status });
export const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i;
