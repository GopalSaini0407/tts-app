import express from 'express';
import cors from 'cors';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { toDevanagari } from 'hinglishify';
import ffmpeg from 'fluent-ffmpeg';
import { path as ffmpegPath } from '@ffmpeg-installer/ffmpeg';
import fs from 'fs';
import path from 'path';
import os from 'os';

ffmpeg.setFfmpegPath(ffmpegPath);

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

const SPEED_MAP = {
  '0.5': 0.5,
  '0.75': 0.75,
  '1.0': 1.0,
  '1.25': 1.25,
  '1.5': 1.5,
  '2.0': 2.0,
};

const EFFECT_MAP = {
  'normal': '+0Hz',
  'heavy': '-20Hz',
  'light': '+20Hz',
  'deep': '-40Hz',
  'high': '+40Hz',
};

// Scene presets: rate number, pitch string
const SCENE_PRESETS = {
  normal: { rate: 1.0, pitch: '+0Hz' },
  horror: { rate: 0.85, pitch: '-10Hz' },
  love: { rate: 0.9, pitch: '+5Hz' },
  documentary: { rate: 0.92, pitch: '-2Hz' },
  news: { rate: 1.08, pitch: '+2Hz' },
  excited: { rate: 1.2, pitch: '+8Hz' },
};

function hasDevanagari(text) {
  return /[\u0900-\u097F]/.test(text);
}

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

app.post('/api/tts', async (req, res) => {
  const { text, language, gender, speed, effect, scene, bgmFile } = req.body;

  if (!text || !text.trim()) {
    return res.status(400).json({
      error: 'Text cannot be empty.'
    });
  }

  const tempFiles = [];

  try {
    let finalText = text.trim();
    let detectedLang = language;

    if (language === 'hi' && !hasDevanagari(finalText)) {
      finalText = toDevanagari(finalText);
    }

    if (language === 'en' && hasDevanagari(finalText)) {
      detectedLang = 'hi';
    }

    const voiceKey = `${detectedLang}-${gender}`;
    const voice = VOICE_MAP[voiceKey] || VOICE_MAP['hi-female'];

    // Scene preset priority, then manual speed/effect
    const scenePreset = scene && SCENE_PRESETS[scene] ? SCENE_PRESETS[scene] : null;

    let rateValue, pitchValue;
    if (scenePreset) {
      rateValue = scenePreset.rate;
      pitchValue = scenePreset.pitch;
    } else {
      rateValue = SPEED_MAP[speed] || 1.0;
      pitchValue = EFFECT_MAP[effect] || '+0Hz';
    }

    console.log('=== TTS Request ===');
    console.log('scene:', scene, '| rateValue:', rateValue, '| pitchValue:', pitchValue);

    const chunks = splitText(finalText);
    const audioBuffers = [];

    for (const chunk of chunks) {
      const tts = new MsEdgeTTS();

      await tts.setMetadata(
        voice,
        OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3
      );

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

    let finalBuffer = Buffer.concat(audioBuffers);

    // BGM mixing
    if (bgmFile) {
      const voiceFile = path.join(os.tmpdir(), `voice_${Date.now()}.mp3`);
      const bgmPath = path.join(process.cwd(), 'bgm', bgmFile);
      const outputFile = path.join(os.tmpdir(), `mixed_${Date.now()}.mp3`);

      fs.writeFileSync(voiceFile, finalBuffer);
      tempFiles.push(voiceFile);

      console.log('BGM path:', bgmPath, '| exists:', fs.existsSync(bgmPath));

      if (fs.existsSync(bgmPath)) {
        await new Promise((resolve, reject) => {
          ffmpeg()
            .input(voiceFile)
            .input(bgmPath)
            .complexFilter([
              '[1:a]volume=0.2[bgm]',
              '[0:a][bgm]amix=inputs=2:duration=first:dropout_transition=0[out]'
            ])
            .outputOptions(['-map', '[out]'])
            .output(outputFile)
            .on('end', resolve)
            .on('error', reject)
            .run();
        });

        finalBuffer = fs.readFileSync(outputFile);
        tempFiles.push(outputFile);
      }
    }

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
  } finally {
    tempFiles.forEach(f => {
      try { fs.unlinkSync(f); } catch (e) {}
    });
  }
});

// BGM list endpoint
app.get('/api/bgm-list', (req, res) => {
  const bgmDir = path.join(process.cwd(), 'bgm');
  if (!fs.existsSync(bgmDir)) {
    return res.json({ files: [] });
  }
  const files = fs.readdirSync(bgmDir).filter(f => f.endsWith('.mp3'));
  res.json({ files });
});

const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  console.log(`Backend server is running on port ${PORT}`);
});