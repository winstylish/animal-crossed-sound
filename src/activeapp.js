// Finds the name of the app in front, e.g. "notepad.exe" or "Notes". Never reads window titles.
const path = require('node:path');
const { execFile } = require('node:child_process');

function windowsFinder() {
  const koffi = require('koffi');
  const user32 = koffi.load('user32.dll');
  const kernel32 = koffi.load('kernel32.dll');
  const GetForegroundWindow = user32.func('intptr_t __stdcall GetForegroundWindow()');
  const GetWindowThreadProcessId = user32.func('uint32_t __stdcall GetWindowThreadProcessId(intptr_t hwnd, _Out_ uint32_t *pid)');
  const OpenProcess = kernel32.func('intptr_t __stdcall OpenProcess(uint32_t access, bool inherit, uint32_t pid)');
  const QueryName = kernel32.func('bool __stdcall QueryFullProcessImageNameW(intptr_t process, uint32_t flags, _Out_ uint16_t *name, _Inout_ uint32_t *size)');
  const CloseHandle = kernel32.func('bool __stdcall CloseHandle(intptr_t handle)');
  const LIMITED_INFORMATION = 0x1000;

  return () => {
    const pid = [0];
    GetWindowThreadProcessId(GetForegroundWindow(), pid);
    const handle = pid[0] && OpenProcess(LIMITED_INFORMATION, false, pid[0]);
    if (!handle) return '';
    try {
      const name = new Uint16Array(1024);
      const size = [name.length];
      if (!QueryName(handle, 0, name, size)) return '';
      return path.win32.basename(String.fromCharCode(...name.subarray(0, size[0])));
    } finally {
      CloseHandle(handle);
    }
  };
}

function createActiveApp() {
  if (process.platform === 'win32') return { current: windowsFinder(), refresh() {} };
  let name = '';
  let busy = false;
  return {
    current: () => name,
    refresh() { // macOS: ask the system in the background; the answer is cached
      if (busy || process.platform !== 'darwin') return;
      busy = true;
      execFile('/usr/bin/lsappinfo', ['front'], { timeout: 2000 }, (err, id) => {
        if (err || !id.trim()) { busy = false; return; }
        execFile('/usr/bin/lsappinfo', ['info', '-only', 'name', id.trim()], { timeout: 2000 }, (err2, out) => {
          busy = false;
          const match = !err2 && out.match(/="(.*)"/);
          if (match) name = match[1];
        });
      });
    },
  };
}

module.exports = { createActiveApp };
