import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params;
  const safe = path.basename(name);
  const abs = path.join(process.cwd(), "data", "uploads", safe);
  if (!fs.existsSync(abs)) {
    return new NextResponse("Not found", { status: 404 });
  }
  const buf = fs.readFileSync(abs);
  return new NextResponse(buf, {
    headers: { "Content-Type": "application/octet-stream" },
  });
}
