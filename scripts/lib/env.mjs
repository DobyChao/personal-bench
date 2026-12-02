/**
 * 受试子进程用的「这台机器的默认环境」。
 *
 * 当前进程里的标准登录变量 + 注册表里的系统变量 + 用户变量，PATH 用注册表里的系统 PATH 加用户 PATH。
 * 这样受试看到的工具和一个新终端里一样，不会带上启动它的那个 harness（ZCode、IDE 内置终端等）
 * 自己注入的目录或变量——否则受试可能看到并用到本不该出现的工具，这次运行就不干净了。
 */
import { spawnSync } from 'node:child_process';

/**
 * 当前进程里要原样带过来的变量：每次登录生成的会话变量，以及系统开机时生成的易失变量。
 * 这两类在注册表的固定环境里都读不到，不带的话子进程会缺 SystemRoot / ComSpec / PATHEXT。
 */
const SESSION_VARS = [
  'APPDATA', 'LOCALAPPDATA', 'USERPROFILE', 'HOMEDRIVE', 'HOMEPATH', 'USERNAME', 'USERDOMAIN',
  'TEMP', 'TMP', 'LOGONSERVER', 'SESSIONNAME',
  'SYSTEMROOT', 'WINDIR', 'COMSPEC', 'PATHEXT', 'PROCESSOR_ARCHITECTURE', 'PROCESSOR_IDENTIFIER',
  'PROCESSOR_LEVEL', 'PROCESSOR_REVISION', 'NUMBER_OF_PROCESSORS', 'OS',
  'PROGRAMDATA', 'PROGRAMFILES', 'PROGRAMFILES(X86)', 'PROGRAMW6432',
  'COMMONPROGRAMFILES', 'COMMONPROGRAMFILES(X86)', 'COMMONPROGRAMW6432', 'ALLUSERSPROFILE',
];

let cached = null;

/**
 * 返回 `{ env, source }`。读不到注册表时抛错而不是悄悄退回继承——宁可这次不跑，
 * 也不要留下一份「受试看到了启动者的工具」却没人知道的记录。确实要继承时由调用方显式选择。
 */
export function baselineEnv() {
  if (process.platform !== 'win32') return { env: { ...process.env }, source: 'inherit-non-windows' };
  if (cached) return cached;

  const script =
    "[Console]::OutputEncoding=[Text.Encoding]::UTF8; @{machine=[Environment]::GetEnvironmentVariables('Machine'); user=[Environment]::GetEnvironmentVariables('User')} | ConvertTo-Json -Compress";
  const result = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
    encoding: 'utf8',
    timeout: 30000,
  });
  if (result.status !== 0 || !result.stdout) {
    throw new Error(
      `读取系统默认环境失败：${(result.stderr || result.error?.message || '').trim().slice(0, 300)}`
    );
  }

  const parsed = JSON.parse(result.stdout);
  const env = {};
  for (const name of SESSION_VARS) {
    if (process.env[name]) env[name.toUpperCase()] = process.env[name];
  }
  const overlay = (table) => {
    for (const [name, value] of Object.entries(table ?? {})) env[name.toUpperCase()] = value;
  };
  overlay(parsed.machine);
  overlay(parsed.user);

  const pickPath = (table) => table?.Path ?? table?.PATH ?? '';
  env.PATH = [pickPath(parsed.machine), pickPath(parsed.user)].filter(Boolean).join(';');

  cached = { env, source: 'baseline' };
  return cached;
}
