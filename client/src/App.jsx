import { useState, useRef, useEffect } from 'react';
import './App.css';

// Yahan Render ka backend URL hardcode karo
const API_URL = 'https://tts-app-backend-uc6p.onrender.com';

function App() {
  const [text, setText] = useState('');
  const [language, setLanguage] = useState('hi');
  const [gender, setGender] = useState('female');
  const [speed, setSpeed] = useState('1.0');
  const [effect, setEffect] = useState('normal');
  const [scene, setScene] = useState('normal');
  const [bgmFile, setBgmFile] = useState('');
  const [bgmList, setBgmList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [audioUrl, setAudioUrl] = useState(null);
  const [error, setError] = useState('');
  const audioRef = useRef(null);

  useEffect(() => {
    fetch(`${API_URL}/api/bgm-list`)
      .then(r => r.json())
      .then(data => setBgmList(data.files || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const generateSpeech = async () => {
    if (!text.trim()) {
      setError('Pehle text likho');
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
          scene,
          bgmFile: bgmFile || null,
        }),
      });
      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Request fail hui');
      }
      const blob = await response.blob();
      setAudioUrl(URL.createObjectURL(blob));
    } catch (err) {
      setError(err.message || 'Voice generate nahi hui');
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
          <p className="subtitle">Hindi / English · Scene Presets · Speed & Effect · BGM</p>
        </header>

        <div className="controls-grid">
          <div className="control-group">
            <label>Language</label>
            <select value={language} onChange={(e) => setLanguage(e.target.value)}>
              <option value="hi">Hindi</option>
              <option value="en">English</option>
            </select>
          </div>
          <div className="control-group">
            <label>Voice</label>
            <select value={gender} onChange={(e) => setGender(e.target.value)}>
              <option value="female">Female</option>
              <option value="male">Male</option>
            </select>
          </div>
          <div className="control-group">
            <label>Scene</label>
            <select value={scene} onChange={(e) => setScene(e.target.value)}>
              <option value="normal">Normal</option>
              <option value="horror">Horror / Suspense</option>
              <option value="love">Love / Soft</option>
              <option value="documentary">Documentary</option>
              <option value="news">News</option>
              <option value="excited">Excited / Action</option>
            </select>
          </div>
          <div className="control-group">
            <label>Speed (manual)</label>
            <select value={speed} onChange={(e) => setSpeed(e.target.value)}>
              <option value="0.5">0.5x</option>
              <option value="0.75">0.75x</option>
              <option value="1.0">1.0x</option>
              <option value="1.25">1.25x</option>
              <option value="1.5">1.5x</option>
              <option value="2.0">2.0x</option>
            </select>
          </div>
          <div className="control-group">
            <label>Effect (manual)</label>
            <select value={effect} onChange={(e) => setEffect(e.target.value)}>
              <option value="normal">Normal</option>
              <option value="heavy">Heavy</option>
              <option value="light">Light</option>
              <option value="deep">Deep</option>
              <option value="high">High</option>
            </select>
          </div>
          <div className="control-group">
            <label>Background Music</label>
            <select value={bgmFile} onChange={(e) => setBgmFile(e.target.value)}>
              <option value="">None</option>
              {bgmList.map(f => (
                <option key={f} value={f}>{f.replace('.mp3', '')}</option>
              ))}
            </select>
          </div>
        </div>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Yahan text likho..."
          rows={12}
        />
        <div className="char-count">{text.length} characters</div>

        <button onClick={generateSpeech} disabled={loading} className="generate-btn">
          {loading ? 'Generating...' : 'Generate Voice'}
        </button>

        {error && <p className="error">{error}</p>}

        {audioUrl && (
          <div className="audio-section">
            <audio ref={audioRef} src={audioUrl} controls />
            <button onClick={handleDownload} className="download-btn">
              Download MP3
            </button>
          </div>
        )}

        <p className="hint">Refresh karne par audio gayab ho jayega (no database)</p>
      </div>
    </div>
  );
}

export default App;