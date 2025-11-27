import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Camera, Eye, Hand, Volume2, AlertCircle, CheckCircle, XCircle, Loader, VolumeX } from 'lucide-react';

const SNELLEN_LINES = [
  { line: 0, vision: '20/200', fontSize: 120, letters: ['E'] },
  { line: 1, vision: '20/100', fontSize: 80, letters: ['F', 'P'] },
  { line: 2, vision: '20/70', fontSize: 60, letters: ['T', 'O', 'Z'] },
  { line: 3, vision: '20/50', fontSize: 48, letters: ['L', 'P', 'E', 'D'] },
  { line: 4, vision: '20/40', fontSize: 40, letters: ['P', 'E', 'C', 'F', 'D'] },
  { line: 5, vision: '20/30', fontSize: 32, letters: ['E', 'D', 'F', 'C', 'Z', 'P'] },
  { line: 6, vision: '20/25', fontSize: 28, letters: ['F', 'E', 'L', 'O', 'P', 'Z', 'D'] },
  { line: 7, vision: '20/20', fontSize: 24, letters: ['D', 'E', 'F', 'P', 'O', 'T', 'E', 'C'] }
];

const EyeSightTestApp = () => {
  const [appState, setAppState] = useState('ready'); // Skip camera initialization
  const [mode, setMode] = useState(null);
  const [currentPhase, setCurrentPhase] = useState('welcome');
  const [distance, setDistance] = useState(0);
  const [calibrated, setCalibrated] = useState(false);
  const [currentLine, setCurrentLine] = useState(0);
  const [currentLetter, setCurrentLetter] = useState(null);
  const [options, setOptions] = useState([]);
  const [responses, setResponses] = useState([]);
  const [hoveredOption, setHoveredOption] = useState(null);
  const [hoverProgress, setHoverProgress] = useState(0);
  const [feedback, setFeedback] = useState(null);
  const [handDetected, setHandDetected] = useState(false);
  const [pointing, setPointing] = useState(false);
  const [results, setResults] = useState(null);
  const [voiceEnabled, setVoiceEnabled] = useState(true);

  const speechSynthRef = useRef(null);

  // Voice synthesis
  const speak = useCallback((text) => {
    if (!voiceEnabled) return;
    
    if (speechSynthRef.current) {
      window.speechSynthesis.cancel();
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.9;
    utterance.pitch = 1;
    utterance.volume = 1;
    speechSynthRef.current = utterance;
    window.speechSynthesis.speak(utterance);
  }, [voiceEnabled]);

  // Initial welcome message
  useEffect(() => {
    speak('Welcome to Optikus. Clear vision for bright futures. Please select your test mode.');
  }, []);

  // Simulate distance detection
  const simulateDistanceDetection = useCallback(() => {
    const targetDistance = mode === '3m' ? 3.0 : 1.0;
    const randomOffset = (Math.random() - 0.5) * 0.6;
    const detectedDistance = targetDistance + randomOffset;
    setDistance(detectedDistance);
    return detectedDistance;
  }, [mode]);

  // Start test
  const startTest = (selectedMode) => {
    setMode(selectedMode);
    setCurrentPhase('calibration');
    const target = selectedMode === '3m' ? '3 meters' : '1 meter';
    speak(`Please stand ${target} from the screen. We will calibrate your distance.`);
  };

  // Calibration phase
  useEffect(() => {
    if (currentPhase !== 'calibration' || !mode) return;

    let consecutiveFrames = 0;
    const requiredFrames = 60;
    const targetDistance = mode === '3m' ? 3.0 : 1.0;
    const tolerance = mode === '3m' ? 0.3 : 0.2;

    const calibrationInterval = setInterval(() => {
      const detected = simulateDistanceDetection();
      
      if (Math.abs(detected - targetDistance) <= tolerance) {
        consecutiveFrames++;
        if (consecutiveFrames >= requiredFrames) {
          setCalibrated(true);
          setCurrentPhase('pre-test');
          speak('Distance calibrated. Can you see this letter clearly? Point at YES to continue.');
          clearInterval(calibrationInterval);
        }
      } else {
        consecutiveFrames = 0;
      }
    }, 33);

    return () => clearInterval(calibrationInterval);
  }, [currentPhase, mode, simulateDistanceDetection, speak]);

  // Generate options for a letter
  const generateOptions = (correctLetter, allLetters) => {
    const opts = [correctLetter];
    const available = allLetters.filter(l => l !== correctLetter);
    
    while (opts.length < 4 && available.length > 0) {
      const randomIndex = Math.floor(Math.random() * available.length);
      opts.push(available.splice(randomIndex, 1)[0]);
    }
    
    const extraLetters = ['A', 'B', 'C', 'D', 'E', 'F', 'L', 'O', 'P', 'T', 'Z'];
    while (opts.length < 4) {
      const random = extraLetters[Math.floor(Math.random() * extraLetters.length)];
      if (!opts.includes(random)) opts.push(random);
    }
    
    return opts.sort(() => Math.random() - 0.5);
  };

  // Start letter sequence
  const startLetterSequence = () => {
    setCurrentPhase('testing');
    setCurrentLine(0);
    showNextLetter(0);
  };

  const showNextLetter = (lineIndex) => {
    if (lineIndex >= SNELLEN_LINES.length) {
      finishTest();
      return;
    }

    const lineData = SNELLEN_LINES[lineIndex];
    const randomLetter = lineData.letters[Math.floor(Math.random() * lineData.letters.length)];
    const opts = generateOptions(randomLetter, lineData.letters);
    
    setCurrentLine(lineIndex);
    setCurrentLetter(randomLetter);
    setOptions(opts);
    setHoveredOption(null);
    setHoverProgress(0);
    
    speak('Move your hand to select the letter you see');
  };

  // Simulate hand gesture detection
  useEffect(() => {
    if (currentPhase !== 'testing' || !currentLetter) return;

    let hoverTime = 0;
    const hoverThreshold = 700;

    const gestureInterval = setInterval(() => {
      const handPresent = Math.random() > 0.3;
      setHandDetected(handPresent);
      
      if (handPresent) {
        const isPointing = Math.random() > 0.4;
        setPointing(isPointing);
        
        if (isPointing) {
          const hoveredIdx = Math.floor(Math.random() * options.length);
          setHoveredOption(hoveredIdx);
          
          hoverTime += 33;
          const progress = Math.min(hoverTime / hoverThreshold, 1);
          setHoverProgress(progress);
          
          if (progress >= 1) {
            handleSelection(options[hoveredIdx]);
            clearInterval(gestureInterval);
          }
        } else {
          hoverTime = 0;
          setHoverProgress(0);
        }
      } else {
        hoverTime = 0;
        setHoverProgress(0);
        setHoveredOption(null);
      }
    }, 33);

    return () => clearInterval(gestureInterval);
  }, [currentPhase, currentLetter, options]);

  const handleSelection = (selected) => {
    const correct = selected === currentLetter;
    
    setResponses(prev => [...prev, {
      line: currentLine,
      shown: currentLetter,
      selected,
      correct,
      vision: SNELLEN_LINES[currentLine].vision
    }]);

    if (correct) {
      setFeedback('correct');
      speak('Correct!');
      
      setTimeout(() => {
        setFeedback(null);
        if (currentLine < SNELLEN_LINES.length - 1) {
          showNextLetter(currentLine + 1);
        } else {
          speak('Perfect! All lines completed!');
          finishTest();
        }
      }, 1500);
    } else {
      setFeedback('incorrect');
      speak('Test complete.');
      
      setTimeout(() => {
        finishTest();
      }, 1500);
    }
  };

  const finishTest = () => {
    setCurrentPhase('results');
    
    const lastCorrect = responses.filter(r => r.correct).length;
    const finalVision = lastCorrect > 0 
      ? SNELLEN_LINES[lastCorrect - 1].vision 
      : '20/200+';
    
    const accuracy = responses.length > 0 
      ? Math.round((responses.filter(r => r.correct).length / responses.length) * 100)
      : 0;
    
    setResults({
      vision: finalVision,
      accuracy,
      linesCompleted: lastCorrect,
      totalLines: responses.length,
      recommendations: generateRecommendations(finalVision)
    });
    
    speak(`Test complete. Your visual acuity is ${finalVision}`);
  };

  const generateRecommendations = (vision) => {
    const acuity = parseInt(vision.split('/')[1]);
    
    if (acuity <= 20) {
      return 'Excellent vision! Continue regular eye checkups.';
    } else if (acuity <= 40) {
      return 'Good vision. Consider an eye exam if you experience strain.';
    } else if (acuity <= 100) {
      return 'Reduced vision detected. Please schedule an eye examination.';
    } else {
      return 'Significant vision impairment detected. Please see an eye care professional soon.';
    }
  };

  const resetTest = () => {
    setMode(null);
    setCurrentPhase('welcome');
    setCalibrated(false);
    setCurrentLine(0);
    setCurrentLetter(null);
    setOptions([]);
    setResponses([]);
    setResults(null);
    setFeedback(null);
    speak('Welcome back. Please select your test mode.');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-teal-900 to-emerald-900 relative overflow-hidden">
      {/* Animated Background Pattern */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute top-20 left-20 w-64 h-64 bg-teal-400 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute bottom-20 right-20 w-96 h-96 bg-emerald-400 rounded-full blur-3xl animate-pulse delay-1000"></div>
      </div>

      {/* Header */}
      <div className="relative z-10 bg-slate-900/60 backdrop-blur-md border-b border-teal-700/30">
        <div className="container mx-auto px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-br from-teal-400 to-emerald-500 p-2 rounded-xl">
              <Eye className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">Optikus</h1>
              <p className="text-xs text-teal-300">Clear Vision for Bright Futures</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <button
              onClick={() => setVoiceEnabled(!voiceEnabled)}
              className={`p-3 rounded-xl transition-all ${
                voiceEnabled 
                  ? 'bg-teal-500/20 text-teal-300 border border-teal-500/30' 
                  : 'bg-slate-800/50 text-slate-500 border border-slate-700/30'
              }`}
            >
              {voiceEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
            </button>
            
            <div className="flex items-center gap-3 bg-slate-800/50 px-4 py-2 rounded-xl border border-slate-700/30">
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${handDetected ? 'bg-teal-400 animate-pulse' : 'bg-slate-600'}`} />
                <Hand className={`w-4 h-4 ${handDetected ? 'text-teal-300' : 'text-slate-500'}`} />
              </div>
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${pointing ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'}`} />
                <span className="text-xs font-medium text-slate-300">Pointing</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="relative z-10 pt-16 pb-12 px-4 container mx-auto">
        {/* Welcome/Mode Selection */}
        {currentPhase === 'welcome' && (
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-12">
              <h2 className="text-5xl font-bold text-white mb-4">
                AI-Powered Vision Test
              </h2>
              <p className="text-xl text-teal-200">
                Advanced eye care powered by artificial intelligence
              </p>
            </div>
            
            <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
              <button
                onClick={() => startTest('3m')}
                className="group bg-gradient-to-br from-slate-800/80 to-slate-900/80 backdrop-blur-sm border-2 border-teal-500/30 rounded-3xl p-10 hover:border-teal-400 transition-all transform hover:scale-105 hover:shadow-2xl hover:shadow-teal-500/20"
              >
                <div className="flex flex-col items-center">
                  <div className="bg-gradient-to-br from-teal-500 to-emerald-500 w-20 h-20 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                    <span className="text-4xl font-bold text-white">3M</span>
                  </div>
                  <h3 className="text-2xl font-bold text-white mb-2">Distance Test</h3>
                  <p className="text-teal-300 mb-4">Standard Snellen Chart</p>
                  <div className="text-sm text-slate-400">
                    • 3 meter calibration<br/>
                    • Full visual acuity assessment<br/>
                    • AI gesture recognition
                  </div>
                </div>
              </button>
              
              <button
                onClick={() => startTest('1m')}
                className="group bg-gradient-to-br from-slate-800/80 to-slate-900/80 backdrop-blur-sm border-2 border-emerald-500/30 rounded-3xl p-10 hover:border-emerald-400 transition-all transform hover:scale-105 hover:shadow-2xl hover:shadow-emerald-500/20"
              >
                <div className="flex flex-col items-center">
                  <div className="bg-gradient-to-br from-emerald-500 to-teal-500 w-20 h-20 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                    <span className="text-4xl font-bold text-white">1M</span>
                  </div>
                  <h3 className="text-2xl font-bold text-white mb-2">Near Test</h3>
                  <p className="text-emerald-300 mb-4">Close Range Assessment</p>
                  <div className="text-sm text-slate-400">
                    • 1 meter calibration<br/>
                    • Near vision testing<br/>
                    • Reading capability check
                  </div>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* Calibration Phase */}
        {currentPhase === 'calibration' && (
          <div className="max-w-3xl mx-auto">
            <div className="bg-gradient-to-br from-slate-800/80 to-slate-900/80 backdrop-blur-sm border border-teal-500/30 rounded-3xl p-16 text-center">
              <div className="mb-10">
                <div className="inline-block bg-gradient-to-br from-teal-500 to-emerald-500 px-8 py-4 rounded-2xl mb-6">
                  <div className="text-6xl font-bold text-white">
                    {distance.toFixed(1)}m
                  </div>
                </div>
                <div className="text-xl text-teal-300 mb-6">
                  Target Distance: <span className="text-white font-semibold">{mode === '3m' ? '3.0' : '1.0'}m</span>
                </div>
                <div className="w-full bg-slate-700/50 rounded-full h-3 overflow-hidden border border-slate-600">
                  <div
                    className="h-full bg-gradient-to-r from-teal-400 to-emerald-500 transition-all duration-300 relative"
                    style={{ width: `${Math.min(100, 100)}%` }}
                  >
                    <div className="absolute inset-0 bg-white/20 animate-pulse"></div>
                  </div>
                </div>
              </div>
              
              <div className="bg-slate-800/60 border border-teal-500/20 rounded-2xl p-6 mb-8">
                <p className="text-2xl text-white font-medium">
                  {Math.abs(distance - (mode === '3m' ? 3.0 : 1.0)) <= (mode === '3m' ? 0.3 : 0.2)
                    ? '✓ Perfect! Hold this position...'
                    : distance < (mode === '3m' ? 2.7 : 0.8)
                    ? `← Move back ${((mode === '3m' ? 3.0 : 1.0) - distance).toFixed(1)}m`
                    : `→ Move forward ${(distance - (mode === '3m' ? 3.0 : 1.0)).toFixed(1)}m`
                  }
                </p>
              </div>
              
              <Loader className="w-12 h-12 text-teal-400 animate-spin mx-auto" />
            </div>
          </div>
        )}

        {/* Pre-test Check */}
        {currentPhase === 'pre-test' && (
          <div className="max-w-4xl mx-auto text-center">
            <div className="bg-gradient-to-br from-slate-800/80 to-slate-900/80 backdrop-blur-sm border border-teal-500/30 rounded-3xl p-20">
              <div className="text-9xl font-bold text-white mb-16 drop-shadow-2xl" style={{ fontFamily: 'monospace', textShadow: '0 0 40px rgba(20, 184, 166, 0.5)' }}>
                E
              </div>
              
              <p className="text-3xl text-teal-200 mb-12 font-medium">
                Can you see this letter clearly?
              </p>
              
              <div className="flex gap-6 justify-center">
                <button
                  onClick={startLetterSequence}
                  className="bg-gradient-to-r from-teal-500 to-emerald-500 text-white px-16 py-6 rounded-2xl text-2xl font-bold hover:shadow-2xl hover:shadow-teal-500/50 transition-all transform hover:scale-105"
                >
                  YES
                </button>
                <button
                  onClick={finishTest}
                  className="bg-gradient-to-r from-red-500 to-rose-600 text-white px-16 py-6 rounded-2xl text-2xl font-bold hover:shadow-2xl hover:shadow-red-500/50 transition-all transform hover:scale-105"
                >
                  NO
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Testing Phase */}
        {currentPhase === 'testing' && currentLetter && (
          <div className="max-w-6xl mx-auto">
            {/* Progress */}
            <div className="bg-slate-800/60 backdrop-blur-sm border border-teal-500/30 rounded-2xl p-6 mb-8">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-bold text-teal-300 uppercase tracking-wider">
                  Line {currentLine + 1} of {SNELLEN_LINES.length}
                </span>
                <span className="text-lg font-bold text-white bg-gradient-to-r from-teal-500 to-emerald-500 px-4 py-1 rounded-lg">
                  {SNELLEN_LINES[currentLine].vision}
                </span>
              </div>
              <div className="w-full bg-slate-700/50 rounded-full h-2.5 border border-slate-600">
                <div
                  className="h-full bg-gradient-to-r from-teal-400 via-emerald-400 to-teal-500 rounded-full transition-all relative overflow-hidden"
                  style={{ width: `${((currentLine + 1) / SNELLEN_LINES.length) * 100}%` }}
                >
                  <div className="absolute inset-0 bg-white/20 animate-pulse"></div>
                </div>
              </div>
            </div>

            {/* Letter Display */}
            <div className="bg-gradient-to-br from-slate-800/80 to-slate-900/80 backdrop-blur-sm border border-teal-500/30 rounded-3xl p-20 mb-10">
              <div
                className="text-center font-bold text-white mb-12 drop-shadow-2xl"
                style={{
                  fontSize: `${SNELLEN_LINES[currentLine].fontSize}px`,
                  fontFamily: 'monospace',
                  letterSpacing: '0.15em',
                  textShadow: '0 0 40px rgba(20, 184, 166, 0.6)'
                }}
              >
                {currentLetter}
              </div>
              
              <p className="text-center text-teal-300 text-xl mb-10 font-medium">
                Point at the letter you see above
              </p>

              {/* Options Grid */}
              <div className="grid grid-cols-4 gap-6 max-w-3xl mx-auto">
                {options.map((letter, idx) => (
                  <div
                    key={idx}
                    className={`relative bg-gradient-to-br rounded-2xl p-10 text-center transition-all cursor-pointer overflow-hidden border-2 ${
                      hoveredOption === idx
                        ? 'from-teal-600/40 to-emerald-600/40 border-teal-400 shadow-2xl shadow-teal-500/50 scale-110'
                        : 'from-slate-800/60 to-slate-900/60 border-slate-700/50 hover:border-teal-500/50 hover:shadow-lg'
                    }`}
                  >
                    <div className="text-6xl font-bold text-white relative z-10" style={{ fontFamily: 'monospace' }}>
                      {letter}
                    </div>
                    
                    {hoveredOption === idx && (
                      <div className="absolute inset-0 rounded-2xl overflow-hidden">
                        <div
                          className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-teal-500/60 to-emerald-500/60 transition-all"
                          style={{ height: `${hoverProgress * 100}%` }}
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Feedback */}
            {feedback && (
              <div className="fixed inset-0 flex items-center justify-center bg-black/70 backdrop-blur-sm z-50">
                <div className={`bg-gradient-to-br rounded-3xl p-16 text-center transform ${
                  feedback === 'correct' 
                    ? 'from-teal-600 to-emerald-600 animate-bounce' 
                    : 'from-slate-800 to-slate-900 border-2 border-red-500'
                }`}>
                  {feedback === 'correct' ? (
                    <>
                      <CheckCircle className="w-28 h-28 text-white mx-auto mb-6 drop-shadow-2xl" />
                      <div className="text-5xl font-bold text-white drop-shadow-lg">Correct!</div>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-28 h-28 text-red-400 mx-auto mb-6 drop-shadow-2xl" />
                      <div className="text-5xl font-bold text-white drop-shadow-lg">Test Complete</div>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Results Phase */}
        {currentPhase === 'results' && results && (
          <div className="max-w-4xl mx-auto">
            <div className="bg-gradient-to-br from-slate-800/80 to-slate-900/80 backdrop-blur-sm border border-teal-500/30 rounded-3xl p-16">
              <div className="text-center mb-14">
                <div className="bg-gradient-to-br from-teal-500 to-emerald-500 w-24 h-24 rounded-3xl flex items-center justify-center mx-auto mb-8 shadow-2xl shadow-teal-500/50">
                  <Eye className="w-12 h-12 text-white" />
                </div>
                <h2 className="text-5xl font-bold text-white mb-6">
                  Test Complete
                </h2>
                
                <div className="inline-block bg-gradient-to-br from-teal-500 to-emerald-500 rounded-3xl px-16 py-10 mb-10 shadow-2xl shadow-teal-500/50">
                  <div className="text-lg text-teal-100 mb-3 font-medium uppercase tracking-wide">Your Visual Acuity</div>
                  <div className="text-7xl font-bold text-white">{results.vision}</div>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-6 mb-10">
                <div className="bg-gradient-to-br from-slate-700/50 to-slate-800/50 border border-teal-500/20 rounded-2xl p-8">
                  <div className="text-sm text-teal-300 mb-2 uppercase tracking-wide font-semibold">Accuracy</div>
                  <div className="text-5xl font-bold text-white">{results.accuracy}%</div>
                </div>
                
                <div className="bg-gradient-to-br from-slate-700/50 to-slate-800/50 border border-emerald-500/20 rounded-2xl p-8">
                  <div className="text-sm text-emerald-300 mb-2 uppercase tracking-wide font-semibold">Lines Completed</div>
                  <div className="text-5xl font-bold text-white">
                    {results.linesCompleted}/{results.totalLines}
                  </div>
                </div>
              </div>

              <div className="bg-gradient-to-br from-amber-500/10 to-orange-500/10 border-2 border-amber-500/30 rounded-2xl p-8 mb-10">
                <h3 className="font-bold text-amber-300 mb-3 text-lg uppercase tracking-wide">Recommendations</h3>
                <p className="text-white text-lg leading-relaxed">{results.recommendations}</p>
              </div>

              <button
                onClick={resetTest}
                className="w-full bg-gradient-to-r from-teal-500 to-emerald-500 text-white py-6 rounded-2xl text-2xl font-bold hover:shadow-2xl hover:shadow-teal-500/50 transition-all transform hover:scale-105"
              >
                Take Another Test
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default EyeSightTestApp;