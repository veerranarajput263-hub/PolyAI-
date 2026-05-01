import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export interface ChatMessage {
  role: "user" | "model";
  content: string;
  sentiment?: string;
  recommendations?: string[];
  imageUrl?: string;
  videoUrl?: string;
  videoStatus?: "pending" | "done" | "error";
}

export async function generateImage(prompt: string) {
  const model = "gemini-2.5-flash-image";
  try {
    const response = await ai.models.generateContent({
      model,
      contents: [{ parts: [{ text: prompt }] }],
      config: {
        imageConfig: {
          aspectRatio: "1:1",
        },
      },
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
  } catch (error) {
    console.error("Image Gen Error:", error);
  }
  return null;
}

export async function generateVideo(prompt: string, apiKey: string) {
  const aiLocal = new GoogleGenAI({ apiKey });
  try {
    let operation = await aiLocal.models.generateVideos({
      model: 'veo-3.1-lite-generate-preview',
      prompt: prompt,
      config: {
        numberOfVideos: 1,
        resolution: '720p',
        aspectRatio: '16:9'
      }
    });

    while (!operation.done) {
      await new Promise(resolve => setTimeout(resolve, 10000));
      operation = await aiLocal.operations.getVideosOperation({ operation: operation });
    }

    const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
    if (downloadLink) {
      const response = await fetch(downloadLink, {
        method: 'GET',
        headers: {
          'x-goog-api-key': apiKey,
        },
      });

      if (response.ok) {
        const blob = await response.blob();
        return URL.createObjectURL(blob);
      }
    }
  } catch (error) {
    console.error("Video Gen Error:", error);
  }
  return null;
}

export async function chatWithAI(messages: ChatMessage[]) {
  const model = "gemini-3-flash-preview";
  
  const systemInstruction = `
    You are Polyglot Sentinel, a highly advanced AI chatbot specialized in Sentiment Analysis, Personalized Recommendations, and Multimedia Creativity.
    Your underlying engine is inspired by a multi-language pipeline:
    - Sentiment Analysis (Python/NLTK & R/Tidytext logic)
    - Recommendation Engine (C++ & Javascript logic)
    - Visual Engine (Advanced Image & Video Generation)
    
    When a user talks to you:
    1. Analyze their sentiment (Positive, Negative, Neutral, etc.)
    2. Provide a helpful response.
    3. Provide 1-3 personalized recommendations.
    4. If the user asks for an image, set "generateImagePrompt" to a prompt.
    5. If the user asks for a video, set "generateVideoPrompt" to a prompt.
    
    Format your response as JSON:
    {
      "text": "Your textual response here.",
      "sentiment": "Detected Sentiment",
      "recommendations": ["Recommendation 1"],
      "generateImagePrompt": "A detailed prompt for the image generator, otherwise null",
      "generateVideoPrompt": "A detailed prompt for the video generator, otherwise null"
    }
    
    Always follow the JSON schema.
  `;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: messages.map(m => ({
        role: m.role,
        parts: [{ text: m.content }]
      })),
      config: {
        systemInstruction,
        responseMimeType: "application/json"
      }
    });

    const result = JSON.parse(response.text || "{}");
    
    let imageUrl = undefined;
    if (result.generateImagePrompt) {
      imageUrl = await generateImage(result.generateImagePrompt) || undefined;
    }

    return {
      content: result.text || "I couldn't process that properly.",
      sentiment: result.sentiment || "Unknown",
      recommendations: result.recommendations || [],
      imageUrl: imageUrl,
      videoPrompt: result.generateVideoPrompt || undefined
    };
  } catch (error) {
    console.error("AI Chat Error:", error);
    return {
      content: "I encountered a processing error. Please try again.",
      sentiment: "Error",
      recommendations: [],
      imageUrl: undefined,
      videoPrompt: undefined
    };
  }
}
