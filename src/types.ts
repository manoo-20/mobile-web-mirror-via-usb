export interface DeviceInfo {
  serial: string;
  model: string;
  androidVersion: string;
  batteryLevel: string;
  screenWidth: number;
  screenHeight: number;
  state: 'device' | 'unauthorized' | 'offline' | 'disconnected';
  usbConnected: boolean;
}

export interface AdbLogEntry {
  id: string;
  timestamp: string;
  command: string;
  type: 'tap' | 'swipe' | 'keyevent' | 'text' | 'query' | 'system';
  status: 'success' | 'pending' | 'failed';
}

export interface AndroidApp {
  id: string;
  name: string;
  icon: string;
  color: string;
  category: string;
}
