import React, { useState } from 'react';
import { DeviceInfo, AdbLogEntry } from './types';
import { PhoneSimulator } from './components/PhoneSimulator';
import { AdbLogViewer } from './components/AdbLogViewer';
import { ProjectFilesViewer } from './components/ProjectFilesViewer';
import { 
  Smartphone, 
  Play, 
  Square, 
  Terminal, 
  Code2, 
  BookOpen, 
  Send, 
  Zap, 
  Usb, 
  ShieldCheck, 
  Activity,
  CheckCircle2,
  AlertTriangle,
  RotateCw
} from 'lucide-react';

const MOCK_DEVICES: Record<string, DeviceInfo> = {
  pixel6a: {
    serial: '26181JEGR02778',
    model: 'Pixel 6a',
    androidVersion: '14 (API 34)',
    batteryLevel: '88%',
    screenWidth: 1080,
    screenHeight: 2400,
    state: 'device',
    usbConnected: true
  },
  galaxys23: {
    serial: 'R5CW10AZ8XJ',
    model: 'Galaxy S23',
    androidVersion: '14 (OneUI 6.1)',
    batteryLevel: '94%',
    screenWidth: 1080,
    screenHeight: 2340,
    state: 'device',
    usbConnected: true
  },
  unauthorized: {
    serial: 'ZY3223L8N7',
    model: 'Moto G54',
    androidVersion: '13',
    batteryLevel: '52%',
    screenWidth: 1080,
    screenHeight: 2400,
    state: 'unauthorized',
    usbConnected: true
  },
  disconnected: {
    serial: '',
    model: 'None',
    androidVersion: 'N/A',
    batteryLevel: '0%',
    screenWidth: 1080,
    screenHeight: 2400,
    state: 'disconnected',
    usbConnected: false
  }
};

