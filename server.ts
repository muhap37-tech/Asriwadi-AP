import express from "express";
import path from "path";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";
import { Document, Packer, Paragraph, TextRun, ImageRun, HeadingLevel, AlignmentType } from "docx";
import { createServer as createViteServer } from "vite";

dotenv.config();

const apiKey = process.env.GEMINI_API_KEY;

// Check lazy initialization rules:
// SDKs that require API keys will crash on startup if missing.
// We handle missing keys gracefully inside routing logic.
let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is required");
    }
    aiClient = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

function parseBase64(dataUrl: string) {
  const matches = dataUrl.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
  if (!matches || matches.length !== 3) {
    return { mimeType: "image/jpeg", data: dataUrl };
  }
  return { mimeType: matches[1], data: matches[2] };
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Set generous payload limit for base64 images
  app.use(express.json({ limit: "15mb" }));
  app.use(express.urlencoded({ limit: "15mb", extended: true }));

  // API 1: Analyze Image
  app.post("/api/analyze", async (req, res) => {
    try {
      const { image } = req.body;
      if (!image) {
        return res.status(400).json({ error: "Image data is required" });
      }

      const client = getGeminiClient();
      const { mimeType, data } = parseBase64(image);

      const promptText = `Lakukan analisis gambar yang diunggah secara mendalam dan berikan output dalam bahasa Indonesia secara rapi sesuai struktur berikut:
a. Nama Objek/Produk: Apa nama barang atau produk utama.
b. Bahan Baku / Komposisi: Apa saja bahan baku pembuat fisik barang atau komposisinya jika berupa makanan/produk konsumsi.
c. Sejarah / Latar Belakang / Asal-usul: Jelaskan sejarah, latar belakang perkembangan, atau teori asal-usul objek tersebut secara edukatif.
d. Manfaat / Kegunaan: Sebutkan manfaat utama dan kegunaan praktis objek tersebut.
e. Estimasi Harga / Nilai Pasar: Berikan perkiraan estimasi harga pasar saat ini atau nilai ekonomi barang tersebut.
f. Informasi Tambahan yang Relevan: Berikan tips perawatan, fakta unik menarik, atau informasi relevan lainnya.`;

      const response = await client.models.generateContent({
        model: "gemini-3.5-flash",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: mimeType,
                data: data,
              },
            },
            {
              text: promptText,
            },
          ],
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              nama_objek: {
                type: Type.STRING,
                description: "Nama barang atau objek utama.",
              },
              komposisi: {
                type: Type.STRING,
                description: "Komposisi bahan baku pembuat fisik barang secara detail.",
              },
              sejarah: {
                type: Type.STRING,
                description: "Sejarah, perkembangan, latar belakang, dan asal usul produk.",
              },
              manfaat: {
                type: Type.STRING,
                description: "Fungsi utama, manfaat, dan kegunaan sehari-hari.",
              },
              estimasi_harga: {
                type: Type.STRING,
                description: "Estimasi harga pasar atau nilai ekonomis yang realistis saat ini.",
              },
              informasi_tambahan: {
                type: Type.STRING,
                description: "Fakta unik, petunjuk penggunaan/perawatan, atau saran khusus.",
              },
            },
            required: [
              "nama_objek",
              "komposisi",
              "sejarah",
              "manfaat",
              "estimasi_harga",
              "informasi_tambahan",
            ],
          },
        },
      });

      const responseText = response.text;
      if (!responseText) {
        return res.status(500).json({ error: "Failed to get response from Gemini AI" });
      }

      const structuredData = JSON.parse(responseText);
      return res.json(structuredData);
    } catch (error: any) {
      console.error("Analysis Error:", error);
      return res.status(500).json({
        error: error?.message || "Internal server error during analysis",
      });
    }
  });

  // API 2: Generate Document (.docx)
  app.post("/api/generate-docx", async (req, res) => {
    try {
      const { image, analysis, imgWidth, imgHeight } = req.body;

      if (!image || !analysis) {
        return res.status(400).json({ error: "Image and analysis data are required" });
      }

      const { data: rawBase64 } = parseBase64(image);
      const imgBuffer = Buffer.from(rawBase64, "base64");

      // Calculate safe display size in word keeping aspect ratio
      let docxWidth = 350;
      let docxHeight = 262;
      if (imgWidth && imgHeight) {
        const maxWidth = 420;
        const ratio = imgWidth / imgHeight;
        if (imgWidth > maxWidth) {
          docxWidth = maxWidth;
          docxHeight = Math.round(maxWidth / ratio);
        } else {
          docxWidth = imgWidth;
          docxHeight = imgHeight;
        }
      }

      // Create Document sections
      const doc = new Document({
        sections: [
          {
            properties: {},
            children: [
              // Title
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 100, after: 300 },
                children: [
                  new TextRun({
                    text: "LAPORAN ANALISIS AI",
                    bold: true,
                    size: 32, // 16pt
                    color: "1e3a8a", // Navy Blue
                    font: "Arial",
                  }),
                ],
              }),

              // Subtitle
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 400 },
                children: [
                  new TextRun({
                    text: "Sistem Dokumentasi Otomatis Gambar & Spesifikasi Objek",
                    italics: true,
                    size: 20, // 10pt
                    color: "4b5563", // Gray
                    font: "Arial",
                  }),
                ],
              }),

              // Embedded Image Section
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 400 },
                children: [
                  new ImageRun({
                    data: imgBuffer,
                    transformation: {
                      width: docxWidth,
                      height: docxHeight,
                    },
                  } as any),
                ],
              }),

              // Section 1: Nama Objek
              new Paragraph({
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 100 },
                children: [
                  new TextRun({
                    text: "A. Nama Objek / Produk",
                    bold: true,
                    color: "1e3a8a",
                    size: 24,
                    font: "Arial",
                  }),
                ],
              }),
              new Paragraph({
                spacing: { after: 250 },
                indent: { left: 240 },
                children: [
                  new TextRun({
                    text: analysis.nama_objek || "-",
                    size: 22,
                    font: "Arial",
                  }),
                ],
              }),

              // Section 2: Bahan Baku
              new Paragraph({
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 100 },
                children: [
                  new TextRun({
                    text: "B. Bahan Baku / Komposisi",
                    bold: true,
                    color: "1e3a8a",
                    size: 24,
                    font: "Arial",
                  }),
                ],
              }),
              new Paragraph({
                spacing: { after: 250 },
                indent: { left: 240 },
                children: [
                  new TextRun({
                    text: analysis.komposisi || "-",
                    size: 22,
                    font: "Arial",
                  }),
                ],
              }),

              // Section 3: Sejarah
              new Paragraph({
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 100 },
                children: [
                  new TextRun({
                    text: "C. Sejarah / Latar Belakang / Asal-usul",
                    bold: true,
                    color: "1e3a8a",
                    size: 24,
                    font: "Arial",
                  }),
                ],
              }),
              new Paragraph({
                spacing: { after: 250 },
                indent: { left: 240 },
                children: [
                  new TextRun({
                    text: analysis.sejarah || "-",
                    size: 22,
                    font: "Arial",
                  }),
                ],
              }),

              // Section 4: Manfaat
              new Paragraph({
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 100 },
                children: [
                  new TextRun({
                    text: "D. Manfaat / Kegunaan",
                    bold: true,
                    color: "1e3a8a",
                    size: 24,
                    font: "Arial",
                  }),
                ],
              }),
              new Paragraph({
                spacing: { after: 250 },
                indent: { left: 240 },
                children: [
                  new TextRun({
                    text: analysis.manfaat || "-",
                    size: 22,
                    font: "Arial",
                  }),
                ],
              }),

              // Section 5: Harga
              new Paragraph({
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 100 },
                children: [
                  new TextRun({
                    text: "E. Estimasi Harga / Nilai Pasar",
                    bold: true,
                    color: "1e3a8a",
                    size: 24,
                    font: "Arial",
                  }),
                ],
              }),
              new Paragraph({
                spacing: { after: 250 },
                indent: { left: 240 },
                children: [
                  new TextRun({
                    text: analysis.estimasi_harga || "-",
                    size: 22,
                    font: "Arial",
                  }),
                ],
              }),

              // Section 6: Info Tambahan
              new Paragraph({
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 200, after: 100 },
                children: [
                  new TextRun({
                    text: "F. Informasi Tambahan",
                    bold: true,
                    color: "1e3a8a",
                    size: 24,
                    font: "Arial",
                  }),
                ],
              }),
              new Paragraph({
                spacing: { after: 400 },
                indent: { left: 240 },
                children: [
                  new TextRun({
                    text: analysis.informasi_tambahan || "-",
                    size: 22,
                    font: "Arial",
                  }),
                ],
              }),

              // Footer Timestamp Line
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                spacing: { before: 600 },
                children: [
                  new TextRun({
                    text: `Laporan digenerate secara otomatis pada: ${new Date().toLocaleString("id-ID")}`,
                    size: 16,
                    color: "9ca3af",
                    font: "Arial",
                  }),
                ],
              }),
            ],
          },
        ],
      });

      const buffer = await Packer.toBuffer(doc);
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="Laporan_Analisis_${analysis.nama_objek?.replace(/[^a-zA-Z0-9]/g, "_") || "AI"}.docx"`
      );
      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
      return res.send(buffer);
    } catch (error: any) {
      console.error("DOCX Generation Error:", error);
      return res.status(500).json({ error: error?.message || "Failed to generate documento" });
    }
  });

  // Hot Module Replacement config block:
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
