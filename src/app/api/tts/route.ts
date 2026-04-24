import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const { text } = await request.json();
    if (!text) return NextResponse.json({ error: "No text" }, { status: 400 });

    // Use Google Translate TTS — free, no API key needed, returns MP3
    // Split text into chunks of 200 chars (Google TTS limit)
    const chunks = splitText(text, 200);
    const audioBuffers: Buffer[] = [];

    for (const chunk of chunks) {
      const encoded = encodeURIComponent(chunk);
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encoded}&tl=en-IN&client=tw-ob`;
      
      const response = await fetch(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
          "Referer": "https://translate.google.com/",
        },
      });

      if (response.ok) {
        const buffer = Buffer.from(await response.arrayBuffer());
        audioBuffers.push(buffer);
      }
    }

    if (audioBuffers.length === 0) {
      return NextResponse.json({ error: "TTS generation failed" }, { status: 500 });
    }

    // Concatenate all audio chunks
    const fullAudio = Buffer.concat(audioBuffers);

    return new NextResponse(fullAudio, {
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-cache",
      },
    });
  } catch (error) {
    console.error("[TTS] Error:", error);
    return NextResponse.json({ error: "TTS failed" }, { status: 500 });
  }
}

function splitText(text: string, maxLen: number): string[] {
  const chunks: string[] = [];
  let remaining = text;

  while (remaining.length > 0) {
    if (remaining.length <= maxLen) {
      chunks.push(remaining);
      break;
    }

    // Find a good break point
    let breakAt = remaining.lastIndexOf(". ", maxLen);
    if (breakAt === -1 || breakAt < maxLen * 0.5) breakAt = remaining.lastIndexOf(", ", maxLen);
    if (breakAt === -1 || breakAt < maxLen * 0.5) breakAt = remaining.lastIndexOf(" ", maxLen);
    if (breakAt === -1) breakAt = maxLen;

    chunks.push(remaining.substring(0, breakAt + 1).trim());
    remaining = remaining.substring(breakAt + 1).trim();
  }

  return chunks.filter((c) => c.length > 0);
}
