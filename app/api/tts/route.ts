import { NextResponse } from 'next/server';

// Default ElevenLabs voice ("George" — deep British narrator, works well with multilingual v2.5)
const DEFAULT_VOICE_ID = 'JBFqnCBsd6RMkjVDRZzb';
const DEFAULT_MODEL_ID = 'eleven_flash_v2_5';

export async function POST(request: Request) {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'ElevenLabs TTS nie jest skonfigurowane (brak ELEVENLABS_API_KEY).' },
      { status: 501 }
    );
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    const language = body.language === 'en' ? 'en' : 'pl';

    if (!text) {
      return NextResponse.json({ error: 'Wymagane pole: text.' }, { status: 400 });
    }

    const voiceId = process.env.ELEVENLABS_VOICE_ID?.trim() || DEFAULT_VOICE_ID;
    const modelId = process.env.ELEVENLABS_MODEL_ID?.trim() || DEFAULT_MODEL_ID;

    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`,
      {
        method: 'POST',
        headers: {
          'xi-api-key': apiKey,
          'Content-Type': 'application/json',
          Accept: 'audio/mpeg',
        },
        body: JSON.stringify({
          text: text.slice(0, 4000),
          model_id: modelId,
          language_code: language,
        }),
        signal: AbortSignal.timeout(25_000),
      }
    );

    if (!response.ok) {
      const details = await response.text().catch(() => '');
      return NextResponse.json(
        { error: `ElevenLabs error (${response.status}): ${details.slice(0, 200)}` },
        { status: 502 }
      );
    }

    const audioBuffer = await response.arrayBuffer();
    return new Response(audioBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Błąd syntezy mowy ElevenLabs.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
