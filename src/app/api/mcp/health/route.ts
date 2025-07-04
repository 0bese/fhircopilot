import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({ body: "Health is fine" }, { status: 200 });
}
