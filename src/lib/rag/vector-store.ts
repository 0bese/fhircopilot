"use server";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { QdrantVectorStore } from "@langchain/qdrant";
import { RecursiveCharacterTextSplitter } from "langchain/text_splitter";
import { TaskType } from "@google/generative-ai";

const embeddings = new GoogleGenerativeAIEmbeddings({
  model: "embedding-001",
  apiKey: process.env.GOOGLE_API_KEY,
  taskType: TaskType.RETRIEVAL_DOCUMENT,
});

export async function getVectorStore() {
  return await QdrantVectorStore.fromExistingCollection(embeddings, {
    collectionName: "fhir_collection",
    url: "http://localhost:6333",
    collectionConfig: {
      vectors: {
        size: 768,
        distance: "Cosine", // or "Dot" or "Euclid"
      },
    },
  });
}

export async function addDocuments(
  documents: any[],
  fileId: string,
  fileName: string
) {
  const docsList = documents.flat();
  const textSplitter = new RecursiveCharacterTextSplitter({
    chunkSize: 1000,
    chunkOverlap: 200,
  });

  const docSplits = await textSplitter.splitDocuments(docsList);

  // Add file name and UUID to metadata
  docSplits.forEach((doc) => {
    doc.metadata.fileId = fileId; // Add UUID to metadata
  });

  const store = await getVectorStore();
  await store.addDocuments(docSplits);

  console.log(
    `Successfully added ${docSplits.length} documents to vector store with fileId: ${fileId}`
  );
}

export async function deleteDocumentsByFileId(fileId: string) {
  try {
    const store = await getVectorStore();
    const client = (store as any).client;

    // Delete all points with the matching fileId
    await client.delete("fhir_collection", {
      filter: {
        must: [
          {
            key: "metadata.fileId",
            match: {
              value: fileId,
            },
          },
        ],
      },
    });

    console.log(`Successfully deleted documents with fileId: ${fileId}`);
    return true;
  } catch (error) {
    console.error(`Failed to delete documents with fileId: ${fileId}`, error);
    throw error;
  }
}
