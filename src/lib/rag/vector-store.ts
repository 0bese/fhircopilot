"use server";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { Chroma } from "@langchain/community/vectorstores/chroma";
import { RecursiveCharacterTextSplitter } from "langchain/text_splitter";
import { Document } from "langchain/document";

const embeddings = new GoogleGenerativeAIEmbeddings({
  model: "gemini-embedding-001",
  apiKey: process.env.GOOGLE_API_KEY,
});

export async function getVectorStore() {
  return new Chroma(embeddings, {
    collectionName: "fhir_collection",
    url: "http://localhost:8000/data",
  });
}

// Function to sanitize metadata for ChromaDB compatibility
function sanitizeMetadata(
  metadata: any
): Record<string, string | number | boolean | null> {
  const sanitized: Record<string, string | number | boolean | null> = {};

  for (const [key, value] of Object.entries(metadata || {})) {
    if (value === null || value === undefined) {
      sanitized[key] = null;
    } else if (
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean"
    ) {
      sanitized[key] = value;
    } else if (typeof value === "object") {
      // Convert objects/arrays to JSON strings
      sanitized[key] = JSON.stringify(value);
    } else {
      // Convert other types to strings
      sanitized[key] = String(value);
    }
  }

  return sanitized;
}

export async function addDocuments(documents: any[]) {
  const docsList = documents.flat();
  const textSplitter = new RecursiveCharacterTextSplitter({
    chunkSize: 1000,
    chunkOverlap: 200,
  });

  const docSplits = await textSplitter.splitDocuments(docsList);

  // Sanitize metadata for all document splits
  const sanitizedDocs = docSplits.map((doc) => {
    return new Document({
      pageContent: doc.pageContent,
      metadata: sanitizeMetadata(doc.metadata),
    });
  });

  const store = await getVectorStore();
  await store.addDocuments(sanitizedDocs);

  console.log(
    `Successfully added ${sanitizedDocs.length} documents to vector store.`
  );
}
