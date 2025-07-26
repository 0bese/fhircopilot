import { Document } from "@langchain/core/documents";
import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { TextLoader } from "langchain/document_loaders/fs/text";
import { DocxLoader } from "@langchain/community/document_loaders/fs/docx";

export async function loadDocument(file: File): Promise<Document[]> {
  const fileExtension = file.name.split(".").pop()?.toLowerCase();
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  switch (fileExtension) {
    case "pdf":
      const pdfLoader = new PDFLoader(
        new Blob([buffer], { type: "application/pdf" })
      );
      return await pdfLoader.load();

    case "txt":
    case "md":
      const textContent = new TextDecoder().decode(buffer);
      return [
        new Document({
          pageContent: textContent,
          metadata: { source: file.name, type: "text" },
        }),
      ];

    case "docx":
      const docxLoader = new DocxLoader(
        new Blob([buffer], {
          type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        })
      );
      return await docxLoader.load();

    case "json":
      try {
        const jsonContent = new TextDecoder().decode(buffer);
        const jsonData = JSON.parse(jsonContent);
        return [
          new Document({
            pageContent: JSON.stringify(jsonData, null, 2),
            metadata: { source: file.name, type: "json" },
          }),
        ];
      } catch (error) {
        throw new Error(`Invalid JSON file: ${file.name}`);
      }

    default:
      const content = new TextDecoder().decode(buffer);
      return [
        new Document({
          pageContent: content,
          metadata: { source: file.name, type: "unknown" },
        }),
      ];
  }
}
