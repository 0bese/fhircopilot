import { NextRequest, NextResponse } from "next/server";
import { deleteDocumentsByFileId } from "@/lib/rag/vector-store";

export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const fileId = searchParams.get("fileId");

  if (!fileId) {
    return NextResponse.json({ error: "No fileId provided" }, { status: 400 });
  }

  try {
    await deleteDocumentsByFileId(fileId);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to delete file" },
      { status: 500 }
    );
  }
}
