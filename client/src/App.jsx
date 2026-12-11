
import { useState, useRef, useEffect } from 'react';
import './App.css';

function App() {
  const [text, setText] = useState('');
  const [language, setLanguage] = useState('hi');
  const [gender, setGender] = useState('female');
  const [speed, setSpeed] = useState('1.0');
  const [effect, setEffect] = useState('normal');
  const [loading, setLoading] = useState(false);
  const [audioUrl, setAudioUrl] = useState(null);
  const [error, setError] = useState('');
  const audioRef = useRef(null);

  const API_URL = import.meta.env.VITE_API_URL;

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const generateSpeech = async () => {
    if (!text.trim()) {
      setError('Please enter some text first.');
      return;
    }

    if (!API_URL) {
      setError('Backend URL is not configured.');
      return;
    }

    setLoading(true);
    setError('');

    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }

    try {
      const response = await fetch(`${API_URL}/api/tts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: text.trim(),
          language,
          gender,
          speed,
          effect,
        }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Request failed.');
      }

      const blob = await response.blob();
      setAudioUrl(URL.createObjectURL(blob));

    } catch (err) {
      setError(err.message || 'Failed to generate voice.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = () => {
    if (!audioUrl) return;

    const link = document.createElement('a');
    link.href = audioUrl;
    link.download = `tts_${Date.now()}.mp3`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="app-wrapper">
      <div className="container">

        <header className="header">
          <h1>Text to Speech Studio</h1>
          <p className="subtitle">
            Hindi / English · Male / Female · Speed & Effect Control
          </p>
        </header>

        <div className="controls-grid">

          <div className="control-group">
            <label>Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              <option value="hi">Hindi</option>
              <option value="en">English</option>
            </select>
          </div>

          <div className="control-group">
            <label>Voice</label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
            >
              <option value="female">Female</option>
              <option value="male">Male</option>
            </select>
          </div>

          <div className="control-group">
            <label>Speed</label>
            <select
              value={speed}
              onChange={(e) => setSpeed(e.target.value)}
            >
              <option value="0.5">0.5x (Slow)</option>
              <option value="0.75">0.75x</option>
              <option value="1.0">1.0x (Normal)</option>
              <option value="1.25">1.25x</option>
              <option value="1.5">1.5x</option>
              <option value="2.0">2.0x (Fast)</option>
            </select>
          </div>

          <div className="control-group">
            <label>Effect</label>
            <select
              value={effect}
              onChange={(e) => setEffect(e.target.value)}
            >
              <option value="normal">Normal</option>
              <option value="heavy">Heavy</option>
              <option value="light">Light</option>
              <option value="deep">Deep</option>
              <option value="high">High</option>
            </select>
          </div>

        </div>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Enter Hindi, Roman Hindi, or English text here..."
          rows={10}
        />

        <div className="char-count">
          {text.length} characters
        </div>

        <button
          onClick={generateSpeech}
          disabled={loading}
          className="generate-btn"
        >
          {loading ? 'Generating...' : 'Generate Voice'}
        </button>

        {error && <p className="error">{error}</p>}

        {audioUrl && (
          <div className="audio-section">
            <audio ref={audioRef} src={audioUrl} controls />

            <button
              onClick={handleDownload}
              className="download-btn"
            >
              Download MP3
            </button>
          </div>
        )}

        <p className="hint">
          Audio will be cleared when you refresh the page. No database is used.
        </p>

      </div>
    </div>
  );
}

export default App;
