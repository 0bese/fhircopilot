import { NextRequest, NextResponse } from "next/server";
import { loadDocument } from "@/lib/rag/document-loader";
import { addDocuments } from "@/lib/rag/vector-store";

export async function POST(req: NextRequest) {
  const formData = await req.formData();
  const file = formData.get("file") as File;

  if (!file) {
    return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
  }

  try {
    const document = await loadDocument(file);
    await addDocuments(document);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to process file" },
      { status: 500 }
    );
  }
}
