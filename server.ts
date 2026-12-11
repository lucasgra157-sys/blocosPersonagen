import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "2mb" }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

app.post("/api/seo", async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(400).json({
        error:
          "Chave GEMINI_API_KEY não configurada no painel Settings > Secrets. Configure a chave ou use os Templates Rápidos locais.",
      });
    }

    const {
      topic = "Desafio Vista-se e Impressione no Roblox",
      format = "youtube_kids",
      tone = "divertido",
      language = "pt-BR",
      outfitSummary = "",
      sceneName = "",
    } = req.body ?? {};

    const formatLabel =
      format === "youtube_shorts"
        ? "YouTube Shorts (1080x1920 vertical, até 60s, ritmo rápido e retenção nos 3 primeiros segundos)"
        : "YouTube Kids (1920x1080 horizontal widescreen, conteúdo seguro para crianças e família, alta taxa de cliques para pais e crianças)";

    const prompt = `Você é um estrategista especialista em crescimento e SEO para canais infantis e de Roblox (Vista-se e Impressione / Avatar Studio) no YouTube.
Gere um pacote completo de SEO e ideias de Thumbnail altamente otimizado para:
- Formato: ${formatLabel}
- Tema do vídeo: ${topic}
- Look atual do avatar: ${outfitSummary || "Avatar Roblox personalizado"}
- Cenário 3D: ${sceneName || "Estúdio de Moda"}
- Tom desejado: ${tone}
- Idioma de saída: ${language}

Regras importantes:
1. Conteúdo 100% seguro, positivo e adequado para crianças (YouTube Kids / Family-Friendly).
2. Títulos magnéticos com no máximo 60 caracteres para não cortar no celular e TV.
3. Textos curtos de thumbnail com 2 a 4 palavras de impacto (ex: "LOOK 10/10!", "FICOU INCRÍVEL!").
4. Gere exatamente 5 títulos, 1 descrição estruturada com capítulos, 15 tags de busca, 5 hashtags, 4 textos curtos para thumbnail e 4 dicas práticas de retenção/CTR.`;

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            titles: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  ctrAngle: { type: Type.STRING },
                },
                required: ["title", "ctrAngle"],
              },
            },
            description: { type: Type.STRING },
            tags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            hashtags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            thumbnailHooks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  mainText: { type: Type.STRING },
                  subText: { type: Type.STRING },
                  badgeText: { type: Type.STRING },
                },
                required: ["mainText", "subText", "badgeText"],
              },
            },
            creatorTips: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: [
            "titles",
            "description",
            "tags",
            "hashtags",
            "thumbnailHooks",
            "creatorTips",
          ],
        },
      },
    });

    const raw = (response.text ?? "{}").trim();
    const parsed = JSON.parse(raw);
    return res.json(parsed);
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Erro ao gerar pacote de SEO.";
    console.error("SEO API error:", message);
    return res.status(500).json({
      error: `Não foi possível gerar o SEO via Gemini: ${message}`,
    });
  }
});

async function startServer() {
  if (process.env.NODE_ENV === "production") {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Vista-se e Impressione Studio running on http://localhost:${PORT}`);
  });
}

startServer();
