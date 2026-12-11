
import express from 'express';
import cors from 'cors';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { toDevanagari } from 'hinglishify';

const app = express();

const allowedOrigins = [
  'http://localhost:5173',
  'https://tts-app-one-drab.vercel.app',
];

app.use(cors({
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Access denied by CORS policy.'));
    }
  },
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type'],
}));

app.use(express.json({ limit: '10mb' }));

const VOICE_MAP = {
  'hi-female': 'hi-IN-SwaraNeural',
  'hi-male': 'hi-IN-MadhurNeural',
  'en-female': 'en-IN-NeerjaNeural',
  'en-male': 'en-IN-PrabhatNeural',
};

// Convert speed values into numbers supported by msedge-tts.
const SPEED_MAP = {
  '0.5': 0.5,
  '0.75': 0.75,
  '1.0': 1.0,
  '1.25': 1.25,
  '1.5': 1.5,
  '2.0': 2.0,
};

// Pitch effects use string values in the supported range.
const EFFECT_MAP = {
  'normal': '+0Hz',
  'heavy': '-20Hz',
  'light': '+20Hz',
  'deep': '-40Hz',
  'high': '+40Hz',
};

// Check whether the text contains Devanagari characters.
function hasDevanagari(text) {
  return /[\u0900-\u097F]/.test(text);
}

// Split long text into smaller chunks for speech generation.
function splitText(text, maxLen = 800) {
  const sentences = text.match(/[^.!?।\n]+[.!?।\n]?/g) || [text];

  const chunks = [];
  let current = '';

  for (const sentence of sentences) {
    if ((current + sentence).length > maxLen && current) {
      chunks.push(current);
      current = sentence;
    } else {
      current += sentence;
    }
  }

  if (current.trim()) {
    chunks.push(current);
  }

  return chunks;
}

// Text-to-speech API endpoint.
app.post('/api/tts', async (req, res) => {
  const { text, language, gender, speed, effect } = req.body;

  if (!text || !text.trim()) {
    return res.status(400).json({
      error: 'Text cannot be empty.'
    });
  }

  try {
    let finalText = text.trim();
    let detectedLang = language;

    // Convert Roman Hindi text into Devanagari.
    if (language === 'hi' && !hasDevanagari(finalText)) {
      finalText = toDevanagari(finalText);
    }

    // Use Hindi voice if Devanagari text is detected.
    if (language === 'en' && hasDevanagari(finalText)) {
      detectedLang = 'hi';
    }

    const voiceKey = `${detectedLang}-${gender}`;
    const voice = VOICE_MAP[voiceKey] || VOICE_MAP['hi-female'];

    // Convert the selected speed into a numeric value.
    const rateValue = SPEED_MAP[speed] || 1.0;

    // Get the pitch value for the selected voice effect.
    const pitchValue = EFFECT_MAP[effect] || '+0Hz';

    const chunks = splitText(finalText);
    const audioBuffers = [];

    // Generate speech for each text chunk.
    for (const chunk of chunks) {
      const tts = new MsEdgeTTS();

      await tts.setMetadata(
        voice,
        OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3
      );

      // Pass rate and pitch settings to the speech stream.
      const { audioStream } = tts.toStream(chunk, {
        rate: rateValue,
        pitch: pitchValue,
      });

      const buffers = [];

      for await (const data of audioStream) {
        buffers.push(data);
      }

      if (buffers.length > 0) {
        audioBuffers.push(Buffer.concat(buffers));
      }
    }

    if (audioBuffers.length === 0) {
      throw new Error('No audio was generated.');
    }

    // Combine all generated audio chunks.
    const finalBuffer = Buffer.concat(audioBuffers);

    res.set({
      'Content-Type': 'audio/mpeg',
      'Content-Length': finalBuffer.length,
    });

    res.send(finalBuffer);

  } catch (err) {
    console.error('TTS Error:', err);

    res.status(500).json({
      error: 'Failed to generate voice: ' + err.message
    });
  }
});

// Use the deployment platform's assigned port.
const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  console.log(`Backend server is running on port ${PORT}`);
});
