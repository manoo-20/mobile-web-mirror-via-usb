import React, { useState, useEffect, useRef } from 'react';
import { DeviceInfo, AdbLogEntry } from '../types';
import { 
  ChevronLeft, 
  Circle, 
  Square, 
  Power, 
  Volume2, 
  Volume1, 
  Wifi, 
  Battery, 
  Signal, 
  Search, 
  Camera, 
  MessageSquare, 
  Phone, 
  Globe, 
  Settings, 
  Clock, 
  Calculator, 
  Image as ImageIcon,
  CheckCircle2,
  Sparkles
} from 'lucide-react';

interface PhoneSimulatorProps {
  device: DeviceInfo | null;
  isMirroring: boolean;
  onAdbCommand: (cmd: string, type: AdbLogEntry['type']) => void;
  onStartMirror: () => void;
  onStopMirror: () => void;
  injectedText: string;
}

export const PhoneSimulator: React.FC<PhoneSimulatorProps> = ({
  device,
  isMirroring,
  onAdbCommand,
  onStartMirror,
  onStopMirror,
  injectedText
}) => {
  const [activeApp, setActiveApp] = useState<string | null>(null);
  const [isLocked, setIsLocked] = useState(false);
  const [volume, setVolume] = useState(70);
  const [typedNotes, setTypedNotes] = useState('Meeting notes: Android USB Mirror prototype ready.');
  const [calcInput, setCalcInput] = useState('0');
  const [browserUrl, setBrowserUrl] = useState('https://google.com');
  const [ripples, setRipples] = useState<{ id: number; x: number; y: number }[]>([]);
  const [dragStart, setDragStart] = useState<{ x: number; y: number; time: number } | null>(null);
  const [activePage, setActivePage] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);

  // Time display
  const [currentTime, setCurrentTime] = useState('09:41');
  useEffect(() => {
    const updateTime = () => {
      const d = new Date();
      setCurrentTime(d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }));
    };
    updateTime();
    const interval = setInterval(updateTime, 10000);
    return () => clearInterval(interval);
  }, []);

  // Handle Injected Text from outside
  useEffect(() => {
    if (injectedText && isMirroring && !isLocked) {
      if (activeApp === 'notes') {
        setTypedNotes(prev => prev + ' ' + injectedText);
      } else if (activeApp === 'browser') {
        setBrowserUrl(injectedText);
      } else if (activeApp === 'calc') {
        setCalcInput(prev => (prev === '0' ? injectedText : prev + injectedText));
      } else {
        setTypedNotes(prev => prev + '\n' + injectedText);
        setActiveApp('notes');
      }
    }
  }, [injectedText]);

  // Touch Coordinates calculation
  const getCoordinates = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current || !device) return { normX: 0.5, normY: 0.5, realX: 540, realY: 1200, px: 0, py: 0 };
    const rect = containerRef.current.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const normX = Math.max(0, Math.min(1, px / rect.width));
    const normY = Math.max(0, Math.min(1, py / rect.height));
    const realX = Math.round(normX * device.screenWidth);
    const realY = Math.round(normY * device.screenHeight);
    return { normX, normY, realX, realY, px, py };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!device || !isMirroring || isLocked) return;
    const { normX, normY, realX, realY, px, py } = getCoordinates(e);
    setDragStart({ x: normX, y: normY, time: Date.now() });

    // Show ripple
    const newRipple = { id: Date.now(), x: px, y: py };
    setRipples(prev => [...prev.slice(-3), newRipple]);
    setTimeout(() => {
      setRipples(prev => prev.filter(r => r.id !== newRipple.id));
    }, 400);
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!device || !isMirroring || !dragStart || isLocked) return;
    const { normX, normY, realX, realY } = getCoordinates(e);
    const elapsed = Date.now() - dragStart.time;
    const dx = normX - dragStart.x;
    const dy = normY - dragStart.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 0.03 && elapsed > 600) {
      // Long Press
      onAdbCommand(
        `adb -s ${device.serial} shell input swipe ${Math.round(dragStart.x * device.screenWidth)} ${Math.round(dragStart.y * device.screenHeight)} ${Math.round(dragStart.x * device.screenWidth)} ${Math.round(dragStart.y * device.screenHeight)} ${elapsed}`,
        'swipe'
      );
    } else if (dist >= 0.03) {
      // Swipe / Drag
      const startRealX = Math.round(dragStart.x * device.screenWidth);
      const startRealY = Math.round(dragStart.y * device.screenHeight);
      onAdbCommand(
        `adb -s ${device.serial} shell input swipe ${startRealX} ${startRealY} ${realX} ${realY} ${Math.max(150, Math.min(elapsed, 600))}`,
        'swipe'
      );

      // Page change on home screen
      if (!activeApp) {
        if (dx < -0.1) setActivePage(1);
        if (dx > 0.1) setActivePage(0);
      }
    } else {
      // Tap
      onAdbCommand(`adb -s ${device.serial} shell input tap ${realX} ${realY}`, 'tap');
    }

    setDragStart(null);
  };

  // Hardware Controls
  const handleBack = () => {
    if (!device) return;
    onAdbCommand(`adb -s ${device.serial} shell input keyevent 4`, 'keyevent');
    if (activeApp) {
      setActiveApp(null);
    }
  };

  const handleHome = () => {
    if (!device) return;
    onAdbCommand(`adb -s ${device.serial} shell input keyevent 3`, 'keyevent');
    setActiveApp(null);
  };

  const handleRecents = () => {
    if (!device) return;
    onAdbCommand(`adb -s ${device.serial} shell input keyevent 187`, 'keyevent');
  };

  const handlePower = () => {
    if (!device) return;
    onAdbCommand(`adb -s ${device.serial} shell input keyevent 26`, 'keyevent');
    setIsLocked(prev => !prev);
  };

  const handleVolUp = () => {
    if (!device) return;
    onAdbCommand(`adb -s ${device.serial} shell input keyevent 24`, 'keyevent');
    setVolume(v => Math.min(100, v + 10));
  };

  const handleVolDown = () => {
    if (!device) return;
    onAdbCommand(`adb -s ${device.serial} shell input keyevent 25`, 'keyevent');
    setVolume(v => Math.max(0, v - 10));
  };

  // Keyboard listener
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!device || !isMirroring || isLocked) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      handleBack();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      onAdbCommand(`adb -s ${device.serial} shell input keyevent 66`, 'keyevent');
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      onAdbCommand(`adb -s ${device.serial} shell input keyevent 67`, 'keyevent');
      if (activeApp === 'notes') setTypedNotes(prev => prev.slice(0, -1));
      if (activeApp === 'calc') setCalcInput(prev => (prev.length > 1 ? prev.slice(0, -1) : '0'));
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      onAdbCommand(`adb -s ${device.serial} shell input text "${e.key}"`, 'text');
      if (activeApp === 'notes') setTypedNotes(prev => prev + e.key);
      if (activeApp === 'calc') setCalcInput(prev => (prev === '0' ? e.key : prev + e.key));
    }
  };

  return (
    <div className="flex flex-col items-center select-none">
      {/* Phone Mockup Frame */}
      <div 
        className="relative w-[340px] h-[690px] bg-black rounded-[42px] p-3 shadow-2xl border-4 border-slate-700 ring-1 ring-slate-600/50 flex flex-col justify-between overflow-hidden"
        id="phoneFrameMockup"
      >
        {/* Top Speaker & Hole-Punch Camera */}
        <div className="absolute top-3 left-1/2 -translate-x-1/2 w-14 h-1 bg-slate-800 rounded-full z-30" />
        <div className="absolute top-5 left-1/2 -translate-x-1/2 w-3.5 h-3.5 bg-slate-950 rounded-full border border-slate-800 z-30 flex items-center justify-center">
          <div className="w-1.5 h-1.5 bg-indigo-950 rounded-full" />
        </div>

        {/* Status Bar */}
        <div className="w-full flex items-center justify-between px-6 pt-3 pb-1 text-slate-200 text-xs font-semibold z-20">
          <span>{currentTime}</span>
          <div className="flex items-center gap-1.5 text-xs">
            <Signal className="w-3.5 h-3.5" />
            <Wifi className="w-3.5 h-3.5" />
            <div className="flex items-center gap-0.5">
              <span>{device?.batteryLevel || '85%'}</span>
              <Battery className="w-3.5 h-3.5 fill-current" />
            </div>
          </div>
        </div>

        {/* Screen Viewport */}
        <div
          ref={containerRef}
          tabIndex={0}
          onMouseDown={handleMouseDown}
          onMouseUp={handleMouseUp}
          onKeyDown={handleKeyDown}
          className="relative flex-1 w-full bg-slate-900 rounded-[30px] overflow-hidden cursor-crosshair focus:outline-none focus:ring-2 focus:ring-blue-500/80 transition-all flex flex-col"
          title="Click to tap, drag to swipe, focus to type with your keyboard"
          id="simulatedScreen"
        >
          {/* Ripples */}
          {ripples.map(r => (
            <div
              key={r.id}
              className="absolute pointer-events-none w-8 h-8 rounded-full border-2 border-blue-400 bg-blue-500/30 animate-ping -translate-x-1/2 -translate-y-1/2 z-40"
              style={{ left: r.x, top: r.y }}
            />
          ))}

          {/* Locked State */}
          {isLocked ? (
            <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center text-slate-300 p-6 z-30">
              <Power className="w-12 h-12 text-slate-600 mb-4" />
              <h4 className="text-lg font-bold text-white mb-1">Screen Locked</h4>
              <p className="text-xs text-slate-400 text-center">Press Power or Tap to wake up</p>
            </div>
          ) : !device || device.state === 'disconnected' ? (
            /* Disconnected State */
            <div className="absolute inset-0 bg-slate-950 flex flex-col items-center justify-center p-6 text-center z-20">
              <div className="w-16 h-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-3xl mb-4 shadow-inner">
                🔌
              </div>
              <h3 className="text-base font-bold text-slate-100 mb-1">No USB Device Detected</h3>
              <p className="text-xs text-slate-400 mb-6 leading-relaxed">
                Connect your Android phone to the PC via USB and enable USB debugging.
              </p>
              <div className="w-full bg-slate-900/80 border border-slate-800 rounded-xl p-3 text-left space-y-2">
                <div className="text-[11px] text-slate-300 flex items-center gap-2">
                  <span className="w-4 h-4 rounded-full bg-blue-600/30 text-blue-400 font-bold text-[10px] flex items-center justify-center">1</span>
                  Plug USB into laptop
                </div>
                <div className="text-[11px] text-slate-300 flex items-center gap-2">
                  <span className="w-4 h-4 rounded-full bg-blue-600/30 text-blue-400 font-bold text-[10px] flex items-center justify-center">2</span>
                  Developer Options → USB Debugging
                </div>
                <div className="text-[11px] text-slate-300 flex items-center gap-2">
                  <span className="w-4 h-4 rounded-full bg-blue-600/30 text-blue-400 font-bold text-[10px] flex items-center justify-center">3</span>
                  Tap "Allow" on phone prompt
                </div>
              </div>
            </div>
          ) : device.state === 'unauthorized' ? (
            /* Unauthorized State */
            <div className="absolute inset-0 bg-slate-950 flex flex-col items-center justify-center p-6 text-center z-20">
              <div className="w-14 h-14 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center text-2xl mb-3">
                ⚠️
              </div>
              <h3 className="text-sm font-bold text-amber-200 mb-1">Authorize USB Debugging</h3>
              <p className="text-xs text-slate-400 mb-4">
                Unlock your phone and tap <b>"Allow USB debugging"</b> on the screen.
              </p>
            </div>
          ) : !isMirroring ? (
            /* Ready / Standby State */
            <div className="absolute inset-0 bg-gradient-to-b from-slate-900 to-slate-950 flex flex-col items-center justify-center p-6 text-center z-20">
              <div className="w-14 h-14 rounded-2xl bg-blue-600/20 text-blue-400 flex items-center justify-center mb-3 border border-blue-500/30">
                <Sparkles className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-slate-100 mb-1">{device.model} Ready</h3>
              <p className="text-xs text-slate-400 mb-6">
                USB Connected & Authorized (Android {device.androidVersion})
              </p>
              <button
                onClick={onStartMirror}
                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 active:scale-95 text-white text-xs font-bold rounded-xl shadow-lg shadow-blue-600/30 transition-all flex items-center gap-2"
              >
                START MIRRORING
              </button>
            </div>
          ) : (
            /* Active Live Screen / Interactive OS */
            <div className="relative w-full h-full flex flex-col justify-between p-3 bg-gradient-to-b from-slate-900 via-indigo-950/40 to-slate-950">
              {/* App Content or Home Screen */}
              {activeApp === 'settings' ? (
                <div className="flex-1 bg-slate-900 rounded-2xl p-4 text-slate-100 flex flex-col overflow-y-auto">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-3">
                    <h3 className="font-bold text-sm">Settings</h3>
                    <span className="text-[10px] text-blue-400 font-mono">Pixel 6a</span>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="p-2.5 bg-slate-800/80 rounded-xl flex justify-between items-center">
                      <span>USB Debugging</span>
                      <span className="text-emerald-400 font-semibold text-[11px]">Enabled (Active)</span>
                    </div>
                    <div className="p-2.5 bg-slate-800/80 rounded-xl flex justify-between items-center">
                      <span>Android Version</span>
                      <span className="text-slate-300 font-mono">{device.androidVersion}</span>
                    </div>
                    <div className="p-2.5 bg-slate-800/80 rounded-xl flex justify-between items-center">
                      <span>Resolution</span>
                      <span className="text-slate-300 font-mono">{device.screenWidth}x{device.screenHeight}</span>
                    </div>
                    <div className="p-2.5 bg-slate-800/80 rounded-xl flex justify-between items-center">
                      <span>Volume</span>
                      <span className="text-blue-400 font-semibold">{volume}%</span>
                    </div>
                  </div>
                </div>
              ) : activeApp === 'notes' ? (
                <div className="flex-1 bg-slate-900 rounded-2xl p-4 text-slate-100 flex flex-col">
                  <h3 className="font-bold text-sm pb-2 border-b border-slate-800 mb-2">Scratchpad / Notes</h3>
                  <textarea
                    value={typedNotes}
                    onChange={(e) => setTypedNotes(e.target.value)}
                    className="flex-1 bg-slate-950/60 border border-slate-800 rounded-xl p-3 text-xs text-slate-200 outline-none resize-none font-mono focus:border-blue-500"
                    placeholder="Type with your keyboard or send text..."
                  />
                  <span className="text-[10px] text-slate-500 mt-2">Live sync with ADB text events</span>
                </div>
              ) : activeApp === 'calc' ? (
                <div className="flex-1 bg-slate-900 rounded-2xl p-4 text-slate-100 flex flex-col justify-between">
                  <div className="text-right text-2xl font-mono py-4 border-b border-slate-800 pr-2">
                    {calcInput}
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-xs font-bold text-center">
                    {['C', '±', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '-', '1', '2', '3', '+', '0', '.', '='].map((btn) => (
                      <button
                        key={btn}
                        onClick={() => {
                          if (btn === 'C') setCalcInput('0');
                          else if (btn === '=') {
                            try {
                              const sanitized = calcInput.replace(/×/g, '*').replace(/÷/g, '/');
                              // eslint-disable-next-line no-eval
                              setCalcInput(String(eval(sanitized)));
                            } catch {
                              setCalcInput('Err');
                            }
                          } else {
                            setCalcInput(prev => (prev === '0' ? btn : prev + btn));
                          }
                        }}
                        className="p-3 bg-slate-800 hover:bg-slate-700 active:scale-95 rounded-xl transition-all"
                      >
                        {btn}
                      </button>
                    ))}
                  </div>
                </div>
              ) : activeApp === 'browser' ? (
                <div className="flex-1 bg-slate-900 rounded-2xl p-3 text-slate-100 flex flex-col">
                  <div className="flex items-center gap-2 bg-slate-800 px-3 py-1.5 rounded-xl mb-3 text-xs">
                    <Globe className="w-3.5 h-3.5 text-blue-400" />
                    <input
                      value={browserUrl}
                      onChange={(e) => setBrowserUrl(e.target.value)}
                      className="bg-transparent text-slate-200 outline-none w-full text-xs font-mono"
                    />
                  </div>
                  <div className="flex-1 bg-slate-950 rounded-xl p-4 flex flex-col items-center justify-center text-center">
                    <Globe className="w-10 h-10 text-blue-500/50 mb-2 animate-pulse" />
                    <span className="text-xs font-semibold text-slate-300">Local Web Mirror Active</span>
                    <span className="text-[10px] text-slate-500 mt-1">scrcpy low latency USB stream</span>
                  </div>
                </div>
              ) : (
                /* Home Screen */
                <div className="flex-1 flex flex-col justify-between py-2">
                  {/* Google Search Widget */}
                  <div className="w-full bg-slate-800/70 backdrop-blur border border-slate-700/50 rounded-2xl p-2.5 flex items-center justify-between text-xs text-slate-400 shadow-md">
                    <div className="flex items-center gap-2">
                      <Search className="w-3.5 h-3.5 text-blue-400" />
                      <span>Search apps & web...</span>
                    </div>
                    <span className="text-[10px] font-bold text-slate-500">Google</span>
                  </div>

                  {/* App Grid */}
                  <div className="grid grid-cols-4 gap-y-4 gap-x-2 py-4">
                    <button
                      onClick={() => setActiveApp('settings')}
                      className="flex flex-col items-center gap-1 group active:scale-90 transition-transform"
                    >
                      <div className="w-12 h-12 rounded-2xl bg-slate-700/80 border border-slate-600 flex items-center justify-center text-slate-200 shadow-md group-hover:bg-slate-600">
                        <Settings className="w-6 h-6" />
                      </div>
                      <span className="text-[10px] text-slate-300 font-medium">Settings</span>
                    </button>

                    <button
                      onClick={() => setActiveApp('notes')}
                      className="flex flex-col items-center gap-1 group active:scale-90 transition-transform"
                    >
                      <div className="w-12 h-12 rounded-2xl bg-amber-600/80 border border-amber-500 flex items-center justify-center text-white shadow-md group-hover:bg-amber-500">
                        <MessageSquare className="w-6 h-6" />
                      </div>
                      <span className="text-[10px] text-slate-300 font-medium">Notes</span>
                    </button>

                    <button
                      onClick={() => setActiveApp('calc')}
                      className="flex flex-col items-center gap-1 group active:scale-90 transition-transform"
                    >
                      <div className="w-12 h-12 rounded-2xl bg-emerald-600/80 border border-emerald-500 flex items-center justify-center text-white shadow-md group-hover:bg-emerald-500">
                        <Calculator className="w-6 h-6" />
                      </div>
                      <span className="text-[10px] text-slate-300 font-medium">Calculator</span>
                    </button>

                    <button
                      onClick={() => setActiveApp('browser')}
                      className="flex flex-col items-center gap-1 group active:scale-90 transition-transform"
                    >
                      <div className="w-12 h-12 rounded-2xl bg-blue-600/80 border border-blue-500 flex items-center justify-center text-white shadow-md group-hover:bg-blue-500">
                        <Globe className="w-6 h-6" />
                      </div>
                      <span className="text-[10px] text-slate-300 font-medium">Chrome</span>
                    </button>
                  </div>

                  {/* Dock */}
                  <div className="bg-slate-800/60 backdrop-blur border border-slate-700/50 rounded-2xl p-2.5 flex items-center justify-around shadow-lg">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center text-white cursor-pointer hover:scale-105 transition-transform">
                      <Phone className="w-5 h-5" />
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-blue-500 flex items-center justify-center text-white cursor-pointer hover:scale-105 transition-transform">
                      <MessageSquare className="w-5 h-5" />
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-red-500 flex items-center justify-center text-white cursor-pointer hover:scale-105 transition-transform">
                      <Camera className="w-5 h-5" />
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-purple-500 flex items-center justify-center text-white cursor-pointer hover:scale-105 transition-transform">
                      <ImageIcon className="w-5 h-5" />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom Gesture Bar */}
        <div className="w-full flex justify-center py-1 z-20">
          <div className="w-24 h-1 bg-slate-500/60 rounded-full" />
        </div>
      </div>

      {/* Android Hardware Navigation Controls */}
      <div className="mt-4 flex items-center gap-2 bg-slate-800/90 border border-slate-700/80 p-2 rounded-2xl shadow-lg backdrop-blur">
        <button
          onClick={handleBack}
          className="flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl hover:bg-slate-700 text-slate-300 hover:text-white transition-all active:scale-95 text-[11px] font-semibold"
          title="Back (KeyCode 4)"
          id="btnBackAdb"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
        <button
          onClick={handleHome}
          className="flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl hover:bg-slate-700 text-slate-300 hover:text-white transition-all active:scale-95 text-[11px] font-semibold"
          title="Home (KeyCode 3)"
          id="btnHomeAdb"
        >
          <Circle className="w-4 h-4" />
          <span>Home</span>
        </button>
        <button
          onClick={handleRecents}
          className="flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl hover:bg-slate-700 text-slate-300 hover:text-white transition-all active:scale-95 text-[11px] font-semibold"
          title="Recents (KeyCode 187)"
          id="btnRecentsAdb"
        >
          <Square className="w-4 h-4" />
          <span>Recent</span>
        </button>
        <div className="w-px h-6 bg-slate-700 mx-1" />
        <button
          onClick={handlePower}
          className="flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl hover:bg-slate-700 text-slate-300 hover:text-white transition-all active:scale-95 text-[11px] font-semibold"
          title="Power / Lock (KeyCode 26)"
          id="btnPowerAdb"
        >
          <Power className="w-4 h-4 text-rose-400" />
          <span>Power</span>
        </button>
        <button
          onClick={handleVolUp}
          className="flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl hover:bg-slate-700 text-slate-300 hover:text-white transition-all active:scale-95 text-[11px] font-semibold"
          title="Volume Up (KeyCode 24)"
          id="btnVolUpAdb"
        >
          <Volume2 className="w-4 h-4 text-blue-400" />
          <span>Vol +</span>
        </button>
        <button
          onClick={handleVolDown}
          className="flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl hover:bg-slate-700 text-slate-300 hover:text-white transition-all active:scale-95 text-[11px] font-semibold"
          title="Volume Down (KeyCode 25)"
          id="btnVolDownAdb"
        >
          <Volume1 className="w-4 h-4 text-blue-400" />
          <span>Vol -</span>
        </button>
      </div>
    </div>
  );
};
