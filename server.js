import { WebSocketServer } from "ws";
import { ChatOllama } from "@langchain/ollama";
import { OllamaEmbeddings } from "@langchain/ollama";
import { MemoryVectorStore } from "langchain/vectorstores/memory";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { Document } from "@langchain/core/documents";
import { readFileSync, readdirSync, existsSync, mkdirSync, writeFileSync } from "fs";
import { join, extname } from "path";
import { createServer } from "http";
import "dotenv/config";

// ============================================================
//  CONFIG
// ============================================================
const OLLAMA_MODEL = process.env.OLLAMA_MODEL
const EMBED_MODEL = process.env.EMBED_MODEL
const OLLAMA_URL = process.env.OLLAMA_URL 
const SCRIPTS_DIR = "./scripts";
const PORT = process.env.PORT ;

// ============================================================
//  RAG PIPELINE
// ============================================================
const CODE_EXTENSIONS = new Set([
  ".js", ".ts", ".jsx", ".tsx", ".py", ".go",
  ".rs", ".java", ".rb", ".php", ".swift", ".kt",
  ".c", ".cpp", ".h", ".css", ".html", ".vue",
  ".svelte", ".json", ".yaml", ".yml", ".toml",
  ".md", ".sql", ".sh", ".bash", ".dockerfile",'.txt'
]);

function isCodeFile(filename) {
  return CODE_EXTENSIONS.has(extname(filename).toLowerCase());
}

async function loadScripts(dir) {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    // Create a demo file so the project works out of the box
    writeFileSync(
      join(dir, "example.js"),
      readFileSync("./scripts-seed/example.js", "utf-8").toString()
    );
  }

  const files = readdirSync(dir).filter(isCodeFile);

  if (files.length === 0) {
    console.warn(`⚠  No code files found in ${dir}. Drop some files there and restart.`);
    return [];
  }

  const docs = files.map((file) => {
    const content = readFileSync(join(dir, file), "utf-8");
    return new Document({
      pageContent: `// ===== FILE: ${file} =====\n${content}`,
      metadata: { source: file, chars: content.length },
    });
  });

  console.log(`📄 Loaded ${docs.length} file(s): ${files.join(", ")}`);

  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 1200,
    chunkOverlap: 200,
    separators: [
      "\nexport ", "\nfunction ", "\nclass ", "\nconst ", "\nlet ",
      "\nvar ", "\n/**", "\n//", "\n\n", "\n",
    ],
  });

  return splitter.splitDocuments(docs);
}

async function buildVectorStore(docs) {
  const embeddings = new OllamaEmbeddings({
    model: EMBED_MODEL,
    baseUrl: OLLAMA_URL,
  });

  return MemoryVectorStore.fromDocuments(docs, embeddings);
}

// ============================================================
//  PROMPT
// ============================================================
const SYSTEM_PROMPT = `YYou are a programmer's assistant named “Barbos,” an AI that answers questions about specific code.

RULES:
- Respond EXCLUSIVELY based on the provided context (code snippets).
- If the context does not contain enough information, clearly state this.
- Be concise. Use code snippets in your answers when appropriate.
- Mention the file name when referring to code.
- If asked to find errors, provide fixes with code examples.
- Respond in the same language the user is writing in.

CONTEXT (provided code snippets):
{context}

Translated with DeepL.com (free version)`;

const prompt = ChatPromptTemplate.fromMessages([
  ["system", SYSTEM_PROMPT],
  ["human", "{question}"],
]);

// ============================================================
//  WEBSOCKET HANDLERS
// ============================================================
function handleConnection(ws, { vectorStore, llm }) {
  console.log(" Client connected");

  ws.on("message", async (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      ws.send(JSON.stringify({ type: "error", message: "Invalid JSON" }));
      return;
    }

    if (msg.type === "query") {
      await handleQuery(ws, msg.payload, { vectorStore, llm });
    }

    if (msg.type === "ping") {
      ws.send(JSON.stringify({ type: "pong" }));
    }
  });

  ws.on("close", () => console.log(" Client disconnected"));
}

async function handleQuery(ws, payload, { vectorStore, llm }) {
  const { question } = payload;

  if (!question?.trim()) {
    ws.send(JSON.stringify({ type: "error", message: "Empty question" }));
    return;
  }

  try {
    // 1. Retrieve relevant chunks
    const relevantDocs = await vectorStore.similaritySearch(question, 4);

    const context = relevantDocs
      .map((d) => d.pageContent)
      .join("\n\n---\n\n");

    const sources = [...new Set(relevantDocs.map((d) => d.metadata.source))];

    // 2. Send sources immediately so UI can show them
    ws.send(JSON.stringify({ type: "sources", sources }));

    // 3. Stream LLM response token-by-token
    ws.send(JSON.stringify({ type: "stream_start" }));

    const chain = prompt.pipe(llm);

    const stream = await chain.stream({ context, question });

    for await (const chunk of stream) {
      const text = typeof chunk.content === "string" ? chunk.content : "";
      if (text) {
        ws.send(JSON.stringify({ type: "stream_chunk", content: text }));
      }
    }

    ws.send(JSON.stringify({ type: "stream_end" }));
  } catch (err) {
    console.error("Query error:", err);
    ws.send(
      JSON.stringify({
        type: "error",
        message: `LLM Error: ${err.message}. Is Ollama running with model ${OLLAMA_MODEL}?`,
      })
    );
  }
}

// ============================================================
//  HTTP SERVER (serves static frontend)
// ============================================================
function serveStatic(req, res) {
  const routes = {
    "/": "./client/index.html",
    "/index.html": "./client/index.html",
  };

  const filePath = routes[req.url];

  if (filePath && existsSync(filePath)) {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(readFileSync(filePath));
  } else {
    res.writeHead(404);
    res.end("Not found");
  }
}

// ============================================================
//  MAIN
// ============================================================
async function main() {
  console.log(" Помічник в коді ...");
  console.log(`   Model:      ${OLLAMA_MODEL}`);
  console.log(`   Embeddings: ${EMBED_MODEL}`);
  console.log(`   Ollama:     ${OLLAMA_URL}`);
  console.log(`   Scripts:    ${SCRIPTS_DIR}\n`);

  // 1. Load & split scripts
  const docs = await loadScripts(SCRIPTS_DIR);
  console.log(`✂  Split into ${docs.length} chunks\n`);

  // 2. Build vector store
  console.log(" Building vector store (embedding chunks)...");
  const vectorStore = await buildVectorStore(docs);
  console.log(" Vector store ready\n");

  // 3. Init LLM
  const llm = new ChatOllama({
    model: OLLAMA_MODEL,
    baseUrl: OLLAMA_URL,
    streaming: true,
    temperature: 0.1, // low temp for code — less hallucination
  });

  // 4. Start servers
  const httpServer = createServer(serveStatic);
  const wss = new WebSocketServer({ server: httpServer });

  wss.on("connection", (ws) =>
    handleConnection(ws, { vectorStore, llm })
  );

  httpServer.listen(PORT, () => {
    console.log(` Open http://localhost:${PORT}`);
    console.log(` WebSocket on ws://localhost:${PORT}\n`);

    if (process.env.LANGCHAIN_TRACING === "true") {
      console.log(`📊 LangSmith tracing ENABLED → project: ${process.env.LANGCHAIN_PROJECT || "default"}`);
    } else {
      console.log("📊 LangSmith tracing disabled (set LANGCHAIN_TRACING=true in .env)");
    }
  });
}

main().catch((err) => {
  console.error(" Fatal:", err);
  process.exit(1);
});
