import { NextRequest, NextResponse } from "next/server";
import { loadDocument } from "@/lib/rag/document-loader";
import { addDocuments } from "@/lib/rag/vector-store";
import { v4 as uuidv4 } from "uuid";

export async function POST(req: NextRequest) {
  const formData = await req.formData();
  const file = formData.get("file") as File;

  if (!file) {
    return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
  }

  try {
    // Generate UUID for the file
    const fileId = uuidv4();

    const document = await loadDocument(file);
    await addDocuments(document, fileId, file.name);

    return NextResponse.json({
      success: true,
      fileId: fileId,
      fileName: file.name,
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to process file" },
      { status: 500 }
    );
  }
}
