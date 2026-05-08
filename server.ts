import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import multer from "multer";
import fs from "fs";
import mammoth from "mammoth";
import { PDFParse } from "pdf-parse";
import { createRequire } from "module";

const require = createRequire(import.meta.url);

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Configure Multer for file uploads with absolute path
  const uploadDir = path.join(process.cwd(), "uploads");
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
  const upload = multer({ dest: uploadDir });

  app.use(express.json());

  // API Route: Extract text from uploaded documents
  // Important: Defined BEFORE Vite middleware
  app.post("/api/extract-text", upload.single("file"), async (req, res) => {
    let filePath: string | undefined;
    try {
      console.log("--- Extraction Request Started ---");
      if (!req.file) {
        return res.status(400).json({ error: "لم يتم استلام أي ملف" });
      }

      filePath = req.file.path;
      const fileExtension = path.extname(req.file.originalname).toLowerCase();
      let extractedText = "";

      console.log(`Processing file: ${req.file.originalname} (${fileExtension})`);

      if (fileExtension === ".pdf") {
        const dataBuffer = fs.readFileSync(filePath);
        
        try {
          // Use the modern PDFParse class from v2.4.5
          console.log("Using PDFParse class API...");
          const parser = new PDFParse({ data: dataBuffer });
          const result = await parser.getText();
          extractedText = result.text;
        } catch (pdfErr) {
          console.error("Modern PDFParse attempt failed, trying legacy fallback:", pdfErr);
          try {
            // Fallback to legacy function if for some reason the library exports it differently
            const pdf = require("pdf-parse");
            const parseFn = typeof pdf === 'function' ? pdf : (pdf.default || pdf.pdf);
            if (typeof parseFn === 'function') {
              const data = await parseFn(dataBuffer);
              extractedText = data.text;
            } else {
              throw new Error("Could not find a valid PDF parsing function");
            }
          } catch (fallbackErr) {
            console.error("All PDF extraction methods failed:", fallbackErr);
            throw new Error("فشل محرك قراءة الملفات - يرجى المحاولة مرة أخرى أو استخدام ملف بتنسيق Docx/Txt");
          }
        }
      } else if (fileExtension === ".docx") {
        const result = await mammoth.extractRawText({ path: filePath });
        extractedText = result.value;
      } else if (fileExtension === ".txt") {
        extractedText = fs.readFileSync(filePath, "utf8");
      } else {
        return res.status(400).json({ error: "تنسيق الملف غير مدعوم" });
      }

      if (!extractedText || extractedText.trim().length === 0) {
        throw new Error("المستند فارغ أو لم يتم العثور على نص قابل للقراءة");
      }

      console.log(`Extraction Success: ${extractedText.length} chars extracted`);
      res.json({ text: extractedText });
    } catch (error: any) {
      console.error("Detailed Extraction Runtime Error:", error);
      res.status(500).json({ error: error.message || "حدث خطأ أثناء تحليل المستند" });
    } finally {
      if (filePath && fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath);
        } catch (e) {
          console.error("Temp file cleanup failed:", e);
        }
      }
    }
  });

  // Health check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Serve static files in production
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