export default function App() {
  const [selectedDeviceKey, setSelectedDeviceKey] = useState<string>('pixel6a');
  const [isMirroring, setIsMirroring] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'mirror' | 'files' | 'guide'>('mirror');
  const [injectedText, setInjectedText] = useState<string>('');
  const [textInputVal, setTextInputVal] = useState<string>('');
  const [logs, setLogs] = useState<AdbLogEntry[]>([
    {
      id: '1',
      timestamp: new Date().toLocaleTimeString(),
      command: 'adb devices -l',
      type: 'query',
      status: 'success'
    },
    {
      id: '2',
      timestamp: new Date().toLocaleTimeString(),
      command: 'adb -s 26181JEGR02778 shell getprop ro.product.model',
      type: 'query',
      status: 'success'
    },
    {
      id: '3',
      timestamp: new Date().toLocaleTimeString(),
      command: 'scrcpy -s 26181JEGR02778 --max-size 1080 --video-bit-rate 8M --stay-awake',
      type: 'system',
      status: 'success'
    }
  ]);

  const activeDevice = MOCK_DEVICES[selectedDeviceKey];

  const logAdb = (command: string, type: AdbLogEntry['type']) => {
    const entry: AdbLogEntry = {
      id: Math.random().toString(36).substring(7),
      timestamp: new Date().toLocaleTimeString(),
      command,
      type,
      status: 'success'
    };
    setLogs(prev => [entry, ...prev.slice(0, 49)]);
  };

  const handleStartMirror = () => {
    if (!activeDevice || activeDevice.state !== 'device') return;
    setIsMirroring(true);
    logAdb(`scrcpy -s ${activeDevice.serial} --max-size 1080 --video-bit-rate 8M --max-fps 60`, 'system');
  };

  const handleStopMirror = () => {
    setIsMirroring(false);
    logAdb(`scrcpy stopped for ${activeDevice?.serial || 'device'}`, 'system');
  };

  const handleSendText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInputVal.trim() || !activeDevice) return;
    setInjectedText(textInputVal);
    logAdb(`adb -s ${activeDevice.serial} shell input text "${textInputVal}"`, 'text');
    setTextInputVal('');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Top Header Bar */}
      <header className="border-b border-slate-800/80 bg-slate-900/70 backdrop-blur sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-lg shadow-blue-600/30">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-base tracking-tight text-white">Android USB Mirror</h1>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  Windows + ADB + scrcpy
                </span>
              </div>
              <p className="text-xs text-slate-400">Web-based interactive Android phone control via USB</p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center bg-slate-950 border border-slate-800 rounded-xl p-1 gap-1">
            <button
              onClick={() => setActiveTab('mirror')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                activeTab === 'mirror'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Live Dashboard</span>
            </button>
            <button
              onClick={() => setActiveTab('files')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                activeTab === 'files'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Windows Project Files</span>
            </button>
            <button
              onClick={() => setActiveTab('guide')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                activeTab === 'guide'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Quick Setup</span>
            </button>
          </div>

          {/* Mirror Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleStartMirror}
              disabled={isMirroring || activeDevice.state !== 'device'}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold rounded-xl shadow-md transition-all flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>START MIRRORING</span>
            </button>
            <button
              onClick={handleStopMirror}
              disabled={!isMirroring}
              className="px-3.5 py-2 bg-slate-800 hover:bg-rose-600/80 disabled:opacity-40 disabled:cursor-not-allowed text-slate-200 hover:text-white text-xs font-bold rounded-xl border border-slate-700 transition-all flex items-center gap-1.5"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>STOP</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Layout Area */}
      <main className="max-w-7xl mx-auto px-4 py-6 flex-1 w-full">
        {activeTab === 'mirror' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left / Center Column: Phone Mockup & Navigation Controls */}
            <div className="lg:col-span-5 flex flex-col items-center justify-center bg-slate-900/60 border border-slate-800/80 rounded-3xl p-6 shadow-xl backdrop-blur">
              <PhoneSimulator
                device={activeDevice}
                isMirroring={isMirroring}
                onAdbCommand={logAdb}
                onStartMirror={handleStartMirror}
                onStopMirror={handleStopMirror}
                injectedText={injectedText}
              />
            </div>

            {/* Right Column: Controls, Telemetry & Diagnostics */}
            <div className="lg:col-span-7 space-y-5">
              {/* Device Status & Selector Banner */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-lg">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800">
                  <div>
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                      Active USB Target
                    </span>
                    <h2 className="text-lg font-bold text-white flex items-center gap-2">
                      {activeDevice.model}
                      {activeDevice.state === 'device' && (
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 font-medium border border-emerald-500/20">
                          Authorized & Connected
                        </span>
                      )}
                      {activeDevice.state === 'unauthorized' && (
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-400 font-medium border border-amber-500/20">
                          Unauthorized (Tap Prompt on Phone)
                        </span>
                      )}
                      {activeDevice.state === 'disconnected' && (
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-700 text-slate-400 font-medium">
                          No USB Device
                        </span>
                      )}
                    </h2>
                  </div>

                  {/* Device State Switcher for Sandbox Testing */}
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-400">Simulate:</span>
                    <select
                      value={selectedDeviceKey}
                      onChange={(e) => {
                        setSelectedDeviceKey(e.target.value);
                        logAdb(`Device state switched to: ${e.target.value}`, 'system');
                      }}
                      className="bg-slate-950 border border-slate-700 text-slate-200 text-xs rounded-xl px-3 py-1.5 outline-none focus:border-blue-500 font-medium"
                    >
                      <option value="pixel6a">Pixel 6a (Connected)</option>
                      <option value="galaxys23">Galaxy S23 (Connected)</option>
                      <option value="unauthorized">Moto G54 (Unauthorized)</option>
                      <option value="disconnected">Unplugged (Disconnected)</option>
                    </select>
                  </div>
                </div>

                {/* Info Specs Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4">
                  <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800/80">
                    <span className="text-[10px] text-slate-400 block font-medium">Serial Number</span>
                    <span className="text-xs font-mono font-semibold text-slate-200 truncate block">
                      {activeDevice.serial || 'N/A'}
                    </span>
                  </div>
                  <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800/80">
                    <span className="text-[10px] text-slate-400 block font-medium">Android Version</span>
                    <span className="text-xs font-semibold text-slate-200 truncate block">
                      {activeDevice.androidVersion}
                    </span>
                  </div>
                  <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800/80">
                    <span className="text-[10px] text-slate-400 block font-medium">Resolution</span>
                    <span className="text-xs font-mono font-semibold text-slate-200 truncate block">
                      {activeDevice.screenWidth} × {activeDevice.screenHeight}
                    </span>
                  </div>
                  <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800/80">
                    <span className="text-[10px] text-slate-400 block font-medium">Battery</span>
                    <span className="text-xs font-semibold text-emerald-400 truncate block">
                      {activeDevice.batteryLevel}
                    </span>
                  </div>
                </div>
              </div>

              {/* Status Verification Checklist */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-lg">
                <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-3">
                  Connection Pipeline
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className={`p-3 rounded-xl border flex items-center gap-3 ${
                    activeDevice.usbConnected
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                      : 'bg-slate-950 border-slate-800 text-slate-500'
                  }`}>
                    <Usb className="w-5 h-5 shrink-0" />
                    <div>
                      <div className="text-xs font-bold">USB Cable</div>
                      <div className="text-[10px] text-slate-400">
                        {activeDevice.usbConnected ? 'Connected & Detected' : 'Unplugged'}
                      </div>
                    </div>
                  </div>

                  <div className={`p-3 rounded-xl border flex items-center gap-3 ${
                    activeDevice.state === 'device'
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                      : activeDevice.state === 'unauthorized'
                      ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                      : 'bg-slate-950 border-slate-800 text-slate-500'
                  }`}>
                    <ShieldCheck className="w-5 h-5 shrink-0" />
                    <div>
                      <div className="text-xs font-bold">ADB Authorized</div>
                      <div className="text-[10px] text-slate-400">
                        {activeDevice.state === 'device'
                          ? 'RSA Key Approved'
                          : activeDevice.state === 'unauthorized'
                          ? 'Pending Prompt'
                          : 'Not Connected'}
                      </div>
                    </div>
                  </div>

                  <div className={`p-3 rounded-xl border flex items-center gap-3 ${
                    isMirroring
                      ? 'bg-blue-500/10 border-blue-500/30 text-blue-400'
                      : 'bg-slate-950 border-slate-800 text-slate-500'
                  }`}>
                    <Activity className="w-5 h-5 shrink-0" />
                    <div>
                      <div className="text-xs font-bold">scrcpy Engine</div>
                      <div className="text-[10px] text-slate-400">
                        {isMirroring ? 'Active (Low Latency)' : 'Stopped'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Text Injection & Keyboard Dispatch Box */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-lg">
                <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                  Text & Keyboard Injection
                </h3>
                <p className="text-xs text-slate-400 mb-3">
                  Click inside the phone screen to type directly, or paste a long string/URL below:
                </p>
                <form onSubmit={handleSendText} className="flex gap-2">
                  <input
                    type="text"
                    value={textInputVal}
                    onChange={(e) => setTextInputVal(e.target.value)}
                    placeholder="Type or paste text to send via ADB..."
                    className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-200 outline-none focus:border-blue-500 font-sans"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 transition-all flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send</span>
                  </button>
                </form>
              </div>

              {/* Live ADB Command Telemetry Viewer */}
              <AdbLogViewer logs={logs} onClearLogs={() => setLogs([])} />
            </div>
          </div>
        )}

        {activeTab === 'files' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-white">Windows Project Source Code</h2>
                <p className="text-xs text-slate-400">
                  Ready-to-run files generated for your Windows machine.
                </p>
              </div>
            </div>
            <ProjectFilesViewer />
          </div>
        )}

        {activeTab === 'guide' && (
          <div className="max-w-3xl mx-auto space-y-6 py-4">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
              <h2 className="text-lg font-bold text-white mb-2 flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-blue-400" />
                Windows 3-Step Setup Instructions
              </h2>
              <p className="text-xs text-slate-400 mb-6">
                Follow these exact steps to mirror and control your Android phone from your Windows PC in under 2 minutes:
              </p>

              <div className="space-y-6">
                {/* Step 1 */}
                <div className="flex gap-4">
                  <div className="w-8 h-8 rounded-full bg-blue-600/20 text-blue-400 border border-blue-500/30 flex items-center justify-center font-bold text-sm shrink-0">
                    1
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white mb-1">Enable USB Debugging on Phone</h3>
                    <p className="text-xs text-slate-400 leading-relaxed mb-2">
                      Open <b>Settings → About Phone</b> and tap <b>Build Number</b> 7 times until you see "You are now a developer!". Then open <b>Settings → System → Developer Options</b> and toggle <b>USB Debugging</b> to ON.
                    </p>
                  </div>
                </div>

                {/* Step 2 */}
                <div className="flex gap-4">
                  <div className="w-8 h-8 rounded-full bg-blue-600/20 text-blue-400 border border-blue-500/30 flex items-center justify-center font-bold text-sm shrink-0">
                    2
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white mb-1">Connect USB Cable & Allow RSA Key</h3>
                    <p className="text-xs text-slate-400 leading-relaxed mb-2">
                      Plug your phone into your laptop via USB. A dialog box <b>"Allow USB debugging?"</b> will appear on your phone. Check <i>"Always allow from this computer"</i> and tap <b>Allow</b>.
                    </p>
                  </div>
                </div>

                {/* Step 3 */}
                <div className="flex gap-4">
                  <div className="w-8 h-8 rounded-full bg-blue-600/20 text-blue-400 border border-blue-500/30 flex items-center justify-center font-bold text-sm shrink-0">
                    3
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white mb-1">Run start.bat</h3>
                    <p className="text-xs text-slate-400 leading-relaxed mb-2">
                      Double-click <b>start.bat</b> in the project folder. It will check Python, ADB, and scrcpy, start the local server, and open <b>http://localhost:5000</b> in your browser automatically!
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
