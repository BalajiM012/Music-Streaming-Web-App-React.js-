import React, { useState, useRef, useEffect } from 'react';
import { Play, Pause, SkipBack, SkipForward, Volume2, VolumeX, Upload, List, Shuffle, Repeat } from 'lucide-react';

const EnhancedMusicPlayer = () => {
  const [playlist, setPlaylist] = useState([]);
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(70);
  const [isMuted, setIsMuted] = useState(false);
  const [isShuffled, setIsShuffled] = useState(false);
  const [repeatMode, setRepeatMode] = useState('none'); // none, one, all
  const [showPlaylist, setShowPlaylist] = useState(false);
  const [analyserReady, setAnalyserReady] = useState(false);
  
  const audioRef = useRef(null);
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const sourceRef = useRef(null);
  const canvasRef = useRef(null);
  const animationRef = useRef(null);

  // Initialize Audio Context
  const initAudioContext = () => {
    if (audioContextRef.current) return;
    
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const analyser = audioContext.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.8;
    
    const source = audioContext.createMediaElementSource(audioRef.current);
    const gainNode = audioContext.createGain();
    
    source.connect(gainNode);
    gainNode.connect(analyser);
    analyser.connect(audioContext.destination);
    
    audioContextRef.current = audioContext;
    analyserRef.current = analyser;
    sourceRef.current = source;
    setAnalyserReady(true);
  };

  // File upload handler
  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files);
    const audioFiles = files.filter(file => file.type.startsWith('audio/'));
    
    const newTracks = audioFiles.map((file, index) => ({
      id: Date.now() + index,
      name: file.name.replace(/\.[^/.]+$/, ""),
      file: file,
      url: URL.createObjectURL(file),
      duration: 0
    }));
    
    setPlaylist(prev => [...prev, ...newTracks]);
    if (playlist.length === 0 && newTracks.length > 0) {
      loadTrack(0, newTracks);
    }
  };

  // Load track
  const loadTrack = (index, trackList = playlist) => {
    if (index < 0 || index >= trackList.length) return;
    
    const track = trackList[index];
    if (audioRef.current) {
      audioRef.current.src = track.url;
      setCurrentTrackIndex(index);
      setCurrentTime(0);
    }
  };

  // Play/Pause
  const togglePlay = async () => {
    if (!audioRef.current || playlist.length === 0) return;
    
    if (!audioContextRef.current) {
      initAudioContext();
    }
    
    if (audioContextRef.current.state === 'suspended') {
      await audioContextRef.current.resume();
    }
    
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
    setIsPlaying(!isPlaying);
  };

  // Next track
  const nextTrack = () => {
    let nextIndex;
    if (isShuffled) {
      nextIndex = Math.floor(Math.random() * playlist.length);
    } else {
      nextIndex = (currentTrackIndex + 1) % playlist.length;
    }
    loadTrack(nextIndex);
    if (isPlaying) {
      setTimeout(() => audioRef.current?.play(), 100);
    }
  };

  // Previous track
  const prevTrack = () => {
    if (currentTime > 3) {
      audioRef.current.currentTime = 0;
    } else {
      const prevIndex = (currentTrackIndex - 1 + playlist.length) % playlist.length;
      loadTrack(prevIndex);
      if (isPlaying) {
        setTimeout(() => audioRef.current?.play(), 100);
      }
    }
  };

  // Volume control
  const handleVolumeChange = (e) => {
    const newVolume = parseInt(e.target.value);
    setVolume(newVolume);
    if (audioRef.current) {
      audioRef.current.volume = newVolume / 100;
    }
    if (newVolume > 0) setIsMuted(false);
  };

  // Mute toggle
  const toggleMute = () => {
    setIsMuted(!isMuted);
    if (audioRef.current) {
      audioRef.current.muted = !isMuted;
    }
  };

  // Seek
  const handleSeek = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percentage = x / rect.width;
    const newTime = percentage * duration;
    if (audioRef.current) {
      audioRef.current.currentTime = newTime;
    }
  };

  // Format time
  const formatTime = (time) => {
    if (isNaN(time)) return '0:00';
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  // Visualizer
  const drawVisualizer = () => {
    if (!analyserRef.current || !canvasRef.current) return;
    
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const analyser = analyserRef.current;
    
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
    
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    
    const draw = () => {
      animationRef.current = requestAnimationFrame(draw);
      analyser.getByteFrequencyData(dataArray);
      
      ctx.fillStyle = 'rgb(15, 23, 42)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      const barWidth = (canvas.width / bufferLength) * 2.5;
      let x = 0;
      
      for (let i = 0; i < bufferLength; i++) {
        const barHeight = (dataArray[i] / 255) * canvas.height * 0.8;
        
        const gradient = ctx.createLinearGradient(0, canvas.height - barHeight, 0, canvas.height);
        gradient.addColorStop(0, '#3b82f6');
        gradient.addColorStop(0.5, '#8b5cf6');
        gradient.addColorStop(1, '#ec4899');
        
        ctx.fillStyle = gradient;
        ctx.fillRect(x, canvas.height - barHeight, barWidth, barHeight);
        
        x += barWidth + 1;
      }
    };
    
    draw();
  };

  // Audio event listeners
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    
    const handleTimeUpdate = () => setCurrentTime(audio.currentTime);
    const handleLoadedMetadata = () => setDuration(audio.duration);
    const handleEnded = () => {
      if (repeatMode === 'one') {
        audio.currentTime = 0;
        audio.play();
      } else if (repeatMode === 'all' || isShuffled) {
        nextTrack();
      } else if (currentTrackIndex < playlist.length - 1) {
        nextTrack();
      } else {
        setIsPlaying(false);
      }
    };
    
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('play', () => setIsPlaying(true));
    audio.addEventListener('pause', () => setIsPlaying(false));
    
    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('ended', handleEnded);
    };
  }, [repeatMode, currentTrackIndex, playlist.length, isShuffled]);

  // Start visualizer when ready
  useEffect(() => {
    if (analyserReady && isPlaying) {
      drawVisualizer();
    }
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [analyserReady, isPlaying]);

  const currentTrack = playlist[currentTrackIndex];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 text-white p-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-5xl font-bold mb-2 bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
            Music Player
          </h1>
          <p className="text-slate-400">Your personal audio experience</p>
        </div>

        {/* Visualizer */}
        <div className="mb-6 rounded-2xl overflow-hidden bg-slate-800/50 backdrop-blur">
          <canvas
            ref={canvasRef}
            className="w-full h-64"
          />
        </div>

        {/* Now Playing */}
        <div className="bg-slate-800/50 backdrop-blur rounded-2xl p-6 mb-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex-1">
              <h2 className="text-2xl font-bold mb-1">
                {currentTrack ? currentTrack.name : 'No track selected'}
              </h2>
              <p className="text-slate-400">
                {playlist.length > 0 ? `Track ${currentTrackIndex + 1} of ${playlist.length}` : 'Upload music to start'}
              </p>
            </div>
            
            {/* Upload Button */}
            <label className="cursor-pointer bg-purple-600 hover:bg-purple-700 px-4 py-2 rounded-lg flex items-center gap-2 transition">
              <Upload size={20} />
              <span>Upload</span>
              <input
                type="file"
                multiple
                accept="audio/*"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>

          {/* Progress Bar */}
          <div className="mb-4">
            <div
              onClick={handleSeek}
              className="h-2 bg-slate-700 rounded-full cursor-pointer group"
            >
              <div
                className="h-full bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 rounded-full transition-all group-hover:h-3"
                style={{ width: `${(currentTime / duration) * 100}%` }}
              />
            </div>
            <div className="flex justify-between text-sm text-slate-400 mt-1">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              {/* Shuffle */}
              <button
                onClick={() => setIsShuffled(!isShuffled)}
                className={`p-2 rounded-lg transition ${isShuffled ? 'bg-purple-600 text-white' : 'hover:bg-slate-700'}`}
              >
                <Shuffle size={20} />
              </button>

              {/* Previous */}
              <button
                onClick={prevTrack}
                className="p-3 hover:bg-slate-700 rounded-full transition"
                disabled={playlist.length === 0}
              >
                <SkipBack size={24} />
              </button>

              {/* Play/Pause */}
              <button
                onClick={togglePlay}
                className="p-4 bg-purple-600 hover:bg-purple-700 rounded-full transition disabled:opacity-50"
                disabled={playlist.length === 0}
              >
                {isPlaying ? <Pause size={28} /> : <Play size={28} />}
              </button>

              {/* Next */}
              <button
                onClick={nextTrack}
                className="p-3 hover:bg-slate-700 rounded-full transition"
                disabled={playlist.length === 0}
              >
                <SkipForward size={24} />
              </button>

              {/* Repeat */}
              <button
                onClick={() => {
                  const modes = ['none', 'all', 'one'];
                  const currentIndex = modes.indexOf(repeatMode);
                  setRepeatMode(modes[(currentIndex + 1) % modes.length]);
                }}
                className={`p-2 rounded-lg transition ${repeatMode !== 'none' ? 'bg-purple-600 text-white' : 'hover:bg-slate-700'}`}
              >
                <Repeat size={20} />
                {repeatMode === 'one' && <span className="text-xs ml-1">1</span>}
              </button>
            </div>

            {/* Volume */}
            <div className="flex items-center gap-3">
              <button onClick={toggleMute} className="p-2 hover:bg-slate-700 rounded-lg transition">
                {isMuted || volume === 0 ? <VolumeX size={20} /> : <Volume2 size={20} />}
              </button>
              <input
                type="range"
                min="0"
                max="100"
                value={volume}
                onChange={handleVolumeChange}
                className="w-24 accent-purple-600"
              />
              <span className="text-sm w-10">{volume}%</span>

              {/* Playlist Toggle */}
              <button
                onClick={() => setShowPlaylist(!showPlaylist)}
                className={`p-2 rounded-lg transition ml-2 ${showPlaylist ? 'bg-purple-600' : 'hover:bg-slate-700'}`}
              >
                <List size={20} />
              </button>
            </div>
          </div>
        </div>

        {/* Playlist */}
        {showPlaylist && (
          <div className="bg-slate-800/50 backdrop-blur rounded-2xl p-6 max-h-96 overflow-y-auto">
            <h3 className="text-xl font-bold mb-4">Playlist ({playlist.length})</h3>
            {playlist.length === 0 ? (
              <p className="text-slate-400 text-center py-8">No tracks in playlist</p>
            ) : (
              <div className="space-y-2">
                {playlist.map((track, index) => (
                  <div
                    key={track.id}
                    onClick={() => {
                      loadTrack(index);
                      if (isPlaying) setTimeout(() => audioRef.current?.play(), 100);
                    }}
                    className={`p-3 rounded-lg cursor-pointer transition ${
                      index === currentTrackIndex
                        ? 'bg-purple-600'
                        : 'bg-slate-700/50 hover:bg-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium">{track.name}</span>
                      {index === currentTrackIndex && isPlaying && (
                        <span className="text-xs bg-white/20 px-2 py-1 rounded">Playing</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Hidden Audio Element */}
      <audio ref={audioRef} />
    </div>
  );
};

export default EnhancedMusicPlayer;