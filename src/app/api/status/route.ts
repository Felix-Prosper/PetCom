// app/api/status/route.ts
import { NextResponse } from 'next/server';

const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434';
const MODEL_NAME = process.env.OLLAMA_MODEL || 'yi:9b';

export async function GET() {
    try {
        const res = await fetch(`${OLLAMA_URL}/api/tags`);
        const data = await res.json();

        return NextResponse.json({
            status: 'connected',
            url: OLLAMA_URL,
            model: MODEL_NAME,
            availableModels: data.models?.map(m => m.name) || [],
        });
    } catch (err) {
        return NextResponse.json({
            status: 'disconnected',
            error: err.message,
        }, { status: 503 });
    }
}
